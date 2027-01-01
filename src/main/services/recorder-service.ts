import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { RecorderState, RegionRect } from '../../shared/types';
import { ClipboardService } from './clipboard-service';
import { getCategoryDir } from './storage-paths';
import { detectTools } from './tools-service';

export class RecorderService {
  private proc: ChildProcess | null = null;
  private tempRawPath: string | null = null;
  private finalOutPath: string | null = null;
  private state: RecorderState = {
    recording: false,
    format: 'gif',
    startedAt: null,
    outputPath: null,
    lastMessage: null,
  };
  private onChange: (state: RecorderState) => void;
  private clipboardService: ClipboardService;

  constructor(onChange: (state: RecorderState) => void, clipboardService: ClipboardService) {
    this.onChange = onChange;
    this.clipboardService = clipboardService;
  }

  public getState(): RecorderState {
    return this.state;
  }

  public async start(rect: RegionRect, format: 'gif' | 'mp4'): Promise<RecorderState> {
    if (this.state.recording) {
      return this.state;
    }

    const tools = await detectTools();
    if (!tools.ffmpeg) {
      this.state = {
        ...this.state,
        recording: false,
        lastMessage: 'ffmpeg required. Run: winget install Gyan.FFmpeg',
      };
      this.onChange(this.state);
      return this.state;
    }

    const outDir = getCategoryDir(format === 'gif' ? 'capture.gif' : 'capture.mp4');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

    const x = Math.round((rect.displayBounds.x + rect.x) * rect.scaleFactor);
    const y = Math.round((rect.displayBounds.y + rect.y) * rect.scaleFactor);
    // libx264 requires even dimensions
    const w = Math.max(16, Math.round((rect.width * rect.scaleFactor) / 2) * 2);
    const h = Math.max(16, Math.round((rect.height * rect.scaleFactor) / 2) * 2);

    this.tempRawPath =
      format === 'gif'
        ? path.join(getCategoryDir('capture.mp4'), `doda-vanta-${stamp}-raw.mp4`)
        : path.join(outDir, `doda-vanta-${stamp}.mp4`);
    this.finalOutPath =
      format === 'gif' ? path.join(outDir, `doda-vanta-${stamp}.gif`) : this.tempRawPath;

    const args = [
      '-y',
      '-f',
      'gdigrab',
      '-framerate',
      format === 'gif' ? '15' : '30',
      '-offset_x',
      String(x),
      '-offset_y',
      String(y),
      '-video_size',
      `${w}x${h}`,
      '-i',
      'desktop',
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-pix_fmt',
      'yuv420p',
      this.tempRawPath,
    ];

    this.proc = spawn(tools.ffmpeg, args, {
      windowsHide: true,
      stdio: ['pipe', 'ignore', 'ignore'],
    });

    this.state = {
      recording: true,
      format,
      startedAt: Date.now(),
      outputPath: null,
      lastMessage: `Recording ${format.toUpperCase()}...`,
    };
    this.onChange(this.state);

    this.proc.on('exit', () => {
      void this.finalize(tools.ffmpeg as string);
    });

    return this.state;
  }

  public stop(): RecorderState {
    if (!this.proc || !this.state.recording) {
      return this.state;
    }
    try {
      this.proc.stdin?.write('q\n');
    } catch {
      this.proc.kill('SIGINT');
    }
    return this.state;
  }

  private async finalize(ffmpegPath: string): Promise<void> {
    const raw = this.tempRawPath;
    const out = this.finalOutPath;
    const fmt = this.state.format;
    this.proc = null;

    if (!raw || !out || !fs.existsSync(raw)) {
      this.state = {
        recording: false,
        format: fmt,
        startedAt: null,
        outputPath: null,
        lastMessage: 'Recording cancelled or empty.',
      };
      this.onChange(this.state);
      return;
    }

    if (fmt === 'gif') {
      this.state = { ...this.state, lastMessage: 'Rendering palette GIF...' };
      this.onChange(this.state);
      await new Promise<void>((resolve) => {
        const gifProc = spawn(
          ffmpegPath,
          [
            '-y',
            '-i',
            raw,
            '-vf',
            'fps=12,scale=min(720\\,iw):-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse',
            out,
          ],
          { windowsHide: true, stdio: 'ignore' },
        );
        gifProc.on('exit', () => resolve());
        gifProc.on('error', () => resolve());
      });
      fs.rmSync(raw, { force: true });
    }

    if (fs.existsSync(out)) {
      const copied = await this.clipboardService.copyFileToClipboard(out);
      this.state = {
        recording: false,
        format: fmt,
        startedAt: null,
        outputPath: out,
        lastMessage: copied
          ? `${fmt.toUpperCase()} ready & copied (Ctrl+V anywhere!)`
          : `${fmt.toUpperCase()} saved to doda-vanta\\${fmt === 'gif' ? 'Images' : 'Videos'}`,
      };
    } else {
      this.state = {
        recording: false,
        format: fmt,
        startedAt: null,
        outputPath: null,
        lastMessage: 'Could not encode capture.',
      };
    }
    this.onChange(this.state);
  }
}
