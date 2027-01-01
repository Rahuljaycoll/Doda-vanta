export type FileCategory = 'image' | 'pdf' | 'video' | 'other';
export type StorageFolderName = 'Images' | 'Videos' | 'PDF' | 'Audio' | 'Docs' | 'Files';

const IMAGE_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.bmp',
  '.tiff',
  '.tif',
  '.gif',
  '.svg',
  '.heic',
  '.heif',
  '.ico',
]);
const PDF_EXTS = new Set(['.pdf']);
const VIDEO_EXTS = new Set([
  '.mp4',
  '.mov',
  '.mkv',
  '.avi',
  '.webm',
  '.m4v',
  '.wmv',
  '.flv',
  '.3gp',
]);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.opus', '.flac', '.wma']);
const DOC_EXTS = new Set([
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.csv',
  '.rtf',
  '.txt',
  '.odt',
  '.ods',
  '.odp',
]);

export function getExtensionLower(filePath: string): string {
  const idx = filePath.lastIndexOf('.');
  if (idx === -1) return '';
  return filePath.slice(idx).toLowerCase();
}

export function classifyFile(filePath: string): FileCategory {
  const ext = getExtensionLower(filePath);
  if (IMAGE_EXTS.has(ext)) return 'image';
  if (PDF_EXTS.has(ext)) return 'pdf';
  if (VIDEO_EXTS.has(ext)) return 'video';
  return 'other';
}

export function getStorageFolderName(filePath: string): StorageFolderName {
  const ext = getExtensionLower(filePath);
  if (IMAGE_EXTS.has(ext)) return 'Images';
  if (VIDEO_EXTS.has(ext)) return 'Videos';
  if (PDF_EXTS.has(ext)) return 'PDF';
  if (AUDIO_EXTS.has(ext)) return 'Audio';
  if (DOC_EXTS.has(ext)) return 'Docs';
  return 'Files';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / 1024 ** exp;
  return `${val >= 10 || exp === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[exp]}`;
}

export function buildOutputFileName(originalName: string, suffix: string, newExt: string): string {
  const normalizedExt = newExt.startsWith('.') ? newExt : `.${newExt}`;
  const dotIdx = originalName.lastIndexOf('.');
  const base = dotIdx > 0 ? originalName.slice(0, dotIdx) : originalName;
  const safeBase = base.replace(/[<>:"/\\|?*]+/g, '_').slice(0, 80);
  return `${safeBase}${suffix}${normalizedExt}`;
}

export function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? 'file';
  const noCtrl = Array.from(base)
    .map((ch) => (ch.charCodeAt(0) < 32 ? '_' : ch))
    .join('');
  const cleaned = noCtrl.replace(/[<>:"/\\|?*]+/g, '_').trim();
  if (cleaned.length === 0) return 'upload.bin';
  if (cleaned.length <= 120) return cleaned;
  const dotIdx = cleaned.lastIndexOf('.');
  if (dotIdx > 0 && cleaned.length - dotIdx <= 16) {
    const ext = cleaned.slice(dotIdx);
    return `${cleaned.slice(0, 120 - ext.length)}${ext}`;
  }
  return cleaned.slice(0, 120);
}

export function savedPercent(originalBytes: number, outputBytes: number): number {
  if (originalBytes <= 0) return 0;
  return Math.round(((originalBytes - outputBytes) / originalBytes) * 100);
}
