import { motion } from 'framer-motion';
import {
  Activity,
  ClipboardList,
  Home,
  Pin,
  ScanText,
  Settings,
  Sparkles,
  Wifi,
} from 'lucide-react';
import type { CapsuleTab } from '@shared/types';
import { cn } from '../lib/utils';

interface ExpandedHeaderProps {
  activeTab: CapsuleTab;
  onSelectTab: (tab: CapsuleTab) => void;
  pinned: boolean;
  onTogglePin: () => void;
  showSettings: boolean;
  onToggleSettings: () => void;
  hasRescueAlert: boolean;
  wifiActive: boolean;
  recording: boolean;
}

const TABS: Array<{ id: CapsuleTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'drop', label: 'Files', icon: Sparkles },
  { id: 'wifi', label: 'Drop', icon: Wifi },
  { id: 'clip', label: 'Clip', icon: ClipboardList },
  { id: 'rescue', label: 'PC', icon: Activity },
  { id: 'capture', label: 'Snap', icon: ScanText },
];

export function ExpandedHeader({
  activeTab,
  onSelectTab,
  pinned,
  onTogglePin,
  showSettings,
  onToggleSettings,
  hasRescueAlert,
  wifiActive,
  recording,
}: ExpandedHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 pt-2.5 pb-2">
      <div className="flex items-center gap-0.5 rounded-full bg-vanta-matte p-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const dot =
            (tab.id === 'rescue' && hasRescueAlert) ||
            (tab.id === 'wifi' && wifiActive) ||
            (tab.id === 'capture' && recording);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={cn(
                'relative flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-colors',
                active ? 'text-vanta-black' : 'text-vanta-silver hover:text-white',
              )}
            >
              {active && (
                <motion.span
                  layoutId="vanta-tab-pill"
                  transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                  className="absolute inset-0 rounded-full bg-vanta-orange"
                />
              )}
              <Icon size={12.5} className="relative z-10" />
              <span className="relative z-10">{tab.label}</span>
              {dot && !active && (
                <span className="relative z-10 h-1.5 w-1.5 rounded-full bg-vanta-orange" />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onTogglePin}
          title={pinned ? 'Unpin capsule' : 'Keep capsule open'}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-full transition-colors',
            pinned
              ? 'bg-vanta-orange-dim text-vanta-orange'
              : 'bg-vanta-matte text-vanta-muted hover:bg-vanta-elevated hover:text-white',
          )}
        >
          <Pin size={12.5} />
        </button>
        <button
          type="button"
          onClick={onToggleSettings}
          title="Settings"
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-full transition-colors',
            showSettings
              ? 'bg-vanta-orange text-vanta-black'
              : 'bg-vanta-matte text-vanta-muted hover:bg-vanta-elevated hover:text-white',
          )}
        >
          <Settings size={12.5} />
        </button>
      </div>
    </div>
  );
}
