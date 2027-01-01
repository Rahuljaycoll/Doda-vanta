import { Smartphone } from 'lucide-react';
import type { WifiDropState } from '@shared/types';

interface WifiDropPanelProps {
  wifiDrop: WifiDropState;
  onUpdate: (state: WifiDropState) => void;
  onRequestCollapse?: () => void;
}

export function WifiDropPanel({ wifiDrop, onUpdate, onRequestCollapse }: WifiDropPanelProps) {
  const startSession = async () => {
    const next = await window.vanta.wifiStart('duplex', [], 10);
    onUpdate(next);
    if (next.active) {
      await window.vanta.openDropWindow();
      onRequestCollapse?.();
    }
  };

  return (
    <div className="flex flex-col gap-2 px-3 pb-3.5">
      {!wifiDrop.active ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-vanta-matte py-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-vanta-orange-dim text-vanta-orange">
            <Smartphone size={20} />
          </div>
          <div className="text-center">
            <div className="text-[13px] font-bold text-white">Wi-Fi Drop</div>
            <div className="mt-0.5 text-[11px] text-vanta-muted">
              Launch floating iPhone mockup with QR & live WhatsApp drop
            </div>
          </div>
          <button
            type="button"
            onClick={() => void startSession()}
            className="rounded-full bg-vanta-orange px-6 py-1.5 text-[11.5px] font-bold text-vanta-black transition-opacity hover:opacity-90"
          >
            Start Drop
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-vanta-matte py-7">
          <span className="h-2 w-2 animate-pulse rounded-full bg-vanta-orange" />
          <span className="text-[12.5px] font-semibold text-white">Drop running</span>
        </div>
      )}

      {wifiDrop.error && (
        <div className="rounded-xl bg-vanta-orange-dim px-3 py-2 text-[11px] font-semibold text-vanta-orange">
          {wifiDrop.error}
        </div>
      )}
    </div>
  );
}
