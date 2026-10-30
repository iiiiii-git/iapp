import Database from '@tauri-apps/plugin-sql';
import chessConfig from '../config/chessConfig.json';
import initialGames from '../data/initialGames.json';
import { SavedGame, ArrowItem, CommentItem } from '../types/chess.types';

let databaseInstance: Database | null = null;
let initPromise: Promise<Database> | null = null;

export const getDatabase = async (): Promise<Database> => {
  if (databaseInstance) {
    return databaseInstance;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const db = await Database.load(chessConfig.dbName);
    databaseInstance = db;
    await initializeChessSchema(db);
    return db;
  })();

  return initPromise;
};

const initializeChessSchema = async (db: Database): Promise<void> => {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS games (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      white TEXT NOT NULL,
      black TEXT NOT NULL,
      result TEXT NOT NULL,
      date TEXT NOT NULL,
      pgn TEXT NOT NULL,
      comments_general TEXT,
      url TEXT
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS move_arrows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
      move_index INTEGER NOT NULL,
      from_square TEXT NOT NULL,
      to_square TEXT NOT NULL,
      color TEXT NOT NULL
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS move_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
      move_index INTEGER NOT NULL,
      comment TEXT
    );
  `);

  const countRows = await db.select<{ count: number }[]>('SELECT COUNT(*) as count FROM games');
  const existingCount = countRows[0]?.count ?? 0;

  if (existingCount === 0 && Array.isArray(initialGames) && initialGames.length > 0) {
    console.log('LOG_CHESS_DB_SEED_START');
    for (const game of initialGames) {
      const result = await db.execute(
        `INSERT INTO games (category, white, black, result, date, pgn, comments_general, url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          game.category,
          game.white,
          game.black,
          game.result,
          game.date,
          game.pgn,
          game.comments_general || null,
          game.url || null,
        ]
      );

      const gameId = result.lastInsertId;
      if (gameId !== undefined && game.arrows && game.arrows.length > 0) {
        for (const arrow of game.arrows) {
          await db.execute(
            `INSERT INTO move_arrows (game_id, move_index, from_square, to_square, color)
             VALUES ($1, $2, $3, $4, $5)`,
            [gameId, arrow.move_index, arrow.from_square, arrow.to_square, arrow.color]
          );
        }
      }

      if (gameId !== undefined && game.comments && game.comments.length > 0) {
        for (const comment of game.comments) {
          await db.execute(
            `INSERT INTO move_comments (game_id, move_index, comment)
             VALUES ($1, $2, $3)`,
            [gameId, comment.move_index, comment.comment]
          );
        }
      }
    }
    console.log('LOG_CHESS_DB_SEED_SUCCESS');
  }
};

export const getAllSavedGames = async (): Promise<SavedGame[]> => {
  const db = await getDatabase();
  const games = await db.select<SavedGame[]>('SELECT * FROM games ORDER BY id DESC');

  const allArrows = await db.select<(ArrowItem & { game_id: number })[]>(
    'SELECT game_id, move_index, from_square, to_square, color FROM move_arrows ORDER BY id ASC'
  );

  const allComments = await db.select<(CommentItem & { game_id: number })[]>(
    'SELECT game_id, move_index, comment FROM move_comments ORDER BY id ASC'
  );

  const arrowsByGame = new Map<number, ArrowItem[]>();
  for (const arrow of allArrows) {
    const list = arrowsByGame.get(arrow.game_id) || [];
    list.push({
      move_index: arrow.move_index,
      from_square: arrow.from_square,
      to_square: arrow.to_square,
      color: arrow.color,
    });
    arrowsByGame.set(arrow.game_id, list);
  }

  const commentsByGame = new Map<number, CommentItem[]>();
  for (const comment of allComments) {
    const list = commentsByGame.get(comment.game_id) || [];
    list.push({
      move_index: comment.move_index,
      comment: comment.comment,
    });
    commentsByGame.set(comment.game_id, list);
  }

  return games.map((game) => ({
    ...game,
    arrows: game.id ? arrowsByGame.get(game.id) || [] : [],
    comments: game.id ? commentsByGame.get(game.id) || [] : [],
  }));
};

export const getSavedGameById = async (id: number): Promise<SavedGame | null> => {
  const db = await getDatabase();
  const rows = await db.select<SavedGame[]>('SELECT * FROM games WHERE id = $1', [id]);
  if (!rows || rows.length === 0) {
    return null;
  }

  const game = rows[0];
  const arrows = await db.select<ArrowItem[]>(
    'SELECT move_index, from_square, to_square, color FROM move_arrows WHERE game_id = $1 ORDER BY id ASC',
    [id]
  );
  const comments = await db.select<CommentItem[]>(
    'SELECT move_index, comment FROM move_comments WHERE game_id = $1 ORDER BY id ASC',
    [id]
  );

  return {
    ...game,
    arrows,
    comments,
  };
};

export const createSavedGame = async (game: SavedGame): Promise<number> => {
  console.log('LOG_CHESS_DB_SAVE_GAME');
  const db = await getDatabase();
  const result = await db.execute(
    `INSERT INTO games (category, white, black, result, date, pgn, comments_general, url)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      game.category,
      game.white,
      game.black,
      game.result,
      game.date,
      game.pgn,
      game.comments_general || null,
      game.url || null,
    ]
  );

  const gameId = result.lastInsertId;
  if (gameId === undefined) {
    throw new Error('Echec de la creation de la partie dans SQLite');
  }

  if (game.arrows && game.arrows.length > 0) {
    for (const arrow of game.arrows) {
      await db.execute(
        `INSERT INTO move_arrows (game_id, move_index, from_square, to_square, color)
         VALUES ($1, $2, $3, $4, $5)`,
        [gameId, arrow.move_index, arrow.from_square, arrow.to_square, arrow.color]
      );
    }
  }

  if (game.comments && game.comments.length > 0) {
    for (const comment of game.comments) {
      await db.execute(
        `INSERT INTO move_comments (game_id, move_index, comment)
         VALUES ($1, $2, $3)`,
        [gameId, comment.move_index, comment.comment]
      );
    }
  }

  return gameId;
};

export const updateSavedGame = async (game: SavedGame): Promise<void> => {
  if (!game.id) {
    throw new Error('ID de partie manquant pour la mise a jour');
  }
  console.log('LOG_CHESS_DB_UPDATE_GAME');
  const db = await getDatabase();

  await db.execute(
    `UPDATE games
     SET category = $1, white = $2, black = $3, result = $4, date = $5, pgn = $6, comments_general = $7, url = $8
     WHERE id = $9`,
    [
      game.category,
      game.white,
      game.black,
      game.result,
      game.date,
      game.pgn,
      game.comments_general || null,
      game.url || null,
      game.id,
    ]
  );

  await db.execute('DELETE FROM move_arrows WHERE game_id = $1', [game.id]);
  await db.execute('DELETE FROM move_comments WHERE game_id = $1', [game.id]);

  if (game.arrows && game.arrows.length > 0) {
    for (const arrow of game.arrows) {
      await db.execute(
        `INSERT INTO move_arrows (game_id, move_index, from_square, to_square, color)
         VALUES ($1, $2, $3, $4, $5)`,
        [game.id, arrow.move_index, arrow.from_square, arrow.to_square, arrow.color]
      );
    }
  }

  if (game.comments && game.comments.length > 0) {
    for (const comment of game.comments) {
      await db.execute(
        `INSERT INTO move_comments (game_id, move_index, comment)
         VALUES ($1, $2, $3)`,
        [game.id, comment.move_index, comment.comment]
      );
    }
  }
};

export const deleteSavedGame = async (id: number): Promise<void> => {
  console.log('LOG_CHESS_DB_DELETE_GAME');
  const db = await getDatabase();
  await db.execute('DELETE FROM move_arrows WHERE game_id = $1', [id]);
  await db.execute('DELETE FROM move_comments WHERE game_id = $1', [id]);
  await db.execute('DELETE FROM games WHERE id = $1', [id]);
};
