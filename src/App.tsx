/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  Card as CardType,
  Suit,
  Rank,
  GameState,
  Build,
  Difficulty,
  DealPhase,
  ScoreboardDB,
  AppSettings,
  PermissionRecord,
} from './types';
import {
  RefreshCw,
  User,
  Cpu,
  Layers,
  Plus,
  Grab,
  ArrowDown,
  Trophy,
  Gamepad2,
  ChevronRight,
  Users,
  ArrowLeft,
  Home,
  Volume2,
  VolumeX,
  BarChart3,
  BookOpen,
  Brain,
  Sparkles,
  Settings,
  Play,
  AlertTriangle,
} from 'lucide-react';
import { Card } from './components/Card';
import { HowToPlay } from './components/HowToPlay';
import { ScoreboardView } from './components/ScoreboardView';
import { SettingsView } from './components/SettingsView';
import { PermissionsModal } from './components/PermissionsModal';
import {
  DIFFICULTIES,
  MoveObservation,
  SavedMidGame,
  clearSavedMidGame,
  clearScoreboardStatsOnly,
  loadPermissions,
  loadSavedMidGame,
  loadScoreboardDB,
  loadScoreboardSync,
  loadSettings,
  recordGameResult,
  saveMidGame,
  savePermissions,
  saveSettings,
  touchLastPlayed,
  updateLegendaryLearning,
} from './db/localDatabase';
import {
  analyzeDeckState,
  buildMoveSignature,
  canStepUpBuild,
  cardsPointTotal,
  chooseAiMove,
  packBuildCards,
} from './ai/engine';
import {
  announceBuild,
  announceGameOver,
  announceTake,
  announceThrow,
  applyKeepScreenOn,
  playCardTap,
  playDealTick,
  playShuffleTick,
  resumeAudioFromBackground,
  setMusicEnabled,
  setSoundEnabled,
  setVibrateEnabled,
  setVoiceEnabled,
  stopSpeech,
  suspendAudioForBackground,
} from './utils/audio';
import {
  hideNativeSplash,
  registerAppLifecycle,
  syncDeviceOrientation,
  syncSystemBars,
  unlockToDeviceOrientation,
} from './utils/capacitorNative';

declare global {
  interface Window {
    handleAndroidBack?: () => boolean;
  }
}

const SUITS: Suit[] = ['Hearts', 'Spades', 'Diamonds', 'Clubs'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

const DIFFICULTY_INFO: Record<
  Difficulty,
  { label: string; badge: string; desc: string; colorClass: string }
> = {
  beginner: {
    label: 'Beginner',
    badge: 'Casual',
    desc: 'Relaxed pace, basic matching',
    colorClass: 'text-sky-400 border-sky-500/30 bg-sky-500/10',
  },
  easy: {
    label: 'Easy',
    badge: 'Light',
    desc: 'Simple builds & standard takes',
    colorClass: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
  },
  normal: {
    label: 'Normal',
    badge: 'Balanced',
    desc: 'Targets point cards & spade bonuses',
    colorClass: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  },
  hard: {
    label: 'Hard',
    badge: 'Tactical',
    desc: 'Counts played cards & Round 2 holds',
    colorClass: 'text-orange-400 border-orange-500/30 bg-orange-500/10',
  },
  legendary: {
    label: 'Legendary',
    badge: 'Self-Learning',
    desc: 'Card counting + learns from your moves',
    colorClass: 'text-rose-400 border-rose-500/40 bg-rose-500/10',
  },
};

const getRankValue = (rank: Rank): number => {
  if (rank === 'A') return 1;
  return parseInt(rank, 10);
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

const sortCharacters = (text: string) => {
  const chars = text.split('').map((char, index) => ({ char, index }));
  const nonSpaceChars = chars.filter((c) => c.char !== ' ');
  const sorted = [...nonSpaceChars].sort((a, b) =>
    a.char.localeCompare(b.char, undefined, { sensitivity: 'base' })
  );
  return { sorted, count: nonSpaceChars.length };
};

interface BuildOption {
  type: string;
  label: string;
  sublabel: string;
  targetValue: number;
  baseCards: CardType[];
  addedGroups: CardType[][];
  trailingCards?: CardType[];
  consumedTableIds: string[];
  consumesOpponentTop: boolean;
}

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
    difficulty: 'normal',
    selectedHandCardId: null,
    selectedTableCardIds: [],
    selectedBuildId: null,
    lastCapturePlayer: null,
    p1TotalScore: 0,
    p2TotalScore: 0,
    p1GamesWon: 0,
    p2GamesWon: 0,
    lastWinner: null,
    lastMoveBanner: undefined,
  });

  const [scoreboardDB, setScoreboardDB] = useState<ScoreboardDB>(() => loadScoreboardSync());
  const [appSettings, setAppSettings] = useState<AppSettings>(() => loadSettings());
  const [permissions, setPermissions] = useState<PermissionRecord>(() => loadPermissions());
  const [savedMidGame, setSavedMidGame] = useState<SavedMidGame | null>(() => loadSavedMidGame());
  const [pendingLeaveAction, setPendingLeaveAction] = useState<null | {
    type: 'home' | 'back' | 'restart';
  }>(null);
  const [systemPrefersLight, setSystemPrefersLight] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: light)').matches
      : false
  );
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 390,
    height: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  useEffect(() => {
    const updateViewport = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    const cleanupOrientation = syncDeviceOrientation(updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
      cleanupOrientation();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersLight(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const isLight =
    appSettings.appearance === 'light' ||
    (appSettings.appearance === 'system' && systemPrefersLight);

  useEffect(() => {
    void syncSystemBars(isLight);
  }, [isLight]);

  const isCompactHeight = viewport.height < 690;
  const isNarrowWidth = viewport.width < 370;
  const isTabletOrDesktop = viewport.width >= 640 && viewport.height >= 760;
  const adaptiveCardSize: 'xs' | 'sm' | 'md' =
    isCompactHeight || isNarrowWidth ? 'xs' : isTabletOrDesktop ? 'md' : 'sm';
  const oppCardSize: 'xs' | 'sm' = isCompactHeight || isNarrowWidth ? 'xs' : 'sm';
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('normal');
  const [dealPhase, setDealPhase] = useState<DealPhase>('ready');
  const [dealtPerPlayer, setDealtPerPlayer] = useState<number>(10);
  const [audioOn, setAudioOn] = useState<boolean>(() => loadSettings().sound);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [buildChoice, setBuildChoice] = useState<{
    handCard: CardType;
    existingBuildId?: string;
    options: BuildOption[];
  } | null>(null);

  const observationsRef = useRef<MoveObservation[]>([]);
  const gameRecordedRef = useRef<boolean>(false);
  const announcedGameIdRef = useRef<string>('');
  const dealTimersRef = useRef<number[]>([]);
  const lifecycleStateRef = useRef({
    gameState,
    appSettings,
    isLight,
  });

  useEffect(() => {
    lifecycleStateRef.current = { gameState, appSettings, isLight };
  }, [gameState, appSettings, isLight]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void hideNativeSplash();
    }, 60);

    const cleanupLifecycle = registerAppLifecycle({
      onPause: () => {
        suspendAudioForBackground();
        const { gameState: latestGame } = lifecycleStateRef.current;
        if (latestGame.phase === 'playing') {
          saveMidGame(latestGame, observationsRef.current);
          touchLastPlayed();
        }
      },
      onResume: () => {
        const { appSettings: latestSettings, isLight: latestIsLight } = lifecycleStateRef.current;
        resumeAudioFromBackground();
        void applyKeepScreenOn(latestSettings.keepScreenOn);
        void syncSystemBars(latestIsLight);
        void unlockToDeviceOrientation();
        setViewport({ width: window.innerWidth, height: window.innerHeight });
      },
    });

    return () => {
      window.clearTimeout(t);
      cleanupLifecycle();
    };
  }, []);

  useEffect(() => {
    saveSettings(appSettings);
    setSoundEnabled(appSettings.sound);
    setVoiceEnabled(appSettings.sound);
    setVibrateEnabled(appSettings.vibrate);
    setMusicEnabled(appSettings.music);
    applyKeepScreenOn(appSettings.keepScreenOn);
    setAudioOn(appSettings.sound);
  }, [appSettings]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    loadScoreboardDB().then((db) => setScoreboardDB(db));
  }, []);

  // Auto-save mid-game state while playing; clear when game ends
  useEffect(() => {
    if (gameState.phase === 'playing') {
      saveMidGame(gameState, observationsRef.current);
      touchLastPlayed();
    } else if (gameState.phase === 'ended') {
      clearSavedMidGame();
      setSavedMidGame(null);
    } else if (gameState.phase === 'start_page') {
      setSavedMidGame(loadSavedMidGame());
    }
  }, [gameState]);

  const clearDealTimers = useCallback(() => {
    dealTimersRef.current.forEach((id) => window.clearTimeout(id));
    dealTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearDealTimers();
  }, [clearDealTimers]);

  const startDealAnimation = useCallback(() => {
    clearDealTimers();
    if (appSettings.powerMode === 'battery_saver') {
      // Battery Saver skips prolonged multi-stage animation
      setDealPhase('ready');
      setDealtPerPlayer(10);
      playCardTap();
      return;
    }

    const paceScale = appSettings.powerMode === 'performance' ? 0.78 : 1;
    setDealPhase('shuffling');
    setDealtPerPlayer(0);

    // Shuffle ticks during visual riffle
    for (let s = 0; s < 5; s++) {
      const tid = window.setTimeout(() => playShuffleTick(), Math.round(s * 160 * paceScale));
      dealTimersRef.current.push(tid);
    }

    // Start dealing 1 card per player alternately
    const startDealingTimer = window.setTimeout(() => {
      setDealPhase('dealing');
      for (let count = 1; count <= 10; count++) {
        const dt = window.setTimeout(() => {
          setDealtPerPlayer(count);
          playDealTick();
        }, Math.round(count * 110 * paceScale));
        dealTimersRef.current.push(dt);
      }

      // Reveal Player 1 cards once all 10 cards per player have landed
      const revealTimer = window.setTimeout(() => {
        setDealPhase('revealing');
        playCardTap();
        const readyTimer = window.setTimeout(() => {
          setDealPhase('ready');
        }, Math.round(420 * paceScale));
        dealTimersRef.current.push(readyTimer);
      }, Math.round((10 * 110 + 220) * paceScale));
      dealTimersRef.current.push(revealTimer);
    }, Math.round(950 * paceScale));

    dealTimersRef.current.push(startDealingTimer);
  }, [clearDealTimers, appSettings.powerMode]);

  const calculateScore = (captured: CardType[]) => {
    let score = 0;
    let spadesCount = 0;

    captured.forEach((card) => {
      // 10 of Diamonds: 2 points
      if (card.rank === '10' && card.suit === 'Diamonds') {
        score += 2;
      }

      // Aces (Clubs, Diamonds, Hearts): 1 point each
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

    // Card Count Bonus (totals to 11 points per game)
    if (captured.length === 20) {
      score += 0;
    } else if (captured.length >= 21) {
      score += 1;
    }

    return Math.round(score * 10) / 10;
  };

  const initGame = useCallback(
    (
      starter: 'player1' | 'player2' = 'player1',
      difficultyOverride?: Difficulty,
      preserveMatchTotals = false
    ) => {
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

      observationsRef.current = [];
      gameRecordedRef.current = false;
      announcedGameIdRef.current = '';
      setBuildChoice(null);
      setPendingLeaveAction(null);
      stopSpeech();
      touchLastPlayed();

      setGameState((prev) => ({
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
        difficulty: difficultyOverride ?? prev.difficulty,
        selectedHandCardId: null,
        selectedTableCardIds: [],
        selectedBuildId: null,
        lastCapturePlayer: null,
        p1TotalScore: preserveMatchTotals ? prev.p1TotalScore : 0,
        p2TotalScore: preserveMatchTotals ? prev.p2TotalScore : 0,
        p1GamesWon: preserveMatchTotals ? prev.p1GamesWon : 0,
        p2GamesWon: preserveMatchTotals ? prev.p2GamesWon : 0,
        lastWinner: preserveMatchTotals ? prev.lastWinner : null,
        lastMoveBanner:
          starter === 'player1' ? 'Match started • Your turn' : 'Match started • Opponent starts',
      }));

      startDealAnimation();
    },
    [startDealAnimation]
  );

  const resumeSavedGame = useCallback(() => {
    const saved = loadSavedMidGame();
    if (!saved) return;
    clearDealTimers();
    stopSpeech();
    setBuildChoice(null);
    setPendingLeaveAction(null);
    observationsRef.current = [...saved.observations];
    gameRecordedRef.current = false;
    announcedGameIdRef.current = '';
    setDealPhase('ready');
    setDealtPerPlayer(10);
    touchLastPlayed();
    setGameState({
      ...saved.gameState,
      phase: 'playing',
      selectedHandCardId: null,
      selectedTableCardIds: [],
      selectedBuildId: null,
      lastMoveBanner: saved.gameState.lastMoveBanner ?? 'Resumed saved match',
    });
  }, [clearDealTimers]);

  const handleGrantPermissions = useCallback(() => {
    window.AndroidDevice?.requestPermissions?.();
    const now = Date.now();
    const next: PermissionRecord = {
      granted: true,
      grantedAt: now,
      lastPlayedAt: now,
    };
    savePermissions(next);
    setPermissions(next);
    playCardTap();
  }, []);

  const handleResetPermissions = useCallback(() => {
    const next: PermissionRecord = {
      granted: false,
      grantedAt: null,
      lastPlayedAt: permissions.lastPlayedAt,
    };
    savePermissions(next);
    setPermissions(next);
  }, [permissions.lastPlayedAt]);

  // Startup Screen Animation (0.25s per letter reveal + 5s Aurora color transition to Home)
  const [startupPhase, setStartupPhase] = useState<
    'none' | 'typing-studio' | 'typing-game' | 'show-card' | 'aurora' | 'done'
  >('none');
  const [typedStudio, setTypedStudio] = useState<string[]>(Array(16).fill(''));
  const [typedGame, setTypedGame] = useState<string[]>(Array(8).fill(''));

  useEffect(() => {
    setStartupPhase('typing-studio');
    const studioText = 'Ramafalo Studios';
    const { sorted } = sortCharacters(studioText);

    setTypedStudio(studioText.split('').map((c) => (c === ' ' ? ' ' : '_')));

    let i = 0;
    const interval = window.setInterval(() => {
      if (i < sorted.length) {
        const { char, index } = sorted[i];
        setTypedStudio((prev) => {
          const next = [...prev];
          next[index] = char;
          return next;
        });
        i++;
      } else {
        window.clearInterval(interval);
        setStartupPhase('typing-game');
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (startupPhase === 'typing-game') {
      const gameText = 'Top Dice'.split('');
      let i = 0;
      const interval = window.setInterval(() => {
        setTypedGame((prev) => {
          const next = [...prev];
          next[i] = gameText[i];
          return next;
        });
        i++;
        if (i >= gameText.length) {
          window.clearInterval(interval);
          setStartupPhase('show-card');
        }
      }, 250);
      return () => window.clearInterval(interval);
    }
  }, [startupPhase]);

  useEffect(() => {
    if (startupPhase === 'show-card') {
      const timer = window.setTimeout(() => {
        setGameState((prev) => ({ ...prev, phase: 'start_page' }));
        setStartupPhase('aurora');
      }, 2000);
      return () => window.clearTimeout(timer);
    }
    if (startupPhase === 'aurora') {
      const timer = window.setTimeout(() => {
        setStartupPhase('done');
      }, 5000);
      return () => window.clearTimeout(timer);
    }
  }, [startupPhase]);

  // System Back / Home / Gesture Navigation + Quit Loss Confirmation
  const performGoToHome = useCallback(() => {
    clearDealTimers();
    stopSpeech();
    setBuildChoice(null);
    setPendingLeaveAction(null);
    setDealPhase('ready');
    setGameState((prev) => ({
      ...prev,
      phase: 'start_page',
      selectedHandCardId: null,
      selectedTableCardIds: [],
      selectedBuildId: null,
    }));
  }, [clearDealTimers]);

  const recordForfeitLoss = useCallback(async () => {
    clearSavedMidGame();
    setSavedMidGame(null);
    const updated = await recordGameResult(scoreboardDB, {
      difficulty: gameState.difficulty,
      p1Score: 0,
      p2Score: 11,
      winner: 'player2',
      p1Cards: gameState.player1Captured.length,
      p2Cards: gameState.player2Captured.length,
    });
    setScoreboardDB(updated);
    showToast('Match forfeited — recorded as a loss.');
  }, [
    scoreboardDB,
    gameState.difficulty,
    gameState.player1Captured.length,
    gameState.player2Captured.length,
    showToast,
  ]);

  const requestLeaveMatch = useCallback(
    (type: 'home' | 'back' | 'restart') => {
      if (gameState.phase === 'playing') {
        setPendingLeaveAction({ type });
        return;
      }
      if (type === 'home') performGoToHome();
      else if (type === 'restart') initGame('player1', gameState.difficulty, false);
    },
    [gameState.phase, gameState.difficulty, performGoToHome, initGame]
  );

  const confirmLeaveMatch = useCallback(async () => {
    if (!pendingLeaveAction) return;
    const actionType = pendingLeaveAction.type;
    setPendingLeaveAction(null);
    await recordForfeitLoss();
    if (actionType === 'home') {
      performGoToHome();
    } else if (actionType === 'back') {
      clearDealTimers();
      stopSpeech();
      setBuildChoice(null);
      setDealPhase('ready');
      setGameState((prev) => ({ ...prev, phase: 'mode_selection' }));
    } else if (actionType === 'restart') {
      initGame('player1', gameState.difficulty, false);
    }
  }, [pendingLeaveAction, recordForfeitLoss, performGoToHome, clearDealTimers, initGame, gameState.difficulty]);

  const goToHome = useCallback(() => {
    if (gameState.phase === 'playing') {
      setPendingLeaveAction({ type: 'home' });
      return;
    }
    performGoToHome();
  }, [gameState.phase, performGoToHome]);

  const handleBackNavigation = useCallback((): boolean => {
    if (startupPhase !== 'done') return true;
    if (pendingLeaveAction) {
      setPendingLeaveAction(null);
      return true;
    }
    if (buildChoice) {
      setBuildChoice(null);
      return true;
    }
    if (gameState.phase === 'ended') {
      performGoToHome();
      return true;
    }
    if (gameState.phase === 'playing') {
      setPendingLeaveAction({ type: 'back' });
      return true;
    }
    if (
      gameState.phase === 'mode_selection' ||
      gameState.phase === 'how_to_play' ||
      gameState.phase === 'scoreboard' ||
      gameState.phase === 'settings'
    ) {
      setGameState((prev) => ({ ...prev, phase: 'start_page' }));
      return true;
    }
    // On start_page, return false so Android exits cleanly
    return false;
  }, [startupPhase, pendingLeaveAction, buildChoice, gameState.phase, performGoToHome]);

  useEffect(() => {
    window.handleAndroidBack = handleBackNavigation;

    const onPopState = () => {
      const handled = handleBackNavigation();
      if (handled) {
        window.history.pushState({ phase: gameState.phase }, '');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [handleBackNavigation, gameState.phase]);

  // Push browser history state when entering sub-pages so gesture back works smoothly
  useEffect(() => {
    if (gameState.phase !== 'welcome' && gameState.phase !== 'start_page') {
      window.history.pushState({ phase: gameState.phase }, '');
    }
  }, [gameState.phase]);

  const toggleAudio = () => {
    const next = !audioOn;
    setAudioOn(next);
    setAppSettings((prev) => ({ ...prev, sound: next }));
  };

  const toggleHandCard = (id: string) => {
    if (gameState.turn !== 'player1' || dealPhase !== 'ready') return;
    playCardTap();
    setGameState((prev) => ({
      ...prev,
      selectedHandCardId: prev.selectedHandCardId === id ? null : id,
    }));
  };

  const toggleTableCard = (id: string) => {
    if (gameState.turn !== 'player1' || dealPhase !== 'ready') return;
    playCardTap();
    setGameState((prev) => ({
      ...prev,
      selectedTableCardIds: prev.selectedTableCardIds.includes(id)
        ? prev.selectedTableCardIds.filter((cid) => cid !== id)
        : [...prev.selectedTableCardIds, id],
    }));
  };

  const toggleBuild = (id: string) => {
    if (gameState.turn !== 'player1' || dealPhase !== 'ready') return;
    playCardTap();
    setGameState((prev) => ({
      ...prev,
      selectedBuildId: prev.selectedBuildId === id ? null : id,
    }));
  };

  const nextTurn = useCallback(
    (state: GameState): GameState => {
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
          // Deal Round 2 hand with visual shuffle & deal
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

          window.setTimeout(() => startDealAnimation(), 60);
        } else {
          // Game ended: last person to take gets remaining table cards
          if (newState.lastCapturePlayer === 'player1') {
            newState.player1Captured = [...newState.player1Captured, ...newState.tableCards];
          } else if (newState.lastCapturePlayer === 'player2') {
            newState.player2Captured = [...newState.player2Captured, ...newState.tableCards];
          }
          newState.tableCards = [];
          newState.phase = 'ended';

          const p1RoundScore = calculateScore(newState.player1Captured);
          const p2RoundScore = calculateScore(newState.player2Captured);

          newState.p1TotalScore = Math.round((newState.p1TotalScore + p1RoundScore) * 10) / 10;
          newState.p2TotalScore = Math.round((newState.p2TotalScore + p2RoundScore) * 10) / 10;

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
    },
    [startDealAnimation]
  );

  // Persist completed game to On-Device Scoreboard DB + update Legendary AI Cache + Voice Summary
  useEffect(() => {
    if (gameState.phase !== 'ended') return;
    const p1RoundScore = calculateScore(gameState.player1Captured);
    const p2RoundScore = calculateScore(gameState.player2Captured);

    const gameSig = `${gameState.deck[0]?.id ?? 'g'}-${gameState.p1GamesWon}-${gameState.p2GamesWon}-${p1RoundScore}-${p2RoundScore}`;

    if (announcedGameIdRef.current !== gameSig) {
      announcedGameIdRef.current = gameSig;
      announceGameOver({
        p1RoundScore,
        p2RoundScore,
        p1TotalScore: gameState.p1TotalScore,
        p2TotalScore: gameState.p2TotalScore,
      });
    }

    if (!gameRecordedRef.current) {
      gameRecordedRef.current = true;
      const winner: 'player1' | 'player2' | 'tie' =
        p1RoundScore > p2RoundScore
          ? 'player1'
          : p2RoundScore > p1RoundScore
          ? 'player2'
          : 'tie';

      const obs = [...observationsRef.current];
      (async () => {
        let updated = await recordGameResult(scoreboardDB, {
          difficulty: gameState.difficulty,
          p1Score: p1RoundScore,
          p2Score: p2RoundScore,
          winner,
          p1Cards: gameState.player1Captured.length,
          p2Cards: gameState.player2Captured.length,
        });
        updated = await updateLegendaryLearning(updated, obs, p1RoundScore, p2RoundScore);
        setScoreboardDB(updated);
      })();
    }
  }, [
    gameState.phase,
    gameState.player1Captured,
    gameState.player2Captured,
    gameState.p1TotalScore,
    gameState.p2TotalScore,
    gameState.p1GamesWon,
    gameState.p2GamesWon,
    gameState.difficulty,
    gameState.deck,
    scoreboardDB,
  ]);

  // AI Turn using Difficulty Engine & Card Counting
  const performAiTurn = useCallback(() => {
    if (
      gameState.turn !== 'player2' ||
      gameState.phase !== 'playing' ||
      dealPhase !== 'ready'
    ) {
      return;
    }

    const baseDelay =
      gameState.difficulty === 'legendary' || gameState.difficulty === 'hard' ? 1150 : 1350;
    const delay =
      appSettings.powerMode === 'performance'
        ? Math.round(baseDelay * 0.78)
        : appSettings.powerMode === 'battery_saver'
        ? Math.round(baseDelay * 1.15)
        : baseDelay;

    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        if (prev.turn !== 'player2' || prev.phase !== 'playing') return prev;
        const move = chooseAiMove(
          prev,
          prev.difficulty,
          scoreboardDB.legendaryCache,
          nextTurn
        );
        if (!move) return prev;

        observationsRef.current.push(move.observation);

        if (move.action === 'throw') {
          const thrownCard = prev.player2Hand.find((c) => c.value === move.targetValue);
          announceThrow(thrownCard?.rank ?? String(move.targetValue));
        } else if (move.action === 'take') {
          announceTake(move.targetValue);
        } else {
          announceBuild(move.targetValue);
        }

        return move.apply(prev);
      });
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    gameState.turn,
    gameState.phase,
    gameState.difficulty,
    dealPhase,
    scoreboardDB.legendaryCache,
    nextTurn,
    appSettings.powerMode,
  ]);

  useEffect(() => {
    if (gameState.turn === 'player2' && gameState.phase === 'playing' && dealPhase === 'ready') {
      return performAiTurn();
    }
  }, [gameState.turn, gameState.phase, dealPhase, performAiTurn]);

  // Auto-build inclusion preserving exact packing order (floor base first, then pairs, stolen opponent cards on top)
  const applyAutoBuild = (
    build: Build,
    tableCards: CardType[],
    opponentCaptured: CardType[],
    isNewBuild: boolean
  ) => {
    let remainingTable = [...tableCards];
    let remainingOpponent = [...opponentCaptured];
    const targetValue = build.targetValue;
    const baseGroups: CardType[][] = [];
    const pairGroups: CardType[][] = [];
    const trailingStolen: CardType[] = [];

    let changed = true;
    while (changed) {
      changed = false;

      // 1. Auto-include single cards on floor that match targetValue (base cards)
      const matchingSingles = remainingTable.filter((c) => c.value === targetValue);
      if (matchingSingles.length > 0) {
        matchingSingles.forEach((s) => baseGroups.push([s]));
        remainingTable = remainingTable.filter((c) => c.value !== targetValue);
        changed = true;
      }

      // 2. Steal opponent's top captured card if it matches targetValue -> goes on top (end), NEVER base
      if (remainingOpponent.length > 0) {
        const topOpponent = remainingOpponent[remainingOpponent.length - 1];
        if (topOpponent.value === targetValue) {
          trailingStolen.push(topOpponent);
          remainingOpponent.pop();
          changed = true;
        }
      }

      // 3. Auto-include pairs on table summing to targetValue
      for (let i = 0; i < remainingTable.length; i++) {
        for (let j = i + 1; j < remainingTable.length; j++) {
          if (remainingTable[i].value + remainingTable[j].value === targetValue) {
            pairGroups.push([remainingTable[i], remainingTable[j]]);
            const id1 = remainingTable[i].id;
            const id2 = remainingTable[j].id;
            remainingTable = remainingTable.filter((c) => c.id !== id1 && c.id !== id2);
            changed = true;
            break;
          }
        }
        if (changed) break;
      }

      // 4. Auto-include Steal combinations (Table Card + Opponent Top)
      if (remainingOpponent.length > 0) {
        const topOpponent = remainingOpponent[remainingOpponent.length - 1];
        const matchingTableCard = remainingTable.find(
          (c) => c.value + topOpponent.value === targetValue
        );
        if (matchingTableCard) {
          pairGroups.push([matchingTableCard, topOpponent]);
          remainingTable = remainingTable.filter((c) => c.id !== matchingTableCard.id);
          remainingOpponent.pop();
          changed = true;
        }
      }
    }

    const packedPairs = pairGroups.flatMap((g) => [...g].sort((a, b) => b.value - a.value));
    const orderedCards: CardType[] = isNewBuild
      ? [...baseGroups.flat(), ...build.cards, ...packedPairs, ...trailingStolen]
      : [...build.cards, ...baseGroups.flat(), ...packedPairs, ...trailingStolen];

    return {
      updatedBuild: { ...build, cards: orderedCards },
      remainingTable,
      remainingOpponent,
    };
  };

  const executeBuildOption = (
    option: BuildOption,
    handCard: CardType,
    existingBuildId?: string
  ) => {
    setGameState((prev) => {
      const remainingTableInit = prev.tableCards.filter(
        (c) => !option.consumedTableIds.includes(c.id)
      );
      const currentOpponent = option.consumesOpponentTop
        ? prev.player2Captured.slice(0, -1)
        : [...prev.player2Captured];

      let baseBuild: Build;
      let isNewBuild = true;

      if (existingBuildId) {
        const found = prev.builds.find((b) => b.id === existingBuildId);
        if (found) {
          isNewBuild = false;
          const packed = packBuildCards(
            found.cards,
            [...option.baseCards.map((c) => [c]), ...option.addedGroups],
            option.targetValue,
            option.trailingCards ?? []
          );
          baseBuild = { ...found, cards: packed };
        } else {
          baseBuild = {
            id: Math.random().toString(36).slice(2, 11),
            targetValue: option.targetValue,
            cards: packBuildCards(
              [],
              [...option.baseCards.map((c) => [c]), ...option.addedGroups],
              option.targetValue,
              option.trailingCards ?? []
            ),
            owner: 'player1',
          };
        }
      } else {
        baseBuild = {
          id: Math.random().toString(36).slice(2, 11),
          targetValue: option.targetValue,
          cards: packBuildCards(
            [],
            [...option.baseCards.map((c) => [c]), ...option.addedGroups],
            option.targetValue,
            option.trailingCards ?? []
          ),
          owner: 'player1',
        };
      }

      const { updatedBuild, remainingTable, remainingOpponent } = applyAutoBuild(
        baseBuild,
        remainingTableInit,
        currentOpponent,
        isNewBuild
      );

      const knowledge = analyzeDeckState(prev);
      const stoleOpp =
        option.consumesOpponentTop || remainingOpponent.length < currentOpponent.length;
      observationsRef.current.push({
        actor: 'player1',
        signature: buildMoveSignature({
          isRound2: knowledge.isRound2,
          tableCount: prev.tableCards.length,
          buildCount: prev.builds.length,
          action: 'build',
          targetValue: option.targetValue,
        }),
        action: 'build',
        immediatePoints: cardsPointTotal(updatedBuild.cards),
        immediateCards: updatedBuild.cards.length,
        stoleFromOpponent: stoleOpp,
        wasRound2FreedomThrow: false,
        wasRareBuildHold:
          knowledge.isRound2 &&
          prev.player2Hand.every((c) => c.value !== option.targetValue),
      });

      announceBuild(option.targetValue);

      return nextTurn({
        ...prev,
        player1Hand: prev.player1Hand.filter((c) => c.id !== handCard.id),
        tableCards: remainingTable,
        player2Captured: remainingOpponent,
        builds: prev.builds.some((b) => b.id === updatedBuild.id)
          ? prev.builds.map((b) => (b.id === updatedBuild.id ? updatedBuild : b))
          : [...prev.builds, updatedBuild],
        lastMoveBanner: stoleOpp
          ? `You stole opponent's card & built ${option.targetValue}`
          : `You built ${option.targetValue}`,
      });
    });
  };

  const handleSelectBuildOption = (option: BuildOption) => {
    if (!buildChoice) return;
    const { handCard, existingBuildId } = buildChoice;
    setBuildChoice(null);
    executeBuildOption(option, handCard, existingBuildId);
  };

  const handleThrow = () => {
    if (!gameState.selectedHandCardId || dealPhase !== 'ready') return;
    const card = gameState.player1Hand.find((c) => c.id === gameState.selectedHandCardId);
    if (!card) return;

    const matchesBuild = gameState.builds.some((b) => b.targetValue === card.value);
    const matchesTable = gameState.tableCards.some((tc) => tc.value === card.value);

    if (matchesBuild || matchesTable) {
      showToast(
        `Cannot throw ${card.rank}: it matches a ${card.value} on the table. Take or build instead!`
      );
      return;
    }

    // Round 1 (stock > 0): cannot throw if player owns an active build.
    // Round 2 (stock === 0): Freedom Round — throwing is allowed even with an active build!
    const hasBuild = gameState.builds.some((b) => b.owner === 'player1');
    const isRound1 = gameState.stock.length > 0;
    if (isRound1 && hasBuild) {
      showToast(
        'Round 1 rule: You have an active build! Take or build instead of throwing.'
      );
      return;
    }

    const knowledge = analyzeDeckState(gameState);
    observationsRef.current.push({
      actor: 'player1',
      signature: buildMoveSignature({
        isRound2: knowledge.isRound2,
        tableCount: gameState.tableCards.length,
        buildCount: gameState.builds.length,
        action: 'throw',
        targetValue: card.value,
      }),
      action: 'throw',
      immediatePoints: 0,
      immediateCards: 0,
      stoleFromOpponent: false,
      wasRound2FreedomThrow: !isRound1 && hasBuild,
      wasRareBuildHold: false,
    });

    announceThrow(card.rank);

    setGameState((prev) =>
      nextTurn({
        ...prev,
        player1Hand: prev.player1Hand.filter((c) => c.id !== prev.selectedHandCardId),
        tableCards: [...prev.tableCards, card],
        lastMoveBanner: `You threw ${card.rank} down`,
      })
    );
  };

  const handleTake = () => {
    if (!gameState.selectedHandCardId || dealPhase !== 'ready') return;
    const handCard = gameState.player1Hand.find((c) => c.id === gameState.selectedHandCardId);
    if (!handCard) return;

    setGameState((prev) => {
      const newState = { ...prev };
      let takenCards: CardType[] = [];
      let currentTableCards = [...prev.tableCards];
      const opponentCaptured = [...prev.player2Captured];
      const handValue = handCard.value;
      const targetValue = handValue;

      if (prev.selectedTableCardIds.length > 0 || prev.selectedBuildId) {
        let selectedCards: CardType[] = [];

        if (prev.selectedBuildId) {
          const build = prev.builds.find((b) => b.id === prev.selectedBuildId);
          if (build && build.targetValue === targetValue) {
            selectedCards = [...build.cards];
            newState.builds = prev.builds.filter((b) => b.id !== prev.selectedBuildId);
          } else if (build) {
            showToast(`Selected build target (${build.targetValue}) does not match ${targetValue}!`);
            return prev;
          }
        }

        const tableCardsToTake = prev.tableCards.filter((c) =>
          prev.selectedTableCardIds.includes(c.id)
        );
        selectedCards = [...selectedCards, ...tableCardsToTake];

        const totalSum = selectedCards.reduce((acc, c) => acc + c.value, 0);
        if (
          selectedCards.length === 0 ||
          totalSum % targetValue !== 0 ||
          selectedCards.some((c) => c.value > targetValue)
        ) {
          showToast(`Selected cards must sum to groups of ${targetValue}!`);
          return prev;
        }

        takenCards = [...takenCards, ...selectedCards];
        currentTableCards = currentTableCards.filter(
          (c) => !prev.selectedTableCardIds.includes(c.id)
        );
      } else {
        return prev;
      }

      let stoleFromOpp = false;

      // Automated Chain Reaction Capture
      let chainContinues = true;
      while (chainContinues) {
        chainContinues = false;

        // A. Take all single cards from table matching targetValue
        const matchingSingles = currentTableCards.filter((c) => c.value === targetValue);
        if (matchingSingles.length > 0) {
          takenCards = [...takenCards, ...matchingSingles];
          currentTableCards = currentTableCards.filter((c) => c.value !== targetValue);
          chainContinues = true;
        }

        // B. Take all builds matching targetValue
        const matchingBuilds = newState.builds.filter((b) => b.targetValue === targetValue);
        if (matchingBuilds.length > 0) {
          matchingBuilds.forEach((b) => {
            takenCards = [...takenCards, ...b.cards];
          });
          newState.builds = newState.builds.filter((b) => b.targetValue !== targetValue);
          chainContinues = true;
        }

        // C. Take pairs from table summing to targetValue
        for (let i = 0; i < currentTableCards.length; i++) {
          for (let j = i + 1; j < currentTableCards.length; j++) {
            if (currentTableCards[i].value + currentTableCards[j].value === targetValue) {
              takenCards.push(currentTableCards[i], currentTableCards[j]);
              const id1 = currentTableCards[i].id;
              const id2 = currentTableCards[j].id;
              currentTableCards = currentTableCards.filter((c) => c.id !== id1 && c.id !== id2);
              chainContinues = true;
              break;
            }
          }
          if (chainContinues) break;
        }

        // D. Steal opponent's top card if it matches targetValue (only after taking from floor)
        if (opponentCaptured.length > 0) {
          const topOpponent = opponentCaptured[opponentCaptured.length - 1];
          if (topOpponent.value === targetValue) {
            takenCards.push(topOpponent);
            opponentCaptured.pop();
            stoleFromOpp = true;
            chainContinues = true;
          }
        }
      }

      const knowledge = analyzeDeckState(prev);
      const capturedBundle = [...takenCards, handCard];
      observationsRef.current.push({
        actor: 'player1',
        signature: buildMoveSignature({
          isRound2: knowledge.isRound2,
          tableCount: prev.tableCards.length,
          buildCount: prev.builds.length,
          action: 'take',
          targetValue,
        }),
        action: 'take',
        immediatePoints: cardsPointTotal(capturedBundle),
        immediateCards: capturedBundle.length,
        stoleFromOpponent: stoleFromOpp,
        wasRound2FreedomThrow: false,
        wasRareBuildHold: false,
      });

      announceTake(targetValue);

      newState.tableCards = currentTableCards;
      newState.player2Captured = opponentCaptured;
      newState.player1Hand = prev.player1Hand.filter((c) => c.id !== prev.selectedHandCardId);
      newState.player1Captured = [...prev.player1Captured, ...capturedBundle];
      newState.lastCapturePlayer = 'player1';
      newState.lastMoveBanner = stoleFromOpp
        ? `You took ${targetValue} out & stole opponent's ${targetValue}`
        : `You took ${targetValue} out`;
      return nextTurn(newState);
    });
  };

  const handleBuild = () => {
    if (!gameState.selectedHandCardId || dealPhase !== 'ready') return;

    const handCard = gameState.player1Hand.find((c) => c.id === gameState.selectedHandCardId);
    if (!handCard) return;

    const tableCardsToBuild = gameState.tableCards.filter((c) =>
      gameState.selectedTableCardIds.includes(c.id)
    );
    const sumOfTable = tableCardsToBuild.reduce((acc, c) => acc + c.value, 0);
    const opponentCaptured = [...gameState.player2Captured];
    const topOpponent =
      opponentCaptured.length > 0 ? opponentCaptured[opponentCaptured.length - 1] : null;

    const p1HasBuild = gameState.builds.some((b) => b.owner === 'player1');
    const holdsTargetInHand = (val: number, excludingId: string) =>
      gameState.player1Hand.some((c) => c.id !== excludingId && c.value === val);

    // Case 1: User selected an existing build
    if (gameState.selectedBuildId) {
      const build = gameState.builds.find((b) => b.id === gameState.selectedBuildId);
      if (build) {
        if (build.owner !== 'player1' && p1HasBuild) {
          showToast('You already have an active build! Only 1 build at a time is allowed.');
          return;
        }
        if (!holdsTargetInHand(build.targetValue, handCard.id)) {
          showToast(`You must hold a ${build.targetValue} in your hand to build ${build.targetValue}!`);
          return;
        }

        const addingValue = sumOfTable + handCard.value;

        // Adding directly to build (e.g., 7 from hand + 7 build, or 4 from hand + 3 floor -> 7 build)
        if (
          addingValue === build.targetValue ||
          (sumOfTable === 0 && handCard.value === build.targetValue)
        ) {
          const option: BuildOption = {
            type: 'addToBuild',
            label: `Add to Build ${build.targetValue}`,
            sublabel: 'Keep existing packing order',
            targetValue: build.targetValue,
            baseCards: tableCardsToBuild.filter((c) => c.value === build.targetValue),
            addedGroups:
              sumOfTable === 0
                ? [[handCard]]
                : [[handCard, ...tableCardsToBuild.filter((c) => c.value !== build.targetValue)]],
            consumedTableIds: tableCardsToBuild.map((c) => c.id),
            consumesOpponentTop: false,
          };
          executeBuildOption(option, handCard, build.id);
          return;
        }

        // Case 1B: Selected build 10 + selected 8 in hand (with NO floor cards selected),
        // check if a needed card (2) is on the floor AND/OR on opponent's top stack!
        if (tableCardsToBuild.length === 0 && handCard.value < build.targetValue) {
          const needed = build.targetValue - handCard.value;
          const floorMatch = gameState.tableCards.find((c) => c.value === needed);
          const oppMatches = topOpponent && topOpponent.value === needed;

          const opts: BuildOption[] = [];
          if (floorMatch) {
            opts.push({
              type: 'floor',
              label: `Use ${floorMatch.rank} from Floor`,
              sublabel: `${handCard.rank} + Floor ${floorMatch.rank} → Build ${build.targetValue}`,
              targetValue: build.targetValue,
              baseCards: [],
              addedGroups: [[handCard, floorMatch]],
              consumedTableIds: [floorMatch.id],
              consumesOpponentTop: false,
            });
          }
          if (oppMatches && topOpponent) {
            opts.push({
              type: 'steal',
              label: `Steal ${topOpponent.rank} from Opponent Stack`,
              sublabel: `${handCard.rank} + Opponent ${topOpponent.rank} → Build ${build.targetValue}`,
              targetValue: build.targetValue,
              baseCards: [],
              addedGroups: [[handCard, topOpponent]],
              consumedTableIds: [],
              consumesOpponentTop: true,
            });
          }

          if (opts.length > 1) {
            setBuildChoice({ handCard, existingBuildId: build.id, options: opts });
            return;
          }
          if (opts.length === 1) {
            executeBuildOption(opts[0], handCard, build.id);
            return;
          }
        }
      }
    }

    // Case 2: No table cards selected — check if handCard can pair with floor OR opponent's top card
    if (tableCardsToBuild.length === 0 && !gameState.selectedBuildId) {
      const candidateOptions: BuildOption[] = [];

      // Can only build a target number you actually hold in your hand!
      const possibleTargets = new Set<number>();
      gameState.player1Hand
        .filter((c) => c.id !== handCard.id && c.value > handCard.value)
        .forEach((c) => possibleTargets.add(c.value));

      for (const targetVal of possibleTargets) {
        const ownBuild = gameState.builds.find(
          (b) => b.owner === 'player1' && b.targetValue === targetVal
        );
        // Only 1 build at a time: cannot start a new build of another number while holding an active build
        if (!ownBuild && p1HasBuild) continue;

        const needed = targetVal - handCard.value;
        const floorMatch = gameState.tableCards.find((c) => c.value === needed);
        const oppMatches = topOpponent && topOpponent.value === needed;

        if (floorMatch) {
          candidateOptions.push({
            type: ownBuild ? 'addFloor' : 'newFloor',
            label: `Use ${floorMatch.rank} from Floor`,
            sublabel: `${handCard.rank} + Floor ${floorMatch.rank} → ${targetVal}`,
            targetValue: targetVal,
            baseCards: [],
            addedGroups: [[handCard, floorMatch]],
            consumedTableIds: [floorMatch.id],
            consumesOpponentTop: false,
          });
        }
        if (oppMatches && topOpponent) {
          candidateOptions.push({
            type: ownBuild ? 'addSteal' : 'newSteal',
            label: `Steal ${topOpponent.rank} from Opponent Stack`,
            sublabel: `${handCard.rank} + Opponent ${topOpponent.rank} → ${targetVal}`,
            targetValue: targetVal,
            baseCards: [],
            addedGroups: [[handCard, topOpponent]],
            consumedTableIds: [],
            consumesOpponentTop: true,
          });
        }
      }

      if (candidateOptions.length > 1) {
        setBuildChoice({ handCard, options: candidateOptions });
        return;
      } else if (candidateOptions.length === 1) {
        const opt = candidateOptions[0];
        const existing = gameState.builds.find(
          (b) => b.owner === 'player1' && b.targetValue === opt.targetValue
        );
        executeBuildOption(opt, handCard, existing?.id);
        return;
      }

      showToast('Select floor cards or a build matching a card in your hand.');
      return;
    }

    // Case 3: Table cards ARE selected
    const sumTarget = sumOfTable + handCard.value;
    const multipleTarget = handCard.value;
    const stealTarget = topOpponent ? sumOfTable + handCard.value + topOpponent.value : -1;
    const multipleStealTarget = topOpponent ? handCard.value + topOpponent.value : -1;

    // Check existing builds owned by player 1 first
    const existingSumBuild = gameState.builds.find(
      (b) => b.targetValue === sumTarget && b.owner === 'player1'
    );
    const existingMultipleBuild = gameState.builds.find(
      (b) => b.targetValue === multipleTarget && b.owner === 'player1'
    );
    const existingStealBuild =
      stealTarget !== -1
        ? gameState.builds.find((b) => b.targetValue === stealTarget && b.owner === 'player1')
        : null;
    const existingMultipleStealBuild =
      multipleStealTarget !== -1
        ? gameState.builds.find(
            (b) => b.targetValue === multipleStealTarget && b.owner === 'player1'
          )
        : null;

    if (existingSumBuild && holdsTargetInHand(sumTarget, handCard.id)) {
      executeBuildOption(
        {
          type: 'sumExisting',
          label: `Add to ${sumTarget}`,
          sublabel: 'Sum with selected floor cards',
          targetValue: sumTarget,
          baseCards: [],
          addedGroups: [[handCard, ...tableCardsToBuild]],
          consumedTableIds: tableCardsToBuild.map((c) => c.id),
          consumesOpponentTop: false,
        },
        handCard,
        existingSumBuild.id
      );
      return;
    }

    if (
      existingMultipleBuild &&
      holdsTargetInHand(multipleTarget, handCard.id) &&
      (sumOfTable === multipleTarget ||
        tableCardsToBuild.every((c) => c.value === multipleTarget))
    ) {
      const singles = tableCardsToBuild.filter((c) => c.value === multipleTarget);
      const rest = tableCardsToBuild.filter((c) => c.value !== multipleTarget);
      executeBuildOption(
        {
          type: 'multipleExisting',
          label: `Add to ${multipleTarget}`,
          sublabel: 'Multiple build',
          targetValue: multipleTarget,
          baseCards: [...singles, handCard],
          addedGroups: rest.length > 0 ? [rest] : [],
          consumedTableIds: tableCardsToBuild.map((c) => c.id),
          consumesOpponentTop: false,
        },
        handCard,
        existingMultipleBuild.id
      );
      return;
    }

    if (existingStealBuild && topOpponent && holdsTargetInHand(stealTarget, handCard.id)) {
      executeBuildOption(
        {
          type: 'stealExisting',
          label: `Steal Opponent ${topOpponent.rank} → ${stealTarget}`,
          sublabel: 'Add to existing build',
          targetValue: stealTarget,
          baseCards: [],
          addedGroups: [[handCard, ...tableCardsToBuild, topOpponent]],
          consumedTableIds: tableCardsToBuild.map((c) => c.id),
          consumesOpponentTop: true,
        },
        handCard,
        existingStealBuild.id
      );
      return;
    }

    if (
      existingMultipleStealBuild &&
      topOpponent &&
      holdsTargetInHand(multipleStealTarget, handCard.id) &&
      sumOfTable === multipleStealTarget
    ) {
      executeBuildOption(
        {
          type: 'multipleStealExisting',
          label: `Steal Opponent ${topOpponent.rank} → ${multipleStealTarget}`,
          sublabel: 'Multiple steal build',
          targetValue: multipleStealTarget,
          baseCards: [],
          addedGroups: [tableCardsToBuild, [handCard, topOpponent]],
          consumedTableIds: tableCardsToBuild.map((c) => c.id),
          consumesOpponentTop: true,
        },
        handCard,
        existingMultipleStealBuild.id
      );
      return;
    }

    // Only 1 build at a time allowed!
    if (p1HasBuild) {
      showToast('You already have an active build! You can only build 1 number at a time.');
      return;
    }

    // Create NEW build options
    const buildOptions: BuildOption[] = [];

    const hasSumTargetInHand = gameState.player1Hand.some(
      (c) => c.id !== handCard.id && c.value === sumTarget
    );
    if (hasSumTargetInHand) {
      buildOptions.push({
        type: 'sum',
        label: `Build ${sumTarget}`,
        sublabel: `${handCard.rank} + Selected Floor Cards`,
        targetValue: sumTarget,
        baseCards: [],
        addedGroups: [[handCard, ...tableCardsToBuild]],
        consumedTableIds: tableCardsToBuild.map((c) => c.id),
        consumesOpponentTop: false,
      });
    }

    const hasMultipleTargetInHand = gameState.player1Hand.some(
      (c) => c.id !== handCard.id && c.value === multipleTarget
    );
    if (
      hasMultipleTargetInHand &&
      (sumOfTable === multipleTarget ||
        tableCardsToBuild.every((c) => c.value === multipleTarget))
    ) {
      const singles = tableCardsToBuild.filter((c) => c.value === multipleTarget);
      const rest = tableCardsToBuild.filter((c) => c.value !== multipleTarget);
      buildOptions.push({
        type: 'multiple',
        label: `Multiple Build ${multipleTarget}`,
        sublabel: `Keep ${multipleTarget} base + pairs`,
        targetValue: multipleTarget,
        baseCards: [...singles, handCard],
        addedGroups: rest.length > 0 ? [rest] : [],
        consumedTableIds: tableCardsToBuild.map((c) => c.id),
        consumesOpponentTop: false,
      });
    }

    if (stealTarget !== -1 && topOpponent) {
      const hasStealTargetInHand = gameState.player1Hand.some(
        (c) => c.id !== handCard.id && c.value === stealTarget
      );
      if (hasStealTargetInHand) {
        buildOptions.push({
          type: 'steal',
          label: `Steal ${topOpponent.rank} from Opponent → ${stealTarget}`,
          sublabel: `${handCard.rank} + Floor + Opponent Top ${topOpponent.rank}`,
          targetValue: stealTarget,
          baseCards: [],
          addedGroups: [[handCard, ...tableCardsToBuild, topOpponent]],
          consumedTableIds: tableCardsToBuild.map((c) => c.id),
          consumesOpponentTop: true,
        });
      }
    }

    if (multipleStealTarget !== -1 && topOpponent && sumOfTable === multipleStealTarget) {
      const hasMultipleStealTargetInHand = gameState.player1Hand.some(
        (c) => c.id !== handCard.id && c.value === multipleStealTarget
      );
      if (hasMultipleStealTargetInHand) {
        buildOptions.push({
          type: 'multipleSteal',
          label: `Steal ${topOpponent.rank} from Opponent → ${multipleStealTarget}`,
          sublabel: `Floor (${sumOfTable}) + (${handCard.rank} + Opp ${topOpponent.rank})`,
          targetValue: multipleStealTarget,
          baseCards: [],
          addedGroups: [tableCardsToBuild, [handCard, topOpponent]],
          consumedTableIds: tableCardsToBuild.map((c) => c.id),
          consumesOpponentTop: true,
        });
      }
    }

    // Check if the player selected 1 table card whose value equals opponent's top card
    // and only wants to confirm Floor vs Opponent (if they selected e.g. 8 in hand + 2 on floor while opponent also has 2)
    if (
      tableCardsToBuild.length === 1 &&
      topOpponent &&
      topOpponent.value === tableCardsToBuild[0].value
    ) {
      const altTarget = handCard.value + topOpponent.value;
      const hasAltInHand = gameState.player1Hand.some(
        (c) => c.id !== handCard.id && c.value === altTarget
      );
      const altExistsOnBuild = gameState.builds.some(
        (b) => b.owner === 'player1' && b.targetValue === altTarget
      );
      if (
        (hasAltInHand || altExistsOnBuild) &&
        !buildOptions.some((o) => o.consumesOpponentTop && o.targetValue === altTarget)
      ) {
        buildOptions.push({
          type: 'stealInsteadOfFloor',
          label: `Steal ${topOpponent.rank} from Opponent Stack Instead`,
          sublabel: `${handCard.rank} + Opponent ${topOpponent.rank} → Build ${altTarget}`,
          targetValue: altTarget,
          baseCards: [],
          addedGroups: [[handCard, topOpponent]],
          consumedTableIds: [],
          consumesOpponentTop: true,
        });
      }
    }

    if (buildOptions.length > 1) {
      setBuildChoice({ handCard, options: buildOptions });
      return;
    } else if (buildOptions.length === 1) {
      executeBuildOption(buildOptions[0], handCard);
      return;
    }

    showToast('Invalid build! You must hold the target number in your hand to build it.');
  };

  const handleIncreaseBuild = () => {
    if (!gameState.selectedHandCardId || !gameState.selectedBuildId || dealPhase !== 'ready')
      return;

    const handCard = gameState.player1Hand.find((c) => c.id === gameState.selectedHandCardId);
    if (!handCard) return;

    const build = gameState.builds.find((b) => b.id === gameState.selectedBuildId);
    if (!build) return;

    if (build.owner === 'player1') {
      showToast('You cannot step up your own build — only your opponent can step it up!');
      return;
    }

    if (!canStepUpBuild(build)) {
      showToast(
        'Cannot step up! Only builds formed from combining numbers (like 6+2 or 5+3) can be stepped up.'
      );
      return;
    }

    const tableCardsToInclude = gameState.tableCards.filter((c) =>
      gameState.selectedTableCardIds.includes(c.id)
    );
    const tableSum = tableCardsToInclude.reduce((acc, c) => acc + c.value, 0);
    const newValue = build.targetValue + handCard.value + tableSum;

    const ownMatchingBuild = gameState.builds.find(
      (b) => b.id !== build.id && b.owner === 'player1' && b.targetValue === newValue
    );
    const p1HasBuild = gameState.builds.some((b) => b.owner === 'player1');
    // Allowed if it's your own build, you have no active build yet, OR stepping up opponent's build matches your existing build target (not a 2nd build)
    if (build.owner !== 'player1' && p1HasBuild && !ownMatchingBuild) {
      showToast(
        'You already have an active build! Step up must match your existing build number.'
      );
      return;
    }

    const isSteppingUpCard =
      handCard.rank === 'A' || (handCard.rank === '2' && handCard.suit === 'Spades');
    if (!isSteppingUpCard) {
      showToast('Only Aces and the 2 of Spades can step up a built number!');
      return;
    }

    const hasTargetInHand = gameState.player1Hand.some(
      (c) => c.id !== handCard.id && c.value === newValue
    );
    if (!hasTargetInHand) {
      showToast(`You must hold a ${newValue} in hand to step up this build to ${newValue}!`);
      return;
    }

    const knowledge = analyzeDeckState(gameState);
    observationsRef.current.push({
      actor: 'player1',
      signature: buildMoveSignature({
        isRound2: knowledge.isRound2,
        tableCount: gameState.tableCards.length,
        buildCount: gameState.builds.length,
        action: 'stepUp',
        targetValue: newValue,
      }),
      action: 'stepUp',
      immediatePoints: cardsPointTotal([handCard, ...tableCardsToInclude]),
      immediateCards: 1 + tableCardsToInclude.length,
      stoleFromOpponent: false,
      wasRound2FreedomThrow: false,
      wasRareBuildHold: false,
    });

    announceBuild(newValue);

    setGameState((prev) => {
      if (ownMatchingBuild) {
        const mergedBuild: Build = {
          ...ownMatchingBuild,
          cards: [...ownMatchingBuild.cards, ...build.cards, ...tableCardsToInclude, handCard],
        };
        return nextTurn({
          ...prev,
          player1Hand: prev.player1Hand.filter((c) => c.id !== prev.selectedHandCardId),
          tableCards: prev.tableCards.filter((c) => !prev.selectedTableCardIds.includes(c.id)),
          builds: prev.builds
            .filter((b) => b.id !== build.id)
            .map((b) => (b.id === ownMatchingBuild.id ? mergedBuild : b)),
          lastMoveBanner: `You stepped up ${build.targetValue} into your Build ${newValue}`,
        });
      }

      const updatedBuild: Build = {
        ...build,
        targetValue: newValue,
        cards: [...build.cards, ...tableCardsToInclude, handCard],
        owner: 'player1',
      };

      return nextTurn({
        ...prev,
        player1Hand: prev.player1Hand.filter((c) => c.id !== prev.selectedHandCardId),
        tableCards: prev.tableCards.filter((c) => !prev.selectedTableCardIds.includes(c.id)),
        builds: prev.builds.map((b) => (b.id === prev.selectedBuildId ? updatedBuild : b)),
        lastMoveBanner: `You stepped up build to ${newValue}`,
      });
    });
  };

  // Compute whether Build button should be enabled (including direct hand+floor/opponent-top pair)
  const selectedHandCard = gameState.player1Hand.find(
    (c) => c.id === gameState.selectedHandCardId
  );
  const topOpponentCard =
    gameState.player2Captured.length > 0
      ? gameState.player2Captured[gameState.player2Captured.length - 1]
      : null;

  const p1OwnsActiveBuild = gameState.builds.some((b) => b.owner === 'player1');

  const canAutoPairBuild = Boolean(
    selectedHandCard &&
      gameState.player1Hand.some((c) => {
        if (c.id === selectedHandCard.id || c.value <= selectedHandCard.value) return false;
        const ownBuildOfTarget = gameState.builds.some(
          (b) => b.owner === 'player1' && b.targetValue === c.value
        );
        if (!ownBuildOfTarget && p1OwnsActiveBuild) return false;
        const needed = c.value - selectedHandCard.value;
        return (
          gameState.tableCards.some((tc) => tc.value === needed) ||
          topOpponentCard?.value === needed
        );
      })
  );

  const visibleP1Hand =
    dealPhase === 'dealing'
      ? gameState.player1Hand.slice(0, dealtPerPlayer)
      : gameState.player1Hand;
  const visibleP2Hand =
    dealPhase === 'dealing'
      ? gameState.player2Hand.slice(0, dealtPerPlayer)
      : gameState.player2Hand;

  const topP1Card =
    gameState.player1Captured.length > 0
      ? gameState.player1Captured[gameState.player1Captured.length - 1]
      : null;

  const isRound2 = gameState.stock.length === 0;
  const cardTransitionDuration =
    appSettings.powerMode === 'battery_saver'
      ? 0.08
      : appSettings.framerate === '30'
      ? 0.24
      : 0.18;

  return (
    <MotionConfig reducedMotion={appSettings.powerMode === 'battery_saver' ? 'always' : 'user'}>
      <div
        className={`h-full w-full flex flex-col items-center font-sans selection:bg-emerald-500/30 overflow-hidden relative ${
          isLight ? 'bg-slate-100 text-slate-900' : 'bg-slate-950 text-slate-200'
        }`}
      >
        {/* Non-blocking Toast Feedback */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              className="fixed top-3 left-1/2 -translate-x-1/2 z-[250] max-w-sm w-[90%] bg-slate-900/95 border border-amber-500/50 text-amber-200 text-xs font-bold px-4 py-2.5 rounded-xl shadow-2xl text-center backdrop-blur-md"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>

        {/* First-Run & 14-Day Expiry Permissions Modal */}
        <AnimatePresence>
          {startupPhase === 'done' && !permissions.granted && (
            <PermissionsModal
              onGrant={handleGrantPermissions}
              expiredAfter14Days={permissions.lastPlayedAt !== null}
            />
          )}
        </AnimatePresence>

        {/* Startup Screen + Aurora Borealis Transition to Home Page */}
        <AnimatePresence>
          {startupPhase !== 'done' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.55, ease: 'easeOut' } }}
              className={`fixed inset-0 z-[200] flex flex-col items-center justify-center p-4 overflow-hidden ${
                startupPhase === 'aurora' ? 'bg-slate-950/60 backdrop-blur-sm' : 'bg-slate-950'
              }`}
            >
              {startupPhase === 'typing-studio' && (
                <h1 className="text-3xl sm:text-4xl font-black text-white italic tracking-tighter uppercase text-center">
                  {typedStudio.join('')}
                </h1>
              )}
              {startupPhase === 'typing-game' && (
                <div className="text-center">
                  <h1 className="text-3xl sm:text-4xl font-black text-white italic tracking-tighter uppercase">
                    Ramafalo Studios
                  </h1>
                  <h2 className="text-2xl font-bold text-slate-400 mt-4">{typedGame.join('')}</h2>
                </div>
              )}
              {startupPhase === 'show-card' && (
                <div className="text-center">
                  <h1 className="text-3xl sm:text-4xl font-black text-white italic tracking-tighter uppercase">
                    Ramafalo Studios
                  </h1>
                  <h2 className="text-2xl font-bold text-slate-400 mt-4">Top Dice</h2>
                  <div className="mt-8 flex justify-center">
                    <Card card={{ id: '10-Diamonds', suit: 'Diamonds', rank: '10', value: 10 }} />
                  </div>
                </div>
              )}
              {startupPhase === 'aurora' && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <motion.div
                    initial={{ opacity: 0, x: '-35%', y: '-15%', scale: 0.9 }}
                    animate={{
                      opacity: [0, 0.95, 0.75, 0.9, 0],
                      x: ['-35%', '5%', '25%', '-10%', '30%'],
                      y: ['-15%', '8%', '-5%', '12%', '10%'],
                      scale: [0.9, 1.15, 1.25, 1.1, 1.3],
                    }}
                    transition={{ duration: 5, ease: 'easeInOut' }}
                    className="absolute -inset-24 bg-gradient-to-tr from-emerald-500/55 via-cyan-400/50 to-violet-500/60 blur-3xl"
                  />
                  <motion.div
                    initial={{ opacity: 0, x: '35%', y: '20%', scale: 0.95 }}
                    animate={{
                      opacity: [0, 0.85, 0.95, 0.7, 0],
                      x: ['35%', '-5%', '-25%', '15%', '-30%'],
                      y: ['20%', '-8%', '10%', '-12%', '-15%'],
                      scale: [0.95, 1.2, 1.1, 1.25, 1.2],
                    }}
                    transition={{ duration: 5, ease: 'easeInOut' }}
                    className="absolute -inset-24 bg-gradient-to-bl from-teal-400/50 via-fuchsia-500/40 to-emerald-400/55 blur-3xl"
                  />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {/* START PAGE */}
          {gameState.phase === 'start_page' && (
            <motion.div
              key="start_page"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`h-full flex flex-col items-center justify-between w-full max-w-md sm:max-w-lg md:max-w-xl p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto ${
                isLight ? 'bg-slate-100 text-slate-900' : 'bg-slate-950 text-slate-100'
              }`}
            >
              <div className="text-center mt-1 shrink-0">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                  V1.0.0 Aurora
                </span>
                <h1
                  className={`text-2xl sm:text-3xl font-black italic tracking-tighter mt-0.5 ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  TOP DICE
                </h1>
              </div>

              <div className="flex-1 min-h-0 w-full flex items-center justify-center py-2">
                <div className="relative h-full max-h-[210px] sm:max-h-[260px] md:max-h-[290px] w-auto aspect-[2/3] bg-white rounded-2xl shadow-2xl flex flex-col items-center justify-between p-3 sm:p-4 border-2 border-gray-200 select-none">
                  <div className="self-start text-red-600 font-black text-xl sm:text-2xl leading-none">
                    10
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-slate-900">
                      Top Dice
                    </span>
                    <div className="text-5xl sm:text-6xl text-red-600 leading-none my-1">♦</div>
                    <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-slate-900">
                      Top Dice
                    </span>
                  </div>
                  <div className="self-end text-red-600 font-black text-xl sm:text-2xl leading-none rotate-180">
                    10
                  </div>
                </div>
              </div>

              <div className="w-full space-y-2 shrink-0">
                {savedMidGame && (
                  <button
                    onClick={resumeSavedGame}
                    className={`w-full py-3 rounded-2xl font-black uppercase tracking-widest text-xs border flex items-center justify-center gap-2 transition-all ${
                      isLight
                        ? 'bg-amber-500/15 border-amber-500 text-amber-800 hover:bg-amber-500/25'
                        : 'bg-amber-500/15 border-amber-400/60 text-amber-300 hover:bg-amber-500/25'
                    }`}
                  >
                    <Play size={15} />
                    Resume Match ({DIFFICULTY_INFO[savedMidGame.gameState.difficulty].label})
                  </button>
                )}

                <button
                  onClick={() => setGameState((prev) => ({ ...prev, phase: 'mode_selection' }))}
                  className="w-full py-3.5 bg-emerald-500 text-slate-950 font-black rounded-2xl uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20"
                >
                  Start Game
                </button>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setGameState((prev) => ({ ...prev, phase: 'how_to_play' }))}
                    className={`py-2.5 font-bold rounded-2xl uppercase tracking-wider text-[10px] transition-all flex items-center justify-center gap-1 border ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                        : 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
                    }`}
                  >
                    <BookOpen size={13} />
                    Rules
                  </button>
                  <button
                    onClick={() => setGameState((prev) => ({ ...prev, phase: 'scoreboard' }))}
                    className={`py-2.5 border font-bold rounded-2xl uppercase tracking-wider text-[10px] transition-all flex items-center justify-center gap-1 ${
                      isLight
                        ? 'bg-white border-slate-300 text-emerald-700 hover:bg-slate-50'
                        : 'bg-slate-900 border-slate-800 text-emerald-400 hover:bg-slate-800'
                    }`}
                  >
                    <BarChart3 size={13} />
                    Scores
                  </button>
                  <button
                    onClick={() => setGameState((prev) => ({ ...prev, phase: 'settings' }))}
                    className={`py-2.5 border font-bold rounded-2xl uppercase tracking-wider text-[10px] transition-all flex items-center justify-center gap-1 ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        : 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Settings size={13} />
                    Settings
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* HOW TO PLAY */}
          {gameState.phase === 'how_to_play' && (
            <HowToPlay
              key="how_to_play"
              isLight={isLight}
              onBack={() => setGameState((prev) => ({ ...prev, phase: 'start_page' }))}
            />
          )}

          {/* SCOREBOARD */}
          {gameState.phase === 'scoreboard' && (
            <ScoreboardView
              key="scoreboard"
              db={scoreboardDB}
              isLight={isLight}
              onBack={() => setGameState((prev) => ({ ...prev, phase: 'start_page' }))}
              onClearStats={async () => {
                const cleared = await clearScoreboardStatsOnly(scoreboardDB);
                setScoreboardDB(cleared);
                showToast('Device scoreboard cleared.');
              }}
            />
          )}

          {/* SETTINGS */}
          {gameState.phase === 'settings' && (
            <SettingsView
              key="settings"
              settings={appSettings}
              permissions={permissions}
              isLight={isLight}
              onUpdate={(next) => setAppSettings(next)}
              onResetPermissions={handleResetPermissions}
              onBack={() => setGameState((prev) => ({ ...prev, phase: 'start_page' }))}
            />
          )}

          {/* MODE & DIFFICULTY SELECTION */}
          {gameState.phase === 'mode_selection' && (
            <motion.div
              key="modes"
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              className="h-full flex flex-col justify-between w-full max-w-md sm:max-w-lg md:max-w-xl p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto"
            >
              {/* Header with Back */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <button
                    onClick={() => setGameState((prev) => ({ ...prev, phase: 'start_page' }))}
                    className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest py-1.5 px-2.5 rounded-lg border ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <ArrowLeft size={14} />
                    Back
                  </button>
                  <span className="text-[10px] font-mono text-slate-500 uppercase">
                    V1.0.0 Aurora
                  </span>
                </div>
                <h2
                  className={`text-3xl font-black italic tracking-tighter ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  CHOOSE MODE
                </h2>
                <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">
                  Select difficulty & start match
                </p>
              </div>

              {/* Difficulty Picker */}
              <div className="my-2">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    AI Difficulty
                  </span>
                  {selectedDifficulty === 'legendary' && (
                    <span className="text-[10px] font-bold text-rose-500 flex items-center gap-1">
                      <Brain size={12} /> {scoreboardDB.legendaryCache.patternsLearned} patterns learned
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {DIFFICULTIES.map((diff) => {
                    const info = DIFFICULTY_INFO[diff];
                    const active = selectedDifficulty === diff;
                    return (
                      <button
                        key={diff}
                        onClick={() => {
                          playCardTap();
                          setSelectedDifficulty(diff);
                        }}
                        className={`py-2 px-1 rounded-xl border text-center transition-all ${
                          active
                            ? `${info.colorClass} font-black scale-[1.03] shadow-lg`
                            : isLight
                            ? 'bg-white border-slate-300 text-slate-600'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-[10px] font-black uppercase tracking-tight leading-tight">
                          {info.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div
                  className={`mt-1.5 border rounded-xl px-3 py-2 flex items-center justify-between ${
                    isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800'
                  }`}
                >
                  <span
                    className={`text-[11px] font-medium ${
                      isLight ? 'text-slate-700' : 'text-slate-300'
                    }`}
                  >
                    {DIFFICULTY_INFO[selectedDifficulty].desc}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    W:{scoreboardDB.byDifficulty[selectedDifficulty].wins} L:
                    {scoreboardDB.byDifficulty[selectedDifficulty].losses}
                  </span>
                </div>
              </div>

              {/* Mode Cards */}
              <div className="space-y-2.5 my-auto">
                <button
                  onClick={() => initGame('player1', selectedDifficulty, false)}
                  className={`group w-full p-4 sm:p-5 border rounded-3xl flex items-center justify-between hover:border-emerald-500/50 transition-all text-left ${
                    isLight
                      ? 'bg-white border-slate-200 hover:bg-emerald-50/40'
                      : 'bg-slate-900 border-slate-800 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-500 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-all">
                      <Gamepad2 size={24} />
                    </div>
                    <div>
                      <h3
                        className={`text-lg font-black italic tracking-tight ${
                          isLight ? 'text-slate-900' : 'text-white'
                        }`}
                      >
                        2 PLAYER
                      </h3>
                      <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">
                        {DIFFICULTY_INFO[selectedDifficulty].label} • 10 Card Classic
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="text-slate-500 group-hover:text-emerald-500 transition-colors" />
                </button>

                <div
                  className={`w-full p-4 border rounded-3xl flex items-center justify-between opacity-40 grayscale cursor-not-allowed ${
                    isLight ? 'bg-slate-200 border-slate-300' : 'bg-slate-900/30 border-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-slate-800 rounded-2xl flex items-center justify-center text-slate-600">
                      <Users size={24} />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-slate-500 italic tracking-tight">
                        MULTIPLAYER
                      </h3>
                      <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">
                        Coming Soon
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Home Button */}
              <button
                onClick={goToHome}
                className={`w-full py-3 border rounded-2xl font-bold uppercase tracking-widest text-xs transition-colors flex items-center justify-center gap-2 ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                }`}
              >
                <Home size={14} />
                Home
              </button>
            </motion.div>
          )}

          {/* PLAYING SCREEN */}
          {gameState.phase === 'playing' && (
            <motion.div
              key="game"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="h-full w-full max-w-md sm:max-w-lg md:max-w-2xl flex flex-col justify-between px-2.5 py-1.5 sm:p-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] overflow-hidden"
            >
              {/* Header */}
              <header className="w-full flex justify-between items-center py-1 shrink-0">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => requestLeaveMatch('back')}
                    className={`p-2 rounded-xl border ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                    title="Quit to Mode Selection"
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-1.5">
                      <h1
                        className={`text-lg sm:text-xl font-black italic tracking-tighter leading-none ${
                          isLight ? 'text-slate-900' : 'text-white'
                        }`}
                      >
                        TOP DICE
                      </h1>
                      <span
                        className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                          isLight
                            ? 'bg-emerald-500/15 text-emerald-700'
                            : 'bg-slate-800 text-emerald-400'
                        }`}
                      >
                        {DIFFICULTY_INFO[gameState.difficulty].label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[9px] text-slate-500 font-mono">V1.0.0 Aurora</span>
                      <button
                        onClick={() => requestLeaveMatch('home')}
                        className="text-[9px] font-bold text-emerald-500 uppercase tracking-widest hover:text-emerald-400 flex items-center gap-0.5"
                      >
                        <Home size={10} />
                        Home
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={toggleAudio}
                    className={`p-2 rounded-full border transition-colors ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                    title={audioOn ? 'Mute sound & voice' : 'Unmute sound & voice'}
                  >
                    {audioOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
                  </button>
                  <button
                    onClick={() => requestLeaveMatch('restart')}
                    className={`p-2 rounded-full border transition-colors ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                    title="Restart Match"
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
              </header>

              {/* Opponent (Player 2) */}
              <section className="flex flex-col items-center shrink-0">
                <div className="flex items-center gap-2.5 text-slate-500 mb-1">
                  <div className="flex items-center gap-1.5">
                    <Cpu size={13} />
                    <span className="text-[10px] font-bold uppercase tracking-widest">
                      Opponent ({DIFFICULTY_INFO[gameState.difficulty].label})
                    </span>
                  </div>
                  {topOpponentCard && (
                    <div
                      className={`flex items-center gap-1.5 px-2 py-0.5 rounded-xl border ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-800'
                          : 'bg-slate-800/80 border-slate-700 text-slate-200'
                      }`}
                    >
                      <span className="text-[9px] font-bold uppercase text-slate-400">Stack:</span>
                      <div className="scale-75 -my-2 -mx-1">
                        <Card card={topOpponentCard} size="xs" />
                      </div>
                      <span className="text-[9px] font-mono text-slate-400">
                        {gameState.player2Captured.length} •{' '}
                        {calculateScore(gameState.player2Captured)}p
                      </span>
                    </div>
                  )}
                </div>
                <div
                  className={`flex ${
                    isNarrowWidth ? '-space-x-6' : '-space-x-9 sm:-space-x-8'
                  } overflow-visible ${isCompactHeight ? 'h-16' : 'h-20 sm:h-24'} items-center`}
                >
                  {visibleP2Hand.map((card, idx) => (
                    <motion.div
                      key={card.id}
                      initial={{ y: -24, opacity: 0, scale: 0.7 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      transition={{
                        duration: cardTransitionDuration,
                        delay:
                          dealPhase === 'dealing' || appSettings.powerMode === 'battery_saver'
                            ? 0
                            : idx * 0.02,
                      }}
                    >
                      <Card card={card} hidden size={oppCardSize} />
                    </motion.div>
                  ))}
                </div>
              </section>

              {/* Center Area (Last Move Banner, Table, Builds, & Shuffle/Deal Overlay) */}
              <section
                className={`flex-1 min-h-0 rounded-3xl border p-2.5 sm:p-3.5 flex flex-col justify-between gap-1.5 relative overflow-hidden my-1 ${
                  isLight
                    ? 'bg-white/90 border-slate-300 shadow-inner'
                    : 'bg-slate-900/35 border-slate-800/60'
                }`}
              >
                {/* Last Move Action Banner */}
                {dealPhase === 'ready' && gameState.lastMoveBanner && (
                  <div className="w-full flex justify-center shrink-0">
                    <div
                      className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-wide truncate max-w-full border ${
                        isLight
                          ? 'bg-slate-100 border-slate-300 text-slate-700'
                          : 'bg-slate-950/75 border-slate-800 text-emerald-300'
                      }`}
                    >
                      {gameState.lastMoveBanner}
                    </div>
                  </div>
                )}

                {/* Shuffle & Deal Overlay */}
                <AnimatePresence>
                  {(dealPhase === 'shuffling' || dealPhase === 'dealing') && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 z-30 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center gap-3"
                    >
                      <div className="relative h-24 w-24 flex items-center justify-center">
                        {[0, 1, 2].map((layer) => (
                          <motion.div
                            key={layer}
                            animate={
                              dealPhase === 'shuffling'
                                ? {
                                    x: layer % 2 === 0 ? [-18, 18, -18] : [18, -18, 18],
                                    rotate: layer % 2 === 0 ? [-8, 8, -8] : [8, -8, 8],
                                  }
                                : { x: 0, rotate: layer * 2 - 2 }
                            }
                            transition={{
                              repeat: dealPhase === 'shuffling' ? Infinity : 0,
                              duration: 0.35,
                            }}
                            className="absolute"
                          >
                            <Card
                              card={{ id: `deck-${layer}`, suit: 'Spades', rank: 'A', value: 1 }}
                              hidden
                              size="sm"
                            />
                          </motion.div>
                        ))}
                      </div>
                      <span className="text-xs font-black uppercase tracking-widest text-emerald-400">
                        {dealPhase === 'shuffling'
                          ? 'Shuffling Deck...'
                          : `Dealing Cards (${dealtPerPlayer}/10)...`}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Builds Area (Preserves exact packed order: e.g. 7, 4, 3, 5, 2, 4, 3, stolen on top) */}
                {gameState.builds.length > 0 && (
                  <div className="flex flex-wrap gap-2 justify-center max-h-24 overflow-y-auto py-1">
                    {gameState.builds.map((build) => (
                      <motion.div
                        key={build.id}
                        layout={appSettings.powerMode !== 'battery_saver'}
                        onClick={() => toggleBuild(build.id)}
                        className={`relative px-2 py-1.5 rounded-xl border-2 cursor-pointer transition-all ${
                          gameState.selectedBuildId === build.id
                            ? 'border-yellow-400 bg-yellow-400/10'
                            : isLight
                            ? 'border-slate-300 bg-slate-100'
                            : 'border-slate-700 bg-slate-800/60'
                        }`}
                      >
                        <div className="absolute -top-2 -right-2 bg-emerald-500 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded-full z-20 shadow-lg">
                          {build.targetValue}
                        </div>
                        <div className="flex -space-x-6 sm:-space-x-7">
                          {build.cards.map((card, i) => (
                            <Card key={`${card.id}-${i}`} card={card} size="xs" />
                          ))}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}

                {/* Table Cards Area */}
                <div className="flex-1 flex flex-wrap content-center justify-center gap-1.5 sm:gap-2 overflow-y-auto">
                  {gameState.tableCards.length === 0 && gameState.builds.length === 0 && (
                    <div className="flex flex-col items-center text-slate-500 opacity-50">
                      <Layers size={36} strokeWidth={1} />
                      <span className="text-[10px] uppercase tracking-widest mt-1">
                        Table Empty
                      </span>
                    </div>
                  )}
                  <AnimatePresence>
                    {gameState.tableCards.map((card) => (
                      <motion.div
                        key={card.id}
                        layout={appSettings.powerMode !== 'battery_saver'}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        transition={{ duration: cardTransitionDuration }}
                      >
                        <Card
                          card={card}
                          selected={gameState.selectedTableCardIds.includes(card.id)}
                          onClick={() => toggleTableCard(card.id)}
                          size={adaptiveCardSize}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>

                {/* Action Controls */}
                {gameState.turn === 'player1' && dealPhase === 'ready' && (
                  <div
                    className={`grid grid-cols-4 gap-1.5 pt-2 border-t shrink-0 ${
                      isLight ? 'border-slate-200' : 'border-slate-800/60'
                    }`}
                  >
                    <button
                      onClick={handleBuild}
                      disabled={
                        !gameState.selectedHandCardId ||
                        (gameState.selectedTableCardIds.length === 0 &&
                          !gameState.selectedBuildId &&
                          !canAutoPairBuild)
                      }
                      className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl disabled:opacity-30 transition-all border ${
                        isLight
                          ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-900'
                          : 'bg-slate-800 hover:bg-slate-700 disabled:hover:bg-slate-800 border-slate-700'
                      }`}
                    >
                      <Plus size={16} className="text-emerald-500" />
                      <span className="text-[9px] font-bold uppercase tracking-tighter">
                        Build / Top
                      </span>
                    </button>

                    <button
                      onClick={handleTake}
                      disabled={
                        !gameState.selectedHandCardId ||
                        (gameState.selectedTableCardIds.length === 0 && !gameState.selectedBuildId)
                      }
                      className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl disabled:opacity-30 transition-all border ${
                        isLight
                          ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-900'
                          : 'bg-slate-800 hover:bg-slate-700 disabled:hover:bg-slate-800 border-slate-700'
                      }`}
                    >
                      <Grab size={16} className="text-blue-500" />
                      <span className="text-[9px] font-bold uppercase tracking-tighter">Take</span>
                    </button>

                    <button
                      onClick={handleIncreaseBuild}
                      disabled={!gameState.selectedHandCardId || !gameState.selectedBuildId}
                      className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl disabled:opacity-30 transition-all border ${
                        isLight
                          ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-900'
                          : 'bg-slate-800 hover:bg-slate-700 disabled:hover:bg-slate-800 border-slate-700'
                      }`}
                    >
                      <Plus size={16} className="text-yellow-500" />
                      <span className="text-[9px] font-bold uppercase tracking-tighter">
                        Step Up
                      </span>
                    </button>

                    <button
                      onClick={handleThrow}
                      disabled={
                        !gameState.selectedHandCardId ||
                        gameState.builds.some(
                          (b) => b.targetValue === selectedHandCard?.value
                        )
                      }
                      className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl disabled:opacity-30 transition-all border ${
                        isLight
                          ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-900'
                          : 'bg-slate-800 hover:bg-slate-700 disabled:hover:bg-slate-800 border-slate-700'
                      }`}
                    >
                      <ArrowDown size={16} className="text-slate-400" />
                      <span className="text-[9px] font-bold uppercase tracking-tighter">
                        Throw
                      </span>
                    </button>
                  </div>
                )}
              </section>

              {/* Player (Player 1) */}
              <section className="flex flex-col items-center shrink-0">
                <div className="flex items-center gap-2.5 text-emerald-500 mb-0.5">
                  <div className="flex items-center gap-1.5">
                    <User size={13} />
                    <span className="text-[10px] font-bold uppercase tracking-widest">
                      Your Hand
                    </span>
                    {isRound2 && (
                      <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 flex items-center gap-0.5">
                        <Sparkles size={9} /> Freedom Rd
                      </span>
                    )}
                  </div>
                  {topP1Card && (
                    <div
                      className={`flex items-center gap-1.5 px-2 py-0.5 rounded-xl border ${
                        isLight
                          ? 'bg-white border-slate-300 text-slate-800'
                          : 'bg-slate-800/80 border-slate-700 text-slate-200'
                      }`}
                    >
                      <span className="text-[9px] font-bold uppercase text-slate-400">Stack:</span>
                      <div className="scale-75 -my-2 -mx-1">
                        <Card card={topP1Card} size="xs" />
                      </div>
                      <span className="text-[9px] font-mono text-emerald-500">
                        {gameState.player1Captured.length} •{' '}
                        {calculateScore(gameState.player1Captured)}p
                      </span>
                    </div>
                  )}
                </div>

                <div
                  className={`flex justify-center items-end ${
                    isCompactHeight ? 'h-20' : 'h-24 sm:h-28 md:h-32'
                  } w-full px-2 relative`}
                >
                  <AnimatePresence>
                    {visibleP1Hand.map((card, idx) => {
                      const total = visibleP1Hand.length;
                      const mid = (total - 1) / 2;
                      const offset = idx - mid;
                      const usableWidth =
                        Math.min(viewport.width, 620) - (isNarrowWidth ? 76 : 104);
                      const dynamicStep =
                        total > 1
                          ? Math.min(34, Math.max(15, Math.floor(usableWidth / (total - 1))))
                          : 0;
                      const rotation = offset * (isNarrowWidth ? 3.2 : 4.2);
                      const xTranslate = offset * dynamicStep;
                      const yTranslate = Math.abs(offset) * (isCompactHeight ? 2 : 3);
                      const isHidden = dealPhase === 'shuffling' || dealPhase === 'dealing';

                      return (
                        <motion.div
                          key={card.id}
                          layout={appSettings.powerMode !== 'battery_saver'}
                          initial={{ y: -90, opacity: 0, scale: 0.6 }}
                          animate={{
                            y: yTranslate,
                            x: xTranslate,
                            rotate: rotation,
                            opacity: 1,
                            scale: 1,
                            zIndex: idx,
                          }}
                          whileHover={
                            dealPhase === 'ready' && appSettings.powerMode !== 'battery_saver'
                              ? { y: -14, scale: 1.08, zIndex: 100 }
                              : undefined
                          }
                          transition={{ duration: cardTransitionDuration }}
                          className="absolute cursor-pointer"
                          style={{ transformOrigin: 'bottom center' }}
                        >
                          <Card
                            card={card}
                            hidden={isHidden}
                            selected={gameState.selectedHandCardId === card.id}
                            onClick={() => toggleHandCard(card.id)}
                            size={adaptiveCardSize}
                          />
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </section>

              {/* Footer */}
              <footer
                className={`w-full mt-1 px-3 py-2 rounded-2xl border backdrop-blur-md shrink-0 ${
                  isLight
                    ? 'bg-white/95 border-slate-300 text-slate-900'
                    : 'bg-slate-900/80 border-slate-800 text-slate-100'
                }`}
              >
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-2 h-2 rounded-full ${
                        gameState.turn === 'player1'
                          ? `bg-emerald-500 ${
                              appSettings.powerMode !== 'battery_saver' ? 'animate-pulse' : ''
                            }`
                          : 'bg-slate-500'
                      }`}
                    />
                    <div>
                      <div className="text-[8px] uppercase tracking-widest text-slate-500 font-bold">
                        Turn
                      </div>
                      <div
                        className={`text-[11px] font-black ${
                          gameState.turn === 'player1' ? 'text-emerald-500' : 'text-slate-400'
                        }`}
                      >
                        {dealPhase !== 'ready'
                          ? 'DEALING'
                          : gameState.turn === 'player1'
                          ? 'YOU'
                          : 'OPPONENT'}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3 sm:gap-4">
                    <div className="text-center">
                      <div className="text-[8px] uppercase tracking-widest text-slate-500 font-bold">
                        Standings
                      </div>
                      <div className="text-[11px] font-black text-emerald-500">
                        P1: {gameState.p1GamesWon} <span className="text-slate-500">|</span> P2:{' '}
                        {gameState.p2GamesWon}
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-[8px] uppercase tracking-widest text-slate-500 font-bold">
                        Total Pts
                      </div>
                      <div className="text-[11px] font-black text-emerald-500">
                        {gameState.p1TotalScore} <span className="text-slate-500">-</span>{' '}
                        {gameState.p2TotalScore}
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-[8px] uppercase tracking-widest text-slate-500 font-bold">
                        Stock
                      </div>
                      <div
                        className={`text-[11px] font-black ${
                          isLight ? 'text-slate-700' : 'text-slate-300'
                        }`}
                      >
                        {gameState.stock.length}
                      </div>
                    </div>
                  </div>
                </div>
              </footer>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quit / Restart Forfeit Confirmation Modal */}
        <AnimatePresence>
          {pendingLeaveAction && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[220] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.92, y: 16 }}
                animate={{ scale: 1, y: 0 }}
                className="w-full max-w-sm bg-slate-900 border border-rose-500/40 rounded-3xl p-5 shadow-2xl text-slate-100"
              >
                <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto mb-3">
                  <AlertTriangle size={22} />
                </div>
                <h3 className="text-lg font-black text-center uppercase italic tracking-tight">
                  {pendingLeaveAction.type === 'restart' ? 'Restart Match?' : 'Quit Active Match?'}
                </h3>
                <p className="text-xs text-slate-300 text-center mt-1.5 mb-5">
                  Quitting or restarting a match while playing counts as a{' '}
                  <span className="text-rose-400 font-bold">loss</span> on your device scoreboard.
                </p>

                <div className="space-y-2">
                  <button
                    onClick={confirmLeaveMatch}
                    className="w-full py-3 bg-rose-500 hover:bg-rose-400 text-white font-black rounded-2xl uppercase tracking-widest text-xs transition-colors"
                  >
                    {pendingLeaveAction.type === 'restart'
                      ? 'Restart (Count as Loss)'
                      : 'Quit Match (Count as Loss)'}
                  </button>
                  <button
                    onClick={() => setPendingLeaveAction(null)}
                    className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-2xl uppercase tracking-widest text-xs transition-colors"
                  >
                    Keep Playing
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Build Choice Modal (including Floor vs Opponent Stack choice) */}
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
                className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-2xl"
              >
                <h3 className="text-xl font-black text-white italic tracking-tighter mb-1">
                  CHOOSE BUILD OPTION
                </h3>
                <p className="text-slate-400 text-xs mb-4">
                  Multiple build sources or targets are available. Choose which move to play:
                </p>

                <div className="space-y-2.5 max-h-[55vh] overflow-y-auto">
                  {buildChoice.options.map((option, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSelectBuildOption(option)}
                      className="w-full p-3.5 bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 rounded-2xl flex items-center justify-between transition-all group text-left"
                    >
                      <div className="flex flex-col items-start pr-2">
                        <span className="text-xs font-black">{option.label}</span>
                        <span className="text-[10px] opacity-70 group-hover:opacity-100">
                          {option.sublabel}
                        </span>
                      </div>
                      <div className="flex flex-col items-end shrink-0">
                        <span className="text-[9px] font-bold uppercase opacity-60 group-hover:opacity-100">
                          Build
                        </span>
                        <span className="text-xl font-black italic">{option.targetValue}</span>
                      </div>
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setBuildChoice(null)}
                  className="w-full mt-4 py-2.5 text-slate-500 font-bold uppercase tracking-widest text-[10px] hover:text-white transition-colors"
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
              className="fixed inset-0 z-[200] bg-slate-950/95 backdrop-blur-xl flex flex-col items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl"
              >
                <Trophy size={40} className="mx-auto text-yellow-500 mb-3" />
                <h2 className="text-3xl font-black text-center mb-1 text-emerald-400 italic tracking-tighter uppercase">
                  {calculateScore(gameState.player1Captured) >
                  calculateScore(gameState.player2Captured)
                    ? 'YOU WON!'
                    : calculateScore(gameState.player2Captured) >
                      calculateScore(gameState.player1Captured)
                    ? 'OPPONENT WON!'
                    : 'DRAW GAME!'}
                </h2>
                <p className="text-slate-500 text-center mb-5 uppercase tracking-widest text-[10px] font-bold">
                  {DIFFICULTY_INFO[gameState.difficulty].label} • Game Results (11 Points Total)
                </p>

                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-800 text-center">
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">
                      Your Score
                    </div>
                    <div className="text-3xl font-black text-emerald-400">
                      {calculateScore(gameState.player1Captured)}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1 uppercase font-bold">
                      {gameState.player1Captured.length} Cards
                    </div>
                  </div>
                  <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-800 text-center">
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">
                      Opponent
                    </div>
                    <div className="text-3xl font-black text-slate-300">
                      {calculateScore(gameState.player2Captured)}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1 uppercase font-bold">
                      {gameState.player2Captured.length} Cards
                    </div>
                  </div>
                </div>

                <div className="bg-slate-950/50 p-4 rounded-2xl border border-slate-800 mb-5">
                  <div className="flex justify-between items-center text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 border-b border-slate-800 pb-1.5">
                    <span>Overall Match Leader</span>
                    <span className="text-amber-400">
                      {gameState.p1TotalScore > gameState.p2TotalScore
                        ? 'YOU LEAD'
                        : gameState.p2TotalScore > gameState.p1TotalScore
                        ? 'OPPONENT LEADS'
                        : 'TIED'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs font-bold text-slate-400 uppercase">
                      Player 1 (You)
                    </span>
                    <span className="text-xl font-black text-emerald-400">
                      {gameState.p1TotalScore}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-400 uppercase">
                      Player 2 (Opponent)
                    </span>
                    <span className="text-xl font-black text-slate-300">
                      {gameState.p2TotalScore}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <button
                    onClick={() => {
                      const starter = gameState.lastWinner === 'player1' ? 'player2' : 'player1';
                      initGame(starter, gameState.difficulty, true);
                    }}
                    className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-2xl transition-all shadow-lg shadow-emerald-500/20 uppercase tracking-widest text-sm"
                  >
                    NEXT GAME
                  </button>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => setGameState((prev) => ({ ...prev, phase: 'scoreboard' }))}
                      className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl uppercase tracking-wider text-xs"
                    >
                      Scoreboard
                    </button>
                    <button
                      onClick={performGoToHome}
                      className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl uppercase tracking-wider text-xs"
                    >
                      Home
                    </button>
                  </div>
                  <div className="text-center text-[10px] text-slate-500 uppercase tracking-widest font-bold">
                    {gameState.lastWinner === 'player1' ? 'Opponent' : 'You'} will start the next
                    game
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
