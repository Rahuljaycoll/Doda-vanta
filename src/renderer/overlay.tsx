import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { OverlayInitData } from '../preload/overlay';
import './styles/globals.css';

function OverlayApp() {
  const [init, setInit] = useState<OverlayInitData | null>(null);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [current, setCurrent] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const off = window.vantaOverlay.onInit((data) => setInit(data));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        window.vantaOverlay.cancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      off();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const rect =
    start && current
      ? {
          x: Math.min(start.x, current.x),
          y: Math.min(start.y, current.y),
          width: Math.abs(current.x - start.x),
          height: Math.abs(current.y - start.y),
        }
      : null;

  return (
    <div
      className="fixed inset-0 cursor-crosshair select-none"
      style={{ backgroundColor: 'rgba(5, 5, 5, 0.36)' }}
      onMouseDown={(e) => {
        if (e.button === 2) {
          window.vantaOverlay.cancel();
          return;
        }
        setStart({ x: e.clientX, y: e.clientY });
        setCurrent({ x: e.clientX, y: e.clientY });
      }}
      onMouseMove={(e) => {
        if (!start) return;
        setCurrent({ x: e.clientX, y: e.clientY });
      }}
      onMouseUp={() => {
        if (!rect || !init || rect.width < 16 || rect.height < 16) {
          window.vantaOverlay.cancel();
          return;
        }
        window.vantaOverlay.submitSelection({
          ...rect,
          displayBounds: init.displayBounds,
          scaleFactor: init.scaleFactor,
        });
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        window.vantaOverlay.cancel();
      }}
    >
      {/* Top center floating matte label */}
      <div className="pointer-events-none fixed top-5 left-1/2 -translate-x-1/2 rounded-full bg-vanta-black px-5 py-2 text-[12px] font-semibold text-white shadow-capsule">
        <span className="mr-2 inline-block h-2 w-2 rounded-full bg-vanta-orange" />
        {init?.label ?? 'Drag to select area'}
        <span className="ml-2 text-vanta-muted">Esc to cancel</span>
      </div>

      {/* Zero-border translucent matte cutout selection */}
      {rect && (
        <div
          className="pointer-events-none fixed"
          style={{
            left: rect.x,
            top: rect.y,
            width: rect.width,
            height: rect.height,
            backgroundColor: 'rgba(34, 197, 94, 0.12)',
            boxShadow: '0 0 0 9999px rgba(5, 5, 5, 0.38)',
          }}
        >
          <span className="absolute -bottom-7 left-0 rounded-full bg-vanta-black px-2.5 py-0.5 text-[10px] font-bold text-vanta-orange tabular-nums">
            {Math.round(rect.width)} × {Math.round(rect.height)}
          </span>
        </div>
      )}
    </div>
  );
}

const el = document.getElementById('overlay-root');
if (el) {
  createRoot(el).render(
    <StrictMode>
      <OverlayApp />
    </StrictMode>,
  );
}
