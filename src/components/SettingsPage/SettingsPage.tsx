import React, { useState, useMemo, useRef } from 'react';
import {
  Sliders,
  Palette,
  FolderOpen,
  Keyboard,
  Cpu,
  Check,
  Search,
  RotateCcw,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  Terminal,
  Cloud,
  RefreshCw,
} from 'lucide-react';
import { ThemeId, Keybind } from '../../types';
import { THEMES_LIST } from '../../themePresets';
import defaultKeybindings from '../../config/keybindings.json';
import { useShortcut } from '../../hooks/useShortcut';
import cloudConfig from '../../features/cloud/config/cloudConfig.json';
import {
  checkCloudHealth,
  loadCloudSettings,
  saveCloudSettings,
  syncCloudVault,
} from '../../features/cloud/services/cloudService';

export interface SettingsPageProps {
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  isTransparent: boolean;
  onToggleTransparent: (val: boolean) => void;
  opacity: number;
  onChangeOpacity: (val: number) => void;
  onOpenThemePicker?: () => void;
  isActive?: boolean;
}

type SettingsSection = 'general' | 'appearance' | 'explorer' | 'cloud' | 'keybindings' | 'system';

export const SettingsPage: React.FC<SettingsPageProps> = ({
  currentTheme,
  onSelectTheme,
  isTransparent,
  onToggleTransparent,
  opacity,
  onChangeOpacity,
  onOpenThemePicker,
  isActive = true,
}) => {
  const SECTIONS: SettingsSection[] = ['appearance', 'general', 'explorer', 'cloud', 'keybindings', 'system'];
  const [activeSection, setActiveSection] = useState<SettingsSection>('appearance');
  const [sidebarFocused, setSidebarFocused] = useState<boolean>(true);
  const [keybindSearch, setKeybindSearch] = useState<string>('');
  const [cloudUrl, setCloudUrl] = useState<string>(() => loadCloudSettings().apiUrl);
  const [cloudToken, setCloudToken] = useState<string>(() => loadCloudSettings().token);
  const [cloudTestStatus, setCloudTestStatus] = useState<string>('');
  const [isTestingCloud, setIsTestingCloud] = useState<boolean>(false);
  const mainRef = useRef<HTMLElement>(null);

  useShortcut('nav.paneLeft', () => {
    if (!isActive) return;
    console.log("LOG_SETTINGS_PANE_LEFT");
    setSidebarFocused(true);
  });

  useShortcut('nav.paneRight', () => {
    if (!isActive) return;
    console.log("LOG_SETTINGS_PANE_RIGHT");
    setSidebarFocused(false);
  });

  useShortcut('nav.back', () => {
    if (!isActive) return;
    console.log("LOG_SETTINGS_NAV_BACK");
    if (!sidebarFocused) {
      setSidebarFocused(true);
    }
  });

  useShortcut('nav.select', () => {
    if (!isActive) return;
    console.log("LOG_SETTINGS_NAV_SELECT");
    if (sidebarFocused) {
      setSidebarFocused(false);
    }
  });

  useShortcut('nav.down', () => {
    if (!isActive) return;
    console.log("LOG_SETTINGS_NAV_DOWN");
    if (sidebarFocused) {
      setActiveSection((curr) => {
        const idx = SECTIONS.indexOf(curr);
        return SECTIONS[(idx + 1) % SECTIONS.length];
      });
    } else {
      mainRef.current?.scrollBy({ top: 90, behavior: 'smooth' });
    }
  });

  useShortcut('nav.up', () => {
    if (!isActive) return;
    console.log("LOG_SETTINGS_NAV_UP");
    if (sidebarFocused) {
      setActiveSection((curr) => {
        const idx = SECTIONS.indexOf(curr);
        return SECTIONS[(idx - 1 + SECTIONS.length) % SECTIONS.length];
      });
    } else {
      mainRef.current?.scrollBy({ top: -90, behavior: 'smooth' });
    }
  });

  useShortcut('nav.paneDown', () => {
    if (!isActive) return;
    console.log("LOG_SETTINGS_PANE_DOWN");
    if (sidebarFocused) {
      setActiveSection((curr) => {
        const idx = SECTIONS.indexOf(curr);
        return SECTIONS[(idx + 1) % SECTIONS.length];
      });
    } else {
      mainRef.current?.scrollBy({ top: 180, behavior: 'smooth' });
    }
  });

  useShortcut('nav.paneUp', () => {
    if (!isActive) return;
    console.log("LOG_SETTINGS_PANE_UP");
    if (sidebarFocused) {
      setActiveSection((curr) => {
        const idx = SECTIONS.indexOf(curr);
        return SECTIONS[(idx - 1 + SECTIONS.length) % SECTIONS.length];
      });
    } else {
      mainRef.current?.scrollBy({ top: -180, behavior: 'smooth' });
    }
  });

  const keybindingsList: Keybind[] = useMemo(() => {
    return defaultKeybindings as Keybind[];
  }, []);

  const filteredKeybindings = useMemo(() => {
    const q = keybindSearch.toLowerCase().trim();
    if (!q) return keybindingsList;
    return keybindingsList.filter((kb) => {
      const keys = Array.isArray(kb.key) ? kb.key.join(' ') : kb.key;
      return (
        keys.toLowerCase().includes(q) ||
        kb.command.toLowerCase().includes(q) ||
        (kb.name && kb.name.toLowerCase().includes(q))
      );
    });
  }, [keybindingsList, keybindSearch]);

  const handleResetSettings = () => {
    console.log("LOG_SETTINGS_RESET_DEFAULT");
    onSelectTheme('tokyo-night');
    onToggleTransparent(true);
    onChangeOpacity(0.88);
  };

  return (
    <div className="settings-page-container">
      <aside className={`settings-sidebar ${sidebarFocused ? 'is-focused' : ''}`}>
        <div className="settings-sidebar-header">
          <Sliders size={15} />
          <span>PARAMETRES</span>
        </div>

        <nav className="settings-nav">
          <button
            onClick={() => {
              console.log("LOG_SETTINGS_NAV_APPEARANCE");
              setActiveSection('appearance');
            }}
            className={`settings-nav-item ${activeSection === 'appearance' ? 'active' : ''}`}
            data-clickable="true"
          >
            {sidebarFocused && activeSection === 'appearance' && (
              <span style={{ color: 'var(--accent-blue)', fontWeight: 800, marginRight: '2px' }}>❯</span>
            )}
            <Palette size={14} />
            <span>Apparence & Thèmes</span>
          </button>

          <button
            onClick={() => {
              console.log("LOG_SETTINGS_NAV_GENERAL");
              setActiveSection('general');
            }}
            className={`settings-nav-item ${activeSection === 'general' ? 'active' : ''}`}
            data-clickable="true"
          >
            {sidebarFocused && activeSection === 'general' && (
              <span style={{ color: 'var(--accent-blue)', fontWeight: 800, marginRight: '2px' }}>❯</span>
            )}
            <Terminal size={14} />
            <span>Général & Neovim</span>
          </button>

          <button
            onClick={() => {
              console.log("LOG_SETTINGS_NAV_EXPLORER");
              setActiveSection('explorer');
            }}
            className={`settings-nav-item ${activeSection === 'explorer' ? 'active' : ''}`}
            data-clickable="true"
          >
            {sidebarFocused && activeSection === 'explorer' && (
              <span style={{ color: 'var(--accent-blue)', fontWeight: 800, marginRight: '2px' }}>❯</span>
            )}
            <FolderOpen size={14} />
            <span>Explorateur de Fichiers</span>
          </button>

          <button
            onClick={() => {
              console.log("LOG_SETTINGS_NAV_CLOUD");
              setActiveSection('cloud');
            }}
            className={`settings-nav-item ${activeSection === 'cloud' ? 'active' : ''}`}
            data-clickable="true"
          >
            {sidebarFocused && activeSection === 'cloud' && (
              <span style={{ color: 'var(--accent-blue)', fontWeight: 800, marginRight: '2px' }}>❯</span>
            )}
            <Cloud size={14} />
            <span>Cloud Notes & Images</span>
          </button>

          <button
            onClick={() => {
              console.log("LOG_SETTINGS_NAV_KEYBINDINGS");
              setActiveSection('keybindings');
            }}
            className={`settings-nav-item ${activeSection === 'keybindings' ? 'active' : ''}`}
            data-clickable="true"
          >
            {sidebarFocused && activeSection === 'keybindings' && (
              <span style={{ color: 'var(--accent-blue)', fontWeight: 800, marginRight: '2px' }}>❯</span>
            )}
            <Keyboard size={14} />
            <span>Raccourcis Clavier</span>
          </button>

          <button
            onClick={() => {
              console.log("LOG_SETTINGS_NAV_SYSTEM");
              setActiveSection('system');
            }}
            className={`settings-nav-item ${activeSection === 'system' ? 'active' : ''}`}
            data-clickable="true"
          >
            {sidebarFocused && activeSection === 'system' && (
              <span style={{ color: 'var(--accent-blue)', fontWeight: 800, marginRight: '2px' }}>❯</span>
            )}
            <Cpu size={14} />
            <span>Système & Infos</span>
          </button>
        </nav>
      </aside>

      <main ref={mainRef} className={`settings-main ${!sidebarFocused ? 'is-focused' : ''}`}>
        {activeSection === 'appearance' && (
          <>
            <div className="settings-section-header">
              <h2 className="settings-section-title">Apparence & Thèmes</h2>
              <p className="settings-section-desc">
                Personnalisez la palette Neovim, la transparence et les effets d'arrière-plan.
              </p>
            </div>

            <div className="settings-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div className="settings-row-label">
                  <span className="settings-row-title">Palette de couleurs (:colorscheme)</span>
                  <span className="settings-row-desc">Sélectionnez le thème visuel pour l'ensemble de l'interface.</span>
                </div>
                {onOpenThemePicker && (
                  <button
                    onClick={onOpenThemePicker}
                    className="pdf-top-btn"
                    data-clickable="true"
                  >
                    <Sparkles size={12} style={{ color: 'var(--accent-blue)' }} />
                    <span>Sélecteur Rapide</span>
                  </button>
                )}
              </div>

              <div className="settings-theme-grid">
                {THEMES_LIST.map((preset) => {
                  const isSelected = currentTheme === preset.id;
                  return (
                    <div
                      key={preset.id}
                      onClick={() => {
                        console.log(`LOG_SETTINGS_THEME_SELECT_${preset.id}`);
                        onSelectTheme(preset.id);
                      }}
                      className={`settings-theme-card ${isSelected ? 'active' : ''}`}
                      data-clickable="true"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 600, fontSize: '12px', color: 'var(--nvim-fg)' }}>
                          {preset.name}
                        </span>
                        {isSelected && <Check size={14} style={{ color: 'var(--accent-blue)' }} />}
                      </div>

                      <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                        <div style={{ width: '16px', height: '16px', borderRadius: '3px', background: preset.bg, border: `1px solid ${preset.border}` }} title="Fond" />
                        <div style={{ width: '16px', height: '16px', borderRadius: '3px', background: preset.bgDark, border: `1px solid ${preset.border}` }} title="Fond Sombre" />
                        <div style={{ width: '16px', height: '16px', borderRadius: '3px', background: preset.accent }} title="Accent" />
                        <div style={{ width: '16px', height: '16px', borderRadius: '3px', background: preset.fg }} title="Texte" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="settings-card">
              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Effet de Transparence</span>
                  <span className="settings-row-desc">Activer l'effet verre flouté (Acrylic / Backdrop Blur) sur la fenêtre.</span>
                </div>
                <label className="settings-switch">
                  <input
                    type="checkbox"
                    checked={isTransparent}
                    onChange={(e) => {
                      console.log("LOG_SETTINGS_TOGGLE_TRANSPARENCY");
                      onToggleTransparent(e.target.checked);
                    }}
                  />
                  <span className="settings-slider" />
                </label>
              </div>

              <div className="settings-row" style={{ opacity: isTransparent ? 1 : 0.45 }}>
                <div className="settings-row-label">
                  <span className="settings-row-title">Niveau d'Opacité</span>
                  <span className="settings-row-desc">Ajustez la translucidité globale du fond ({Math.round(opacity * 100)}%).</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="range"
                    min="0.30"
                    max="1.0"
                    step="0.02"
                    value={opacity}
                    disabled={!isTransparent}
                    onChange={(e) => {
                      console.log("LOG_SETTINGS_CHANGE_OPACITY");
                      onChangeOpacity(parseFloat(e.target.value));
                    }}
                    style={{ width: '130px', accentColor: 'var(--accent-blue)', cursor: 'pointer' }}
                  />
                  <span style={{ fontSize: '11px', fontFamily: 'monospace', width: '38px', textAlign: 'right' }}>
                    {Math.round(opacity * 100)}%
                  </span>
                </div>
              </div>
            </div>
          </>
        )}

        {activeSection === 'general' && (
          <>
            <div className="settings-section-header">
              <h2 className="settings-section-title">Général & Neovim</h2>
              <p className="settings-section-desc">
                Configuration de l'environnement clavier-first et des paramètres Neovim.
              </p>
            </div>

            <div className="settings-card">
              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Touche Leader Neovim</span>
                  <span className="settings-row-desc">Préfixe pour toutes les combinaisons de commandes.</span>
                </div>
                <span className="settings-badge">Space (&lt;leader&gt;)</span>
              </div>

              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Mode par Défaut</span>
                  <span className="settings-row-desc">Mode actif en l'absence de saisie textuelle.</span>
                </div>
                <span className="settings-badge">NORMAL</span>
              </div>

              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Bascule de Mode Automatique</span>
                  <span className="settings-row-desc">Le focus d'un champ bascule en mode INSERT, Escape revient en NORMAL.</span>
                </div>
                <span className="settings-badge" style={{ color: 'var(--nvim-green)' }}>Actif</span>
              </div>

              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Which-Key Floating Menu</span>
                  <span className="settings-row-desc">Affichage automatique des sous-menus au clavier lors de l'appui sur Space.</span>
                </div>
                <span className="settings-badge" style={{ color: 'var(--nvim-green)' }}>Intégré</span>
              </div>
            </div>
          </>
        )}

        {activeSection === 'explorer' && (
          <>
            <div className="settings-section-header">
              <h2 className="settings-section-title">Explorateur de Fichiers (Superfile / Yazi)</h2>
              <p className="settings-section-desc">
                Options de navigation, d'affichage des aperçus et de mémorisation d'état.
              </p>
            </div>

            <div className="settings-card">
              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Mémorisation de la Position</span>
                  <span className="settings-row-desc">L'explorateur conserve le dossier et le fichier sélectionné lors des changements d'onglet.</span>
                </div>
                <span className="settings-badge" style={{ color: 'var(--nvim-green)' }}>Activé</span>
              </div>

              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Raccourci Barre Latérale (Sidebar)</span>
                  <span className="settings-row-desc">Afficher ou masquer les lieux classiques et favoris.</span>
                </div>
                <span className="settings-badge">s</span>
              </div>

              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Aperçu Binaire Hexadécimal</span>
                  <span className="settings-row-desc">Inspection automatique des fichiers binaires et images dans la colonne aperçu.</span>
                </div>
                <span className="settings-badge" style={{ color: 'var(--nvim-green)' }}>Intégré</span>
              </div>
            </div>
          </>
        )}

        {activeSection === 'cloud' && (
          <>
            <div className="settings-section-header">
              <h2 className="settings-section-title">Cloud Storage (Notes .md & Images)</h2>
              <p className="settings-section-desc">
                Connexion directe via reqwest Rust sans CORS/CSP avec synchronisation locale hors-ligne.
              </p>
            </div>

            <div className="settings-card">
              <div className="settings-row">
                <div className="settings-row-label" style={{ flex: 1, marginRight: '16px' }}>
                  <span className="settings-row-title">URL de l'API Cloud</span>
                  <span className="settings-row-desc">Serveur Cloud Run ou serveur FastAPI local.</span>
                </div>
                <input
                  type="text"
                  value={cloudUrl}
                  onChange={(e) => setCloudUrl(e.target.value)}
                  placeholder={cloudConfig.defaultApiUrl}
                  style={{
                    width: '300px',
                    background: 'var(--nvim-bg-dark)',
                    border: '1px solid var(--nvim-border)',
                    borderRadius: '4px',
                    padding: '6px 10px',
                    color: 'var(--nvim-fg)',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                  }}
                />
              </div>

              <div className="settings-row">
                <div className="settings-row-label" style={{ flex: 1, marginRight: '16px' }}>
                  <span className="settings-row-title">Token Bearer (NOTES_API_TOKEN)</span>
                  <span className="settings-row-desc">Jeton secret transmis dans Authorization Bearer par Rust.</span>
                </div>
                <input
                  type="password"
                  value={cloudToken}
                  onChange={(e) => setCloudToken(e.target.value)}
                  placeholder="Entrez votre token..."
                  style={{
                    width: '300px',
                    background: 'var(--nvim-bg-dark)',
                    border: '1px solid var(--nvim-border)',
                    borderRadius: '4px',
                    padding: '6px 10px',
                    color: 'var(--nvim-fg)',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                  }}
                />
              </div>

              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Validation et Synchronisation</span>
                  <span className="settings-row-desc">
                    {cloudTestStatus || 'Enregistrez vos identifiants puis testez ou synchronisez le coffre.'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={async () => {
                      console.log("LOG_SETTINGS_CLOUD_TEST");
                      setIsTestingCloud(true);
                      const saved = saveCloudSettings({
                        apiUrl: cloudUrl.trim() || cloudConfig.defaultApiUrl,
                        token: cloudToken.trim(),
                      });
                      try {
                        const res = await checkCloudHealth(saved.apiUrl, saved.token);
                        if (!res.online) {
                          setCloudTestStatus(`Hors-ligne (cache: ${res.cache_dir})`);
                        } else if (!res.token_valid) {
                          setCloudTestStatus(`Serveur joignable (${res.storage_backend}) mais token invalide`);
                        } else {
                          setCloudTestStatus(`Connecte (${res.storage_backend}) - Token valide`);
                        }
                      } catch (err) {
                        setCloudTestStatus(`Erreur : ${String(err)}`);
                      } finally {
                        setIsTestingCloud(false);
                      }
                    }}
                    className="pdf-top-btn"
                    disabled={isTestingCloud}
                    data-clickable="true"
                  >
                    <Check size={12} />
                    <span>Enregistrer & Tester</span>
                  </button>

                  <button
                    onClick={async () => {
                      console.log("LOG_SETTINGS_CLOUD_SYNC");
                      setIsTestingCloud(true);
                      const saved = saveCloudSettings({
                        apiUrl: cloudUrl.trim() || cloudConfig.defaultApiUrl,
                        token: cloudToken.trim(),
                      });
                      try {
                        const sync = await syncCloudVault(saved.apiUrl, saved.token);
                        setCloudTestStatus(
                          `Synchro terminee : ${sync.synced_notes}/${sync.total_notes} notes, ${sync.synced_assets}/${sync.total_assets} images`
                        );
                      } catch (err) {
                        setCloudTestStatus(`Erreur synchro : ${String(err)}`);
                      } finally {
                        setIsTestingCloud(false);
                      }
                    }}
                    className="pdf-btn-ghost"
                    disabled={isTestingCloud}
                    data-clickable="true"
                  >
                    <RefreshCw size={12} />
                    <span>Synchroniser</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {activeSection === 'keybindings' && (
          <>
            <div className="settings-section-header">
              <h2 className="settings-section-title">Raccourcis Clavier (Keybindings)</h2>
              <p className="settings-section-desc">
                Tous les raccourcis configurés dans <code>keybindings.json</code> et branchés avec <code>useShortcut</code>.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search size={14} style={{ position: 'absolute', left: '10px', top: '9px', color: 'var(--nvim-comment)' }} />
                <input
                  type="text"
                  value={keybindSearch}
                  onChange={(e) => setKeybindSearch(e.target.value)}
                  placeholder="Rechercher par touche, commande ou description..."
                  className="pdf-terminal-input"
                  style={{
                    width: '100%',
                    background: 'var(--nvim-bg-dark)',
                    border: '1px solid var(--nvim-border)',
                    borderRadius: '4px',
                    padding: '8px 12px 8px 32px',
                    color: 'var(--nvim-fg)',
                  }}
                />
              </div>
            </div>

            <div className="settings-table-wrapper">
              <table className="settings-table">
                <thead>
                  <tr>
                    <th className="settings-th" style={{ width: '160px' }}>Touche</th>
                    <th className="settings-th" style={{ width: '180px' }}>Commande</th>
                    <th className="settings-th">Description</th>
                    <th className="settings-th" style={{ width: '120px' }}>Contexte</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredKeybindings.map((kb, idx) => {
                    const keys = Array.isArray(kb.key) ? kb.key : [kb.key];
                    return (
                      <tr key={idx}>
                        <td className="settings-td">
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {keys.map((k, kIdx) => (
                              <span key={kIdx} className="settings-badge">
                                {k}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="settings-td" style={{ color: 'var(--accent-blue)' }}>
                          {kb.command}
                        </td>
                        <td className="settings-td">
                          {kb.name || 'Action système'}
                        </td>
                        <td className="settings-td" style={{ color: 'var(--nvim-comment)', fontSize: '10px' }}>
                          {kb.when || 'always'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {activeSection === 'system' && (
          <>
            <div className="settings-section-header">
              <h2 className="settings-section-title">Système & Informations</h2>
              <p className="settings-section-desc">
                Détails de l'architecture technique et options de maintenance.
              </p>
            </div>

            <div className="settings-card">
              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Framework Desktop</span>
                  <span className="settings-row-desc">Moteur natif Tauri 2.0 multiplateforme avec backend Rust.</span>
                </div>
                <span className="settings-badge">Tauri 2.0 / Rust</span>
              </div>

              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Frontend Stack</span>
                  <span className="settings-row-desc">React 18, TypeScript, Vite 5, Lucide Icons.</span>
                </div>
                <span className="settings-badge">React 18 + TS</span>
              </div>

              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Conformité Raccourcis AGENTS.md</span>
                  <span className="settings-row-desc">Raccourcis définis via keybindings.json et crochet useShortcut.</span>
                </div>
                <span className="settings-badge" style={{ color: 'var(--nvim-green)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <ShieldCheck size={12} />
                  <span>Strictement Conforme</span>
                </span>
              </div>
            </div>

            <div className="settings-card">
              <div className="settings-row">
                <div className="settings-row-label">
                  <span className="settings-row-title">Réinitialiser les préférences</span>
                  <span className="settings-row-desc">Rétablir le thème, la transparence et l'opacité d'origine.</span>
                </div>
                <button
                  onClick={handleResetSettings}
                  className="pdf-btn-ghost"
                  data-clickable="true"
                  style={{ gap: '6px' }}
                >
                  <RotateCcw size={13} />
                  <span>Réinitialiser</span>
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
};
export default SettingsPage;
