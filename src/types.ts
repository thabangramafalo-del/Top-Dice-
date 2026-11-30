export type Suit = 'Hearts' | 'Spades' | 'Diamonds' | 'Clubs';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10';

export type Difficulty = 'beginner' | 'easy' | 'normal' | 'hard' | 'legendary';

export type DealPhase = 'idle' | 'shuffling' | 'dealing' | 'revealing' | 'ready';

export type PowerMode = 'performance' | 'normal' | 'battery_saver';
export type FramerateMode = '30' | '60' | 'auto';
export type AppearanceMode = 'dark' | 'light' | 'system';

export interface AppSettings {
  vibrate: boolean;
  sound: boolean;
  music: boolean;
  framerate: FramerateMode;
  powerMode: PowerMode;
  keepScreenOn: boolean;
  appearance: AppearanceMode;
}

export interface PermissionRecord {
  granted: boolean;
  grantedAt: number | null;
  lastPlayedAt: number | null;
}

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
  value: number;
}

export interface Build {
  id: string;
  targetValue: number;
  cards: Card[];
  owner: 'player1' | 'player2';
}

export type GamePhase =
  | 'welcome'
  | 'start_page'
  | 'how_to_play'
  | 'scoreboard'
  | 'settings'
  | 'mode_selection'
  | 'playing'
  | 'ended';

export interface GameState {
  deck: Card[];
  player1Hand: Card[];
  player2Hand: Card[];
  player1Captured: Card[];
  player2Captured: Card[];
  tableCards: Card[];
  builds: Build[];
  stock: Card[];
  turn: 'player1' | 'player2';
  phase: GamePhase;
  difficulty: Difficulty;
  selectedHandCardId: string | null;
  selectedTableCardIds: string[];
  selectedBuildId: string | null;
  lastCapturePlayer: 'player1' | 'player2' | null;
  p1TotalScore: number;
  p2TotalScore: number;
  p1GamesWon: number;
  p2GamesWon: number;
  lastWinner: 'player1' | 'player2' | null;
  lastMoveBanner?: string;
}

export interface GameRecord {
  id: string;
  timestamp: number;
  difficulty: Difficulty;
  p1Score: number;
  p2Score: number;
  winner: 'player1' | 'player2' | 'tie';
  p1Cards: number;
  p2Cards: number;
}

export interface DifficultyStats {
  gamesPlayed: number;
  wins: number;
  losses: number;
  ties: number;
  totalP1Score: number;
  totalP2Score: number;
  avgP1Score: number;
  avgP2Score: number;
  winRate: number;
}

export interface LearnedMoveEntry {
  attempts: number;
  avgReward: number;
  bestAction: 'take' | 'build' | 'stepUp' | 'throw';
  lastUpdated: number;
}

export interface LegendaryWeights {
  pointCardWeight: number;
  cardCountWeight: number;
  stealAggression: number;
  buildRetention: number;
  freedomThrowBonus: number;
  stepUpPriority: number;
  trapAvoidance: number;
}

export interface LegendaryCache {
  gamesAnalyzed: number;
  patternsLearned: number;
  weights: LegendaryWeights;
  moveCache: Record<string, LearnedMoveEntry>;
}

export interface ScoreboardDB {
  version: number;
  records: GameRecord[];
  byDifficulty: Record<Difficulty, DifficultyStats>;
  overall: DifficultyStats;
  legendaryCache: LegendaryCache;
}
