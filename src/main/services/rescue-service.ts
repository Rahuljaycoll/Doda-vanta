import os from 'node:os';
import {
  CPU_CRITICAL_PERCENT,
  CPU_WARN_PERCENT,
  PROTECTED_PROCESSES,
  RAM_CRITICAL_PERCENT,
  RAM_WARN_PERCENT,
  RESCUE_POLL_MS,
} from '../../shared/constants';
import type { ProcessMetric, RescueActionResult, RescueSnapshot } from '../../shared/types';
import { runPowerShellScript } from './ps-runner';

interface RawRescueData {
  cpuPercent: number;
  gpuPercent?: number;
  ramUsedGB: number;
  ramTotalGB: number;
  ramPercent: number;
  topProcesses: Array<{
    pid: number;
    name: string;
    memoryMB: number;
    cpuPercent: number;
    responding: boolean;
  }>;
  hungProcesses: Array<{
    pid: number;
    name: string;
    memoryMB: number;
    cpuPercent: number;
    responding: boolean;
  }>;
}

export function isProtectedProcessName(name: string): boolean {
  return PROTECTED_PROCESSES.has(name.toLowerCase().trim());
}

export class RescueService {
  private current: RescueSnapshot;
  private timer: NodeJS.Timeout | null = null;
  private busy = false;
  private onChange: (snapshot: RescueSnapshot) => void;

  constructor(onChange: (snapshot: RescueSnapshot) => void) {
    this.onChange = onChange;
    const totalGB = Number((os.totalmem() / 1024 ** 3).toFixed(1));
    const usedGB = Number(((os.totalmem() - os.freemem()) / 1024 ** 3).toFixed(1));
    const ramPct = totalGB > 0 ? Math.round((usedGB / totalGB) * 100) : 0;
    this.current = {
      cpuPercent: 0,
      gpuPercent: 0,
      ramUsedGB: usedGB,
      ramTotalGB: totalGB,
      ramPercent: ramPct,
      topProcesses: [],
      hungProcesses: [],
      alertLevel: 'ok',
      headline: 'PC smooth chal raha hai',
      subline: `${usedGB} / ${totalGB} GB RAM active`,
      timestamp: Date.now(),
    };
  }

  public start(): void {
    if (this.timer) return;
    void this.poll();
    this.timer = setInterval(() => void this.poll(), RESCUE_POLL_MS);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public getCurrent(): RescueSnapshot {
    return this.current;
  }

  public async refresh(): Promise<RescueSnapshot> {
    await this.poll(true);
    return this.current;
  }

  public async killProcess(pid: number): Promise<RescueActionResult> {
    const proc = [...this.current.topProcesses, ...this.current.hungProcesses].find(
      (p) => p.pid === pid,
    );
    if (proc && proc.protected) {
      return { ok: false, message: `${proc.name} is a protected system process.` };
    }
    const result = await runPowerShellScript<RescueActionResult>('system-rescue.ps1', [
      '-Action',
      'kill',
      '-TargetPid',
      String(pid),
    ]);
    await this.poll(true);
    return result ?? { ok: false, message: 'Could not stop process.' };
  }

  public async trimMemory(): Promise<RescueActionResult> {
    const result = await runPowerShellScript<RescueActionResult>(
      'system-rescue.ps1',
      ['-Action', 'trim'],
      15_000,
    );
    await this.poll(true);
    return result ?? { ok: false, message: 'Memory trim unavailable.' };
  }

  private async poll(force = false): Promise<void> {
    if (this.busy && !force) return;
    this.busy = true;
    try {
      const raw = await runPowerShellScript<RawRescueData>(
        'system-rescue.ps1',
        ['-Action', 'status'],
        10_000,
      );
      if (!raw) return;

      const mapProc = (p: RawRescueData['topProcesses'][number]): ProcessMetric => ({
        pid: Number(p.pid),
        name: String(p.name),
        memoryMB: Number(p.memoryMB),
        cpuPercent: Number(p.cpuPercent ?? 0),
        responding: Boolean(p.responding),
        protected: isProtectedProcessName(String(p.name)),
      });

      const topProcesses = Array.isArray(raw.topProcesses) ? raw.topProcesses.map(mapProc) : [];
      const hungProcesses = Array.isArray(raw.hungProcesses) ? raw.hungProcesses.map(mapProc) : [];
      const cpu = Number(raw.cpuPercent ?? 0);
      const gpu = Math.min(100, Math.max(0, Number(raw.gpuPercent ?? 0)));
      const ramPct = Number(raw.ramPercent ?? 0);

      let alertLevel: RescueSnapshot['alertLevel'] = 'ok';
      if (
        ramPct >= RAM_CRITICAL_PERCENT ||
        cpu >= CPU_CRITICAL_PERCENT ||
        hungProcesses.length > 0
      ) {
        alertLevel = 'critical';
      } else if (ramPct >= RAM_WARN_PERCENT || cpu >= CPU_WARN_PERCENT) {
        alertLevel = 'warn';
      }

      const heaviest = topProcesses[0];
      const heavyGB = heaviest ? (heaviest.memoryMB / 1024).toFixed(1) : '0';

      let headline = 'PC smooth chal raha hai';
      let subline = `CPU ${cpu}% · RAM ${raw.ramUsedGB}/${raw.ramTotalGB} GB`;

      if (hungProcesses.length > 0) {
        headline = `${hungProcesses[0].name} hang ho gaya hai`;
        subline = '1-click Force Close ya RAM Trim try karo';
      } else if (alertLevel !== 'ok' && heaviest) {
        headline = `${heaviest.name} ${heavyGB} GB RAM le raha hai`;
        subline = `CPU ${cpu}% · ${ramPct}% RAM used — Rescue ready`;
      } else if (heaviest) {
        subline = `Top: ${heaviest.name} (${heavyGB} GB) · CPU ${cpu}%`;
      }

      this.current = {
        cpuPercent: cpu,
        gpuPercent: gpu,
        ramUsedGB: Number(raw.ramUsedGB ?? 0),
        ramTotalGB: Number(raw.ramTotalGB ?? 0),
        ramPercent: ramPct,
        topProcesses,
        hungProcesses,
        alertLevel,
        headline,
        subline,
        timestamp: Date.now(),
      };
      this.onChange(this.current);
    } finally {
      this.busy = false;
    }
  }
}
