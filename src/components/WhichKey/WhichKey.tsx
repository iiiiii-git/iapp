import React from 'react';
import { WhichKeyItem } from '../../types';
import { ChevronRight, X } from 'lucide-react';

interface WhichKeyProps {
  isOpen: boolean;
  currentPath: string[];
  items: WhichKeyItem[];
  onSelectKey: (key: string) => void;
  onClose: () => void;
}

export const WhichKey: React.FC<WhichKeyProps> = ({
  isOpen,
  currentPath,
  items,
  onSelectKey,
  onClose,
}) => {
  if (!isOpen || items.length === 0) return null;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '30px',
        right: '16px',
        width: '340px',
        maxWidth: 'calc(100vw - 32px)',
        background: 'var(--nvim-bg)',
        border: '1px solid var(--nvim-border)',
        borderRadius: '4px',
        boxShadow: '0 8px 30px rgba(0, 0, 0, 0.55)',
        overflow: 'hidden',
        pointerEvents: 'auto',
        zIndex: 50,
        fontFamily: "'JetBrains Mono', monospace",
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '4px 10px',
          background: 'var(--nvim-bg-dark)',
          borderBottom: '1px solid var(--nvim-border)',
          fontSize: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--nvim-fg)' }}>
          <span style={{ color: 'var(--nvim-comment)', fontWeight: 600 }}>which-key:</span>
          {currentPath.map((step, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <ChevronRight size={10} style={{ color: 'var(--nvim-comment)' }} />}
              <span style={{ color: 'var(--accent-blue)', fontWeight: 700 }}>{step}</span>
            </React.Fragment>
          ))}
        </div>

        <button
          onClick={() => {
            console.log("LOG_WHICH_KEY_HEADER_CLOSE");
            onClose();
          }}
          style={{ background: 'none', border: 'none', color: 'var(--nvim-comment)', cursor: 'pointer', display: 'flex', padding: 0 }}
          title="Fermer (Esc)"
        >
          <X size={12} />
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          padding: '6px 8px',
          gap: '2px',
          maxHeight: '320px',
          overflowY: 'auto',
          background: 'var(--nvim-bg)',
        }}
      >
        {items.map((item) => {
          const isGroup = !!item.children && Object.keys(item.children).length > 0;

          return (
            <div
              key={item.key}
              onClick={() => {
                console.log("LOG_WHICH_KEY_ITEM_CLICK");
                onSelectKey(item.key);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '4px 6px',
                borderRadius: '3px',
                cursor: 'pointer',
                fontSize: '11px',
                lineHeight: '1.4',
                transition: 'background 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--nvim-bg-highlight)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <span
                style={{
                  color: isGroup ? 'var(--nvim-cyan)' : 'var(--accent-blue)',
                  fontWeight: 700,
                  minWidth: '18px',
                  textAlign: 'right',
                  fontFamily: "'JetBrains Mono', monospace",
                }}
              >
                {item.key}
              </span>

              <span style={{ color: 'var(--nvim-comment)', fontSize: '10px' }}>→</span>

              <span
                style={{
                  color: isGroup ? 'var(--nvim-yellow)' : 'var(--nvim-fg)',
                  fontWeight: isGroup ? 600 : 400,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  flex: 1,
                }}
              >
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
