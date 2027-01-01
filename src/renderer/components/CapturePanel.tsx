import { Copy, Disc, FolderOpen, Languages, ScanText, StopCircle, Video } from 'lucide-react';
import { useState } from 'react';
import type { OcrResult, RecorderState, ToolAvailability } from '@shared/types';
import { cn } from '../lib/utils';

interface CapturePanelProps {
  ocrResult: OcrResult | null;
  ocrBusy: boolean;
  recorder: RecorderState;
  tools: ToolAvailability;
}

export function CapturePanel({ ocrResult, ocrBusy, recorder, tools }: CapturePanelProps) {
  const [translated, setTranslated] = useState<string | null>(null);
  const [transMsg, setTransMsg] = useState<string | null>(null);
  const [lang, setLang] = useState<'hi' | 'en'>('hi');

  const handleTranslate = async (target: 'hi' | 'en') => {
    if (!ocrResult?.text) return;
    setLang(target);
    setTransMsg('Translating...');
    const res = await window.vanta.translateText(ocrResult.text, target);
    if (res.ok) {
      setTranslated(res.text);
      setTransMsg(null);
    } else {
      setTransMsg(res.message ?? 'Offline');
    }
  };

  return (
    <div className="flex flex-col gap-2.5 px-3 pb-3.5">
      {/* Capture triggers */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => void window.vanta.launchCapture('ocr')}
          className="flex flex-col items-start gap-1.5 rounded-2xl bg-vanta-matte p-3 text-left transition-colors hover:bg-vanta-elevated active:scale-95"
        >
          <ScanText size={16} className="text-vanta-orange" />
          <div>
            <div className="text-[12px] font-bold text-white">Screen OCR</div>
            <div className="text-[10px] text-vanta-muted">Offline WinRT</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            recorder.recording
              ? void window.vanta.stopRecord()
              : void window.vanta.launchCapture('record-gif')
          }
          className={cn(
            'flex flex-col items-start gap-1.5 rounded-2xl p-3 text-left transition-colors active:scale-95',
            recorder.recording
              ? 'bg-vanta-orange text-vanta-black'
              : 'bg-vanta-matte hover:bg-vanta-elevated',
          )}
        >
          {recorder.recording ? (
            <StopCircle size={16} />
          ) : (
            <Disc size={16} className="text-vanta-orange" />
          )}
          <div>
            <div className="text-[12px] font-bold">
              {recorder.recording ? 'Stop Recording' : 'Record GIF'}
            </div>
            <div
              className={cn(
                'text-[10px]',
                recorder.recording ? 'text-vanta-black/75' : 'text-vanta-muted',
              )}
            >
              Ctrl+V ready
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            recorder.recording
              ? void window.vanta.stopRecord()
              : void window.vanta.launchCapture('record-mp4')
          }
          className="flex flex-col items-start gap-1.5 rounded-2xl bg-vanta-matte p-3 text-left transition-colors hover:bg-vanta-elevated active:scale-95"
        >
          <Video size={16} className="text-white" />
          <div>
            <div className="text-[12px] font-bold text-white">Record MP4</div>
            <div className="text-[10px] text-vanta-muted">30 FPS crop</div>
          </div>
        </button>
      </div>

      {/* Recorder status / output */}
      {recorder.lastMessage && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-vanta-matte px-3 py-2 text-[11px]">
          <span className="truncate font-semibold text-vanta-orange">{recorder.lastMessage}</span>
          {recorder.outputPath && (
            <button
              type="button"
              onClick={() => void window.vanta.revealPath(recorder.outputPath as string)}
              className="flex shrink-0 items-center gap-1 rounded-full bg-vanta-orange px-2 py-0.5 text-[10px] font-bold text-vanta-black"
            >
              <FolderOpen size={10} /> Open
            </button>
          )}
        </div>
      )}

      {/* Missing ffmpeg hint */}
      {!tools.ffmpeg && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-vanta-orange-dim px-3 py-2 text-[10.5px] text-vanta-orange">
          <span>Recording & video compress need ffmpeg</span>
          <button
            type="button"
            onClick={() => void window.vanta.copyText('winget install Gyan.FFmpeg')}
            className="shrink-0 rounded-full bg-vanta-orange px-2 py-0.5 font-bold text-vanta-black"
          >
            Copy winget cmd
          </button>
        </div>
      )}

      {/* OCR output + error helper */}
      {ocrBusy && (
        <div className="rounded-xl bg-vanta-matte px-3 py-3 text-[11.5px] text-vanta-orange">
          Reading screen text offline...
        </div>
      )}

      {ocrResult && !ocrBusy && (
        <div className="flex flex-col gap-2 rounded-2xl bg-vanta-matte p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-white">Extracted Text</span>
            <div className="flex items-center gap-1">
              {ocrResult.text && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleTranslate(lang === 'hi' ? 'en' : 'hi')}
                    className="flex items-center gap-1 rounded-full bg-vanta-surface px-2 py-0.5 text-[10px] font-semibold text-vanta-silver hover:text-white"
                  >
                    <Languages size={10} /> {lang === 'hi' ? 'To Hindi' : 'To English'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void window.vanta.copyText(ocrResult.text)}
                    className="flex items-center gap-1 rounded-full bg-vanta-orange px-2 py-0.5 text-[10px] font-bold text-vanta-black"
                  >
                    <Copy size={10} /> Copy
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="selectable max-h-[68px] overflow-y-auto text-[11px] leading-relaxed text-vanta-silver vanta-scroll">
            {ocrResult.text || ocrResult.message}
          </div>

          {ocrResult.errorExplain && (
            <div className="rounded-xl bg-vanta-orange-dim p-2.5">
              <div className="text-[11px] font-bold text-vanta-orange">
                {ocrResult.errorExplain.title}
              </div>
              <div className="mt-0.5 text-[10.5px] text-white">{ocrResult.errorExplain.hi}</div>
              <div className="mt-1 text-[10px] text-vanta-silver">
                Fix: {ocrResult.errorExplain.fix}
              </div>
            </div>
          )}

          {(translated || transMsg) && (
            <div className="selectable rounded-xl bg-vanta-surface px-2.5 py-2 text-[11px] text-white">
              {transMsg ?? translated}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
