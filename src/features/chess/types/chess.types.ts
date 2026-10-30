export type MoveQuality = 'brilliant' | 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder' | 'inconnu';

export type ArrowColor = 'blue' | 'green' | 'red' | 'orange' | string;

export interface ArrowItem {
  move_index: number;
  from_square: string;
  to_square: string;
  color: ArrowColor;
}

export interface CommentItem {
  move_index: number;
  comment: string;
}

export interface SavedGame {
  id?: number;
  category: string;
  white: string;
  black: string;
  result: string;
  date: string;
  pgn: string;
  comments_general?: string | null;
  url?: string | null;
  arrows?: ArrowItem[];
  comments?: CommentItem[];
}

export interface MoveAnalysis {
  notation: string;
  evaluation: number;
  quality: MoveQuality;
  player: 'white' | 'black';
  best_line: string[];
  second_best_line: string[];
  second_eval: number;
}

export interface FenAnalysisResult {
  best_line: string[];
  best_eval: number;
  second_best_line: string[];
  second_eval: number;
}

export interface ChessComProfile {
  username: string;
  title: string | null;
  avatar: string | null;
  last_online: string;
}

export interface ChessComRapidStats {
  rating?: number;
  last?: { date: string; rating: number };
  best?: { rating: number; date: string };
  record?: { win?: number; loss?: number; draw?: number };
}

export interface ParsedPGN {
  headers: Record<string, string | undefined>;
  moves: string[];
  result: string;
}

export interface ChessComGameItem {
  white: string;
  black: string;
  result: string;
  end_time: string;
  url: string;
  pgn: ParsedPGN;
}

export interface ChessComData {
  profile: ChessComProfile;
  rapid_stats: ChessComRapidStats;
  recent_games: ChessComGameItem[];
}
