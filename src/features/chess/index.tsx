import React, { useState } from 'react';
import { ChessHubPage } from './pages/ChessHubPage';
import { ChessAnalysisPage } from './pages/ChessAnalysisPage';
import { SavedGame } from './types/chess.types';
import './styles/chess.css';

interface SelectedGameContext {
  pgn: string;
  gameSaved?: SavedGame;
  white?: string;
  black?: string;
}

interface ChessModuleProps {
  isActive?: boolean;
}

export const ChessModule: React.FC<ChessModuleProps> = ({ isActive = true }) => {
  const [selectedGame, setSelectedGame] = useState<SelectedGameContext | null>(null);

  const handleSelectGame = (pgn: string, gameSaved?: SavedGame, white?: string, black?: string) => {
    console.log('LOG_CHESS_SELECT_GAME_TO_ANALYZE');
    setSelectedGame({ pgn, gameSaved, white, black });
  };

  const handleBackToHub = () => {
    console.log('LOG_CHESS_BACK_TO_HUB');
    setSelectedGame(null);
  };

  if (selectedGame) {
    return (
      <ChessAnalysisPage
        pgn={selectedGame.pgn}
        gameSaved={selectedGame.gameSaved}
        white={selectedGame.white}
        black={selectedGame.black}
        onBack={handleBackToHub}
        isActive={isActive}
      />
    );
  }

  return <ChessHubPage onSelectGameToAnalyze={handleSelectGame} isActive={isActive} />;
};

export default ChessModule;
