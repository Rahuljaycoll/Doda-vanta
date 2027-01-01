import {
  Braces,
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  Pin,
  QrCode,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { ClipboardEntry } from '@shared/types';
import { cn, formatRelativeTime } from '../lib/utils';

interface ClipboardPanelProps {
  entries: ClipboardEntry[];
  onUpdate: (entries: ClipboardEntry[]) => void;
}

export function ClipboardPanel({ entries, onUpdate }: ClipboardPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrImage, setQrImage] = useState<string | null>(null);

  const copy = async (id: string, text: string) => {
    await window.vanta.copyText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1200);
  };

  const togglePin = async (id: string) => {
    const next = await window.vanta.pinClipboard(id);
    onUpdate(next);
  };

  const remove = async (id: string) => {
    const next = await window.vanta.removeClipboard(id);
    onUpdate(next);
  };

  const clear = async () => {
    const next = await window.vanta.clearClipboard();
    onUpdate(next);
  };

  const showQr = async (text: string) => {
    const dataUrl = await window.vanta.generateQr(text);
    setQrImage(dataUrl);
  };

  return (
    <div className="relative flex flex-col gap-2 px-3 pb-3.5">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-semibold text-vanta-muted">
          Smart Clipboard · {entries.length}/20
        </span>
        {entries.some((e) => !e.pinned) && (
          <button
            type="button"
            onClick={() => void clear()}
            className="text-[10.5px] font-semibold text-vanta-muted transition-colors hover:text-vanta-orange"
          >
            Clear unpinned
          </button>
        )}
      </div>

      <div className="flex max-h-[210px] flex-col gap-1.5 overflow-y-auto pr-0.5 vanta-scroll">
        {entries.length === 0 ? (
          <div className="rounded-2xl bg-vanta-matte px-4 py-6 text-center text-[12px] text-vanta-muted">
            Copy any link, OTP, color hex, JSON, or error — smart actions appear here.
          </div>
        ) : (
          entries.map((item) => {
            const { meta } = item;
            return (
              <div
                key={item.id}
                className="flex flex-col gap-1.5 rounded-xl bg-vanta-matte p-2.5 transition-colors hover:bg-vanta-surface"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    {meta.kind === 'hex' && meta.hexColor && (
                      <span
                        className="h-5 w-5 shrink-0 rounded-md"
                        style={{ backgroundColor: meta.hexColor }}
                      />
                    )}
                    {meta.kind === 'otp' && (
                      <KeyRound size={13} className="shrink-0 text-vanta-orange" />
                    )}
                    {meta.kind === 'json' && (
                      <Braces size={13} className="shrink-0 text-vanta-orange" />
                    )}
                    {(meta.kind === 'url' || meta.kind === 'video-url') && (
                      <Link2 size={13} className="shrink-0 text-vanta-orange" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11.5px] text-white">
                        {item.text.replace(/\s+/g, ' ')}
                      </div>
                      {meta.kind === 'error' && meta.errorTitle && (
                        <div className="truncate text-[10px] font-medium text-vanta-orange">
                          {meta.errorTitle} — {meta.errorExplainHi}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <span className="mr-0.5 text-[9.5px] text-vanta-muted tabular-nums">
                      {formatRelativeTime(item.timestamp)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void togglePin(item.id)}
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-lg transition-colors',
                        item.pinned
                          ? 'bg-vanta-orange-dim text-vanta-orange'
                          : 'bg-vanta-elevated text-vanta-muted hover:text-white',
                      )}
                    >
                      <Pin size={10.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void copy(item.id, item.text)}
                      className="flex h-6 w-6 items-center justify-center rounded-lg bg-vanta-elevated text-white hover:bg-vanta-orange hover:text-vanta-black"
                    >
                      {copiedId === item.id ? <Check size={11} /> : <Copy size={10.5} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(item.id)}
                      className="flex h-6 w-6 items-center justify-center rounded-lg bg-vanta-elevated text-vanta-muted hover:text-vanta-orange"
                    >
                      <Trash2 size={10.5} />
                    </button>
                  </div>
                </div>

                {/* Smart context action chips */}
                <div className="flex flex-wrap items-center gap-1">
                  {meta.kind === 'otp' && meta.otpCode && (
                    <button
                      type="button"
                      onClick={() => void copy(`${item.id}-otp`, meta.otpCode!)}
                      className="rounded-full bg-vanta-orange px-2.5 py-0.5 text-[10px] font-bold text-vanta-black"
                    >
                      Copy OTP {meta.otpCode}
                    </button>
                  )}

                  {meta.kind === 'hex' && meta.rgb && meta.hsl && (
                    <>
                      <button
                        type="button"
                        onClick={() => void copy(`${item.id}-rgb`, meta.rgb!)}
                        className="rounded-full bg-vanta-elevated px-2 py-0.5 text-[10px] font-medium text-vanta-silver hover:text-white"
                      >
                        {meta.rgb}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copy(`${item.id}-hsl`, meta.hsl!)}
                        className="rounded-full bg-vanta-elevated px-2 py-0.5 text-[10px] font-medium text-vanta-silver hover:text-white"
                      >
                        {meta.hsl}
                      </button>
                    </>
                  )}

                  {meta.kind === 'json' && meta.prettyJson && (
                    <>
                      <button
                        type="button"
                        onClick={() => void copy(`${item.id}-pretty`, meta.prettyJson!)}
                        className="rounded-full bg-vanta-orange-dim px-2 py-0.5 text-[10px] font-semibold text-vanta-orange"
                      >
                        Prettify
                      </button>
                      <button
                        type="button"
                        onClick={() => void copy(`${item.id}-min`, meta.minifiedJson ?? item.text)}
                        className="rounded-full bg-vanta-elevated px-2 py-0.5 text-[10px] font-medium text-vanta-silver hover:text-white"
                      >
                        Minify
                      </button>
                    </>
                  )}

                  {(meta.kind === 'url' || meta.kind === 'video-url') && (
                    <>
                      {meta.cleanedUrl && (meta.removedParams ?? 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => void copy(`${item.id}-clean`, meta.cleanedUrl!)}
                          className="rounded-full bg-vanta-orange px-2 py-0.5 text-[10px] font-bold text-vanta-black"
                        >
                          Clean URL (-{meta.removedParams})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void window.vanta.openUrl(meta.cleanedUrl ?? item.text)}
                        className="flex items-center gap-1 rounded-full bg-vanta-elevated px-2 py-0.5 text-[10px] font-medium text-white"
                      >
                        <ExternalLink size={9.5} /> Open
                      </button>
                      <button
                        type="button"
                        onClick={() => void showQr(meta.cleanedUrl ?? item.text)}
                        className="flex items-center gap-1 rounded-full bg-vanta-elevated px-2 py-0.5 text-[10px] font-medium text-vanta-silver hover:text-white"
                      >
                        <QrCode size={9.5} /> QR
                      </button>
                      {meta.kind === 'video-url' && (
                        <button
                          type="button"
                          onClick={() =>
                            void copy(
                              `${item.id}-yt`,
                              `yt-dlp -f "bestvideo+bestaudio/best" "${meta.cleanedUrl ?? item.text}"`,
                            )
                          }
                          className="rounded-full bg-vanta-orange-dim px-2 py-0.5 text-[10px] font-semibold text-vanta-orange"
                        >
                          Copy yt-dlp cmd
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Inline QR preview card */}
      {qrImage && (
        <div className="absolute inset-x-3 bottom-3.5 z-20 flex items-center justify-between rounded-2xl bg-vanta-elevated p-3 shadow-capsule">
          <div className="flex items-center gap-3">
            <img src={qrImage} alt="Clipboard QR" className="h-20 w-20 rounded-xl" />
            <div>
              <div className="text-[12px] font-bold text-white">Scan with phone</div>
              <div className="text-[10.5px] text-vanta-muted">Instant link transfer</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setQrImage(null)}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-vanta-matte text-white hover:bg-vanta-orange hover:text-vanta-black"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
