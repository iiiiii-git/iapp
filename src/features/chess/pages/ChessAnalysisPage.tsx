import React, { useState, useEffect } from 'react';
import { ChessViewer } from '../components/ChessViewer';
import { SavedGame, MoveAnalysis } from '../types/chess.types';
import { chessEngine } from '../services/chessEngine';
import { createSavedGame, updateSavedGame } from '../services/chessDb';
import { Loader2 } from 'lucide-react';

interface ChessAnalysisPageProps {
  pgn: string;
  gameSaved?: SavedGame;
  white?: string;
  black?: string;
  onBack: () => void;
  isActive?: boolean;
}

export const ChessAnalysisPage: React.FC<ChessAnalysisPageProps> = ({
  pgn,
  gameSaved,
  white,
  black,
  onBack,
  isActive = true,
}) => {
  const [annotatedMoves, setAnnotatedMoves] = useState<MoveAnalysis[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const runAnalysis = async () => {
      if (!pgn) return;
      setIsAnalyzing(true);
      setAnalysisError(null);
      console.log('LOG_CHESS_START_PGN_ANALYSIS');

      try {
        const moves = await chessEngine.analyzeGame(pgn, 12, (current, total) => {
          if (isMounted) {
            setAnalysisProgress({ current, total });
          }
        });

        if (isMounted) {
          setAnnotatedMoves(moves);
        }
      } catch (err: any) {
        console.error('LOG_CHESS_ANALYSIS_FAILED', err);
        if (isMounted) {
          setAnalysisError(err.message || "Erreur lors de l'analyse");
        }
      } finally {
        if (isMounted) {
          setIsAnalyzing(false);
        }
      }
    };

    runAnalysis();

    return () => {
      isMounted = false;
      console.log('LOG_CHESS_ANALYSIS_PAGE_UNMOUNT');
      chessEngine.stopEngine().catch((err) => {
        console.warn('LOG_CHESS_STOP_ENGINE_ERROR', err);
      });
    };
  }, [pgn]);

  const handleSave = async (updatedGame: SavedGame) => {
    console.log('LOG_CHESS_SAVE_GAME_FLOW');
    if (updatedGame.id) {
      await updateSavedGame(updatedGame);
    } else {
      const newId = await createSavedGame(updatedGame);
      updatedGame.id = newId;
    }
  };

  if (isAnalyzing) {
    const percent = analysisProgress.total > 0
      ? Math.round((analysisProgress.current / analysisProgress.total) * 100)
      : 0;

    return (
      <div className="chess-container" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="panel active" style={{ maxWidth: '440px', width: '100%', textAlign: 'center', padding: '28px' }}>
          <Loader2 size={30} className="animate-spin" style={{ color: 'var(--accent-blue)', margin: '0 auto 14px auto' }} />
          <h3 style={{ fontSize: '14px', color: 'var(--accent-blue)', margin: '0 0 6px 0', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Analyse Stockfish en cours
          </h3>
          <p style={{ fontSize: '11px', color: 'var(--nvim-comment)', margin: '0 0 16px 0' }}>
            {analysisProgress.total > 0
              ? `Coup ${analysisProgress.current} sur ${analysisProgress.total} (${percent}%)`
              : 'Initialisation du moteur UCI Stockfish...'}
          </p>

          <div style={{ height: '6px', background: 'var(--nvim-bg-dark)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--nvim-border)' }}>
            <div
              style={{
                width: `${percent}%`,
                height: '100%',
                background: 'var(--accent-blue)',
                transition: 'width 0.2s ease',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (analysisError) {
    return (
      <div className="chess-container" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="panel" style={{ maxWidth: '440px', width: '100%', textAlign: 'center', borderColor: 'var(--nvim-red)', padding: '24px' }}>
          <h3 style={{ fontSize: '13px', color: 'var(--nvim-red)', margin: '0 0 8px 0' }}>
            Erreur d'analyse
          </h3>
          <p style={{ fontSize: '11px', color: 'var(--nvim-comment)', margin: '0 0 16px 0' }}>
            {analysisError}
          </p>
          <button className="chess-action-btn" onClick={onBack}>
            <span>Retourner au Hub</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="chess-container" style={{ padding: 0 }}>
      <ChessViewer
        pgn={pgn}
        annotatedMoves={annotatedMoves}
        white={white || gameSaved?.white}
        black={black || gameSaved?.black}
        initialGame={gameSaved}
        onSave={handleSave}
        onBackToHub={onBack}
        isActive={isActive}
      />
    </div>
  );
};
