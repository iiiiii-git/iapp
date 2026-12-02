import React from 'react';
import { TabItem } from '../types';
import { Plus, X, Globe, Sliders, Columns, Minus, Square } from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';

interface BufferlineProps {
  tabs: TabItem[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: () => void;
  onOpenSettings: () => void;
  onOpenPicker: () => void;
  isSplitView?: boolean;
  onSplitVertical?: () => void;
  onCloseSplit?: () => void;
}

export const Bufferline: React.FC<BufferlineProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onOpenSettings,
  onOpenPicker,
  isSplitView = false,
  onSplitVertical,
  onCloseSplit,
}) => {
  const handleMinimize = async () => {
    console.log("LOG_WINDOW_MINIMIZE");
    try {
      const appWindow = getCurrentWindow();
      await appWindow.minimize();
    } catch {
      console.log('Tauri window API non disponible en mode navigateur web');
    }
  };

  const handleMaximize = async () => {
    console.log("LOG_WINDOW_MAXIMIZE");
    try {
      const appWindow = getCurrentWindow();
      await appWindow.toggleMaximize();
    } catch {
      console.log('Tauri window API non disponible en mode navigateur web');
    }
  };

  const handleCloseWindow = async () => {
    console.log("LOG_WINDOW_CLOSE");
    try {
      const appWindow = getCurrentWindow();
      await appWindow.close();
    } catch {
      console.log('Tauri window API non disponible en mode navigateur web');
    }
  };

  return (
    <header className="bufferline-header" data-tauri-drag-region>
      <div className="bufferline-left">
        {tabs.map((tab, idx) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              role="tab"
              data-clickable="true"
              data-tauri-drag-region="false"
              onClick={() => {
                console.log("LOG_TAB_CLICKED");
                onSelectTab(tab.id);
              }}
              className={`tab-item-nvim ${isActive ? 'active' : 'inactive'}`}
            >
              <span className="tab-num">{idx + 1}</span>
              <Globe size={13} style={{ opacity: isActive ? 1 : 0.4 }} />
              <span className="tab-title">{tab.title}</span>
              {tab.isDirty && <span className="tab-dirty-dot" title="Modifications non enregistrees">*</span>}
              {tabs.length > 1 && tab.closable !== false && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    console.log("LOG_TAB_CLOSE_BUTTON");
                    onCloseTab(tab.id);
                  }}
                  className="btn-icon-nvim"
                  title="Fermer (:bdelete)"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}

        <button
          onClick={() => {
            console.log("LOG_NEW_TAB_BUTTON");
            onNewTab();
          }}
          className="btn-icon-nvim"
          title="Nouvel onglet (:tabnew)"
        >
          <Plus size={13} />
        </button>
      </div>

    </header>
  );
};
