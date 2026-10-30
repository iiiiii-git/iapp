import React, { useState } from 'react';
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, RotateCcw, ArrowUpRight, Eraser, Eye, EyeOff } from 'lucide-react';
import { ArrowColor } from '../types/chess.types';

interface ChessControlsProps {
  onFirst: () => void;
  onPrev: () => void;
  onNext: () => void;
  onLast: () => void;
  onFlip: () => void;
  disabledPrev: boolean;
  disabledNext: boolean;
  addArrowSquare: string | null;
  onToggleArrowMode: () => void;
  arrowColor: ArrowColor;
  onSelectColor: (color: ArrowColor) => void;
  onClearArrows: () => void;
  hasArrows?: boolean;
  showEngineArrows?: boolean;
  onToggleEngineArrows?: () => void;
}

export const ChessControls: React.FC<ChessControlsProps> = ({
  onFirst,
  onPrev,
  onNext,
  onLast,
  onFlip,
  disabledPrev,
  disabledNext,
  addArrowSquare,
  onToggleArrowMode,
  arrowColor,
  onSelectColor,
  onClearArrows,
  hasArrows = false,
  showEngineArrows = true,
  onToggleEngineArrows,
}) => {
  const [showColorPicker, setShowColorPicker] = useState(false);

  const handleArrowModeToggle = () => {
    console.log('LOG_CHESS_TOGGLE_ARROW_MODE');
    onToggleArrowMode();
    setShowColorPicker((prev) => !prev);
  };

  const handleColorPick = (color: ArrowColor) => {
    console.log(`LOG_CHESS_COLOR_SELECT_${color}`);
    onSelectColor(color);
    setShowColorPicker(false);
  };

  return (
    <div className="chess-controls-bar" style={{ position: 'relative' }}>
      <button
        className="chess-ctrl-btn"
        onClick={() => {
          console.log('LOG_CHESS_NAV_FIRST');
          onFirst();
        }}
        disabled={disabledPrev}
        title="Debut de partie"
      >
        <ChevronFirst size={16} />
      </button>

      <button
        className="chess-ctrl-btn"
        onClick={() => {
          console.log('LOG_CHESS_NAV_PREV');
          onPrev();
        }}
        disabled={disabledPrev}
        title="Coup precedent"
      >
        <ChevronLeft size={16} />
      </button>

      <button
        className="chess-ctrl-btn"
        onClick={() => {
          console.log('LOG_CHESS_NAV_NEXT');
          onNext();
        }}
        disabled={disabledNext}
        title="Coup suivant"
      >
        <ChevronRight size={16} />
      </button>

      <button
        className="chess-ctrl-btn"
        onClick={() => {
          console.log('LOG_CHESS_NAV_LAST');
          onLast();
        }}
        disabled={disabledNext}
        title="Fin de partie"
      >
        <ChevronLast size={16} />
      </button>

      <button
        className="chess-ctrl-btn"
        onClick={() => {
          console.log('LOG_CHESS_FLIP_BOARD');
          onFlip();
        }}
        title="Inverser le sens de l'echiquier"
      >
        <RotateCcw size={16} />
      </button>

      <div style={{ position: 'relative' }}>
        <button
          className="chess-ctrl-btn"
          style={{
            borderColor: addArrowSquare !== null ? arrowColor : undefined,
            color: addArrowSquare !== null ? arrowColor : undefined,
          }}
          onClick={handleArrowModeToggle}
          title="Tracer une fleche"
        >
          <ArrowUpRight size={16} />
        </button>

        {showColorPicker && (
          <div className="chess-color-dropdown">
            {(['blue', 'green', 'red', 'orange'] as ArrowColor[]).map((col) => (
              <button
                key={col}
                className="chess-color-item"
                style={{ color: col }}
                onClick={() => handleColorPick(col)}
              >
                {col.toUpperCase()}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        className="chess-ctrl-btn"
        onClick={() => {
          console.log('LOG_CHESS_CLEAR_ARROWS_CLICK');
          onClearArrows();
        }}
        disabled={!hasArrows}
        title="Effacer les fleches tracees de ce coup"
      >
        <Eraser size={16} />
      </button>

      {onToggleEngineArrows && (
        <button
          className="chess-ctrl-btn"
          onClick={() => {
            console.log('LOG_CHESS_TOGGLE_ENGINE_ARROWS');
            onToggleEngineArrows();
          }}
          title={showEngineArrows ? "Masquer les fleches de suggestion" : "Afficher les fleches de suggestion"}
          style={{
            color: !showEngineArrows ? 'var(--nvim-comment)' : undefined,
          }}
        >
          {showEngineArrows ? <Eye size={16} /> : <EyeOff size={16} />}
        </button>
      )}
    </div>
  );
};
