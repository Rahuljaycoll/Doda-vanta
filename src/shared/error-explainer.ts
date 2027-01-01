import type { ErrorExplanation } from './types';

export const ERROR_DICTIONARY: ErrorExplanation[] = [
  {
    id: 'eaddrinuse',
    pattern: /EADDRINUSE|address already in use/i,
    title: 'Port Already In Use',
    en: 'Another program or background server is already using this network port.',
    hi: 'Is port pe pehle se koi aur app ya server chal raha hai.',
    fix: 'Stop the old server or change the port number (e.g. kill process via netstat / Task Manager).',
  },
  {
    id: 'enoent',
    pattern: /ENOENT|no such file or directory|cannot find the path/i,
    title: 'File Or Folder Missing',
    en: 'The program tried to open a file or folder path that does not exist.',
    hi: 'App jis file ya folder ko dhoondh raha hai, wo us path pe nahi mili.',
    fix: 'Verify the exact file path, spelling, and make sure the file exists before running.',
  },
  {
    id: 'eacces',
    pattern: /EACCES|EPERM|permission denied|access is denied/i,
    title: 'Permission Denied',
    en: 'Windows blocked access because the file is locked or needs administrator rights.',
    hi: 'Permission nahi mili ya file kisi aur app me open/locked hai.',
    fix: 'Close apps using that file, or run the terminal/tool as Administrator.',
  },
  {
    id: 'module-not-found',
    pattern: /Cannot find module|MODULE_NOT_FOUND|ModuleNotFoundError/i,
    title: 'Missing Dependency / Package',
    en: 'A required library is not installed in this project environment.',
    hi: 'Is project me zaroori package/module install nahi hua hai.',
    fix: 'Run `npm install` (Node) or `pip install <pkg>` (Python) inside the project folder.',
  },
  {
    id: 'cors',
    pattern: /CORS policy|Access-Control-Allow-Origin/i,
    title: 'Browser CORS Block',
    en: 'The backend server did not allow this web origin to read its response.',
    hi: 'Server ne browser ko is website se data lene ki permission nahi di.',
    fix: 'Enable CORS headers on the backend server or use a dev proxy.',
  },
  {
    id: 'oom',
    pattern: /JavaScript heap out of memory|OutOfMemoryError|MemoryError/i,
    title: 'Out Of Memory (RAM Full)',
    en: 'The process ran out of available RAM while processing data or bundling.',
    hi: 'Is app ko jitni RAM chahiye thi, wo khatam ho gayi.',
    fix: 'Close heavy tabs/apps or increase Node heap with `NODE_OPTIONS=--max-old-space-size=4096`.',
  },
  {
    id: 'git-merge',
    pattern: /CONFLICT \(content\)|Merge conflict|not something we can merge/i,
    title: 'Git Merge Conflict',
    en: 'Two branches changed the same lines in a file, so Git needs you to pick one.',
    hi: 'Do branches me same line change ho gayi hai, Git ko manual choice chahiye.',
    fix: 'Open the conflicted file, choose Incoming/Current changes, then commit.',
  },
  {
    id: 'git-rejected',
    pattern: /\[rejected\].*non-fast-forward|fetch first/i,
    title: 'Git Push Out Of Sync',
    en: 'The remote repo has newer commits that your local branch does not have yet.',
    hi: 'Remote (GitHub) pe naye commits hain jo tumhare local folder me nahi hain.',
    fix: 'Run `git pull --rebase` first, then run `git push` again.',
  },
  {
    id: 'ssl-cert',
    pattern: /CERT_HAS_EXPIRED|UNABLE_TO_VERIFY_LEAF_SIGNATURE|SSL: CERTIFICATE_VERIFY_FAILED/i,
    title: 'SSL Certificate Issue',
    en: 'The HTTPS security certificate could not be trusted or has expired.',
    hi: 'HTTPS security certificate expire ho gaya hai ya Windows use trust nahi kar raha.',
    fix: 'Check your PC date/time, update Node/certs, or inspect VPN/proxy settings.',
  },
  {
    id: 'typeerror-undefined',
    pattern: /TypeError:\s*Cannot read propert(y|ies) of (undefined|null)/i,
    title: 'Null / Undefined Property Access',
    en: 'Code tried to read a field from an object that does not exist yet.',
    hi: 'Code ek khaali (null/undefined) variable ke andar value dhoondh raha hai.',
    fix: 'Use optional chaining (`obj?.prop`) or check if data finished loading first.',
  },
  {
    id: 'python-syntax',
    pattern: /SyntaxError:\s*invalid syntax|IndentationError/i,
    title: 'Python Syntax / Indentation Error',
    en: 'A typo, missing colon, or misaligned spaces broke Python parsing.',
    hi: 'Code me colon/bracket miss hai ya spaces/indentation galat hai.',
    fix: 'Check the line number shown and ensure consistent 4-space indentation.',
  },
  {
    id: 'cmd-not-found',
    pattern: /is not recognized as an internal or external command|command not found/i,
    title: 'Command Not In PATH',
    en: 'The tool is either not installed or its folder is not in Windows PATH.',
    hi: 'Ye command/tool install nahi hai ya system PATH me add nahi hua.',
    fix: 'Install the tool, add its bin folder to PATH, and restart your terminal.',
  },
  {
    id: 'econnrefused',
    pattern: /ECONNREFUSED|Connection refused/i,
    title: 'Connection Refused',
    en: 'No server responded at that IP and port.',
    hi: 'Us address/port pe koi server chalu nahi hai.',
    fix: 'Start the target service/database first and double-check the port.',
  },
  {
    id: 'etimedout',
    pattern: /ETIMEDOUT|timed out|ERR_NETWORK/i,
    title: 'Network Timeout',
    en: 'The server took too long to answer — internet or firewall may be blocking it.',
    hi: 'Server se jawab aane me bahut der ho gayi — net ya firewall check karo.',
    fix: 'Check Wi-Fi/VPN connection and try again.',
  },
  {
    id: 'docker-daemon',
    pattern: /Cannot connect to the Docker daemon|dockerDesktopLinuxEngine/i,
    title: 'Docker Engine Not Running',
    en: 'Docker Desktop or its background daemon is stopped.',
    hi: 'Docker Desktop abhi chalu nahi hai.',
    fix: 'Open Docker Desktop and wait until the engine shows Running.',
  },
  {
    id: 'ts-assignable',
    pattern: /TS\d{4}:|Type '.*' is not assignable to type/i,
    title: 'TypeScript Type Mismatch',
    en: 'A value does not match the strict TypeScript type expected there.',
    hi: 'Jo data pass kar rahe ho, uska type expected TypeScript type se match nahi kar raha.',
    fix: 'Inspect the mismatched property types or narrow the value with a type guard.',
  },
  {
    id: 'ps-exec-policy',
    pattern: /running scripts is disabled on this system|PSSecurityException/i,
    title: 'PowerShell Execution Blocked',
    en: 'Windows blocked an unsigned PowerShell script by policy.',
    hi: 'Windows security policy ne PowerShell script run hone se rok di.',
    fix: 'Run with `-ExecutionPolicy Bypass` or set `CurrentUser` to `RemoteSigned`.',
  },
  {
    id: 'winget-hash',
    pattern: /Installer hash does not match|0x8007|Windows Update/i,
    title: 'Windows Installer Error',
    en: 'A downloaded installer failed verification or conflicted with system state.',
    hi: 'Windows installer verify nahi ho paya ya koi system update pending hai.',
    fix: 'Clear temp cache, retry the download, or check Windows Update status.',
  },
];

export function explainError(input: string): {
  title: string;
  en: string;
  hi: string;
  fix: string;
} | null {
  const trimmed = input.trim();
  if (trimmed.length < 4) return null;

  for (const item of ERROR_DICTIONARY) {
    if (item.pattern.test(trimmed)) {
      return {
        title: item.title,
        en: item.en,
        hi: item.hi,
        fix: item.fix,
      };
    }
  }
  return null;
}
