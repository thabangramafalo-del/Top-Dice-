import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Brain, Trophy, Trash2, History, BarChart2 } from 'lucide-react';
import { Difficulty, ScoreboardDB } from '../types';
import { DIFFICULTIES } from '../db/localDatabase';

const DIFFICULTY_META: Record<Difficulty, { label: string; color: string }> = {
  beginner: { label: 'Beginner', color: 'text-sky-400' },
  easy: { label: 'Easy', color: 'text-emerald-400' },
  normal: { label: 'Normal', color: 'text-amber-400' },
  hard: { label: 'Hard', color: 'text-orange-400' },
  legendary: { label: 'Legendary', color: 'text-rose-400' },
};

const formatMatchDate = (timestamp: number): string => {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleDateString();
  }
};

export const ScoreboardView: React.FC<{
  db: ScoreboardDB;
  isLight?: boolean;
  onBack: () => void;
  onClearStats: () => void;
}> = ({ db, isLight = false, onBack, onClearStats }) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'history'>('overview');

  const cardSurface = isLight ? 'bg-white border-slate-200' : 'bg-slate-900/70 border-slate-800/80';
  const tileSurface = isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950/60 border-slate-800';
  const recentMatches = db.records.slice(-10).reverse();

  return (
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -30 }}
      className={`h-full w-full max-w-lg flex flex-col justify-between p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] overflow-hidden ${
        isLight ? 'bg-slate-100 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <button
          onClick={onBack}
          className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest py-1.5 px-2.5 rounded-lg border ${
            isLight
              ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <ArrowLeft size={14} />
          Back
        </button>
        <div className="flex items-center gap-1.5 text-emerald-500">
          <Trophy size={16} />
          <span className="text-xs font-black uppercase tracking-widest">Device Scoreboard</span>
        </div>
        {!confirmReset ? (
          <button
            onClick={() => setConfirmReset(true)}
            className={`p-1.5 rounded-lg border hover:text-rose-500 ${
              isLight
                ? 'bg-white border-slate-300 text-slate-500'
                : 'bg-slate-900 border-slate-800 text-slate-500'
            }`}
            title="Reset score history"
          >
            <Trash2 size={14} />
          </button>
        ) : (
          <button
            onClick={() => {
              onClearStats();
              setConfirmReset(false);
            }}
            className="text-[10px] font-black uppercase px-2 py-1 rounded bg-rose-500 text-white"
          >
            Confirm?
          </button>
        )}
      </div>

      {/* View Switcher: Overview vs Match History */}
      <div
        className={`grid grid-cols-2 gap-1.5 p-1 rounded-xl border mt-2.5 shrink-0 ${
          isLight ? 'bg-slate-200/70 border-slate-300' : 'bg-slate-900 border-slate-800'
        }`}
      >
        <button
          onClick={() => setActiveTab('overview')}
          className={`py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'overview'
              ? 'bg-emerald-500 text-slate-950 shadow-sm'
              : isLight
              ? 'text-slate-600 hover:text-slate-900'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <BarChart2 size={13} />
          Overview
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'history'
              ? 'bg-emerald-500 text-slate-950 shadow-sm'
              : isLight
              ? 'text-slate-600 hover:text-slate-900'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <History size={13} />
          Match History ({Math.min(10, db.records.length)})
        </button>
      </div>

      {activeTab === 'overview' ? (
        <>
          {/* Overall Combined Card */}
          <div
            className={`border border-emerald-500/30 rounded-2xl p-3.5 sm:p-4 mt-2 shrink-0 ${
              isLight ? 'bg-white' : 'bg-gradient-to-br from-slate-900 to-slate-900/60'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                Overall (All Modes Combined)
              </span>
              <span className="text-[10px] font-mono text-slate-400">11 Pts / Game</span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className={`rounded-xl p-2 border ${tileSurface}`}>
                <div
                  className={`text-base sm:text-lg font-black ${
                    isLight ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  {db.overall.gamesPlayed}
                </div>
                <div className="text-[9px] uppercase text-slate-500 font-bold">Games</div>
              </div>
              <div className={`rounded-xl p-2 border ${tileSurface}`}>
                <div className="text-base sm:text-lg font-black text-emerald-500">
                  {db.overall.wins}
                </div>
                <div className="text-[9px] uppercase text-slate-500 font-bold">Wins</div>
              </div>
              <div className={`rounded-xl p-2 border ${tileSurface}`}>
                <div className="text-base sm:text-lg font-black text-rose-500">
                  {db.overall.losses}
                </div>
                <div className="text-[9px] uppercase text-slate-500 font-bold">Losses</div>
              </div>
              <div className={`rounded-xl p-2 border ${tileSurface}`}>
                <div className="text-base sm:text-lg font-black text-amber-500">
                  {db.overall.avgP1Score}
                </div>
                <div className="text-[9px] uppercase text-slate-500 font-bold">Avg / 11</div>
              </div>
            </div>
          </div>

          {/* Per-Difficulty Table */}
          <div className="flex-1 flex flex-col justify-center gap-1.5 my-2 min-h-0">
            <div className="grid grid-cols-5 text-[9px] font-bold uppercase tracking-wider text-slate-500 px-3">
              <span className="col-span-2">Difficulty</span>
              <span className="text-center">W / L</span>
              <span className="text-center">Win %</span>
              <span className="text-right">Avg Pts</span>
            </div>
            {DIFFICULTIES.map((diff) => {
              const st = db.byDifficulty[diff];
              const meta = DIFFICULTY_META[diff];
              return (
                <div
                  key={diff}
                  className={`grid grid-cols-5 items-center border rounded-xl px-3 py-2 ${cardSurface}`}
                >
                  <span className={`col-span-2 text-xs font-black uppercase ${meta.color}`}>
                    {meta.label}
                  </span>
                  <span
                    className={`text-center text-xs font-mono ${
                      isLight ? 'text-slate-700' : 'text-slate-200'
                    }`}
                  >
                    {st.wins}-{st.losses}
                  </span>
                  <span
                    className={`text-center text-xs font-mono ${
                      isLight ? 'text-slate-600' : 'text-slate-300'
                    }`}
                  >
                    {st.winRate}%
                  </span>
                  <span className="text-right text-xs font-black text-amber-500">
                    {st.avgP1Score}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* Match History Tab (Last 10 Completed Matches) */
        <div className="flex-1 min-h-0 flex flex-col my-2">
          <div className="flex items-center justify-between px-1 mb-1.5 shrink-0">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              Last 10 Completed Matches
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              Score & Winning Margin
            </span>
          </div>

          {recentMatches.length === 0 ? (
            <div
              className={`flex-1 border rounded-2xl flex flex-col items-center justify-center p-6 text-center ${cardSurface}`}
            >
              <History size={28} className="text-slate-500 mb-2 opacity-60" />
              <div
                className={`text-xs font-bold ${isLight ? 'text-slate-700' : 'text-slate-300'}`}
              >
                No completed matches yet
              </div>
              <div className="text-[10px] text-slate-500 mt-1">
                Finish a match to see its date, difficulty, score, and winning margin here.
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
              {recentMatches.map((match) => {
                const meta = DIFFICULTY_META[match.difficulty];
                const diffMargin = Math.round(Math.abs(match.p1Score - match.p2Score) * 10) / 10;
                const isWin = match.winner === 'player1';
                const isLoss = match.winner === 'player2';

                return (
                  <div
                    key={match.id}
                    className={`border rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 ${cardSurface}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-1 rounded-lg shrink-0 ${
                          isWin
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : isLoss
                            ? 'bg-rose-500/15 text-rose-500'
                            : 'bg-amber-500/15 text-amber-500'
                        }`}
                      >
                        {isWin ? 'Win' : isLoss ? 'Loss' : 'Tie'}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-black uppercase ${meta.color}`}>
                            {meta.label}
                          </span>
                          <span className="text-[10px] text-slate-500 truncate">
                            • {formatMatchDate(match.timestamp)}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          Score: {match.p1Score} - {match.p2Score} ({match.p1Cards} vs {match.p2Cards} cards)
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-xs font-black font-mono ${
                          isWin
                            ? 'text-emerald-500'
                            : isLoss
                            ? 'text-rose-500'
                            : 'text-amber-500'
                        }`}
                      >
                        {isWin ? `+${diffMargin}` : isLoss ? `-${diffMargin}` : '0'}
                      </div>
                      <div className="text-[9px] uppercase text-slate-500 font-bold">
                        {isWin || isLoss ? 'Margin' : 'Draw'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Legendary Self-Learning Cache Card */}
      <div
        className={`border border-rose-500/30 rounded-2xl p-3 flex items-center justify-between shrink-0 ${
          isLight ? 'bg-rose-50' : 'bg-rose-950/20'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <Brain size={18} className="text-rose-500 shrink-0" />
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-rose-500">
              Legendary AI Memory Cache
            </div>
            <div className="text-[10px] text-slate-400">
              Learns winning player moves on device
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className={`text-xs font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
            {db.legendaryCache.patternsLearned} patterns
          </div>
          <div className="text-[9px] text-slate-400">
            {db.legendaryCache.gamesAnalyzed} games analyzed
          </div>
        </div>
      </div>
    </motion.div>
  );
};
