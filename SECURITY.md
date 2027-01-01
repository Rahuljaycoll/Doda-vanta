# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| `1.x` | Yes |

## Security Architecture

- **Electron Isolation:** All browser windows run with `contextIsolation: true`, `nodeIntegration: false`, and strict Content Security Policies (CSP).
- **IPC Validation:** Every IPC request from renderer processes is validated with Zod schemas in `src/shared/schemas.ts`.
- **LAN Wi-Fi Drop Server:**
  - Bound to a cryptographically random 128-bit hex token (`/t/<token>`).
  - Auto-expires after the session TTL or immediately when stopped/closed.
  - Sanitizes uploaded filenames (strips traversal segments, control characters, and reserved Windows characters).
  - Enforces resolved-path containment inside the `Drop` folder.
  - Serves `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`.
- **Process Rescue Safeguards:** `PROTECTED_PROCESSES` blocks terminating critical Windows OS processes and the `doda-vanta` host process.
- **External Links:** Only `http://` and `https://` schemes are permitted via `shell.openExternal`.

## Reporting a Vulnerability

Please do **not** open a public issue for security vulnerabilities. Report details privately to the repository maintainer with steps to reproduce and potential impact so it can be triaged and patched promptly.
