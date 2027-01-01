import { AnimatePresence, motion } from 'framer-motion';
import { Cpu, Gauge, MemoryStick, Shield, X, Zap } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import type { RescueSnapshot } from '@shared/types';

interface RescuePanelProps {
  rescue: RescueSnapshot;
  cpuHistory?: number[];
  ramHistory?: number[];
  gpuHistory?: number[];
  onUpdate: (snap: RescueSnapshot) => void;
}

function getLoadTheme(pct: number): { color: string; tint: string } {
  if (pct >= 80) {
    return { color: '#EF4444', tint: 'rgba(239, 68, 68, 0.16)' };
  }
  if (pct >= 55) {
    return { color: '#EAB308', tint: 'rgba(234, 179, 8, 0.16)' };
  }
  return { color: '#22C55E', tint: 'rgba(34, 197, 94, 0.15)' };
}

interface SparklineProps {
  values: number[];
  accent: string;
}

function Sparkline({ values, accent }: SparklineProps) {
  const gradId = useId();
  const width = 150;
  const height = 42;
  const padY = 4;

  const { linePath, areaPath, lastX, lastY } = useMemo(() => {
    const safe =
      values.length >= 2 ? values : values.length === 1 ? [values[0], values[0]] : [0, 0];
    const stepX = width / Math.max(1, safe.length - 1);
    const pts = safe.map((raw, i) => {
      const v = Math.max(0, Math.min(100, raw));
      const x = i * stepX;
      const y = height - padY - (v / 100) * (height - padY * 2);
      return { x, y };
    });

    let line = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const midX = (prev.x + curr.x) / 2;
      line += ` C ${midX.toFixed(1)} ${prev.y.toFixed(1)}, ${midX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    const area = `${line} L ${last.x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`;
    return { linePath: line, areaPath: area, lastX: last.x, lastY: last.y };
  }, [values]);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-[42px] w-full overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.34" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.0" />
        </linearGradient>
      </defs>

      <line
        x1="0"
        y1={height / 2}
        x2={width}
        y2={height / 2}
        stroke="rgba(255,255,255,0.06)"
        strokeDasharray="3 4"
        strokeWidth="1"
      />

      <motion.path
        d={areaPath}
        fill={`url(#${gradId})`}
        initial={false}
        animate={{ d: areaPath }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      />
      <motion.path
        d={linePath}
        fill="none"
        stroke={accent}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={false}
        animate={{ d: linePath }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      />
      <motion.circle
        cx={lastX}
        cy={lastY}
        r="2.8"
        fill={accent}
        initial={false}
        animate={{ cx: lastX, cy: lastY }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      />
      <motion.circle
        cx={lastX}
        cy={lastY}
        r="6"
        fill={accent}
        opacity="0.22"
        initial={false}
        animate={{ cx: lastX, cy: lastY, scale: [1, 1.25, 1] }}
        transition={{
          cx: { duration: 0.45, ease: 'easeOut' },
          cy: { duration: 0.45, ease: 'easeOut' },
          scale: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' },
        }}
      />
    </svg>
  );
}

export function RescuePanel({
  rescue,
  cpuHistory = [],
  ramHistory = [],
  gpuHistory = [],
}: RescuePanelProps) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const id = setTimeout(() => setFeedback(null), 2800);
    return () => clearTimeout(id);
  }, [feedback]);

  const maxProcMem = useMemo(
    () => Math.max(100, ...rescue.topProcesses.map((p) => p.memoryMB)),
    [rescue.topProcesses],
  );

  const trimRam = async () => {
    setBusy(true);
    const res = await window.vanta.trimMemory();
    setFeedback(res.message);
    setBusy(false);
  };

  const kill = async (pid: number) => {
    setBusy(true);
    const res = await window.vanta.killProcess(pid);
    setFeedback(res.message);
    setBusy(false);
  };

  const cpuTheme = getLoadTheme(rescue.cpuPercent);
  const ramTheme = getLoadTheme(rescue.ramPercent);
  const gpuPct = rescue.gpuPercent ?? 0;
  const gpuTheme = getLoadTheme(gpuPct);

  const metrics = [
    {
      key: 'cpu',
      label: 'CPU',
      value: rescue.cpuPercent,
      sub: undefined as string | undefined,
      history: cpuHistory.length > 0 ? cpuHistory : [rescue.cpuPercent],
      theme: cpuTheme,
      Icon: Cpu,
    },
    {
      key: 'ram',
      label: 'RAM',
      value: rescue.ramPercent,
      sub: `${rescue.ramUsedGB}/${rescue.ramTotalGB}G`,
      history: ramHistory.length > 0 ? ramHistory : [rescue.ramPercent],
      theme: ramTheme,
      Icon: MemoryStick,
    },
    {
      key: 'gpu',
      label: 'GPU',
      value: gpuPct,
      sub: undefined as string | undefined,
      history: gpuHistory.length > 0 ? gpuHistory : [gpuPct],
      theme: gpuTheme,
      Icon: Gauge,
    },
  ];

  return (
    <div className="relative flex flex-col gap-2.5 px-3 pb-3">
      {/* Live animated CPU / RAM / GPU graph cards */}
      <div className="grid grid-cols-3 gap-2">
        {metrics.map(({ key, label, value, sub, history, theme, Icon }, i) => (
          <motion.div
            key={key}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: i * 0.04 }}
            className="flex min-w-0 flex-col gap-1 overflow-hidden rounded-2xl bg-vanta-matte px-2.5 pt-2.5 pb-2"
          >
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1">
                <Icon size={11.5} style={{ color: theme.color }} />
                <span className="text-[10.5px] font-semibold text-vanta-silver">{label}</span>
              </div>
              <span className="text-[13.5px] font-bold tabular-nums" style={{ color: theme.color }}>
                {value}%
              </span>
            </div>

            {sub && (
              <div className="-mt-0.5 text-right text-[9px] text-vanta-muted tabular-nums">
                {sub}
              </div>
            )}

            <Sparkline values={history} accent={theme.color} />

            <div className="h-1 w-full overflow-hidden rounded-full bg-vanta-elevated">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: theme.color }}
                initial={false}
                animate={{ width: `${Math.min(100, value)}%` }}
                transition={{ type: 'spring', stiffness: 220, damping: 28 }}
              />
            </div>
          </motion.div>
        ))}
      </div>

      {/* Running processes list (scrollbar hidden, X button outside container) */}
      <div className="vanta-no-scrollbar flex max-h-[168px] flex-col gap-1.5 overflow-y-auto pb-11">
        <AnimatePresence initial={false}>
          {rescue.topProcesses.map((proc, idx) => {
            const share = Math.max(6, Math.min(100, (proc.memoryMB / maxProcMem) * 100));
            const procTheme = getLoadTheme(share);
            return (
              <motion.div
                key={proc.pid}
                layout
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.18, delay: Math.min(idx * 0.02, 0.12) }}
                className="flex items-center gap-1.5"
              >
                <div className="relative flex min-w-0 flex-1 items-center justify-between overflow-hidden rounded-xl bg-vanta-matte px-3 py-1.5 text-[11.5px]">
                  <motion.div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0"
                    style={{ backgroundColor: procTheme.tint }}
                    initial={false}
                    animate={{ width: `${share}%` }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                  />

                  <span className="relative z-10 truncate font-semibold text-white">
                    {proc.name}
                  </span>

                  <span
                    className="relative z-10 ml-2 shrink-0 text-[11px] font-semibold tabular-nums"
                    style={{ color: procTheme.color }}
                  >
                    {proc.memoryMB >= 1024
                      ? `${(proc.memoryMB / 1024).toFixed(1)} GB`
                      : `${proc.memoryMB} MB`}
                  </span>
                </div>

                {proc.protected ? (
                  <span
                    title="Protected Windows process"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-vanta-matte text-vanta-muted"
                  >
                    <Shield size={12} />
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void kill(proc.pid)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-vanta-matte text-vanta-muted transition-colors hover:bg-red-500/20 hover:text-red-400 disabled:opacity-50"
                    title="Close app"
                  >
                    <X size={13} strokeWidth={2.3} />
                  </button>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Feedback pill */}
      <div className="pointer-events-none absolute inset-x-0 bottom-12 z-20 flex justify-center">
        <AnimatePresence>
          {feedback && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.16 }}
              className="rounded-full bg-[#141414] px-3 py-1 text-[10.5px] font-semibold whitespace-nowrap text-vanta-orange"
            >
              {feedback}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom-center overlay Optimize / Free RAM button */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center">
        <motion.button
          type="button"
          disabled={busy}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => void trimRam()}
          className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-vanta-orange px-4 py-1.5 text-[11px] font-bold text-vanta-black shadow-capsule transition-opacity hover:opacity-95 disabled:opacity-60"
        >
          <Zap size={12} fill="#050505" /> Optimize
        </motion.button>
      </div>
    </div>
  );
}
