import {
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  FolderOpen,
  Minimize2,
  Paperclip,
  RefreshCw,
  Wifi,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatBytes } from '@shared/file-utils';
import type { WifiDropFile, WifiDropState } from '@shared/types';
import { cn, formatClock } from '../lib/utils';

const DEFAULT_WIFI: WifiDropState = {
  active: false,
  connected: false,
  mode: 'duplex',
  url: null,
  qrDataUrl: null,
  expiresAt: null,
  files: [],
  lanIp: null,
  port: null,
};

function formatBubbleTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function ProgressRing({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = 12;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - clamped / 100);
  return (
    <span className="relative flex h-[30px] w-[30px] shrink-0 items-center justify-center">
      <svg width="30" height="30" viewBox="0 0 30 30" className="-rotate-90">
        <circle
          cx="15"
          cy="15"
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="2.4"
        />
        <circle
          cx="15"
          cy="15"
          r={r}
          fill="none"
          stroke="#22C55E"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute text-[8px] font-bold text-vanta-orange tabular-nums">
        {clamped}%
      </span>
    </span>
  );
}

export function DropPhoneApp() {
  const [wifiDrop, setWifiDrop] = useState<WifiDropState>(DEFAULT_WIFI);
  const [minimized, setMinimized] = useState(false);
  const [clock, setClock] = useState(() => formatClock(new Date()));
  const [ttlLabel, setTtlLabel] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedBubbleId, setCopiedBubbleId] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [draft, setDraft] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [previewItem, setPreviewItem] = useState<WifiDropFile | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void window.vantaDrop.getState().then(setWifiDrop);
    const unsubWifi = window.vantaDrop.onWifiUpdate(setWifiDrop);
    const unsubMin = window.vantaDrop.onMinimizeState(setMinimized);
    const clockId = setInterval(() => setClock(formatClock(new Date())), 15_000);
    return () => {
      unsubWifi();
      unsubMin();
      clearInterval(clockId);
    };
  }, []);

  useEffect(() => {
    if (!wifiDrop.active || !wifiDrop.expiresAt) {
      setTtlLabel('');
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.floor((wifiDrop.expiresAt! - Date.now()) / 1000));
      const m = Math.floor(rem / 60);
      const s = (rem % 60).toString().padStart(2, '0');
      setTtlLabel(`${m}:${s}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [wifiDrop.active, wifiDrop.expiresAt]);

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [wifiDrop.files.length, wifiDrop.connected, showQr, minimized]);

  // Global file drag-and-drop for both iPhone mockup & minimized round bubble
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      setIsDragOver(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.relatedTarget === null) setIsDragOver(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      const paths = files
        .map((f) => window.vantaDrop.getPathForFile(f))
        .filter((p) => p.length > 0);
      if (paths.length > 0) {
        void window.vantaDrop.sendFiles(paths).then(setWifiDrop);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  const startWindowDrag = useCallback((e: React.PointerEvent, onTap?: () => void) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const startScreenX = e.screenX;
    const startScreenY = e.screenY;
    let moved = 0;
    let cancelled = false;
    let startWinPos: [number, number] | null = null;

    void window.vantaDrop.getPosition().then((pos) => {
      if (!cancelled) startWinPos = pos;
    });

    const onMove = (ev: PointerEvent) => {
      const dx = ev.screenX - startScreenX;
      const dy = ev.screenY - startScreenY;
      moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
      if (startWinPos && moved >= 3) {
        window.vantaDrop.setPosition(startWinPos[0] + dx, startWinPos[1] + dy);
      }
    };

    const onUp = () => {
      cancelled = true;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved < 5 && onTap) {
        onTap();
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, []);

  const copyLink = async () => {
    if (!wifiDrop.url) return;
    await window.vantaDrop.copyText(wifiDrop.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const handleAttachFiles = async () => {
    const paths = await window.vantaDrop.pickFiles();
    if (paths.length === 0) return;
    const next = await window.vantaDrop.sendFiles(paths);
    setWifiDrop(next);
  };

  const handleSendText = async () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    const next = await window.vantaDrop.sendText(text);
    setWifiDrop(next);
  };

  const handleCopyText = async (id: string, text: string) => {
    await window.vantaDrop.copyText(text);
    setCopiedBubbleId(id);
    setTimeout(() => setCopiedBubbleId((prev) => (prev === id ? null : prev)), 1200);
  };

  // Minimized floating draggable round bubble
  if (minimized) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-transparent">
        <div
          onPointerDown={(e) =>
            startWindowDrag(e, () => {
              void window.vantaDrop.setMinimized(false);
            })
          }
          title="Drag or click to open phone"
          className={cn(
            'relative flex h-[58px] w-[58px] cursor-grab items-center justify-center rounded-full transition-colors active:cursor-grabbing',
            isDragOver ? 'bg-[#0A2416]' : 'bg-[#080808]',
          )}
        >
          <div className="flex h-[50px] w-[50px] flex-col items-center justify-center rounded-full bg-[#121212]">
            <Wifi size={18} className="text-vanta-orange" />
            <span className="mt-0.5 text-[8.5px] font-bold tracking-wider text-vanta-silver tabular-nums">
              {wifiDrop.files.length > 0
                ? wifiDrop.files.length
                : wifiDrop.connected
                  ? 'LIVE'
                  : 'QR'}
            </span>
          </div>

          <span
            className={cn(
              'absolute top-1 left-1 h-2.5 w-2.5 rounded-full bg-vanta-orange',
              !wifiDrop.connected && 'animate-pulse',
            )}
          />

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              void window.vantaDrop.stopAndClose();
            }}
            title="Stop Drop"
            className="absolute -top-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#0A2416] text-vanta-orange hover:bg-vanta-orange hover:text-vanta-black"
          >
            <X size={10} strokeWidth={2.6} />
          </button>
        </div>
      </div>
    );
  }

  const showingQrScreen = !wifiDrop.connected || showQr;

  return (
    <div className="relative flex h-full w-full items-center justify-center bg-transparent px-[3px] select-none">
      {/* Outer Titanium Frame (iPhone 18 Design) */}
      <div
        style={{
          boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.5), inset 0 0 0 1px rgba(255,255,255,0.2)',
        }}
        className="relative flex h-full w-full flex-col rounded-[52px] bg-gradient-to-br from-[#d7c4b7] via-[#918175] to-[#4a423b] p-[6px]"
      >
        {/* Physical Hardware Buttons (Titanium Style) */}
        <div
          style={{
            boxShadow:
              'inset 1px 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(255,255,255,0.16)',
          }}
          className="pointer-events-none absolute top-[95px] -left-[3px] h-[24px] w-[3px] rounded-l-md bg-gradient-to-b from-[#a69689] to-[#4a423b]"
        />
        <div
          style={{
            boxShadow:
              'inset 1px 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(255,255,255,0.16)',
          }}
          className="pointer-events-none absolute top-[140px] -left-[3px] h-[45px] w-[3px] rounded-l-md bg-gradient-to-b from-[#a69689] to-[#4a423b]"
        />
        <div
          style={{
            boxShadow:
              'inset 1px 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(255,255,255,0.16)',
          }}
          className="pointer-events-none absolute top-[195px] -left-[3px] h-[45px] w-[3px] rounded-l-md bg-gradient-to-b from-[#a69689] to-[#4a423b]"
        />
        <div
          style={{
            boxShadow:
              'inset -1px 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(255,255,255,0.16)',
          }}
          className="pointer-events-none absolute top-[160px] -right-[3px] h-[60px] w-[3px] rounded-r-md bg-gradient-to-b from-[#a69689] to-[#4a423b]"
        />

        {/* Antenna Bands */}
        <div className="pointer-events-none absolute top-0 left-[22%] h-[6px] w-[3px] bg-[#3a332d] opacity-80" />
        <div className="pointer-events-none absolute top-0 right-[22%] h-[6px] w-[3px] bg-[#3a332d] opacity-80" />
        <div className="pointer-events-none absolute bottom-0 left-[22%] h-[6px] w-[3px] bg-[#3a332d] opacity-80" />
        <div className="pointer-events-none absolute bottom-0 right-[22%] h-[6px] w-[3px] bg-[#3a332d] opacity-80" />

        {/* Screen Frame (Inner Bezel) */}
        <div
          style={{ boxShadow: 'inset 0 0 12px rgba(0,0,0,0.9)' }}
          className="relative flex h-full w-full flex-col overflow-hidden rounded-[46px] bg-black p-[3px]"
        >
          {/* OLED Screen */}
          <div
            className={cn(
              'relative flex h-full w-full flex-col overflow-hidden rounded-[43px] transition-colors',
              isDragOver ? 'bg-[#05120B]' : 'bg-[#050505]',
            )}
          >
            {/* Top Status Bar with System Time and Realistic Dynamic Island */}
            <div className="relative z-40 flex h-[46px] w-full shrink-0 items-center justify-between px-5 select-none">
              {/* Left: System Time */}
              <div className="mt-0.5 shrink-0 text-[13px] font-semibold tracking-wide text-white tabular-nums">
                {clock}
              </div>

              {/* Center: Realistic Dynamic Island (Drag Handle) */}
              <div
                onPointerDown={(e) => startWindowDrag(e)}
                title="Hold and drag via Dynamic Island"
                style={{
                  boxShadow:
                    '0 0 0 1px rgba(255,255,255,0.16), inset 0 -2px 4px rgba(255,255,255,0.15), 0 2px 4px rgba(0,0,0,0.35)',
                }}
                className="absolute top-[11px] left-1/2 z-50 flex h-[26px] w-[94px] -translate-x-1/2 cursor-move items-center justify-between rounded-full bg-black px-2 transition-transform hover:scale-[1.02]"
              >
                {/* Front Camera Lens with Glass Reflection */}
                <div
                  style={{ boxShadow: 'inset 0 0 0 1px #1b1b2a' }}
                  className="relative ml-0.5 flex h-[12px] w-[12px] items-center justify-center rounded-full bg-[#080812]"
                >
                  <div
                    style={{ boxShadow: 'inset 0 0 0 1px #0d0d1e' }}
                    className="flex h-[6px] w-[6px] items-center justify-center rounded-full bg-[#03030a]"
                  >
                    <div className="h-[2px] w-[2px] rounded-full bg-[#3b82f6]/60" />
                  </div>
                  <div className="absolute top-[1px] right-[2px] h-[2.5px] w-[2.5px] rounded-full bg-white/30" />
                </div>

                {/* TrueDepth Sensor / Dot Projector */}
                <div
                  style={{ boxShadow: 'inset 0 0 0 1px #181826' }}
                  className="relative mr-0.5 flex h-[11px] w-[11px] items-center justify-center rounded-full bg-[#0a0a14]"
                >
                  <div className="h-[5px] w-[5px] rounded-full bg-[#04040a]" />
                  <div className="absolute bottom-[2px] left-[2px] h-[2px] w-[2px] rounded-full bg-red-500/20 blur-[0.5px]" />
                </div>
              </div>

              {/* Right: Quick Actions Pill */}
              <div
                style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.14)' }}
                className="flex items-center gap-0.5 rounded-full bg-[#121212] p-[2px]"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (wifiDrop.connected) setShowQr((s) => !s);
                  }}
                  title={showQr ? 'Back to chat' : 'Show QR'}
                  className="flex h-5 w-5 items-center justify-center rounded-full text-vanta-silver transition-colors hover:bg-[#222222] hover:text-white"
                >
                  <RefreshCw size={10} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={() => void window.vantaDrop.setMinimized(true)}
                  title="Minimize to bubble"
                  className="flex h-5 w-5 items-center justify-center rounded-full text-vanta-silver transition-colors hover:bg-[#222222] hover:text-white"
                >
                  <Minimize2 size={10} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={() => void window.vantaDrop.stopAndClose()}
                  title="Stop Drop & Close"
                  className="flex h-5 w-5 items-center justify-center rounded-full text-vanta-silver transition-colors hover:bg-[#0A2416] hover:text-red-400"
                >
                  <X size={11} strokeWidth={2.3} />
                </button>
              </div>
            </div>

            {/* Screen Body */}
            {showingQrScreen ? (
              <div className="flex flex-1 flex-col items-center justify-between px-4 pt-3 pb-2">
                <div className="text-center">
                  <div className="text-[14px] font-bold text-white">doda-vanta Drop</div>
                  <div className="mt-0.5 text-[11px] font-medium text-vanta-orange">
                    {wifiDrop.connected ? 'Phone connected' : 'Scan QR with phone'}
                  </div>
                </div>

                <div className="flex flex-col items-center gap-2.5">
                  <div className="flex items-center justify-center rounded-2xl bg-[#0F0F0F] p-2.5">
                    {wifiDrop.qrDataUrl ? (
                      <img
                        src={wifiDrop.qrDataUrl}
                        alt="Drop QR"
                        className="h-[184px] w-[184px] rounded-xl"
                      />
                    ) : (
                      <Wifi size={36} className="text-vanta-orange" />
                    )}
                  </div>

                  <div className="text-center text-[10.5px] text-vanta-silver tabular-nums">
                    {wifiDrop.lanIp ? `${wifiDrop.lanIp}:${wifiDrop.port}` : 'Starting server...'}
                    {ttlLabel ? ` · ${ttlLabel}` : ''}
                  </div>
                </div>

                <div className="flex w-full flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => void copyLink()}
                    className={cn(
                      'flex w-full items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition-colors',
                      copied
                        ? 'bg-vanta-orange text-vanta-black'
                        : 'bg-[#161616] text-white hover:bg-[#222222]',
                    )}
                  >
                    <Copy size={11} /> {copied ? 'Copied!' : 'Copy Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void window.vantaDrop.stopAndClose()}
                    className="flex w-full items-center justify-center gap-1 rounded-xl bg-[#0A2416] py-2 text-[11px] font-semibold text-vanta-orange hover:bg-vanta-orange hover:text-vanta-black"
                  >
                    <X size={11} /> Stop
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col">
                {/* WhatsApp bidirectional chat feed */}
                <div
                  ref={feedRef}
                  className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-2.5 py-2.5 vanta-scroll"
                >
                  {wifiDrop.files.length === 0 ? (
                    <div className="m-auto text-center text-[11px] text-vanta-muted">
                      Drop any file here or send a message below
                    </div>
                  ) : (
                    wifiDrop.files.map((item) => {
                      const isSent = item.direction === 'send';
                      const isText = item.kind === 'text';
                      const extLabel = (item.ext ?? '').replace('.', '').toUpperCase() || 'FILE';
                      return (
                        <div
                          key={item.id}
                          className={cn('flex w-full', isSent ? 'justify-end' : 'justify-start')}
                        >
                          <div
                            className={cn(
                              'flex max-w-[84%] flex-col gap-1 rounded-2xl px-2.5 py-1.5',
                              isSent
                                ? 'rounded-br-sm bg-[#0A2416] text-white'
                                : 'rounded-bl-sm bg-[#141414] text-white',
                            )}
                          >
                            {isText ? (
                              <button
                                type="button"
                                onClick={() => void handleCopyText(item.id, item.text ?? item.name)}
                                className="selectable text-left text-[11.5px] leading-snug break-words text-white whitespace-pre-wrap"
                                title="Click to copy"
                              >
                                {item.text ?? item.name}
                              </button>
                            ) : (
                              <>
                                {item.previewDataUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewItem(item)}
                                    className="overflow-hidden rounded-xl bg-black"
                                    title="Click to preview"
                                  >
                                    <img
                                      src={item.previewDataUrl}
                                      alt={item.name}
                                      className="max-h-[120px] w-full object-cover"
                                    />
                                  </button>
                                )}

                                {item.previewText && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewItem(item)}
                                    className="max-h-[64px] overflow-hidden rounded-xl bg-black/60 px-2 py-1 text-left text-[10px] leading-snug text-vanta-silver whitespace-pre-wrap"
                                    title="Click to preview"
                                  >
                                    {item.previewText}
                                  </button>
                                )}

                                <div className="flex items-center justify-between gap-1.5">
                                  {item.status === 'transferring' ? (
                                    <div className="flex min-w-0 flex-1 items-center gap-2">
                                      <ProgressRing percent={item.progress ?? 0} />
                                      <div className="min-w-0 flex-1">
                                        <div className="truncate text-[11px] font-semibold text-white">
                                          {item.name}
                                        </div>
                                        <div className="text-[9.5px] text-vanta-orange tabular-nums">
                                          {formatBytes(item.transferredBytes ?? 0)}
                                          {item.size > 0 ? ` / ${formatBytes(item.size)}` : ''}
                                        </div>
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          item.previewDataUrl || item.previewText
                                            ? setPreviewItem(item)
                                            : item.path && void window.vantaDrop.openPath(item.path)
                                        }
                                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                                      >
                                        <span
                                          className={cn(
                                            'shrink-0 rounded px-1 py-0.5 text-[8.5px] font-bold text-vanta-orange',
                                            isSent ? 'bg-[#103823]' : 'bg-[#202020]',
                                          )}
                                        >
                                          {extLabel}
                                        </span>
                                        <span className="truncate text-[11px] font-semibold text-white">
                                          {item.name}
                                        </span>
                                      </button>
                                      <span className="shrink-0 text-[9.5px] font-semibold text-vanta-orange tabular-nums">
                                        {formatBytes(item.size)}
                                      </span>
                                      {item.path && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void window.vantaDrop.revealPath(item.path)
                                          }
                                          title="Show in folder"
                                          className="shrink-0 text-vanta-muted hover:text-white"
                                        >
                                          <FolderOpen size={10.5} />
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                                {item.status === 'transferring' && (
                                  <div className="mt-0.5 h-[3px] w-full overflow-hidden rounded-full bg-white/10">
                                    <div
                                      className="h-full rounded-full bg-vanta-orange transition-all duration-150"
                                      style={{ width: `${Math.max(2, item.progress ?? 0)}%` }}
                                    />
                                  </div>
                                )}
                              </>
                            )}

                            <div className="flex items-center justify-end gap-1">
                              {isText && copiedBubbleId === item.id && (
                                <Check size={9} className="text-vanta-orange" />
                              )}
                              <span
                                className={cn(
                                  'text-[9px] tabular-nums',
                                  isSent ? 'text-[#6EC896]' : 'text-vanta-muted',
                                )}
                              >
                                {formatBubbleTime(item.timestamp)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Bottom WhatsApp composer bar */}
                <div className="flex shrink-0 items-center gap-1.5 bg-[#0B0B0B] px-2.5 py-2">
                  <button
                    type="button"
                    onClick={() => void handleAttachFiles()}
                    title="Send any file"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#181818] text-vanta-silver hover:bg-[#242424] hover:text-white"
                  >
                    <Paperclip size={14} />
                  </button>
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSendText();
                      }
                    }}
                    placeholder="Message or drop file..."
                    className="h-8 min-w-0 flex-1 rounded-full bg-[#141414] px-3 text-[11.5px] text-white placeholder:text-vanta-muted"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSendText()}
                    title="Send"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-vanta-orange text-vanta-black hover:opacity-90"
                  >
                    <ArrowUp size={15} strokeWidth={2.5} />
                  </button>
                </div>
              </div>
            )}

            {/* Home indicator */}
            <div className="flex shrink-0 justify-center bg-[#050505] pt-1 pb-2">
              <div className="h-[4px] w-[125px] rounded-full bg-white/25" />
            </div>

            {/* In-screen preview lightbox */}
            {previewItem && (
              <div className="absolute inset-0 z-30 flex flex-col justify-between rounded-[36px] bg-[#050505]/96 p-3.5 pt-10">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-bold text-white">
                      {previewItem.name}
                    </div>
                    <div className="text-[10px] text-vanta-muted tabular-nums">
                      {formatBytes(previewItem.size)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A1A1A] text-vanta-silver hover:text-white"
                  >
                    <X size={13} />
                  </button>
                </div>

                <div className="my-2 flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[#0D0D0D] p-2">
                  {previewItem.previewDataUrl ? (
                    <img
                      src={previewItem.previewDataUrl}
                      alt={previewItem.name}
                      className="max-h-full max-w-full rounded-xl object-contain"
                    />
                  ) : (
                    <div className="selectable h-full w-full overflow-y-auto text-[11px] leading-relaxed text-vanta-silver whitespace-pre-wrap vanta-scroll">
                      {previewItem.previewText}
                    </div>
                  )}
                </div>

                {previewItem.path && (
                  <div className="flex items-center gap-2 pb-2">
                    <button
                      type="button"
                      onClick={() => void window.vantaDrop.openPath(previewItem.path)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-vanta-orange py-2 text-[11px] font-bold text-vanta-black"
                    >
                      <ExternalLink size={11} /> Open
                    </button>
                    <button
                      type="button"
                      onClick={() => void window.vantaDrop.revealPath(previewItem.path)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#1A1A1A] py-2 text-[11px] font-semibold text-white"
                    >
                      <FolderOpen size={11} /> Folder
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
