import { describe, expect, it } from 'vitest';
import { explainError } from '../../src/shared/error-explainer';

describe('error-explainer', () => {
  it('explains common Node, Git, Python, and Windows errors', () => {
    expect(explainError("Cannot find module 'lodash'")?.title).toBe('Missing Dependency / Package');
    expect(explainError('CONFLICT (content): Merge conflict in app.ts')?.title).toBe(
      'Git Merge Conflict',
    );
    expect(explainError('JavaScript heap out of memory')?.title).toBe('Out Of Memory (RAM Full)');
    expect(
      explainError("TypeError: Cannot read properties of undefined (reading 'id')")?.title,
    ).toBe('Null / Undefined Property Access');
    expect(explainError('ENOENT: no such file or directory')?.title).toBe('File Or Folder Missing');
  });

  it('returns null for normal prose', () => {
    expect(explainError('Hello world from Vanta capsule')).toBeNull();
    expect(explainError('hi')).toBeNull();
  });
});
