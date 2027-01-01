import { describe, expect, it } from 'vitest';
import {
  buildOutputFileName,
  classifyFile,
  formatBytes,
  getStorageFolderName,
  sanitizeFilename,
  savedPercent,
} from '../../src/shared/file-utils';

describe('file-utils', () => {
  it('classifies images, pdfs, videos, and other files', () => {
    expect(classifyFile('C:/pics/photo.PNG')).toBe('image');
    expect(classifyFile('doc.pdf')).toBe('pdf');
    expect(classifyFile('clip.mp4')).toBe('video');
    expect(classifyFile('notes.txt')).toBe('other');
  });

  it('maps extensions to dedicated storage folders', () => {
    expect(getStorageFolderName('photo.webp')).toBe('Images');
    expect(getStorageFolderName('demo.mp4')).toBe('Videos');
    expect(getStorageFolderName('invoice.pdf')).toBe('PDF');
    expect(getStorageFolderName('voice.mp3')).toBe('Audio');
    expect(getStorageFolderName('report.docx')).toBe('Docs');
    expect(getStorageFolderName('sheet.xlsx')).toBe('Docs');
    expect(getStorageFolderName('app.apk')).toBe('Files');
  });

  it('formats byte sizes readably', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('builds safe output filenames and prevents traversal characters', () => {
    expect(buildOutputFileName('my photo.png', '-webp', 'webp')).toBe('my photo-webp.webp');
    expect(sanitizeFilename('../../evil:file?.png')).toBe('evil_file_.png');
  });

  it('computes saved percentage', () => {
    expect(savedPercent(1000, 400)).toBe(60);
    expect(savedPercent(0, 100)).toBe(0);
  });
});
