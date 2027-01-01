import { spawn, type ChildProcessByStdio } from 'node:child_process';
import type { Writable } from 'node:stream';
import type { BrowserWindow } from 'electron';

const CSHARP_FRAME_GUARD = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public static class VantaFrameGuard {
  private const int GWL_STYLE = -16;
  private const long STRIP_MASK = 0x00CF0000L;
  private const uint SWP_FLAGS = 0x0037;
  private const int DWMWA_WINDOW_CORNER_PREFERENCE = 33;
  private const int DWMWCP_DONOTROUND = 1;
  private const int DWMWA_BORDER_COLOR = 34;
  private const int DWMWA_COLOR_NONE = unchecked((int)0xFFFFFFFE);

  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
  private static extern IntPtr GetWindowLongPtr64(IntPtr hWnd, int nIndex);

  [DllImport("user32.dll", EntryPoint = "GetWindowLongW")]
  private static extern IntPtr GetWindowLong32(IntPtr hWnd, int nIndex);

  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")]
  private static extern IntPtr SetWindowLongPtr64(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

  [DllImport("user32.dll", EntryPoint = "SetWindowLongW")]
  private static extern IntPtr SetWindowLong32(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

  [DllImport("user32.dll")]
  private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

  [DllImport("dwmapi.dll")]
  private static extern int DwmSetWindowAttribute(IntPtr hwnd, int dwAttribute, ref int pvAttribute, int cbAttribute);

  private static long GetStyle(IntPtr hwnd) {
    return IntPtr.Size == 8 ? GetWindowLongPtr64(hwnd, GWL_STYLE).ToInt64() : GetWindowLong32(hwnd, GWL_STYLE).ToInt64();
  }

  private static void SetStyle(IntPtr hwnd, long value) {
    IntPtr ptr = new IntPtr(value);
    if (IntPtr.Size == 8) SetWindowLongPtr64(hwnd, GWL_STYLE, ptr);
    else SetWindowLong32(hwnd, GWL_STYLE, ptr);
  }

  public static void Enforce(long rawHwnd) {
    if (rawHwnd == 0) return;
    IntPtr hwnd = new IntPtr(rawHwnd);
    int corner = DWMWCP_DONOTROUND;
    DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, ref corner, sizeof(int));
    int borderNone = DWMWA_COLOR_NONE;
    DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, ref borderNone, sizeof(int));

    long style = GetStyle(hwnd);
    long cleaned = style & ~STRIP_MASK;
    if (cleaned != style) {
      SetStyle(hwnd, cleaned);
      SetWindowPos(hwnd, IntPtr.Zero, 0, 0, 0, 0, SWP_FLAGS);
    }
  }
}
"@
while (($line = [Console]::In.ReadLine()) -ne $null) {
  $trimmed = $line.Trim()
  if ($trimmed -eq 'QUIT') { break }
  $parsed = 0L
  if ([long]::TryParse($trimmed, [ref]$parsed) -and $parsed -ne 0L) {
    [VantaFrameGuard]::Enforce($parsed)
  }
}
`;

type GuardChild = ChildProcessByStdio<Writable, null, null>;

let guardProc: GuardChild | null = null;

function ensureGuardProcess(): GuardChild | null {
  if (process.platform !== 'win32') return null;
  if (guardProc && !guardProc.killed && guardProc.exitCode === null) {
    return guardProc;
  }
  try {
    const encoded = Buffer.from(CSHARP_FRAME_GUARD, 'utf16le').toString('base64');
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      {
        windowsHide: true,
        stdio: ['pipe', 'ignore', 'ignore'],
      },
    );
    child.on('exit', () => {
      if (guardProc === child) {
        guardProc = null;
      }
    });
    child.stdin.on('error', () => {
      // Ignore broken pipe during shutdown
    });
    guardProc = child;
    return child;
  } catch {
    return null;
  }
}

export function enforceFramelessHwnd(win: BrowserWindow | null): void {
  if (process.platform !== 'win32' || !win || win.isDestroyed()) return;
  try {
    const buf = win.getNativeWindowHandle();
    const hwnd =
      buf.length >= 8 ? buf.readBigUInt64LE(0).toString() : buf.readUInt32LE(0).toString();
    const proc = ensureGuardProcess();
    if (proc && proc.stdin.writable) {
      proc.stdin.write(`${hwnd}\n`);
    }
  } catch {
    // Non-fatal
  }
}

export function attachFramelessGuard(win: BrowserWindow): void {
  if (process.platform !== 'win32') return;
  const enforce = () => enforceFramelessHwnd(win);
  win.once('ready-to-show', enforce);
  win.on('show', enforce);
  win.on('focus', enforce);
  win.on('blur', enforce);
}

export function disposeFramelessGuard(): void {
  if (!guardProc) return;
  try {
    if (guardProc.stdin.writable) {
      guardProc.stdin.write('QUIT\n');
      guardProc.stdin.end();
    }
  } catch {
    // Ignore
  }
  guardProc = null;
}
