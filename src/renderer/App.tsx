import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { EXPANDED_WIDTH, IDLE_HEIGHT, IDLE_WIDTH } from '@shared/constants';
import type { CapsuleTab } from '@shared/types';
import { CapturePanel } from './components/CapturePanel';
import { ClipboardPanel } from './components/ClipboardPanel';
import { ExpandedHeader } from './components/ExpandedHeader';
import { HomePanel } from './components/HomePanel';
import { IdlePill } from './components/IdlePill';
import { MagicDropPanel } from './components/MagicDropPanel';
import { RescuePanel } from './components/RescuePanel';
import { SettingsPopover } from './components/SettingsPopover';
import { WifiDropPanel } from './components/WifiDropPanel';
import { useTimer } from './hooks/useTimer';
import { useVantaState } from './hooks/useVantaState';

type NotchPhase = 'idle' | 'widening' | 'expanded' | 'collapsing-h';

export function App() {
  const [phase, setPhase] = useState<NotchPhase>('idle');
  const [expandedHeight, setExpandedHeight] = useState(260);
  const [activeTab, setActiveTab] = useState<CapsuleTab>('home');
  const [showSettings, setShowSettings] = useState(false);
  const [stagedPaths, setStagedPaths] = useState<string[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const collapseTimerRef = useRef<number | null>(null);
  const phaseTimerRef = useRef<number | null>(null);
  const phaseRef = useRef<NotchPhase>(phase);
  phaseRef.current = phase;
  const expandedContentRef = useRef<HTMLDivElement | null>(null);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const wifiActiveRef = useRef(false);

  const clearPhaseTimer = useCallback(() => {
    if (phaseTimerRef.current !== null) {
      window.clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }
  }, []);

  const openNotch = useCallback(() => {
    clearPhaseTimer();
    window.vanta.setMouseIgnore(false);
    const current = phaseRef.current;
    if (current === 'expanded' || current === 'widening') return;
    if (current === 'collapsing-h') {
      setPhase('expanded');
      return;
    }
    setPhase('widening');
    phaseTimerRef.current = window.setTimeout(() => {
      phaseTimerRef.current = null;
      setPhase('expanded');
    }, 135);
  }, [clearPhaseTimer]);

  const closeNotch = useCallback(() => {
    clearPhaseTimer();
    window.vanta.setMouseIgnore(true);
    const current = phaseRef.current;
    if (current === 'idle' || current === 'collapsing-h') return;
    if (current === 'widening') {
      setShowSettings(false);
      setPhase('idle');
      return;
    }
    setPhase('collapsing-h');
    phaseTimerRef.current = window.setTimeout(() => {
      phaseTimerRef.current = null;
      setShowSettings(false);
      setPhase('idle');
    }, 155);
  }, [clearPhaseTimer]);

  const handleNavigate = useCallback(
    (tab: CapsuleTab) => {
      setActiveTab(tab);
      setShowSettings(false);
      openNotch();
    },
    [openNotch],
  );

  const handleToggleExpand = useCallback(() => {
    const current = phaseRef.current;
    if (current === 'idle' || current === 'collapsing-h') {
      openNotch();
    } else {
      closeNotch();
    }
  }, [openNotch, closeNotch]);

  const state = useVantaState(handleNavigate, handleToggleExpand);
  const timer = useTimer();
  const setWifiDrop = state.setWifiDrop;
  wifiActiveRef.current = state.wifiDrop.active;

  const cancelCollapse = useCallback(() => {
    if (collapseTimerRef.current !== null) {
      window.clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
  }, []);

  const handleMouseEnter = () => {
    cancelCollapse();
    openNotch();
  };

  const handleMouseLeave = () => {
    if (state.settings.pinnedExpanded || isDragOver) return;
    cancelCollapse();
    collapseTimerRef.current = window.setTimeout(() => {
      closeNotch();
    }, 260);
  };

  useEffect(() => {
    return () => {
      cancelCollapse();
      clearPhaseTimer();
    };
  }, [cancelCollapse, clearPhaseTimer]);

  useEffect(() => {
    const el = expandedContentRef.current;
    if (!el || phase === 'idle') return;
    const measure = () => {
      const h = Math.ceil(Math.max(el.scrollHeight, el.getBoundingClientRect().height));
      if (h > IDLE_HEIGHT) {
        setExpandedHeight(h);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [phase, activeTab, showSettings]);

  // Drag-and-drop file capture on window
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      cancelCollapse();
      setIsDragOver(true);
      if (activeTabRef.current !== 'wifi') {
        setActiveTab('drop');
      }
      setShowSettings(false);
      openNotch();
    };

    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
    };

    const onDragLeave = (e: DragEvent) => {
      if (e.relatedTarget === null) {
        setIsDragOver(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      const paths = files.map((f) => window.vanta.getPathForFile(f)).filter((p) => p.length > 0);
      if (paths.length > 0) {
        if (activeTabRef.current === 'wifi' || wifiActiveRef.current) {
          setActiveTab('wifi');
          void window.vanta.wifiSendFiles(paths).then((next) => {
            setWifiDrop(next);
            if (next.active) void window.vanta.openDropWindow();
          });
        } else {
          setStagedPaths(paths);
          setActiveTab('drop');
        }
        openNotch();
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [cancelCollapse, openNotch, setWifiDrop]);

  const handleTogglePin = async () => {
    const next = await window.vanta.updateSettings({
      pinnedExpanded: !state.settings.pinnedExpanded,
    });
    state.setSettings(next);
  };

  const hasRescueAlert = state.rescue.alertLevel !== 'ok';
  const opacityRatio = Math.max(0.3, Math.min(1, (state.settings.islandOpacity ?? 100) / 100));
  const notchColor = isDragOver
    ? `rgba(6, 19, 12, ${opacityRatio})`
    : `rgba(5, 5, 5, ${opacityRatio})`;
  const isWide = phase !== 'idle';
  const isTall = phase === 'expanded';

  return (
    <div className="flex h-full w-full items-start justify-center bg-transparent pt-0">
      <div
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="flex items-start justify-center"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          aria-hidden="true"
          className="pointer-events-none -mr-[0.5px] shrink-0 transition-colors duration-150"
          style={{ color: notchColor }}
        >
          <path d="M 0 0 L 14 0 L 14 14 C 14 6.268 7.732 0 0 0 Z" fill="currentColor" />
        </svg>

        <motion.div
          initial={false}
          animate={{
            width: isWide ? EXPANDED_WIDTH : IDLE_WIDTH,
            height: isTall ? expandedHeight : IDLE_HEIGHT,
            borderTopLeftRadius: 0,
            borderTopRightRadius: 0,
            borderBottomLeftRadius: isTall ? 24 : 16,
            borderBottomRightRadius: isTall ? 24 : 16,
            backgroundColor: notchColor,
          }}
          transition={{
            width: { type: 'spring', stiffness: 500, damping: 36, mass: 0.7 },
            height: { type: 'spring', stiffness: 420, damping: 34, mass: 0.76 },
            borderBottomLeftRadius: { duration: 0.18 },
            borderBottomRightRadius: { duration: 0.18 },
            backgroundColor: { duration: 0.15 },
          }}
          className="relative flex items-start justify-center overflow-hidden"
        >
          {phase === 'idle' ? (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.12 }}
              className="w-full"
            >
              <IdlePill
                media={state.media}
                privacy={state.privacy}
                rescue={state.rescue}
                recorder={state.recorder}
                battery={state.battery}
                timerRunning={timer.running}
                timerRemaining={timer.remaining}
                notifications={state.settings.islandAlerts}
              />
            </motion.div>
          ) : (
            <motion.div
              key="expanded"
              ref={expandedContentRef}
              initial={{ opacity: 0, y: -6 }}
              animate={{
                opacity: isTall ? 1 : 0,
                y: isTall ? 0 : -6,
              }}
              transition={{
                duration: isTall ? 0.16 : 0.1,
                ease: 'easeOut',
              }}
              style={{ width: EXPANDED_WIDTH }}
              className={isTall ? 'self-start shrink-0' : 'pointer-events-none self-start shrink-0'}
            >
              <ExpandedHeader
                activeTab={activeTab}
                onSelectTab={(tab) => {
                  setActiveTab(tab);
                  setShowSettings(false);
                }}
                pinned={state.settings.pinnedExpanded}
                onTogglePin={() => void handleTogglePin()}
                showSettings={showSettings}
                onToggleSettings={() => setShowSettings((s) => !s)}
                hasRescueAlert={hasRescueAlert}
                wifiActive={state.wifiDrop.active}
                recording={state.recorder.recording}
              />

              <AnimatePresence mode="wait" initial={false}>
                {showSettings ? (
                  <motion.div
                    key="settings"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14 }}
                  >
                    <SettingsPopover
                      settings={state.settings}
                      onUpdateSettings={(partial) => {
                        void window.vanta.updateSettings(partial).then(state.setSettings);
                      }}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14 }}
                  >
                    {activeTab === 'home' && (
                      <HomePanel
                        media={state.media}
                        audio={state.audio}
                        battery={state.battery}
                        recorder={state.recorder}
                        timer={timer}
                        onNavigate={setActiveTab}
                        onMediaControl={(act) => {
                          void window.vanta.mediaControl(act).then(state.setMedia);
                        }}
                        onToggleMicMute={() => {
                          void window.vanta.toggleMicMute().then(state.setAudio);
                        }}
                        onLaunchOcr={() => {
                          void window.vanta.launchCapture('ocr');
                        }}
                        onToggleRecord={() => {
                          if (state.recorder.recording) {
                            void window.vanta.stopRecord().then(state.setRecorder);
                          } else {
                            void window.vanta.launchCapture(
                              state.settings.recordFormat === 'mp4' ? 'record-mp4' : 'record-gif',
                            );
                          }
                        }}
                      />
                    )}

                    {activeTab === 'drop' && (
                      <MagicDropPanel
                        stagedPaths={stagedPaths}
                        onSetPaths={setStagedPaths}
                        isDragOver={isDragOver}
                      />
                    )}

                    {activeTab === 'wifi' && (
                      <WifiDropPanel
                        wifiDrop={state.wifiDrop}
                        onUpdate={state.setWifiDrop}
                        onRequestCollapse={() => {
                          if (!state.settings.pinnedExpanded) closeNotch();
                        }}
                      />
                    )}

                    {activeTab === 'clip' && (
                      <ClipboardPanel entries={state.clipboard} onUpdate={state.setClipboard} />
                    )}

                    {activeTab === 'rescue' && (
                      <RescuePanel
                        rescue={state.rescue}
                        cpuHistory={state.cpuHistory}
                        ramHistory={state.ramHistory}
                        gpuHistory={state.gpuHistory}
                        onUpdate={state.setRescue}
                      />
                    )}

                    {activeTab === 'capture' && (
                      <CapturePanel
                        ocrResult={state.ocrResult}
                        ocrBusy={state.ocrBusy}
                        recorder={state.recorder}
                        tools={state.tools}
                      />
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </motion.div>

        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          aria-hidden="true"
          className="pointer-events-none -ml-[0.5px] shrink-0 transition-colors duration-150"
          style={{ color: notchColor }}
        >
          <path d="M 0 14 L 0 0 L 14 0 C 6.268 0 0 6.268 0 14 Z" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}
