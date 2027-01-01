import { useEffect, useState } from 'react';
import { playChime } from '../lib/chime';

export function useTimer() {
  const [totalSeconds, setTotalSeconds] = useState(300);
  const [remaining, setRemaining] = useState(300);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playChime('done');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const startPreset = (seconds: number) => {
    setTotalSeconds(seconds);
    setRemaining(seconds);
    setRunning(true);
    playChime('tick');
  };

  const toggle = () => {
    if (remaining === 0) {
      setRemaining(totalSeconds);
      setRunning(true);
      return;
    }
    setRunning((r) => !r);
  };

  const reset = () => {
    setRunning(false);
    setRemaining(totalSeconds);
  };

  const progress = totalSeconds > 0 ? (totalSeconds - remaining) / totalSeconds : 0;

  return { totalSeconds, remaining, running, progress, startPreset, toggle, reset };
}
