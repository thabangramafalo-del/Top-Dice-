import React from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, HardDrive, Volume2, Smartphone } from 'lucide-react';

interface PermissionsModalProps {
  onGrant: () => void;
  expiredAfter14Days?: boolean;
}

export const PermissionsModal: React.FC<PermissionsModalProps> = ({
  onGrant,
  expiredAfter14Days,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[260] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ scale: 0.92, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-2xl text-slate-100"
      >
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto mb-3">
          <ShieldCheck size={26} />
        </div>
        <h3 className="text-xl font-black text-center italic tracking-tight uppercase">
          {expiredAfter14Days ? 'Renew Game Permissions' : 'Welcome to Top Dice'}
        </h3>
        <p className="text-xs text-slate-400 text-center mt-1 mb-4">
          {expiredAfter14Days
            ? 'It has been over 14 days since your last session. Please re-confirm permissions to continue.'
            : 'Top Dice V1.0.0 Aurora uses device features below to save scores and enhance play:'}
        </p>

        <div className="space-y-2.5 mb-5">
          <div className="flex items-start gap-2.5 bg-slate-950/60 border border-slate-800 rounded-xl p-2.5">
            <HardDrive size={16} className="text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">Device Storage & Memory</div>
              <div className="text-[10px] text-slate-400">
                Saves your 11-point scoreboard, mid-game progress, and Legendary AI memory.
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-slate-950/60 border border-slate-800 rounded-xl p-2.5">
            <Volume2 size={16} className="text-sky-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">Audio & Voice Output</div>
              <div className="text-[10px] text-slate-400">
                Plays card sound effects and announces throws, builds, and match scores.
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-slate-950/60 border border-slate-800 rounded-xl p-2.5">
            <Smartphone size={16} className="text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white">Vibration & Keep Screen On</div>
              <div className="text-[10px] text-slate-400">
                Haptic feedback and wake control (auto-resets if unused for 14 days).
              </div>
            </div>
          </div>
        </div>

        <button
          onClick={onGrant}
          className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-2xl uppercase tracking-widest text-xs transition-all shadow-lg shadow-emerald-500/20"
        >
          Allow & Continue
        </button>
      </motion.div>
    </motion.div>
  );
};
