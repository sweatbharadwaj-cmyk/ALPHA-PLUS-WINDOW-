import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ExternalLink,
  Home,
  Monitor,
  RefreshCw,
  Settings,
  Tv,
} from 'lucide-react';
import type { CrystalTheme500 } from '../utils/themeCatalog';
import { DEFAULT_CRYSTAL_THEME_500 } from '../utils/themeCatalog';
import { OFFICIAL_JIOTV_WEB_APP, isNativeWindowsDesktop } from '../utils/windowsNativeBridge';
import { CrystalOrbButton } from './CrystalOrbButton';
import { CosmicStarfield } from './CosmicStarfield';

interface JioTvNativeViewProps {
  activeTheme?: CrystalTheme500;
  onBackHome: () => void;
  onSwitchToStv: () => void;
  onSwitchToIptv: () => void;
  onOpenSettings: () => void;
  onToast: (msg: string) => void;
}

/**
 * Pure Clear-Glass Native Windows JioTV Portal View:
 * - Zero localhost server or third-party JioTV-Go bridge!
 * - Inside the Native Windows Electron Desktop App (.exe), opens official https://jiotv.com
 *   directly inside an isolated native <webview partition="persist:jiotv_official"> with saved session cookies.
 * - Inside browser preview, provides clean 1-click official JioTV launch + instant switch to S.TV (1,323+ live channels) or IPTV Pro.
 */
export const JioTvNativeView: React.FC<JioTvNativeViewProps> = ({
  activeTheme = DEFAULT_CRYSTAL_THEME_500,
  onBackHome,
  onSwitchToStv,
  onSwitchToIptv,
  onOpenSettings,
  onToast,
}) => {
  const inNativeWindows = useMemo(() => isNativeWindowsDesktop(), []);
  const [reloadNonce, setReloadNonce] = useState(0);

  if (inNativeWindows) {
    return (
      <div
        data-testid="jiotv-native-webview-root"
        className="relative w-full h-full flex flex-col overflow-hidden bg-[#05091a] text-white select-none"
      >
        <div className="flex-1 min-h-0 relative">
          {React.createElement('webview', {
            key: `jiotv_official_${reloadNonce}`,
            src: OFFICIAL_JIOTV_WEB_APP.url,
            partition: 'persist:jiotv_official',
            allowpopups: 'true',
            style: { width: '100%', height: '100%', border: 'none', background: '#05091a' },
          })}
        </div>

        {/* Floating Bottom-Left Pure Clear Glass Navigation Dock */}
        <div className="pointer-events-none fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-50 flex items-center gap-2.5">
          <div className="pointer-events-auto flex items-center gap-2.5 px-2.5 py-2 rounded-[26px] border border-white/30 bg-white/[0.08] backdrop-blur-2xl shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
            <CrystalOrbButton
              icon={<Home className="w-4 h-4" />}
              label="Home"
              size="sm"
              active
              theme={activeTheme}
              onClick={onBackHome}
              ariaLabel="Back to Home"
            />
            <CrystalOrbButton
              icon={<RefreshCw className="w-4 h-4" />}
              label="Reload"
              size="sm"
              theme={activeTheme}
              onClick={() => setReloadNonce((n) => n + 1)}
              ariaLabel="Reload JioTV Official"
            />
            <CrystalOrbButton
              icon={<Tv className="w-4 h-4" />}
              label="S.TV"
              size="sm"
              theme={activeTheme}
              onClick={onSwitchToStv}
              ariaLabel="Open S.TV Live Channels"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="jiotv-native-portal"
      className="relative w-full h-full flex flex-col overflow-hidden text-white select-none transition-[background] duration-500"
      style={{ background: activeTheme.background }}
    >
      <CosmicStarfield
        accent={OFFICIAL_JIOTV_WEB_APP.color}
        accent2={OFFICIAL_JIOTV_WEB_APP.accent2}
        density="home"
      />

      {/* Minimal Pure Clear Glass Header */}
      <header className="relative z-20 shrink-0 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <CrystalOrbButton
          icon={<ChevronLeft className="w-4 h-4" />}
          label="Home"
          size="sm"
          theme={activeTheme}
          onClick={onBackHome}
          ariaLabel="Back to Home"
          testId="jiotv-home-btn"
        />

        <div className="text-center">
          <h1
            className="text-base sm:text-lg font-black tracking-tight text-white drop-shadow"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            JioTV Official · Windows Native
          </h1>
        </div>

        <CrystalOrbButton
          icon={<Settings className="w-4 h-4" />}
          label="Menu"
          size="sm"
          theme={activeTheme}
          onClick={onOpenSettings}
          ariaLabel="Open Crystal Menu & Settings"
        />
      </header>

      {/* Pure Clear Optical Glass Center Stage */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8">
        <div
          className="max-w-xl w-full rounded-[34px] p-6 sm:p-9 border border-white/30 flex flex-col items-center text-center gap-6 shadow-[0_28px_72px_-12px_rgba(0,0,0,0.52),inset_0_1.5px_2px_rgba(255,255,255,0.45)]"
          style={{
            background:
              'linear-gradient(155deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 55%, rgba(8,14,34,0.16) 100%)',
            backdropFilter: 'blur(26px) saturate(195%)',
            WebkitBackdropFilter: 'blur(26px) saturate(195%)',
          }}
        >
          {/* Pure Clear Crystal Sphere Emblem */}
          <div
            className="w-24 h-24 rounded-full flex items-center justify-center border border-white/60 relative overflow-hidden"
            style={{
              background:
                'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.28) 0%, rgba(255,46,85,0.42) 52%, rgba(8,14,34,0.55) 100%)',
              boxShadow:
                '0 18px 40px -8px rgba(255,46,85,0.45), inset 0 2px 4px rgba(255,255,255,0.85)',
            }}
          >
            <span
              className="text-2xl font-black tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              JioTV
            </span>
          </div>

          <div className="space-y-2">
            <h2
              className="text-xl sm:text-2xl font-black tracking-tight text-white drop-shadow"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Official JioTV Portal
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-white/85 leading-relaxed max-w-md">
              In the <strong>Shwett Plus Windows Desktop App (.exe)</strong>, official{' '}
              <strong>jiotv.com</strong> runs natively inside this window with saved login &amp;
              zero localhost server.
            </p>
            <p className="text-[11.5px] font-medium text-white/70 leading-relaxed max-w-md">
              You can also watch 1,323+ live channels directly inside <strong>S.TV</strong> or
              connect your own playlist in <strong>IPTV Pro</strong> right now.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 pt-1">
            <a
              href={OFFICIAL_JIOTV_WEB_APP.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onToast('Opening Official JioTV Portal')}
              className="group flex flex-col items-center gap-1.5 no-underline cursor-pointer"
              aria-label="Open Official JioTV Portal"
            >
              <span
                style={{
                  background:
                    'linear-gradient(155deg, rgba(255,255,255,0.26) 0%, rgba(255,46,85,0.42) 55%, rgba(245,158,11,0.34) 100%)',
                  boxShadow:
                    '0 14px 30px -6px rgba(255,46,85,0.5), inset 0 2px 3px rgba(255,255,255,0.82)',
                }}
                className="w-14 h-14 rounded-full border border-white/70 backdrop-blur-xl flex items-center justify-center text-white transition-transform duration-200 group-hover:scale-108 group-active:scale-95"
              >
                <Monitor className="w-6 h-6" />
              </span>
              <span className="text-[10.5px] font-extrabold text-white flex items-center gap-1">
                <span>JioTV.com</span>
                <ExternalLink className="w-3 h-3" />
              </span>
            </a>

            <CrystalOrbButton
              icon={<Tv className="w-6 h-6" />}
              label="S.TV Live"
              size="lg"
              active
              theme={activeTheme}
              onClick={onSwitchToStv}
              ariaLabel="Open S.TV Live Channels"
            />

            <CrystalOrbButton
              icon={<Tv className="w-6 h-6" />}
              label="IPTV Pro"
              size="lg"
              theme={activeTheme}
              onClick={onSwitchToIptv}
              ariaLabel="Open IPTV Pro"
            />
          </div>
        </div>
      </main>
    </div>
  );
};
