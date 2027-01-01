import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { desktopCapturer } from 'electron';
import { explainError } from '../../shared/error-explainer';
import type { OcrResult, RegionRect, TranslateResult } from '../../shared/types';
import { runPowerShellScript } from './ps-runner';

export async function captureRegionAndOcr(rect: RegionRect): Promise<OcrResult> {
  const thumbW = Math.round(rect.displayBounds.width * rect.scaleFactor);
  const thumbH = Math.round(rect.displayBounds.height * rect.scaleFactor);

  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: thumbW, height: thumbH },
  });

  const primary = sources[0];
  if (!primary) {
    return { ok: false, text: '', message: 'Could not capture screen.' };
  }

  const cropX = Math.max(0, Math.round(rect.x * rect.scaleFactor));
  const cropY = Math.max(0, Math.round(rect.y * rect.scaleFactor));
  const cropW = Math.max(16, Math.round(rect.width * rect.scaleFactor));
  const cropH = Math.max(16, Math.round(rect.height * rect.scaleFactor));

  const cropped = primary.thumbnail.crop({
    x: cropX,
    y: cropY,
    width: cropW,
    height: cropH,
  });

  const tempFile = path.join(os.tmpdir(), `vanta-ocr-${Date.now()}.png`);
  try {
    await fs.writeFile(tempFile, cropped.toPNG());
    const psResult = await runPowerShellScript<{ ok: boolean; text: string; message?: string }>(
      'win-ocr.ps1',
      ['-ImagePath', tempFile],
      15_000,
    );

    if (!psResult || !psResult.ok) {
      return {
        ok: false,
        text: '',
        message: psResult?.message ?? 'Windows OCR engine returned no result.',
      };
    }

    const text = psResult.text.trim();
    return {
      ok: true,
      text,
      errorExplain: explainError(text),
      message: text ? 'Text copied & analyzed.' : 'No text detected in selected area.',
    };
  } finally {
    await fs.rm(tempFile, { force: true });
  }
}

export async function translateText(
  text: string,
  targetLang: 'hi' | 'en',
): Promise<TranslateResult> {
  const sourceLang = targetLang === 'hi' ? 'en' : 'hi';
  try {
    const endpoint = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      text.slice(0, 480),
    )}&langpair=${sourceLang}|${targetLang}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(endpoint, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) {
      return { ok: false, text: '', message: 'Translation service unavailable.' };
    }
    const data = (await res.json()) as { responseData?: { translatedText?: string } };
    const translated = data.responseData?.translatedText?.trim();
    if (!translated) {
      return { ok: false, text: '', message: 'No translation returned.' };
    }
    return { ok: true, text: translated };
  } catch {
    return {
      ok: false,
      text: '',
      message: 'Offline — online translation requires internet.',
    };
  }
}
