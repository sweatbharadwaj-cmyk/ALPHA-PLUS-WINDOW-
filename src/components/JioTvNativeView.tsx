import React, { useMemo, useState } from 'react';
import {
  Home,
  RefreshCw,
  Settings,
  Tv,
} from 'lucide-react';
import type { CrystalTheme500 } from '../utils/themeCatalog';
import { DEFAULT_CRYSTAL_THEME_500 } from '../utils/themeCatalog';
import { OFFICIAL_JIOTV_WEB_APP, isNativeWindowsDesktop } from '../utils/windowsNativeBridge';
import { CrystalOrbButton } from './CrystalOrbButton';
import { CosmicStarfield } from './CosmicStarfield';
import { DESKTOP_CHROME_UA } from './InAppNativeBrowserStage';
import { MacWindowCornerControls } from './MacWindowCornerControls';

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
 * - Zero localhost server & zero external browser escapes!
 * - Inside the Native Windows Electron Desktop App (.exe), opens official https://jiotv.com
 *   directly inside an isolated native <webview partition="persist:jiotv_official"> with saved login cookies.
 */
export const JioTvNativeView: React.FC<JioTvNativeViewProps> = ({
  activeTheme = DEFAULT_CRYSTAL_THEME_500,
  onBackHome,
  onSwitchToStv,
  onSwitchToIptv,
  onOpenSettings,
}) => {
  const inNativeWindows = useMemo(() => isNativeWindowsDesktop(), []);
  const [reloadNonce, setReloadNonce] = useState(0);

  if (inNativeWindows) {
    return (
      <div
        data-testid="jiotv-native-webview-root"
        className="relative w-full h-full flex flex-col overflow-hidden bg-[#481232] text-white select-none"
      >
        <MacWindowCornerControls
          onBack={onBackHome}
          position="top-left"
          testId="jiotv-mac-corner-pill"
        />
        <div className="flex-1 min-h-0 relative">
          {React.createElement('webview', {
            key: `jiotv_official_${reloadNonce}`,
            src: OFFICIAL_JIOTV_WEB_APP.url,
            partition: 'persist:jiotv_official',
            useragent: DESKTOP_CHROME_UA,
            allowpopups: 'true',
            style: { width: '100%', height: '100%', border: 'none', background: '#481232' },
          })}
        </div>

        {/* Floating Bottom-Left Pure Transparent Crystal Navigation Dock */}
        <div className="pointer-events-none fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-50 flex items-center gap-2.5">
          <div className="pointer-events-auto crystal-glass flex items-center gap-2.5 px-2.5 py-2 rounded-[26px]">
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
      <CosmicStarfield intensity={0.85} />
      <MacWindowCornerControls
        onBack={onBackHome}
        position="top-left"
        testId="jiotv-mac-corner-pill"
      />

      {/* Minimal Pure Clear Glass Header */}
      <header className="relative z-20 shrink-0 pl-40 sm:pl-48 pr-4 sm:pr-6 py-3 flex items-center justify-between gap-3">
        <div className="w-8 shrink-0" />

        <div className="text-center">
          <h1
            className="text-base sm:text-lg font-black tracking-tight text-white drop-shadow"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            JioTV Official · In-App Native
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

      {/* Pure Transparent Optical Crystal Center Stage */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8">
        <div className="menu-glass-shell max-w-xl w-full rounded-[34px] p-6 sm:p-9 flex flex-col items-center text-center gap-6">
          <div className="w-24 h-24 rounded-full crystal-orb flex items-center justify-center relative overflow-hidden">
            <span
              className="text-2xl font-black tracking-tight text-white drop-shadow"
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
              Official JioTV In-App Portal
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-white/85 leading-relaxed max-w-md">
              In the <strong>Alpha + Windows Desktop App (.exe)</strong>, official{' '}
              <strong>jiotv.com</strong> runs directly inside this window with saved login &amp;
              zero localhost or external browser.
            </p>
            <p className="text-[11.5px] font-medium text-white/75 leading-relaxed max-w-md">
              Stream live channels right now inside <strong>S.TV</strong> or connect your full 14K+ playlist in <strong>IPTV Pro</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 pt-1">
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

            <CrystalOrbButton
              icon={<Home className="w-5 h-5" />}
              label="Home"
              size="lg"
              theme={activeTheme}
              onClick={onBackHome}
              ariaLabel="Back to Home"
            />
          </div>
        </div>
      </main>
    </div>
  );
};
