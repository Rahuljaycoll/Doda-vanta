import { motion } from 'framer-motion';
import {
  Disc,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  ScanText,
  SkipBack,
  SkipForward,
  Sparkles,
  Wifi,
  Zap,
} from 'lucide-react';
import type { AudioState, CapsuleTab, MediaInfo, RecorderState } from '@shared/types';
import type { BatteryInfo } from '../hooks/useVantaState';
import { formatDuration } from '../lib/utils';
import { Equalizer } from './Equalizer';

interface HomePanelProps {
  media: MediaInfo;
  audio: AudioState;
  battery: BatteryInfo;
  recorder: RecorderState;
  timer: {
    remaining: number;
    running: boolean;
    progress: number;
    startPreset: (seconds: number) => void;
    toggle: () => void;
    reset: () => void;
  };
  onNavigate: (tab: CapsuleTab) => void;
  onMediaControl: (action: 'playPause' | 'next' | 'prev') => void;
  onToggleMicMute: () => void;
  onLaunchOcr: () => void;
  onToggleRecord: () => void;
}

export function HomePanel({
  media,
  audio,
  battery,
  recorder,
  timer,
  onNavigate,
  onMediaControl,
  onToggleMicMute,
  onLaunchOcr,
  onToggleRecord,
}: HomePanelProps) {
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - timer.progress);
  const isPlaying = media.status === 'playing';

  return (
    <div className="flex flex-col gap-2.5 px-3 pb-3.5">
      {/* Top row: Media player + Focus Timer */}
      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-2.5">
        {/* Media matte card */}
        <div className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl bg-vanta-matte p-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {media.thumbnailDataUrl ? (
              <img
                src={media.thumbnailDataUrl}
                alt="cover"
                className="h-11 w-11 shrink-0 rounded-xl object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-vanta-elevated">
                <Equalizer active={isPlaying} bars={3} height={16} />
              </div>
            )}
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="truncate text-[13px] font-semibold text-white">
                {media.available && media.title ? media.title : 'Nothing playing'}
              </div>
              <div className="truncate text-[11px] text-vanta-muted">
                {media.available && media.artist ? media.artist : 'Play audio on Windows'}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onMediaControl('prev')}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-vanta-surface text-vanta-silver transition-colors hover:bg-vanta-hover hover:text-white"
              >
                <SkipBack size={12.5} />
              </button>
              <button
                type="button"
                onClick={() => onMediaControl('playPause')}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-vanta-orange text-vanta-black transition-transform active:scale-95"
              >
                {isPlaying ? <Pause size={13} fill="#050505" /> : <Play size={13} fill="#050505" />}
              </button>
              <button
                type="button"
                onClick={() => onMediaControl('next')}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-vanta-surface text-vanta-silver transition-colors hover:bg-vanta-hover hover:text-white"
              >
                <SkipForward size={12.5} />
              </button>
            </div>
            <Equalizer active={isPlaying} bars={4} height={14} />
          </div>
        </div>

        {/* Focus Timer matte card */}
        <div className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl bg-vanta-matte p-3">
          <div className="flex items-center gap-2.5">
            <div className="relative h-11 w-11 shrink-0">
              <svg viewBox="0 0 46 46" className="h-full w-full -rotate-90">
                <circle cx="23" cy="23" r={radius} fill="none" stroke="#1E1E1E" strokeWidth="3.5" />
                <motion.circle
                  cx="23"
                  cy="23"
                  r={radius}
                  fill="none"
                  stroke="#22C55E"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  animate={{ strokeDashoffset }}
                  transition={{ duration: 0.35 }}
                />
              </svg>
              <button
                type="button"
                onClick={timer.toggle}
                className="absolute inset-0 flex items-center justify-center text-white"
              >
                {timer.running ? <Pause size={12} /> : <Play size={12} className="ml-0.5" />}
              </button>
            </div>
            <div>
              <div className="text-[15px] font-bold text-white tabular-nums">
                {formatDuration(timer.remaining)}
              </div>
              <div className="text-[10px] font-medium text-vanta-muted">Focus timer</div>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-1">
            {[5, 15, 25].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => timer.startPreset(m * 60)}
                className="flex-1 rounded-lg bg-vanta-surface py-1 text-[10px] font-semibold text-vanta-silver transition-colors hover:bg-vanta-hover hover:text-white"
              >
                {m}m
              </button>
            ))}
            <button
              type="button"
              onClick={timer.reset}
              className="flex h-6 w-6 items-center justify-center rounded-lg bg-vanta-surface text-vanta-muted transition-colors hover:bg-vanta-hover hover:text-white"
              title="Reset timer"
            >
              <RotateCcw size={11} />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom quick action strip */}
      <div className="grid grid-cols-5 gap-2">
        <button
          type="button"
          onClick={onLaunchOcr}
          className="flex flex-col items-center gap-1 rounded-xl bg-vanta-matte py-2.5 text-white transition-colors hover:bg-vanta-elevated active:scale-95"
        >
          <ScanText size={15} className="text-vanta-orange" />
          <span className="text-[10px] font-semibold text-vanta-silver">OCR</span>
        </button>

        <button
          type="button"
          onClick={onToggleRecord}
          className="flex flex-col items-center gap-1 rounded-xl bg-vanta-matte py-2.5 text-white transition-colors hover:bg-vanta-elevated active:scale-95"
        >
          <Disc
            size={15}
            className={recorder.recording ? 'animate-pulse text-vanta-orange' : 'text-vanta-orange'}
          />
          <span className="text-[10px] font-semibold text-vanta-silver">
            {recorder.recording ? 'Stop' : 'GIF'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleMicMute}
          className="flex flex-col items-center gap-1 rounded-xl bg-vanta-matte py-2.5 text-white transition-colors hover:bg-vanta-elevated active:scale-95"
        >
          {audio.micMuted ? (
            <MicOff size={15} className="text-vanta-orange" />
          ) : (
            <Mic size={15} className="text-white" />
          )}
          <span className="text-[10px] font-semibold text-vanta-silver">
            {audio.micMuted ? 'Muted' : 'Mic On'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('drop')}
          className="flex flex-col items-center gap-1 rounded-xl bg-vanta-matte py-2.5 text-white transition-colors hover:bg-vanta-elevated active:scale-95"
        >
          <Sparkles size={15} className="text-vanta-orange" />
          <span className="text-[10px] font-semibold text-vanta-silver">Magic</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('wifi')}
          className="flex flex-col items-center gap-1 rounded-xl bg-vanta-matte py-2.5 text-white transition-colors hover:bg-vanta-elevated active:scale-95"
        >
          <Wifi size={15} className="text-white" />
          <span className="text-[10px] font-semibold text-vanta-silver">
            {battery.supported ? `${battery.level}%` : 'Drop'}
            {battery.supported && battery.charging && (
              <Zap size={9} className="ml-0.5 inline text-vanta-orange" fill="#22C55E" />
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
