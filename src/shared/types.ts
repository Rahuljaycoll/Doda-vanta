export type CapsuleTab = 'home' | 'drop' | 'wifi' | 'clip' | 'rescue' | 'capture';

export type CapsuleMode = 'idle' | 'expanded' | 'dragging';

export interface MediaInfo {
  available: boolean;
  title: string;
  artist: string;
  status: 'playing' | 'paused' | 'stopped' | 'unknown';
  thumbnailDataUrl: string | null;
  appId: string;
}

export interface PrivacyStatus {
  micActive: boolean;
  camActive: boolean;
  micApps: string[];
  camApps: string[];
}

export interface AudioAppSession {
  id: string;
  name: string;
  pid: number;
  volume: number; // 0..100
  muted: boolean;
}

export interface AudioState {
  masterVolume: number; // 0..100
  masterMuted: boolean;
  micMuted: boolean;
  sessions: AudioAppSession[];
  available: boolean;
  error?: string;
}

export interface ProcessMetric {
  pid: number;
  name: string;
  memoryMB: number;
  cpuPercent: number;
  responding: boolean;
  protected: boolean;
}

export interface RescueSnapshot {
  cpuPercent: number;
  gpuPercent: number;
  ramUsedGB: number;
  ramTotalGB: number;
  ramPercent: number;
  topProcesses: ProcessMetric[];
  hungProcesses: ProcessMetric[];
  alertLevel: 'ok' | 'warn' | 'critical';
  headline: string;
  subline: string;
  timestamp: number;
}

export type ClipboardKind = 'hex' | 'otp' | 'json' | 'url' | 'video-url' | 'error' | 'text';

export interface ClipboardMeta {
  kind: ClipboardKind;
  hexColor?: string;
  rgb?: string;
  hsl?: string;
  otpCode?: string;
  prettyJson?: string;
  minifiedJson?: string;
  cleanedUrl?: string;
  removedParams?: number;
  errorTitle?: string;
  errorExplainEn?: string;
  errorExplainHi?: string;
  errorFix?: string;
  wordCount?: number;
}

export interface ClipboardEntry {
  id: string;
  text: string;
  timestamp: number;
  pinned: boolean;
  meta: ClipboardMeta;
}

export type FileActionType =
  | 'word-to-pdf'
  | 'pdf-to-word'
  | 'excel-to-pdf'
  | 'pdf-to-excel'
  | 'ppt-to-pdf'
  | 'pdf-to-images'
  | 'img-to-png'
  | 'img-to-jpg'
  | 'img-to-webp'
  | 'img-compress'
  | 'images-to-pdf'
  | 'pdf-compress'
  | 'pdf-merge'
  | 'pdf-split'
  | 'pdf-rotate'
  | 'pdf-reverse'
  | 'pdf-page-numbers'
  | 'pdf-fit-a4'
  | 'pdf-2up'
  | 'pdf-clean-meta'
  | 'video-compress-wa'
  | 'video-compress-email';

export interface FilePickFilter {
  name: string;
  extensions: string[];
}

export interface FileMagicResult {
  ok: boolean;
  outputPath?: string;
  outputPaths?: string[];
  originalBytes?: number;
  outputBytes?: number;
  savedPercent?: number;
  message: string;
}

export interface WifiDropFile {
  id: string;
  name: string;
  size: number;
  direction: 'send' | 'receive';
  path: string;
  timestamp: number;
  kind?: 'file' | 'text';
  text?: string;
  ext?: string;
  mimeType?: string;
  previewDataUrl?: string;
  previewText?: string;
  progress?: number;
  transferredBytes?: number;
  status?: 'transferring' | 'done' | 'error';
}

export interface WifiDropState {
  active: boolean;
  connected: boolean;
  mode: 'send' | 'receive' | 'duplex';
  url: string | null;
  qrDataUrl: string | null;
  expiresAt: number | null;
  files: WifiDropFile[];
  lanIp: string | null;
  port: number | null;
  error?: string;
}

export interface OcrResult {
  ok: boolean;
  text: string;
  errorExplain?: {
    title: string;
    en: string;
    hi: string;
    fix: string;
  } | null;
  translatedText?: string | null;
  message?: string;
}

export interface RecorderState {
  recording: boolean;
  format: 'gif' | 'mp4';
  startedAt: number | null;
  outputPath: string | null;
  lastMessage: string | null;
}

export interface ToolAvailability {
  ffmpeg: string | null;
  ytDlp: string | null;
}

export interface RegionRect {
  x: number;
  y: number;
  width: number;
  height: number;
  displayBounds: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
}

export interface OverlayLaunchPayload {
  mode: 'ocr' | 'record-gif' | 'record-mp4';
  label: string;
}

export interface IslandNotifications {
  media: boolean;
  privacy: boolean;
  alerts: boolean;
  battery: boolean;
  timer: boolean;
  recorder: boolean;
}

export interface AppSettings {
  autoStart: boolean;
  pinnedExpanded: boolean;
  translateEnabled: boolean;
  recordFormat: 'gif' | 'mp4';
  islandOpacity: number; // 30..100
  islandAlerts: IslandNotifications;
}

export interface VantaSnapshot {
  media: MediaInfo;
  privacy: PrivacyStatus;
  audio: AudioState;
  rescue: RescueSnapshot;
  clipboard: ClipboardEntry[];
  wifiDrop: WifiDropState;
  recorder: RecorderState;
  tools: ToolAvailability;
  settings: AppSettings;
}

export interface ErrorExplanation {
  id: string;
  pattern: RegExp;
  title: string;
  en: string;
  hi: string;
  fix: string;
}

export interface RescueActionResult {
  ok: boolean;
  message: string;
  freedMB?: number;
}

export interface TranslateResult {
  ok: boolean;
  text: string;
  message?: string;
}
