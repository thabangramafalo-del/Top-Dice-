export type Suit = 'Hearts' | 'Spades' | 'Diamonds' | 'Clubs';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10';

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
  phase: 'welcome' | 'start_page' | 'how_to_play' | 'mode_selection' | 'playing' | 'ended';
  selectedHandCardId: string | null;
  selectedTableCardIds: string[];
  selectedBuildId: string | null;
  lastCapturePlayer: 'player1' | 'player2' | null;
  p1TotalScore: number;
  p2TotalScore: number;
  p1GamesWon: number;
  p2GamesWon: number;
  lastWinner: 'player1' | 'player2' | null;
}
