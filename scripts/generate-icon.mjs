import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(__dirname, '../assets');
fs.mkdirSync(assetsDir, { recursive: true });

// Pure matte z-black rounded square with centered crisp green capsule dot
const svg = `
<svg width="256" height="256" viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg">
  <rect x="12" y="12" width="232" height="232" rx="64" fill="#050505"/>
  <rect x="52" y="96" width="152" height="64" rx="32" fill="#141414"/>
  <circle cx="96" cy="128" r="14" fill="#22C55E"/>
  <rect x="126" y="120" width="54" height="16" rx="8" fill="#FFFFFF"/>
</svg>
`;

async function generate() {
  const outPng = path.join(assetsDir, 'vanta.png');
  const outTray = path.join(assetsDir, 'tray.png');

  await sharp(Buffer.from(svg)).resize(256, 256).png().toFile(outPng);
  await sharp(Buffer.from(svg)).resize(32, 32).png().toFile(outTray);

  console.log('[Vanta] Icons generated:', outPng, outTray);
}

generate().catch((err) => {
  console.error('[Vanta] Icon generation failed:', err);
  process.exit(1);
});
