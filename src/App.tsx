/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Card as CardType, Suit, Rank, GameState, Build } from './types';
import { RefreshCw, User, Cpu, Layers, Plus, Grab, ArrowDown, Trophy, Play, Gamepad2, ChevronRight, Users } from 'lucide-react';

const SUITS: Suit[] = ['Hearts', 'Spades', 'Diamonds', 'Clubs'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

const getRankValue = (rank: Rank): number => {
  if (rank === 'A') return 1;
  return parseInt(rank);
};

const createDeck = (): CardType[] => {
  const deck: CardType[] = [];
  SUITS.forEach((suit) => {
    RANKS.forEach((rank) => {
      deck.push({
        id: `${rank}-${suit}`,
        suit,
        rank,
        value: getRankValue(rank),
      });
    });
  });
  return deck;
};

const shuffle = (deck: CardType[]): CardType[] => {
  const newDeck = [...deck];
  for (let i = newDeck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
  }
  return newDeck;
};

const Card: React.FC<{ 
  card: CardType; 
  hidden?: boolean; 
  selected?: boolean; 
  onClick?: () => void;
  className?: string;
}> = ({ card, hidden, selected, onClick, className }) => {
  const isRed = card.suit === 'Hearts' || card.suit === 'Diamonds';
  
  const getSuitIcon = (suit: Suit) => {
    switch (suit) {
      case 'Hearts': return '♥';
      case 'Spades': return '♠';
      case 'Diamonds': return '♦';
      case 'Clubs': return '♣';
    }
  };

  if (hidden) {
    return (
      <div 
        onClick={onClick}
        className={`w-16 h-24 sm:w-20 sm:h-28 bg-indigo-800 border-2 ${selected ? 'border-yellow-400 scale-105 z-50 shadow-[0_0_15px_rgba(250,204,21,0.5)]' : 'border-indigo-400'} rounded-lg flex items-center justify-center card-shadow transition-all ${className}`}
      >
        <div className="absolute inset-0 flex items-center justify-center opacity-40 pointer-events-none">
          <span className="text-[8px] font-black uppercase tracking-tighter rotate-45 whitespace-nowrap text-black font-bold">Ramafalo Studios</span>
        </div>
        <div className="w-full h-full opacity-20 bg-[radial-gradient(circle,white_1px,transparent_1px)] bg-[size:10px_10px]" />
      </div>
    );
  }

  return (
    <div 
      onClick={onClick}
      className={`w-16 h-24 sm:w-20 sm:h-28 bg-white border-2 ${selected ? 'border-yellow-400 scale-105 z-50 shadow-[0_0_15px_rgba(250,204,21,0.5)]' : 'border-gray-200'} rounded-lg flex flex-col justify-between p-1 sm:p-2 card-shadow transition-all ${className}`}
    >
      <div className="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
        <span className="text-[10px] font-black uppercase tracking-widest -rotate-12 text-black font-bold">Ramafalo Studios</span>
      </div>
      <div className={`text-xs sm:text-sm font-bold ${isRed ? 'text-red-600' : 'text-gray-900'}`}>
        {card.rank}
      </div>
      <div className={`text-2xl sm:text-3xl self-center ${isRed ? 'text-red-600' : 'text-gray-900'}`}>
        {getSuitIcon(card.suit)}
      </div>
      <div className={`text-xs sm:text-sm font-bold self-end rotate-180 ${isRed ? 'text-red-600' : 'text-gray-900'}`}>
        {card.rank}
      </div>
    </div>
  );
};

const sortCharacters = (text: string) => {
  const chars = text.split('').map((char, index) => ({ char, index }));
  const nonSpaceChars = chars.filter(c => c.char !== ' ');
  const sorted = [...nonSpaceChars].sort((a, b) => a.char.localeCompare(b.char, undefined, { sensitivity: 'base' }));
  return { sorted, count: nonSpaceChars.length };
};

const HowToPlay = ({ onBack }: { onBack: () => void }) => {
  const [page, setPage] = useState(0);
  const rules = [
    "The goal is to capture cards from the table.",
    "You can capture a card if you have a card of the same value in your hand.",
    "You can also build a combination of cards that sum to a value in your hand.",
    "The game ends when all cards are played."
  ];

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 flex flex-col p-6 w-full max-w-md bg-slate-950"
    >
      <h2 className="text-2xl font-black text-white italic tracking-tighter mb-6">HOW TO PLAY</h2>
      <p className="text-slate-300 text-lg mb-8">{rules[page]}</p>
      
      <div className="mt-auto flex gap-4">
        <button onClick={onBack} className="flex-1 py-3 bg-slate-800 rounded-xl font-bold">Skip</button>
        <button 
          onClick={() => page < rules.length - 1 ? setPage(page + 1) : onBack()} 
          className="flex-1 py-3 bg-emerald-500 rounded-xl font-bold text-slate-950"
        >
          {page < rules.length - 1 ? 'Next' : 'Finish'}
        </button>
      </div>
    </motion.div>
  );
};

export default function App() {
  const [gameState, setGameState] = useState<GameState>({
    deck: [],
    player1Hand: [],
    player2Hand: [],
    player1Captured: [],
    player2Captured: [],
    tableCards: [],
    builds: [],
    stock: [],
    turn: 'player1',
    phase: 'welcome',
    selectedHandCardId: null,
    selectedTableCardIds: [],
    selectedBuildId: null,
    p1TotalScore: 0,
    p2TotalScore: 0,
    p1GamesWon: 0,
    p2GamesWon: 0,
    lastWinner: null,
  });

  const [buildChoice, setBuildChoice] = useState<{
    handCard: CardType;
    tableCards: CardType[];
    opponentCaptured: CardType[];
    options: { type: string; targetValue: number; cards: CardType[] }[];
  } | null>(null);

  const calculateScore = (captured: CardType[]) => {
    let score = 0;
    let spadesCount = 0;
    
    captured.forEach(card => {
      // 10 of Diamonds: 2 points
      if (card.rank === '10' && card.suit === 'Diamonds') {
        score += 2;
      }
      
      // Aces (Clubs/Jacks, Diamonds, Hearts): 1 point each
      if (card.rank === 'A' && card.suit !== 'Spades') {
        score += 1;
      }
      
      // Ace of Spades: 1.1 points
      if (card.rank === 'A' && card.suit === 'Spades') {
        score += 1.1;
        spadesCount++;
      } else if (card.rank === '2' && card.suit === 'Spades') {
        // 2 of Spades: 1.1 points
        score += 1.1;
        spadesCount++;
      } else if (card.suit === 'Spades') {
        // All other spades: 0.1 points
        score += 0.1;
        spadesCount++;
      }
    });
    
    // Spade Count Bonus
    if (spadesCount === 5) {
      score += 1;
    } else if (spadesCount >= 6) {
      score += 2;
    }
    
    // Card Count Bonus
    if (captured.length === 20) {
      score += 0;
    } else if (captured.length >= 21) {
      score += 1;
    }
    
    // Round to 1 decimal place to avoid floating point issues
    return Math.round(score * 10) / 10;
  };

  const initGame = useCallback((starter: 'player1' | 'player2' = 'player1') => {
    const fullDeck = createDeck();
    const shuffledDeck = shuffle(fullDeck);
    
    const p1Hand: CardType[] = [];
    const p2Hand: CardType[] = [];
    const remainingDeck = [...shuffledDeck];

    for (let i = 0; i < 10; i++) {
      const c1 = remainingDeck.shift();
      if (c1) p1Hand.push(c1);
      const c2 = remainingDeck.shift();
      if (c2) p2Hand.push(c2);
    }

    setGameState(prev => ({
      ...prev,
      deck: shuffledDeck,
      player1Hand: p1Hand,
      player2Hand: p2Hand,
      player1Captured: [],
      player2Captured: [],
      tableCards: [],
      builds: [],
      stock: remainingDeck,
      turn: starter,
      phase: 'playing',
      selectedHandCardId: null,
      selectedTableCardIds: [],
      selectedBuildId: null,
      lastCapturePlayer: null,
    }));
  }, []);

  const [startupPhase, setStartupPhase] = useState<'none' | 'typing-studio' | 'typing-game' | 'show-card' | 'done'>('none');
  const [typedStudio, setTypedStudio] = useState<string[]>(Array(16).fill(''));
  const [typedGame, setTypedGame] = useState<string[]>(Array(8).fill(''));

  useEffect(() => {
    setStartupPhase('typing-studio');
    const studioText = "Ramafalo Studios";
    const { sorted } = sortCharacters(studioText);
    
    // Initialize display with underscores
    setTypedStudio(studioText.split('').map(c => c === ' ' ? ' ' : '_'));
    
    let i = 0;
    const interval = setInterval(() => {
      if (i < sorted.length) {
        const { char, index } = sorted[i];
        setTypedStudio(prev => {
          const next = [...prev];
          next[index] = char;
          return next;
        });
        i++;
      } else {
        clearInterval(interval);
        setStartupPhase('typing-game');
      }
    }, 500);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (startupPhase === 'typing-game') {
      const gameText = "Top Dice".split('');
      let i = 0;
      const interval = setInterval(() => {
        setTypedGame(prev => {
          const next = [...prev];
          next[i] = gameText[i];
          return next;
        });
        i++;
        if (i >= gameText.length) {
          clearInterval(interval);
          setStartupPhase('show-card');
        }
      }, 500);
      return () => clearInterval(interval);
    }
  }, [startupPhase]);

  useEffect(() => {
    if (startupPhase === 'show-card') {
      const timer = setTimeout(() => {
        setStartupPhase('done');
        setGameState(prev => ({ ...prev, phase: 'start_page' }));
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [startupPhase]);

  const toggleHandCard = (id: string) => {
    if (gameState.turn !== 'player1') return;
    setGameState(prev => ({
      ...prev,
      selectedHandCardId: prev.selectedHandCardId === id ? null : id
    }));
  };

  const toggleTableCard = (id: string) => {
    if (gameState.turn !== 'player1') return;
    setGameState(prev => ({
      ...prev,
      selectedTableCardIds: prev.selectedTableCardIds.includes(id)
        ? prev.selectedTableCardIds.filter(cid => cid !== id)
        : [...prev.selectedTableCardIds, id],
    }));
  };

  const toggleBuild = (id: string) => {
    if (gameState.turn !== 'player1') return;
    setGameState(prev => ({
      ...prev,
      selectedBuildId: prev.selectedBuildId === id ? null : id,
    }));
  };

  const nextTurn = (state: GameState): GameState => {
    let newState: GameState = {
      ...state,
      turn: state.turn === 'player1' ? 'player2' : 'player1',
      selectedHandCardId: null,
      selectedTableCardIds: [],
      selectedBuildId: null,
    };

    // Check if current hands are empty
    if (newState.player1Hand.length === 0 && newState.player2Hand.length === 0) {
      if (newState.stock.length > 0) {
        // Deal next hand
        const p1Hand: CardType[] = [];
        const p2Hand: CardType[] = [];
        const remainingStock = [...newState.stock];

        for (let i = 0; i < 10; i++) {
          const c1 = remainingStock.shift();
          if (c1) p1Hand.push(c1);
          const c2 = remainingStock.shift();
          if (c2) p2Hand.push(c2);
        }

        newState = {
          ...newState,
          player1Hand: p1Hand,
          player2Hand: p2Hand,
          stock: remainingStock,
        };
      } else {
        // Game ended
        // Rule: Last person to take gets remaining table cards
        if (newState.lastCapturePlayer === 'player1') {
          newState.player1Captured = [...newState.player1Captured, ...newState.tableCards];
        } else if (newState.lastCapturePlayer === 'player2') {
          newState.player2Captured = [...newState.player2Captured, ...newState.tableCards];
        }
        newState.tableCards = [];
        newState.phase = 'ended';

        // Calculate scores for this round
        const p1RoundScore = calculateScore(newState.player1Captured);
        const p2RoundScore = calculateScore(newState.player2Captured);
        
        newState.p1TotalScore += p1RoundScore;
        newState.p2TotalScore += p2RoundScore;
        
        if (p1RoundScore > p2RoundScore) {
          newState.lastWinner = 'player1';
          newState.p1GamesWon += 1;
        } else if (p2RoundScore > p1RoundScore) {
          newState.lastWinner = 'player2';
          newState.p2GamesWon += 1;
        }
      }
    }

    return newState;
  };

  const performAiTurn = useCallback(() => {
    if (gameState.turn !== 'player2' || gameState.phase !== 'playing') return;

    // Add a small delay for realism
    const timer = setTimeout(() => {
      setGameState(prev => {
        if (prev.turn !== 'player2') return prev;

        const hand = prev.player2Hand;
        const table = prev.tableCards;
        const builds = prev.builds;

        // 1. Try to TAKE
        for (const handCard of hand) {
          const handValue = handCard.value;
          let takenCards: CardType[] = [];
          let currentTableCards = [...table];
          let currentBuilds = [...builds];
          let opponentCaptured = [...prev.player1Captured];
          let takenFromFloor = false;

          // A. Check builds
          const matchingBuilds = currentBuilds.filter(b => b.targetValue === handValue);
          if (matchingBuilds.length > 0) {
            for (const build of matchingBuilds) {
              takenCards.push(...build.cards);
              currentBuilds = currentBuilds.filter(b => b.id !== build.id);
              takenFromFloor = true;
            }
          }

          // B. Check table cards (Greedy grouping)
          let tableModified = true;
          while (tableModified) {
            tableModified = false;
            
            // Single match
            const singleMatchIdx = currentTableCards.findIndex(c => c.value === handValue);
            if (singleMatchIdx !== -1) {
              takenCards.push(currentTableCards.splice(singleMatchIdx, 1)[0]);
              tableModified = true;
              takenFromFloor = true;
              continue;
            }

            // Sum match
            for (let i = 0; i < currentTableCards.length; i++) {
              for (let j = i + 1; j < currentTableCards.length; j++) {
                if (currentTableCards[i].value + currentTableCards[j].value === handValue) {
                  takenCards.push(currentTableCards.splice(j, 1)[0]);
                  takenCards.push(currentTableCards.splice(i, 1)[0]);
                  tableModified = true;
                  takenFromFloor = true;
                  break;
                }
              }
              if (tableModified) break;
            }
          }

          // C. Steal opponent's top captured card if it matches handCard.value
          if (opponentCaptured.length > 0 && takenFromFloor) {
            const topOpponent = opponentCaptured[opponentCaptured.length - 1];
            if (topOpponent.value === handValue) {
              takenCards.push(topOpponent);
              opponentCaptured.pop();
              // takenFromFloor remains true
            }
          }

          if (takenFromFloor) {
            return nextTurn({
              ...prev,
              player2Hand: hand.filter(c => c.id !== handCard.id),
              player2Captured: [...prev.player2Captured, ...takenCards, handCard],
              tableCards: currentTableCards,
              player1Captured: opponentCaptured,
              builds: currentBuilds,
              lastCapturePlayer: 'player2'
            });
          }
        }

        // 2. Try to BUILD (or add to existing)
        for (const handCard of hand) {
          // Check if AI can add to its own existing build (Multiple Build rule)
          const matchingBuild = builds.find(b => b.targetValue === handCard.value && b.owner === 'player2');
          if (matchingBuild) {
            const hasAnother = hand.filter(c => c.value === handCard.value).length >= 2;
            if (hasAnother) {
              const updatedBuild: Build = {
                ...matchingBuild,
                cards: [...matchingBuild.cards, handCard]
              };
              return nextTurn({
                ...prev,
                player2Hand: hand.filter(c => c.id !== handCard.id),
                builds: builds.map(b => b.id === matchingBuild.id ? updatedBuild : b),
              });
            }
          }

          // Check single table card
          for (const tableCard of table) {
            const sum = handCard.value + tableCard.value;
            
            // Check if AI already has a build of this value
            const existingBuild = builds.find(b => b.targetValue === sum && b.owner === 'player2');
            if (existingBuild) {
              const updatedBuild: Build = {
                ...existingBuild,
                cards: [...existingBuild.cards, handCard, tableCard]
              };
              return nextTurn({
                ...prev,
                player2Hand: hand.filter(c => c.id !== handCard.id),
                tableCards: table.filter(c => c.id !== tableCard.id),
                builds: builds.map(b => b.id === existingBuild.id ? updatedBuild : b),
              });
            }

            // Check if AI has the target value in hand
            const targetCard = hand.find(c => c.id !== handCard.id && c.value === sum);
            if (targetCard) {
              const newBuild: Build = {
                id: Math.random().toString(36).substr(2, 9),
                targetValue: sum,
                cards: [handCard, tableCard],
                owner: 'player2'
              };
              return nextTurn({
                ...prev,
                player2Hand: hand.filter(c => c.id !== handCard.id),
                tableCards: table.filter(c => c.id !== tableCard.id),
                builds: [...builds, newBuild],
              });
            }
          }

          // Check pairs of table cards
          for (let i = 0; i < table.length; i++) {
            for (let j = i + 1; j < table.length; j++) {
              const sum = handCard.value + table[i].value + table[j].value;
              
              const existingBuild = builds.find(b => b.targetValue === sum && b.owner === 'player2');
              if (existingBuild) {
                const updatedBuild: Build = {
                  ...existingBuild,
                  cards: [...existingBuild.cards, handCard, table[i], table[j]]
                };
                return nextTurn({
                  ...prev,
                  player2Hand: hand.filter(c => c.id !== handCard.id),
                  tableCards: table.filter(c => c.id !== table[i].id && c.id !== table[j].id),
                  builds: builds.map(b => b.id === existingBuild.id ? updatedBuild : b),
                });
              }

              const targetCard = hand.find(c => c.id !== handCard.id && c.value === sum);
              if (targetCard) {
                const newBuild: Build = {
                  id: Math.random().toString(36).substr(2, 9),
                  targetValue: sum,
                  cards: [handCard, table[i], table[j]],
                  owner: 'player2'
                };
                return nextTurn({
                  ...prev,
                  player2Hand: hand.filter(c => c.id !== handCard.id),
                  tableCards: table.filter(c => c.id !== table[i].id && c.id !== table[j].id),
                  builds: [...builds, newBuild],
                });
              }
            }
          }
        }

        // 3. THROW (fallback)
        // Rule: Can't throw a card that matches any build's target value or any card on the floor
        const validThrowCards = hand.filter(c => 
          !builds.some(b => b.targetValue === c.value) && 
          !table.some(tc => tc.value === c.value)
        );
        const cardToThrow = validThrowCards.length > 0 
          ? validThrowCards[Math.floor(Math.random() * validThrowCards.length)]
          : hand[Math.floor(Math.random() * hand.length)]; // Fallback if all cards match builds/table (shouldn't happen)

        if (cardToThrow) {
          return nextTurn({
            ...prev,
            player2Hand: hand.filter(c => c.id !== cardToThrow.id),
            tableCards: [...table, cardToThrow],
          });
        }

        return prev;
      });
    }, 1500);

    return () => clearTimeout(timer);
  }, [gameState.turn, gameState.phase]);

  useEffect(() => {
    if (gameState.turn === 'player2') {
      performAiTurn();
    }
  }, [gameState.turn, performAiTurn]);

  const applyAutoBuild = (build: Build, tableCards: CardType[], opponentCaptured: CardType[]) => {
    let updatedBuild = { ...build };
    let remainingTable = [...tableCards];
    let remainingOpponent = [...opponentCaptured];
    const targetValue = build.targetValue;

    let changed = true;
    while (changed) {
      changed = false;

      // 1. Auto-include single cards that match targetValue
      const matchingSingles = remainingTable.filter(c => c.value === targetValue);
      if (matchingSingles.length > 0) {
        updatedBuild.cards = [...updatedBuild.cards, ...matchingSingles];
        remainingTable = remainingTable.filter(c => c.value !== targetValue);
        changed = true;
      }

      // 2. Auto-include combinations that sum to targetValue (Pairs)
      for (let i = 0; i < remainingTable.length; i++) {
        for (let j = i + 1; j < remainingTable.length; j++) {
          if (remainingTable[i].value + remainingTable[j].value === targetValue) {
            updatedBuild.cards = [...updatedBuild.cards, remainingTable[i], remainingTable[j]];
            const id1 = remainingTable[i].id;
            const id2 = remainingTable[j].id;
            remainingTable = remainingTable.filter(c => c.id !== id1 && c.id !== id2);
            changed = true;
            break;
          }
        }
        if (changed) break;
      }

      // 3. Auto-include Steal combinations (Table Card + Opponent Top)
      if (remainingOpponent.length > 0) {
        const topOpponent = remainingOpponent[remainingOpponent.length - 1];
        
        // Rule: Steal opponent's top card if it matches targetValue
        if (topOpponent.value === targetValue) {
          updatedBuild.cards = [...updatedBuild.cards, topOpponent];
          remainingOpponent.pop();
          changed = true;
        } else {
          // Existing rule: Steal combinations (Table Card + Opponent Top)
          const matchingTableCard = remainingTable.find(c => c.value + topOpponent.value === targetValue);
          if (matchingTableCard) {
            updatedBuild.cards = [...updatedBuild.cards, topOpponent, matchingTableCard];
            remainingTable = remainingTable.filter(c => c.id !== matchingTableCard.id);
            remainingOpponent.pop();
            changed = true;
          }
        }
      }
    }

    return { updatedBuild, remainingTable, remainingOpponent };
  };

  const handleSelectBuildOption = (option: { type: string; targetValue: number; cards: CardType[] }) => {
    if (!buildChoice) return;
    const { handCard, tableCards, opponentCaptured } = buildChoice;
    
    setGameState(prev => {
      const newBuild: Build = {
        id: Math.random().toString(36).substr(2, 9),
        targetValue: option.targetValue,
        cards: option.cards,
        owner: 'player1'
      };
      
      const currentOpponent = option.type.includes('Steal') ? opponentCaptured.slice(0, -1) : opponentCaptured;
      
      const { updatedBuild, remainingTable, remainingOpponent } = applyAutoBuild(newBuild, prev.tableCards.filter(c => !prev.selectedTableCardIds.includes(c.id)), currentOpponent);
      
      return nextTurn({
        ...prev,
        player1Hand: prev.player1Hand.filter(c => c.id !== handCard.id),
        tableCards: remainingTable,
        player2Captured: remainingOpponent,
        builds: [...prev.builds, updatedBuild]
      });
    });
    setBuildChoice(null);
  };

  const handleThrow = () => {
    if (!gameState.selectedHandCardId) return;
    
    const card = gameState.player1Hand.find(c => c.id === gameState.selectedHandCardId);
    if (!card) return;

    // Rule: Cannot throw a card that matches any build's target value or any card on the floor
    const matchesBuild = gameState.builds.some(b => b.targetValue === card.value);
    const matchesTable = gameState.tableCards.some(tc => tc.value === card.value);
    
    if (matchesBuild || matchesTable) {
      alert(`You cannot throw this ${card.rank} because it matches a ${card.value} on the table. You must use it to take or build!`);
      return;
    }

    // New Rule: In Round 1 (stock > 0), if player has a build, they cannot throw
    const hasBuild = gameState.builds.some(b => b.owner === 'player1');
    const isRound1 = gameState.stock.length > 0;
    if (isRound1 && hasBuild) {
      alert("You have an active build! You must either take it or continue building. You cannot throw cards in the first round while you have a build.");
      return;
    }

    setGameState(prev => {
      const newState: GameState = {
        ...prev,
        player1Hand: prev.player1Hand.filter(c => c.id !== prev.selectedHandCardId),
        tableCards: [...prev.tableCards, card],
      };
      return nextTurn(newState);
    });
  };

  const handleTake = () => {
    if (!gameState.selectedHandCardId) return;
    const handCard = gameState.player1Hand.find(c => c.id === gameState.selectedHandCardId);
    if (!handCard) return;

    setGameState(prev => {
      let newState = { ...prev };
      let takenCards: CardType[] = [];
      let currentTableCards = [...prev.tableCards];
      let opponentCaptured = [...prev.player2Captured];
      const handValue = handCard.value;

      // 1. Process selected table cards and builds
      // We need to determine the "Target Value" for this capture session.
      // Usually it's the hand card's value, but it can be a floor card's value if stealing to complete it.
      let targetValue = handValue;
      let stealingToComplete = false;

      const selectedTableCards = prev.tableCards.filter(c => prev.selectedTableCardIds.includes(c.id));
      
      // Check for "Steal-to-Capture" (Hand + OpponentTop = FloorCard)
      // (Removed as per rule change: cannot capture cards from opponent's stack)
      if (selectedTableCards.length === 1 && opponentCaptured.length > 0 && !prev.selectedBuildId) {
        // Logic removed
      }

      if (prev.selectedTableCardIds.length > 0 || prev.selectedBuildId) {
        let selectedCards: CardType[] = [];
        
        if (prev.selectedBuildId) {
          const build = prev.builds.find(b => b.id === prev.selectedBuildId);
          if (build && build.targetValue === targetValue) {
            selectedCards = [...build.cards];
            newState.builds = prev.builds.filter(b => b.id !== prev.selectedBuildId);
          }
        }

        const tableCardsToTake = prev.tableCards.filter(c => prev.selectedTableCardIds.includes(c.id));
        selectedCards = [...selectedCards, ...tableCardsToTake];

        const totalSum = selectedCards.reduce((acc, c) => acc + c.value, 0);
        
        // If we are stealing to complete, the target is the floor card value
        // Otherwise, the target is the hand card value
        if (totalSum % targetValue !== 0 || selectedCards.some(c => c.value > targetValue)) {
          if (!stealingToComplete) {
            alert(`Selected cards must sum to groups of ${targetValue}!`);
            return prev;
          }
        }

        takenCards = [...takenCards, ...selectedCards];
        currentTableCards = currentTableCards.filter(c => !prev.selectedTableCardIds.includes(c.id));
      } else {
        return prev;
      }

      // 2. Automated Chain Reaction Capture
      let chainContinues = true;
      while (chainContinues) {
        chainContinues = false;
        
        // A. Take all single cards from table that match targetValue
        const matchingSingles = currentTableCards.filter(c => c.value === targetValue);
        if (matchingSingles.length > 0) {
          takenCards = [...takenCards, ...matchingSingles];
          currentTableCards = currentTableCards.filter(c => c.value !== targetValue);
          chainContinues = true;
        }

        // B. Take all builds from table that match targetValue
        const matchingBuilds = newState.builds.filter(b => b.targetValue === targetValue);
        if (matchingBuilds.length > 0) {
          matchingBuilds.forEach(b => {
            takenCards = [...takenCards, ...b.cards];
          });
          newState.builds = newState.builds.filter(b => b.targetValue !== targetValue);
          chainContinues = true;
        }

        // C. Take combinations from table that sum to targetValue (Pairs)
        for (let i = 0; i < currentTableCards.length; i++) {
          for (let j = i + 1; j < currentTableCards.length; j++) {
            if (currentTableCards[i].value + currentTableCards[j].value === targetValue) {
              takenCards.push(currentTableCards[i], currentTableCards[j]);
              const id1 = currentTableCards[i].id;
              const id2 = currentTableCards[j].id;
              currentTableCards = currentTableCards.filter(c => c.id !== id1 && c.id !== id2);
              chainContinues = true;
              break;
            }
          }
          if (chainContinues) break;
        }

        // D. Steal from opponent's top card if it matches targetValue
        if (opponentCaptured.length > 0) {
          const topOpponent = opponentCaptured[opponentCaptured.length - 1];
          if (topOpponent.value === targetValue) {
            takenCards.push(topOpponent);
            opponentCaptured.pop();
            chainContinues = true;
          }
        }
      }

      newState.tableCards = currentTableCards;
      newState.player2Captured = opponentCaptured;
      newState.player1Hand = prev.player1Hand.filter(c => c.id !== prev.selectedHandCardId);
      // Hand card is ALWAYS the top card
      newState.player1Captured = [...prev.player1Captured, ...takenCards, handCard];
      newState.lastCapturePlayer = 'player1';
      return nextTurn(newState);
    });
  };

  const handleBuild = () => {
    if (!gameState.selectedHandCardId || (gameState.selectedTableCardIds.length === 0 && !gameState.selectedBuildId)) return;
    
    const handCard = gameState.player1Hand.find(c => c.id === gameState.selectedHandCardId);
    if (!handCard) return;

    setGameState(prev => {
      const tableCardsToBuild = prev.tableCards.filter(c => prev.selectedTableCardIds.includes(c.id));
      const sumOfTable = tableCardsToBuild.reduce((acc, c) => acc + c.value, 0);
      const opponentCaptured = [...prev.player2Captured];
      const topOpponent = opponentCaptured.length > 0 ? opponentCaptured[opponentCaptured.length - 1] : null;

      const finalizeBuild = (baseBuild: Build, currentTable: CardType[], currentOpponent: CardType[]) => {
        const { updatedBuild, remainingTable, remainingOpponent } = applyAutoBuild(baseBuild, currentTable, currentOpponent);
        return nextTurn({
          ...prev,
          player1Hand: prev.player1Hand.filter(c => c.id !== prev.selectedHandCardId),
          tableCards: remainingTable,
          player2Captured: remainingOpponent,
          builds: prev.builds.some(b => b.id === updatedBuild.id) 
            ? prev.builds.map(b => b.id === updatedBuild.id ? updatedBuild : b)
            : [...prev.builds, updatedBuild]
        });
      };

      // Case: Adding to an existing build (e.g., Hand 7 + Floor 7 + Build 7)
      if (prev.selectedBuildId) {
        const build = prev.builds.find(b => b.id === prev.selectedBuildId);
        if (build) {
          // Rule: To add to a build, the total value being added must match the build's target value
          // OR it must be a multiple build where we are adding cards of the same value
          // If sumOfTable is 0, we are just adding the hand card to the build
          const addingValue = sumOfTable + handCard.value;
          
          if (addingValue === build.targetValue || (sumOfTable === 0 && handCard.value === build.targetValue)) {
            // Must have another card of the same value in hand to continue building
            const hasAnother = prev.player1Hand.filter(c => c.value === build.targetValue).length >= 2;
            if (!hasAnother) {
              alert(`You must have another ${build.targetValue} in your hand to add to this build!`);
              return prev;
            }

            const updatedBuild: Build = {
              ...build,
              cards: [...build.cards, ...tableCardsToBuild, handCard]
            };
            return finalizeBuild(updatedBuild, prev.tableCards.filter(c => !prev.selectedTableCardIds.includes(c.id)), opponentCaptured);
          }
        }
      }

      // Determine possible target values
      // 1. Sum Build: handCard + sum(table) = target
      const sumTarget = sumOfTable + handCard.value;
      // 2. Multiple Build: handCard = target (if table cards match target or sum to target)
      const multipleTarget = handCard.value;
      // 3. Steal-to-Build: handCard + sum(table) + opponentTop = target
      const stealTarget = topOpponent ? sumOfTable + handCard.value + topOpponent.value : -1;
      // 4. Multiple Steal Build: (handCard + opponentTop) = target, AND sumOfTable is also target
      const multipleStealTarget = topOpponent ? handCard.value + topOpponent.value : -1;

      // Check for existing builds first
      const existingSumBuild = prev.builds.find(b => b.targetValue === sumTarget && b.owner === 'player1');
      const existingMultipleBuild = prev.builds.find(b => b.targetValue === multipleTarget && b.owner === 'player1');
      const existingStealBuild = stealTarget !== -1 ? prev.builds.find(b => b.targetValue === stealTarget && b.owner === 'player1') : null;
      const existingMultipleStealBuild = multipleStealTarget !== -1 ? prev.builds.find(b => b.targetValue === multipleStealTarget && b.owner === 'player1') : null;

      // NEW: Steal opponent's top captured card if it matches handCard.value and we are building that value
      if (topOpponent && topOpponent.value === handCard.value) {
        const buildToSteal = prev.builds.find(b => b.targetValue === handCard.value && b.owner === 'player1');
        if (buildToSteal) {
          const updatedBuild: Build = {
            ...buildToSteal,
            cards: [...buildToSteal.cards, handCard, opponentCaptured.pop()!]
          };
          return finalizeBuild(updatedBuild, prev.tableCards.filter(c => !prev.selectedTableCardIds.includes(c.id)), opponentCaptured);
        }
      }

      if (existingSumBuild) {
        const updatedBuild: Build = {
          ...existingSumBuild,
          cards: [...existingSumBuild.cards, ...tableCardsToBuild, handCard]
        };
        return finalizeBuild(updatedBuild, prev.tableCards.filter(c => !prev.selectedTableCardIds.includes(c.id)), opponentCaptured);
      } 
      
      if (existingMultipleBuild && (sumOfTable === multipleTarget || tableCardsToBuild.every(c => c.value === multipleTarget))) {
        const updatedBuild: Build = {
          ...existingMultipleBuild,
          cards: [...existingMultipleBuild.cards, ...tableCardsToBuild, handCard]
        };
        return finalizeBuild(updatedBuild, prev.tableCards.filter(c => !prev.selectedTableCardIds.includes(c.id)), opponentCaptured);
      }

      if (existingStealBuild && topOpponent) {
        const updatedBuild: Build = {
          ...existingStealBuild,
          cards: [...existingStealBuild.cards, ...tableCardsToBuild, handCard, opponentCaptured.pop()!]
        };
        return finalizeBuild(updatedBuild, prev.tableCards.filter(c => !prev.selectedTableCardIds.includes(c.id)), opponentCaptured);
      }

      if (existingMultipleStealBuild && topOpponent && sumOfTable === multipleStealTarget) {
        const updatedBuild: Build = {
          ...existingMultipleStealBuild,
          cards: [...existingMultipleStealBuild.cards, ...tableCardsToBuild, handCard, opponentCaptured.pop()!]
        };
        return finalizeBuild(updatedBuild, prev.tableCards.filter(c => !prev.selectedTableCardIds.includes(c.id)), opponentCaptured);
      }

      // Create new build
      const buildOptions: { type: string; targetValue: number; cards: CardType[] }[] = [];

      // Try sum build first
      const hasSumTargetInHand = prev.player1Hand.some(c => c.id !== handCard.id && c.value === sumTarget);
      if (hasSumTargetInHand) {
        buildOptions.push({
          type: 'sum',
          targetValue: sumTarget,
          cards: [...tableCardsToBuild, handCard]
        });
      }

      // Try multiple build
      const hasMultipleTargetInHand = prev.player1Hand.some(c => c.id !== handCard.id && c.value === multipleTarget);
      if (hasMultipleTargetInHand && (sumOfTable === multipleTarget || tableCardsToBuild.every(c => c.value === multipleTarget))) {
        buildOptions.push({
          type: 'multiple',
          targetValue: multipleTarget,
          cards: [...tableCardsToBuild, handCard]
        });
      }

      // Try steal-to-build
      if (stealTarget !== -1 && topOpponent) {
        const hasStealTargetInHand = prev.player1Hand.some(c => c.id !== handCard.id && c.value === stealTarget);
        if (hasStealTargetInHand) {
          buildOptions.push({
            type: 'steal',
            targetValue: stealTarget,
            cards: [...tableCardsToBuild, handCard, topOpponent]
          });
        }
      }

      // Try multiple steal build
      if (multipleStealTarget !== -1 && topOpponent && sumOfTable === multipleStealTarget) {
        const hasMultipleStealTargetInHand = prev.player1Hand.some(c => c.id !== handCard.id && c.value === multipleStealTarget);
        if (hasMultipleStealTargetInHand) {
          buildOptions.push({
            type: 'multipleSteal',
            targetValue: multipleStealTarget,
            cards: [...tableCardsToBuild, handCard, topOpponent]
          });
        }
      }

      if (buildOptions.length > 1) {
        setBuildChoice({
          handCard,
          tableCards: tableCardsToBuild,
          opponentCaptured: opponentCaptured,
          options: buildOptions
        });
        return prev;
      } else if (buildOptions.length === 1) {
        const option = buildOptions[0];
        const newBuild: Build = {
          id: Math.random().toString(36).substr(2, 9),
          targetValue: option.targetValue,
          cards: option.cards,
          owner: 'player1'
        };
        const currentOpponent = option.type.includes('Steal') ? opponentCaptured.slice(0, -1) : opponentCaptured;
        return finalizeBuild(newBuild, prev.tableCards.filter(c => !prev.selectedTableCardIds.includes(c.id)), currentOpponent);
      }

      alert("Invalid build! You must have the target value in your hand to create a build.");
      return prev;
    });
  };

  const handleIncreaseBuild = () => {
    if (!gameState.selectedHandCardId || !gameState.selectedBuildId) return;
    
    const handCard = gameState.player1Hand.find(c => c.id === gameState.selectedHandCardId);
    if (!handCard) return;

    setGameState(prev => {
      const build = prev.builds.find(b => b.id === prev.selectedBuildId);
      if (!build) return prev;

      const tableCardsToInclude = prev.tableCards.filter(c => prev.selectedTableCardIds.includes(c.id));
      const tableSum = tableCardsToInclude.reduce((acc, c) => acc + c.value, 0);
      
      const newValue = build.targetValue + handCard.value + tableSum;
      
      // Rule: only cards to be used to step up a number are As and 2 of spades
      const isSteppingUpCard = handCard.rank === 'A' || (handCard.rank === '2' && handCard.suit === 'Spades');
      if (!isSteppingUpCard) {
        alert("Only Aces and the 2 of Spades can be used to step up a built number!");
        return prev;
      }

      // Rule: you can only build a number you already have
      const hasTargetInHand = prev.player1Hand.some(c => c.id !== handCard.id && c.value === newValue);
      if (!hasTargetInHand) {
        alert(`You must have a ${newValue} in your hand to increase this build to ${newValue}!`);
        return prev;
      }

      const updatedBuild: Build = {
        ...build,
        targetValue: newValue,
        cards: [...build.cards, ...tableCardsToInclude, handCard],
        owner: 'player1'
      };

      const newState = {
        ...prev,
        player1Hand: prev.player1Hand.filter(c => c.id !== prev.selectedHandCardId),
        tableCards: prev.tableCards.filter(c => !prev.selectedTableCardIds.includes(c.id)),
        builds: prev.builds.map(b => b.id === prev.selectedBuildId ? updatedBuild : b),
      };
      return nextTurn(newState);
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col items-center p-4 font-sans selection:bg-emerald-500/30">
      
      {/* Startup Screen */}
      <AnimatePresence>
        {startupPhase !== 'done' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-slate-950 flex flex-col items-center justify-center"
          >
            {startupPhase === 'typing-studio' && (
              <h1 className="text-4xl font-black text-white italic tracking-tighter uppercase">{typedStudio.join('')}</h1>
            )}
            {startupPhase === 'typing-game' && (
              <div className="text-center">
                <h1 className="text-4xl font-black text-white italic tracking-tighter uppercase">Ramafalo Studios</h1>
                <h2 className="text-2xl font-bold text-slate-400 mt-4">{typedGame.join('')}</h2>
              </div>
            )}
            {startupPhase === 'show-card' && (
              <div className="text-center">
                <h1 className="text-4xl font-black text-white italic tracking-tighter uppercase">Ramafalo Studios</h1>
                <h2 className="text-2xl font-bold text-slate-400 mt-4">Top Dice</h2>
                <div className="mt-8 flex justify-center">
                  <Card card={{ id: '10-Diamonds', suit: 'Diamonds', rank: '10', value: 10 }} />
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {gameState.phase === 'start_page' && (
          <motion.div 
            key="start_page"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-between w-full max-w-md p-6 bg-slate-950"
          >
            <div className="text-center mt-4">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">V1.0 Aurora</span>
            </div>
            
            <div className="relative w-full aspect-[2/3] max-w-[200px] bg-white rounded-xl shadow-2xl flex items-center justify-center border-2 border-gray-200">
              <div className="text-6xl text-red-600">♦</div>
              <div className="absolute top-2 left-2 text-red-600 font-bold text-xl">10</div>
            </div>

            <div className="w-full space-y-4 mb-8">
              <button 
                onClick={() => setGameState(prev => ({ ...prev, phase: 'mode_selection' }))}
                className="w-full py-4 bg-emerald-500 text-slate-950 font-black rounded-2xl uppercase tracking-widest hover:bg-emerald-400 transition-all"
              >
                Start Game
              </button>
              <button 
                onClick={() => setGameState(prev => ({ ...prev, phase: 'how_to_play' }))}
                className="w-full py-4 bg-slate-800 text-white font-bold rounded-2xl uppercase tracking-widest hover:bg-slate-700 transition-all"
              >
                How to Play
              </button>
            </div>
          </motion.div>
        )}

        {gameState.phase === 'how_to_play' && (
          <HowToPlay onBack={() => setGameState(prev => ({ ...prev, phase: 'start_page' }))} />
        )}

        {gameState.phase === 'mode_selection' && (
          <motion.div 
            key="modes"
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            className="flex-1 flex flex-col w-full max-w-md"
          >
            <div className="mb-12">
              <h2 className="text-4xl font-black text-white italic tracking-tighter mb-2">CHOOSE MODE</h2>
              <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Select your challenge</p>
            </div>

            <div className="space-y-4">
              <button 
                onClick={() => setGameState(prev => ({ ...prev, phase: 'playing' }))}
                className="group w-full p-6 bg-slate-900 border border-slate-800 rounded-3xl flex items-center justify-between hover:border-emerald-500/50 hover:bg-slate-800/50 transition-all text-left"
              >
                <div className="flex items-center gap-6">
                  <div className="w-14 h-14 bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-500 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-all">
                    <Gamepad2 size={28} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-white italic tracking-tight">2 PLAYER</h3>
                    <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">10 Card Classic</p>
                  </div>
                </div>
                <ChevronRight className="text-slate-700 group-hover:text-emerald-500 transition-colors" />
              </button>

              <div className="w-full p-6 bg-slate-900/30 border border-slate-800/50 rounded-3xl flex items-center justify-between opacity-40 grayscale cursor-not-allowed">
                <div className="flex items-center gap-6">
                  <div className="w-14 h-14 bg-slate-800 rounded-2xl flex items-center justify-center text-slate-600">
                    <Users size={28} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-500 italic tracking-tight">MULTIPLAYER</h3>
                    <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Coming Soon</p>
                  </div>
                </div>
              </div>
            </div>

            <button 
              onClick={() => setGameState(prev => ({ ...prev, phase: 'welcome' }))}
              className="mt-auto py-4 text-slate-500 font-bold uppercase tracking-widest text-[10px] hover:text-white transition-colors"
            >
              Back to Menu
            </button>
          </motion.div>
        )}

        {gameState.phase === 'playing' && (
          <motion.div 
            key="game"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 w-full max-w-md flex flex-col gap-4"
          >
            {/* Header */}
            <header className="w-full flex justify-between items-center py-2">
              <div className="flex flex-col">
                <h1 className="text-2xl font-black text-white italic tracking-tighter leading-none">TOP DICE</h1>
                <span className="text-[10px] text-slate-500 font-mono">V1.0 Aurora</span>
                <button 
                  onClick={() => window.location.reload()}
                  className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest hover:text-emerald-400 text-left"
                >
                  Home
                </button>
              </div>
              <button 
                onClick={() => initGame('player1')}
                className="p-2 bg-slate-900 rounded-full hover:bg-slate-800 border border-slate-800 transition-colors"
              >
                <RefreshCw size={18} />
              </button>
            </header>

            {/* Opponent (Player 2) */}
            <section className="flex flex-col items-center">
              <div className="flex items-center gap-4 text-slate-500 mb-2">
                <div className="flex items-center gap-2">
                  <Cpu size={14} />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Opponent</span>
                </div>
                {gameState.player2Captured.length > 0 && (
                  <div className="flex items-center gap-2 bg-slate-800/50 px-2 py-1 rounded-lg border border-slate-700 relative h-10 w-16">
                    <span className="text-[10px] font-bold text-slate-400 absolute left-2">P2:</span>
                    <div className="absolute right-4">
                      <Card card={gameState.player2Captured[gameState.player2Captured.length - 1]} className="scale-50 origin-center" />
                    </div>
                    <span className="text-[10px] font-bold text-slate-300 absolute -right-4">{gameState.player2Captured.length}</span>
                    <span className="text-[8px] font-black text-slate-400 absolute -bottom-4 left-0 w-full text-center">{calculateScore(gameState.player2Captured)} pts</span>
                  </div>
                )}
              </div>
              <div className="flex -space-x-10 overflow-visible h-28 items-center">
                {gameState.player2Hand.map((card, idx) => (
                  <motion.div
                    key={card.id}
                    initial={{ y: -20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: idx * 0.03 }}
                  >
                    <Card card={card} hidden className="scale-90" />
                  </motion.div>
                ))}
              </div>
            </section>

            {/* Center Area (Table & Builds) */}
            <section className="flex-1 bg-slate-900/30 rounded-3xl border border-slate-800/50 p-4 flex flex-col gap-4 min-h-[300px]">
              
              {/* Builds Area */}
              <div className="flex flex-wrap gap-3 justify-center">
                {gameState.builds.map((build) => (
                  <motion.div 
                    key={build.id}
                    layout
                    onClick={() => toggleBuild(build.id)}
                    className={`relative p-1 rounded-xl border-2 cursor-pointer transition-all ${
                      gameState.selectedBuildId === build.id ? 'border-yellow-400 bg-yellow-400/10' : 'border-slate-700 bg-slate-800/50'
                    }`}
                  >
                    <div className="absolute -top-2 -right-2 bg-emerald-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full z-20 shadow-lg">
                      {build.targetValue}
                    </div>
                    <div className="flex -space-x-12">
                      {build.cards.map((card, idx) => (
                        <Card key={card.id} card={card} className="scale-75 origin-top-left" />
                      ))}
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Table Cards Area */}
              <div className="flex-1 flex flex-wrap content-center justify-center gap-2">
                {gameState.tableCards.length === 0 && gameState.builds.length === 0 && (
                  <div className="flex flex-col items-center text-slate-700 opacity-50">
                    <Layers size={48} strokeWidth={1} />
                    <span className="text-xs uppercase tracking-widest mt-2">Table Empty</span>
                  </div>
                )}
                <AnimatePresence>
                  {gameState.tableCards.map((card) => (
                    <motion.div
                      key={card.id}
                      layout
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0, opacity: 0 }}
                    >
                      <Card 
                        card={card} 
                        selected={gameState.selectedTableCardIds.includes(card.id)}
                        onClick={() => toggleTableCard(card.id)}
                        className="scale-90"
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              {/* Action Controls */}
              {gameState.turn === 'player1' && (
                <div className="flex justify-center gap-2 mt-auto pt-4 border-t border-slate-800/50">
                  <button 
                    onClick={handleBuild}
                    disabled={!gameState.selectedHandCardId || (gameState.selectedTableCardIds.length === 0 && !gameState.selectedBuildId)}
                    className="flex flex-col items-center gap-1 p-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-slate-800 transition-all border border-slate-700"
                  >
                    <Plus size={20} className="text-emerald-400" />
                    <span className="text-[10px] font-bold uppercase tracking-tighter">Build / Top</span>
                  </button>
                  
                  <button 
                    onClick={handleTake}
                    disabled={!gameState.selectedHandCardId || (gameState.selectedTableCardIds.length === 0 && !gameState.selectedBuildId)}
                    className="flex flex-col items-center gap-1 p-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-slate-800 transition-all border border-slate-700"
                  >
                    <Grab size={20} className="text-blue-400" />
                    <span className="text-[10px] font-bold uppercase tracking-tighter">Take</span>
                  </button>

                  <button 
                    onClick={handleIncreaseBuild}
                    disabled={!gameState.selectedHandCardId || !gameState.selectedBuildId}
                    className="flex flex-col items-center gap-1 p-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-slate-800 transition-all border border-slate-700"
                  >
                    <Plus size={20} className="text-yellow-400" />
                    <span className="text-[10px] font-bold uppercase tracking-tighter">Step Up</span>
                  </button>

                  <button 
                    onClick={handleThrow}
                    disabled={!gameState.selectedHandCardId || gameState.builds.some(b => b.targetValue === gameState.player1Hand.find(c => c.id === gameState.selectedHandCardId)?.value)}
                    className="flex flex-col items-center gap-1 p-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-slate-800 transition-all border border-slate-700"
                  >
                    <ArrowDown size={20} className="text-slate-400" />
                    <span className="text-[10px] font-bold uppercase tracking-tighter">Throw</span>
                  </button>
                </div>
              )}
            </section>

            {/* Player (Player 1) */}
            <section className="flex flex-col items-center">
              <div className="flex items-center gap-4 text-emerald-400 mb-1">
                <div className="flex items-center gap-2">
                  <User size={14} />
                  <span className="text-[10px] font-bold uppercase tracking-widest">Your Hand</span>
                </div>
                {gameState.player1Captured.length > 0 && (
                  <div className="flex items-center gap-2 bg-slate-800/50 px-2 py-1 rounded-lg border border-slate-700 relative h-10 w-16">
                    <span className="text-[10px] font-bold text-slate-400 absolute left-2">P1:</span>
                    <div className="absolute right-4">
                      <Card card={gameState.player1Captured[gameState.player1Captured.length - 1]} className="scale-50 origin-center" />
                    </div>
                    <span className="text-[10px] font-bold text-slate-300 absolute -right-4">{gameState.player1Captured.length}</span>
                    <span className="text-[8px] font-black text-emerald-400 absolute -bottom-4 left-0 w-full text-center">{calculateScore(gameState.player1Captured)} pts</span>
                  </div>
                )}
              </div>
              <div className="flex justify-center items-end h-32 w-full px-4 relative">
                <AnimatePresence>
                  {gameState.player1Hand.map((card, idx) => {
                    const total = gameState.player1Hand.length;
                    const mid = (total - 1) / 2;
                    const offset = idx - mid;
                    const rotation = offset * 5;
                    const xTranslate = offset * 28;
                    const yTranslate = Math.abs(offset) * 4;

                    return (
                      <motion.div
                        key={card.id}
                        layout
                        initial={{ y: 100, opacity: 0 }}
                        animate={{ 
                          y: yTranslate, 
                          x: xTranslate,
                          rotate: rotation,
                          opacity: 1,
                          zIndex: idx 
                        }}
                        whileHover={{ 
                          y: -20, 
                          scale: 1.1, 
                          zIndex: 100,
                        }}
                        className="absolute cursor-pointer"
                        style={{ transformOrigin: 'bottom center' }}
                      >
                        <Card 
                          card={card} 
                          selected={gameState.selectedHandCardId === card.id}
                          onClick={() => toggleHandCard(card.id)}
                        />
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </section>

          </motion.div>
        )}

        {gameState.phase === 'playing' && (
          <footer className="w-full max-w-md mt-4 p-3 bg-slate-900/80 rounded-2xl border border-slate-800 backdrop-blur-md">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${gameState.turn === 'player1' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-700'}`} />
                <div>
                  <div className="text-[8px] uppercase tracking-widest text-slate-500 font-bold">Turn</div>
                  <div className={`text-xs font-black ${gameState.turn === 'player1' ? 'text-emerald-400' : 'text-slate-400'}`}>
                    {gameState.turn === 'player1' ? 'YOU' : 'OPPONENT'}
                  </div>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="text-center">
                  <div className="text-[8px] uppercase tracking-widest text-slate-500 font-bold">Match Standings</div>
                  <div className="text-xs font-black text-emerald-400">
                    P1: {gameState.p1GamesWon} <span className="text-slate-600">|</span> P2: {gameState.p2GamesWon}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-[8px] uppercase tracking-widest text-slate-500 font-bold">Total Pts</div>
                  <div className="text-xs font-black text-emerald-400">{gameState.p1TotalScore} <span className="text-slate-600">-</span> {gameState.p2TotalScore}</div>
                </div>
                <div className="text-center">
                  <div className="text-[8px] uppercase tracking-widest text-slate-500 font-bold">Stock</div>
                  <div className="text-xs font-black text-slate-300">{gameState.stock.length}</div>
                </div>
              </div>
            </div>
          </footer>
        )}
      </AnimatePresence>

      {/* Build Choice Modal */}
      <AnimatePresence>
        {buildChoice && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl"
            >
              <h3 className="text-2xl font-black text-white italic tracking-tighter mb-2">CHOOSE BUILD</h3>
              <p className="text-slate-400 text-sm mb-6">Multiple build options detected. Which target value are you trying to make?</p>
              
              <div className="space-y-3">
                {buildChoice.options.map((option, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSelectBuildOption(option)}
                    className="w-full p-4 bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 rounded-2xl flex items-center justify-between transition-all group"
                  >
                    <div className="flex flex-col items-start">
                      <span className="text-[10px] font-bold uppercase tracking-widest opacity-50 group-hover:opacity-100">Target Value</span>
                      <span className="text-2xl font-black italic">{option.targetValue}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-[10px] font-bold uppercase tracking-widest opacity-50 group-hover:opacity-100">Build Type</span>
                      <span className="text-xs font-bold uppercase">{option.type}</span>
                    </div>
                  </button>
                ))}
              </div>

              <button 
                onClick={() => setBuildChoice(null)}
                className="w-full mt-6 py-3 text-slate-500 font-bold uppercase tracking-widest text-[10px] hover:text-white transition-colors"
              >
                Cancel
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Over Screen */}
      <AnimatePresence>
        {gameState.phase === 'ended' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-slate-950/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl"
            >
              <Trophy size={48} className="mx-auto text-yellow-500 mb-4" />
              <h2 className="text-4xl font-black text-center mb-2 text-emerald-400 italic tracking-tighter uppercase">
                {calculateScore(gameState.player1Captured) > calculateScore(gameState.player2Captured) ? 'YOU WON!' : 'OPPONENT WON!'}
              </h2>
              <p className="text-slate-500 text-center mb-8 uppercase tracking-widest text-[10px] font-bold">Game Results (Total 11 Points)</p>
              
              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="bg-slate-950/50 p-4 rounded-2xl border border-slate-800 text-center">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Your Score</div>
                  <div className="text-4xl font-black text-emerald-400">{calculateScore(gameState.player1Captured)}</div>
                  <div className="text-[10px] text-slate-600 mt-1 uppercase font-bold">{gameState.player1Captured.length} Cards</div>
                </div>
                <div className="bg-slate-950/50 p-4 rounded-2xl border border-slate-800 text-center">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Opponent</div>
                  <div className="text-4xl font-black text-slate-400">{calculateScore(gameState.player2Captured)}</div>
                  <div className="text-[10px] text-slate-600 mt-1 uppercase font-bold">{gameState.player2Captured.length} Cards</div>
                </div>
              </div>

              <div className="bg-slate-950/50 p-6 rounded-2xl border border-slate-800 mb-8">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4 border-b border-slate-800 pb-2">Match Standings</div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-bold text-slate-400 uppercase">Player 1</span>
                  <span className="text-2xl font-black text-emerald-400">{gameState.p1TotalScore}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-bold text-slate-400 uppercase">Player 2</span>
                  <span className="text-2xl font-black text-slate-400">{gameState.p2TotalScore}</span>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <button 
                  onClick={() => {
                    const starter = gameState.lastWinner === 'player1' ? 'player2' : 'player1';
                    initGame(starter);
                  }}
                  className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-2xl transition-all transform hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-emerald-500/20 uppercase tracking-widest"
                >
                  NEXT GAME
                </button>
                <div className="text-center text-[10px] text-slate-600 uppercase tracking-widest font-bold">
                  {gameState.lastWinner === 'player1' ? 'Opponent' : 'You'} will start the next game
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
