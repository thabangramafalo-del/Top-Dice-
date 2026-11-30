import {
  AppSettings,
  Difficulty,
  DifficultyStats,
  GameRecord,
  GameState,
  LegendaryCache,
  LegendaryWeights,
  PermissionRecord,
  ScoreboardDB,
} from '../types';

const DB_NAME = 'top_dice_device_db';
const DB_VERSION = 1;
const STORE_NAME = 'state';
const RECORD_KEY = 'scoreboard_v1';
const LS_FALLBACK_KEY = 'top_dice_scoreboard_v1';
const SETTINGS_KEY = 'top_dice_settings_v1';
const PERMISSIONS_KEY = 'top_dice_permissions_v1';
const MIDGAME_SAVE_KEY = 'top_dice_midgame_v1';

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export const DIFFICULTIES: Difficulty[] = [
  'beginner',
  'easy',
  'normal',
  'hard',
  'legendary',
];

export const defaultSettings = (): AppSettings => ({
  vibrate: true,
  sound: true,
  music: false,
  framerate: '60',
  powerMode: 'normal',
  keepScreenOn: true,
  appearance: 'dark',
});

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      return { ...defaultSettings(), ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return defaultSettings();
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadPermissions(): PermissionRecord {
  try {
    const raw = localStorage.getItem(PERMISSIONS_KEY);
    if (raw) {
      const parsed: PermissionRecord = JSON.parse(raw);
      // If game has not been played for 14+ days, expire & revoke permissions so it asks again
      if (
        parsed.granted &&
        parsed.lastPlayedAt &&
        Date.now() - parsed.lastPlayedAt >= FOURTEEN_DAYS_MS
      ) {
        const revoked: PermissionRecord = {
          granted: false,
          grantedAt: null,
          lastPlayedAt: parsed.lastPlayedAt,
        };
        savePermissions(revoked);
        return revoked;
      }
      return parsed;
    }
  } catch {
    // ignore
  }
  return { granted: false, grantedAt: null, lastPlayedAt: null };
}

export function savePermissions(record: PermissionRecord): void {
  try {
    localStorage.setItem(PERMISSIONS_KEY, JSON.stringify(record));
  } catch {
    // ignore
  }
}

export function touchLastPlayed(): void {
  const current = loadPermissions();
  if (current.granted) {
    savePermissions({ ...current, lastPlayedAt: Date.now() });
  }
}

export interface SavedMidGame {
  gameState: GameState;
  observations: MoveObservation[];
  savedAt: number;
}

export function loadSavedMidGame(): SavedMidGame | null {
  try {
    const raw = localStorage.getItem(MIDGAME_SAVE_KEY);
    if (!raw) return null;
    const parsed: SavedMidGame = JSON.parse(raw);
    if (
      parsed &&
      parsed.gameState &&
      parsed.gameState.phase === 'playing' &&
      (parsed.gameState.player1Hand.length > 0 ||
        parsed.gameState.player2Hand.length > 0 ||
        parsed.gameState.stock.length > 0)
    ) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveMidGame(gameState: GameState, observations: MoveObservation[]): void {
  if (gameState.phase !== 'playing') return;
  try {
    const payload: SavedMidGame = {
      gameState,
      observations,
      savedAt: Date.now(),
    };
    localStorage.setItem(MIDGAME_SAVE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

export function clearSavedMidGame(): void {
  try {
    localStorage.removeItem(MIDGAME_SAVE_KEY);
  } catch {
    // ignore
  }
}

const emptyStats = (): DifficultyStats => ({
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  ties: 0,
  totalP1Score: 0,
  totalP2Score: 0,
  avgP1Score: 0,
  avgP2Score: 0,
  winRate: 0,
});

export const defaultLegendaryWeights = (): LegendaryWeights => ({
  pointCardWeight: 1.35,
  cardCountWeight: 0.45,
  stealAggression: 1.25,
  buildRetention: 1.4,
  freedomThrowBonus: 1.15,
  stepUpPriority: 1.2,
  trapAvoidance: 1.3,
});

export const createInitialDB = (): ScoreboardDB => ({
  version: 1,
  records: [],
  byDifficulty: {
    beginner: emptyStats(),
    easy: emptyStats(),
    normal: emptyStats(),
    hard: emptyStats(),
    legendary: emptyStats(),
  },
  overall: emptyStats(),
  legendaryCache: {
    gamesAnalyzed: 0,
    patternsLearned: 0,
    weights: defaultLegendaryWeights(),
    moveCache: {},
  },
});

const recomputeStats = (records: GameRecord[]): DifficultyStats => {
  if (records.length === 0) return emptyStats();
  let wins = 0;
  let losses = 0;
  let ties = 0;
  let totalP1 = 0;
  let totalP2 = 0;

  for (const r of records) {
    if (r.winner === 'player1') wins++;
    else if (r.winner === 'player2') losses++;
    else ties++;
    totalP1 += r.p1Score;
    totalP2 += r.p2Score;
  }

  const gamesPlayed = records.length;
  return {
    gamesPlayed,
    wins,
    losses,
    ties,
    totalP1Score: Math.round(totalP1 * 10) / 10,
    totalP2Score: Math.round(totalP2 * 10) / 10,
    avgP1Score: Math.round((totalP1 / gamesPlayed) * 10) / 10,
    avgP2Score: Math.round((totalP2 / gamesPlayed) * 10) / 10,
    winRate: Math.round((wins / gamesPlayed) * 100),
  };
};

const normalizeDB = (raw: Partial<ScoreboardDB> | null | undefined): ScoreboardDB => {
  const base = createInitialDB();
  if (!raw) return base;
  const records = Array.isArray(raw.records) ? raw.records : [];
  const byDifficulty: Record<Difficulty, DifficultyStats> = {
    beginner: recomputeStats(records.filter((r) => r.difficulty === 'beginner')),
    easy: recomputeStats(records.filter((r) => r.difficulty === 'easy')),
    normal: recomputeStats(records.filter((r) => r.difficulty === 'normal')),
    hard: recomputeStats(records.filter((r) => r.difficulty === 'hard')),
    legendary: recomputeStats(records.filter((r) => r.difficulty === 'legendary')),
  };
  const overall = recomputeStats(records);
  const lc = raw.legendaryCache;
  return {
    version: 1,
    records,
    byDifficulty,
    overall,
    legendaryCache: {
      gamesAnalyzed: lc?.gamesAnalyzed ?? 0,
      patternsLearned: lc?.patternsLearned ?? Object.keys(lc?.moveCache ?? {}).length,
      weights: { ...defaultLegendaryWeights(), ...(lc?.weights ?? {}) },
      moveCache: lc?.moveCache ?? {},
    },
  };
};

function openIndexedDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function loadScoreboardSync(): ScoreboardDB {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      return normalizeDB(JSON.parse(raw));
    }
  } catch {
    // ignore storage errors
  }
  return createInitialDB();
}

export async function loadScoreboardDB(): Promise<ScoreboardDB> {
  const syncFallback = loadScoreboardSync();
  const db = await openIndexedDB();
  if (!db) return syncFallback;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(RECORD_KEY);
      getReq.onsuccess = () => {
        if (getReq.result) {
          const normalized = normalizeDB(getReq.result);
          try {
            localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(normalized));
          } catch {
            // ignore
          }
          resolve(normalized);
        } else {
          resolve(syncFallback);
        }
      };
      getReq.onerror = () => resolve(syncFallback);
    } catch {
      resolve(syncFallback);
    }
  });
}

export async function saveScoreboardDB(dbState: ScoreboardDB): Promise<void> {
  const normalized = normalizeDB(dbState);
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(normalized));
  } catch {
    // ignore
  }

  const db = await openIndexedDB();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(normalized, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function recordGameResult(
  currentDB: ScoreboardDB,
  record: Omit<GameRecord, 'id' | 'timestamp'>
): Promise<ScoreboardDB> {
  const fullRecord: GameRecord = {
    ...record,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };

  const updatedRecords = [...currentDB.records, fullRecord].slice(-500);
  const nextDB = normalizeDB({
    ...currentDB,
    records: updatedRecords,
  });

  await saveScoreboardDB(nextDB);
  return nextDB;
}

export interface MoveObservation {
  actor: 'player1' | 'player2';
  signature: string;
  action: 'take' | 'build' | 'stepUp' | 'throw';
  immediatePoints: number;
  immediateCards: number;
  stoleFromOpponent: boolean;
  wasRound2FreedomThrow: boolean;
  wasRareBuildHold: boolean;
}

const clamp = (val: number, min: number, max: number) =>
  Math.max(min, Math.min(max, val));

export async function updateLegendaryLearning(
  currentDB: ScoreboardDB,
  observations: MoveObservation[],
  p1Score: number,
  p2Score: number
): Promise<ScoreboardDB> {
  const cache: LegendaryCache = {
    gamesAnalyzed: currentDB.legendaryCache.gamesAnalyzed + 1,
    patternsLearned: currentDB.legendaryCache.patternsLearned,
    weights: { ...currentDB.legendaryCache.weights },
    moveCache: { ...currentDB.legendaryCache.moveCache },
  };

  const aiWon = p2Score > p1Score;
  const p1Won = p1Score > p2Score;
  const margin = p2Score - p1Score;

  for (const obs of observations) {
    const outcomeBonus =
      obs.actor === 'player2'
        ? aiWon
          ? 1.5 + margin * 0.2
          : -0.6
        : p1Won
        ? 1.8 + Math.abs(margin) * 0.25
        : 0.2;

    const moveReward =
      obs.immediatePoints * 2.0 +
      obs.immediateCards * 0.35 +
      (obs.stoleFromOpponent ? 1.2 : 0) +
      (obs.wasRareBuildHold ? 1.4 : 0) +
      (obs.wasRound2FreedomThrow ? 0.6 : 0) +
      outcomeBonus;

    const existing = cache.moveCache[obs.signature];
    if (!existing) {
      cache.moveCache[obs.signature] = {
        attempts: 1,
        avgReward: Math.round(moveReward * 100) / 100,
        bestAction: obs.action,
        lastUpdated: Date.now(),
      };
    } else {
      const nextAttempts = existing.attempts + 1;
      const blendedReward = existing.avgReward * 0.75 + moveReward * 0.25;
      const shouldReplaceAction = moveReward > existing.avgReward + 0.5;
      cache.moveCache[obs.signature] = {
        attempts: nextAttempts,
        avgReward: Math.round(blendedReward * 100) / 100,
        bestAction: shouldReplaceAction ? obs.action : existing.bestAction,
        lastUpdated: Date.now(),
      };
    }

    if (obs.actor === 'player1' && p1Won) {
      if (obs.stoleFromOpponent) {
        cache.weights.stealAggression = clamp(cache.weights.stealAggression + 0.06, 0.7, 2.5);
      }
      if (obs.wasRareBuildHold) {
        cache.weights.buildRetention = clamp(cache.weights.buildRetention + 0.07, 0.7, 2.5);
      }
      if (obs.wasRound2FreedomThrow) {
        cache.weights.freedomThrowBonus = clamp(cache.weights.freedomThrowBonus + 0.05, 0.6, 2.2);
      }
      if (obs.action === 'stepUp') {
        cache.weights.stepUpPriority = clamp(cache.weights.stepUpPriority + 0.05, 0.7, 2.2);
      }
      if (obs.immediatePoints >= 1) {
        cache.weights.pointCardWeight = clamp(cache.weights.pointCardWeight + 0.04, 0.8, 2.5);
      }
    } else if (obs.actor === 'player2' && !aiWon && obs.action === 'throw') {
      cache.weights.trapAvoidance = clamp(cache.weights.trapAvoidance + 0.05, 0.8, 2.5);
    }
  }

  const entries = Object.entries(cache.moveCache);
  if (entries.length > 400) {
    entries.sort((a, b) => b[1].attempts - a[1].attempts || b[1].lastUpdated - a[1].lastUpdated);
    cache.moveCache = Object.fromEntries(entries.slice(0, 400));
  }
  cache.patternsLearned = Object.keys(cache.moveCache).length;

  const nextDB: ScoreboardDB = {
    ...currentDB,
    legendaryCache: cache,
  };
  await saveScoreboardDB(nextDB);
  return nextDB;
}

export async function clearScoreboardStatsOnly(currentDB: ScoreboardDB): Promise<ScoreboardDB> {
  const nextDB = normalizeDB({
    ...currentDB,
    records: [],
  });
  await saveScoreboardDB(nextDB);
  return nextDB;
}
