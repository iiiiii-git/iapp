import React, { useState, useEffect, useRef } from 'react';
import { PickerItem } from '../types';
import { Search, Globe, FileText, Terminal, X, CornerDownLeft } from 'lucide-react';

interface SnacksPickerProps {
  isOpen: boolean;
  title?: string;
  items: PickerItem[];
  showPreview?: boolean;
  initialValue?: string;
  onSelect: (item: PickerItem) => void;
  onClose: () => void;
}

export const SnacksPicker: React.FC<SnacksPickerProps> = ({
  isOpen,
  title = 'snacks.picker',
  items,
  showPreview = true,
  initialValue = '',
  onSelect,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSearchQuery(initialValue);
      setSelectedIndex(0);
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, 50);
    }
  }, [isOpen, initialValue]);

  const filteredItems = items.filter(
    (item) =>
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.subtitle && item.subtitle.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.category && item.category.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const selectedItem = filteredItems[selectedIndex] || filteredItems[0];

  useEffect(() => {
    if (listRef.current) {
      const elList = listRef.current.querySelectorAll('.snacks-list-item');
      const selectedEl = elList[selectedIndex] as HTMLElement;
      if (selectedEl && typeof selectedEl.scrollIntoView === 'function') {
        selectedEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'j')) {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < filteredItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'k')) {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filteredItems.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedItem) {
        onSelect(selectedItem);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div className="snacks-modal-overlay" onClick={onClose}>
      <div
        className="snacks-picker-window"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="snacks-prompt-bar">
          <div className="snacks-prompt-left">
            <Search size={16} style={{ color: 'var(--accent-blue)' }} />
            <span style={{ color: 'var(--accent-blue)', fontWeight: 700 }}>{title}</span>
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedIndex(0);
              }}
              placeholder="Rechercher des fichiers, buffers, actions..."
              className="snacks-prompt-input"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '11px', color: 'var(--nvim-comment)' }}>
              {filteredItems.length} resultat{filteredItems.length > 1 ? 's' : ''}
            </span>
            <button
              onClick={() => {
                console.log("LOG_PICKER_CLOSE_BUTTON");
                onClose();
              }}
              className="btn-icon-nvim"
              title="Fermer (Esc)"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="snacks-split-pane">
          <div className="snacks-left-list" ref={listRef}>
            {filteredItems.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--nvim-comment)' }}>
                Aucun resultat
              </div>
            ) : (
              filteredItems.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      console.log("LOG_PICKER_ITEM_CLICKED");
                      onSelect(item);
                    }}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className="snacks-list-item"
                    style={{
                      background: isSelected ? 'var(--nvim-bg-highlight)' : 'transparent',
                      borderColor: isSelected ? 'var(--nvim-border-highlight)' : 'transparent',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      {item.category === 'command' && <Terminal size={14} style={{ color: 'var(--nvim-cyan)' }} />}
                      {item.category === 'buffer' && <Globe size={14} style={{ color: 'var(--nvim-green)' }} />}
                      {(!item.category || item.category === 'file') && (
                        <FileText size={14} style={{ color: 'var(--accent-blue)' }} />
                      )}

                      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <span
                          style={{
                            fontWeight: isSelected ? 700 : 500,
                            color: isSelected ? 'var(--nvim-fg)' : 'var(--nvim-fg-dark)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {item.title}
                        </span>
                        {item.subtitle && (
                          <span
                            style={{
                              fontSize: '10px',
                              color: 'var(--nvim-comment)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {item.subtitle}
                          </span>
                        )}
                      </div>
                    </div>

                    {item.category && (
                      <span
                        style={{
                          fontSize: '10px',
                          padding: '1px 6px',
                          borderRadius: '3px',
                          background: 'var(--nvim-bg-dark)',
                          color: 'var(--nvim-comment)',
                          border: '1px solid var(--nvim-border)',
                          flexShrink: 0,
                        }}
                      >
                        {item.category}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {showPreview && (
            <div
              style={{
                width: '50%',
                background: 'var(--nvim-bg-dark)',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                overflowY: 'auto',
                borderLeft: '1px solid var(--nvim-border)',
              }}
            >
              {selectedItem ? (
                <>
                  <div style={{ borderBottom: '1px solid var(--nvim-border)', paddingBottom: '8px' }}>
                    <div style={{ fontWeight: 700, color: 'var(--accent-blue)', fontSize: '13px' }}>
                      {selectedItem.title}
                    </div>
                    {selectedItem.subtitle && (
                      <div style={{ color: 'var(--nvim-comment)', fontSize: '11px', marginTop: '2px' }}>
                        {selectedItem.subtitle}
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      background: 'var(--nvim-bg)',
                      border: '1px solid var(--nvim-border)',
                      borderRadius: '4px',
                      padding: '12px',
                      fontSize: '11px',
                      fontFamily: "'JetBrains Mono', monospace",
                      lineHeight: '1.5',
                      whiteSpace: 'pre-wrap',
                      color: 'var(--nvim-fg-dark)',
                      flex: 1,
                      overflowY: 'auto',
                    }}
                  >
                    {selectedItem.preview?.content ||
                      `Action: ${selectedItem.title}\nIdentifiant: ${selectedItem.id}\nCategorie: ${selectedItem.category || 'general'}`}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', fontSize: '11px' }}>
                    <span style={{ color: 'var(--nvim-comment)' }}>
                      Appuyer sur <CornerDownLeft size={11} style={{ display: 'inline' }} /> Entree pour selectionner
                    </span>
                  </div>
                </>
              ) : (
                <div style={{ margin: 'auto', color: 'var(--nvim-comment)' }}>Previsualisation</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
