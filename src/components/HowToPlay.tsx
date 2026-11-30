import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { Card } from './Card';
import { Card as CardType } from '../types';

interface RulePage {
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  visual: React.ReactNode;
}

const sample = (rank: CardType['rank'], suit: CardType['suit'], value: number): CardType => ({
  id: `demo-${rank}-${suit}`,
  rank,
  suit,
  value,
});

export const HowToPlay: React.FC<{ onBack: () => void; isLight?: boolean }> = ({
  onBack,
  isLight = false,
}) => {
  const [page, setPage] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const pages: RulePage[] = [
    {
      title: 'OBJECTIVE & 11-POINT SCORING',
      subtitle: 'Page 1 of 5 • Win the Most Points',
      description:
        'Capture cards from the floor across two 10-card rounds (40 cards total: A–10). Every full game totals 11 points.',
      highlights: [
        '10 of Diamonds = 2 pts • Aces (♥ ♦ ♣) = 1 pt each',
        'Ace of Spades = 1.1 pts • 2 of Spades = 1.1 pts • Other Spades = 0.1 pt each',
        '5 Spades = +1 bonus • 6+ Spades = +2 bonus • 21+ Cards = +1 bonus',
      ],
      visual: (
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <div className="flex flex-col items-center gap-1">
            <Card card={sample('10', 'Diamonds', 10)} size="xs" />
            <span className="text-[10px] font-bold text-amber-500">2.0 pts</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Card card={sample('A', 'Spades', 1)} size="xs" />
            <span className="text-[10px] font-bold text-emerald-500">1.1 pts</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Card card={sample('2', 'Spades', 2)} size="xs" />
            <span className="text-[10px] font-bold text-emerald-500">1.1 pts</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Card card={sample('A', 'Hearts', 1)} size="xs" />
            <span className="text-[10px] font-bold text-sky-500">1.0 pt</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Card card={sample('5', 'Spades', 5)} size="xs" />
            <span className="text-[10px] font-bold text-slate-400">0.1 pt</span>
          </div>
        </div>
      ),
    },
    {
      title: 'TAKING & CHAIN CAPTURES',
      subtitle: 'Page 2 of 5 • Capture Matching Cards',
      description:
        'Select a card in your hand to take any floor card(s) or build that match its value—or cards that sum up to it.',
      highlights: [
        'A 7 in hand captures a 7 on the floor AND any pair summing to 7 (like 4 + 3).',
        'Taking triggers an automatic chain reaction for all remaining matching cards & pairs on the floor.',
        'The card you played goes on top of your captured pile.',
      ],
      visual: (
        <div className="flex items-center justify-center gap-3">
          <div className="flex flex-col items-center gap-1">
            <Card card={sample('7', 'Hearts', 7)} size="xs" selected />
            <span className="text-[9px] font-bold text-yellow-500 uppercase">Your Hand</span>
          </div>
          <span className="text-emerald-500 font-black text-lg">→</span>
          <div className="flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-2 rounded-xl border border-slate-700">
            <Card card={sample('7', 'Spades', 7)} size="xs" />
            <span className="text-slate-400 font-bold text-xs">+</span>
            <Card card={sample('4', 'Clubs', 4)} size="xs" />
            <Card card={sample('3', 'Diamonds', 3)} size="xs" />
          </div>
        </div>
      ),
    },
    {
      title: 'BUILDING, PACKING & STEPPING UP',
      subtitle: 'Page 3 of 5 • Keep Packing Order Intact',
      description:
        'Combine your hand card with floor cards to build a target value you already hold in hand so you can capture it later.',
      highlights: [
        'Packing Order: Base card goes first, then each pair stays grouped (e.g., 7 base, then 4 3, then 5 2).',
        "Step Up: You cannot step up your own build—only your opponent's combined-number build (like 6+2 or 5+3) using an Ace (+1) or 2 of Spades (+2).",
        'You must hold a card matching the final build number in your hand.',
      ],
      visual: (
        <div className="flex flex-col items-center gap-1.5">
          <div className="relative flex items-center bg-slate-800/80 px-3 py-2 rounded-xl border border-emerald-500/40">
            <div className="flex -space-x-3">
              <Card card={sample('7', 'Diamonds', 7)} size="xs" />
              <Card card={sample('4', 'Spades', 4)} size="xs" />
              <Card card={sample('3', 'Hearts', 3)} size="xs" />
              <Card card={sample('5', 'Clubs', 5)} size="xs" />
              <Card card={sample('2', 'Diamonds', 2)} size="xs" />
            </div>
            <span className="ml-2 bg-emerald-500 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded-full">
              7
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-400">Order kept: 7 • 4 3 • 5 2</span>
        </div>
      ),
    },
    {
      title: 'STEALING OPPONENT TOP CARD',
      subtitle: 'Page 4 of 5 • Attacking Their Stack',
      description:
        "You can steal the top card of your opponent's captured stack if it matches your capture/build target—or completes a build!",
      highlights: [
        'Build Steal: Stolen cards always land on top (the end) of the build in arrival order—never becoming the base.',
        'Choice Prompt: Building 10 with an 8 when a 2 is on BOTH the floor and opponent’s stack lets you pick which 2 to use!',
        'Take Steal: Taking on the floor also steals opponent’s matching top card (never without a floor match).',
      ],
      visual: (
        <div className="flex items-center justify-center gap-2">
          <div className="flex flex-col items-center gap-1">
            <Card card={sample('8', 'Clubs', 8)} size="xs" selected />
            <span className="text-[9px] text-yellow-500 font-bold">Hand</span>
          </div>
          <span className="text-slate-400 font-black">+</span>
          <div className="flex flex-col items-center gap-1">
            <Card card={sample('2', 'Hearts', 2)} size="xs" />
            <span className="text-[9px] text-sky-500 font-bold">Floor 2</span>
          </div>
          <span className="text-[10px] font-black text-slate-500">OR</span>
          <div className="flex flex-col items-center gap-1">
            <Card card={sample('2', 'Diamonds', 2)} size="xs" />
            <span className="text-[9px] text-rose-500 font-bold">Opp Top 2</span>
          </div>
        </div>
      ),
    },
    {
      title: 'ROUND 1 VS ROUND 2 (FREEDOM ROUND)',
      subtitle: 'Page 5 of 5 • Strategy & Difficulties',
      description:
        'Each game deals 10 cards in Round 1 and the remaining 10 cards in Round 2. The last player to capture takes any leftover floor cards.',
      highlights: [
        'Round 1: If you own an active build, you must take or keep building—you cannot throw.',
        'Round 2 (Freedom Round): Stock is 0; both players CAN throw safe cards even while holding a build!',
        'Legendary AI counts remaining cards and learns from your strongest moves on-device.',
      ],
      visual: (
        <div className="flex items-center justify-center gap-3">
          <div className="bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-center">
            <div className="text-[10px] font-black text-amber-400 uppercase">Round 1</div>
            <div className="text-[10px] text-slate-300 mt-0.5">Build locks Throw</div>
          </div>
          <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-xl px-3 py-2 text-center">
            <div className="text-[10px] font-black text-emerald-400 uppercase">Round 2</div>
            <div className="text-[10px] text-slate-200 mt-0.5">Freedom Throw Allowed</div>
          </div>
        </div>
      ),
    },
  ];

  const current = pages[page];

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX;
    if (diff < -50 && page < pages.length - 1) {
      setPage((p) => p + 1);
    } else if (diff > 50 && page > 0) {
      setPage((p) => p - 1);
    }
    setTouchStartX(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`h-full w-full max-w-lg flex flex-col justify-between p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] overflow-hidden ${
        isLight ? 'bg-slate-100 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between">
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
        <div className="flex items-center gap-1.5">
          {pages.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setPage(idx)}
              className={`h-1.5 rounded-full transition-all ${
                idx === page ? 'w-5 bg-emerald-500' : isLight ? 'w-1.5 bg-slate-300' : 'w-1.5 bg-slate-700'
              }`}
              aria-label={`Rule page ${idx + 1}`}
            />
          ))}
        </div>
        <button
          onClick={onBack}
          className={`text-xs font-bold uppercase tracking-widest py-1.5 px-2.5 ${
            isLight ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
          }`}
        >
          Skip
        </button>
      </div>

      {/* Interactive Rule Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={page}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.2 }}
          className="flex-1 flex flex-col justify-center gap-3 sm:gap-4 my-2"
        >
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-500 mb-1">
              {current.subtitle}
            </p>
            <h2
              className={`text-xl sm:text-2xl font-black italic tracking-tight ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}
            >
              {current.title}
            </h2>
          </div>

          <div
            className={`border rounded-2xl p-3 sm:p-4 flex items-center justify-center min-h-[104px] ${
              isLight ? 'bg-white border-slate-200' : 'bg-slate-900/80 border-slate-800'
            }`}
          >
            {current.visual}
          </div>

          <p className={`text-xs sm:text-sm leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
            {current.description}
          </p>

          <ul
            className={`space-y-1.5 border rounded-2xl p-3 ${
              isLight ? 'bg-white border-slate-200' : 'bg-slate-900/50 border-slate-800/80'
            }`}
          >
            {current.highlights.map((item, i) => (
              <li
                key={i}
                className={`text-[11px] sm:text-xs flex gap-2 ${
                  isLight ? 'text-slate-700' : 'text-slate-300'
                }`}
              >
                <span className="text-emerald-500 font-black">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </motion.div>
      </AnimatePresence>

      {/* Bottom Controls */}
      <div className="flex gap-3 pt-1">
        <button
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={page === 0}
          className={`flex items-center justify-center gap-1 px-4 py-3 border rounded-xl font-bold text-xs uppercase tracking-wider disabled:opacity-30 ${
            isLight
              ? 'bg-white border-slate-300 text-slate-700'
              : 'bg-slate-900 border-slate-800 text-slate-300'
          }`}
        >
          <ChevronLeft size={16} />
          Prev
        </button>
        <button
          onClick={() => (page < pages.length - 1 ? setPage(page + 1) : onBack())}
          className="flex-1 flex items-center justify-center gap-1 py-3 bg-emerald-500 hover:bg-emerald-400 rounded-xl font-black text-xs uppercase tracking-widest text-slate-950 transition-colors"
        >
          {page < pages.length - 1 ? 'Next Rule' : 'Finish Tutorial'}
          {page < pages.length - 1 && <ChevronRight size={16} />}
        </button>
      </div>
    </motion.div>
  );
};
