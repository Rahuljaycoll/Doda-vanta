import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getStorageFolderName, type StorageFolderName } from '../../shared/file-utils';

/**
 * Canonical output folders created under `~/Documents/doda-vanta`
 * and mirrored inside `~/Documents/doda-vanta/Drop`.
 */
export const APP_FOLDER_NAMES: readonly StorageFolderName[] = [
  'Images',
  'Videos',
  'PDF',
  'Audio',
  'Docs',
  'Files',
];

/** Returns the root directory for all app-generated exports. */
export function getAppRootDir(): string {
  return path.join(os.homedir(), 'Documents', 'doda-vanta');
}

/** Returns the root directory for files received via Phone <-> PC Drop. */
export function getAppDropDir(): string {
  return path.join(getAppRootDir(), 'Drop');
}

/** Ensures every category subfolder exists inside `baseDir`. */
export function ensureSubfolders(baseDir: string): void {
  fs.mkdirSync(baseDir, { recursive: true });
  for (const name of APP_FOLDER_NAMES) {
    fs.mkdirSync(path.join(baseDir, name), { recursive: true });
  }
}

/** Initializes the full doda-vanta folder tree (exports + Drop inbox). */
export function ensureAppFolders(rootDir = getAppRootDir()): void {
  ensureSubfolders(rootDir);
  ensureSubfolders(path.join(rootDir, 'Drop'));
}

/**
 * Resolves and ensures the category subfolder matching a file extension.
 * Passing `baseDir` isolates tests/custom roots from the user's Documents folder.
 */
export function getCategoryDir(
  fileNameOrPath: string,
  options?: { inDrop?: boolean; baseDir?: string },
): string {
  const folder = getStorageFolderName(fileNameOrPath);
  const root = options?.baseDir ?? (options?.inDrop ? getAppDropDir() : getAppRootDir());
  const dir = path.join(root, folder);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
