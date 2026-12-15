import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ExternalLink,
  Home,
  Loader2,
  Monitor,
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
 * Unified Full-Bleed In-App Native Browser Stage for S.OTT, S.MUSIC, Message+, & YouTube.
 * - On Windows Desktop (Electron): renders full-bleed <webview partition="persist:..."> INSIDE the app window!
 * - In Web Preview: probes /api/embed-check and embeds live <iframe> when allowed, or displays
 *   a luminous translucent 3D Crystal Native Stage (NEVER black, NEVER jumps out to an external tab on click!).
 * - Always provides bottom-left 360° Crystal Round Orbs (Back, Reload, Home) so navigation is effortless.
 */
export const InAppNativeBrowserStage: React.FC<InAppNativeBrowserStageProps> = ({
  app,
  variant,
  partitionPrefix,
  backLabel = 'Back',
  activeTheme,
  onBack,
  onBackHome,
  onToast,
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

  const wash = activeTheme?.homeWash || ['#312e81', '#1e1b4b', '#172554'];
  const webviewPartition =
    partitionPrefix === 'yt' ? 'persist:yt' : `persist:${partitionPrefix}_${app.id}`;

  return (
    <div
      data-testid={testId}
      data-app-id={app.id}
      className="relative isolate z-0 w-full h-full flex flex-col overflow-hidden text-white select-none"
      style={{
        background: `
          radial-gradient(ellipse 68% 58% at 24% 16%, ${app.color}66 0%, transparent 64%),
          radial-gradient(ellipse 58% 52% at 82% 84%, ${app.accent2}44 0%, transparent 62%),
          radial-gradient(ellipse 95% 88% at 50% 48%, ${wash[0]} 0%, ${wash[1]} 52%, ${wash[2]} 100%)
        `,
      }}
    >
      {/* Full-Bleed In-App Viewport */}
      <div className="flex-1 min-h-0 relative flex flex-col">
        {inElectron ? (
          React.createElement('webview', {
            key: `${app.id}_${reloadNonce}`,
            src: app.url,
            partition: webviewPartition,
            useragent: DESKTOP_CHROME_UA,
            allowpopups: 'true',
            style: { width: '100%', height: '100%', border: 'none', background: 'transparent' },
          })
        ) : embedState === 'checking' ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-white">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center p-1"
              style={{
                background: `conic-gradient(from 215deg, #ffffff, ${app.color}, #fde68a, ${app.accent2}, #ffffff)`,
                boxShadow: `0 16px 36px -8px ${app.color}99`,
              }}
            >
              <div className="w-full h-full rounded-full bg-white/15 backdrop-blur-xl flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-white" />
              </div>
            </div>
            <div className="text-base font-black tracking-tight">Opening {app.name} inside Shwett Plus…</div>
          </div>
        ) : embedState === 'embeddable' ? (
          <iframe
            key={`${app.id}_${reloadNonce}`}
            src={app.url}
            title={app.name}
            className="w-full h-full border-0 bg-white"
            allow="autoplay; encrypted-media; picture-in-picture; camera; microphone; clipboard-read; clipboard-write; fullscreen"
            allowFullScreen
          />
        ) : (
          /* Luminous Translucent 3D Crystal Native Stage (ZERO black boxes, ZERO capsule pills!) */
          <div className="flex-1 flex items-center justify-center p-5 sm:p-8">
            <div
              className="max-w-lg w-full rounded-[34px] p-7 sm:p-9 border border-white/35 flex flex-col items-center text-center gap-5 shadow-[0_28px_72px_-12px_rgba(15,23,42,0.5)]"
              style={{
                background: `linear-gradient(155deg, rgba(255,255,255,0.22) 0%, ${app.color}42 48%, rgba(255,255,255,0.12) 100%)`,
                backdropFilter: 'blur(26px) saturate(190%)',
                WebkitBackdropFilter: 'blur(26px) saturate(190%)',
              }}
            >
              <PlatformBrandMedallion item={app} size={96} variant={variant} />

              <div className="space-y-1.5">
                <h2 className="text-2xl font-black tracking-tight text-white drop-shadow">
                  {app.name}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-white/90 leading-relaxed max-w-md">
                  In the <strong>Shwett Plus Windows Desktop App</strong>, <strong>{app.name}</strong> runs natively right inside this window with saved login &amp; Widevine playback.
                </p>
                <p className="text-[11px] font-medium text-white/75 leading-relaxed max-w-md">
                  Browser preview enforces {app.domain}&apos;s iframe security header — use the crystal orb below if you want to launch it in a separate window while previewing.
                </p>
              </div>

              {/* 360° Round Crystal Action Orbs (ZERO Capsules!) */}
              <div className="flex items-center justify-center gap-7 pt-2">
                <CrystalOrbButton
                  label={backLabel}
                  icon={<ChevronLeft className="w-6 h-6" />}
                  size="lg"
                  accent={app.accent2}
                  accentSecondary={app.color}
                  theme={activeTheme}
                  onClick={onBack}
                  ariaLabel={`Back to ${backLabel}`}
                  testId="inapp-stage-center-back"
                />

                <a
                  href={app.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onToast?.(`Launching ${app.name}`)}
                  className="group flex flex-col items-center gap-1.5 no-underline cursor-pointer"
                  aria-label={`Launch ${app.name}`}
                >
                  <span
                    style={{
                      background: `conic-gradient(from 215deg, #FFFFFF 0deg, ${app.color} 80deg, #FDE68A 160deg, ${app.accent2} 255deg, #FFFFFF 360deg)`,
                      padding: '2px',
                      boxShadow: `0 12px 28px -5px ${app.color}bb`,
                    }}
                    className="w-14 h-14 rounded-full flex items-center justify-center transition-transform duration-200 group-hover:scale-108 group-active:scale-95"
                  >
                    <span
                      style={{
                        background: `linear-gradient(145deg, ${app.color}f0, ${app.accent2}e0)`,
                        boxShadow: 'inset 0 2px 5px rgba(255,255,255,0.75)',
                      }}
                      className="relative w-full h-full rounded-full flex items-center justify-center text-white overflow-hidden"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-[2px] inset-x-[16%] h-[38%] rounded-full"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 100%)',
                        }}
                      />
                      <Monitor className="relative z-10 w-6 h-6" />
                    </span>
                  </span>
                  <span className="text-[10.5px] font-extrabold text-white flex items-center gap-1">
                    <span>Open App</span>
                    <ExternalLink className="w-3 h-3" />
                  </span>
                </a>

                <CrystalOrbButton
                  label="Reload"
                  icon={<RefreshCw className="w-5 h-5" />}
                  size="lg"
                  accent={app.color}
                  accentSecondary={app.accent2}
                  theme={activeTheme}
                  onClick={() => setReloadNonce((n) => n + 1)}
                  ariaLabel={`Reload ${app.name}`}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Floating Bottom-Left 360° Crystal Round Orb Controls (Always Reachable, ZERO Capsules!) */}
      <div
        data-testid="inapp-floating-orb-dock"
        className="pointer-events-none fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-50 flex items-center gap-2.5"
      >
        <div className="pointer-events-auto flex items-center gap-2.5 px-2.5 py-2 rounded-[26px] border border-white/30 bg-white/12 backdrop-blur-2xl shadow-[0_14px_34px_rgba(15,23,42,0.45)]">
          <CrystalOrbButton
            icon={<ChevronLeft className="w-4 h-4" />}
            label={backLabel}
            size="sm"
            active
            accent={app.color}
            accentSecondary={app.accent2}
            theme={activeTheme}
            onClick={onBack}
            ariaLabel={`Back from ${app.name}`}
            testId="inapp-back-orb"
          />
          <CrystalOrbButton
            icon={<RefreshCw className="w-4 h-4" />}
            label="Reload"
            size="sm"
            accent={app.accent2}
            accentSecondary={app.color}
            theme={activeTheme}
            onClick={() => setReloadNonce((n) => n + 1)}
            ariaLabel={`Reload ${app.name}`}
            testId="inapp-reload-orb"
          />
          <CrystalOrbButton
            icon={<Home className="w-4 h-4" />}
            label="Home"
            size="sm"
            accent={app.color}
            accentSecondary={app.accent2}
            theme={activeTheme}
            onClick={onBackHome}
            ariaLabel="Back to S.TV+ Home"
            testId="inapp-home-orb"
          />
        </div>
      </div>
    </div>
  );
};
