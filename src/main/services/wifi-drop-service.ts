import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import QRCode from 'qrcode';
import sharp from 'sharp';
import { WIFI_DROP_DEFAULT_TTL_MINUTES } from '../../shared/constants';
import { getExtensionLower, sanitizeFilename } from '../../shared/file-utils';
import type { WifiDropFile, WifiDropState } from '../../shared/types';
import { ensureSubfolders, getAppDropDir, getCategoryDir } from './storage-paths';

const MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.log': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const SHARP_PREVIEW_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.bmp',
  '.tif',
  '.tiff',
]);

const TEXT_PREVIEW_EXTS = new Set([
  '.txt',
  '.md',
  '.json',
  '.csv',
  '.log',
  '.xml',
  '.yml',
  '.yaml',
  '.ini',
  '.env',
  '.js',
  '.ts',
  '.tsx',
  '.jsx',
  '.py',
  '.css',
  '.html',
]);

function getMimeType(fileName: string): string {
  const ext = getExtensionLower(fileName);
  return MIME_MAP[ext] ?? 'application/octet-stream';
}

async function buildFileEntry(
  filePath: string,
  fileName: string,
  size: number,
  direction: 'send' | 'receive',
): Promise<WifiDropFile> {
  const ext = getExtensionLower(fileName);
  const mimeType = getMimeType(fileName);
  let previewDataUrl: string | undefined;
  let previewText: string | undefined;

  try {
    if (SHARP_PREVIEW_EXTS.has(ext)) {
      const thumb = await sharp(filePath)
        .rotate()
        .resize(320, 220, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 75 })
        .toBuffer();
      previewDataUrl = `data:image/webp;base64,${thumb.toString('base64')}`;
    } else if ((ext === '.gif' || ext === '.svg') && size > 0 && size <= 2 * 1024 * 1024) {
      const raw = await fs.promises.readFile(filePath);
      previewDataUrl = `data:${mimeType};base64,${raw.toString('base64')}`;
    } else if (TEXT_PREVIEW_EXTS.has(ext) && size > 0 && size <= 32 * 1024) {
      const txt = await fs.promises.readFile(filePath, 'utf8');
      const snippet = txt.replace(/\r\n/g, '\n').trim().slice(0, 220);
      if (snippet.length > 0) {
        previewText = snippet;
      }
    }
  } catch {
    // Preview generation failure should never block file transfer
  }

  return {
    id: crypto.randomUUID(),
    name: fileName,
    size,
    direction,
    kind: 'file',
    path: filePath,
    timestamp: Date.now(),
    ext,
    mimeType,
    previewDataUrl,
    previewText,
  };
}

export function getLocalLanIp(): string {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    const entries = nets[name];
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal) {
        if (
          net.address.startsWith('192.168.') ||
          net.address.startsWith('10.') ||
          /^172\.(1[6-9]|2\d|3[0-1])\./.test(net.address)
        ) {
          return net.address;
        }
      }
    }
  }
  for (const name of Object.keys(nets)) {
    const entries = nets[name];
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return '127.0.0.1';
}

function serializeMobileItems(token: string, files: WifiDropFile[]) {
  return files.map((f) => ({
    id: f.id,
    name: f.name,
    size: f.size,
    direction: f.direction,
    timestamp: f.timestamp,
    kind: f.kind ?? 'file',
    text: f.text ?? '',
    ext: f.ext ?? getExtensionLower(f.name),
    mimeType: f.mimeType ?? getMimeType(f.name),
    previewText: f.previewText ?? '',
    progress: f.progress ?? (f.status === 'transferring' ? 0 : 100),
    transferredBytes: f.transferredBytes ?? (f.status === 'transferring' ? 0 : f.size),
    status: f.status ?? 'done',
    downloadUrl:
      (f.kind ?? 'file') === 'file' ? `/t/${token}/file/${encodeURIComponent(f.id)}` : '',
  }));
}

function buildMobileHtml(token: string, files: WifiDropFile[]): string {
  const initialJson = JSON.stringify(serializeMobileItems(token, files)).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
<title>doda-vanta Drop</title>
<style>
  *{box-sizing:border-box;border:0;outline:0;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
  html,body{height:100%;background:#050505;color:#fff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;overflow:hidden}
  .app{display:flex;flex-direction:column;height:100dvh;max-width:540px;margin:0 auto;background:#050505;position:relative}
  .toast{position:fixed;top:calc(12px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:#181818;color:#22C55E;font-size:11.5px;font-weight:600;padding:6px 14px;border-radius:99px;opacity:0;pointer-events:none;transition:opacity .18s ease;z-index:40}
  .toast.show{opacity:1}
  .feed{flex:1;overflow-y:auto;padding:calc(14px + env(safe-area-inset-top)) 12px 14px;display:flex;flex-direction:column;gap:8px;scroll-behavior:smooth}
  .empty{margin:auto;text-align:center;color:#707070;font-size:13px;padding:24px;display:flex;flex-direction:column;align-items:center;gap:10px}
  .empty-icon{width:46px;height:46px;border-radius:99px;background:#121212;color:#22C55E;display:flex;align-items:center;justify-content:center}
  .row{display:flex;width:100%}
  .row.me{justify-content:flex-end}
  .row.them{justify-content:flex-start}
  .bubble{max-width:80%;border-radius:16px;padding:8px 11px 7px;display:flex;flex-direction:column;gap:5px;word-break:break-word}
  .row.me .bubble{background:#0A2416;border-bottom-right-radius:4px}
  .row.them .bubble{background:#141414;border-bottom-left-radius:4px}
  .txt{font-size:14px;line-height:1.38;color:#fff;white-space:pre-wrap}
  .preview-img{width:100%;max-width:240px;max-height:180px;border-radius:10px;object-fit:cover;display:block;background:#0B0B0B;cursor:pointer}
  .preview-video{width:100%;max-width:240px;max-height:180px;border-radius:10px;display:block;background:#000}
  .preview-audio{width:220px;max-width:100%;height:34px}
  .preview-snippet{font-size:11.5px;line-height:1.35;color:#CFCFCF;background:#0B0B0B;border-radius:9px;padding:7px 9px;white-space:pre-wrap;max-height:92px;overflow:hidden}
  .file-link{display:flex;align-items:center;justify-content:space-between;gap:10px;text-decoration:none;color:#fff}
  .file-left{display:flex;align-items:center;gap:8px;min-width:0}
  .file-icon{width:30px;height:30px;border-radius:9px;background:#1E1E1E;color:#22C55E;display:flex;align-items:center;justify-content:center;flex-shrink:0}
  .row.me .file-icon{background:#103823}
  .file-info{display:flex;flex-direction:column;min-width:0;gap:1px}
  .file-name{font-size:13px;font-weight:600;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:155px}
  .file-meta{font-size:10.5px;color:#9A9A9A;font-weight:500;font-variant-numeric:tabular-nums}
  .row.me .file-meta{color:#6EC896}
  .dl-icon{width:28px;height:28px;border-radius:99px;background:#1E1E1E;color:#22C55E;display:flex;align-items:center;justify-content:center;flex-shrink:0}
  .ring-wrap{position:relative;width:32px;height:32px;flex-shrink:0;display:flex;align-items:center;justify-content:center}
  .ring-wrap svg{transform:rotate(-90deg)}
  .ring-pct{position:absolute;font-size:8.5px;font-weight:700;color:#22C55E;font-variant-numeric:tabular-nums}
  .prog-bar{width:100%;height:3px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:2px}
  .prog-fill{height:100%;background:#22C55E;border-radius:99px;transition:width .12s linear}
  .time{font-size:10px;color:#8A8A8A;align-self:flex-end;margin-top:1px;font-variant-numeric:tabular-nums}
  .row.me .time{color:#6EC896}
  .composer{display:flex;align-items:center;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:#0B0B0B;flex-shrink:0;transition:opacity .18s ease}
  .composer.disconnected{opacity:.45;pointer-events:none}
  .drop-overlay{position:fixed;inset:0;background:rgba(5,5,5,.92);display:none;align-items:center;justify-content:center;padding:24px;z-index:60}
  .drop-overlay.open{display:flex}
  .drop-card{background:#111111;border-radius:24px;padding:24px 20px;max-width:300px;width:100%;display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px}
  .drop-icon{width:48px;height:48px;border-radius:99px;background:#0A2416;color:#22C55E;display:flex;align-items:center;justify-content:center}
  .drop-title{font-size:16px;font-weight:700;color:#fff}
  .drop-sub{font-size:12.5px;line-height:1.4;color:#8E8E8E}
  .drop-btn{margin-top:6px;background:#22C55E;color:#050505;font-size:13px;font-weight:700;padding:10px 20px;border-radius:99px;cursor:pointer;width:100%}
  .drop-btn-sec{background:#1B1B1B;color:#E5E5E5;font-size:12.5px;font-weight:600;padding:9px 20px;border-radius:99px;cursor:pointer;width:100%}
  .attach{width:40px;height:40px;border-radius:99px;background:#181818;color:#E5E5E5;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}
  .attach:active{background:#242424}
  .input{flex:1;height:40px;border-radius:99px;background:#141414;color:#fff;padding:0 15px;font-size:14px}
  .input::placeholder{color:#707070}
  .send{width:40px;height:40px;border-radius:99px;background:#22C55E;color:#050505;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0}
  .send:active{opacity:.85}
  .lightbox{position:fixed;inset:0;background:rgba(0,0,0,.92);display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px;padding:16px;z-index:50}
  .lightbox.open{display:flex}
  .lightbox img{max-width:100%;max-height:78dvh;border-radius:12px;object-fit:contain}
  .lightbox-actions{display:flex;gap:10px}
  .lb-btn{background:#22C55E;color:#050505;font-weight:700;font-size:13px;padding:9px 18px;border-radius:99px;text-decoration:none;cursor:pointer;display:flex;align-items:center;gap:6px}
  .lb-close{background:#1E1E1E;color:#fff;font-weight:600;font-size:13px;padding:9px 18px;border-radius:99px;cursor:pointer}
  input[type=file]{display:none}
</style>
</head>
<body>
  <div class="app">
    <div id="toast" class="toast"></div>

    <div id="feed" class="feed"></div>

    <div id="composer" class="composer">
      <label class="attach" for="picker" title="Send files" aria-label="Attach files">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
      </label>
      <input id="picker" type="file" multiple />
      <input id="msg" class="input" type="text" placeholder="Message or paste link..." autocomplete="off" />
      <button id="sendBtn" class="send" type="button" aria-label="Send">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>
      </button>
    </div>
  </div>

  <div id="dropOverlay" class="drop-overlay">
    <div class="drop-card">
      <div class="drop-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/></svg>
      </div>
      <div class="drop-title">Connection dropped</div>
      <div class="drop-sub">Desktop session closed or refreshed. Scan a new QR code to reconnect.</div>
      <button id="dropRetryBtn" class="drop-btn" type="button">Retry</button>
      <button id="dropViewBtn" class="drop-btn-sec" type="button">View Chat</button>
    </div>
  </div>

  <div id="lightbox" class="lightbox">
    <img id="lbImg" alt="Preview" />
    <div class="lightbox-actions">
      <a id="lbDownload" class="lb-btn" download>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
        Download
      </a>
      <button id="lbClose" class="lb-close" type="button">Close</button>
    </div>
  </div>

  <script>
    const TOKEN = ${JSON.stringify(token)};
    const feedEl = document.getElementById('feed');
    const pickerEl = document.getElementById('picker');
    const msgEl = document.getElementById('msg');
    const sendBtn = document.getElementById('sendBtn');
    const composerEl = document.getElementById('composer');
    const toastEl = document.getElementById('toast');
    const dropOverlay = document.getElementById('dropOverlay');
    const dropRetryBtn = document.getElementById('dropRetryBtn');
    const dropViewBtn = document.getElementById('dropViewBtn');
    const lightbox = document.getElementById('lightbox');
    const lbImg = document.getElementById('lbImg');
    const lbDownload = document.getElementById('lbDownload');
    const lbClose = document.getElementById('lbClose');
    let lastKey = '';
    let toastTimer = null;
    let isDisconnected = false;
    let failCount = 0;
    let userDismissedDrop = false;
    let pollTimer = null;
    const localUploads = [];

    function setDisconnected(reason) {
      if (!isDisconnected) {
        isDisconnected = true;
        composerEl.classList.add('disconnected');
        msgEl.disabled = true;
        pickerEl.disabled = true;
        sendBtn.disabled = true;
        msgEl.placeholder = reason || 'Connection dropped';
        showToast(reason || 'Connection dropped', true);
      }
      if (!userDismissedDrop) {
        dropOverlay.classList.add('open');
      }
    }

    function setConnected() {
      failCount = 0;
      if (isDisconnected) {
        isDisconnected = false;
        userDismissedDrop = false;
        composerEl.classList.remove('disconnected');
        msgEl.disabled = false;
        pickerEl.disabled = false;
        sendBtn.disabled = false;
        msgEl.placeholder = 'Message or paste link...';
        dropOverlay.classList.remove('open');
        hideToast();
      }
    }

    dropViewBtn.addEventListener('click', () => {
      userDismissedDrop = true;
      dropOverlay.classList.remove('open');
    });

    dropRetryBtn.addEventListener('click', async () => {
      userDismissedDrop = false;
      showToast('Reconnecting...', true);
      await poll();
    });
    const activeDownloads = {};
    const rowMap = new Map();
    const RING_R = 13;
    const RING_C = 2 * Math.PI * RING_R;

    function makeRingEl(pct) {
      const clamped = Math.max(0, Math.min(100, Math.round(pct || 0)));
      const offset = RING_C * (1 - clamped / 100);
      const wrap = document.createElement('span');
      wrap.className = 'ring-wrap';
      wrap.innerHTML = '<svg width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="' + RING_R + '" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="2.5"/><circle class="ring-arc" cx="16" cy="16" r="' + RING_R + '" fill="none" stroke="#22C55E" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="' + RING_C.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '"/></svg><span class="ring-pct">' + clamped + '%</span>';
      return wrap;
    }

    function updateProgressInPlace(row, pct, loaded, total) {
      const clamped = Math.max(0, Math.min(100, Math.round(pct || 0)));
      const arc = row.querySelector('.ring-arc');
      if (arc) {
        arc.setAttribute('stroke-dashoffset', (RING_C * (1 - clamped / 100)).toFixed(1));
      }
      const pctEl = row.querySelector('.ring-pct');
      if (pctEl) pctEl.textContent = clamped + '%';
      const fill = row.querySelector('.prog-fill');
      if (fill) fill.style.width = Math.max(2, clamped) + '%';
      const meta = row.querySelector('.file-meta');
      if (meta) {
        meta.textContent = total > 0 ? fmtSize(loaded) + ' / ' + fmtSize(total) : fmtSize(loaded);
      }
    }

    async function downloadWithProgress(item) {
      if (activeDownloads[item.id]) return;
      if (item.size > 300 * 1024 * 1024) {
        const a = document.createElement('a');
        a.href = item.downloadUrl;
        a.setAttribute('download', item.name);
        document.body.appendChild(a);
        a.click();
        a.remove();
        showToast('Downloading...');
        return;
      }
      activeDownloads[item.id] = { pct: 0, loaded: 0, total: item.size || 0 };
      render(window.__lastItems || []);
      try {
        const res = await fetch(item.downloadUrl);
        if (!res.ok || !res.body) throw new Error('bad');
        const total = parseInt(res.headers.get('content-length') || String(item.size || 0), 10) || 0;
        const reader = res.body.getReader();
        const chunks = [];
        let loaded = 0;
        let lastPaint = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          loaded += value.length;
          const now = Date.now();
          const pct = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 50;
          activeDownloads[item.id] = { pct, loaded, total };
          if (now - lastPaint > 90) {
            lastPaint = now;
            const existing = rowMap.get(item.id);
            if (existing) updateProgressInPlace(existing, pct, loaded, total);
          }
        }
        const blob = new Blob(chunks, { type: item.mimeType || 'application/octet-stream' });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.setAttribute('download', item.name);
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      } catch {
        showToast('Download failed');
      } finally {
        delete activeDownloads[item.id];
        render(window.__lastItems || []);
      }
    }

    function showToast(msg, persist) {
      if (toastTimer) clearTimeout(toastTimer);
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      if (!persist) {
        toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1400);
      }
    }

    function hideToast() {
      if (toastTimer) clearTimeout(toastTimer);
      toastEl.classList.remove('show');
    }

    const SVG_DOWNLOAD = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>';
    const SVG_FILE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg>';
    const SVG_IMAGE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';
    const SVG_VIDEO = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="20" x="2" y="2" rx="2.18" ry="2.18"/><path d="m10 8 6 4-6 4V8Z"/></svg>';
    const SVG_AUDIO = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
    const SVG_EMPTY = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

    function iconForMime(mime) {
      if (mime.startsWith('image/')) return SVG_IMAGE;
      if (mime.startsWith('video/')) return SVG_VIDEO;
      if (mime.startsWith('audio/')) return SVG_AUDIO;
      return SVG_FILE;
    }

    lbClose.addEventListener('click', () => lightbox.classList.remove('open'));
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.classList.remove('open'); });

    function fmtSize(bytes) {
      if (!bytes || bytes < 1024) return (bytes || 0) + ' B';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
      if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
      return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
    }

    function fmtTime(ts) {
      try {
        return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      } catch {
        return '';
      }
    }

    function openLightbox(url, name) {
      lbImg.src = url + '?preview=1';
      lbDownload.href = url;
      lbDownload.setAttribute('download', name);
      lightbox.classList.add('open');
    }

    function buildRow(item, dlState, structKey) {
      const isMe = item.direction === 'receive';
      const row = document.createElement('div');
      row.className = 'row ' + (isMe ? 'me' : 'them');
      row.dataset.itemId = item.id;
      row.dataset.structKey = structKey;

      const bubble = document.createElement('div');
      bubble.className = 'bubble';

      if (item.kind === 'text') {
        const txt = document.createElement('div');
        txt.className = 'txt';
        txt.textContent = item.text || item.name;
        bubble.appendChild(txt);
        bubble.onclick = async () => {
          try {
            await navigator.clipboard.writeText(item.text || item.name);
            showToast('Copied');
          } catch {}
        };
      } else {
        const mime = item.mimeType || '';
        const isTransferring = item.status === 'transferring';
        const previewUrl = (!isTransferring && item.downloadUrl) ? item.downloadUrl + '?preview=1' : '';
        const imgSrc = item.localPreviewUrl || (mime.startsWith('image/') ? previewUrl : '');

        if (imgSrc) {
          const img = document.createElement('img');
          img.className = 'preview-img';
          img.src = imgSrc;
          img.alt = item.name;
          img.loading = 'lazy';
          if (!isTransferring && item.downloadUrl) {
            img.addEventListener('click', () => openLightbox(item.downloadUrl, item.name));
          }
          bubble.appendChild(img);
        } else if (previewUrl && mime.startsWith('video/')) {
          const vid = document.createElement('video');
          vid.className = 'preview-video';
          vid.src = previewUrl;
          vid.controls = true;
          vid.playsInline = true;
          vid.preload = 'metadata';
          bubble.appendChild(vid);
        } else if (previewUrl && mime.startsWith('audio/')) {
          const aud = document.createElement('audio');
          aud.className = 'preview-audio';
          aud.src = previewUrl;
          aud.controls = true;
          aud.preload = 'metadata';
          bubble.appendChild(aud);
        } else if (item.previewText) {
          const pre = document.createElement('div');
          pre.className = 'preview-snippet';
          pre.textContent = item.previewText;
          bubble.appendChild(pre);
        }

        const isBusy = isTransferring || Boolean(dlState);
        const busyPct = dlState ? dlState.pct : (item.progress || 0);
        const busyLoaded = dlState ? dlState.loaded : (item.transferredBytes || 0);
        const busyTotal = dlState ? (dlState.total || item.size || 0) : (item.size || 0);

        const link = document.createElement('div');
        link.className = 'file-link';
        if (!isMe && item.downloadUrl && !isBusy) {
          link.style.cursor = 'pointer';
          link.addEventListener('click', () => downloadWithProgress(item));
        }

        const left = document.createElement('div');
        left.className = 'file-left';
        if (isBusy) {
          left.appendChild(makeRingEl(busyPct));
        } else {
          const iconBox = document.createElement('span');
          iconBox.className = 'file-icon';
          iconBox.innerHTML = iconForMime(mime);
          left.appendChild(iconBox);
        }
        const info = document.createElement('div');
        info.className = 'file-info';
        const name = document.createElement('span');
        name.className = 'file-name';
        name.textContent = item.name;
        const meta = document.createElement('span');
        meta.className = 'file-meta';
        const extLabel = (item.ext || '').replace('.', '').toUpperCase();
        if (isBusy) {
          meta.textContent = busyTotal > 0 ? fmtSize(busyLoaded) + ' / ' + fmtSize(busyTotal) : fmtSize(busyLoaded);
        } else {
          meta.textContent = extLabel ? extLabel + ' · ' + fmtSize(item.size) : fmtSize(item.size);
        }
        info.appendChild(name);
        info.appendChild(meta);
        left.appendChild(info);

        link.appendChild(left);
        if (!isMe && item.downloadUrl && !isBusy) {
          const dl = document.createElement('span');
          dl.className = 'dl-icon';
          dl.innerHTML = SVG_DOWNLOAD;
          link.appendChild(dl);
        }
        bubble.appendChild(link);
        if (isBusy) {
          const bar = document.createElement('div');
          bar.className = 'prog-bar';
          const fill = document.createElement('div');
          fill.className = 'prog-fill';
          fill.style.width = Math.max(2, Math.min(100, busyPct)) + '%';
          bar.appendChild(fill);
          bubble.appendChild(bar);
        }
      }

      const time = document.createElement('span');
      time.className = 'time';
      time.textContent = fmtTime(item.timestamp);
      bubble.appendChild(time);

      row.appendChild(bubble);
      return row;
    }

    function mergeItems(serverItems) {
      const localById = new Map();
      for (const u of localUploads) localById.set(u.id, u);
      const seen = new Set();
      const merged = [];

      for (const item of serverItems) {
        seen.add(item.id);
        const local = localById.get(item.id);
        if (local) {
          if (item.status === 'done') {
            if (local.localPreviewUrl) {
              try { URL.revokeObjectURL(local.localPreviewUrl); } catch {}
            }
            const idx = localUploads.indexOf(local);
            if (idx >= 0) localUploads.splice(idx, 1);
            merged.push(item);
          } else {
            // Keep smooth client upload progress & instant preview instead of duplicating server placeholder
            merged.push(local);
          }
        } else {
          merged.push(item);
        }
      }

      for (const u of localUploads) {
        if (!seen.has(u.id)) merged.push(u);
      }
      return merged;
    }

    function render(items) {
      window.__lastItems = items;
      const merged = mergeItems(items);
      const wasEmpty = lastKey === '';
      const shouldStick = feedEl.scrollHeight - feedEl.scrollTop - feedEl.clientHeight < 90 || wasEmpty;
      lastKey = String(merged.length);

      const emptyEl = feedEl.querySelector('.empty');
      if (!merged.length) {
        if (!emptyEl) {
          feedEl.innerHTML = '';
          rowMap.clear();
          const empty = document.createElement('div');
          empty.className = 'empty';
          const iconWrap = document.createElement('div');
          iconWrap.className = 'empty-icon';
          iconWrap.innerHTML = SVG_EMPTY;
          const label = document.createElement('span');
          label.textContent = 'Drop any file or send a message';
          empty.appendChild(iconWrap);
          empty.appendChild(label);
          feedEl.appendChild(empty);
        }
        return;
      }

      if (emptyEl) emptyEl.remove();

      const validIds = new Set();
      for (const item of merged) {
        validIds.add(item.id);
        const dlState = activeDownloads[item.id];
        const isTransferring = item.status === 'transferring';
        const previewFlag = item.localPreviewUrl ? 'lp' : ((!isTransferring && item.downloadUrl) ? 'sp' : (item.previewText ? 'pt' : 'no'));
        const structKey = [item.kind || 'file', item.direction, item.status || 'done', dlState ? 'dl' : 'ok', previewFlag].join(':');
        const existing = rowMap.get(item.id);

        if (existing && existing.dataset.structKey === structKey) {
          if (isTransferring || dlState) {
            const busyPct = dlState ? dlState.pct : (item.progress || 0);
            const busyLoaded = dlState ? dlState.loaded : (item.transferredBytes || 0);
            const busyTotal = dlState ? (dlState.total || item.size || 0) : (item.size || 0);
            updateProgressInPlace(existing, busyPct, busyLoaded, busyTotal);
          }
          continue;
        }

        const nextRow = buildRow(item, dlState, structKey);
        if (existing) {
          feedEl.replaceChild(nextRow, existing);
        } else {
          feedEl.appendChild(nextRow);
        }
        rowMap.set(item.id, nextRow);
      }

      for (const [id, el] of rowMap.entries()) {
        if (!validIds.has(id)) {
          el.remove();
          rowMap.delete(id);
        }
      }

      if (shouldStick) {
        feedEl.scrollTop = feedEl.scrollHeight;
      }
    }

    render(${initialJson});

    async function poll() {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);
        const res = await fetch('/t/' + TOKEN + '/events', {
          cache: 'no-store',
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        if (res.status === 410 || res.status === 403) {
          if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
          }
          setDisconnected('Connection dropped');
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data.active === false) {
            setDisconnected('Connection dropped');
            return;
          }
          setConnected();
          if (Array.isArray(data.items)) render(data.items);
        }
      } catch {
        failCount++;
        if (failCount >= 2 || isDisconnected) {
          setDisconnected('Connection dropped');
        }
      }
    }
    pollTimer = setInterval(poll, 1200);

    async function sendText() {
      if (isDisconnected) {
        setDisconnected('Connection dropped');
        return;
      }
      const text = msgEl.value.trim();
      if (!text) return;
      msgEl.value = '';
      showToast('Sending...', true);
      try {
        const res = await fetch('/t/' + TOKEN + '/text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text })
        });
        if (res.status === 403 || res.status === 410) {
          setDisconnected('Connection dropped');
          return;
        }
        if (res.ok) hideToast();
        else showToast('Send failed');
        await poll();
      } catch {
        setDisconnected('Connection dropped');
      }
    }

    sendBtn.addEventListener('click', sendText);
    msgEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendText();
      }
    });

    function uploadFileWithProgress(file) {
      return new Promise((resolve) => {
        const clientId = 'm-' + Date.now() + '-' + Math.random().toString(16).slice(2);
        const dotIdx = file.name.lastIndexOf('.');
        const isImg = (file.type || '').startsWith('image/');
        const localPreviewUrl = isImg ? URL.createObjectURL(file) : '';
        const tempItem = {
          id: clientId,
          name: file.name,
          size: file.size,
          transferredBytes: 0,
          progress: 0,
          status: 'transferring',
          direction: 'receive',
          kind: 'file',
          ext: dotIdx > 0 ? file.name.slice(dotIdx) : '',
          mimeType: file.type || '',
          localPreviewUrl,
          timestamp: Date.now()
        };
        localUploads.push(tempItem);
        render(window.__lastItems || []);

        const xhr = new XMLHttpRequest();
        xhr.open(
          'POST',
          '/t/' +
            TOKEN +
            '/upload?name=' +
            encodeURIComponent(file.name) +
            '&size=' +
            encodeURIComponent(String(file.size)) +
            '&clientId=' +
            encodeURIComponent(clientId)
        );
        let lastPaint = 0;
        xhr.upload.onprogress = (ev) => {
          if (!ev.lengthComputable) return;
          const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
          tempItem.progress = pct;
          tempItem.transferredBytes = ev.loaded;
          const now = Date.now();
          if (now - lastPaint > 90) {
            lastPaint = now;
            const existing = rowMap.get(clientId);
            if (existing) updateProgressInPlace(existing, pct, ev.loaded, ev.total);
          }
        };
        xhr.onload = async () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            await poll();
            resolve(true);
          } else {
            if (localPreviewUrl) {
              try { URL.revokeObjectURL(localPreviewUrl); } catch {}
            }
            const idx = localUploads.findIndex((u) => u.id === clientId);
            if (idx >= 0) localUploads.splice(idx, 1);
            if (xhr.status === 403 || xhr.status === 410) {
              setDisconnected('Connection dropped');
            } else {
              showToast('Upload failed');
            }
            render(window.__lastItems || []);
            resolve(false);
          }
        };
        xhr.onerror = () => {
          if (localPreviewUrl) {
            try { URL.revokeObjectURL(localPreviewUrl); } catch {}
          }
          const idx = localUploads.findIndex((u) => u.id === clientId);
          if (idx >= 0) localUploads.splice(idx, 1);
          setDisconnected('Connection dropped');
          render(window.__lastItems || []);
          resolve(false);
        };
        xhr.send(file);
      });
    }

    pickerEl.addEventListener('change', async () => {
      const files = Array.from(pickerEl.files || []);
      if (!files.length) return;
      for (let i = 0; i < files.length; i++) {
        const ok = await uploadFileWithProgress(files[i]);
        if (!ok) return;
      }
      pickerEl.value = '';
    });
  </script>
</body>
</html>`;
}

export class WifiDropService {
  private server: http.Server | null = null;
  private expiryTimer: NodeJS.Timeout | null = null;
  private token = '';
  private state: WifiDropState = {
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
  private onChange: (state: WifiDropState) => void;
  private uploadDir: string;

  constructor(onChange: (state: WifiDropState) => void, uploadDir?: string) {
    this.onChange = onChange;
    this.uploadDir = uploadDir ?? getAppDropDir();
  }

  public getState(): WifiDropState {
    return this.state;
  }

  private markConnected(): void {
    if (this.state.connected) return;
    this.state = {
      ...this.state,
      connected: true,
    };
    this.onChange(this.state);
  }

  public async start(
    mode: 'send' | 'receive' | 'duplex' = 'duplex',
    filePaths: string[] = [],
    ttlMinutes = WIFI_DROP_DEFAULT_TTL_MINUTES,
  ): Promise<WifiDropState> {
    this.stop(false);

    const sharedFiles: WifiDropFile[] = [];
    for (const p of filePaths) {
      try {
        const stat = fs.statSync(p);
        if (stat.isFile()) {
          sharedFiles.push(await buildFileEntry(p, path.basename(p), stat.size, 'send'));
        }
      } catch {
        // ignore unreadable
      }
    }

    if (mode === 'send' && sharedFiles.length === 0) {
      this.state = {
        ...this.state,
        active: false,
        connected: false,
        error: 'Select or drag at least one file to share.',
      };
      this.onChange(this.state);
      return this.state;
    }

    ensureSubfolders(this.uploadDir);

    this.token = crypto.randomBytes(16).toString('hex');
    const lanIp = getLocalLanIp();

    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url ?? '/', 'http://localhost');
      const expectedPrefix = `/t/${this.token}`;

      if (!reqUrl.pathname.startsWith(expectedPrefix)) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('Forbidden');
        return;
      }

      if (this.state.expiresAt && Date.now() > this.state.expiresAt) {
        res.writeHead(410, { 'Content-Type': 'text/plain' });
        res.end('Link expired');
        return;
      }

      const subPath = reqUrl.pathname.slice(expectedPrefix.length);

      if (req.method === 'GET' && (subPath === '' || subPath === '/')) {
        this.markConnected();
        const html = buildMobileHtml(this.token, this.state.files);
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(html);
        return;
      }

      if (req.method === 'GET' && subPath === '/events') {
        this.markConnected();
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(
          JSON.stringify({
            active: this.state.active,
            connected: this.state.connected,
            items: serializeMobileItems(this.token, this.state.files),
          }),
        );
        return;
      }

      if (req.method === 'GET' && subPath.startsWith('/file/')) {
        const key = decodeURIComponent(subPath.slice('/file/'.length));
        const byId = this.state.files.find((f) => f.id === key && (f.kind ?? 'file') === 'file');
        const idx = /^\d+$/.test(key) ? Number.parseInt(key, 10) : -1;
        const file = byId ?? (idx >= 0 ? this.state.files[idx] : undefined);
        if (!file || !file.path || !fs.existsSync(file.path)) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const safeName = sanitizeFilename(file.name);
        const isPreview = reqUrl.searchParams.get('preview') === '1';
        const mime = file.mimeType ?? getMimeType(safeName);
        const disposition = isPreview ? 'inline' : 'attachment';
        const rangeHeader = req.headers.range;

        if (rangeHeader && file.size > 0) {
          const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
          if (match) {
            const start = match[1] ? Number.parseInt(match[1], 10) : 0;
            const end = match[2]
              ? Math.min(Number.parseInt(match[2], 10), file.size - 1)
              : file.size - 1;
            if (start <= end && start < file.size) {
              res.writeHead(206, {
                'Content-Range': `bytes ${start}-${end}/${file.size}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': String(end - start + 1),
                'Content-Type': mime,
                'Content-Disposition': `${disposition}; filename="${safeName}"`,
                'X-Content-Type-Options': 'nosniff',
              });
              fs.createReadStream(file.path, { start, end }).pipe(res);
              return;
            }
          }
        }

        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': String(file.size),
          'Accept-Ranges': 'bytes',
          'Content-Disposition': `${disposition}; filename="${safeName}"`,
          'X-Content-Type-Options': 'nosniff',
        });
        const stream = fs.createReadStream(file.path);
        if (!isPreview && file.size > 0) {
          let bytesSent = 0;
          let lastEmit = 0;
          const updateProgress = (pct: number, sent: number, status: 'transferring' | 'done') => {
            this.state = {
              ...this.state,
              files: this.state.files.map((f) =>
                f.id === file.id ? { ...f, progress: pct, transferredBytes: sent, status } : f,
              ),
            };
            this.onChange(this.state);
          };
          stream.on('data', (chunk: Buffer | string) => {
            bytesSent += typeof chunk === 'string' ? Buffer.byteLength(chunk) : chunk.length;
            const now = Date.now();
            if (now - lastEmit >= 120) {
              lastEmit = now;
              const pct = Math.min(99, Math.round((bytesSent / file.size) * 100));
              updateProgress(pct, bytesSent, 'transferring');
            }
          });
          stream.on('end', () => updateProgress(100, file.size, 'done'));
          stream.on('error', () => updateProgress(0, bytesSent, 'done'));
        }
        stream.pipe(res);
        return;
      }

      if (
        req.method === 'POST' &&
        subPath === '/upload' &&
        (mode === 'receive' || mode === 'duplex')
      ) {
        this.markConnected();
        const rawName = reqUrl.searchParams.get('name') ?? 'upload.bin';
        const declaredSize = Number.parseInt(reqUrl.searchParams.get('size') ?? '0', 10);
        const expectedSize = Number.isFinite(declaredSize) && declaredSize > 0 ? declaredSize : 0;
        const safeName = sanitizeFilename(rawName);
        const categoryDir = getCategoryDir(safeName, { baseDir: this.uploadDir });
        const targetPath = path.join(categoryDir, `${Date.now().toString().slice(-5)}-${safeName}`);
        if (!path.resolve(targetPath).startsWith(path.resolve(this.uploadDir))) {
          res.writeHead(400);
          res.end('Invalid filename');
          return;
        }

        const rawClientId = reqUrl.searchParams.get('clientId') ?? '';
        const itemId =
          /^[a-zA-Z0-9_-]{4,64}$/.test(rawClientId) &&
          !this.state.files.some((f) => f.id === rawClientId)
            ? rawClientId
            : crypto.randomUUID();
        const placeholder: WifiDropFile = {
          id: itemId,
          name: safeName,
          size: expectedSize,
          direction: 'receive',
          kind: 'file',
          path: targetPath,
          timestamp: Date.now(),
          ext: getExtensionLower(safeName),
          mimeType: getMimeType(safeName),
          progress: 0,
          transferredBytes: 0,
          status: 'transferring',
        };
        this.state = {
          ...this.state,
          files: [...this.state.files, placeholder],
        };
        this.onChange(this.state);

        const writeStream = fs.createWriteStream(targetPath);
        let bytesReceived = 0;
        let lastEmit = 0;

        req.on('data', (chunk: Buffer) => {
          bytesReceived += chunk.length;
          const now = Date.now();
          if (now - lastEmit >= 120) {
            lastEmit = now;
            const total = Math.max(expectedSize, bytesReceived);
            const pct = total > 0 ? Math.min(99, Math.round((bytesReceived / total) * 100)) : 50;
            this.state = {
              ...this.state,
              files: this.state.files.map((f) =>
                f.id === itemId
                  ? {
                      ...f,
                      size: total,
                      transferredBytes: bytesReceived,
                      progress: pct,
                      status: 'transferring',
                    }
                  : f,
              ),
            };
            this.onChange(this.state);
          }
        });

        req.pipe(writeStream);
        writeStream.on('finish', () => {
          void buildFileEntry(targetPath, safeName, bytesReceived, 'receive').then((built) => {
            const finalized: WifiDropFile = {
              ...built,
              id: itemId,
              timestamp: placeholder.timestamp,
              progress: 100,
              transferredBytes: bytesReceived,
              status: 'done',
            };
            this.state = {
              ...this.state,
              files: this.state.files.map((f) => (f.id === itemId ? finalized : f)),
            };
            this.onChange(this.state);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, name: safeName }));
          });
        });
        writeStream.on('error', () => {
          this.state = {
            ...this.state,
            files: this.state.files.map((f) => (f.id === itemId ? { ...f, status: 'error' } : f)),
          };
          this.onChange(this.state);
          res.writeHead(500);
          res.end('Write error');
        });
        return;
      }

      if (
        req.method === 'POST' &&
        subPath === '/text' &&
        (mode === 'receive' || mode === 'duplex')
      ) {
        this.markConnected();
        let body = '';
        let tooBig = false;
        req.on('data', (chunk: Buffer) => {
          body += chunk.toString('utf8');
          if (body.length > 65_536) {
            tooBig = true;
            res.writeHead(413);
            res.end('Message too long');
            req.destroy();
          }
        });
        req.on('end', () => {
          if (tooBig) return;
          try {
            const parsed = JSON.parse(body) as { text?: unknown };
            const text = typeof parsed.text === 'string' ? parsed.text.trim() : '';
            if (!text) {
              res.writeHead(400);
              res.end('Empty message');
              return;
            }
            const item: WifiDropFile = {
              id: crypto.randomUUID(),
              name: 'Message',
              size: Buffer.byteLength(text, 'utf8'),
              direction: 'receive',
              kind: 'text',
              text: text.slice(0, 10_000),
              path: '',
              timestamp: Date.now(),
            };
            this.state = {
              ...this.state,
              files: [...this.state.files, item],
            };
            this.onChange(this.state);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
          } catch {
            res.writeHead(400);
            res.end('Invalid JSON');
          }
        });
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    });

    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '0.0.0.0', () => resolve());
    });

    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const url = `http://${lanIp}:${port}/t/${this.token}`;
    const qrDataUrl = await QRCode.toDataURL(url, {
      margin: 2,
      width: 240,
      color: { dark: '#FFFFFF', light: '#0F0F0F' },
    });

    this.server = server;
    const expiresAt = Date.now() + ttlMinutes * 60_000;
    this.expiryTimer = setTimeout(() => this.stop(), ttlMinutes * 60_000);

    this.state = {
      active: true,
      connected: false,
      mode,
      url,
      qrDataUrl,
      expiresAt,
      files: sharedFiles,
      lanIp,
      port,
    };
    this.onChange(this.state);
    return this.state;
  }

  public async sendFiles(filePaths: string[]): Promise<WifiDropState> {
    if (!this.state.active) {
      return this.start('duplex', filePaths);
    }
    const added: WifiDropFile[] = [];
    for (const p of filePaths) {
      try {
        const stat = fs.statSync(p);
        if (stat.isFile()) {
          added.push(await buildFileEntry(p, path.basename(p), stat.size, 'send'));
        }
      } catch {
        // ignore unreadable
      }
    }
    if (added.length > 0) {
      this.state = {
        ...this.state,
        files: [...this.state.files, ...added],
      };
      this.onChange(this.state);
    }
    return this.state;
  }

  public async sendText(text: string): Promise<WifiDropState> {
    const clean = text.trim();
    if (!clean) return this.state;
    if (!this.state.active) {
      await this.start('duplex', []);
    }
    const item: WifiDropFile = {
      id: crypto.randomUUID(),
      name: 'Message',
      size: Buffer.byteLength(clean, 'utf8'),
      direction: 'send',
      kind: 'text',
      text: clean.slice(0, 10_000),
      path: '',
      timestamp: Date.now(),
    };
    this.state = {
      ...this.state,
      files: [...this.state.files, item],
    };
    this.onChange(this.state);
    return this.state;
  }

  public stop(emit = true): WifiDropState {
    if (this.expiryTimer) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
    if (this.server) {
      this.server.close();
      this.server = null;
    }
    this.token = '';
    this.state = {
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
    if (emit) {
      this.onChange(this.state);
    }
    return this.state;
  }
}
