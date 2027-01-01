import { AUDIO_POLL_MS } from '../../shared/constants';
import type { AudioState } from '../../shared/types';
import { runPowerShellScript } from './ps-runner';

const EMPTY_AUDIO: AudioState = {
  masterVolume: 75,
  masterMuted: false,
  micMuted: false,
  sessions: [],
  available: false,
};

export class AudioService {
  private current: AudioState = { ...EMPTY_AUDIO };
  private timer: NodeJS.Timeout | null = null;
  private busy = false;
  private actionInFlight = false;
  private pendingMasterVolume: number | null = null;
  private pendingAppVolumes = new Map<number, number>();
  private onChange: (state: AudioState) => void;

  constructor(onChange: (state: AudioState) => void) {
    this.onChange = onChange;
  }

  public start(): void {
    if (this.timer) return;
    void this.poll();
    this.timer = setInterval(() => void this.poll(), AUDIO_POLL_MS);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public getCurrent(): AudioState {
    return this.current;
  }

  public async refresh(): Promise<AudioState> {
    await this.poll(true);
    return this.current;
  }

  public async setMasterVolume(volume: number): Promise<AudioState> {
    const safe = Math.max(0, Math.min(100, Math.round(volume)));
    this.current = { ...this.current, masterVolume: safe };
    this.pendingMasterVolume = safe;
    void this.flushPendingVolumes();
    return this.current;
  }

  public async toggleMasterMute(): Promise<AudioState> {
    return this.runAction(['-Action', 'toggleMasterMute']);
  }

  public async toggleMicMute(): Promise<AudioState> {
    return this.runAction(['-Action', 'toggleMicMute']);
  }

  public async setAppVolume(pid: number, volume: number): Promise<AudioState> {
    const safe = Math.max(0, Math.min(100, Math.round(volume)));
    this.current = {
      ...this.current,
      sessions: this.current.sessions.map((s) => (s.pid === pid ? { ...s, volume: safe } : s)),
    };
    this.pendingAppVolumes.set(pid, safe);
    void this.flushPendingVolumes();
    return this.current;
  }

  public async setAppMute(pid: number, muted: boolean): Promise<AudioState> {
    return this.runAction([
      '-Action',
      'setAppMute',
      '-TargetPid',
      String(pid),
      '-Muted',
      muted ? '$true' : '$false',
    ]);
  }

  private async flushPendingVolumes(): Promise<void> {
    if (this.actionInFlight) return;
    this.actionInFlight = true;
    try {
      while (this.pendingMasterVolume !== null || this.pendingAppVolumes.size > 0) {
        if (this.pendingMasterVolume !== null) {
          const vol = this.pendingMasterVolume;
          this.pendingMasterVolume = null;
          await this.runScript(['-Action', 'setMasterVolume', '-Volume', String(vol)], false);
          continue;
        }
        const firstEntry = this.pendingAppVolumes.entries().next();
        if (!firstEntry.done) {
          const [pid, vol] = firstEntry.value;
          this.pendingAppVolumes.delete(pid);
          await this.runScript(
            ['-Action', 'setAppVolume', '-TargetPid', String(pid), '-Volume', String(vol)],
            false,
          );
        }
      }
      this.onChange(this.current);
    } finally {
      this.actionInFlight = false;
    }
  }

  private async runAction(args: string[]): Promise<AudioState> {
    return this.runScript(args, true);
  }

  private async runScript(args: string[], emit: boolean): Promise<AudioState> {
    const result = await runPowerShellScript<AudioState>('audio-control.ps1', args, 10_000);
    if (result) {
      this.current = {
        ...result,
        sessions: Array.isArray(result.sessions) ? result.sessions : [],
      };
      if (emit) {
        this.onChange(this.current);
      }
    }
    return this.current;
  }

  private async poll(force = false): Promise<void> {
    if ((this.busy || this.actionInFlight) && !force) return;
    this.busy = true;
    try {
      const result = await runPowerShellScript<AudioState>(
        'audio-control.ps1',
        ['-Action', 'status'],
        10_000,
      );
      if (
        result &&
        !this.actionInFlight &&
        this.pendingMasterVolume === null &&
        this.pendingAppVolumes.size === 0
      ) {
        const normalized: AudioState = {
          masterVolume: Number(result.masterVolume ?? 0),
          masterMuted: Boolean(result.masterMuted),
          micMuted: Boolean(result.micMuted),
          sessions: Array.isArray(result.sessions) ? result.sessions : [],
          available: Boolean(result.available),
          error: result.error,
        };
        const changed = JSON.stringify(normalized) !== JSON.stringify(this.current);
        this.current = normalized;
        if (changed) {
          this.onChange(this.current);
        }
      }
    } finally {
      this.busy = false;
    }
  }
}
