# Contributing to doda-vanta

Thank you for contributing to **doda-vanta**.

## Local Development Setup

```bash
npm install
npm run build
npm start
```

Requires **Node.js 22+** on Windows 10/11 for full native WinRT/COM testing. Unit tests and builds also run on Linux in CI.

## Quality Gates

Before opening a pull request, ensure every check passes:

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

Auto-format with `npm run format`.

## Coding Conventions
- **TypeScript Strict Mode:** Avoid `any`; define shared IPC types in `src/shared/types.ts` and validate payloads with Zod in `src/shared/schemas.ts`.
- **Native Scripts (`native/*.ps1`):** Keep scripts ASCII-safe, run silently with `windowsHide: true`, and release COM objects inside `finally` blocks.
- **UI Consistency:** Respect the borderless matte Z-black theme (`border: 0 !important`), `Segoe UI Variable Display` font stack (no monospace), and green (`#22C55E`) primary accent.
- **File Routing:** Always save generated/received files through `src/main/services/storage-paths.ts`.

## Commit & Branch Guidelines
- Use concise imperative commit messages (e.g., `fix: prevent audio slider process pileup`, `feat: add PDF 2-in-1 tool`).
- Keep PRs focused on a single feature or bug fix.
- Update tests and documentation when behavior changes.
