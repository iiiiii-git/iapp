import React from 'react';
import { ThemeId } from '../types';
import { THEMES_LIST } from '../themePresets';
import { Sliders, Palette, Eye, Check, X } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  isTransparent: boolean;
  onToggleTransparent: (val: boolean) => void;
  opacity: number;
  onChangeOpacity: (val: number) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  onSelectTheme,
  isTransparent,
  onToggleTransparent,
  opacity,
  onChangeOpacity,
}) => {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0, 0, 0, 0.6)',
        backdropFilter: 'blur(4px)',
        padding: '16px',
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: '12px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '520px',
          background: 'var(--nvim-bg)',
          border: '1px solid var(--nvim-border)',
          borderRadius: '6px',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6)',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
          color: 'var(--nvim-fg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--nvim-border)', paddingBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-blue)', fontWeight: 700 }}>
            <Palette size={16} />
            <span>THEMES & COULEURS // :colorscheme</span>
          </div>
          <button
            onClick={() => {
              console.log("LOG_THEME_MODAL_CLOSED");
              onClose();
            }}
            className="btn-icon-nvim"
            title="Fermer (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--nvim-fg-dark)', fontWeight: 600 }}>
            <Palette size={14} style={{ color: 'var(--accent-blue)' }} />
            <span>:colorscheme (Themes de couleurs)</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
            {THEMES_LIST.map((preset) => {
              const isSelected = currentTheme === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() => {
                    console.log("LOG_THEME_SELECTED");
                    onSelectTheme(preset.id);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: '4px',
                    border: `1px solid ${isSelected ? 'var(--accent-blue)' : 'var(--nvim-border)'}`,
                    background: isSelected ? 'var(--nvim-bg-highlight)' : 'var(--nvim-bg-dark)',
                    color: isSelected ? 'var(--nvim-fg)' : 'var(--nvim-fg-dark)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: '11px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        backgroundColor: preset.accent,
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        display: 'inline-block',
                      }}
                    />
                    <span>{preset.name}</span>
                  </div>
                  {isSelected && <Check size={14} style={{ color: 'var(--accent-blue)' }} />}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderTop: '1px solid var(--nvim-border)', paddingTop: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--nvim-fg-dark)', fontWeight: 600 }}>
            <Eye size={14} style={{ color: 'var(--accent-blue)' }} />
            <span>Transparence de la fenetre</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--nvim-bg-dark)',
              padding: '12px',
              borderRadius: '4px',
              border: '1px solid var(--nvim-border)',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontWeight: 600, fontSize: '11px' }}>Activer le fond transparent</span>
              <span style={{ fontSize: '10px', color: 'var(--nvim-comment)' }}>Effet de flou d'arriere-plan sur le bureau</span>
            </div>

            <button
              onClick={() => {
                console.log("LOG_TOGGLE_TRANSPARENCY");
                onToggleTransparent(!isTransparent);
              }}
              className={`toggle-btn ${isTransparent ? 'on' : 'off'}`}
            >
              {isTransparent ? 'Active' : 'Desactive'}
            </button>
          </div>

          {isTransparent && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                background: 'var(--nvim-bg-dark)',
                padding: '12px',
                borderRadius: '4px',
                border: '1px solid var(--nvim-border)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                <span>Opacite du fond</span>
                <span style={{ color: 'var(--accent-blue)', fontWeight: 700 }}>{Math.round(opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.0"
                max="1.0"
                step="0.05"
                value={opacity}
                onChange={(e) => {
                  console.log("LOG_OPACITY_CHANGED");
                  onChangeOpacity(parseFloat(e.target.value));
                }}
                className="opacity-range-input"
              />
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--nvim-border)', paddingTop: '12px' }}>
          <button
            onClick={() => {
              console.log("LOG_SETTINGS_CLOSE_BUTTON");
              onClose();
            }}
            style={{
              padding: '6px 16px',
              background: 'var(--accent-blue)',
              color: '#15161e',
              fontWeight: 700,
              fontSize: '11px',
              borderRadius: '3px',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Fermer (:q)
          </button>
        </div>
      </div>
    </div>
  );
};
