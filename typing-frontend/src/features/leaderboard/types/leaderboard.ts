export type ApiMode = 'public' | 'auth' | 'myRank';
export type SortField = 'rank' | 'candidate' | 'wpm' | 'kdph' | 'keystrokes' | 'accuracy' | 'mistakes';
export interface Sort { field: SortField; asc: boolean }

export interface Trend {
  scoreDelta: number | null;
  wpmDelta: number | null;
  accuracyDelta: number | null;
  mistakesDelta: number | null;
  keystrokesDelta: number | null;
}

export interface LeaderboardEntry {
  attemptCount: number;
  lastTestTrend?: Trend;
  rank: number;
  candidate: { name: string };
  score: number;
  accuracy: number;
  speed: { wpm: number; cpm: number; kdph: number };
  keystrokes: { typed: number; aligned: number; errors: number };
  mistakes: { full: number; half: number; ignored: number; total: number; penalised: number };
  achievedAt: string;
  unit: string;
  isMe?: boolean;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  hasPrevPage: boolean;
  nextPage: number | null;
  previousPage: number | null;
}

export interface LeaderboardData {
  pagination: Pagination;
  leaderboard: LeaderboardEntry[];
  myRank?: LeaderboardEntry | null; // auth API only
}

export interface ApiResponse<T> { success: boolean; message?: string; data: T }
