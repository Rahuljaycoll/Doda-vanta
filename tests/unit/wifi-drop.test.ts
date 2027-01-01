import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { WifiDropService } from '../../src/main/services/wifi-drop-service';
import { isProtectedProcessName } from '../../src/main/services/rescue-service';

describe('WifiDropService & rescue safety', () => {
  let service: WifiDropService | null = null;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vanta-drop-test-'));

  afterEach(() => {
    service?.stop(false);
    service = null;
  });

  it('supports bidirectional duplex chat/files and rejects wrong tokens', async () => {
    const sampleFile = path.join(tempDir, 'hello.txt');
    fs.writeFileSync(sampleFile, 'hello vanta', 'utf8');

    service = new WifiDropService(() => {}, tempDir);
    const state = await service.start('duplex', [sampleFile], 5);

    expect(state.active).toBe(true);
    expect(state.connected).toBe(false);
    expect(state.qrDataUrl).toContain('data:image/png;base64,');
    expect(state.url).toBeTruthy();

    // Opening mobile page marks session connected
    const basePath = new URL(state.url!).pathname;
    const okRes = await fetch(`http://127.0.0.1:${state.port}${basePath}`);
    expect(okRes.status).toBe(200);
    expect(await okRes.text()).toContain('doda-vanta Drop');
    expect(service.getState().connected).toBe(true);

    // PC sends text & mobile sends text + arbitrary extension upload (.apk)
    await service.sendText('hello from pc');
    const mobTextRes = await fetch(`http://127.0.0.1:${state.port}${basePath}/text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'hello from phone' }),
    });
    expect(mobTextRes.status).toBe(200);

    const apkRes = await fetch(
      `http://127.0.0.1:${state.port}${basePath}/upload?name=app-release.apk&clientId=m-test-1234`,
      {
        method: 'POST',
        body: Buffer.from('PK\x03\x04dummy-apk'),
      },
    );
    expect(apkRes.status).toBe(200);

    // Events endpoint reflects all 4 chronological items + previewText on txt + preserved clientId
    const eventsRes = await fetch(`http://127.0.0.1:${state.port}${basePath}/events`);
    expect(eventsRes.status).toBe(200);
    const eventsJson = (await eventsRes.json()) as {
      connected: boolean;
      items: Array<{
        id: string;
        direction: string;
        kind: string;
        text: string;
        name: string;
        previewText: string;
        downloadUrl: string;
      }>;
    };
    expect(eventsJson.connected).toBe(true);
    expect(eventsJson.items.length).toBe(4);
    expect(eventsJson.items[0].previewText).toBe('hello vanta');
    expect(eventsJson.items[1]).toMatchObject({
      direction: 'send',
      kind: 'text',
      text: 'hello from pc',
    });
    expect(eventsJson.items[2]).toMatchObject({
      direction: 'receive',
      kind: 'text',
      text: 'hello from phone',
    });
    expect(eventsJson.items[3]).toMatchObject({
      id: 'm-test-1234',
      direction: 'receive',
      kind: 'file',
      name: 'app-release.apk',
    });

    // Inline preview route serves Content-Disposition: inline
    const previewRes = await fetch(
      `http://127.0.0.1:${state.port}${eventsJson.items[0].downloadUrl}?preview=1`,
    );
    expect(previewRes.status).toBe(200);
    expect(previewRes.headers.get('content-disposition')).toContain('inline');

    // Wrong token is rejected with 403
    const badRes = await fetch(`http://127.0.0.1:${state.port}/t/deadbeef`);
    expect(badRes.status).toBe(403);
  });

  it('protects critical Windows system processes from termination', () => {
    expect(isProtectedProcessName('explorer')).toBe(true);
    expect(isProtectedProcessName('svchost')).toBe(true);
    expect(isProtectedProcessName('DWM')).toBe(true);
    expect(isProtectedProcessName('chrome')).toBe(false);
  });
});
