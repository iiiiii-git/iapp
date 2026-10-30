import { Command, Child } from '@tauri-apps/plugin-shell';
import { Chess } from 'chess.js';
import chessConfig from '../config/chessConfig.json';
import { FenAnalysisResult, MoveAnalysis, MoveQuality } from '../types/chess.types';

interface MultiPvEntry {
  evalWhite: number;
  uciMoves: string[];
}

export class ChessEngineService {
  private child: Child | null = null;
  private command: Command<string> | null = null;
  private isReady = false;
  private startPromise: Promise<void> | null = null;
  private lineListeners: ((line: string) => void)[] = [];
  private taskQueue: Promise<unknown> = Promise.resolve();

  public isRunning(): boolean {
    return this.child !== null && this.isReady;
  }

  public async startEngine(): Promise<void> {
    if (this.child && this.isReady) {
      return;
    }

    if (this.startPromise) {
      return this.startPromise;
    }

    this.startPromise = this.internalStartEngine();
    try {
      await this.startPromise;
    } finally {
      this.startPromise = null;
    }
  }

  private async internalStartEngine(): Promise<void> {
    console.log('LOG_CHESS_ENGINE_START');

    if (typeof window !== 'undefined' && !('__TAURI_INTERNALS__' in window)) {
      throw new Error(
        "L'execution du moteur Stockfish natif necessite l'application bureau Tauri ('npm run tauri dev')."
      );
    }

    try {
      this.command = Command.sidecar(chessConfig.sidecarName);

      this.command.stdout.on('data', (line: string) => {
        this.handleStdout(line);
      });

      this.command.stderr.on('data', (error: string) => {
        console.warn('LOG_CHESS_ENGINE_STDERR', error);
      });

      this.command.on('close', (data) => {
        console.log('LOG_CHESS_ENGINE_CLOSED', data);
        this.cleanupState();
      });

      this.command.on('error', (err) => {
        console.error('LOG_CHESS_ENGINE_ERROR', err);
        this.cleanupState();
      });

      this.child = await this.command.spawn();

      await this.sendCommandAndWaitFor('uci', 'uciok', 10000);
      await this.sendCommandAndWaitFor('isready', 'readyok', 10000);
      await this.sendRawCommand(`setoption name MultiPV value ${chessConfig.multiPv}`);
      await this.sendCommandAndWaitFor('isready', 'readyok', 10000);

      this.isReady = true;
      console.log('LOG_CHESS_ENGINE_READY');
    } catch (error: any) {
      console.error('LOG_CHESS_ENGINE_START_FAILED', error);
      this.cleanupState();
      throw new Error(`Echec de demarrage Stockfish: ${error?.message || error}`);
    }
  }

  public async stopEngine(): Promise<void> {
    console.log('LOG_CHESS_ENGINE_STOP');
    const currentChild = this.child;
    this.cleanupState();

    if (!currentChild) {
      return;
    }

    try {
      await currentChild.write('quit\n');
    } catch {
      // Ignore si deja ferme
    }

    try {
      await currentChild.kill();
    } catch {
      // Ignore si deja ferme
    }
  }

  private cleanupState(): void {
    this.child = null;
    this.command = null;
    this.isReady = false;
    this.lineListeners = [];
  }

  private handleStdout(chunk: string): void {
    if (!chunk) return;
    const lines = chunk.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const listeners = [...this.lineListeners];
      for (const listener of listeners) {
        listener(line);
      }
    }
  }

  private async sendRawCommand(commandText: string): Promise<void> {
    if (!this.child) {
      throw new Error('Moteur Stockfish non initialise');
    }
    await this.child.write(`${commandText}\n`);
  }

  private async sendCommand(commandText: string): Promise<void> {
    if (!this.child || !this.isReady) {
      await this.startEngine();
    }
    await this.sendRawCommand(commandText);
  }

  private sendCommandAndWaitFor(commandText: string, expectedPattern: string, timeoutMs = 10000): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      let resolved = false;

      const timer = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          this.removeLineListener(listener);
          reject(new Error(`Timeout Stockfish en attendant '${expectedPattern}' pour '${commandText}'`));
        }
      }, timeoutMs);

      const listener = (line: string) => {
        if (line.includes(expectedPattern)) {
          if (!resolved) {
            resolved = true;
            clearTimeout(timer);
            this.removeLineListener(listener);
            resolve(line);
          }
        }
      };

      this.lineListeners.push(listener);
      this.sendRawCommand(commandText).catch((err) => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          this.removeLineListener(listener);
          reject(err);
        }
      });
    });
  }

  private removeLineListener(listenerToRemove: (line: string) => void): void {
    this.lineListeners = this.lineListeners.filter((l) => l !== listenerToRemove);
  }

  private runExclusive<T>(task: () => Promise<T>): Promise<T> {
    const nextPromise = this.taskQueue.then(task, task);
    this.taskQueue = nextPromise.then(
      () => {},
      () => {}
    );
    return nextPromise;
  }

  public classifyScore(lossCp: number): MoveQuality {
    const thresholds = chessConfig.evaluationThresholds;
    if (lossCp <= thresholds.best) {
      return 'best';
    }
    if (lossCp <= thresholds.good) {
      return 'good';
    }
    if (lossCp <= thresholds.inaccuracy) {
      return 'inaccuracy';
    }
    if (lossCp <= thresholds.mistake) {
      return 'mistake';
    }
    return 'blunder';
  }

  public async analyzeFen(fen: string, depth?: number): Promise<FenAnalysisResult> {
    await this.startEngine();

    return this.runExclusive(async () => {
      if (!this.child || !this.isReady) {
        await this.startEngine();
      }

      const searchDepth = depth || chessConfig.defaultDepth;
      const sideToMove = fen.split(' ')[1] || 'w';
      const multiPvResults = new Map<number, MultiPvEntry>();

      return new Promise<FenAnalysisResult>((resolve, reject) => {
        let isDone = false;

        const timeout = setTimeout(() => {
          if (!isDone) {
            isDone = true;
            this.removeLineListener(listener);
            reject(new Error('Timeout de recherche Stockfish'));
          }
        }, 30000);

        const listener = (line: string) => {
          if (line.startsWith('info ') && line.includes('multipv ') && line.includes(' score ')) {
            this.parseInfoLine(line, sideToMove, multiPvResults);
          } else if (line.startsWith('bestmove')) {
            if (!isDone) {
              isDone = true;
              clearTimeout(timeout);
              this.removeLineListener(listener);

              const pv1 = multiPvResults.get(1);
              const pv2 = multiPvResults.get(2);

              const bestLineSan = pv1 ? this.convertUciLineToSan(fen, pv1.uciMoves) : [];
              const secondLineSan = pv2 ? this.convertUciLineToSan(fen, pv2.uciMoves) : [];

              resolve({
                best_line: bestLineSan,
                best_eval: pv1?.evalWhite ?? 0,
                second_best_line: secondLineSan,
                second_eval: pv2?.evalWhite ?? 0,
              });
            }
          }
        };

        this.lineListeners.push(listener);

        (async () => {
          try {
            await this.sendRawCommand('ucinewgame');
            await this.sendCommandAndWaitFor('isready', 'readyok', 8000);
            await this.sendRawCommand(`position fen ${fen}`);
            await this.sendRawCommand(`go depth ${searchDepth} multipv ${chessConfig.multiPv}`);
          } catch (err) {
            if (!isDone) {
              isDone = true;
              clearTimeout(timeout);
              this.removeLineListener(listener);
              reject(err);
            }
          }
        })();
      });
    });
  }

  private parseInfoLine(line: string, sideToMove: string, multiPvResults: Map<number, MultiPvEntry>): void {
    const multiPvMatch = line.match(/\bmultipv\s+(\d+)/);
    if (!multiPvMatch) return;
    const pvIndex = parseInt(multiPvMatch[1], 10);

    let evalCp = 0;
    const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
    const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);

    if (cpMatch) {
      evalCp = parseInt(cpMatch[1], 10);
    } else if (mateMatch) {
      const mateMoves = parseInt(mateMatch[1], 10);
      evalCp = mateMoves > 0
        ? chessConfig.mateScore - mateMoves * 10
        : -chessConfig.mateScore - mateMoves * 10;
    }

    const evalWhite = sideToMove === 'w' ? evalCp : -evalCp;

    const pvMatch = line.match(/\bpv\s+(.*)$/);
    const uciMoves = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];

    multiPvResults.set(pvIndex, { evalWhite, uciMoves });
  }

  public convertUciLineToSan(fen: string, uciMoves: string[]): string[] {
    try {
      const board = new Chess(fen);
      const sanLine: string[] = [];

      for (const uci of uciMoves) {
        if (!uci || uci.length < 4) break;
        const from = uci.slice(0, 2);
        const to = uci.slice(2, 4);
        const promotion = uci.length > 4 ? uci[4] : undefined;

        try {
          const move = board.move({ from, to, promotion });
          if (!move) break;
          sanLine.push(move.san);
        } catch {
          break;
        }
      }

      return sanLine;
    } catch {
      return [];
    }
  }

  public async analyzeGame(
    pgn: string,
    depth?: number,
    onProgress?: (current: number, total: number) => void
  ): Promise<MoveAnalysis[]> {
    console.log('LOG_CHESS_GAME_ANALYSIS_START');
    await this.startEngine();

    const chess = new Chess();
    try {
      chess.loadPgn(pgn.trim());
    } catch {
      throw new Error('PGN invalide ou non parsable');
    }

    const moveHistory = chess.history({ verbose: true });
    const totalMoves = moveHistory.length;
    const movesData: MoveAnalysis[] = [];

    const replayBoard = new Chess();
    let previousEvalWhite: number | null = null;

    for (let i = 0; i < totalMoves; i++) {
      const histMove = moveHistory[i];
      replayBoard.move(histMove);
      const currentFen = replayBoard.fen();

      const fenAnalysis = await this.analyzeFen(currentFen, depth);

      const movingPlayer = histMove.color === 'w' ? 'white' : 'black';
      let quality: MoveQuality = 'best';

      if (previousEvalWhite !== null) {
        const loss = movingPlayer === 'white'
          ? previousEvalWhite - fenAnalysis.best_eval
          : fenAnalysis.best_eval - previousEvalWhite;

        quality = this.classifyScore(Math.max(0, loss));
      }

      movesData.push({
        notation: histMove.san,
        evaluation: fenAnalysis.best_eval,
        quality,
        player: movingPlayer,
        best_line: fenAnalysis.best_line,
        second_best_line: fenAnalysis.second_best_line,
        second_eval: fenAnalysis.second_eval,
      });

      previousEvalWhite = fenAnalysis.best_eval;

      if (onProgress) {
        onProgress(i + 1, totalMoves);
      }
    }

    console.log('LOG_CHESS_GAME_ANALYSIS_COMPLETE');
    return movesData;
  }
}

export const chessEngine = new ChessEngineService();
