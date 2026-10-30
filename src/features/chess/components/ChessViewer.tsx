import React, { useState, useEffect, useRef } from 'react';
import { Chess, Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { ChessControls } from './ChessControls';
import { MovesList } from './MovesList';
import { ArrowColor, ArrowItem, CommentItem, MoveAnalysis, SavedGame, FenAnalysisResult } from '../types/chess.types';
import { chessEngine } from '../services/chessEngine';
import { useShortcut } from '../../../hooks/useShortcut';
import { ArrowLeft, Save } from 'lucide-react';

interface ChessViewerProps {
  pgn: string;
  annotatedMoves: MoveAnalysis[];
  white?: string;
  black?: string;
  initialGame?: SavedGame;
  onSave?: (game: SavedGame) => Promise<void>;
  onBackToHub?: () => void;
  isActive?: boolean;
}

type ViewerPaneId = 'board' | 'moves' | 'analysis' | 'notes';

interface LinePreviewProps {
  title: string;
  subtitle?: string;
  moves: string[];
  onJumpToMove: (subLine: string[]) => void;
  accentColor?: string;
}

const LinePreview: React.FC<LinePreviewProps> = ({
  title,
  subtitle,
  moves,
  onJumpToMove,
  accentColor = 'var(--accent-blue)',
}) => {
  if (!moves || moves.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '8px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '11px', fontWeight: 600, color: accentColor }}>
          {title}
        </span>
        {subtitle && (
          <span style={{ fontSize: '10px', color: 'var(--nvim-comment)' }}>
            {subtitle}
          </span>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '4px',
          background: 'var(--nvim-bg-dark)',
          padding: '6px 8px',
          borderRadius: '4px',
          border: '1px solid var(--nvim-border)',
        }}
      >
        {moves.map((move, idx) => (
          <button
            key={idx}
            type="button"
            className="chess-line-btn"
            onClick={() => {
              console.log(`LOG_CHESS_TEST_LINE_MOVE_${move}_${idx}`);
              onJumpToMove(moves.slice(0, idx + 1));
            }}
            title={`Tester la ligne jusqu'au coup ${move}`}
          >
            {move}
          </button>
        ))}
      </div>
    </div>
  );
};

export const ChessViewer: React.FC<ChessViewerProps> = ({
  pgn,
  annotatedMoves,
  white = 'Blancs',
  black = 'Noirs',
  initialGame,
  onSave,
  onBackToHub,
  isActive = true,
}) => {
  const chessGame = useRef(new Chess());
  const [focusedPane, setFocusedPane] = useState<ViewerPaneId>('board');
  const [currentMoveIndex, setCurrentMoveIndex] = useState(0);
  const [historyMoves, setHistoryMoves] = useState<string[]>([]);
  const [currentFen, setCurrentFen] = useState('start');
  const [boardOrientation, setBoardOrientation] = useState<'white' | 'black'>('white');
  const [currentEvaluation, setCurrentEvaluation] = useState<number>(0);

  const [arrows, setArrows] = useState<ArrowItem[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [generalComment, setGeneralComment] = useState('');
  const [category, setCategory] = useState('');

  const [addArrowSource, setAddArrowSource] = useState<string | null>(null);
  const [activeArrowColor, setActiveArrowColor] = useState<ArrowColor>('blue');

  const [bestLine, setBestLine] = useState<string[]>([]);
  const [secondBestLine, setSecondBestLine] = useState<string[]>([]);
  const [customVariations, setCustomVariations] = useState<Record<number, string[]>>({});
  const [isSaving, setIsSaving] = useState(false);

  const [movesTest, setMovesTest] = useState<string[]>([]);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [liveAnalysis, setLiveAnalysis] = useState<FenAnalysisResult | null>(null);
  const [customTestInput, setCustomTestInput] = useState('');
  const [customTestMoves, setCustomTestMoves] = useState<string[]>([]);
  const [showEngineArrows, setShowEngineArrows] = useState(true);

  const currentMoveArrows = arrows.filter((a) => a.move_index === currentMoveIndex);
  const hasCurrentArrows = currentMoveArrows.length > 0;

  const handleClearCurrentArrows = () => {
    console.log(`LOG_CHESS_CLEAR_ARROWS_MOVE_${currentMoveIndex}`);
    setArrows((prev) => prev.filter((a) => a.move_index !== currentMoveIndex));
    setAddArrowSource(null);
  };

  useEffect(() => {
    if (initialGame) {
      setArrows(initialGame.arrows || []);
      setComments(initialGame.comments || []);
      setGeneralComment(initialGame.comments_general || '');
      setCategory(initialGame.category || '');
    }
  }, [initialGame]);

  useEffect(() => {
    if (!pgn) return;
    try {
      const g = new Chess();
      g.loadPgn(pgn);
      const moves = g.history();
      setHistoryMoves(moves);

      chessGame.current.reset();
      for (let i = 0; i <= currentMoveIndex && i < moves.length; i++) {
        chessGame.current.move(moves[i]);
      }
      setCurrentFen(chessGame.current.fen());
      setMovesTest([]);
      setSelectedSquare(null);
      setLiveAnalysis(null);

      if (annotatedMoves[currentMoveIndex]) {
        setCurrentEvaluation(annotatedMoves[currentMoveIndex].evaluation);
        setBestLine(annotatedMoves[currentMoveIndex].best_line || []);
        setSecondBestLine(annotatedMoves[currentMoveIndex].second_best_line || []);
      }
    } catch (err) {
      console.warn('LOG_CHESS_LOAD_PGN_ERROR', err);
    }
  }, [pgn, currentMoveIndex, annotatedMoves]);

  const convertSanToArrows = (baseFen: string, sanMoves: string[], color: string): [Square, Square, string][] => {
    try {
      const g = new Chess(baseFen);
      const res: [Square, Square, string][] = [];
      for (const san of sanMoves) {
        const m = g.move(san);
        if (!m) break;
        res.push([m.from as Square, m.to as Square, color]);
      }
      return res;
    } catch {
      return [];
    }
  };

  const getComputedArrows = (): [Square, Square, string?][] => {
    const list: [Square, Square, string?][] = [];

    if (showEngineArrows) {
      const activeBest = liveAnalysis?.best_line || bestLine;
      const activeSecond = liveAnalysis?.second_best_line || secondBestLine;

      if (activeBest && activeBest.length > 0) {
        const best = convertSanToArrows(currentFen, activeBest, 'rgba(158, 206, 106, 0.85)');
        if (best.length > 0) list.push(best[0]);
      }

      if (activeSecond && activeSecond.length > 0) {
        const second = convertSanToArrows(currentFen, activeSecond, 'rgba(224, 175, 104, 0.85)');
        if (second.length > 0) list.push(second[0]);
      }
    }

    for (const arr of currentMoveArrows) {
      list.push([arr.from_square as Square, arr.to_square as Square, arr.color]);
    }

    return list;
  };

  const handleMakeMove = (from: Square, to: Square): boolean => {
    try {
      const g = new Chess(currentFen);
      const move = g.move({ from, to, promotion: 'q' });
      if (!move) return false;

      const newFen = g.fen();
      const updatedMovesTest = [...movesTest, move.san];
      setMovesTest(updatedMovesTest);
      setCurrentFen(newFen);
      setSelectedSquare(null);
      chessGame.current = g;

      setCustomVariations((prev) => ({
        ...prev,
        [currentMoveIndex]: updatedMovesTest,
      }));

      chessEngine
        .analyzeFen(newFen)
        .then((analysis) => {
          setLiveAnalysis(analysis);
          setCurrentEvaluation(analysis.best_eval);
        })
        .catch((err) => {
          console.warn('LOG_CHESS_LIVE_ANALYSIS_ERROR', err);
        });

      return true;
    } catch (err) {
      console.warn('LOG_CHESS_MAKE_MOVE_FAILED', err);
      return false;
    }
  };

  const handlePieceDrop = (sourceSquare: Square, targetSquare: Square): boolean => {
    console.log(`LOG_CHESS_PIECE_DROP_${sourceSquare}_TO_${targetSquare}`);
    return handleMakeMove(sourceSquare, targetSquare);
  };

  const handleSquareClick = (square: Square) => {
    if (addArrowSource !== null) {
      if (addArrowSource === '') {
        setAddArrowSource(square);
      } else {
        const from = addArrowSource;
        const to = square;

        const existingIndex = arrows.findIndex(
          (a) =>
            a.move_index === currentMoveIndex &&
            ((a.from_square === from && a.to_square === to) || (a.from_square === to && a.to_square === from))
        );

        if (existingIndex >= 0) {
          console.log('LOG_CHESS_REMOVE_ARROW');
          setArrows((prev) => prev.filter((_, idx) => idx !== existingIndex));
        } else {
          console.log('LOG_CHESS_ADD_ARROW');
          setArrows((prev) => [
            ...prev,
            {
              move_index: currentMoveIndex,
              from_square: from,
              to_square: to,
              color: activeArrowColor,
            },
          ]);
        }

        setAddArrowSource('');
      }
      return;
    }

    try {
      const g = new Chess(currentFen);
      if (selectedSquare === null) {
        const piece = g.get(square);
        if (piece && piece.color === g.turn()) {
          console.log(`LOG_CHESS_SELECT_SQUARE_${square}`);
          setSelectedSquare(square);
        }
      } else {
        if (selectedSquare === square) {
          console.log('LOG_CHESS_DESELECT_SQUARE');
          setSelectedSquare(null);
        } else {
          const targetPiece = g.get(square);
          if (targetPiece && targetPiece.color === g.turn()) {
            console.log(`LOG_CHESS_SWITCH_SELECTION_${square}`);
            setSelectedSquare(square);
          } else {
            const success = handleMakeMove(selectedSquare, square);
            if (!success) {
              setSelectedSquare(null);
            }
          }
        }
      }
    } catch {
      setSelectedSquare(null);
    }
  };

  const getCustomSquareStyles = (): Record<string, Record<string, string | number>> => {
    const styles: Record<string, Record<string, string | number>> = {};
    if (selectedSquare) {
      styles[selectedSquare] = {
        backgroundColor: 'rgba(122, 162, 247, 0.45)',
      };
      try {
        const g = new Chess(currentFen);
        const legalMoves = g.moves({ square: selectedSquare, verbose: true });
        for (const m of legalMoves) {
          styles[m.to] = {
            background: g.get(m.to)
              ? 'radial-gradient(circle, rgba(247, 118, 142, 0.6) 80%, transparent 80%)'
              : 'radial-gradient(circle, rgba(122, 162, 247, 0.6) 25%, transparent 25%)',
            borderRadius: '50%',
          };
        }
      } catch {
        // Ignorer les erreurs d'analyse de position
      }
    }
    return styles;
  };

  const playMovesFromGamePosition = (subLine: string[]) => {
    if (!pgn) return;
    try {
      const g = new Chess();
      g.loadPgn(pgn);
      const history = g.history();
      g.reset();
      for (let i = 0; i <= currentMoveIndex && i < history.length; i++) {
        g.move(history[i]);
      }

      const executed: string[] = [];
      for (const m of subLine) {
        try {
          const res = g.move(m);
          if (!res) break;
          executed.push(res.san);
        } catch {
          break;
        }
      }

      setMovesTest(executed);
      const newFen = g.fen();
      setCurrentFen(newFen);
      setSelectedSquare(null);
      chessGame.current = g;

      setCustomVariations((prev) => ({
        ...prev,
        [currentMoveIndex]: executed,
      }));

      chessEngine
        .analyzeFen(newFen)
        .then((analysis) => {
          setLiveAnalysis(analysis);
          setCurrentEvaluation(analysis.best_eval);
        })
        .catch((err) => {
          console.warn('LOG_CHESS_LIVE_ANALYSIS_ERROR', err);
        });
    } catch (err) {
      console.warn('LOG_CHESS_PLAY_LINE_ERROR', err);
    }
  };

  const playMovesFromCurrentExploratoryPosition = (subLine: string[]) => {
    try {
      const g = new Chess(currentFen);
      const executed = [...movesTest];
      for (const m of subLine) {
        try {
          const res = g.move(m);
          if (!res) break;
          executed.push(res.san);
        } catch {
          break;
        }
      }

      setMovesTest(executed);
      const newFen = g.fen();
      setCurrentFen(newFen);
      setSelectedSquare(null);
      chessGame.current = g;

      setCustomVariations((prev) => ({
        ...prev,
        [currentMoveIndex]: executed,
      }));

      chessEngine
        .analyzeFen(newFen)
        .then((analysis) => {
          setLiveAnalysis(analysis);
          setCurrentEvaluation(analysis.best_eval);
        })
        .catch((err) => {
          console.warn('LOG_CHESS_LIVE_ANALYSIS_ERROR', err);
        });
    } catch (err) {
      console.warn('LOG_CHESS_PLAY_LIVE_LINE_ERROR', err);
    }
  };

  const resetTestVariation = () => {
    console.log('LOG_CHESS_RESET_VARIATION');
    setMovesTest([]);
    setSelectedSquare(null);
    setLiveAnalysis(null);

    if (!pgn) return;
    try {
      const g = new Chess();
      g.loadPgn(pgn);
      const history = g.history();
      g.reset();
      for (let i = 0; i <= currentMoveIndex && i < history.length; i++) {
        g.move(history[i]);
      }
      setCurrentFen(g.fen());
      chessGame.current = g;

      if (annotatedMoves[currentMoveIndex]) {
        setCurrentEvaluation(annotatedMoves[currentMoveIndex].evaluation);
        setBestLine(annotatedMoves[currentMoveIndex].best_line || []);
        setSecondBestLine(annotatedMoves[currentMoveIndex].second_best_line || []);
      }
    } catch (err) {
      console.warn('LOG_CHESS_RESET_FEN_ERROR', err);
    }
  };

  const undoLastTestMove = () => {
    console.log('LOG_CHESS_UNDO_TEST_MOVE');
    if (movesTest.length === 0) return;
    const remaining = movesTest.slice(0, -1);
    if (remaining.length === 0) {
      resetTestVariation();
    } else {
      playMovesFromGamePosition(remaining);
    }
  };

  const jumpToMove = (idx: number) => {
    const clamped = Math.max(0, Math.min(historyMoves.length - 1, idx));
    setCurrentMoveIndex(clamped);
    setMovesTest([]);
    setSelectedSquare(null);
    setLiveAnalysis(null);
  };

  useShortcut('nav.paneLeft', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_VIEWER_PANE_LEFT');
    setFocusedPane('board');
  });

  useShortcut('nav.paneRight', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_VIEWER_PANE_RIGHT');
    if (focusedPane === 'board') {
      setFocusedPane('moves');
    }
  });

  useShortcut('nav.paneDown', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_VIEWER_PANE_DOWN');
    if (focusedPane === 'board') {
      setFocusedPane('notes');
    } else if (focusedPane === 'moves') {
      setFocusedPane('analysis');
    } else if (focusedPane === 'analysis') {
      setFocusedPane('notes');
    }
  });

  useShortcut('nav.paneUp', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_VIEWER_PANE_UP');
    if (focusedPane === 'notes') {
      setFocusedPane('analysis');
    } else if (focusedPane === 'analysis') {
      setFocusedPane('moves');
    }
  });

  useShortcut('nav.down', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_VIEWER_NAV_DOWN');
    jumpToMove(currentMoveIndex + 1);
  });

  useShortcut('nav.up', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_VIEWER_NAV_UP');
    jumpToMove(currentMoveIndex - 1);
  });

  useShortcut('nav.pageDown', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_VIEWER_PAGE_DOWN');
    jumpToMove(currentMoveIndex + 5);
  });

  useShortcut('nav.pageUp', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_VIEWER_PAGE_UP');
    jumpToMove(currentMoveIndex - 5);
  });

  useShortcut('nav.back', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_VIEWER_NAV_BACK');
    jumpToMove(currentMoveIndex - 1);
  });

  useShortcut('nav.select', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_VIEWER_NAV_SELECT');
    jumpToMove(currentMoveIndex + 1);
  });

  const currentMoveComment = comments.find((c) => c.move_index === currentMoveIndex)?.comment || '';

  const handleUpdateCurrentComment = (text: string) => {
    setComments((prev) => {
      const existing = prev.find((c) => c.move_index === currentMoveIndex);
      if (existing) {
        return prev.map((c) => (c.move_index === currentMoveIndex ? { ...c, comment: text } : c));
      }
      return [...prev, { move_index: currentMoveIndex, comment: text }];
    });
  };

  const handleSaveGame = async () => {
    if (!onSave) return;
    setIsSaving(true);
    console.log('LOG_CHESS_SAVE_TRIGGERED');
    try {
      const gameToSave: SavedGame = {
        id: initialGame?.id,
        category: category || 'Partie',
        white,
        black,
        result: initialGame?.result || '*',
        date: initialGame?.date || new Date().toISOString().slice(0, 10),
        pgn,
        comments_general: generalComment,
        url: initialGame?.url || null,
        arrows,
        comments,
      };
      await onSave(gameToSave);
    } finally {
      setIsSaving(false);
    }
  };

  const evalClamped = Math.max(-1000, Math.min(1000, currentEvaluation)) / 100;
  const whitePercent = Math.max(5, Math.min(95, ((evalClamped + 10) / 20) * 100));

  return (
    <div className="chess-container">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--nvim-border)', paddingBottom: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {onBackToHub && (
            <button
              className="chess-action-btn"
              onClick={() => {
                console.log('LOG_CHESS_BACK_TO_HUB');
                onBackToHub();
              }}
            >
              <ArrowLeft size={13} />
              <span>Retour au Hub</span>
            </button>
          )}

          <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--accent-blue)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {white} vs {black}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            className="chess-action-btn btn-primary"
            onClick={handleSaveGame}
            disabled={isSaving}
          >
            <Save size={13} />
            <span>{isSaving ? 'Sauvegarde...' : 'Sauvegarder'}</span>
          </button>
        </div>
      </div>

      <div className="chess-viewer-grid">
        <div
          className={`panel ${focusedPane === 'board' ? 'active is-focused' : ''}`}
          onClick={() => {
            console.log('LOG_CHESS_FOCUS_PANE_BOARD');
            setFocusedPane('board');
          }}
        >
          <div className="panel-header">
            <span>Echiquier & Position</span>
          </div>

          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
            <div className="chess-board-wrapper">
              <div style={{ width: '400px', height: '400px', flexShrink: 0 }}>
                <Chessboard
                  position={currentFen}
                  boardWidth={400}
                  boardOrientation={boardOrientation}
                  onPieceDrop={handlePieceDrop}
                  onSquareClick={handleSquareClick}
                  onSquareRightClick={() => handleClearCurrentArrows()}
                  customSquareStyles={getCustomSquareStyles()}
                  customArrows={getComputedArrows()}
                  arePiecesDraggable={true}
                />
              </div>

              <div className="chess-eval-bar" title={`Evaluation: ${evalClamped.toFixed(2)}`}>
                <div
                  className="chess-eval-white"
                  style={{ height: `${boardOrientation === 'white' ? whitePercent : 100 - whitePercent}%` }}
                />
                <div
                  className="chess-eval-black"
                  style={{ height: `${boardOrientation === 'white' ? 100 - whitePercent : whitePercent}%` }}
                >
                  <span className="chess-eval-text">
                    {evalClamped > 0 ? `+${evalClamped.toFixed(1)}` : evalClamped.toFixed(1)}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ width: '100%', maxWidth: '430px' }}>
              <ChessControls
                onFirst={() => jumpToMove(0)}
                onPrev={() => jumpToMove(currentMoveIndex - 1)}
                onNext={() => jumpToMove(currentMoveIndex + 1)}
                onLast={() => jumpToMove(historyMoves.length - 1)}
                onFlip={() => setBoardOrientation((prev) => (prev === 'white' ? 'black' : 'white'))}
                disabledPrev={currentMoveIndex === 0}
                disabledNext={currentMoveIndex >= historyMoves.length - 1}
                addArrowSquare={addArrowSource}
                onToggleArrowMode={() => setAddArrowSource((prev) => (prev === null ? '' : null))}
                arrowColor={activeArrowColor}
                onSelectColor={setActiveArrowColor}
                onClearArrows={handleClearCurrentArrows}
                hasArrows={hasCurrentArrows}
                showEngineArrows={showEngineArrows}
                onToggleEngineArrows={() => setShowEngineArrows((prev) => !prev)}
              />
            </div>

            {movesTest.length > 0 && (
              <div
                style={{
                  width: '100%',
                  maxWidth: '430px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '6px 10px',
                  background: 'var(--nvim-bg-dark)',
                  border: '1px solid var(--accent-blue)',
                  borderRadius: '4px',
                  fontSize: '11px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                  <span style={{ color: 'var(--accent-blue)', fontWeight: 700 }}>Test :</span>
                  <span style={{ fontFamily: 'monospace', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                    {movesTest.join(' ')}
                  </span>
                </div>
                <button
                  type="button"
                  className="chess-action-btn btn-danger"
                  onClick={resetTestVariation}
                  style={{ padding: '2px 8px', fontSize: '10px' }}
                >
                  Reinitialiser
                </button>
              </div>
            )}

            <div style={{ width: '100%', maxWidth: '430px' }}>
              <div className={`callout ${evalClamped >= 0 ? 'callout-success' : 'callout-warning'}`} style={{ fontSize: '11px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Evaluation actuelle : <strong>{evalClamped > 0 ? `+${evalClamped.toFixed(2)}` : evalClamped.toFixed(2)}</strong></span>
                  <span style={{ color: 'var(--nvim-comment)', fontSize: '10px' }}>
                    {evalClamped > 0.5 ? 'Avantage Blancs' : evalClamped < -0.5 ? 'Avantage Noirs' : 'Position egale'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="chess-viewer-right-split">
          <div
            className={`panel ${focusedPane === 'moves' ? 'active is-focused' : ''}`}
            onClick={() => {
              console.log('LOG_CHESS_FOCUS_PANE_MOVES');
              setFocusedPane('moves');
            }}
            style={{ minHeight: '220px' }}
          >
            <div className="panel-header">
              <span>Liste des Coups ({historyMoves.length})</span>
              <span style={{ fontSize: '10px', color: 'var(--nvim-comment)' }}>
                {historyMoves.length > 0 ? `Coup ${currentMoveIndex + 1} / ${historyMoves.length}` : '0 / 0'}
              </span>
            </div>

            <div className="panel-body" style={{ padding: 0 }}>
              <MovesList
                moves={annotatedMoves}
                currentMoveIndex={currentMoveIndex}
                onSelectMove={jumpToMove}
                customVariations={customVariations}
              />
            </div>
          </div>

          <div
            className={`panel ${focusedPane === 'analysis' ? 'active is-focused' : ''}`}
            onClick={() => {
              console.log('LOG_CHESS_FOCUS_PANE_ANALYSIS');
              setFocusedPane('analysis');
            }}
          >
            <div className="panel-header">
              <span>Analyse Stockfish Directe</span>
            </div>

            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {movesTest.length > 0 && (
                <div className="callout callout-cyan" style={{ fontSize: '11px', marginBottom: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600, color: 'var(--accent-blue)' }}>
                      Variante testee ({movesTest.length} coup{movesTest.length > 1 ? 's' : ''})
                    </span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button
                        type="button"
                        className="chess-action-btn"
                        onClick={undoLastTestMove}
                        style={{ padding: '2px 6px', fontSize: '10px' }}
                        title="Annuler le dernier coup de test"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        className="chess-action-btn btn-danger"
                        onClick={resetTestVariation}
                        style={{ padding: '2px 6px', fontSize: '10px' }}
                        title="Revenir a la position de la partie"
                      >
                        Reinitialiser
                      </button>
                    </div>
                  </div>
                  <div style={{ fontFamily: 'monospace', color: 'var(--nvim-fg)', fontSize: '11px' }}>
                    {movesTest.join(' ')}
                  </div>
                </div>
              )}

              {annotatedMoves[currentMoveIndex] && (
                <LinePreview
                  title="Meilleure variante suggeree"
                  subtitle={`Eval: ${(annotatedMoves[currentMoveIndex].evaluation / 100).toFixed(1)}`}
                  moves={annotatedMoves[currentMoveIndex].best_line || []}
                  onJumpToMove={playMovesFromGamePosition}
                  accentColor="var(--nvim-green)"
                />
              )}

              {annotatedMoves[currentMoveIndex]?.second_best_line && annotatedMoves[currentMoveIndex].second_best_line.length > 0 && (
                <LinePreview
                  title="Deuxieme meilleure variante"
                  subtitle={`Eval: ${((annotatedMoves[currentMoveIndex].second_eval ?? 0) / 100).toFixed(1)}`}
                  moves={annotatedMoves[currentMoveIndex].second_best_line}
                  onJumpToMove={playMovesFromGamePosition}
                  accentColor="var(--nvim-orange)"
                />
              )}

              {liveAnalysis && liveAnalysis.best_line && liveAnalysis.best_line.length > 0 && (
                <LinePreview
                  title="Meilleure variante pour la position actuelle"
                  subtitle={`Eval: ${(liveAnalysis.best_eval / 100).toFixed(1)}`}
                  moves={liveAnalysis.best_line}
                  onJumpToMove={playMovesFromCurrentExploratoryPosition}
                  accentColor="var(--nvim-cyan)"
                />
              )}

              <div style={{ marginTop: '4px' }}>
                <label style={{ fontSize: '11px', color: 'var(--nvim-comment)', display: 'block', marginBottom: '3px', fontWeight: 600 }}>
                  Ajouter une ligne de test :
                </label>
                <input
                  type="text"
                  className="chess-input-field"
                  value={customTestInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomTestInput(val);
                    const trimmed = val.trim();
                    const sanMoves = trimmed.length > 0 ? trimmed.split(/\s+/) : [];
                    setCustomTestMoves(sanMoves);
                  }}
                  placeholder="ex: Nf3 e5 Nc3"
                />
              </div>

              {customTestMoves.length > 0 && (
                <div style={{ marginTop: '4px' }}>
                  <LinePreview
                    title="Ligne personnalisee a tester"
                    moves={customTestMoves}
                    onJumpToMove={playMovesFromGamePosition}
                    accentColor="var(--accent-blue)"
                  />
                </div>
              )}
            </div>
          </div>

          <div
            className={`panel ${focusedPane === 'notes' ? 'active is-focused' : ''}`}
            onClick={() => {
              console.log('LOG_CHESS_FOCUS_PANE_NOTES');
              setFocusedPane('notes');
            }}
          >
            <div className="panel-header">
              <span>Annotations & Sauvegarde</span>
            </div>

            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {hasCurrentArrows && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 8px', background: 'var(--nvim-bg-dark)', borderRadius: '4px', border: '1px solid var(--nvim-border)', fontSize: '11px' }}>
                  <span style={{ color: 'var(--nvim-comment)' }}>
                    Fleches tracees sur ce coup : <strong>{currentMoveArrows.length}</strong>
                  </span>
                  <button
                    type="button"
                    className="chess-action-btn btn-danger"
                    onClick={handleClearCurrentArrows}
                    style={{ padding: '2px 8px', fontSize: '10px' }}
                    title="Effacer les fleches tracees sur ce coup"
                  >
                    Effacer les fleches
                  </button>
                </div>
              )}

              <div>
                <label style={{ fontSize: '11px', color: 'var(--nvim-comment)', display: 'block', marginBottom: '3px' }}>
                  Commentaire sur le coup actif (Coup {currentMoveIndex + 1}) :
                </label>
                <textarea
                  className="chess-input-field"
                  rows={2}
                  value={currentMoveComment}
                  onChange={(e) => handleUpdateCurrentComment(e.target.value)}
                  placeholder="Notes tactiques, erreur ou variante alternative..."
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--nvim-comment)', display: 'block', marginBottom: '3px' }}>
                    Categorie de la partie :
                  </label>
                  <input
                    type="text"
                    className="chess-input-field"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="ex: Tactique, Finale, Ouverture..."
                  />
                </div>

                <div>
                  <label style={{ fontSize: '11px', color: 'var(--nvim-comment)', display: 'block', marginBottom: '3px' }}>
                    Commentaire global :
                  </label>
                  <input
                    type="text"
                    className="chess-input-field"
                    value={generalComment}
                    onChange={(e) => setGeneralComment(e.target.value)}
                    placeholder="Bilan general de la partie..."
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
