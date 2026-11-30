import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Volume2,
  Music,
  Smartphone,
  Gauge,
  BatteryCharging,
  Sun,
  Moon,
  Monitor,
  Gamepad2,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import {
  AppSettings,
  AppearanceMode,
  FramerateMode,
  PermissionRecord,
  PowerMode,
} from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  permissions: PermissionRecord;
  isLight: boolean;
  onUpdate: (next: AppSettings) => void;
  onResetPermissions: () => void;
  onBack: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  permissions,
  isLight,
  onUpdate,
  onResetPermissions,
  onBack,
}) => {
  const toggle = (key: 'vibrate' | 'sound' | 'music' | 'keepScreenOn') => {
    onUpdate({ ...settings, [key]: !settings[key] });
  };

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-900/80 border-slate-800 text-slate-100';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const TogglePill = ({ active, onClick }: { active: boolean; onClick: () => void }) => (
    <button
      onClick={onClick}
      className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
        active ? 'bg-emerald-500 justify-end' : isLight ? 'bg-slate-300 justify-start' : 'bg-slate-700 justify-start'
      }`}
    >
      <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
    </button>
  );

  return (
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -30 }}
      className={`h-full w-full max-w-md sm:max-w-lg md:max-w-xl flex flex-col p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] overflow-hidden ${
        isLight ? 'bg-slate-100 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3 shrink-0">
        <button
          onClick={onBack}
          className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest py-1.5 px-2.5 rounded-lg border ${
            isLight
              ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
          }`}
        >
          <ArrowLeft size={14} />
          Back
        </button>
        <h2 className="text-sm font-black uppercase tracking-widest text-emerald-500">
          Settings
        </h2>
        <span className={`text-[10px] font-mono ${mutedText}`}>V1.0.0 Aurora</span>
      </div>

      {/* Scrollable Settings Body */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5 pb-2">
        {/* Audio & Haptics */}
        <div className={`border rounded-2xl p-3 space-y-2.5 ${cardBg}`}>
          <div className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
            Audio & Feedback
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Smartphone size={16} className="text-emerald-500" />
              <div>
                <div className="text-xs font-bold">Vibrate</div>
                <div className={`text-[10px] ${mutedText}`}>Haptic taps on card moves</div>
              </div>
            </div>
            <TogglePill active={settings.vibrate} onClick={() => toggle('vibrate')} />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Volume2 size={16} className="text-sky-500" />
              <div>
                <div className="text-xs font-bold">Sound & Voice</div>
                <div className={`text-[10px] ${mutedText}`}>Card SFX & spoken score callouts</div>
              </div>
            </div>
            <TogglePill active={settings.sound} onClick={() => toggle('sound')} />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Music size={16} className="text-amber-500" />
              <div>
                <div className="text-xs font-bold">Music</div>
                <div className={`text-[10px] ${mutedText}`}>Soft ambient table soundtrack</div>
              </div>
            </div>
            <TogglePill active={settings.music} onClick={() => toggle('music')} />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Eye size={16} className="text-purple-400" />
              <div>
                <div className="text-xs font-bold">Keep Screen On</div>
                <div className={`text-[10px] ${mutedText}`}>Prevent screen dimming during matches</div>
              </div>
            </div>
            <TogglePill active={settings.keepScreenOn} onClick={() => toggle('keepScreenOn')} />
          </div>
        </div>

        {/* Performance & Framerate */}
        <div className={`border rounded-2xl p-3 space-y-2.5 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500 flex items-center gap-1.5">
              <BatteryCharging size={13} /> Power Mode
            </span>
            <span className={`text-[10px] ${mutedText}`}>
              {settings.powerMode === 'performance'
                ? 'Full speed & visual polish'
                : settings.powerMode === 'battery_saver'
                ? 'Reduced FX to save battery'
                : 'Balanced speed & battery'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'performance', label: 'Performance' },
                { id: 'normal', label: 'Normal' },
                { id: 'battery_saver', label: 'Battery Saver' },
              ] as { id: PowerMode; label: string }[]
            ).map((pm) => {
              const active = settings.powerMode === pm.id;
              return (
                <button
                  key={pm.id}
                  onClick={() => onUpdate({ ...settings, powerMode: pm.id })}
                  className={`py-2 px-1.5 rounded-xl text-[10px] font-black uppercase border transition-all ${
                    active
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : isLight
                      ? 'bg-slate-100 border-slate-200 text-slate-700'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400'
                  }`}
                >
                  {pm.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Gauge size={14} className="text-emerald-500" /> Framerate
            </span>
            <div className="flex gap-1">
              {(['30', '60', 'auto'] as FramerateMode[]).map((fps) => {
                const active = settings.framerate === fps;
                return (
                  <button
                    key={fps}
                    onClick={() => onUpdate({ ...settings, framerate: fps })}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border ${
                      active
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : isLight
                        ? 'bg-slate-100 border-slate-200 text-slate-600'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400'
                    }`}
                  >
                    {fps === 'auto' ? 'Max' : `${fps} FPS`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Appearance */}
        <div className={`border rounded-2xl p-3 space-y-2 ${cardBg}`}>
          <div className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
            Appearance
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'light', label: 'White', icon: <Sun size={13} /> },
                { id: 'dark', label: 'Black', icon: <Moon size={13} /> },
                { id: 'system', label: 'System', icon: <Monitor size={13} /> },
              ] as { id: AppearanceMode; label: string; icon: React.ReactNode }[]
            ).map((ap) => {
              const active = settings.appearance === ap.id;
              return (
                <button
                  key={ap.id}
                  onClick={() => onUpdate({ ...settings, appearance: ap.id })}
                  className={`py-2 px-2 rounded-xl text-[11px] font-black uppercase border flex items-center justify-center gap-1.5 transition-all ${
                    active
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : isLight
                      ? 'bg-slate-100 border-slate-200 text-slate-700'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400'
                  }`}
                >
                  {ap.icon}
                  {ap.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Google Play Games (Grayed out & Inactive until servers connected) */}
        <div
          aria-disabled="true"
          className={`border rounded-2xl p-3 opacity-45 grayscale cursor-not-allowed select-none ${cardBg}`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center text-slate-400">
                <Gamepad2 size={16} />
              </div>
              <div>
                <div className="text-xs font-black uppercase tracking-tight">
                  Connect to Google Play Games
                </div>
                <div className={`text-[10px] ${mutedText}`}>
                  Saves game data on Google servers • Inactive until servers connect
                </div>
              </div>
            </div>
            <span className="text-[9px] font-black uppercase px-2 py-1 rounded bg-slate-800 text-slate-400">
              Offline
            </span>
          </div>
        </div>

        {/* Permissions Status (14-day policy) */}
        <div className={`border rounded-2xl p-3 flex items-center justify-between ${cardBg}`}>
          <div className="flex items-center gap-2.5 pr-2">
            <ShieldCheck size={16} className="text-emerald-500 shrink-0" />
            <div>
              <div className="text-xs font-bold">Device Permissions</div>
              <div className={`text-[10px] ${mutedText}`}>
                {permissions.granted
                  ? 'Active • Auto-resets if inactive for 14 days'
                  : 'Permission check pending'}
              </div>
            </div>
          </div>
          <button
            onClick={onResetPermissions}
            className="text-[10px] font-black uppercase px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 shrink-0"
          >
            Re-Check
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className={`text-center text-[10px] font-mono pt-1 shrink-0 ${mutedText}`}>
        Top Dice • V1.0.0 Aurora • Ramafalo Studios
      </div>
    </motion.div>
  );
};
