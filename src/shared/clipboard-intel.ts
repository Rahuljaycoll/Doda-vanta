import { TRACKING_QUERY_PARAMS } from './constants';
import { explainError } from './error-explainer';
import type { ClipboardMeta } from './types';

const HEX_REGEX = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const OTP_CONTEXT_REGEX = /\b(?:otp|code|pin|passcode|verification|verify|2fa|login)\b/i;
const OTP_DIGITS_REGEX = /\b(\d{4,8})\b/;
const PURE_OTP_REGEX = /^\d{4,8}$/;
const VIDEO_URL_REGEX =
  /(?:youtube\.com\/(?:watch|shorts|live)|youtu\.be\/|vimeo\.com\/|instagram\.com\/(?:reel|p)\/|x\.com\/.*\/status\/|twitter\.com\/.*\/status\/|tiktok\.com\/)/i;

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const normalized = hex.startsWith('#') ? hex.slice(1) : hex;
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(normalized)) return null;
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((c) => c + c)
          .join('')
      : normalized;
  const num = Number.parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function cleanTrackingUrl(raw: string): { cleaned: string; removed: number } | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    let removed = 0;
    const keys = Array.from(url.searchParams.keys());
    for (const key of keys) {
      if (TRACKING_QUERY_PARAMS.has(key.toLowerCase()) || key.toLowerCase().startsWith('utm_')) {
        url.searchParams.delete(key);
        removed += 1;
      }
    }
    return { cleaned: url.toString(), removed };
  } catch {
    return null;
  }
}

export function analyzeClipboardText(raw: string): ClipboardMeta {
  const text = raw.trim();
  const wordCount = text ? text.split(/\s+/).length : 0;

  // 1. Hex Color
  if (text.startsWith('#') && HEX_REGEX.test(text)) {
    const rgb = hexToRgb(text);
    if (rgb) {
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      const hexNorm =
        text.length === 4
          ? `#${text
              .slice(1)
              .split('')
              .map((c) => c + c)
              .join('')
              .toUpperCase()}`
          : text.toUpperCase();
      return {
        kind: 'hex',
        hexColor: hexNorm,
        rgb: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
        hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
      };
    }
  }

  // 2. JSON
  if (
    (text.startsWith('{') && text.endsWith('}')) ||
    (text.startsWith('[') && text.endsWith(']'))
  ) {
    try {
      const parsed = JSON.parse(text) as unknown;
      return {
        kind: 'json',
        prettyJson: JSON.stringify(parsed, null, 2),
        minifiedJson: JSON.stringify(parsed),
        wordCount,
      };
    } catch {
      // Not valid JSON; continue detection
    }
  }

  // 3. URL / Video URL
  if (/^https?:\/\/\S+$/i.test(text)) {
    const cleaned = cleanTrackingUrl(text);
    const isVideo = VIDEO_URL_REGEX.test(text);
    return {
      kind: isVideo ? 'video-url' : 'url',
      cleanedUrl: cleaned?.cleaned ?? text,
      removedParams: cleaned?.removed ?? 0,
    };
  }

  // 4. OTP Code
  if (PURE_OTP_REGEX.test(text)) {
    return { kind: 'otp', otpCode: text };
  }
  if (text.length <= 240 && OTP_CONTEXT_REGEX.test(text)) {
    const match = text.match(OTP_DIGITS_REGEX);
    if (match?.[1]) {
      return { kind: 'otp', otpCode: match[1] };
    }
  }

  // 5. Known error snippet
  const explained = explainError(text);
  if (explained) {
    return {
      kind: 'error',
      errorTitle: explained.title,
      errorExplainEn: explained.en,
      errorExplainHi: explained.hi,
      errorFix: explained.fix,
      wordCount,
    };
  }

  return { kind: 'text', wordCount };
}
