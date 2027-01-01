export const WINDOW_WIDTH = 640;
export const WINDOW_HEIGHT = 480;
export const WINDOW_TOP_MARGIN = 0;

export const IDLE_WIDTH = 216;
export const IDLE_HEIGHT = 34;
export const EXPANDED_WIDTH = 560;

// iPhone 18 mockup frame: 313 x 610 (+6px left/right hardware buttons)
export const DROP_PHONE_WIDTH = 319;
export const DROP_PHONE_HEIGHT = 610;
export const DROP_BUBBLE_SIZE = 72;

export const CLIPBOARD_MAX_ITEMS = 20;
export const CLIPBOARD_POLL_MS = 900;
export const MEDIA_POLL_MS = 2200;
export const PRIVACY_POLL_MS = 1800;
export const RESCUE_POLL_MS = 4500;
export const AUDIO_POLL_MS = 3500;

export const RAM_WARN_PERCENT = 80;
export const RAM_CRITICAL_PERCENT = 90;
export const CPU_WARN_PERCENT = 85;
export const CPU_CRITICAL_PERCENT = 95;

export const WIFI_DROP_DEFAULT_TTL_MINUTES = 10;

/**
 * Windows core system processes that must never be terminated from PC Rescue.
 */
export const PROTECTED_PROCESSES = new Set([
  'system',
  'idle',
  'registry',
  'smss',
  'csrss',
  'wininit',
  'winlogon',
  'services',
  'lsass',
  'svchost',
  'dwm',
  'fontdrvhost',
  'explorer',
  'sihost',
  'taskhostw',
  'ctfmon',
  'conhost',
  'audiodg',
  'spoolsv',
  'securityhealthservice',
  'msmpeng',
  'memory compression',
  'wudfhost',
  'dashost',
  'runtimebroker',
  'vanta',
  'doda-vanta',
  'electron',
]);

export const TRACKING_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'gclsrc',
  'dclid',
  'msclkid',
  'yclid',
  'igshid',
  'mc_cid',
  'mc_eid',
  'ref_src',
  'ref_url',
  'si',
  'feature',
  '_hsenc',
  '_hsmi',
  'mkt_tok',
]);
