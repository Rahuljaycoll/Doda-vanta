import crypto from 'node:crypto';
import { clipboard } from 'electron';
import { analyzeClipboardText } from '../../shared/clipboard-intel';
import { CLIPBOARD_MAX_ITEMS, CLIPBOARD_POLL_MS } from '../../shared/constants';
import type { ClipboardEntry } from '../../shared/types';
import { runInlinePowerShell } from './ps-runner';

export class ClipboardService {
  private entries: ClipboardEntry[] = [];
  private lastSeenText = '';
  private timer: NodeJS.Timeout | null = null;
  private checking = false;
  private onChange: (entries: ClipboardEntry[]) => void;

  constructor(onChange: (entries: ClipboardEntry[]) => void) {
    this.onChange = onChange;
  }

  public start(): void {
    if (this.timer) return;
    // Seed with current clipboard item if non-empty
    void this.checkClipboard();
    this.timer = setInterval(() => void this.checkClipboard(), CLIPBOARD_POLL_MS);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public getEntries(): ClipboardEntry[] {
    return this.entries;
  }

  public copyText(text: string): void {
    this.lastSeenText = text;
    void clipboard.writeText(text);
    this.pushText(text, false);
  }

  public async copyFileToClipboard(filePath: string): Promise<boolean> {
    if (process.platform === 'win32') {
      const escaped = filePath.replace(/'/g, "''");
      const res = await runInlinePowerShell(
        `Set-Clipboard -Path '${escaped}'; Write-Output 'OK'`,
        8000,
      );
      return res === 'OK';
    }
    await clipboard.writeText(filePath);
    return true;
  }

  public togglePin(id: string): ClipboardEntry[] {
    this.entries = this.entries.map((entry) =>
      entry.id === id ? { ...entry, pinned: !entry.pinned } : entry,
    );
    this.sortAndTrim();
    this.onChange(this.entries);
    return this.entries;
  }

  public remove(id: string): ClipboardEntry[] {
    this.entries = this.entries.filter((entry) => entry.id !== id);
    this.onChange(this.entries);
    return this.entries;
  }

  public clearUnpinned(): ClipboardEntry[] {
    this.entries = this.entries.filter((entry) => entry.pinned);
    this.onChange(this.entries);
    return this.entries;
  }

  private async checkClipboard(): Promise<void> {
    if (this.checking) return;
    this.checking = true;
    try {
      const text = await clipboard.readText();
      if (!text || text === this.lastSeenText) return;
      if (text.trim().length === 0) return;
      this.lastSeenText = text;
      this.pushText(text, true);
    } catch {
      // Ignore transient clipboard lock errors from other apps
    } finally {
      this.checking = false;
    }
  }

  private pushText(text: string, emit: boolean): void {
    const existing = this.entries.find((e) => e.text === text);
    if (existing) {
      existing.timestamp = Date.now();
    } else {
      const entry: ClipboardEntry = {
        id: crypto.randomUUID(),
        text: text.slice(0, 12_000),
        timestamp: Date.now(),
        pinned: false,
        meta: analyzeClipboardText(text),
      };
      this.entries.unshift(entry);
    }
    this.sortAndTrim();
    if (emit) {
      this.onChange(this.entries);
    }
  }

  private sortAndTrim(): void {
    const pinned = this.entries.filter((e) => e.pinned).sort((a, b) => b.timestamp - a.timestamp);
    const regular = this.entries.filter((e) => !e.pinned).sort((a, b) => b.timestamp - a.timestamp);
    const maxRegular = Math.max(0, CLIPBOARD_MAX_ITEMS - pinned.length);
    this.entries = [...pinned, ...regular.slice(0, maxRegular)];
  }
}
