import { execFile } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import sharp from 'sharp';
import {
  buildOutputFileName,
  classifyFile,
  formatBytes,
  savedPercent,
} from '../../shared/file-utils';
import type { FileActionType, FileMagicResult } from '../../shared/types';
import { getCategoryDir } from './storage-paths';
import { detectTools } from './tools-service';

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;

export async function getFilePreview(
  filePath: string,
): Promise<{ name: string; size: number; category: string; dataUrl: string | null }> {
  const name = path.basename(filePath);
  const category = classifyFile(filePath);
  try {
    const stat = await fs.stat(filePath);
    let dataUrl: string | null = null;
    if (category === 'image') {
      const ext = path.extname(filePath).toLowerCase();
      if (ext === '.gif' && stat.size <= 2 * 1024 * 1024) {
        const raw = await fs.readFile(filePath);
        dataUrl = `data:image/gif;base64,${raw.toString('base64')}`;
      } else {
        const thumb = await sharp(filePath)
          .rotate()
          .resize(400, 300, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 78 })
          .toBuffer();
        dataUrl = `data:image/webp;base64,${thumb.toString('base64')}`;
      }
    }
    return { name, size: stat.size, category, dataUrl };
  } catch {
    return { name, size: 0, category, dataUrl: null };
  }
}

async function uniquePath(dir: string, fileName: string): Promise<string> {
  await fs.mkdir(dir, { recursive: true });
  const candidate = path.join(dir, fileName);
  try {
    await fs.access(candidate);
    const dot = fileName.lastIndexOf('.');
    const base = dot > 0 ? fileName.slice(0, dot) : fileName;
    const ext = dot > 0 ? fileName.slice(dot) : '';
    return path.join(dir, `${base}-${Date.now().toString().slice(-4)}${ext}`);
  } catch {
    return candidate;
  }
}

function runFfmpeg(ffmpegPath: string, args: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(ffmpegPath, args, { windowsHide: true, timeout: 180_000 }, (err) => {
      resolve(!err);
    });
  });
}

function resolveNativeScript(fileName: string): string {
  const candidates = [
    path.join(process.cwd(), 'native', fileName),
    path.resolve(__dirname, '../../../native', fileName),
    path.resolve(__dirname, '../../native', fileName),
    ...(process.resourcesPath ? [path.join(process.resourcesPath, 'native', fileName)] : []),
  ];
  for (const c of candidates) {
    if (fsSync.existsSync(c)) return c;
  }
  return candidates[0];
}

function runPowerShellJson<T extends { ok: boolean; message?: string }>(
  scriptName: string,
  args: string[],
  timeout = 180_000,
): Promise<T> {
  return new Promise((resolve) => {
    const scriptPath = resolveNativeScript(scriptName);
    if (!fsSync.existsSync(scriptPath)) {
      resolve({ ok: false, message: `Missing script: ${scriptName}` } as T);
      return;
    }
    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, ...args],
      { windowsHide: true, timeout, maxBuffer: 8 * 1024 * 1024 },
      (err, stdout) => {
        const trimmed = stdout?.trim() ?? '';
        const lastLine = trimmed
          .split(/\r?\n/)
          .reverse()
          .find((line) => line.trim().startsWith('{'));
        if (lastLine) {
          try {
            resolve(JSON.parse(lastLine) as T);
            return;
          } catch {
            // fall through to generic error
          }
        }
        resolve({
          ok: false,
          message: err instanceof Error ? err.message : 'Conversion failed.',
        } as T);
      },
    );
  });
}

async function savePdfResult(
  bytes: Uint8Array,
  sourcePath: string,
  suffix: string,
  messagePrefix: string,
  outputRootDir?: string,
): Promise<FileMagicResult> {
  const outName = buildOutputFileName(path.basename(sourcePath), suffix, '.pdf');
  const outDir = getCategoryDir(outName, outputRootDir ? { baseDir: outputRootDir } : undefined);
  const outPath = await uniquePath(outDir, outName);
  await fs.writeFile(outPath, bytes);
  return {
    ok: true,
    outputPath: outPath,
    outputPaths: [outPath],
    outputBytes: bytes.byteLength,
    message: `${messagePrefix} (${formatBytes(bytes.byteLength)})`,
  };
}

export async function runFileMagic(
  paths: string[],
  action: FileActionType,
  outputRootDir?: string,
): Promise<FileMagicResult> {
  const dirOpts = outputRootDir ? { baseDir: outputRootDir } : undefined;
  const validPaths: string[] = [];
  for (const p of paths) {
    try {
      const stat = await fs.stat(p);
      if (stat.isFile()) validPaths.push(p);
    } catch {
      // skip missing paths
    }
  }

  if (validPaths.length === 0) {
    return { ok: false, message: 'No valid files found.' };
  }

  try {
    if (
      action === 'word-to-pdf' ||
      action === 'pdf-to-word' ||
      action === 'excel-to-pdf' ||
      action === 'pdf-to-excel' ||
      action === 'ppt-to-pdf'
    ) {
      const inputFile = validPaths[0];
      const extMap: Record<typeof action, { ext: string; suffix: string; expected: string }> = {
        'word-to-pdf': {
          ext: '.pdf',
          suffix: '-word',
          expected: 'Word document (.doc/.docx/.rtf/.txt)',
        },
        'pdf-to-word': { ext: '.docx', suffix: '-word', expected: 'PDF file (.pdf)' },
        'excel-to-pdf': { ext: '.pdf', suffix: '-excel', expected: 'Excel file (.xlsx/.xls/.csv)' },
        'pdf-to-excel': { ext: '.xlsx', suffix: '-excel', expected: 'PDF file (.pdf)' },
        'ppt-to-pdf': { ext: '.pdf', suffix: '-ppt', expected: 'PowerPoint file (.pptx/.ppt)' },
      };
      const cfg = extMap[action];
      const inExt = path.extname(inputFile).toLowerCase();
      if ((action === 'pdf-to-word' || action === 'pdf-to-excel') && inExt !== '.pdf') {
        return { ok: false, message: `Select a ${cfg.expected}.` };
      }

      const outName = buildOutputFileName(path.basename(inputFile), cfg.suffix, cfg.ext);
      const outDir = getCategoryDir(outName, dirOpts);
      const outPath = await uniquePath(outDir, outName);

      const res = await runPowerShellJson<{ ok: boolean; message: string; engine?: string }>(
        'office-convert.ps1',
        ['-Action', action, '-InputPath', inputFile, '-OutputPath', outPath],
      );

      if (!res.ok) {
        return { ok: false, message: res.message || `Could not convert ${cfg.expected}.` };
      }

      const stat = await fs.stat(outPath);
      return {
        ok: true,
        outputPath: outPath,
        outputPaths: [outPath],
        outputBytes: stat.size,
        message: `${res.message || 'Converted'} (${formatBytes(stat.size)})`,
      };
    }

    if (action === 'pdf-to-images') {
      const pdfFile = validPaths.find((p) => classifyFile(p) === 'pdf');
      if (!pdfFile) {
        return { ok: false, message: 'Select a PDF file to export as PNG pages.' };
      }
      const imagesRoot = getCategoryDir('page.png', dirOpts);
      const baseName = path
        .basename(pdfFile, path.extname(pdfFile))
        .replace(/[<>:"/\\|?*]+/g, '_')
        .slice(0, 60);
      const outDir = path.join(imagesRoot, `${baseName}-pages`);
      await fs.mkdir(outDir, { recursive: true });

      const res = await runPowerShellJson<{
        ok: boolean;
        message: string;
        count?: number;
        files?: string[];
      }>('pdf-to-images.ps1', ['-InputPath', pdfFile, '-OutputDir', outDir, '-Scale', '2']);

      if (!res.ok || !res.files || res.files.length === 0) {
        return { ok: false, message: res.message || 'Could not render PDF pages.' };
      }

      return {
        ok: true,
        outputPath: res.files[0],
        outputPaths: res.files,
        message: res.message || `Saved ${res.files.length} PNG pages`,
      };
    }

    if (
      action === 'img-to-png' ||
      action === 'img-to-jpg' ||
      action === 'img-to-webp' ||
      action === 'img-compress'
    ) {
      const outputs: string[] = [];
      let totalIn = 0;
      let totalOut = 0;

      for (const filePath of validPaths) {
        if (classifyFile(filePath) !== 'image') continue;
        const stat = await fs.stat(filePath);
        totalIn += stat.size;
        const name = path.basename(filePath);

        let targetExt = '.webp';
        let suffix = '-vanta';
        let pipeline = sharp(filePath, { animated: false }).rotate();

        if (action === 'img-to-png') {
          targetExt = '.png';
          suffix = '-png';
          pipeline = pipeline.png({ compressionLevel: 9 });
        } else if (action === 'img-to-jpg') {
          targetExt = '.jpg';
          suffix = '-jpg';
          pipeline = pipeline
            .flatten({ background: '#050505' })
            .jpeg({ quality: 86, mozjpeg: true });
        } else if (action === 'img-to-webp') {
          targetExt = '.webp';
          suffix = '-webp';
          pipeline = pipeline.webp({ quality: 82 });
        } else {
          targetExt = '.jpg';
          suffix = '-compressed';
          pipeline = pipeline.resize({ width: 1920, withoutEnlargement: true }).jpeg({
            quality: 72,
            mozjpeg: true,
          });
        }

        const outName = buildOutputFileName(name, suffix, targetExt);
        const outDir = getCategoryDir(outName, dirOpts);
        const outPath = await uniquePath(outDir, outName);
        await pipeline.toFile(outPath);
        const outStat = await fs.stat(outPath);
        totalOut += outStat.size;
        outputs.push(outPath);
      }

      if (outputs.length === 0) {
        return { ok: false, message: 'Select image files (PNG/JPG/WebP) for this tool.' };
      }

      const saved = savedPercent(totalIn, totalOut);
      return {
        ok: true,
        outputPath: outputs[0],
        outputPaths: outputs,
        originalBytes: totalIn,
        outputBytes: totalOut,
        savedPercent: saved,
        message:
          outputs.length === 1
            ? `Saved: ${formatBytes(totalIn)} → ${formatBytes(totalOut)}${saved > 0 ? ` (-${saved}%)` : ''}`
            : `Saved ${outputs.length} images to doda-vanta\\Images`,
      };
    }

    if (action === 'images-to-pdf') {
      const images = validPaths.filter((p) => classifyFile(p) === 'image');
      if (images.length === 0) {
        return { ok: false, message: 'Select one or more images to build a PDF.' };
      }

      const pdfDoc = await PDFDocument.create();
      let totalIn = 0;

      for (const imgPath of images) {
        const stat = await fs.stat(imgPath);
        totalIn += stat.size;
        const jpegBuffer = await sharp(imgPath)
          .rotate()
          .resize({ width: 2000, height: 2600, fit: 'inside', withoutEnlargement: true })
          .flatten({ background: '#FFFFFF' })
          .jpeg({ quality: 84, mozjpeg: true })
          .toBuffer();

        const embedded = await pdfDoc.embedJpg(jpegBuffer);
        const page = pdfDoc.addPage([embedded.width, embedded.height]);
        page.drawImage(embedded, {
          x: 0,
          y: 0,
          width: embedded.width,
          height: embedded.height,
        });
      }

      const bytes = await pdfDoc.save({ useObjectStreams: true });
      const res = await savePdfResult(
        bytes,
        images[0],
        '-bundle',
        `PDF created (${images.length} page${images.length > 1 ? 's' : ''})`,
        outputRootDir,
      );
      return {
        ...res,
        originalBytes: totalIn,
        savedPercent: savedPercent(totalIn, bytes.byteLength),
      };
    }

    if (action === 'pdf-compress') {
      const pdfFile = validPaths.find((p) => classifyFile(p) === 'pdf');
      if (!pdfFile) {
        return { ok: false, message: 'Select a PDF file to compress.' };
      }
      const raw = await fs.readFile(pdfFile);
      const doc = await PDFDocument.load(raw, { ignoreEncryption: true });
      doc.setProducer('doda-vanta');
      doc.setCreator('doda-vanta');
      const compressed = await doc.save({
        useObjectStreams: true,
        addDefaultPage: false,
        objectsPerTick: 50,
      });

      const outName = buildOutputFileName(path.basename(pdfFile), '-compact', '.pdf');
      const outDir = getCategoryDir(outName, dirOpts);
      const outPath = await uniquePath(outDir, outName);
      await fs.writeFile(outPath, compressed);
      const saved = savedPercent(raw.byteLength, compressed.byteLength);
      return {
        ok: true,
        outputPath: outPath,
        outputPaths: [outPath],
        originalBytes: raw.byteLength,
        outputBytes: compressed.byteLength,
        savedPercent: saved,
        message: `PDF saved: ${formatBytes(raw.byteLength)} → ${formatBytes(compressed.byteLength)}${saved > 0 ? ` (-${saved}%)` : ' (already tight)'}`,
      };
    }

    if (action === 'pdf-merge') {
      const pdfFiles = validPaths.filter((p) => classifyFile(p) === 'pdf');
      if (pdfFiles.length < 2) {
        return { ok: false, message: 'Select 2 or more PDF files to merge.' };
      }
      const merged = await PDFDocument.create();
      let totalPages = 0;
      for (const pdfFile of pdfFiles) {
        const raw = await fs.readFile(pdfFile);
        const src = await PDFDocument.load(raw, { ignoreEncryption: true });
        const copied = await merged.copyPages(src, src.getPageIndices());
        for (const page of copied) {
          merged.addPage(page);
          totalPages += 1;
        }
      }
      const bytes = await merged.save({ useObjectStreams: true });
      return await savePdfResult(
        bytes,
        pdfFiles[0],
        '-merged',
        `Merged ${pdfFiles.length} PDFs (${totalPages} pages)`,
        outputRootDir,
      );
    }

    if (action === 'pdf-split') {
      const pdfFile = validPaths.find((p) => classifyFile(p) === 'pdf');
      if (!pdfFile) {
        return { ok: false, message: 'Select a PDF file to split.' };
      }
      const raw = await fs.readFile(pdfFile);
      const src = await PDFDocument.load(raw, { ignoreEncryption: true });
      const count = src.getPageCount();
      if (count === 0) {
        return { ok: false, message: 'This PDF has no pages.' };
      }

      const pdfRoot = getCategoryDir(pdfFile, dirOpts);
      const baseName = path
        .basename(pdfFile, path.extname(pdfFile))
        .replace(/[<>:"/\\|?*]+/g, '_')
        .slice(0, 60);
      const splitDir = path.join(pdfRoot, `${baseName}-split`);
      await fs.mkdir(splitDir, { recursive: true });

      const outputs: string[] = [];
      let totalOut = 0;
      const padWidth = Math.max(2, String(count).length);
      for (let i = 0; i < count; i += 1) {
        const single = await PDFDocument.create();
        const [page] = await single.copyPages(src, [i]);
        single.addPage(page);
        const bytes = await single.save({ useObjectStreams: true });
        const pageName = `${baseName}-p${String(i + 1).padStart(padWidth, '0')}.pdf`;
        const outPath = await uniquePath(splitDir, pageName);
        await fs.writeFile(outPath, bytes);
        outputs.push(outPath);
        totalOut += bytes.byteLength;
      }

      return {
        ok: true,
        outputPath: outputs[0],
        outputPaths: outputs,
        originalBytes: raw.byteLength,
        outputBytes: totalOut,
        message: `Split into ${count} PDF${count > 1 ? 's' : ''} (${formatBytes(totalOut)})`,
      };
    }

    if (action === 'pdf-rotate') {
      const pdfFile = validPaths.find((p) => classifyFile(p) === 'pdf');
      if (!pdfFile) {
        return { ok: false, message: 'Select a PDF file to rotate.' };
      }
      const raw = await fs.readFile(pdfFile);
      const doc = await PDFDocument.load(raw, { ignoreEncryption: true });
      const pages = doc.getPages();
      for (const page of pages) {
        const current = page.getRotation().angle;
        page.setRotation(degrees((current + 90) % 360));
      }
      const bytes = await doc.save({ useObjectStreams: true });
      return await savePdfResult(
        bytes,
        pdfFile,
        '-rotated',
        `Rotated ${pages.length} pages 90°`,
        outputRootDir,
      );
    }

    if (action === 'pdf-reverse') {
      const pdfFile = validPaths.find((p) => classifyFile(p) === 'pdf');
      if (!pdfFile) {
        return { ok: false, message: 'Select a PDF file to reverse pages.' };
      }
      const raw = await fs.readFile(pdfFile);
      const src = await PDFDocument.load(raw, { ignoreEncryption: true });
      const out = await PDFDocument.create();
      const indices = src.getPageIndices().reverse();
      const copied = await out.copyPages(src, indices);
      for (const page of copied) out.addPage(page);
      const bytes = await out.save({ useObjectStreams: true });
      return await savePdfResult(
        bytes,
        pdfFile,
        '-reversed',
        `Reversed ${indices.length} pages`,
        outputRootDir,
      );
    }

    if (action === 'pdf-page-numbers') {
      const pdfFile = validPaths.find((p) => classifyFile(p) === 'pdf');
      if (!pdfFile) {
        return { ok: false, message: 'Select a PDF file to number pages.' };
      }
      const raw = await fs.readFile(pdfFile);
      const doc = await PDFDocument.load(raw, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      const total = pages.length;
      const fontSize = 9.5;

      pages.forEach((page, idx) => {
        const { width } = page.getSize();
        const label = `${idx + 1} / ${total}`;
        const textWidth = font.widthOfTextAtSize(label, fontSize);
        page.drawText(label, {
          x: (width - textWidth) / 2,
          y: 16,
          size: fontSize,
          font,
          color: rgb(0.32, 0.32, 0.36),
        });
      });

      const bytes = await doc.save({ useObjectStreams: true });
      return await savePdfResult(
        bytes,
        pdfFile,
        '-numbered',
        `Numbered ${total} pages`,
        outputRootDir,
      );
    }

    if (action === 'pdf-fit-a4') {
      const pdfFile = validPaths.find((p) => classifyFile(p) === 'pdf');
      if (!pdfFile) {
        return { ok: false, message: 'Select a PDF file to fit onto A4.' };
      }
      const raw = await fs.readFile(pdfFile);
      const src = await PDFDocument.load(raw, { ignoreEncryption: true });
      const out = await PDFDocument.create();
      const srcPages = src.getPages();
      const margin = 16;

      for (const srcPage of srcPages) {
        const { width: sw, height: sh } = srcPage.getSize();
        const isLandscape = sw > sh;
        const tw = isLandscape ? A4_HEIGHT : A4_WIDTH;
        const th = isLandscape ? A4_WIDTH : A4_HEIGHT;
        const page = out.addPage([tw, th]);
        if (!srcPage.node.Contents()) continue;
        const embedded = await out.embedPage(srcPage);
        const scale = Math.min((tw - margin * 2) / sw, (th - margin * 2) / sh);
        const dw = sw * scale;
        const dh = sh * scale;
        page.drawPage(embedded, {
          x: (tw - dw) / 2,
          y: (th - dh) / 2,
          width: dw,
          height: dh,
        });
      }

      const bytes = await out.save({ useObjectStreams: true });
      return await savePdfResult(
        bytes,
        pdfFile,
        '-a4',
        `Fitted ${srcPages.length} pages to A4`,
        outputRootDir,
      );
    }

    if (action === 'pdf-2up') {
      const pdfFile = validPaths.find((p) => classifyFile(p) === 'pdf');
      if (!pdfFile) {
        return { ok: false, message: 'Select a PDF file for 2-in-1 layout.' };
      }
      const raw = await fs.readFile(pdfFile);
      const src = await PDFDocument.load(raw, { ignoreEncryption: true });
      const out = await PDFDocument.create();
      const srcPages = src.getPages();
      const sheetW = A4_HEIGHT;
      const sheetH = A4_WIDTH;
      const margin = 18;
      const gutter = 14;
      const slotW = (sheetW - margin * 2 - gutter) / 2;
      const slotH = sheetH - margin * 2;

      for (let i = 0; i < srcPages.length; i += 2) {
        const sheet = out.addPage([sheetW, sheetH]);
        for (let slot = 0; slot < 2; slot += 1) {
          const srcPage = srcPages[i + slot];
          if (!srcPage) break;
          if (!srcPage.node.Contents()) continue;
          const { width: sw, height: sh } = srcPage.getSize();
          const embedded = await out.embedPage(srcPage);
          const scale = Math.min(slotW / sw, slotH / sh);
          const dw = sw * scale;
          const dh = sh * scale;
          const slotX = margin + slot * (slotW + gutter);
          sheet.drawPage(embedded, {
            x: slotX + (slotW - dw) / 2,
            y: margin + (slotH - dh) / 2,
            width: dw,
            height: dh,
          });
        }
      }

      const bytes = await out.save({ useObjectStreams: true });
      return await savePdfResult(
        bytes,
        pdfFile,
        '-2in1',
        `2-in-1 ready (${out.getPageCount()} sheets)`,
        outputRootDir,
      );
    }

    if (action === 'pdf-clean-meta') {
      const pdfFile = validPaths.find((p) => classifyFile(p) === 'pdf');
      if (!pdfFile) {
        return { ok: false, message: 'Select a PDF file to strip metadata.' };
      }
      const raw = await fs.readFile(pdfFile);
      const doc = await PDFDocument.load(raw, { ignoreEncryption: true });
      doc.setTitle('');
      doc.setAuthor('');
      doc.setSubject('');
      doc.setKeywords([]);
      doc.setProducer('');
      doc.setCreator('');
      doc.setCreationDate(new Date(0));
      doc.setModificationDate(new Date(0));
      const bytes = await doc.save({ useObjectStreams: true });
      return await savePdfResult(
        bytes,
        pdfFile,
        '-clean',
        'Metadata stripped cleanly',
        outputRootDir,
      );
    }

    if (action === 'video-compress-wa' || action === 'video-compress-email') {
      const videoFile = validPaths.find((p) => classifyFile(p) === 'video');
      if (!videoFile) {
        return { ok: false, message: 'Select a video file (MP4/MOV/MKV/WebM).' };
      }
      const tools = await detectTools();
      if (!tools.ffmpeg) {
        return {
          ok: false,
          message: 'ffmpeg not found. Run: winget install Gyan.FFmpeg',
        };
      }
      const inStat = await fs.stat(videoFile);
      const isEmail = action === 'video-compress-email';
      const outName = buildOutputFileName(
        path.basename(videoFile),
        isEmail ? '-email' : '-whatsapp',
        '.mp4',
      );
      const outDir = getCategoryDir(outName, dirOpts);
      const outPath = await uniquePath(outDir, outName);

      const args = [
        '-y',
        '-i',
        videoFile,
        '-vf',
        isEmail ? "scale='min(854,iw)':-2" : "scale='min(1280,iw)':-2",
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        isEmail ? '31' : '27',
        '-c:a',
        'aac',
        '-b:a',
        isEmail ? '64k' : '96k',
        '-movflags',
        '+faststart',
        outPath,
      ];

      const ok = await runFfmpeg(tools.ffmpeg, args);
      if (!ok) {
        return { ok: false, message: 'ffmpeg compression failed for this file.' };
      }
      const outStat = await fs.stat(outPath);
      const saved = savedPercent(inStat.size, outStat.size);
      return {
        ok: true,
        outputPath: outPath,
        outputPaths: [outPath],
        originalBytes: inStat.size,
        outputBytes: outStat.size,
        savedPercent: saved,
        message: `Video ready: ${formatBytes(inStat.size)} → ${formatBytes(outStat.size)} (-${Math.max(0, saved)}%)`,
      };
    }

    return { ok: false, message: 'Unsupported action.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'File conversion failed.',
    };
  }
}
