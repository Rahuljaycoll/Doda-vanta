import { describe, expect, it } from 'vitest';
import {
  analyzeClipboardText,
  cleanTrackingUrl,
  hexToRgb,
  rgbToHsl,
} from '../../src/shared/clipboard-intel';

describe('clipboard-intel', () => {
  it('detects 3-digit and 6-digit hex colors with RGB and HSL', () => {
    const short = analyzeClipboardText('#f60');
    expect(short.kind).toBe('hex');
    expect(short.hexColor).toBe('#FF6600');
    expect(short.rgb).toBe('rgb(255, 102, 0)');
    expect(short.hsl).toBe('hsl(24, 100%, 50%)');

    expect(hexToRgb('invalid')).toBeNull();
    expect(rgbToHsl(0, 0, 0)).toEqual({ h: 0, s: 0, l: 0 });
  });

  it('extracts OTP from direct code and message text', () => {
    expect(analyzeClipboardText('482910')).toEqual({ kind: 'otp', otpCode: '482910' });
    const msg = analyzeClipboardText('Your login verification code is 991244. Do not share.');
    expect(msg.kind).toBe('otp');
    expect(msg.otpCode).toBe('991244');
  });

  it('validates and formats JSON payloads', () => {
    const res = analyzeClipboardText('{"name":"Vanta","mode":"matte"}');
    expect(res.kind).toBe('json');
    expect(res.prettyJson).toContain('\n  "name": "Vanta"');
    expect(res.minifiedJson).toBe('{"name":"Vanta","mode":"matte"}');
  });

  it('strips tracking parameters from URLs', () => {
    const cleaned = cleanTrackingUrl(
      'https://example.com/item?id=42&utm_source=x&fbclid=abc123&gclid=xyz',
    );
    expect(cleaned).not.toBeNull();
    expect(cleaned?.removed).toBe(3);
    expect(cleaned?.cleaned).toBe('https://example.com/item?id=42');
  });

  it('classifies video URLs and cleans tracking params', () => {
    const res = analyzeClipboardText('https://youtu.be/dQw4w9WgXcQ?si=trackingtoken');
    expect(res.kind).toBe('video-url');
    expect(res.removedParams).toBe(1);
    expect(res.cleanedUrl).toBe('https://youtu.be/dQw4w9WgXcQ');
  });

  it('detects known developer error snippets', () => {
    const res = analyzeClipboardText('Error: listen EADDRINUSE: address already in use :::3000');
    expect(res.kind).toBe('error');
    expect(res.errorTitle).toBe('Port Already In Use');
  });
});
