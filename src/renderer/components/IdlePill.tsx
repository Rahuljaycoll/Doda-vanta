import { motion } from 'framer-motion';
import { Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BatteryInfo } from '../hooks/useVantaState';
import { formatClock, formatDuration } from '../lib/utils';
import type {
  IslandNotifications,
  MediaInfo,
  PrivacyStatus,
  RecorderState,
  RescueSnapshot,
} from '@shared/types';
import { Equalizer } from './Equalizer';

interface IdlePillProps {
  media: MediaInfo;
  privacy: PrivacyStatus;
  rescue: RescueSnapshot;
  recorder: RecorderState;
  battery: BatteryInfo;
  timerRunning: boolean;
  timerRemaining: number;
  notifications: IslandNotifications;
}

export function IdlePill({
  media,
  privacy,
  rescue,
  recorder,
  battery,
  timerRunning,
  timerRemaining,
  notifications,
}: IdlePillProps) {
  const [clock, setClock] = useState(() => formatClock(new Date()));
  const [recSec, setRecSec] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setClock(formatClock(new Date())), 15_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!recorder.recording || !recorder.startedAt) {
      setRecSec(0);
      return;
    }
    const tick = () =>
      setRecSec(Math.floor((Date.now() - (recorder.startedAt ?? Date.now())) / 1000));
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [recorder.recording, recorder.startedAt]);

  const showMedia = notifications.media && media.status === 'playing';
  const showRec = notifications.recorder && recorder.recording;
  const showMic = notifications.privacy && privacy.micActive;
  const showCam = notifications.privacy && privacy.camActive;
  const showAlert = notifications.alerts && rescue.alertLevel !== 'ok';
  const showBattery = notifications.battery && battery.supported && battery.charging;
  const showTimer = notifications.timer && timerRunning;

  return (
    <div className="flex h-[34px] w-full items-center justify-between px-3.5">
      {/* Left live state cluster */}
      <div className="flex items-center gap-2">
        {showRec ? (
          <motion.span
            className="h-2.5 w-2.5 rounded-full bg-vanta-orange shadow-orange-dot"
            animate={{ opacity: [1, 0.25, 1], scale: [1, 0.85, 1] }}
            transition={{ duration: 0.9, repeat: Infinity }}
          />
        ) : showMic ? (
          <motion.span
            className="h-2 w-2 rounded-full bg-vanta-orange shadow-orange-dot"
            animate={{ opacity: [1, 0.55, 1] }}
            transition={{ duration: 1.4, repeat: Infinity }}
            title={`Mic active: ${privacy.micApps.join(', ')}`}
          />
        ) : showAlert ? (
          <motion.span
            className="h-2 w-2 rounded-full bg-vanta-orange"
            animate={{ scale: [1, 1.35, 1], opacity: [1, 0.4, 1] }}
            transition={{ duration: 1.1, repeat: Infinity }}
          />
        ) : null}

        {showCam && (
          <span
            className="h-2 w-2 rounded-full bg-white"
            title={`Camera active: ${privacy.camApps.join(', ')}`}
          />
        )}

        {showRec ? (
          <span className="text-[11px] font-semibold tracking-wide text-vanta-orange tabular-nums">
            REC {formatDuration(recSec)}
          </span>
        ) : showTimer ? (
          <span className="text-[12px] font-semibold text-vanta-orange tabular-nums">
            {formatDuration(timerRemaining)}
          </span>
        ) : (
          <span className="text-[12px] font-semibold tracking-tight text-white tabular-nums">
            {clock}
          </span>
        )}
      </div>

      {/* Center subtle hardware camera/sensor recess */}
      <div
        aria-hidden="true"
        className="flex h-2.5 w-2.5 shrink-0 items-center justify-center rounded-full bg-[#111111]"
      >
        <span className="h-1 w-1 rounded-full bg-[#222222]" />
      </div>

      {/* Right live signal */}
      <div className="flex items-center gap-2">
        {showMedia ? (
          <Equalizer active bars={4} height={13} />
        ) : showBattery ? (
          <div className="flex items-center gap-0.5 text-vanta-orange">
            <Zap size={12} fill="#22C55E" />
            <span className="text-[10px] font-semibold tabular-nums">{battery.level}%</span>
          </div>
        ) : showAlert ? (
          <span className="text-[10px] font-bold tracking-wider text-vanta-orange uppercase">
            {rescue.ramPercent}%
          </span>
        ) : (
          <span className="text-[10px] font-semibold tracking-[0.06em] text-vanta-muted">
            doda-vanta
          </span>
        )}
      </div>
    </div>
  );
}
