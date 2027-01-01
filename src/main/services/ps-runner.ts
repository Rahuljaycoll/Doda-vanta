import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function resolveNativeScript(scriptName: string): string {
  const candidates = [
    path.join(process.resourcesPath ?? '', 'native', scriptName),
    path.resolve(__dirname, '../../../native', scriptName),
    path.resolve(process.cwd(), 'native', scriptName),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return path.resolve(process.cwd(), 'native', scriptName);
}

export function runPowerShellScript<T>(
  scriptName: string,
  args: string[] = [],
  timeoutMs = 12_000,
): Promise<T | null> {
  if (process.platform !== 'win32') {
    return Promise.resolve(null);
  }
  const scriptPath = resolveNativeScript(scriptName);
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, ...args],
      {
        windowsHide: true,
        timeout: timeoutMs,
        maxBuffer: 8 * 1024 * 1024,
        encoding: 'utf8',
      },
      (err, stdout) => {
        if (err || !stdout) {
          resolve(null);
          return;
        }
        const trimmed = stdout.trim();
        const start = trimmed.indexOf('{');
        const end = trimmed.lastIndexOf('}');
        if (start === -1 || end === -1 || end < start) {
          resolve(null);
          return;
        }
        try {
          resolve(JSON.parse(trimmed.slice(start, end + 1)) as T);
        } catch {
          resolve(null);
        }
      },
    );
  });
}

export function runInlinePowerShell(command: string, timeoutMs = 8_000): Promise<string | null> {
  if (process.platform !== 'win32') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command],
      {
        windowsHide: true,
        timeout: timeoutMs,
        encoding: 'utf8',
      },
      (err, stdout) => {
        if (err) {
          resolve(null);
          return;
        }
        resolve(stdout.trim());
      },
    );
  });
}
