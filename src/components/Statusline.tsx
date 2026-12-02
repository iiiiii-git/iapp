import React from 'react';
import { WorkspaceInfo, EditorCursorPosition } from '../types';
import { Folder, GitBranch } from 'lucide-react';

interface StatuslineProps {
  currentUrl: string;
  currentWorkspace?: WorkspaceInfo;
  mode?: 'NORMAL' | 'INSERT' | 'VISUAL';
  lastKeystroke?: string;
  cursorPos?: EditorCursorPosition;
}

export const Statusline: React.FC<StatuslineProps> = ({
  currentUrl,
  currentWorkspace,
  mode = 'NORMAL',
  lastKeystroke,
  cursorPos,
}) => {
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <footer className="lualine-footer">
      <div className="lualine-section">
        <div className={`lualine-mode ${mode.toLowerCase()}`}>{mode}</div>

        <div className="lualine-branch" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Folder size={12} />
          <span>{currentWorkspace?.name || 'template'}</span>
        </div>

        <div className="lualine-branch" style={{ display: 'flex', alignItems: 'center', gap: '4px', opacity: 0.9 }}>
          <GitBranch size={12} />
          <span>{currentWorkspace?.gitBranch || 'main'}</span>
        </div>

        <div className="lualine-filename">
          <span>{currentUrl}</span>
        </div>
      </div>

      <div className="lualine-section">
        {cursorPos && (
          <div className="lualine-branch" style={{ opacity: 0.9 }}>
            <span>Ln {cursorPos.line}, Col {cursorPos.col}</span>
          </div>
        )}
        {lastKeystroke && (
          <div
            className="lualine-keystroke-badge"
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '2px 8px',
              borderRadius: '3px',
              background: 'rgba(122, 162, 247, 0.15)',
              border: '1px solid rgba(122, 162, 247, 0.4)',
              color: 'var(--accent-blue)',
              fontFamily: 'monospace',
              fontWeight: 700,
              fontSize: '11px',
              letterSpacing: '0.5px',
            }}
          >
            {lastKeystroke}
          </div>
        )}
        <div className="lualine-time">{time}</div>
      </div>
    </footer>
  );
};
