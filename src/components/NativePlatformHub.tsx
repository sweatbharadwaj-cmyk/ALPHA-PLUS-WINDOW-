import React, { useMemo } from 'react';
import {
  ChevronLeft,
  ExternalLink,
  Film,
  Globe,
  Home,
  LogIn,
  Monitor,
  Music,
  ShieldCheck,
  Tv,
} from 'lucide-react';
import {
  HubAppItem,
  RadioStation,
  YouTubeVideoItem,
} from '../data/stvCatalog';
import { PlatformBrandMedallion } from './PlatformWheel3D';
import { PlayerDisplayMode } from './CustomYouTubePlayer';

interface OfficialPlatformLinks {
  desktopUrl: string;
  loginUrl: string;
  quickLinks: { label: string; url: string }[];
}

const OFFICIAL_PLATFORM_LINKS: Record<string, OfficialPlatformLinks> = {
  // India & Global OTTs
  jiohotstar: {
    desktopUrl: 'https://www.hotstar.com/in/home',
    loginUrl: 'https://www.hotstar.com/in/mypage',
    quickLinks: [
      { label: 'Live Sports & Cricket', url: 'https://www.hotstar.com/in/sports' },
      { label: 'Movies', url: 'https://www.hotstar.com/in/movies' },
      { label: 'TV Shows', url: 'https://www.hotstar.com/in/shows' },
    ],
  },
  netflix: {
    desktopUrl: 'https://www.netflix.com/browse',
    loginUrl: 'https://www.netflix.com/login',
    quickLinks: [
      { label: 'TV Shows', url: 'https://www.netflix.com/browse/genre/83' },
      { label: 'Movies', url: 'https://www.netflix.com/browse/genre/34399' },
      { label: 'New & Popular', url: 'https://www.netflix.com/latest' },
    ],
  },
  primevideo: {
    desktopUrl: 'https://www.primevideo.com/',
    loginUrl: 'https://www.primevideo.com/auth-redirect',
    quickLinks: [
      { label: 'Movies', url: 'https://www.primevideo.com/movie' },
      { label: 'TV Shows', url: 'https://www.primevideo.com/tv' },
      { label: 'Live TV', url: 'https://www.primevideo.com/livetv' },
    ],
  },
  sonyliv: {
    desktopUrl: 'https://www.sonyliv.com/',
    loginUrl: 'https://www.sonyliv.com/signin',
    quickLinks: [
      { label: 'Live Sports', url: 'https://www.sonyliv.com/sports' },
      { label: 'Originals', url: 'https://www.sonyliv.com/originals' },
      { label: 'TV Shows', url: 'https://www.sonyliv.com/shows' },
    ],
  },
  zee5: {
    desktopUrl: 'https://www.zee5.com/',
    loginUrl: 'https://www.zee5.com/signin',
    quickLinks: [
      { label: 'Movies', url: 'https://www.zee5.com/movies' },
      { label: 'Web Series', url: 'https://www.zee5.com/web-series' },
      { label: 'Live TV', url: 'https://www.zee5.com/live-tv' },
    ],
  },
  mxplayer: {
    desktopUrl: 'https://www.mxplayer.in/',
    loginUrl: 'https://www.mxplayer.in/',
    quickLinks: [
      { label: 'Web Shows', url: 'https://www.mxplayer.in/web-series' },
      { label: 'Movies', url: 'https://www.mxplayer.in/movies' },
    ],
  },
  // Online Music Platforms
  spotify: {
    desktopUrl: 'https://open.spotify.com/',
    loginUrl: 'https://accounts.spotify.com/en/login',
    quickLinks: [
      { label: 'Search Music', url: 'https://open.spotify.com/search' },
      { label: 'Your Library', url: 'https://open.spotify.com/collection/tracks' },
    ],
  },
  ytmusic: {
    desktopUrl: 'https://music.youtube.com/',
    loginUrl: 'https://accounts.google.com/ServiceLogin?service=youtube&continue=https://music.youtube.com/',
    quickLinks: [
      { label: 'Explore Charts', url: 'https://music.youtube.com/explore' },
      { label: 'Your Library', url: 'https://music.youtube.com/library' },
    ],
  },
  jiosaavn: {
    desktopUrl: 'https://www.jiosaavn.com/',
    loginUrl: 'https://www.jiosaavn.com/login',
    quickLinks: [
      { label: 'Top Charts', url: 'https://www.jiosaavn.com/charts' },
      { label: 'New Releases', url: 'https://www.jiosaavn.com/new-releases' },
    ],
  },
  gaana: {
    desktopUrl: 'https://gaana.com/',
    loginUrl: 'https://gaana.com/',
    quickLinks: [
      { label: 'Trending Songs', url: 'https://gaana.com/songs' },
      { label: 'Top Playlists', url: 'https://gaana.com/playlist' },
    ],
  },
  applemusic: {
    desktopUrl: 'https://music.apple.com/',
    loginUrl: 'https://music.apple.com/in/home',
    quickLinks: [
      { label: 'Browse', url: 'https://music.apple.com/in/browse' },
      { label: 'Radio', url: 'https://music.apple.com/in/radio' },
    ],
  },
  amazonmusic: {
    desktopUrl: 'https://music.amazon.in/',
    loginUrl: 'https://music.amazon.in/',
    quickLinks: [
      { label: 'Explore', url: 'https://music.amazon.in/explore' },
    ],
  },
  wynkmusic: {
    desktopUrl: 'https://wynk.in/music',
    loginUrl: 'https://wynk.in/music',
    quickLinks: [
      { label: 'Top Charts', url: 'https://wynk.in/music/list/top-charts' },
    ],
  },
  soundcloud: {
    desktopUrl: 'https://soundcloud.com/discover',
    loginUrl: 'https://soundcloud.com/signin',
    quickLinks: [
      { label: 'Trending', url: 'https://soundcloud.com/charts/top' },
    ],
  },
};

function sanitizeExternalHttpUrl(raw: string): string {
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    // fallback below
  }
  return 'https://www.google.com';
}

function resolveOfficialLinks(app: HubAppItem): OfficialPlatformLinks {
  const mapped = OFFICIAL_PLATFORM_LINKS[app.id];
  if (mapped) return mapped;
  const safeBase = sanitizeExternalHttpUrl(app.url);
  return {
    desktopUrl: safeBase,
    loginUrl: safeBase,
    quickLinks: [],
  };
}

interface OfficialDesktopPortalProps {
  app: HubAppItem;
  variant: 'ott' | 'music';
  backLabel: string;
  onBackToWheel: () => void;
  onBackHome: () => void;
  onToast: (msg: string) => void;
}

/**
 * 100% Real Official Desktop Web Launcher for S.OTT+ & S.Music+
 * Zero fake videos, zero fake audio tracks, zero "Install App" prompts, zero window.open calls.
 */
const OfficialDesktopPortal: React.FC<OfficialDesktopPortalProps> = ({
  app,
  variant,
  backLabel,
  onBackToWheel,
  onBackHome,
  onToast,
}) => {
  const links = useMemo(() => resolveOfficialLinks(app), [app]);
  const displayHost = useMemo(() => {
    try {
      return new URL(links.desktopUrl).hostname;
    } catch {
      return app.domain || app.url;
    }
  }, [links.desktopUrl, app.domain, app.url]);

  return (
    <div
      data-testid={variant === 'ott' ? 'ott-official-portal' : 'music-official-portal'}
      className="w-full h-full flex flex-col overflow-hidden text-white"
      style={{
        background:
          variant === 'ott'
            ? `radial-gradient(ellipse 85% 75% at 50% 18%, ${app.color}cc 0%, #1d1a46 58%, #0f1029 100%)`
            : `radial-gradient(ellipse 85% 75% at 50% 18%, ${app.color}cc 0%, #0e3744 58%, #091f2e 100%)`,
      }}
    >
      {/* Clean Header */}
      <div className="flex items-center justify-between gap-2 px-3 pt-[calc(env(safe-area-inset-top,0px)+8px)] pb-2.5 shrink-0 border-b border-white/15">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToWheel}
            className="crystal-home-pill h-10 px-3.5 rounded-full flex items-center gap-1 text-xs font-black text-white cursor-pointer shrink-0 active:scale-95"
          >
            <ChevronLeft className="w-4 h-4 -ml-0.5" />
            <span>{backLabel}</span>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <PlatformBrandMedallion item={app} size={38} variant={variant} />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-black tracking-tight truncate">
                {app.name}
              </div>
              <div className="text-[10.5px] text-white/80 font-semibold truncate">
                Official Desktop Web · {displayHost}
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackHome}
          aria-label="Home"
          className="flex crystal-home-pill h-9 sm:h-10 px-3 rounded-full items-center justify-center gap-1.5 text-xs font-black text-white cursor-pointer active:scale-95 shrink-0"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Home</span>
        </button>
      </div>

      {/* Main Centered Official Launch Stage */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-6 flex items-center justify-center no-scrollbar">
        <div className="w-full max-w-xl crystal-glass rounded-[30px] p-5 sm:p-7 border border-white/35 shadow-2xl flex flex-col items-center text-center gap-5">
          <PlatformBrandMedallion item={app} size={112} variant={variant} />

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/30 text-[10.5px] font-black uppercase tracking-wider text-amber-200">
              <Monitor className="w-3.5 h-3.5" />
              <span>Official Desktop Web Link · No App Install Required</span>
            </div>
            <h1
              className="text-2xl sm:text-3xl font-black tracking-tight text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {app.name}
            </h1>
            <p className="text-xs sm:text-sm text-white/85 font-semibold max-w-md mx-auto">
              {app.tag}. Open the real official {app.name} website directly in full browser desktop mode with your own account login.
            </p>
          </div>

          {/* Official Direct Launch & Login CTAs */}
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <a
              href={links.desktopUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="official-platform-launch-link"
              onClick={() => onToast(`Opening official ${app.name} website`)}
              className="crystal-poly-btn h-12 px-5 rounded-full flex items-center justify-center gap-2 text-xs sm:text-sm font-black text-white shadow-xl transition active:scale-95"
              style={{
                background: `linear-gradient(120deg, ${app.color}, ${app.accent2})`,
              }}
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span>Open Official {app.name}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-90" />
            </a>

            <a
              href={links.loginUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="official-platform-login-link"
              onClick={() => onToast(`Opening official ${app.name} Sign In`)}
              className="crystal-orb h-12 px-5 rounded-full flex items-center justify-center gap-2 text-xs sm:text-sm font-black text-white border border-white/45 transition active:scale-95"
            >
              <LogIn className="w-4 h-4 shrink-0 text-amber-200" />
              <span>Official Sign In / Account</span>
            </a>
          </div>

          {/* Quick Official Section Shortcuts */}
          {links.quickLinks.length > 0 && (
            <div className="w-full pt-2 border-t border-white/15 space-y-2">
              <div className="text-[10.5px] font-black uppercase tracking-wider text-white/75">
                Direct Official Sections on {displayHost}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {links.quickLinks.map((ql) => (
                  <a
                    key={ql.url}
                    href={ql.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-4 rounded-full bg-white/12 hover:bg-white/22 border border-white/30 text-xs font-extrabold text-white inline-flex items-center gap-1.5 transition"
                  >
                    <span>{ql.label}</span>
                    <ExternalLink className="w-3 h-3 opacity-80" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Desktop Mode Tip */}
          <div className="w-full rounded-2xl bg-black/25 border border-white/15 px-3.5 py-2.5 flex items-center justify-center gap-2 text-[11px] font-semibold text-white/80">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>
              Direct official link to <strong>{displayHost}</strong> — zero fake videos, zero third-party proxies. Opens natively in full Windows desktop mode with your own account.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

interface NativeOttAppViewProps {
  app: HubAppItem;
  onBackToWheel: () => void;
  onBackHome: () => void;
  onToast: (msg: string) => void;
}

export const NativeOttAppView: React.FC<NativeOttAppViewProps> = ({
  app,
  onBackToWheel,
  onBackHome,
  onToast,
}) => (
  <OfficialDesktopPortal
    app={app}
    variant="ott"
    backLabel="S.OTT"
    onBackToWheel={onBackToWheel}
    onBackHome={onBackHome}
    onToast={onToast}
  />
);

interface NativeMusicAppViewProps {
  app: HubAppItem;
  activeStation: RadioStation;
  isRadioPlaying: boolean;
  activeYtVideo: YouTubeVideoItem | null;
  onSelectStation: (st: RadioStation) => void;
  onToggleRadioPlay: () => void;
  onPlayYtVideo: (video: YouTubeVideoItem, queue: YouTubeVideoItem[], display?: PlayerDisplayMode) => void;
  onBackToWheel: () => void;
  onBackHome: () => void;
  onToast: (msg: string) => void;
}

export const NativeMusicAppView: React.FC<NativeMusicAppViewProps> = ({
  app,
  onBackToWheel,
  onBackHome,
  onToast,
}) => (
  <OfficialDesktopPortal
    app={app}
    variant="music"
    backLabel="S.MUSIC"
    onBackToWheel={onBackToWheel}
    onBackHome={onBackHome}
    onToast={onToast}
  />
);

// Re-export icons used for quick reference
export { Film, Music, Tv };
