import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  Flame,
  Globe,
  Heart,
  Home,
  KeyRound,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import type { TvChannel } from '../data/stvCatalog';
import type { CrystalTheme500 } from '../utils/themeCatalog';
import { DEFAULT_CRYSTAL_THEME_500 } from '../utils/themeCatalog';
import { OFFICIAL_JIOTV_WEB_APP, isNativeWindowsDesktop } from '../utils/windowsNativeBridge';
import { CrystalOrbButton, CrystalRoundPill } from './CrystalOrbButton';
import { CosmicStarfield } from './CosmicStarfield';
import { DESKTOP_CHROME_UA } from './InAppNativeBrowserStage';
import { IptvChannelWheel3D } from './IptvChannelWheel3D';
import { LiveStreamPlayer } from './LiveStreamPlayer';
import { LuxuryMenuCommandIcon } from './BrandMarks';
import { CrystalStarGlints } from './CrystalStarGlints';

interface JioTvNativeViewProps {
  activeTheme?: CrystalTheme500;
  topWidgetsNode?: React.ReactNode;
  onBackHome: () => void;
  onSwitchToStv: () => void;
  onSwitchToIptv: () => void;
  onOpenSettings: () => void;
  onToast: (msg: string) => void;
}

interface JioApiChannel {
  id: string;
  jioId: string;
  number: number;
  name: string;
  language: string;
  category: string;
  isHd: boolean;
  logo: string;
  streamUrl: string;
}

const JIO_CAT_CHIPS = [
  'All',
  'Entertainment',
  'Movies',
  'Sports',
  'News',
  'Music',
  'Kids',
  'Devotional',
  'Lifestyle',
  'Favourites',
] as const;

const JIO_CAT_ACCENTS: Record<string, string> = {
  News: '#ef4444',
  Sports: '#10b981',
  Movies: '#f59e0b',
  Music: '#ec4899',
  Entertainment: '#8b5cf6',
  Kids: '#06b6d4',
  Devotional: '#f97316',
  Lifestyle: '#14b8a6',
};

const JIO_FAV_STORAGE_KEY = 'alpha_plus_jio_favs_v1';

/**
 * Real Native JioTV+ Android TV (com.jio.media.jiotvplus v6.0.10) Experience:
 * - Connects to /api/jio/* for Jio Mobile OTP Sign-In, live channel catalog & authenticated HLS playback
 * - Uses Home-style 3D Vertical Crystal Channel Wheel + Full-bleed Stretch LiveStreamPlayer with 9-coin Curved Channel Bar
 * - Gracefully supplements with verified live channels if Jio upstream CDN is geo-blocked outside India
 * - Supports Electron Official jiotv.com persistent WebView inside the Menu Drawer
 */
export const JioTvNativeView: React.FC<JioTvNativeViewProps> = ({
  activeTheme = DEFAULT_CRYSTAL_THEME_500,
  topWidgetsNode,
  onBackHome,
  onSwitchToStv,
  onSwitchToIptv,
  onOpenSettings,
  onToast,
}) => {
  const inNativeWindows = useMemo(() => isNativeWindowsDesktop(), []);
  const [useOfficialWebView, setUseOfficialWebView] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [jioLoggedIn, setJioLoggedIn] = useState(false);
  const [jioMobileSaved, setJioMobileSaved] = useState('');
  const [channels, setChannels] = useState<TvChannel[]>([]);
  const [catalogSource, setCatalogSource] = useState<'jio-api' | 'offline'>('offline');
  const [loadingChannels, setLoadingChannels] = useState(true);

  const [category, setCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeChannel, setActiveChannel] = useState<TvChannel | null>(null);
  const [lastChannelId, setLastChannelId] = useState<string | null>(null);
  const [showWheelOverlay, setShowWheelOverlay] = useState(false);
  const [aspectRatio, setAspectRatio] = useState('Stretch');
  const [menuOpen, setMenuOpen] = useState(false);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(JIO_FAV_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // Jio Mobile + OTP Sign-In Modal State
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [otpStep, setOtpStep] = useState<'mobile' | 'otp'>('mobile');
  const [mobileInput, setMobileInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [pendingPlayChannel, setPendingPlayChannel] = useState<TvChannel | null>(null);

  const [portrait, setPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );

  useEffect(() => {
    const onResize = () => setPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(JIO_FAV_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // ignore storage quota errors
    }
  }, [favorites]);

  const loadJioCatalog = useCallback(async (forceRefresh = false) => {
    setLoadingChannels(true);
    try {
      const statusRes = await fetch('/api/jio/status').then((r) => r.json()).catch(() => null);
      if (statusRes?.ok) {
        setJioLoggedIn(Boolean(statusRes.loggedIn));
        setJioMobileSaved(String(statusRes.mobile || ''));
      }

      const res = await fetch(`/api/jio/channels${forceRefresh ? '?refresh=1' : ''}`);
      const data = (await res.json()) as {
        ok?: boolean;
        loggedIn?: boolean;
        mobile?: string;
        channels?: JioApiChannel[];
      };
      if (typeof data.loggedIn === 'boolean') setJioLoggedIn(data.loggedIn);
      if (data.mobile) setJioMobileSaved(String(data.mobile));

      if (res.ok && data.ok && Array.isArray(data.channels) && data.channels.length > 0) {
        const mapped: TvChannel[] = data.channels.map((c) => ({
          id: c.id,
          number: c.number,
          name: c.name,
          language: c.language || 'Hindi',
          category: c.category || 'Entertainment',
          source: 'JioTV',
          hd: Boolean(c.isHd),
          nowPlaying: `${c.language || 'Live'} · ${c.category || 'TV'} · JioTV+`,
          nextUp: 'JioTV+ Android TV Guide',
          progress: 50,
          accent: JIO_CAT_ACCENTS[c.category] || '#ff2e55',
          streamUrl: c.streamUrl,
          fallbackUrl: '',
          logoUrl: c.logo || undefined,
          mediaKind: 'live',
        }));
        setChannels(mapped);
        setCatalogSource('jio-api');
        setLoadingChannels(false);
        return;
      }
    } catch {
      // Jio upstream unavailable — keep authentic empty/sign-in state rather than mixing fake channels
    }

    setChannels([]);
    setCatalogSource('offline');
    setLoadingChannels(false);
  }, []);

  useEffect(() => {
    void loadJioCatalog(false);
  }, [loadJioCatalog]);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return channels.filter((ch) => {
      if (category === 'Favourites') {
        if (!favorites.includes(ch.id)) return false;
      } else if (category !== 'All') {
        const cat = (ch.category || '').toLowerCase();
        const want = category.toLowerCase();
        if (!cat.includes(want)) return false;
      }
      if (!q) return true;
      return `${ch.name} ${ch.category} ${ch.language} ${ch.number}`.toLowerCase().includes(q);
    });
  }, [channels, category, favorites, searchQuery]);

  const handleSelectAndPlay = useCallback(
    (ch: TvChannel, keepWheel = false) => {
      if (ch.streamUrl.startsWith('/api/jio/live/') && !jioLoggedIn) {
        setPendingPlayChannel(ch);
        setOtpError('');
        setOtpStep('mobile');
        setOtpModalOpen(true);
        onToast('Sign in with your Jio number + OTP to play official JioTV+ channels');
        return;
      }
      if (activeChannel && activeChannel.id !== ch.id) {
        setLastChannelId(activeChannel.id);
      }
      setActiveChannel(ch);
      setShowWheelOverlay(keepWheel);
    },
    [jioLoggedIn, activeChannel, onToast]
  );

  const handleStepChannel = useCallback(
    (dir: -1 | 1) => {
      const pool = filteredChannels.length > 0 ? filteredChannels : channels;
      if (pool.length === 0) return;
      const curIdx = activeChannel ? pool.findIndex((c) => c.id === activeChannel.id) : 0;
      const nextIdx = ((curIdx < 0 ? 0 : curIdx) + dir + pool.length) % pool.length;
      handleSelectAndPlay(pool[nextIdx], showWheelOverlay);
    },
    [filteredChannels, channels, activeChannel, showWheelOverlay, handleSelectAndPlay]
  );

  const handleRecallLastChannel = useCallback(() => {
    if (!lastChannelId) return;
    const found = channels.find((c) => c.id === lastChannelId);
    if (found) handleSelectAndPlay(found, showWheelOverlay);
  }, [lastChannelId, channels, showWheelOverlay, handleSelectAndPlay]);

  const handleJumpChannelNumber = useCallback(
    (num: number) => {
      const found = channels.find((c) => c.number === num) || channels[num - 1];
      if (found) handleSelectAndPlay(found, false);
      else onToast(`Channel #${num} not in current guide`);
    },
    [channels, handleSelectAndPlay, onToast]
  );

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = mobileInput.replace(/\D/g, '').slice(-10);
    if (num.length !== 10) {
      setOtpError('Enter a valid 10-digit Jio mobile number.');
      return;
    }
    setOtpBusy(true);
    setOtpError('');
    try {
      const r = await fetch('/api/jio/login/sendOTP', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ number: num }),
      });
      const data = (await r.json()) as { ok?: boolean; message?: string };
      if (!r.ok || !data.ok) {
        setOtpError(data.message || 'Jio refused OTP request.');
      } else {
        setOtpStep('otp');
        onToast(data.message || `OTP sent to +91 ${num}`);
      }
    } catch {
      setOtpError('Network error contacting Jio OTP service.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = mobileInput.replace(/\D/g, '').slice(-10);
    const code = otpInput.trim();
    if (code.length < 4) {
      setOtpError('Enter the OTP received on your Jio number.');
      return;
    }
    setOtpBusy(true);
    setOtpError('');
    try {
      const r = await fetch('/api/jio/login/verifyOTP', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ number: num, otp: code }),
      });
      const data = (await r.json()) as { ok?: boolean; message?: string };
      if (!r.ok || !data.ok) {
        setOtpError(data.message || 'Invalid or expired OTP.');
      } else {
        setJioLoggedIn(true);
        setJioMobileSaved(num);
        setOtpModalOpen(false);
        setOtpInput('');
        onToast('Signed in to JioTV+ Android TV');
        if (pendingPlayChannel) {
          const target = pendingPlayChannel;
          setPendingPlayChannel(null);
          setActiveChannel(target);
        }
      }
    } catch {
      setOtpError('Unable to verify Jio OTP right now.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleLogoutJio = async () => {
    try {
      await fetch('/api/jio/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setJioLoggedIn(false);
    setJioMobileSaved('');
    setActiveChannel(null);
    onToast('Signed out of JioTV+');
  };

  // Optional Native Electron Official WebView Mode (accessible inside Menu drawer)
  if (inNativeWindows && useOfficialWebView) {
    return (
      <div
        data-testid="jiotv-native-webview-root"
        className="relative w-full h-full flex flex-col overflow-hidden bg-[#481232] text-white select-none"
      >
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

        <div className="pointer-events-none fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-50 flex items-center gap-2.5">
          <div className="pointer-events-auto crystal-glass flex items-center gap-2.5 px-2.5 py-2 rounded-[26px]">
            <CrystalOrbButton
              icon={<Tv className="w-4 h-4" />}
              label="TV Guide"
              size="sm"
              active
              theme={activeTheme}
              onClick={() => setUseOfficialWebView(false)}
              ariaLabel="Switch to JioTV+ Android TV Guide"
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
              icon={<Home className="w-4 h-4" />}
              label="Home"
              size="sm"
              theme={activeTheme}
              onClick={onBackHome}
              ariaLabel="Back to Home"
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
      <CosmicStarfield accent="#ff2e55" accent2="#fbbf24" intensity={0.92} />

      {!activeChannel && topWidgetsNode && (
        <div className="relative z-30 shrink-0">{topWidgetsNode}</div>
      )}

      {/* ==================== VIBRANT CRYSTAL HEADER (VISIBLE WHEN BROWSING) ==================== */}
      {!activeChannel && (
        <header className="relative z-20 shrink-0 pl-3 sm:pl-5 pr-28 sm:pr-32 pt-2 pb-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              data-testid="jiotv-home-btn"
              onClick={onBackHome}
              aria-label="Back to Home"
              title="Back to Home"
              className="crystal-orb h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-black text-white cursor-pointer active:scale-95 shrink-0"
            >
              <Home className="w-3.5 h-3.5 text-amber-200" />
              <span className="hidden sm:inline">Home</span>
            </button>
            <div
              className="crystal-glass rounded-full px-3.5 py-1.5 flex items-center gap-2 min-w-0 border border-rose-200/55"
              style={{
                background:
                  'linear-gradient(135deg, rgba(244,63,94,0.30) 0%, rgba(245,158,11,0.22) 100%)',
              }}
            >
              <Tv className="w-4 h-4 text-rose-200 shrink-0" />
              <span
                className="text-xs sm:text-sm font-black tracking-tight truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                JioTV+ Android TV
              </span>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-white/15 border border-white/30 text-[9.5px] font-black text-amber-100 shrink-0">
                {loadingChannels
                  ? 'SYNCING…'
                  : jioLoggedIn && catalogSource === 'jio-api'
                  ? `${filteredChannels.length} CH · LIVE API`
                  : jioLoggedIn
                  ? 'AUTHENTICATED'
                  : catalogSource === 'jio-api'
                  ? `${filteredChannels.length} CH · SIGN IN TO PLAY`
                  : 'OTP SIGN IN REQUIRED'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Compact Crystal Search Pill */}
            <div className="crystal-3d-input rounded-full flex items-center gap-2 h-9 px-3 w-40 sm:w-52">
              <Search className="w-3.5 h-3.5 text-amber-200 relative z-10 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search JioTV channels…"
                aria-label="Search JioTV channels"
                className="relative z-10 flex-1 min-w-0 bg-transparent text-xs font-bold text-white placeholder:text-white/75 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="relative z-10 text-white/80 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Jio OTP Account Status Pill */}
            <button
              type="button"
              data-testid="jiotv-otp-btn"
              onClick={() => {
                setOtpError('');
                setOtpStep('mobile');
                setOtpModalOpen(true);
              }}
              className={`h-9 px-3.5 rounded-full flex items-center gap-1.5 text-xs font-black cursor-pointer active:scale-95 ${
                jioLoggedIn
                  ? 'menu-teal-pill text-emerald-100 border border-emerald-200/80'
                  : 'menu-coral-pill menu-coral-pill-active text-white'
              }`}
              title={jioLoggedIn ? `Signed in +91 ${jioMobileSaved}` : 'Sign in with Jio OTP'}
            >
              {jioLoggedIn ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
              ) : (
                <Smartphone className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              )}
              <span>{jioLoggedIn ? `+91 ${jioMobileSaved.slice(-4)}` : 'Jio OTP'}</span>
            </button>

            {/* Restored JioTV+ Crystal Menu Button */}
            <button
              type="button"
              data-testid="jiotv-menu-orb"
              onClick={() => setMenuOpen(true)}
              aria-label="Open JioTV+ Menu"
              title="JioTV+ Menu & Settings"
              className="crystal-orb relative h-9 px-3.5 rounded-full flex items-center gap-1.5 text-xs font-black text-white cursor-pointer active:scale-95 shrink-0"
            >
              <CrystalStarGlints variant="mini" accent="#ffffff" accent2="#fde68a" />
              <LuxuryMenuCommandIcon size={16} />
              <span>Menu</span>
            </button>
          </div>

          {/* Vibrant Translucent Category Filter Strip */}
          {channels.length > 0 && (
            <div className="w-full flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
              {JIO_CAT_CHIPS.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`h-8 px-3 rounded-full text-[11px] font-black whitespace-nowrap shrink-0 cursor-pointer transition-all active:scale-95 flex items-center gap-1 ${
                      active
                        ? 'menu-coral-pill menu-coral-pill-active text-white'
                        : 'menu-blue-pill text-white/90'
                    }`}
                  >
                    {cat === 'Favourites' && <Heart className="w-3 h-3 text-rose-300 fill-rose-300" />}
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          )}
        </header>
      )}

      {/* ==================== MAIN BODY: 3D CHANNEL WHEEL, NATIVE OTP SIGN-IN, OR LIVE STREAM PLAYER ==================== */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
        {!activeChannel ? (
          channels.length === 0 ? (
            <div
              data-testid="jiotv-native-auth-stage"
              className="flex-1 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
            >
              <div className="menu-glass-shell w-full max-w-md rounded-[30px] p-6 text-white space-y-4 border border-white/30 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
                <div className="flex items-center gap-3">
                  <span className="crystal-orb w-12 h-12 rounded-full flex items-center justify-center bg-rose-500/40 shrink-0">
                    <Tv className="w-6 h-6 text-rose-200" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base font-black text-white">JioTV+ Android TV</h2>
                    <p className="text-xs font-semibold text-white/80">
                      {loadingChannels
                        ? 'Connecting to official JioTV+ server…'
                        : jioLoggedIn
                        ? `Signed in (+91 ${jioMobileSaved}) · Tap Sync Guide below`
                        : 'Sign in with your 10-digit Jio number to receive an OTP'}
                    </p>
                  </div>
                </div>

                {otpError && (
                  <div className="rounded-2xl border border-rose-300/70 bg-rose-500/35 px-3.5 py-2 text-xs font-bold text-rose-50">
                    {otpError}
                  </div>
                )}

                {!jioLoggedIn ? (
                  otpStep === 'mobile' ? (
                    <form onSubmit={handleSendOtp} className="space-y-3">
                      <div className="crystal-3d-input rounded-full h-11 px-4 flex items-center gap-2">
                        <span className="text-xs font-black text-amber-200 relative z-10">+91</span>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={mobileInput}
                          onChange={(e) => setMobileInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="10-digit Jio Mobile Number"
                          aria-label="10-digit Jio Mobile Number"
                          className="relative z-10 flex-1 bg-transparent text-sm font-bold text-white placeholder:text-white/70 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={otpBusy}
                        className="menu-coral-pill menu-coral-pill-active w-full h-11 rounded-full text-xs sm:text-sm font-black text-white cursor-pointer disabled:opacity-60"
                      >
                        {otpBusy ? 'Sending Jio OTP…' : 'Send Jio OTP'}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-3">
                      <div className="crystal-3d-input rounded-full h-11 px-4 flex items-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={8}
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                          placeholder="Enter 6-digit Jio OTP"
                          aria-label="Enter 6-digit Jio OTP"
                          className="relative z-10 w-full bg-transparent text-sm font-mono font-bold tracking-widest text-white placeholder:text-white/70 focus:outline-none text-center"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setOtpStep('mobile')}
                          className="menu-blue-pill h-10 rounded-full text-xs font-black cursor-pointer"
                        >
                          Change Number
                        </button>
                        <button
                          type="submit"
                          disabled={otpBusy}
                          className="menu-coral-pill menu-coral-pill-active h-10 rounded-full text-xs font-black cursor-pointer disabled:opacity-60"
                        >
                          {otpBusy ? 'Verifying…' : 'Verify OTP'}
                        </button>
                      </div>
                    </form>
                  )
                ) : null}

                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void loadJioCatalog(true)}
                    disabled={loadingChannels}
                    className="menu-blue-pill h-9 px-4 rounded-full text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingChannels ? 'animate-spin' : ''}`} />
                    <span>{loadingChannels ? 'Connecting…' : 'Sync JioTV+ Guide'}</span>
                  </button>
                  {inNativeWindows && (
                    <button
                      type="button"
                      onClick={() => setUseOfficialWebView(true)}
                      className="menu-teal-pill h-9 px-4 rounded-full text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5 text-emerald-200" />
                      <span>Official WebView</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : filteredChannels.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
              <Sparkles className="w-10 h-10 text-amber-200" />
              <div className="text-base font-black">No channels matched &ldquo;{searchQuery || category}&rdquo;</div>
              <CrystalRoundPill
                label="Show All Channels"
                active
                theme={activeTheme}
                onClick={() => {
                  setCategory('All');
                  setSearchQuery('');
                }}
              />
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              <IptvChannelWheel3D
                channels={filteredChannels}
                activeChannelId={null}
                orientation="vertical"
                portrait={portrait}
                favorites={favorites}
                totalCount={filteredChannels.length}
                onToggleFavorite={toggleFavorite}
                onSelectAndPlay={(ch) => handleSelectAndPlay(ch, false)}
              />
            </div>
          )
        ) : (
          <div className="flex-1 min-h-0 w-full h-full">
            <LiveStreamPlayer
              title={activeChannel.name}
              subtitle={`${activeChannel.language} · ${activeChannel.category}`}
              streamUrl={activeChannel.streamUrl}
              fallbackUrl={activeChannel.fallbackUrl}
              isLive
              aspectRatio={aspectRatio}
              onCycleAspect={() =>
                setAspectRatio((r) => (r === 'Stretch' ? 'Fit' : r === 'Fit' ? 'Crop' : 'Stretch'))
              }
              accent={activeChannel.accent || '#ff2e55'}
              activeTheme={activeTheme}
              badgeText={activeChannel.hd ? 'JIO HD LIVE' : 'JIO LIVE'}
              channelNumber={activeChannel.number}
              nowPlaying={activeChannel.nowPlaying}
              nextUp={activeChannel.nextUp}
              epgProgress={activeChannel.progress}
              isFavorite={favorites.includes(activeChannel.id)}
              onToggleFavorite={() => toggleFavorite(activeChannel.id)}
              onPrevChannel={() => handleStepChannel(-1)}
              onNextChannel={() => handleStepChannel(1)}
              onLastChannel={handleRecallLastChannel}
              onJumpChannelNumber={handleJumpChannelNumber}
              hasLastChannel={Boolean(lastChannelId && lastChannelId !== activeChannel.id)}
              showChannelWheel={showWheelOverlay}
              onToggleChannelWheel={() => setShowWheelOverlay((s) => !s)}
              onHideChannelWheel={() => setShowWheelOverlay(false)}
              onSwitchToVertical={() => setActiveChannel(null)}
              onToast={onToast}
              drawerChannels={filteredChannels}
              activeChannelId={activeChannel.id}
              drawerTotalCount={filteredChannels.length}
              drawerQuery={searchQuery}
              onDrawerQueryChange={setSearchQuery}
              onSelectDrawerChannel={(id) => {
                const found = channels.find((c) => c.id === id);
                if (found) handleSelectAndPlay(found, showWheelOverlay);
              }}
              bottomOverlay={
                <IptvChannelWheel3D
                  channels={filteredChannels}
                  activeChannelId={activeChannel.id}
                  orientation="horizontal"
                  portrait={portrait}
                  favorites={favorites}
                  onToggleFavorite={toggleFavorite}
                  onSelectAndPlay={(ch) => handleSelectAndPlay(ch, true)}
                  compactOverlay
                />
              }
            />
          </div>
        )}
      </main>

      {/* ==================== CRYSTAL JIO OTP LOGIN MODAL ==================== */}
      {otpModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="JioTV+ Sign In"
          data-testid="jiotv-otp-modal"
          onClick={() => setOtpModalOpen(false)}
          className="fixed inset-0 z-[110] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="menu-glass-shell w-full max-w-md rounded-[28px] p-5 text-white space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/20 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="crystal-orb w-9 h-9 rounded-full flex items-center justify-center bg-rose-500/40">
                  <KeyRound className="w-4 h-4 text-amber-200" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-black">JioTV+ Android TV Sign-In</h2>
                  <p className="text-[11px] font-semibold text-white/75">
                    {jioLoggedIn
                      ? `Signed in with +91 ${jioMobileSaved}`
                      : 'Sign in using your 10-digit Jio mobile number & OTP'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOtpModalOpen(false)}
                aria-label="Close Jio sign-in modal"
                className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {otpError && (
              <div className="rounded-2xl border border-rose-300/70 bg-rose-500/35 px-3.5 py-2 text-xs font-bold text-rose-50">
                {otpError}
              </div>
            )}

            {jioLoggedIn ? (
              <div className="space-y-3">
                <div className="crystal-glass rounded-2xl p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-black text-emerald-200">Active Jio Session</div>
                    <div className="text-sm font-bold">+91 {jioMobileSaved}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleLogoutJio()}
                    className="menu-coral-pill h-9 px-4 rounded-full text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : otpStep === 'mobile' ? (
              <form onSubmit={handleSendOtp} className="space-y-3">
                <div className="crystal-3d-input rounded-full h-11 px-4 flex items-center gap-2">
                  <span className="text-xs font-black text-amber-200 relative z-10">+91</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobileInput}
                    onChange={(e) => setMobileInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit Jio Mobile Number"
                    className="relative z-10 flex-1 bg-transparent text-sm font-bold text-white placeholder:text-white/70 focus:outline-none"
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  disabled={otpBusy}
                  className="menu-coral-pill menu-coral-pill-active w-full h-11 rounded-full text-xs sm:text-sm font-black text-white cursor-pointer disabled:opacity-60"
                >
                  {otpBusy ? 'Sending OTP…' : 'Send Jio OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <div className="crystal-3d-input rounded-full h-11 px-4 flex items-center">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="Enter 6-digit OTP"
                    className="relative z-10 w-full bg-transparent text-sm font-mono font-bold tracking-widest text-white placeholder:text-white/70 focus:outline-none text-center"
                    autoFocus
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOtpStep('mobile')}
                    className="menu-blue-pill h-10 rounded-full text-xs font-black cursor-pointer"
                  >
                    Change Number
                  </button>
                  <button
                    type="submit"
                    disabled={otpBusy}
                    className="menu-coral-pill menu-coral-pill-active h-10 rounded-full text-xs font-black cursor-pointer disabled:opacity-60"
                  >
                    {otpBusy ? 'Verifying…' : 'Verify & Play'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ==================== CRYSTAL JIOTV+ MENU DRAWER (RIGHT-ALIGNED) ==================== */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="JioTV+ Menu"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-[95] flex justify-end bg-black/50 backdrop-blur-md p-2.5 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="menu-glass-shell crystal-scroll h-full w-full max-w-[340px] rounded-[28px] p-4 flex flex-col gap-3.5 overflow-y-auto text-white"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-white/20">
              <div className="flex items-center gap-2">
                <LuxuryMenuCommandIcon size={18} />
                <span className="text-sm font-black">JioTV+ Menu</span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close JioTV menu"
                className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                void loadJioCatalog(true);
                onToast('Refreshing JioTV+ live channel guide…');
              }}
              className="menu-blue-pill h-10 rounded-full px-4 flex items-center justify-center gap-2 text-xs font-black cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingChannels ? 'animate-spin' : ''}`} />
              <span>Refresh JioTV+ Guide</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setOtpModalOpen(true);
              }}
              className="menu-coral-pill menu-coral-pill-active h-10 rounded-full px-4 flex items-center justify-center gap-2 text-xs font-black cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{jioLoggedIn ? `Jio Account (+91 ${jioMobileSaved})` : 'Sign In with Jio OTP'}</span>
            </button>

            {inNativeWindows && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setUseOfficialWebView(true);
                }}
                className="menu-teal-pill h-10 rounded-full px-4 flex items-center justify-center gap-2 text-xs font-black cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-200" />
                <span>Official jiotv.com WebView</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSwitchToStv();
                }}
                className="menu-coral-pill h-10 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5 text-amber-200" />
                <span>S.TV+</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSwitchToIptv();
                }}
                className="menu-blue-pill h-10 rounded-full text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Tv className="w-3.5 h-3.5 text-cyan-200" />
                <span>IPTV Pro</span>
              </button>
            </div>

            <div className="mt-auto grid grid-cols-3 gap-2 pt-2 border-t border-white/15">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  if (activeChannel) setActiveChannel(null);
                  else onBackHome();
                }}
                className="menu-blue-pill rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5 text-cyan-200" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onBackHome();
                }}
                className="menu-coral-pill menu-coral-pill-active rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 text-amber-200" />
                <span>Home</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSettings();
                }}
                className="menu-teal-pill rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-emerald-200" />
                <span>Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
