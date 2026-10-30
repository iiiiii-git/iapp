import React, { useEffect, useRef } from 'react';
import { MoveAnalysis } from '../types/chess.types';

interface MovesListProps {
  moves: MoveAnalysis[];
  currentMoveIndex: number;
  onSelectMove: (index: number) => void;
  customVariations?: Record<number, string[]>;
}

export const MovesList: React.FC<MovesListProps> = ({
  moves,
  currentMoveIndex,
  onSelectMove,
  customVariations = {},
}) => {
  const moveRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const activeEl = moveRefs.current[currentMoveIndex];
    const container = containerRef.current;

    if (activeEl && container) {
      const containerRect = container.getBoundingClientRect();
      const elementRect = activeEl.getBoundingClientRect();
      const offset = elementRect.top - containerRect.top - container.clientHeight / 2 + elementRect.height / 2;

      container.scrollBy({
        top: offset,
        behavior: 'smooth',
      });
    }
  }, [currentMoveIndex]);

  const pairCount = Math.ceil(moves.length / 2);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '36px 1fr 1fr',
          padding: '6px 12px',
          borderBottom: '1px solid var(--nvim-border)',
          background: 'var(--nvim-bg-dark)',
          fontSize: '11px',
          fontWeight: 700,
          color: 'var(--nvim-comment)',
        }}
      >
        <span>#</span>
        <span>Blancs</span>
        <span>Noirs</span>
      </div>

      <div style={{ overflowY: 'auto', flex: 1, padding: '4px 0' }} ref={containerRef}>
        {Array.from({ length: pairCount }, (_, i) => {
          const whiteIndex = 2 * i;
          const blackIndex = 2 * i + 1;
          const whiteMove = moves[whiteIndex];
          const blackMove = moves[blackIndex];

          return (
            <div
              key={i}
              style={{
                display: 'grid',
                gridTemplateColumns: '36px 1fr 1fr',
                padding: '4px 12px',
                fontSize: '12px',
                alignItems: 'center',
                borderBottom: '1px solid var(--nvim-border)',
              }}
            >
              <span style={{ color: 'var(--nvim-comment)', fontFamily: 'monospace' }}>{i + 1}.</span>

              <div>
                {whiteMove && (
                  <span
                    ref={(el) => {
                      moveRefs.current[whiteIndex] = el;
                    }}
                    className={`chess-move-badge quality-${whiteMove.quality} ${
                      currentMoveIndex === whiteIndex ? 'selected' : ''
                    }`}
                    onClick={() => {
                      console.log(`LOG_CHESS_SELECT_MOVE_${whiteIndex}`);
                      onSelectMove(whiteIndex);
                    }}
                    title={`Eval: ${(whiteMove.evaluation / 100).toFixed(1)} (${whiteMove.quality})`}
                  >
                    <span>{whiteMove.notation}</span>
                    <span style={{ fontSize: '10px', opacity: 0.7 }}>
                      {(whiteMove.evaluation / 100).toFixed(1)}
                    </span>
                  </span>
                )}
                {customVariations[whiteIndex] && customVariations[whiteIndex].length > 0 && currentMoveIndex === whiteIndex && (
                  <div style={{ fontSize: '10px', color: 'var(--accent-blue)', marginTop: '2px' }}>
                    Variante: {customVariations[whiteIndex].join(' ')}
                  </div>
                )}
              </div>

              <div>
                {blackMove && (
                  <span
                    ref={(el) => {
                      moveRefs.current[blackIndex] = el;
                    }}
                    className={`chess-move-badge quality-${blackMove.quality} ${
                      currentMoveIndex === blackIndex ? 'selected' : ''
                    }`}
                    onClick={() => {
                      console.log(`LOG_CHESS_SELECT_MOVE_${blackIndex}`);
                      onSelectMove(blackIndex);
                    }}
                    title={`Eval: ${(blackMove.evaluation / 100).toFixed(1)} (${blackMove.quality})`}
                  >
                    <span>{blackMove.notation}</span>
                    <span style={{ fontSize: '10px', opacity: 0.7 }}>
                      {(blackMove.evaluation / 100).toFixed(1)}
                    </span>
                  </span>
                )}
                {customVariations[blackIndex] && customVariations[blackIndex].length > 0 && currentMoveIndex === blackIndex && (
                  <div style={{ fontSize: '10px', color: 'var(--accent-blue)', marginTop: '2px' }}>
                    Variante: {customVariations[blackIndex].join(' ')}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
