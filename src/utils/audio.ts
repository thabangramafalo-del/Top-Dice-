// Offline-ready Web Audio synthesizer, ambient lounge music loop, Haptics, Wake Lock & Voice (Android TTS + Web SpeechSynthesis)

declare global {
  interface Window {
    AndroidTTS?: {
      speak: (text: string) => void;
      stop?: () => void;
    };
    AndroidDevice?: {
      vibrate?: (ms: number) => void;
      setKeepScreenOn?: (enabled: boolean) => void;
      requestPermissions?: () => void;
      setSystemBarsTheme?: (isLight: boolean) => void;
    };
  }
}

let audioCtx: AudioContext | null = null;
let soundEnabled = true;
let voiceEnabled = true;
let vibrateEnabled = true;
let musicEnabled = false;
let musicIntervalId: number | null = null;
let wakeLockSentinel: { release: () => Promise<void> } | null = null;

export const setSoundEnabled = (enabled: boolean) => {
  soundEnabled = enabled;
};

export const isSoundEnabled = () => soundEnabled;

export const setVoiceEnabled = (enabled: boolean) => {
  voiceEnabled = enabled;
  if (!enabled) stopSpeech();
};

export const setVibrateEnabled = (enabled: boolean) => {
  vibrateEnabled = enabled;
};

export const triggerHaptic = (ms = 14) => {
  if (!vibrateEnabled) return;
  try {
    if (window.AndroidDevice?.vibrate) {
      window.AndroidDevice.vibrate(ms);
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore
  }
};

export const applyKeepScreenOn = async (enabled: boolean) => {
  try {
    if (window.AndroidDevice?.setKeepScreenOn) {
      window.AndroidDevice.setKeepScreenOn(enabled);
    }
    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      const wl = (navigator as unknown as {
        wakeLock: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      }).wakeLock;
      if (enabled) {
        if (!wakeLockSentinel) {
          wakeLockSentinel = await wl.request('screen').catch(() => null);
        }
      } else if (wakeLockSentinel) {
        await wakeLockSentinel.release().catch(() => {});
        wakeLockSentinel = null;
      }
    }
  } catch {
    // ignore unsupported environments
  }
};

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      try {
        audioCtx = new Ctx();
      } catch {
        return null;
      }
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.09,
  freqEnd?: number
) {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  } catch {
    // ignore
  }
}

// Gentle offline ambient card-lounge chord loop
const CHORD_PROGRESSION = [
  [220, 261.63, 329.63], // Am
  [174.61, 220, 261.63], // F
  [196, 246.94, 293.66], // G
  [164.81, 196, 246.94], // Em
];
let chordStep = 0;

const playMusicChord = () => {
  if (!musicEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = CHORD_PROGRESSION[chordStep % CHORD_PROGRESSION.length];
  chordStep++;
  notes.forEach((freq) => {
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.018, now + 0.5);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 2.5);
    } catch {
      // ignore
    }
  });
};

export const setMusicEnabled = (enabled: boolean) => {
  musicEnabled = enabled;
  if (musicIntervalId !== null) {
    window.clearInterval(musicIntervalId);
    musicIntervalId = null;
  }
  if (enabled) {
    playMusicChord();
    musicIntervalId = window.setInterval(playMusicChord, 2600);
  }
};

export const suspendAudioForBackground = () => {
  if (musicIntervalId !== null) {
    window.clearInterval(musicIntervalId);
    musicIntervalId = null;
  }
  stopSpeech();
  if (audioCtx && audioCtx.state === 'running') {
    audioCtx.suspend().catch(() => {});
  }
};

export const resumeAudioFromBackground = () => {
  if (audioCtx && audioCtx.state === 'suspended' && (soundEnabled || musicEnabled)) {
    audioCtx.resume().catch(() => {});
  }
  if (musicEnabled && musicIntervalId === null) {
    playMusicChord();
    musicIntervalId = window.setInterval(playMusicChord, 2600);
  }
};

export const playCardTap = () => {
  triggerHaptic(10);
  playTone(520, 0.05, 'sine', 0.05, 640);
};

export const playShuffleTick = () => {
  triggerHaptic(8);
  playTone(180 + Math.random() * 90, 0.035, 'triangle', 0.05, 110);
};

export const playDealTick = () => {
  playTone(340, 0.045, 'triangle', 0.06, 220);
};

export const playCardThrow = () => {
  triggerHaptic(15);
  playTone(260, 0.09, 'triangle', 0.08, 150);
};

export const playCardBuild = () => {
  triggerHaptic(22);
  playTone(380, 0.09, 'sine', 0.08, 540);
  setTimeout(() => playTone(570, 0.11, 'sine', 0.07, 720), 65);
};

export const playCardTake = () => {
  triggerHaptic(28);
  playTone(440, 0.08, 'sine', 0.09, 660);
  setTimeout(() => playTone(660, 0.12, 'sine', 0.09, 880), 70);
};

export const playWinChime = () => {
  triggerHaptic(45);
  playTone(523.25, 0.12, 'sine', 0.1);
  setTimeout(() => playTone(659.25, 0.12, 'sine', 0.1), 110);
  setTimeout(() => playTone(783.99, 0.22, 'sine', 0.11), 220);
};

export const stopSpeech = () => {
  try {
    if (window.AndroidTTS?.stop) {
      window.AndroidTTS.stop();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
};

export const speakText = (text: string) => {
  if (!voiceEnabled || !text) return;
  try {
    if (window.AndroidTTS?.speak) {
      window.AndroidTTS.speak(text);
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.02;
      utterance.pitch = 1.0;
      utterance.volume = 0.95;
      window.speechSynthesis.speak(utterance);
    }
  } catch {
    // ignore
  }
};

export const announceThrow = (rank: string) => {
  playCardThrow();
  const label = rank === 'A' ? 'Ace' : rank;
  speakText(`${label} down`);
};

export const announceBuild = (targetValue: number) => {
  playCardBuild();
  speakText(`${targetValue}`);
};

export const announceTake = (targetValue: number) => {
  playCardTake();
  speakText(`${targetValue} out`);
};

export const announceGameOver = (params: {
  p1RoundScore: number;
  p2RoundScore: number;
  p1TotalScore: number;
  p2TotalScore: number;
}) => {
  const { p1RoundScore, p2RoundScore, p1TotalScore, p2TotalScore } = params;
  playWinChime();

  const roundResult =
    p1RoundScore > p2RoundScore
      ? `You won the game with ${p1RoundScore} points, against Opponent's ${p2RoundScore} points.`
      : p2RoundScore > p1RoundScore
      ? `Opponent won the game with ${p2RoundScore} points, against your ${p1RoundScore} points.`
      : `The game ended in a tie at ${p1RoundScore} points each.`;

  const overallResult =
    p1TotalScore > p2TotalScore
      ? `Overall match leader is You with ${p1TotalScore} to ${p2TotalScore} points.`
      : p2TotalScore > p1TotalScore
      ? `Overall match leader is Opponent with ${p2TotalScore} to ${p1TotalScore} points.`
      : `Overall match is tied at ${p1TotalScore} points each.`;

  speakText(`${roundResult} ${overallResult}`);
};
