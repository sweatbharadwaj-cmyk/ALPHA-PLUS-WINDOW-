// AudioFix.exe - repairs "the app has no sound" caused by Windows storing this app's volume-mixer level at 0 %.
//
// Windows keeps a separate volume for every application in the volume mixer. Chromium streams inherit it, so when
// that per-app level is 0 the app is silent in every tab (YouTube, WhatsApp calls, voice messages ...) even though
// the speakers and the tab are fine. This helper raises the level of THIS app's audio sessions back to 100 %, but
// only when it is (almost) zero. It never touches the Mute switch, other programs, or a level the user lowered on
// purpose (anything above 5 % is left alone).
//
// usage: AudioFix.exe <pid>,<pid>,...        prints "fixed:<n> checked:<m>"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int EnumAudioEndpoints(int a, int b, out IntPtr c); int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice dev); }
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager2 { int a(); int b(); int GetSessionEnumerator(out IAudioSessionEnumerator e); }
[Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionEnumerator { int GetCount(out int n); int GetSession(int i, out IAudioSessionControl2 s); }
[Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl2 {
  int GetState(out int s); int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string n); int SetDisplayName(string n, ref Guid g);
  int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string p); int SetIconPath(string p, ref Guid g); int GetGroupingParam(out Guid g);
  int SetGroupingParam(ref Guid o, ref Guid e); int RegisterAudioSessionNotification(IntPtr n); int UnregisterAudioSessionNotification(IntPtr n);
  int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string i); int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string i);
  int GetProcessId(out int pid); int IsSystemSoundsSession(); int SetDuckingPreference(bool b);
}
[Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ISimpleAudioVolume { int SetMasterVolume(float v, ref Guid g); int GetMasterVolume(out float v); int SetMute(bool m, ref Guid g); int GetMute(out bool m); }

public static class AudioFix {
  public static int Main(string[] args) {
    var pids = new HashSet<int>();
    if (args.Length > 0) foreach (var p in args[0].Split(',')) { int v; if (int.TryParse(p, out v)) pids.Add(v); }
    int fixedCount = 0, checkedCount = 0;
    try {
      var en = (IMMDeviceEnumerator)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")));
      for (int role = 0; role <= 1; role++) {   // console + multimedia endpoint (usually the same device)
        IMMDevice dev; if (en.GetDefaultAudioEndpoint(0, role, out dev) != 0) continue;
        Guid iid = typeof(IAudioSessionManager2).GUID; object o; dev.Activate(ref iid, 23, IntPtr.Zero, out o);
        var mgr = (IAudioSessionManager2)o; IAudioSessionEnumerator se; mgr.GetSessionEnumerator(out se);
        int n; se.GetCount(out n);
        for (int i = 0; i < n; i++) {
          IAudioSessionControl2 c; se.GetSession(i, out c);
          int pid; c.GetProcessId(out pid);
          if (!pids.Contains(pid)) continue;
          checkedCount++;
          var vol = (ISimpleAudioVolume)c; float level; bool muted;
          vol.GetMasterVolume(out level); vol.GetMute(out muted);
          if (level < 0.05f) { Guid g = Guid.Empty; vol.SetMasterVolume(1.0f, ref g); fixedCount++; }
        }
        if (role == 0) { /* same device as role 1 in almost every setup: avoid doing it twice */ break; }
      }
    } catch (Exception) { }
    Console.Out.Write("fixed:" + fixedCount + " checked:" + checkedCount);
    return 0;
  }
}
