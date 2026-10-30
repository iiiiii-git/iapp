import React, { useEffect, useRef } from 'react';
import { Terminal, CornerDownLeft } from 'lucide-react';

interface CommandBarProps {
  isOpen: boolean;
  value: string;
  onChange: (val: string) => void;
  onSubmit: (command: string) => void;
  onClose: () => void;
}

export const CommandBar: React.FC<CommandBarProps> = ({
  isOpen,
  value,
  onChange,
  onSubmit,
  onClose,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onSubmit(value);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        background: 'var(--nvim-bg-dark)',
        borderTop: '1px solid var(--nvim-border)',
        padding: '6px 12px',
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: '12px',
        boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.5)',
        zIndex: 50,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          color: 'var(--accent-blue)',
          fontWeight: 700,
          paddingRight: '8px',
          borderRight: '1px solid var(--nvim-border)',
        }}
      >
        <Terminal size={14} />
        <span>:</span>
      </div>

      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Tapez une commande ex: :tabnew | :colorscheme | :q | :help"
        style={{
          flex: 1,
          background: 'transparent',
          border: 'none',
          outline: 'none',
          padding: '0 12px',
          color: 'var(--nvim-fg)',
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: '12px',
        }}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10px', color: 'var(--nvim-comment)' }}>
        <span
          style={{
            background: 'var(--nvim-bg-highlight)',
            padding: '2px 6px',
            borderRadius: '3px',
            border: '1px solid var(--nvim-border)',
          }}
        >
          <CornerDownLeft size={10} style={{ display: 'inline', marginRight: '4px' }} />
          Executer
        </span>
        <span
          style={{
            background: 'var(--nvim-bg-highlight)',
            padding: '2px 6px',
            borderRadius: '3px',
            border: '1px solid var(--nvim-border)',
          }}
        >
          Esc : Annuler
        </span>
      </div>
    </div>
  );
};
