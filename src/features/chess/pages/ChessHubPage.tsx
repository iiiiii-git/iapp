import React, { useState, useEffect, useRef } from 'react';
import { SavedGame, ChessComGameItem, ChessComData } from '../types/chess.types';
import { getAllSavedGames, deleteSavedGame } from '../services/chessDb';
import { fetchAllChessComData } from '../services/chessComApi';
import chessConfig from '../config/chessConfig.json';
import { useShortcut } from '../../../hooks/useShortcut';
import { Play, Trash2, ExternalLink, RefreshCw, User, Trophy, Database, Globe, Info, FileText } from 'lucide-react';

interface ChessHubPageProps {
  onSelectGameToAnalyze: (pgn: string, gameSaved?: SavedGame, white?: string, black?: string) => void;
  isActive?: boolean;
}

type HubPaneId = 'sources' | 'gamesList' | 'details';

export const ChessHubPage: React.FC<ChessHubPageProps> = ({ onSelectGameToAnalyze, isActive = true }) => {
  const [activeTab, setActiveTab] = useState<'saved' | 'chesscom'>('saved');
  const [focusedPane, setFocusedPane] = useState<HubPaneId>('gamesList');
  const [savedGames, setSavedGames] = useState<SavedGame[]>([]);
  const [selectedSavedIndex, setSelectedSavedIndex] = useState(0);
  const [isLoadingSaved, setIsLoadingSaved] = useState(false);

  const [username, setUsername] = useState(chessConfig.defaultPlayerUsername);
  const [chessComData, setChessComData] = useState<ChessComData | null>(null);
  const [selectedOnlineIndex, setSelectedOnlineIndex] = useState(0);
  const [isLoadingOnline, setIsLoadingOnline] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  const tableContainerRef = useRef<HTMLDivElement>(null);

  const loadSaved = async () => {
    setIsLoadingSaved(true);
    console.log('LOG_CHESS_LOAD_SAVED_GAMES');
    try {
      const games = await getAllSavedGames();
      setSavedGames(games);
      if (selectedSavedIndex >= games.length) {
        setSelectedSavedIndex(Math.max(0, games.length - 1));
      }
    } catch (err) {
      console.error('LOG_CHESS_LOAD_SAVED_ERROR', err);
    } finally {
      setIsLoadingSaved(false);
    }
  };

  const loadOnline = async (userToFetch = username) => {
    setIsLoadingOnline(true);
    setOnlineError(null);
    console.log(`LOG_CHESS_FETCH_ONLINE_${userToFetch}`);
    try {
      const data = await fetchAllChessComData(userToFetch);
      setChessComData(data);
      if (selectedOnlineIndex >= data.recent_games.length) {
        setSelectedOnlineIndex(Math.max(0, data.recent_games.length - 1));
      }
    } catch (err: any) {
      setOnlineError(err.message || 'Impossible de charger les donnees Chess.com');
    } finally {
      setIsLoadingOnline(false);
    }
  };

  useEffect(() => {
    loadSaved();
    loadOnline();
  }, []);

  const currentOnlineGames = chessComData?.recent_games || [];
  const currentTotal = activeTab === 'saved' ? savedGames.length : currentOnlineGames.length;
  const currentIndex = activeTab === 'saved' ? selectedSavedIndex : selectedOnlineIndex;

  const reconstructOnlinePgn = (item: ChessComGameItem): string => {
    const moves = item.pgn.moves || [];
    let pgnMoves = '';
    for (let i = 0; i < moves.length; i += 2) {
      const turn = Math.floor(i / 2) + 1;
      const whiteMove = moves[i] || '';
      const blackMove = moves[i + 1] || '';
      pgnMoves += `${turn}. ${whiteMove} ${blackMove} `;
    }
    return `[Event "Chess.com"]\n[White "${item.white}"]\n[Black "${item.black}"]\n[Result "${item.result}"]\n\n${pgnMoves.trim()} ${item.result}`;
  };

  const handleLaunchCurrentGame = () => {
    console.log('LOG_CHESS_HUB_LAUNCH_ANALYSIS');
    if (activeTab === 'saved') {
      const target = savedGames[selectedSavedIndex];
      if (target) {
        onSelectGameToAnalyze(target.pgn, target, target.white, target.black);
      }
    } else {
      const target = currentOnlineGames[selectedOnlineIndex];
      if (target) {
        const pgnString = reconstructOnlinePgn(target);
        onSelectGameToAnalyze(pgnString, undefined, target.white, target.black);
      }
    }
  };

  const handleDeleteGame = async (id?: number) => {
    if (!id) return;
    console.log(`LOG_CHESS_DELETE_GAME_${id}`);
    await deleteSavedGame(id);
    await loadSaved();
  };

  useShortcut('nav.paneLeft', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_HUB_PANE_LEFT');
    if (focusedPane === 'details') {
      setFocusedPane('gamesList');
    } else if (focusedPane === 'gamesList') {
      setFocusedPane('sources');
    }
  });

  useShortcut('nav.paneRight', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_HUB_PANE_RIGHT');
    if (focusedPane === 'sources') {
      setFocusedPane('gamesList');
    } else if (focusedPane === 'gamesList') {
      setFocusedPane('details');
    }
  });

  useShortcut('nav.paneDown', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_HUB_PANE_DOWN');
    if (focusedPane === 'sources') {
      setActiveTab('chesscom');
    }
  });

  useShortcut('nav.paneUp', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_HUB_PANE_UP');
    if (focusedPane === 'sources') {
      setActiveTab('saved');
    }
  });

  useShortcut('nav.down', () => {
    if (!isActive) return;
    if (focusedPane === 'sources') {
      console.log('LOG_CHESS_SOURCES_NEXT');
      setActiveTab('chesscom');
    } else if (focusedPane === 'gamesList') {
      console.log('LOG_CHESS_GAME_ROW_DOWN');
      if (activeTab === 'saved') {
        setSelectedSavedIndex((prev) => Math.min(savedGames.length - 1, prev + 1));
      } else {
        setSelectedOnlineIndex((prev) => Math.min(currentOnlineGames.length - 1, prev + 1));
      }
    }
  });

  useShortcut('nav.up', () => {
    if (!isActive) return;
    if (focusedPane === 'sources') {
      console.log('LOG_CHESS_SOURCES_PREV');
      setActiveTab('saved');
    } else if (focusedPane === 'gamesList') {
      console.log('LOG_CHESS_GAME_ROW_UP');
      if (activeTab === 'saved') {
        setSelectedSavedIndex((prev) => Math.max(0, prev - 1));
      } else {
        setSelectedOnlineIndex((prev) => Math.max(0, prev - 1));
      }
    }
  });

  useShortcut('nav.select', () => {
    if (!isActive) return;
    console.log('LOG_CHESS_HUB_SELECT_TRIGGER');
    if (focusedPane === 'sources') {
      setFocusedPane('gamesList');
    } else {
      handleLaunchCurrentGame();
    }
  });

  const selectedSavedGame = savedGames[selectedSavedIndex];
  const selectedOnlineGame = currentOnlineGames[selectedOnlineIndex];

  return (
    <div className="chess-container">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--nvim-border)', paddingBottom: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Database size={15} style={{ color: 'var(--accent-blue)' }} />
          <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--accent-blue)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Hub Echecs & Parties
          </span>
        </div>
      </div>

      <div className="chess-hub-grid">
        <div
          className={`panel ${focusedPane === 'sources' ? 'active is-focused' : ''}`}
          onClick={() => {
            console.log('LOG_CHESS_FOCUS_PANE_SOURCES');
            setFocusedPane('sources');
          }}
        >
          <div className="panel-header">
            <span>Sources</span>
          </div>

          <div className="panel-body" style={{ padding: '8px 0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div
              className={`lazy-item ${activeTab === 'saved' ? 'selected' : ''}`}
              onClick={() => {
                console.log('LOG_CHESS_SELECT_SOURCE_SAVED');
                setActiveTab('saved');
                setFocusedPane('gamesList');
              }}
            >
              <Database size={14} style={{ color: activeTab === 'saved' ? 'var(--accent-blue)' : 'var(--nvim-comment)' }} />
              <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Parties locales SQLite</span>
                <span style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '3px', background: 'var(--nvim-bg-dark)', color: 'var(--nvim-comment)' }}>
                  {savedGames.length}
                </span>
              </div>
            </div>

            <div
              className={`lazy-item ${activeTab === 'chesscom' ? 'selected' : ''}`}
              onClick={() => {
                console.log('LOG_CHESS_SELECT_SOURCE_ONLINE');
                setActiveTab('chesscom');
                setFocusedPane('gamesList');
              }}
            >
              <Globe size={14} style={{ color: activeTab === 'chesscom' ? 'var(--accent-blue)' : 'var(--nvim-comment)' }} />
              <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Parties Chess.com</span>
                <span style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '3px', background: 'var(--nvim-bg-dark)', color: 'var(--nvim-comment)' }}>
                  {currentOnlineGames.length}
                </span>
              </div>
            </div>

            {activeTab === 'chesscom' && (
              <div style={{ padding: '10px 10px 0 10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '11px', color: 'var(--nvim-comment)', fontWeight: 600 }}>Joueur public :</div>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <input
                    type="text"
                    className="chess-input-field"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Pseudo Chess.com"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        loadOnline(username);
                      }
                    }}
                  />
                  <button
                    className="chess-action-btn"
                    onClick={() => loadOnline(username)}
                    disabled={isLoadingOnline}
                    title="Actualiser"
                  >
                    <RefreshCw size={12} />
                  </button>
                </div>

                {chessComData && (
                  <div className="callout callout-cyan" style={{ fontSize: '11px', marginTop: '4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                      <Trophy size={13} style={{ color: 'var(--nvim-yellow)' }} />
                      <span>Elo Rapide: {chessComData.rapid_stats.rating || 'N/A'}</span>
                    </div>
                    {chessComData.rapid_stats.record && (
                      <div style={{ color: 'var(--nvim-comment)', marginTop: '2px', fontSize: '10px' }}>
                        {chessComData.rapid_stats.record.win || 0}V - {chessComData.rapid_stats.record.loss || 0}D - {chessComData.rapid_stats.record.draw || 0}N
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div
          className={`panel ${focusedPane === 'gamesList' ? 'active is-focused' : ''}`}
          onClick={() => {
            console.log('LOG_CHESS_FOCUS_PANE_GAMES');
            setFocusedPane('gamesList');
          }}
        >
          <div className="panel-header">
            <span>
              {activeTab === 'saved' ? 'Parties Enregistrees' : 'Parties Recentes Chess.com'} ({currentTotal})
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '10px', color: 'var(--nvim-comment)' }}>
                {currentTotal > 0 ? `${currentIndex + 1} / ${currentTotal}` : '0 / 0'}
              </span>
              <button
                className="chess-action-btn"
                onClick={activeTab === 'saved' ? loadSaved : () => loadOnline(username)}
                style={{ padding: '2px 6px' }}
                title="Recharger la liste"
              >
                <RefreshCw size={10} />
              </button>
            </div>
          </div>

          <div className="panel-body" ref={tableContainerRef} style={{ padding: 0 }}>
            {activeTab === 'saved' ? (
              isLoadingSaved ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--nvim-comment)', fontSize: '12px' }}>
                  Chargement de la base SQLite...
                </div>
              ) : savedGames.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--nvim-comment)', fontSize: '12px' }}>
                  Aucune partie enregistree.
                </div>
              ) : (
                <table className="chess-table">
                  <thead>
                    <tr>
                      <th style={{ width: '28px' }}>#</th>
                      <th>Blancs</th>
                      <th>Noirs</th>
                      <th>Resultat</th>
                      <th>Categorie</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {savedGames.map((game, index) => {
                      const isSelected = selectedSavedIndex === index;
                      return (
                        <tr
                          key={game.id || index}
                          className={isSelected ? 'selected' : ''}
                          onClick={() => {
                            console.log(`LOG_CHESS_SELECT_ROW_${index}`);
                            setSelectedSavedIndex(index);
                            setFocusedPane('gamesList');
                          }}
                          onDoubleClick={handleLaunchCurrentGame}
                          style={{ cursor: 'pointer' }}
                        >
                          <td style={{ color: 'var(--nvim-comment)', fontFamily: 'monospace' }}>{index + 1}</td>
                          <td style={{ fontWeight: 600 }}>{game.white}</td>
                          <td style={{ fontWeight: 600 }}>{game.black}</td>
                          <td style={{ fontFamily: 'monospace' }}>{game.result}</td>
                          <td>
                            <span style={{ padding: '2px 6px', borderRadius: '3px', background: 'var(--nvim-bg-dark)', fontSize: '10px' }}>
                              {game.category}
                            </span>
                          </td>
                          <td style={{ color: 'var(--nvim-comment)' }}>{game.date}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )
            ) : isLoadingOnline ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--nvim-comment)', fontSize: '12px' }}>
                Recuperation des parties Chess.com...
              </div>
            ) : onlineError ? (
              <div style={{ padding: '20px', color: 'var(--nvim-red)', fontSize: '12px' }}>
                {onlineError}
              </div>
            ) : currentOnlineGames.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--nvim-comment)', fontSize: '12px' }}>
                Aucune partie trouvee pour ce joueur.
              </div>
            ) : (
              <table className="chess-table">
                <thead>
                  <tr>
                    <th style={{ width: '28px' }}>#</th>
                    <th>Blancs</th>
                    <th>Noirs</th>
                    <th>Resultat</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {currentOnlineGames.map((game, index) => {
                    const isSelected = selectedOnlineIndex === index;
                    return (
                      <tr
                        key={index}
                        className={isSelected ? 'selected' : ''}
                        onClick={() => {
                          console.log(`LOG_CHESS_SELECT_ONLINE_ROW_${index}`);
                          setSelectedOnlineIndex(index);
                          setFocusedPane('gamesList');
                        }}
                        onDoubleClick={handleLaunchCurrentGame}
                        style={{ cursor: 'pointer' }}
                      >
                        <td style={{ color: 'var(--nvim-comment)', fontFamily: 'monospace' }}>{index + 1}</td>
                        <td style={{ fontWeight: 600 }}>{game.white}</td>
                        <td style={{ fontWeight: 600 }}>{game.black}</td>
                        <td style={{ fontFamily: 'monospace' }}>{game.result}</td>
                        <td style={{ color: 'var(--nvim-comment)' }}>{game.end_time}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div
          className={`panel ${focusedPane === 'details' ? 'active is-focused' : ''}`}
          onClick={() => {
            console.log('LOG_CHESS_FOCUS_PANE_DETAILS');
            setFocusedPane('details');
          }}
        >
          <div className="panel-header">
            <span>Apercu & Actions</span>
          </div>

          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {activeTab === 'saved' && selectedSavedGame ? (
              <>
                <div className="callout callout-cyan">
                  <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--accent-blue)', marginBottom: '4px' }}>
                    {selectedSavedGame.white} vs {selectedSavedGame.black}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--nvim-fg)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                    <span>Score : <strong>{selectedSavedGame.result}</strong></span>
                    <span>Date : {selectedSavedGame.date}</span>
                    <span>Catégorie : <strong>{selectedSavedGame.category}</strong></span>
                    <span>Notes : {selectedSavedGame.comments?.length || 0}</span>
                  </div>
                </div>

                {selectedSavedGame.comments_general && (
                  <div className="callout" style={{ fontSize: '11px' }}>
                    <div style={{ fontWeight: 600, color: 'var(--nvim-comment)', marginBottom: '2px' }}>Commentaire :</div>
                    <div>{selectedSavedGame.comments_general}</div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                  <button
                    className="chess-action-btn btn-primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={handleLaunchCurrentGame}
                  >
                    <Play size={13} />
                    <span>Lancer l'analyse</span>
                  </button>

                  <button
                    className="chess-action-btn btn-danger"
                    onClick={() => handleDeleteGame(selectedSavedGame.id)}
                    title="Supprimer la partie de SQLite"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                {selectedSavedGame.url && (
                  <a
                    href={selectedSavedGame.url}
                    target="_blank"
                    rel="noreferrer"
                    className="chess-action-btn"
                    style={{ justifyContent: 'center', textDecoration: 'none' }}
                  >
                    <ExternalLink size={12} />
                    <span>Ouvrir sur Chess.com</span>
                  </a>
                )}

                <div style={{ marginTop: '6px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ fontSize: '11px', color: 'var(--nvim-comment)', fontWeight: 600, marginBottom: '4px' }}>
                    Texte PGN :
                  </div>
                  <pre
                    style={{
                      margin: 0,
                      padding: '8px',
                      background: 'var(--nvim-bg-dark)',
                      border: '1px solid var(--nvim-border)',
                      borderRadius: '4px',
                      fontSize: '10px',
                      fontFamily: 'monospace',
                      color: 'var(--nvim-fg)',
                      whiteSpace: 'pre-wrap',
                      overflowY: 'auto',
                      maxHeight: '180px',
                    }}
                  >
                    {selectedSavedGame.pgn}
                  </pre>
                </div>
              </>
            ) : activeTab === 'chesscom' && selectedOnlineGame ? (
              <>
                <div className="callout callout-cyan">
                  <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--accent-blue)', marginBottom: '4px' }}>
                    {selectedOnlineGame.white} vs {selectedOnlineGame.black}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--nvim-fg)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
                    <span>Score : <strong>{selectedOnlineGame.result}</strong></span>
                    <span>Date : {selectedOnlineGame.end_time}</span>
                    <span>Coups : {selectedOnlineGame.pgn.moves.length}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                  <button
                    className="chess-action-btn btn-primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={handleLaunchCurrentGame}
                  >
                    <Play size={13} />
                    <span>Analyser avec Stockfish</span>
                  </button>
                </div>

                {selectedOnlineGame.url && (
                  <a
                    href={selectedOnlineGame.url}
                    target="_blank"
                    rel="noreferrer"
                    className="chess-action-btn"
                    style={{ justifyContent: 'center', textDecoration: 'none' }}
                  >
                    <ExternalLink size={12} />
                    <span>Lien officiel Chess.com</span>
                  </a>
                )}

                <div style={{ marginTop: '6px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ fontSize: '11px', color: 'var(--nvim-comment)', fontWeight: 600, marginBottom: '4px' }}>
                    Coups de la partie :
                  </div>
                  <div
                    style={{
                      margin: 0,
                      padding: '8px',
                      background: 'var(--nvim-bg-dark)',
                      border: '1px solid var(--nvim-border)',
                      borderRadius: '4px',
                      fontSize: '10px',
                      fontFamily: 'monospace',
                      color: 'var(--nvim-fg)',
                      overflowY: 'auto',
                      maxHeight: '180px',
                    }}
                  >
                    {selectedOnlineGame.pgn.moves.map((move, idx) => {
                      const moveNum = Math.floor(idx / 2) + 1;
                      const isWhite = idx % 2 === 0;
                      return (
                        <span key={idx} style={{ marginRight: '6px' }}>
                          {isWhite && <span style={{ color: 'var(--nvim-comment)' }}>{moveNum}. </span>}
                          <span style={{ color: isWhite ? 'var(--nvim-fg)' : 'var(--nvim-cyan)' }}>{move}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--nvim-comment)', fontSize: '12px' }}>
                Selectionnez une partie pour afficher son apercu.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
