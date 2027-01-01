import { describe, expect, it } from 'vitest';
import {
  FileMagicRequestSchema,
  KillProcessSchema,
  OpenUrlSchema,
  PickFilesSchema,
  RegionRectSchema,
  SetVolumeSchema,
  UpdateSettingsSchema,
} from '../../src/shared/schemas';

describe('IPC schemas', () => {
  it('allows only http and https external URLs', () => {
    expect(OpenUrlSchema.safeParse({ url: 'https://example.com' }).success).toBe(true);
    expect(OpenUrlSchema.safeParse({ url: 'javascript:alert(1)' }).success).toBe(false);
    expect(OpenUrlSchema.safeParse({ url: 'file:///C:/Windows/win.ini' }).success).toBe(false);
  });

  it('validates volume ranges and PID values', () => {
    expect(SetVolumeSchema.safeParse({ volume: 50 }).success).toBe(true);
    expect(SetVolumeSchema.safeParse({ volume: 120 }).success).toBe(false);
    expect(KillProcessSchema.safeParse({ pid: 0 }).success).toBe(false);
    expect(KillProcessSchema.safeParse({ pid: 4321 }).success).toBe(true);
  });

  it('validates file magic requests including Office and PDF actions', () => {
    expect(
      FileMagicRequestSchema.safeParse({ paths: ['C:/a.png'], action: 'img-to-webp' }).success,
    ).toBe(true);
    expect(
      FileMagicRequestSchema.safeParse({ paths: ['C:/doc.docx'], action: 'word-to-pdf' }).success,
    ).toBe(true);
    expect(
      FileMagicRequestSchema.safeParse({ paths: ['C:/doc.pdf'], action: 'pdf-to-excel' }).success,
    ).toBe(true);
    expect(
      FileMagicRequestSchema.safeParse({ paths: ['C:/doc.pdf'], action: 'pdf-to-images' }).success,
    ).toBe(true);
    expect(FileMagicRequestSchema.safeParse({ paths: [], action: 'img-to-webp' }).success).toBe(
      false,
    );
  });

  it('validates capture regions and file picker filters', () => {
    expect(
      RegionRectSchema.safeParse({
        x: 10,
        y: 20,
        width: 300,
        height: 200,
        displayBounds: { x: 0, y: 0, width: 1920, height: 1080 },
        scaleFactor: 1.25,
      }).success,
    ).toBe(true);

    expect(
      PickFilesSchema.safeParse({
        filters: [{ name: 'PDF Files', extensions: ['pdf'] }],
        multiple: false,
      }).success,
    ).toBe(true);
    expect(PickFilesSchema.safeParse(undefined).success).toBe(true);
  });

  it('validates island opacity bounds and partial notification toggles', () => {
    expect(
      UpdateSettingsSchema.safeParse({
        islandOpacity: 65,
        islandAlerts: { media: true, alerts: false },
      }).success,
    ).toBe(true);
    expect(UpdateSettingsSchema.safeParse({ islandOpacity: 10 }).success).toBe(false);
    expect(UpdateSettingsSchema.safeParse({ islandOpacity: 150 }).success).toBe(false);
  });
});
