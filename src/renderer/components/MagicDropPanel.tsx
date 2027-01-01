import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowLeftRight,
  Columns2,
  FileArchive,
  FileImage,
  FilePenLine,
  FilePlus2,
  FileSpreadsheet,
  FileStack,
  FileText,
  FileType2,
  FolderOpen,
  Hash,
  Images,
  Maximize2,
  Minimize2,
  Presentation,
  RotateCw,
  Save,
  Scissors,
  ShieldCheck,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { buildOutputFileName, formatBytes } from '@shared/file-utils';
import type { FileActionType, FileMagicResult, FilePickFilter } from '@shared/types';
import { cn } from '../lib/utils';

interface MagicDropPanelProps {
  stagedPaths: string[];
  onSetPaths: (paths: string[]) => void;
  isDragOver: boolean;
}

interface PreviewInfo {
  name: string;
  size: number;
  category: string;
  dataUrl: string | null;
}

interface ToolDef {
  id: FileActionType;
  label: string;
  hint: string;
  formatLabel: string;
  suffix: string;
  ext: string;
  multiple: boolean;
  acceptText: string;
  filters: FilePickFilter[];
  icon: typeof FileImage;
}

const PDF_FILTER: FilePickFilter[] = [{ name: 'PDF Files', extensions: ['pdf'] }];
const IMG_FILTER: FilePickFilter[] = [
  { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tiff', 'avif'] },
];
const WORD_FILTER: FilePickFilter[] = [
  { name: 'Word Documents', extensions: ['docx', 'doc', 'rtf', 'txt', 'odt'] },
];
const EXCEL_FILTER: FilePickFilter[] = [
  { name: 'Excel Files', extensions: ['xlsx', 'xls', 'csv', 'ods'] },
];
const PPT_FILTER: FilePickFilter[] = [
  { name: 'PowerPoint Files', extensions: ['pptx', 'ppt', 'odp'] },
];

const TOOLS: ToolDef[] = [
  // Row 1: Office <-> PDF
  {
    id: 'word-to-pdf',
    label: 'Word → PDF',
    hint: 'Convert Word doc to crisp PDF',
    formatLabel: 'PDF',
    suffix: '-word',
    ext: '.pdf',
    multiple: false,
    acceptText: '.docx, .doc',
    filters: WORD_FILTER,
    icon: FileType2,
  },
  {
    id: 'pdf-to-word',
    label: 'PDF → Word',
    hint: 'Convert PDF to editable .docx',
    formatLabel: 'DOCX',
    suffix: '-word',
    ext: '.docx',
    multiple: false,
    acceptText: '.pdf',
    filters: PDF_FILTER,
    icon: FilePenLine,
  },
  {
    id: 'excel-to-pdf',
    label: 'Excel → PDF',
    hint: 'Fit spreadsheet neatly onto PDF',
    formatLabel: 'PDF',
    suffix: '-excel',
    ext: '.pdf',
    multiple: false,
    acceptText: '.xlsx, .xls, .csv',
    filters: EXCEL_FILTER,
    icon: FileSpreadsheet,
  },
  {
    id: 'pdf-to-excel',
    label: 'PDF → Excel',
    hint: 'Extract PDF tables into .xlsx',
    formatLabel: 'XLSX',
    suffix: '-excel',
    ext: '.xlsx',
    multiple: false,
    acceptText: '.pdf',
    filters: PDF_FILTER,
    icon: Table2,
  },

  // Row 2: PDF Convert & Combine
  {
    id: 'ppt-to-pdf',
    label: 'PPT → PDF',
    hint: 'Convert slides to PDF',
    formatLabel: 'PDF',
    suffix: '-ppt',
    ext: '.pdf',
    multiple: false,
    acceptText: '.pptx, .ppt',
    filters: PPT_FILTER,
    icon: Presentation,
  },
  {
    id: 'pdf-to-images',
    label: 'PDF → PNG',
    hint: 'Export every page as crisp PNG',
    formatLabel: 'PNG ×N',
    suffix: '-p01',
    ext: '.png',
    multiple: false,
    acceptText: '.pdf',
    filters: PDF_FILTER,
    icon: Images,
  },
  {
    id: 'images-to-pdf',
    label: 'Img → PDF',
    hint: 'Bundle images into one PDF',
    formatLabel: 'PDF',
    suffix: '-bundle',
    ext: '.pdf',
    multiple: true,
    acceptText: 'Images',
    filters: IMG_FILTER,
    icon: FilePlus2,
  },
  {
    id: 'pdf-merge',
    label: 'Merge PDF',
    hint: 'Select 2 or more PDFs to join',
    formatLabel: 'PDF',
    suffix: '-merged',
    ext: '.pdf',
    multiple: true,
    acceptText: '2+ .pdf',
    filters: PDF_FILTER,
    icon: FileStack,
  },

  // Row 3: PDF Edit
  {
    id: 'pdf-split',
    label: 'Split PDF',
    hint: 'Save every page as its own PDF',
    formatLabel: 'PDF ×N',
    suffix: '-p01',
    ext: '.pdf',
    multiple: false,
    acceptText: '.pdf',
    filters: PDF_FILTER,
    icon: Scissors,
  },
  {
    id: 'pdf-compress',
    label: 'PDF Shrink',
    hint: 'Optimize & tighten PDF size',
    formatLabel: 'PDF',
    suffix: '-compact',
    ext: '.pdf',
    multiple: false,
    acceptText: '.pdf',
    filters: PDF_FILTER,
    icon: Minimize2,
  },
  {
    id: 'pdf-rotate',
    label: 'Rotate 90°',
    hint: 'Rotate all pages clockwise',
    formatLabel: 'PDF',
    suffix: '-rotated',
    ext: '.pdf',
    multiple: false,
    acceptText: '.pdf',
    filters: PDF_FILTER,
    icon: RotateCw,
  },
  {
    id: 'pdf-reverse',
    label: 'Reverse',
    hint: 'Reverse PDF page order',
    formatLabel: 'PDF',
    suffix: '-reversed',
    ext: '.pdf',
    multiple: false,
    acceptText: '.pdf',
    filters: PDF_FILTER,
    icon: ArrowLeftRight,
  },

  // Row 4: PDF Print & Privacy
  {
    id: 'pdf-page-numbers',
    label: 'Page #',
    hint: 'Add 1 / N page numbers',
    formatLabel: 'PDF',
    suffix: '-numbered',
    ext: '.pdf',
    multiple: false,
    acceptText: '.pdf',
    filters: PDF_FILTER,
    icon: Hash,
  },
  {
    id: 'pdf-fit-a4',
    label: 'Fit A4',
    hint: 'Scale pages neatly onto A4',
    formatLabel: 'A4 PDF',
    suffix: '-a4',
    ext: '.pdf',
    multiple: false,
    acceptText: '.pdf',
    filters: PDF_FILTER,
    icon: Maximize2,
  },
  {
    id: 'pdf-2up',
    label: '2-in-1',
    hint: 'Place 2 pages per A4 sheet',
    formatLabel: 'A4 PDF',
    suffix: '-2in1',
    ext: '.pdf',
    multiple: false,
    acceptText: '.pdf',
    filters: PDF_FILTER,
    icon: Columns2,
  },
  {
    id: 'pdf-clean-meta',
    label: 'Clean Meta',
    hint: 'Strip hidden author & info tags',
    formatLabel: 'PDF',
    suffix: '-clean',
    ext: '.pdf',
    multiple: false,
    acceptText: '.pdf',
    filters: PDF_FILTER,
    icon: ShieldCheck,
  },

  // Row 5: Image Tools
  {
    id: 'img-to-webp',
    label: 'To WebP',
    hint: 'Fast, compact modern image',
    formatLabel: 'WEBP',
    suffix: '-webp',
    ext: '.webp',
    multiple: true,
    acceptText: 'Images',
    filters: IMG_FILTER,
    icon: FileImage,
  },
  {
    id: 'img-to-png',
    label: 'To PNG',
    hint: 'Lossless sharp PNG image',
    formatLabel: 'PNG',
    suffix: '-png',
    ext: '.png',
    multiple: true,
    acceptText: 'Images',
    filters: IMG_FILTER,
    icon: FileImage,
  },
  {
    id: 'img-to-jpg',
    label: 'To JPG',
    hint: 'Universal compressed JPG',
    formatLabel: 'JPG',
    suffix: '-jpg',
    ext: '.jpg',
    multiple: true,
    acceptText: 'Images',
    filters: IMG_FILTER,
    icon: FileImage,
  },
  {
    id: 'img-compress',
    label: 'Compress',
    hint: 'Shrink image (max 1920px JPG)',
    formatLabel: 'JPG',
    suffix: '-compressed',
    ext: '.jpg',
    multiple: true,
    acceptText: 'Images',
    filters: IMG_FILTER,
    icon: FileArchive,
  },
];

function getBaseNameFromPath(filePath: string): string {
  const parts = filePath.split(/[/\\]/);
  return parts[parts.length - 1] ?? filePath;
}

export function MagicDropPanel({ stagedPaths, onSetPaths, isDragOver }: MagicDropPanelProps) {
  const [activeToolId, setActiveToolId] = useState<FileActionType | null>(null);
  const [preview, setPreview] = useState<PreviewInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<FileMagicResult | null>(null);

  const activeTool = useMemo(
    () => (activeToolId ? (TOOLS.find((t) => t.id === activeToolId) ?? null) : null),
    [activeToolId],
  );

  useEffect(() => {
    if (!activeTool || stagedPaths.length === 0) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    void window.vanta.previewFile(stagedPaths[0]).then((info) => {
      if (!cancelled && info) {
        setPreview(info);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeTool, stagedPaths]);

  const liveOutputName = useMemo(() => {
    if (!activeTool || stagedPaths.length === 0) return null;
    const rawName = preview?.name ?? getBaseNameFromPath(stagedPaths[0]);
    return buildOutputFileName(rawName, activeTool.suffix, activeTool.ext);
  }, [activeTool, stagedPaths, preview]);

  const handleOpenTool = (toolId: FileActionType) => {
    setActiveToolId(toolId);
    setResult(null);
  };

  const handleBack = () => {
    if (busy) return;
    setActiveToolId(null);
    setResult(null);
  };

  const handlePick = async () => {
    if (!activeTool) return;
    const picked = await window.vanta.pickFiles({
      filters: activeTool.filters,
      multiple: activeTool.multiple,
    });
    if (picked.length > 0) {
      if (activeTool.multiple && stagedPaths.length > 0 && activeTool.id === 'pdf-merge') {
        const merged = Array.from(new Set([...stagedPaths, ...picked]));
        onSetPaths(merged);
      } else {
        onSetPaths(picked);
      }
      setResult(null);
    }
  };

  const handleSave = async () => {
    if (!activeTool || stagedPaths.length === 0 || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await window.vanta.runFileMagic(stagedPaths, activeTool.id);
      setResult(res);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveSingle = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = stagedPaths.filter((_, i) => i !== idx);
    onSetPaths(next);
    setResult(null);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSetPaths([]);
    setPreview(null);
    setResult(null);
  };

  return (
    <div className="px-3 pb-3">
      <AnimatePresence mode="wait" initial={false}>
        {!activeTool ? (
          /* VIEW 1: Uniform Single-Color Tool Card Grid */
          <motion.div
            key="tool-grid"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="flex flex-col gap-2"
          >
            {stagedPaths.length > 0 && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-vanta-orange-dim px-3 py-1.5 text-[10.5px] font-semibold text-vanta-orange">
                <span className="truncate">
                  {stagedPaths.length === 1
                    ? `${getBaseNameFromPath(stagedPaths[0])} ready — select a tool`
                    : `${stagedPaths.length} files ready — select a tool`}
                </span>
                <button
                  type="button"
                  onClick={handleClear}
                  className="shrink-0 rounded-full p-0.5 hover:bg-black/25"
                  title="Clear staged files"
                >
                  <X size={12} />
                </button>
              </div>
            )}

            <div className="vanta-no-scrollbar grid max-h-[300px] grid-cols-4 gap-2 overflow-y-auto">
              {TOOLS.map((tool) => {
                const Icon = tool.icon;
                return (
                  <motion.button
                    key={tool.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleOpenTool(tool.id)}
                    title={tool.hint}
                    className="group flex aspect-square w-full flex-col items-center justify-center gap-2.5 rounded-2xl bg-vanta-matte px-2 transition-colors hover:bg-vanta-elevated"
                  >
                    <Icon
                      size={32}
                      strokeWidth={1.75}
                      className="text-vanta-orange transition-transform group-hover:scale-110"
                    />
                    <span className="max-w-full truncate text-[11.5px] font-bold leading-none text-white">
                      {tool.label}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        ) : (
          /* VIEW 2: Active Live Tool Workspace */
          <motion.div
            key={`tool-work-${activeTool.id}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="flex flex-col gap-2.5"
          >
            {/* Top Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={busy}
                  className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-vanta-matte px-2.5 text-[11px] font-semibold text-vanta-silver transition-colors hover:bg-vanta-elevated hover:text-white disabled:opacity-50"
                >
                  <ArrowLeft size={13} /> Tools
                </button>
                <activeTool.icon size={18} strokeWidth={2} className="shrink-0 text-vanta-orange" />
                <span className="truncate text-[13px] font-extrabold text-white">
                  {activeTool.label}
                </span>
              </div>
              <span className="shrink-0 rounded-full bg-vanta-matte px-2.5 py-0.5 text-[10px] font-semibold text-vanta-muted">
                {activeTool.acceptText}
              </span>
            </div>

            {/* Dashed Drop / Live Preview Card */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => void handlePick()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') void handlePick();
              }}
              className={cn(
                'relative flex h-[196px] w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl transition-colors',
                isDragOver ? 'bg-vanta-orange-dim' : 'bg-vanta-matte hover:bg-vanta-elevated/75',
              )}
            >
              {stagedPaths.length === 0 && (
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <rect
                    x="1"
                    y="1"
                    width="calc(100% - 2px)"
                    height="calc(100% - 2px)"
                    rx="15"
                    ry="15"
                    fill="none"
                    stroke={isDragOver ? '#22C55E' : 'rgba(255,255,255,0.18)'}
                    strokeWidth="1.25"
                    strokeDasharray="6 4"
                  />
                </svg>
              )}

              {stagedPaths.length === 0 ? (
                <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
                  <Upload size={34} strokeWidth={1.6} className="text-vanta-silver" />
                  <div className="text-[12.5px] font-bold text-white">
                    {isDragOver ? 'Release to drop file' : 'Drag and drop file here'}
                  </div>
                  <span className="text-[10.5px] text-vanta-muted">{activeTool.hint}</span>
                  <span className="mt-0.5 rounded-full bg-[#E11D48] px-4 py-1.5 text-[11px] font-semibold text-white">
                    Browse for file
                  </span>
                </div>
              ) : stagedPaths.length > 1 ? (
                <div className="flex h-full w-full flex-col p-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[10.5px] font-bold text-vanta-orange tabular-nums">
                      {stagedPaths.length} files selected
                    </span>
                    <button
                      type="button"
                      onClick={handleClear}
                      className="rounded-full bg-black/50 px-2 py-0.5 text-[9.5px] font-semibold text-vanta-silver hover:bg-red-500/80 hover:text-white"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="vanta-no-scrollbar flex flex-1 flex-col gap-1 overflow-y-auto">
                    {stagedPaths.map((p, idx) => (
                      <div
                        key={`${p}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-vanta-surface px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText size={12.5} className="shrink-0 text-vanta-orange" />
                          <span className="truncate font-semibold text-white">
                            {getBaseNameFromPath(p)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleRemoveSingle(idx, e)}
                          className="shrink-0 rounded-full p-0.5 text-vanta-muted hover:text-red-400"
                          title="Remove"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : preview?.dataUrl ? (
                <>
                  <img
                    src={preview.dataUrl}
                    alt={preview.name}
                    className="h-full w-full object-contain bg-black/40"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3.5 pt-6 pb-2.5">
                    <span className="truncate text-[11px] font-semibold text-white">
                      {preview.name}
                    </span>
                    <span className="ml-2 shrink-0 text-[10px] text-vanta-silver tabular-nums">
                      {formatBytes(preview.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleClear}
                    title="Clear file"
                    className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-vanta-silver hover:bg-red-500/80 hover:text-white"
                  >
                    <X size={12} />
                  </button>
                </>
              ) : (
                <>
                  <div className="flex flex-col items-center gap-2 px-6 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-vanta-orange-dim text-vanta-orange">
                      <activeTool.icon size={30} strokeWidth={1.8} />
                    </div>
                    <div className="max-w-full truncate text-[12.5px] font-bold text-white">
                      {preview?.name ?? getBaseNameFromPath(stagedPaths[0])}
                    </div>
                    {preview && preview.size > 0 && (
                      <div className="text-[10.5px] font-medium text-vanta-muted tabular-nums">
                        {formatBytes(preview.size)}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleClear}
                    title="Clear file"
                    className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-vanta-silver hover:bg-red-500/80 hover:text-white"
                  >
                    <X size={12} />
                  </button>
                </>
              )}
            </div>

            {/* Single Horizontal Bottom Bar: Live Output Name & Format | Save */}
            <div className="flex h-[38px] items-center gap-2 rounded-xl bg-vanta-matte px-2.5 pr-1.5">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span
                  title={liveOutputName ?? 'Select or drop a file'}
                  className={cn(
                    'min-w-0 truncate text-[11px]',
                    liveOutputName ? 'font-semibold text-white' : 'font-medium text-vanta-muted',
                  )}
                >
                  {liveOutputName ?? 'No file selected'}
                </span>
                <span className="shrink-0 rounded-md bg-vanta-orange-dim px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wide text-vanta-orange tabular-nums">
                  {activeTool.formatLabel}
                </span>
              </div>

              <motion.button
                type="button"
                disabled={stagedPaths.length === 0 || busy}
                whileTap={{ scale: 0.96 }}
                onClick={() => void handleSave()}
                className={cn(
                  'flex h-[28px] shrink-0 items-center gap-1.5 rounded-lg px-4 text-[11px] font-extrabold transition-opacity',
                  stagedPaths.length === 0 || busy
                    ? 'cursor-not-allowed bg-vanta-surface text-vanta-muted opacity-55'
                    : 'bg-vanta-orange text-vanta-black hover:opacity-90',
                )}
              >
                <Save size={11.5} /> {busy ? 'Converting...' : 'Save'}
              </motion.button>
            </div>

            {/* Result feedback */}
            {result && !busy && (
              <div
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[11px] font-semibold',
                  result.ok ? 'bg-vanta-matte text-white' : 'bg-red-500/15 text-red-400',
                )}
              >
                <span className="truncate">{result.message}</span>
                {result.outputPath && (
                  <button
                    type="button"
                    onClick={() => void window.vanta.revealPath(result.outputPath as string)}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-vanta-orange px-2.5 py-0.5 text-[10px] font-bold text-vanta-black"
                  >
                    <FolderOpen size={10} /> Open
                  </button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
