import { useEffect, useState } from 'react';
import type {
  AppSettings,
  AudioState,
  CapsuleTab,
  ClipboardEntry,
  MediaInfo,
  OcrResult,
  PrivacyStatus,
  RecorderState,
  RescueSnapshot,
  ToolAvailability,
  WifiDropState,
} from '@shared/types';

export interface BatteryInfo {
  supported: boolean;
  level: number;
  charging: boolean;
}

const DEFAULT_MEDIA: MediaInfo = {
  available: false,
  title: '',
  artist: '',
  status: 'unknown',
  thumbnailDataUrl: null,
  appId: '',
};

const DEFAULT_PRIVACY: PrivacyStatus = {
  micActive: false,
  camActive: false,
  micApps: [],
  camApps: [],
};

const DEFAULT_AUDIO: AudioState = {
  masterVolume: 75,
  masterMuted: false,
  micMuted: false,
  sessions: [],
  available: false,
};

const DEFAULT_RESCUE: RescueSnapshot = {
  cpuPercent: 0,
  gpuPercent: 0,
  ramUsedGB: 0,
  ramTotalGB: 0,
  ramPercent: 0,
  topProcesses: [],
  hungProcesses: [],
  alertLevel: 'ok',
  headline: 'PC smooth chal raha hai',
  subline: 'Scanning system health...',
  timestamp: Date.now(),
};

const DEFAULT_WIFI: WifiDropState = {
  active: false,
  connected: false,
  mode: 'duplex',
  url: null,
  qrDataUrl: null,
  expiresAt: null,
  files: [],
  lanIp: null,
  port: null,
};

const DEFAULT_RECORDER: RecorderState = {
  recording: false,
  format: 'gif',
  startedAt: null,
  outputPath: null,
  lastMessage: null,
};

const DEFAULT_SETTINGS: AppSettings = {
  autoStart: false,
  pinnedExpanded: false,
  translateEnabled: true,
  recordFormat: 'gif',
  islandOpacity: 100,
  islandAlerts: {
    media: true,
    privacy: true,
    alerts: true,
    battery: true,
    timer: true,
    recorder: true,
  },
};

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (event: string, listener: () => void) => void;
  removeEventListener: (event: string, listener: () => void) => void;
}

export function useVantaState(onNavigate?: (tab: CapsuleTab) => void, onToggleExpand?: () => void) {
  const [media, setMedia] = useState<MediaInfo>(DEFAULT_MEDIA);
  const [privacy, setPrivacy] = useState<PrivacyStatus>(DEFAULT_PRIVACY);
  const [audio, setAudio] = useState<AudioState>(DEFAULT_AUDIO);
  const [rescue, setRescue] = useState<RescueSnapshot>(DEFAULT_RESCUE);
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [ramHistory, setRamHistory] = useState<number[]>([]);
  const [gpuHistory, setGpuHistory] = useState<number[]>([]);
  const [clipboard, setClipboard] = useState<ClipboardEntry[]>([]);
  const [wifiDrop, setWifiDrop] = useState<WifiDropState>(DEFAULT_WIFI);
  const [recorder, setRecorder] = useState<RecorderState>(DEFAULT_RECORDER);
  const [tools, setTools] = useState<ToolAvailability>({ ffmpeg: null, ytDlp: null });
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [battery, setBattery] = useState<BatteryInfo>({
    supported: false,
    level: 100,
    charging: false,
  });

  useEffect(() => {
    let active = true;
    void window.vanta.getSnapshot().then((snap) => {
      if (!active) return;
      setMedia(snap.media);
      setPrivacy(snap.privacy);
      setAudio(snap.audio);
      setRescue(snap.rescue);
      setCpuHistory((prev) => [...prev.slice(-23), snap.rescue.cpuPercent]);
      setRamHistory((prev) => [...prev.slice(-23), snap.rescue.ramPercent]);
      setGpuHistory((prev) => [...prev.slice(-23), snap.rescue.gpuPercent ?? 0]);
      setClipboard(snap.clipboard);
      setWifiDrop(snap.wifiDrop);
      setRecorder(snap.recorder);
      setTools(snap.tools);
      setSettings(snap.settings);
    });

    const offs = [
      window.vanta.onMediaUpdate(setMedia),
      window.vanta.onPrivacyUpdate(setPrivacy),
      window.vanta.onAudioUpdate(setAudio),
      window.vanta.onRescueUpdate((snap) => {
        setRescue(snap);
        setCpuHistory((prev) => [...prev.slice(-23), snap.cpuPercent]);
        setRamHistory((prev) => [...prev.slice(-23), snap.ramPercent]);
        setGpuHistory((prev) => [...prev.slice(-23), snap.gpuPercent ?? 0]);
      }),
      window.vanta.onClipboardUpdate(setClipboard),
      window.vanta.onWifiUpdate(setWifiDrop),
      window.vanta.onRecorderUpdate(setRecorder),
      window.vanta.onOcrResult(setOcrResult),
      window.vanta.onOcrProcessing(setOcrBusy),
      window.vanta.onSettingsUpdate(setSettings),
      window.vanta.onToggleExpand(() => onToggleExpand?.()),
      window.vanta.onNavigate((tab) => onNavigate?.(tab)),
    ];

    return () => {
      active = false;
      offs.forEach((off) => off());
    };
  }, [onNavigate, onToggleExpand]);

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
    if (!nav.getBattery) return;
    let batt: BatteryManagerLike | null = null;
    const sync = () => {
      if (!batt) return;
      setBattery({
        supported: true,
        level: Math.round(batt.level * 100),
        charging: batt.charging,
      });
    };
    void nav.getBattery().then((b) => {
      batt = b;
      sync();
      b.addEventListener('levelchange', sync);
      b.addEventListener('chargingchange', sync);
    });
    return () => {
      if (batt) {
        batt.removeEventListener('levelchange', sync);
        batt.removeEventListener('chargingchange', sync);
      }
    };
  }, []);

  return {
    media,
    setMedia,
    privacy,
    audio,
    setAudio,
    rescue,
    setRescue,
    cpuHistory,
    ramHistory,
    gpuHistory,
    clipboard,
    setClipboard,
    wifiDrop,
    setWifiDrop,
    recorder,
    setRecorder,
    tools,
    setTools,
    settings,
    setSettings,
    ocrResult,
    setOcrResult,
    ocrBusy,
    battery,
  };
}
