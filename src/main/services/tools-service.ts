import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ToolAvailability } from '../../shared/types';

function probeCommand(binary: string, fallbackPaths: string[] = []): Promise<string | null> {
  return new Promise((resolve) => {
    for (const candidate of fallbackPaths) {
      if (fs.existsSync(candidate)) {
        resolve(candidate);
        return;
      }
    }
    const checker = process.platform === 'win32' ? 'where.exe' : 'which';
    execFile(checker, [binary], { windowsHide: true, timeout: 4000 }, (err, stdout) => {
      if (err || !stdout) {
        resolve(null);
        return;
      }
      const firstLine = stdout.split(/\r?\n/).find((l) => l.trim().length > 0);
      resolve(firstLine?.trim() ?? null);
    });
  });
}

export async function detectTools(): Promise<ToolAvailability> {
  const localAppData = process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local');
  const ffmpegFallbacks = [
    path.join(localAppData, 'Vanta', 'bin', 'ffmpeg.exe'),
    'C:\\ffmpeg\\bin\\ffmpeg.exe',
    path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe'),
  ];
  const ytDlpFallbacks = [
    path.join(localAppData, 'Vanta', 'bin', 'yt-dlp.exe'),
    path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'yt-dlp.exe'),
  ];

  const [ffmpeg, ytDlp] = await Promise.all([
    probeCommand('ffmpeg', ffmpegFallbacks),
    probeCommand('yt-dlp', ytDlpFallbacks),
  ]);

  return { ffmpeg, ytDlp };
}
