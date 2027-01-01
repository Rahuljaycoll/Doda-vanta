let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function playChime(kind: 'done' | 'tick' | 'alert' = 'done'): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const playTone = (freq: number, start: number, duration: number, gainVal: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + start);
    gain.gain.setValueAtTime(0.0001, now + start);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + duration + 0.02);
  };

  if (kind === 'done') {
    playTone(587.33, 0, 0.28, 0.1);
    playTone(880, 0.14, 0.36, 0.11);
  } else if (kind === 'alert') {
    playTone(440, 0, 0.16, 0.07);
    playTone(554.37, 0.12, 0.2, 0.07);
  } else {
    playTone(720, 0, 0.06, 0.04);
  }
}
