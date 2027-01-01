import { Activity, Disc, Mic, Music2, Power, Timer, Zap } from 'lucide-react';
import type { AppSettings, IslandNotifications } from '@shared/types';
import { cn } from '../lib/utils';

interface SettingsPopoverProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
}

const ALERT_OPTIONS: Array<{
  key: keyof IslandNotifications;
  label: string;
  icon: typeof Music2;
}> = [
  { key: 'media', label: 'Media', icon: Music2 },
  { key: 'privacy', label: 'Mic / Cam', icon: Mic },
  { key: 'alerts', label: 'PC Alerts', icon: Activity },
  { key: 'battery', label: 'Battery', icon: Zap },
  { key: 'timer', label: 'Timer', icon: Timer },
  { key: 'recorder', label: 'Recording', icon: Disc },
];

function ToggleSwitch({ checked, onToggle }: { checked: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={cn(
        'flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors',
        checked ? 'bg-vanta-orange' : 'bg-vanta-elevated',
      )}
    >
      <span
        className={cn(
          'block h-4 w-4 rounded-full bg-white transition-transform duration-150',
          checked ? 'translate-x-4' : 'translate-x-0',
        )}
      />
    </button>
  );
}

export function SettingsPopover({ settings, onUpdateSettings }: SettingsPopoverProps) {
  const alerts = settings.islandAlerts;
  const opacity = Math.round(Math.max(30, Math.min(100, settings.islandOpacity ?? 100)));
  const fillPct = ((opacity - 30) / 70) * 100;

  const toggleAlert = (key: keyof IslandNotifications) => {
    onUpdateSettings({
      islandAlerts: {
        ...alerts,
        [key]: !alerts[key],
      },
    });
  };

  return (
    <div className="flex flex-col gap-2 px-3 pb-3">
      {/* Card 1: Island Opacity */}
      <div className="flex h-[42px] items-center gap-4 rounded-2xl bg-vanta-matte px-3.5">
        <span className="shrink-0 text-[11.5px] font-bold text-white">Opacity</span>
        <div className="flex flex-1 items-center">
          <input
            type="range"
            min={30}
            max={100}
            step={1}
            value={opacity}
            aria-label="Island opacity"
            onChange={(e) => onUpdateSettings({ islandOpacity: Number(e.target.value) })}
            style={{
              background: `linear-gradient(to right, #22C55E ${fillPct}%, #1C1C1C ${fillPct}%)`,
            }}
            className="vanta-opacity-slider"
          />
        </div>
      </div>

      {/* Card 2: Island Notifications */}
      <div className="flex flex-col gap-0.5 rounded-2xl bg-vanta-matte px-3.5 py-2.5">
        <div className="mb-1 text-[10.5px] font-bold tracking-wide text-vanta-muted uppercase">
          Notifications
        </div>
        {ALERT_OPTIONS.map((item) => {
          const Icon = item.icon;
          const enabled = alerts[item.key];
          return (
            <div key={item.key} className="flex h-[28px] items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <Icon
                  size={14}
                  className={cn(
                    'shrink-0 transition-colors',
                    enabled ? 'text-vanta-orange' : 'text-vanta-muted',
                  )}
                />
                <span
                  className={cn(
                    'truncate text-[11.5px] font-semibold transition-colors',
                    enabled ? 'text-white' : 'text-vanta-silver',
                  )}
                >
                  {item.label}
                </span>
              </div>
              <ToggleSwitch checked={enabled} onToggle={() => toggleAlert(item.key)} />
            </div>
          );
        })}
      </div>

      {/* Card 3: Start with Windows & Capture Format */}
      <div className="flex flex-col gap-1 rounded-2xl bg-vanta-matte px-3.5 py-2.5">
        <div className="flex h-[28px] items-center justify-between">
          <span className="text-[11.5px] font-semibold text-white">Start with Windows</span>
          <ToggleSwitch
            checked={settings.autoStart}
            onToggle={() => onUpdateSettings({ autoStart: !settings.autoStart })}
          />
        </div>

        <div className="flex h-[28px] items-center justify-between">
          <span className="text-[11.5px] font-semibold text-white">Capture Format</span>
          <div className="flex rounded-full bg-vanta-surface p-0.5">
            {(['gif', 'mp4'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => onUpdateSettings({ recordFormat: fmt })}
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase transition-colors',
                  settings.recordFormat === fmt
                    ? 'bg-vanta-orange text-vanta-black'
                    : 'text-vanta-muted hover:text-white',
                )}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Minimal footer */}
      <div className="flex items-center justify-between px-1">
        <span className="text-[10.5px] font-medium text-vanta-muted">doda-vanta</span>
        <button
          type="button"
          onClick={() => window.vanta.quit()}
          className="flex items-center gap-1.5 rounded-full bg-vanta-matte px-3 py-1 text-[10.5px] font-bold text-vanta-silver transition-colors hover:bg-red-500/20 hover:text-red-400"
        >
          <Power size={11} /> Quit
        </button>
      </div>
    </div>
  );
}
