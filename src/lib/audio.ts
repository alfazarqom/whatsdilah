export type SoundPreset = 'chime' | 'bell' | 'pop';

export const SOUND_PRESETS: Array<{ id: SoundPreset; label: string; description: string }> = [
  { id: 'chime', label: 'Chime', description: 'Dua nada lembut khas pesan masuk' },
  { id: 'bell', label: 'Bell', description: 'Dering jernih bernada hangat' },
  { id: 'pop', label: 'Pop', description: 'Ketukan singkat dan ringan' },
];

let sharedAudioCtx: AudioContext | null = null;
let lastPlayedAt = 0;
let unlockRegistered = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export function registerAudioAutoplayUnlock(): () => void {
  if (typeof window === 'undefined' || unlockRegistered) {
    return () => {};
  }
  unlockRegistered = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });

  return () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
    unlockRegistered = false;
  };
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType,
  peakGain: number
) {
  const startTime = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export async function playNotificationSound(
  preset: SoundPreset = 'chime',
  options?: { isPreview?: boolean }
): Promise<boolean> {
  const isPreview = options?.isPreview === true;
  const now = Date.now();
  if (!isPreview && now - lastPlayedAt < 1200) {
    return false;
  }

  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') {
      return false;
    }

    lastPlayedAt = now;

    if (preset === 'chime') {
      scheduleTone(ctx, 587.33, 0, 0.14, 'sine', 0.14); // D5
      scheduleTone(ctx, 880.0, 0.11, 0.22, 'sine', 0.15); // A5
    } else if (preset === 'bell') {
      scheduleTone(ctx, 783.99, 0, 0.28, 'triangle', 0.14); // G5
      scheduleTone(ctx, 1174.66, 0.02, 0.24, 'sine', 0.08); // D6 overtone
    } else {
      scheduleTone(ctx, 660, 0, 0.08, 'sine', 0.16);
      scheduleTone(ctx, 990, 0.06, 0.09, 'sine', 0.1);
    }

    return true;
  } catch {
    return false;
  }
}
