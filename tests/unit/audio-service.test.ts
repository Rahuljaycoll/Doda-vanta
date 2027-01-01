import { beforeEach, describe, expect, it, vi } from 'vitest';

const runPowerShellScriptMock = vi.fn();

vi.mock('../../src/main/services/ps-runner', () => ({
  runPowerShellScript: (...args: unknown[]) => runPowerShellScriptMock(...args),
}));

import { AudioService } from '../../src/main/services/audio-service';

describe('AudioService single-flight volume queue', () => {
  beforeEach(() => {
    runPowerShellScriptMock.mockReset();
  });

  it('coalesces rapid master volume updates without spawning overlapping scripts', async () => {
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    runPowerShellScriptMock.mockImplementationOnce(async (_script: string, args: string[]) => {
      await firstGate;
      const vol = Number(args[args.indexOf('-Volume') + 1]);
      return {
        masterVolume: vol,
        masterMuted: false,
        micMuted: false,
        sessions: [],
        available: true,
      };
    });
    runPowerShellScriptMock.mockImplementation(async (_script: string, args: string[]) => {
      const vol = Number(args[args.indexOf('-Volume') + 1]);
      return {
        masterVolume: vol,
        masterMuted: false,
        micMuted: false,
        sessions: [],
        available: true,
      };
    });

    const onChange = vi.fn();
    const service = new AudioService(onChange);

    // Burst of 5 rapid slider drags
    await service.setMasterVolume(10);
    await service.setMasterVolume(25);
    await service.setMasterVolume(50);
    await service.setMasterVolume(75);
    await service.setMasterVolume(90);

    // Only one PowerShell call should be in flight
    expect(runPowerShellScriptMock).toHaveBeenCalledTimes(1);

    // Release the first call; queue should flush only the latest value (90)
    releaseFirst();
    await new Promise((r) => setTimeout(r, 20));

    expect(runPowerShellScriptMock).toHaveBeenCalledTimes(2);
    expect(runPowerShellScriptMock.mock.calls[1][1]).toEqual([
      '-Action',
      'setMasterVolume',
      '-Volume',
      '90',
    ]);
    expect(service.getCurrent().masterVolume).toBe(90);
    expect(onChange).toHaveBeenCalled();
  });
});
