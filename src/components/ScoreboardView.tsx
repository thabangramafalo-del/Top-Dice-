import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Brain, Trophy, Trash2 } from 'lucide-react';
import { Difficulty, ScoreboardDB } from '../types';
import { DIFFICULTIES } from '../db/localDatabase';

const DIFFICULTY_META: Record<Difficulty, { label: string; color: string }> = {
  beginner: { label: 'Beginner', color: 'text-sky-400' },
  easy: { label: 'Easy', color: 'text-emerald-400' },
  normal: { label: 'Normal', color: 'text-amber-400' },
  hard: { label: 'Hard', color: 'text-orange-400' },
  legendary: { label: 'Legendary', color: 'text-rose-400' },
};

export const ScoreboardView: React.FC<{
  db: ScoreboardDB;
  onBack: () => void;
  onClearStats: () => void;
}> = ({ db, onBack, onClearStats }) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -30 }}
      className="h-[100dvh] w-full max-w-lg flex flex-col justify-between p-4 sm:p-6 bg-slate-950 overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-slate-400 hover:text-white text-xs font-bold uppercase tracking-widest py-1.5 px-2.5 rounded-lg bg-slate-900 border border-slate-800"
        >
          <ArrowLeft size={14} />
          Back
        </button>
        <div className="flex items-center gap-1.5 text-emerald-400">
          <Trophy size={16} />
          <span className="text-xs font-black uppercase tracking-widest">Device Scoreboard</span>
        </div>
        {!confirmReset ? (
          <button
            onClick={() => setConfirmReset(true)}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-500 hover:text-rose-400"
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

      {/* Overall Combined Card */}
      <div className="bg-gradient-to-br from-slate-900 to-slate-900/60 border border-emerald-500/30 rounded-2xl p-3.5 sm:p-4 mt-2">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
            Overall (All Modes Combined)
          </span>
          <span className="text-[10px] font-mono text-slate-400">11 Pts / Game</span>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="bg-slate-950/60 rounded-xl p-2 border border-slate-800">
            <div className="text-base sm:text-lg font-black text-white">{db.overall.gamesPlayed}</div>
            <div className="text-[9px] uppercase text-slate-500 font-bold">Games</div>
          </div>
          <div className="bg-slate-950/60 rounded-xl p-2 border border-slate-800">
            <div className="text-base sm:text-lg font-black text-emerald-400">{db.overall.wins}</div>
            <div className="text-[9px] uppercase text-slate-500 font-bold">Wins</div>
          </div>
          <div className="bg-slate-950/60 rounded-xl p-2 border border-slate-800">
            <div className="text-base sm:text-lg font-black text-rose-400">{db.overall.losses}</div>
            <div className="text-[9px] uppercase text-slate-500 font-bold">Losses</div>
          </div>
          <div className="bg-slate-950/60 rounded-xl p-2 border border-slate-800">
            <div className="text-base sm:text-lg font-black text-amber-400">
              {db.overall.avgP1Score}
            </div>
            <div className="text-[9px] uppercase text-slate-500 font-bold">Avg / 11</div>
          </div>
        </div>
      </div>

      {/* Per-Difficulty Table */}
      <div className="flex-1 flex flex-col justify-center gap-1.5 my-2">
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
              className="grid grid-cols-5 items-center bg-slate-900/70 border border-slate-800/80 rounded-xl px-3 py-2"
            >
              <span className={`col-span-2 text-xs font-black uppercase ${meta.color}`}>
                {meta.label}
              </span>
              <span className="text-center text-xs font-mono text-slate-200">
                {st.wins}-{st.losses}
              </span>
              <span className="text-center text-xs font-mono text-slate-300">
                {st.winRate}%
              </span>
              <span className="text-right text-xs font-black text-amber-400">
                {st.avgP1Score}
              </span>
            </div>
          );
        })}
      </div>

      {/* Legendary Self-Learning Cache Card */}
      <div className="bg-rose-950/20 border border-rose-500/30 rounded-2xl p-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Brain size={18} className="text-rose-400 shrink-0" />
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-rose-300">
              Legendary AI Memory Cache
            </div>
            <div className="text-[10px] text-slate-400">
              Learns winning player moves on device
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-black text-white">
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
