import chessConfig from '../config/chessConfig.json';
import { ChessComData, ChessComGameItem, ChessComProfile, ChessComRapidStats, ParsedPGN } from '../types/chess.types';

const parseRawPgn = (rawPgn: string): ParsedPGN => {
  const headers: Record<string, string | undefined> = {};
  const headerRegex = /\[([A-Za-z0-9_]+)\s+"([^"]*)"\]/g;
  let match: RegExpExecArray | null;

  while ((match = headerRegex.exec(rawPgn)) !== null) {
    headers[match[1]] = match[2];
  }

  const movesText = rawPgn.replace(/\[[^\]]*\]/g, '').trim();
  const cleanedMoves = movesText.replace(/\{[^}]*\}/g, '').replace(/\$\d+/g, '').trim();
  const tokens = cleanedMoves.split(/\s+/).filter(Boolean);

  const moves: string[] = [];
  let result = headers.Result || '*';

  for (const token of tokens) {
    if (token === '1-0' || token === '0-1' || token === '1/2-1/2' || token === '*') {
      result = token;
      continue;
    }
    if (/^\d+\.+/.test(token)) {
      continue;
    }
    moves.push(token);
  }

  return {
    headers,
    moves,
    result,
  };
};

export const fetchChessComProfile = async (username: string): Promise<ChessComProfile> => {
  console.log('LOG_CHESS_COM_FETCH_PROFILE');
  const url = `${chessConfig.chessComApiBaseUrl}/${encodeURIComponent(username.toLowerCase())}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Profil introuvable pour '${username}'`);
  }
  const data = await response.json();

  const lastOnlineDate = data.last_online
    ? new Date(data.last_online * 1000).toISOString().slice(0, 16).replace('T', ' ')
    : 'Inconnu';

  return {
    username: data.username || username,
    title: data.title || null,
    avatar: data.avatar || null,
    last_online: lastOnlineDate,
  };
};

export const fetchChessComRapidStats = async (username: string): Promise<ChessComRapidStats> => {
  console.log('LOG_CHESS_COM_FETCH_STATS');
  const url = `${chessConfig.chessComApiBaseUrl}/${encodeURIComponent(username.toLowerCase())}/stats`;
  const response = await fetch(url);
  if (!response.ok) {
    return {};
  }
  const data = await response.json();
  const rapid = data.chess_rapid || {};

  return {
    rating: rapid.last?.rating,
    last: rapid.last
      ? {
          date: new Date(rapid.last.date * 1000).toISOString().slice(0, 10),
          rating: rapid.last.rating,
        }
      : undefined,
    best: rapid.best
      ? {
          date: new Date(rapid.best.date * 1000).toISOString().slice(0, 10),
          rating: rapid.best.rating,
        }
      : undefined,
    record: rapid.record,
  };
};

export const fetchChessComRecentGames = async (
  username: string,
  limit = 30
): Promise<ChessComGameItem[]> => {
  console.log('LOG_CHESS_COM_FETCH_GAMES');
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');

  const url = `${chessConfig.chessComApiBaseUrl}/${encodeURIComponent(username.toLowerCase())}/games/${year}/${month}`;
  const response = await fetch(url);

  let rawGames: any[] = [];
  if (response.ok) {
    const data = await response.json();
    rawGames = Array.isArray(data.games) ? data.games : [];
  }

  if (rawGames.length === 0) {
    const prevMonthDate = new Date(year, now.getMonth() - 1, 1);
    const prevYear = prevMonthDate.getFullYear();
    const prevMonth = String(prevMonthDate.getMonth() + 1).padStart(2, '0');
    const fallbackUrl = `${chessConfig.chessComApiBaseUrl}/${encodeURIComponent(username.toLowerCase())}/games/${prevYear}/${prevMonth}`;
    const fallbackResponse = await fetch(fallbackUrl);
    if (fallbackResponse.ok) {
      const fbData = await fallbackResponse.json();
      rawGames = Array.isArray(fbData.games) ? fbData.games : [];
    }
  }

  const selected = rawGames.slice(-limit).reverse();

  return selected.map((game) => {
    const whiteUsername = typeof game.white === 'object'
      ? game.white.username
      : (game.white || '').split('/').pop();

    const blackUsername = typeof game.black === 'object'
      ? game.black.username
      : (game.black || '').split('/').pop();

    const pgnParsed = parseRawPgn(game.pgn || '');

    const endTime = game.end_time
      ? new Date(game.end_time * 1000).toISOString().slice(0, 16).replace('T', ' ')
      : 'Inconnu';

    return {
      white: whiteUsername || 'Inconnu',
      black: blackUsername || 'Inconnu',
      result: pgnParsed.result || 'Inconnu',
      end_time: endTime,
      url: game.url || '',
      pgn: pgnParsed,
    };
  });
};

export const fetchAllChessComData = async (username: string): Promise<ChessComData> => {
  const [profile, rapid_stats, recent_games] = await Promise.all([
    fetchChessComProfile(username),
    fetchChessComRapidStats(username),
    fetchChessComRecentGames(username),
  ]);

  return {
    profile,
    rapid_stats,
    recent_games,
  };
};
