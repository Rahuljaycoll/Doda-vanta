param(
    [ValidateSet("status", "setMasterVolume", "toggleMasterMute", "toggleMicMute", "setAppVolume", "setAppMute")]
    [string]$Action = "status",
    [int]$Volume = 50,
    [int]$TargetPid = 0,
    [bool]$Muted = $false
)

$ErrorActionPreference = "SilentlyContinue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$code = @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;

namespace VantaAudio {
    public enum EDataFlow { eRender = 0, eCapture = 1, eAll = 2 }
    public enum ERole { eConsole = 0, eMultimedia = 1, eCommunications = 2 }

    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    internal class MMDeviceEnumerator {}

    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDeviceEnumerator {
        int NotImpl1();
        [PreserveSig] int GetDefaultAudioEndpoint(EDataFlow dataFlow, ERole role, out IMMDevice ppDevice);
    }

    [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDevice {
        [PreserveSig] int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
    }

    [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioEndpointVolume {
        int RegisterControlChangeNotify(IntPtr pNotify);
        int UnregisterControlChangeNotify(IntPtr pNotify);
        int GetChannelCount(out int pnChannelCount);
        int SetMasterVolumeLevel(float fLevelDB, Guid pguidEventContext);
        int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext);
        int GetMasterVolumeLevel(out float pfLevelDB);
        int GetMasterVolumeLevelScalar(out float pfLevel);
        int SetChannelVolumeLevel(uint nChannel, float fLevelDB, Guid pguidEventContext);
        int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, Guid pguidEventContext);
        int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
        int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
        int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid pguidEventContext);
        int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
    }

    [Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioSessionManager2 {
        int NotImpl1();
        int NotImpl2();
        [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator SessionEnum);
    }

    [Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioSessionEnumerator {
        [PreserveSig] int GetCount(out int SessionCount);
        [PreserveSig] int GetSession(int SessionCount, out IAudioSessionControl Session);
    }

    [Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioSessionControl {
        int GetState(out int pRetVal);
        int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string Value, Guid EventContext);
        int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string Value, Guid EventContext);
        int GetGroupingParam(out Guid pRetVal);
        int SetGroupingParam(Guid Override, Guid EventContext);
        int RegisterAudioSessionNotification(IntPtr NewNotifications);
        int UnregisterAudioSessionNotification(IntPtr NewNotifications);
    }

    [Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioSessionControl2 {
        int GetState(out int pRetVal);
        int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string Value, Guid EventContext);
        int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string Value, Guid EventContext);
        int GetGroupingParam(out Guid pRetVal);
        int SetGroupingParam(Guid Override, Guid EventContext);
        int RegisterAudioSessionNotification(IntPtr NewNotifications);
        int UnregisterAudioSessionNotification(IntPtr NewNotifications);
        int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
        int GetProcessId(out uint pRetVal);
        int IsSystemSoundsSession();
        int SetDuckingPreference(bool optOut);
    }

    [Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface ISimpleAudioVolume {
        int SetMasterVolume(float fLevel, Guid EventContext);
        int GetMasterVolume(out float pfLevel);
        int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid EventContext);
        int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
    }

    public class AppSessionDto {
        public string id { get; set; }
        public string name { get; set; }
        public int pid { get; set; }
        public int volume { get; set; }
        public bool muted { get; set; }
    }

    public class AudioSnapshotDto {
        public int masterVolume { get; set; }
        public bool masterMuted { get; set; }
        public bool micMuted { get; set; }
        public List<AppSessionDto> sessions { get; set; }
        public bool available { get; set; }
        public string error { get; set; }
    }

    public static class Controller {
        private static IAudioEndpointVolume GetEndpointVolume(EDataFlow flow) {
            IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
            IMMDevice device;
            int hr = enumerator.GetDefaultAudioEndpoint(flow, ERole.eMultimedia, out device);
            if (hr != 0 || device == null) return null;
            Guid iid = typeof(IAudioEndpointVolume).GUID;
            object obj;
            device.Activate(ref iid, 23, IntPtr.Zero, out obj);
            return obj as IAudioEndpointVolume;
        }

        private static IAudioSessionEnumerator GetSessionEnum() {
            IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
            IMMDevice device;
            int hr = enumerator.GetDefaultAudioEndpoint(EDataFlow.eRender, ERole.eMultimedia, out device);
            if (hr != 0 || device == null) return null;
            Guid iid = typeof(IAudioSessionManager2).GUID;
            object obj;
            device.Activate(ref iid, 23, IntPtr.Zero, out obj);
            var mgr = obj as IAudioSessionManager2;
            if (mgr == null) return null;
            IAudioSessionEnumerator sessionEnum;
            mgr.GetSessionEnumerator(out sessionEnum);
            return sessionEnum;
        }

        public static AudioSnapshotDto GetStatus() {
            var dto = new AudioSnapshotDto { sessions = new List<AppSessionDto>(), available = false };
            try {
                var spk = GetEndpointVolume(EDataFlow.eRender);
                if (spk != null) {
                    float vol = 0; bool mute = false;
                    spk.GetMasterVolumeLevelScalar(out vol);
                    spk.GetMute(out mute);
                    dto.masterVolume = (int)Math.Round(vol * 100f);
                    dto.masterMuted = mute;
                    dto.available = true;
                }
                var mic = GetEndpointVolume(EDataFlow.eCapture);
                if (mic != null) {
                    bool micMute = false;
                    mic.GetMute(out micMute);
                    dto.micMuted = micMute;
                }

                var se = GetSessionEnum();
                if (se != null) {
                    int count = 0;
                    se.GetCount(out count);
                    var seen = new HashSet<int>();
                    for (int i = 0; i < count; i++) {
                        IAudioSessionControl ctrl;
                        se.GetSession(i, out ctrl);
                        var ctrl2 = ctrl as IAudioSessionControl2;
                        var volObj = ctrl as ISimpleAudioVolume;
                        if (ctrl2 == null || volObj == null) continue;
                        uint pidU = 0;
                        ctrl2.GetProcessId(out pidU);
                        int pid = (int)pidU;
                        if (pid <= 0 || seen.Contains(pid)) continue;
                        if (ctrl2.IsSystemSoundsSession() == 0) continue;

                        string name = "";
                        try {
                            var proc = Process.GetProcessById(pid);
                            name = proc.ProcessName;
                        } catch { continue; }
                        if (string.IsNullOrWhiteSpace(name)) continue;

                        float v = 1f; bool m = false;
                        volObj.GetMasterVolume(out v);
                        volObj.GetMute(out m);
                        seen.Add(pid);
                        dto.sessions.Add(new AppSessionDto {
                            id = pid + "-" + name,
                            name = name,
                            pid = pid,
                            volume = (int)Math.Round(v * 100f),
                            muted = m
                        });
                    }
                }
            } catch (Exception ex) {
                dto.error = ex.Message;
            }
            return dto;
        }

        public static void SetMasterVolume(int percent) {
            var spk = GetEndpointVolume(EDataFlow.eRender);
            if (spk == null) return;
            float val = Math.Max(0f, Math.Min(1f, percent / 100f));
            spk.SetMasterVolumeLevelScalar(val, Guid.Empty);
        }

        public static void ToggleMasterMute() {
            var spk = GetEndpointVolume(EDataFlow.eRender);
            if (spk == null) return;
            bool m = false;
            spk.GetMute(out m);
            spk.SetMute(!m, Guid.Empty);
        }

        public static void ToggleMicMute() {
            var mic = GetEndpointVolume(EDataFlow.eCapture);
            if (mic == null) return;
            bool m = false;
            mic.GetMute(out m);
            mic.SetMute(!m, Guid.Empty);
        }

        public static void SetAppVolume(int targetPid, int percent) {
            var se = GetSessionEnum();
            if (se == null) return;
            int count = 0; se.GetCount(out count);
            float val = Math.Max(0f, Math.Min(1f, percent / 100f));
            for (int i = 0; i < count; i++) {
                IAudioSessionControl ctrl; se.GetSession(i, out ctrl);
                var ctrl2 = ctrl as IAudioSessionControl2;
                var volObj = ctrl as ISimpleAudioVolume;
                if (ctrl2 == null || volObj == null) continue;
                uint pid = 0; ctrl2.GetProcessId(out pid);
                if ((int)pid == targetPid) volObj.SetMasterVolume(val, Guid.Empty);
            }
        }

        public static void SetAppMute(int targetPid, bool muted) {
            var se = GetSessionEnum();
            if (se == null) return;
            int count = 0; se.GetCount(out count);
            for (int i = 0; i < count; i++) {
                IAudioSessionControl ctrl; se.GetSession(i, out ctrl);
                var ctrl2 = ctrl as IAudioSessionControl2;
                var volObj = ctrl as ISimpleAudioVolume;
                if (ctrl2 == null || volObj == null) continue;
                uint pid = 0; ctrl2.GetProcessId(out pid);
                if ((int)pid == targetPid) volObj.SetMute(muted, Guid.Empty);
            }
        }
    }
}
'@

if (-not ("VantaAudio.Controller" -as [type])) {
    Add-Type -TypeDefinition $code -Language CSharp
}

switch ($Action) {
    "setMasterVolume" { [VantaAudio.Controller]::SetMasterVolume($Volume) }
    "toggleMasterMute" { [VantaAudio.Controller]::ToggleMasterMute() }
    "toggleMicMute" { [VantaAudio.Controller]::ToggleMicMute() }
    "setAppVolume" { [VantaAudio.Controller]::SetAppVolume($TargetPid, $Volume) }
    "setAppMute" { [VantaAudio.Controller]::SetAppMute($TargetPid, $Muted) }
}

$snap = [VantaAudio.Controller]::GetStatus()
Write-Output ($snap | ConvertTo-Json -Depth 4 -Compress)
