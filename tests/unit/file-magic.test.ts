import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { afterAll, describe, expect, it } from 'vitest';
import { getFilePreview, runFileMagic } from '../../src/main/services/file-magic-service';
import {
  ensureAppFolders,
  getAppDropDir,
  getAppRootDir,
  getCategoryDir,
} from '../../src/main/services/storage-paths';

describe('one-click PDF/image tools & storage folders', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'doda-vanta-pdf-test-'));

  afterAll(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function makeSamplePdf(name: string, pages: number): Promise<string> {
    const doc = await PDFDocument.create();
    doc.setTitle('Secret Title');
    doc.setAuthor('Secret Author');
    for (let i = 0; i < pages; i += 1) {
      const page = doc.addPage([400, 600]);
      if (i === 0) {
        page.drawText(`Page ${i + 1}`, { x: 40, y: 500, size: 24 });
      }
    }
    const bytes = await doc.save();
    const full = path.join(tempDir, name);
    fs.writeFileSync(full, bytes);
    return full;
  }

  async function makeSampleImage(name: string): Promise<string> {
    const full = path.join(tempDir, name);
    await sharp({
      create: {
        width: 120,
        height: 80,
        channels: 3,
        background: { r: 34, g: 197, b: 94 },
      },
    })
      .png()
      .toFile(full);
    return full;
  }

  it('creates app & drop category folders properly', () => {
    expect(getAppRootDir()).toBe(path.join(os.homedir(), 'Documents', 'doda-vanta'));
    expect(getAppDropDir()).toBe(path.join(os.homedir(), 'Documents', 'doda-vanta', 'Drop'));

    const sandboxRoot = path.join(tempDir, 'root');
    ensureAppFolders(sandboxRoot);
    for (const folder of ['Images', 'Videos', 'PDF', 'Audio', 'Docs', 'Files']) {
      expect(fs.existsSync(path.join(sandboxRoot, folder))).toBe(true);
      expect(fs.existsSync(path.join(sandboxRoot, 'Drop', folder))).toBe(true);
    }
    expect(getCategoryDir('photo.png', { baseDir: sandboxRoot })).toBe(
      path.join(sandboxRoot, 'Images'),
    );
    expect(getCategoryDir('clip.mp4', { inDrop: true, baseDir: sandboxRoot })).toBe(
      path.join(sandboxRoot, 'Videos'),
    );
    expect(getCategoryDir('notes.docx', { baseDir: sandboxRoot })).toBe(
      path.join(sandboxRoot, 'Docs'),
    );
  });

  it('converts images and generates thumbnail previews cleanly', async () => {
    const imgPath = await makeSampleImage('sample.png');
    const outRoot = path.join(tempDir, 'img-out');

    const preview = await getFilePreview(imgPath);
    expect(preview.category).toBe('image');
    expect(preview.dataUrl?.startsWith('data:image/webp;base64,')).toBe(true);

    const webpRes = await runFileMagic([imgPath], 'img-to-webp', outRoot);
    expect(webpRes.ok, webpRes.message).toBe(true);
    expect(path.dirname(webpRes.outputPath!)).toBe(path.join(outRoot, 'Images'));

    const jpgRes = await runFileMagic([imgPath], 'img-to-jpg', outRoot);
    expect(jpgRes.ok, jpgRes.message).toBe(true);

    const bundleRes = await runFileMagic([imgPath], 'images-to-pdf', outRoot);
    expect(bundleRes.ok, bundleRes.message).toBe(true);
    expect(path.dirname(bundleRes.outputPath!)).toBe(path.join(outRoot, 'PDF'));
  });

  it('runs merge, split, rotate, reverse, page numbers, fit A4, 2-in-1, and clean metadata', async () => {
    const pdfA = await makeSamplePdf('sampleA.pdf', 2);
    const pdfB = await makeSamplePdf('sampleB.pdf', 1);
    const outRoot = path.join(tempDir, 'out');
    const expectedPdfDir = path.join(outRoot, 'PDF');

    const mergeRes = await runFileMagic([pdfA, pdfB], 'pdf-merge', outRoot);
    expect(mergeRes.ok, mergeRes.message).toBe(true);
    expect(path.dirname(mergeRes.outputPath!)).toBe(expectedPdfDir);
    const mergedDoc = await PDFDocument.load(fs.readFileSync(mergeRes.outputPath!));
    expect(mergedDoc.getPageCount()).toBe(3);

    const rotateRes = await runFileMagic([pdfA], 'pdf-rotate', outRoot);
    expect(rotateRes.ok, rotateRes.message).toBe(true);
    const rotatedDoc = await PDFDocument.load(fs.readFileSync(rotateRes.outputPath!));
    expect(rotatedDoc.getPage(0).getRotation().angle).toBe(90);

    const reverseRes = await runFileMagic([pdfA], 'pdf-reverse', outRoot);
    expect(reverseRes.ok, reverseRes.message).toBe(true);

    const numRes = await runFileMagic([pdfA], 'pdf-page-numbers', outRoot);
    expect(numRes.ok, numRes.message).toBe(true);

    const a4Res = await runFileMagic([pdfA], 'pdf-fit-a4', outRoot);
    expect(a4Res.ok, a4Res.message).toBe(true);
    const a4Doc = await PDFDocument.load(fs.readFileSync(a4Res.outputPath!));
    expect(Math.round(a4Doc.getPage(0).getSize().width)).toBe(595);

    const twoUpRes = await runFileMagic([pdfA], 'pdf-2up', outRoot);
    expect(twoUpRes.ok, twoUpRes.message).toBe(true);
    const twoUpDoc = await PDFDocument.load(fs.readFileSync(twoUpRes.outputPath!));
    expect(twoUpDoc.getPageCount()).toBe(1);

    const cleanRes = await runFileMagic([pdfA], 'pdf-clean-meta', outRoot);
    expect(cleanRes.ok, cleanRes.message).toBe(true);
    const cleanDoc = await PDFDocument.load(fs.readFileSync(cleanRes.outputPath!));
    expect(cleanDoc.getAuthor() ?? '').toBe('');
    expect(cleanDoc.getTitle() ?? '').toBe('');

    const splitRes = await runFileMagic([pdfA], 'pdf-split', outRoot);
    expect(splitRes.ok, splitRes.message).toBe(true);
    expect(splitRes.outputPaths?.length).toBe(2);
    const splitDir = path.dirname(splitRes.outputPath!);
    expect(path.dirname(splitDir)).toBe(expectedPdfDir);
  });
});
