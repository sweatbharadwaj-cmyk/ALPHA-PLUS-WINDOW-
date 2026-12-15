import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  Home,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { HubAppItem } from '../data/stvCatalog';
import type { CrystalTheme500 } from '../utils/themeCatalog';
import { PlatformBrandMedallion } from './PlatformWheel3D';
import { CrystalOrbButton } from './CrystalOrbButton';

export interface InAppNativeBrowserStageProps {
  app: HubAppItem;
  variant: 'ott' | 'music' | 'message';
  partitionPrefix: string;
  backLabel?: string;
  activeTheme?: CrystalTheme500;
  onBack: () => void;
  onBackHome: () => void;
  onToast?: (msg: string) => void;
  testId?: string;
}

export const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export function isElectronDesktopEnv(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    navigator.userAgent.toLowerCase().includes('electron') ||
    typeof (window as unknown as { shwettElectron?: unknown }).shwettElectron !== 'undefined'
  );
}

/**
 * Unified Full-Bleed 100% In-App Native Browser Stage for S.OTT, S.MUSIC, Message+, & YouTube.
 * - ZERO external browser escapes: Netflix, Amazon Prime, JioHotstar, Spotify, WhatsApp, Telegram, etc.
 *   always run strictly INSIDE the application window via isolated <webview partition="persist:...">
 *   in the native Windows Desktop app (.exe) with persistent cookies & Widevine DRM playback.
 * - In web preview (http/https), probes /api/embed-check and renders in-app <iframe> when permitted.
 */
export const InAppNativeBrowserStage: React.FC<InAppNativeBrowserStageProps> = ({
  app,
  variant,
  partitionPrefix,
  backLabel = 'Back',
  activeTheme,
  onBack,
  onBackHome,
  testId = 'in-app-native-stage',
}) => {
  const [embedState, setEmbedState] = useState<'checking' | 'embeddable' | 'restricted'>('checking');
  const [reloadNonce, setReloadNonce] = useState(0);
  const inElectron = useMemo(() => isElectronDesktopEnv(), []);

  useEffect(() => {
    if (inElectron) {
      setEmbedState('embeddable');
      return;
    }
    if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
      setEmbedState('restricted');
      return;
    }

    let cancelled = false;
    setEmbedState('checking');
    fetch(`/api/embed-check?url=${encodeURIComponent(app.url)}`)
      .then((r) => r.json())
      .then((data: { embeddable?: boolean }) => {
        if (cancelled) return;
        setEmbedState(data.embeddable ? 'embeddable' : 'restricted');
      })
      .catch(() => {
        if (!cancelled) setEmbedState('restricted');
      });

    return () => {
      cancelled = true;
    };
  }, [app.url, inElectron]);

  const wash = activeTheme?.homeWash || ['#5e1a42', '#481232', '#2f0921'];
  const webviewPartition =
    partitionPrefix === 'yt' ? 'persist:yt' : `persist:${partitionPrefix}_${app.id}`;

  return (
    <div
      data-testid={testId}
      data-app-id={app.id}
      className="relative isolate z-0 w-full h-full flex flex-col overflow-hidden text-white select-none"
      style={{
        background: `linear-gradient(155deg, ${wash[0]} 0%, ${wash[1]} 52%, ${wash[2]} 100%)`,
      }}
    >
      {/* Full-Bleed 100% In-App Viewport */}
      <div className="flex-1 min-h-0 relative flex flex-col">
        {inElectron ? (
          React.createElement('webview', {
            key: `${app.id}_${reloadNonce}`,
            src: app.url,
            partition: webviewPartition,
            useragent: DESKTOP_CHROME_UA,
            allowpopups: 'true',
            style: { width: '100%', height: '100%', border: 'none', background: '#481232' },
          })
        ) : embedState === 'checking' ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-white">
            <div className="w-20 h-20 rounded-full crystal-orb flex items-center justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-white" />
            </div>
            <div className="text-base font-black tracking-tight">Opening {app.name} inside Alpha +…</div>
          </div>
        ) : embedState === 'embeddable' ? (
          <iframe
            key={`${app.id}_${reloadNonce}`}
            src={app.url}
            title={app.name}
            className="w-full h-full border-0 bg-[#481232]"
            allow="autoplay; encrypted-media; picture-in-picture; camera; microphone; clipboard-read; clipboard-write; fullscreen"
            allowFullScreen
          />
        ) : (
          /* Pure Transparent Crystal In-App Stage (Zero external browser escape!) */
          <div className="flex-1 flex items-center justify-center p-5 sm:p-8">
            <div className="menu-glass-shell max-w-lg w-full rounded-[34px] p-7 sm:p-9 flex flex-col items-center text-center gap-5">
              <PlatformBrandMedallion item={app} size={96} variant={variant} />

              <div className="space-y-2">
                <h2 className="text-2xl font-black tracking-tight text-white drop-shadow">
                  {app.name}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-white/90 leading-relaxed max-w-md">
                  In the <strong>Alpha + Windows Desktop App (.exe)</strong>, <strong>{app.name}</strong> runs directly inside this window with saved login &amp; Widevine HD playback — no external browser needed.
                </p>
                <p className="text-[11px] font-medium text-white/75 leading-relaxed max-w-md">
                  Web preview enforces {app.domain}&apos;s iframe header. Launch the native Windows desktop build to stream {app.name} right here inside the app.
                </p>
              </div>

              <div className="flex items-center justify-center gap-7 pt-2">
                <CrystalOrbButton
                  label={backLabel}
                  icon={<ChevronLeft className="w-6 h-6" />}
                  size="lg"
                  theme={activeTheme}
                  onClick={onBack}
                  ariaLabel={`Back to ${backLabel}`}
                  testId="inapp-stage-center-back"
                />

                <CrystalOrbButton
                  label="Retry"
                  icon={<RefreshCw className="w-5 h-5" />}
                  size="lg"
                  active
                  theme={activeTheme}
                  onClick={() => setReloadNonce((n) => n + 1)}
                  ariaLabel={`Retry ${app.name}`}
                />

                <CrystalOrbButton
                  label="Home"
                  icon={<Home className="w-5 h-5" />}
                  size="lg"
                  theme={activeTheme}
                  onClick={onBackHome}
                  ariaLabel="Back to Alpha + Home"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Floating Bottom-Left Pure Transparent Crystal Orb Dock */}
      <div
        data-testid="inapp-floating-orb-dock"
        className="pointer-events-none fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-50 flex items-center gap-2.5"
      >
        <div className="pointer-events-auto flex items-center gap-2.5 px-2.5 py-2 rounded-[26px] border border-white/35 bg-white/[0.06] backdrop-blur-2xl shadow-[0_14px_34px_rgba(0,0,0,0.38)]">
          <CrystalOrbButton
            icon={<ChevronLeft className="w-4 h-4" />}
            label={backLabel}
            size="sm"
            active
            theme={activeTheme}
            onClick={onBack}
            ariaLabel={`Back from ${app.name}`}
            testId="inapp-back-orb"
          />
          <CrystalOrbButton
            icon={<RefreshCw className="w-4 h-4" />}
            label="Reload"
            size="sm"
            theme={activeTheme}
            onClick={() => setReloadNonce((n) => n + 1)}
            ariaLabel={`Reload ${app.name}`}
            testId="inapp-reload-orb"
          />
          <CrystalOrbButton
            icon={<Home className="w-4 h-4" />}
            label="Home"
            size="sm"
            theme={activeTheme}
            onClick={onBackHome}
            ariaLabel="Back to Alpha + Home"
            testId="inapp-home-orb"
          />
        </div>
      </div>
    </div>
  );
};
