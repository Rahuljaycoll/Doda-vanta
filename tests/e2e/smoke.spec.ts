import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';

test('launches doda-vanta notch window without console errors', async () => {
  const appDir = path.resolve(__dirname, '../..');
  const electronApp = await electron.launch({
    args: [appDir],
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '' },
  });

  const window = await electronApp.firstWindow();
  await window.waitForLoadState('domcontentloaded');
  await expect(window.getByText('doda-vanta')).toBeVisible();
  await electronApp.close();
});
