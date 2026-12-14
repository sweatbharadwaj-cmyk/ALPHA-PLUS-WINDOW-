import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { HubAppItem } from '../data/stvCatalog';
import iconYtMusicV4 from '../assets/images/ytmusic_emblem_v4_1797073835061.jpg';
import { computeWheelMetrics, computeWheelSlot } from '../utils/wheelGeometry';
import { CrystalStarGlints } from './CrystalStarGlints';

interface PlatformWheel3DProps {
  items: HubAppItem[];
  variant: 'ott' | 'music' | 'radio' | 'message';
  selectedIndex: number;
  onSelect: (index: number) => void;
  onLaunch: (item: HubAppItem) => void;
  portrait: boolean;
  disabled?: boolean;
  /** When true, clicking the centered orb opens item.url directly in a new tab via native <a> (zero intermediate screen) */
  directLinkOnCenter?: boolean;
  /** When true, hides left/right arrow buttons (scroll/drag/click still work smoothly) */
  hideArrows?: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function mod(i: number, n: number): number {
  return ((i % n) + n) % n;
}

/**
 * Official Razor-Sharp Vector SVG Marks (cdn.simpleicons.org) — ZERO blurry favicons, ZERO square boxes!
 * Any brand not present on SimpleIcons renders a bespoke 100% circular 4K-sharp inline vector SVG emblem below.
 */
const OFFICIAL_LOGO_URLS: Record<string, string> = {
  // Global & Famous OTTs (Infinite-resolution crisp SVG vectors)
  netflix: 'https://cdn.simpleicons.org/netflix/E50914',
  hulu: 'https://cdn.simpleicons.org/hulu/1CE783',
  bilibili: 'https://cdn.simpleicons.org/bilibili/00A1D6',
  crunchyroll: 'https://cdn.simpleicons.org/crunchyroll/F47521',
  appletv: 'https://cdn.simpleicons.org/appletv/FFFFFF',
  paramount: 'https://cdn.simpleicons.org/paramountplus/0064FF',
  mubi: 'https://cdn.simpleicons.org/mubi/FFFFFF',
  hbomax: 'https://cdn.simpleicons.org/hbo/FFFFFF',
  // Online Music OTTs (Infinite-resolution crisp SVG vectors)
  spotify: 'https://cdn.simpleicons.org/spotify/1DB954',
  applemusic: 'https://cdn.simpleicons.org/applemusic/FA243C',
  soundcloud: 'https://cdn.simpleicons.org/soundcloud/FF5500',
  audiomack: 'https://cdn.simpleicons.org/audiomack/FFA200',
  tidal: 'https://cdn.simpleicons.org/tidal/FFFFFF',
  // Message+ All-India & World Messaging, Social & Mail (Infinite-resolution crisp SVG vectors)
  whatsapp: 'https://cdn.simpleicons.org/whatsapp/25D366',
  telegram: 'https://cdn.simpleicons.org/telegram/26A5E4',
  discord: 'https://cdn.simpleicons.org/discord/5865F2',
  messenger: 'https://cdn.simpleicons.org/messenger/00B2FF',
  snapchat: 'https://cdn.simpleicons.org/snapchat/FFFC00',
  'google-messages': 'https://cdn.simpleicons.org/googlemessages/1A73E8',
  'google-chat': 'https://cdn.simpleicons.org/googlechat/00AC47',
  zoom: 'https://cdn.simpleicons.org/zoom/0B5CFF',
  wechat: 'https://cdn.simpleicons.org/wechat/07C160',
  line: 'https://cdn.simpleicons.org/line/00C300',
  viber: 'https://cdn.simpleicons.org/viber/7360F2',
  element: 'https://cdn.simpleicons.org/element/0DBD8B',
  instagram: 'https://cdn.simpleicons.org/instagram/E4405F',
  facebook: 'https://cdn.simpleicons.org/facebook/0866FF',
  'x-twitter': 'https://cdn.simpleicons.org/x/FFFFFF',
  threads: 'https://cdn.simpleicons.org/threads/FFFFFF',
  reddit: 'https://cdn.simpleicons.org/reddit/FF4500',
  pinterest: 'https://cdn.simpleicons.org/pinterest/BD081C',
  bluesky: 'https://cdn.simpleicons.org/bluesky/0285FF',
  quora: 'https://cdn.simpleicons.org/quora/B92B27',
  gmail: 'https://cdn.simpleicons.org/gmail/EA4335',
  protonmail: 'https://cdn.simpleicons.org/protonmail/6D4AFF',
  notion: 'https://cdn.simpleicons.org/notion/FFFFFF',
  slack: 'https://cdn.simpleicons.org/slack/E01E5A',
  zoho: 'https://cdn.simpleicons.org/zoho/F59E0B',
  'zoho-mail': 'https://cdn.simpleicons.org/zoho/F59E0B',
};

const SIMPLE_ICON_DARK_BACKING = new Set([
  'netflix',
  'hulu',
  'bilibili',
  'crunchyroll',
  'appletv',
  'paramount',
  'mubi',
  'spotify',
  'applemusic',
  'soundcloud',
  'audiomack',
  'tidal',
]);

/**
 * Pure 100% Clear Optical Crystal Glass Sphere Chamber ("Sheesha" Finish)
 * ZERO opaque brass/gold coin rings — razor-sharp optical glass lens with delicate specular rim
 * so vector brand logos float cleanly inside crystal-clear glass.
 */
const GoldenMedallionFrame: React.FC<{
  size: number;
  accentColor: string;
  innerBg?: string;
  children: React.ReactNode;
}> = ({ size, accentColor, innerBg, children }) => {
  const bezelPad = Math.max(2, Math.round(size * 0.032));

  return (
    <div
      data-crystal-sphere-frame="true"
      style={{
        width: size,
        height: size,
        padding: bezelPad,
        background: `conic-gradient(from 210deg, rgba(255,255,255,0.92) 0deg, ${accentColor}cc 82deg, rgba(255,255,255,0.45) 172deg, rgba(255,255,255,0.94) 264deg, ${accentColor}bb 324deg, rgba(255,255,255,0.92) 360deg)`,
        boxShadow: `0 16px 32px -10px rgba(0,0,0,0.52), 0 0 18px -4px ${accentColor}66, inset 0 1px 2px rgba(255,255,255,0.92)`,
      }}
      className="relative rounded-full overflow-hidden shrink-0 pointer-events-none select-none flex items-center justify-center"
    >
      {/* Recessed Pure Transparent Optical Glass Lens Chamber */}
      <div
        className="relative w-full h-full rounded-full overflow-hidden flex items-center justify-center"
        style={{
          background:
            innerBg ||
            'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.14) 0%, rgba(10,16,38,0.28) 58%, rgba(4,8,22,0.48) 100%)',
          backdropFilter: 'blur(14px) saturate(165%)',
          WebkitBackdropFilter: 'blur(14px) saturate(165%)',
          boxShadow:
            'inset 0 1.5px 4px rgba(255, 255, 255, 0.56), inset 0 -3px 8px rgba(0, 0, 0, 0.34)',
        }}
      >
        {children}

        {/* Razor-Thin Curved Optical Glass Rim Reflection (Zero Milky Fog) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-[2%] left-[18%] right-[18%] h-[16%] rounded-full z-20"
          style={{
            background:
              'radial-gradient(ellipse 64% 78% at 50% 8%, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.08) 58%, rgba(255,255,255,0) 100%)',
          }}
        />
      </div>
    </div>
  );
};

/**
 * Official Real Brand Logo + 3D Brushed-Gold Circular Watch-Bezel Medallion
 * Loads genuine official logos for all 30 OTTs and Music platforms, framed identically to the
 * Home 3D Wheel golden medallions.
 */
export const PlatformBrandMedallion: React.FC<{
  item: HubAppItem;
  size: number;
  variant?: 'ott' | 'music' | 'radio' | 'message';
}> = ({ item, size, variant = 'ott' }) => {
  const uid = `med_${item.id}_${size}`;
  const primaryOfficialUrl = OFFICIAL_LOGO_URLS[item.id] || null;
  const [svgFailed, setSvgFailed] = useState(false);

  useEffect(() => {
    setSvgFailed(false);
  }, [item.id, primaryOfficialUrl]);

  // Bespoke luxury vinyl emblem for YT Music inside brushed-gold circular watch bezel
  if (item.id === 'ytmusic') {
    return (
      <GoldenMedallionFrame size={size} accentColor={item.color} innerBg="#1a0b1d">
        <img
          src={iconYtMusicV4}
          alt={item.name}
          draggable={false}
          className="w-full h-full object-cover scale-[1.12] rounded-full select-none pointer-events-none"
        />
      </GoldenMedallionFrame>
    );
  }

  // Bespoke Razor-Sharp 100% Circular Vector Emblems for Flagship Indian & Global OTTs (ZERO blurry favicons, ZERO squares!)
  if (item.id === 'jiohotstar') {
    return (
      <GoldenMedallionFrame
        size={size}
        accentColor="#ec4899"
        innerBg="radial-gradient(circle at 26% 24%, #38bdf8 0%, #4f46e5 44%, #ec4899 88%, #9d174d 100%)"
      >
        <svg viewBox="0 0 120 120" className="w-full h-full relative z-10" aria-label="JioHotstar">
          <defs>
            <linearGradient id={`${uid}_hs`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="65%" stopColor="#fef9c3" />
              <stop offset="100%" stopColor="#fbcfe8" />
            </linearGradient>
          </defs>
          {/* Crisp 8-point JioHotstar Infinity Starburst */}
          <path
            d="M60 18 L66.5 47 L93 33 L73 57 L102 60 L73 63 L93 87 L66.5 73 L60 102 L53.5 73 L27 87 L47 63 L18 60 L47 57 L27 33 L53.5 47 Z"
            fill={`url(#${uid}_hs)`}
            filter="drop-shadow(0 3px 8px rgba(15,23,42,0.45))"
          />
          <circle cx="60" cy="60" r="8" fill="#ffffff" />
        </svg>
      </GoldenMedallionFrame>
    );
  }

  if (item.id === 'primevideo') {
    return (
      <GoldenMedallionFrame
        size={size}
        accentColor="#00a8e1"
        innerBg="radial-gradient(circle at 30% 24%, #38bdf8 0%, #0284c7 52%, #0c4a6e 100%)"
      >
        <svg viewBox="0 0 120 120" className="w-full h-full relative z-10" aria-label="Prime Video">
          <text
            x="60"
            y="58"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="var(--font-display)"
            fontWeight="800"
            fontSize="24"
            letterSpacing="-0.5"
          >
            prime
          </text>
          <path
            d="M28 70 Q60 92 92 70"
            fill="none"
            stroke="#fde047"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M84 65 L95 69 L88 79"
            fill="none"
            stroke="#fde047"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </GoldenMedallionFrame>
    );
  }

  if (item.id === 'disneyplus') {
    return (
      <GoldenMedallionFrame
        size={size}
        accentColor="#1d4ed8"
        innerBg="radial-gradient(circle at 30% 22%, #3b82f6 0%, #1e3a8a 56%, #0f172a 100%)"
      >
        <svg viewBox="0 0 120 120" className="w-full h-full relative z-10" aria-label="Disney+">
          <path
            d="M22 52 Q60 16 98 50"
            fill="none"
            stroke="#7dd3fc"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <text
            x="56"
            y="72"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="var(--font-display)"
            fontWeight="800"
            fontSize="22"
          >
            Disney
          </text>
          <text
            x="96"
            y="70"
            textAnchor="middle"
            fill="#38bdf8"
            fontFamily="var(--font-display)"
            fontWeight="800"
            fontSize="24"
          >
            +
          </text>
        </svg>
      </GoldenMedallionFrame>
    );
  }

  if (item.id === 'sonyliv') {
    return (
      <GoldenMedallionFrame
        size={size}
        accentColor="#a855f7"
        innerBg="radial-gradient(circle at 28% 24%, #6d28d9 0%, #31105c 58%, #0f0728 100%)"
      >
        <svg viewBox="0 0 120 120" className="w-full h-full relative z-10" aria-label="Sony LIV">
          <defs>
            <linearGradient id={`${uid}_liv`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="50%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
          </defs>
          <text
            x="60"
            y="49"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="var(--font-display)"
            fontWeight="700"
            fontSize="16"
            letterSpacing="2.5"
          >
            SONY
          </text>
          <text
            x="60"
            y="84"
            textAnchor="middle"
            fill={`url(#${uid}_liv)`}
            fontFamily="var(--font-display)"
            fontWeight="900"
            fontSize="34"
            letterSpacing="1"
          >
            LIV
          </text>
        </svg>
      </GoldenMedallionFrame>
    );
  }

  if (item.id === 'zee5') {
    return (
      <GoldenMedallionFrame
        size={size}
        accentColor="#a855f7"
        innerBg="radial-gradient(circle at 30% 24%, #4c1d95 0%, #1e1b4b 58%, #09061a 100%)"
      >
        <svg viewBox="0 0 120 120" className="w-full h-full relative z-10" aria-label="ZEE5">
          <circle
            cx="60"
            cy="60"
            r="42"
            fill="none"
            stroke="#f472b6"
            strokeWidth="3.5"
            strokeDasharray="190 48"
            strokeLinecap="round"
          />
          <text
            x="60"
            y="69"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="var(--font-display)"
            fontWeight="800"
            fontSize="27"
            letterSpacing="1"
          >
            ZEE5
          </text>
        </svg>
      </GoldenMedallionFrame>
    );
  }

  if (item.id === 'mxplayer') {
    return (
      <GoldenMedallionFrame
        size={size}
        accentColor="#2563eb"
        innerBg="radial-gradient(circle at 28% 24%, #60a5fa 0%, #2563eb 52%, #1e3a8a 100%)"
      >
        <svg viewBox="0 0 120 120" className="w-full h-full relative z-10" aria-label="MX Player">
          <circle cx="60" cy="60" r="38" fill="rgba(255,255,255,0.16)" stroke="#ffffff" strokeWidth="3" />
          <polygon points="50,41 84,60 50,79" fill="#ffffff" />
        </svg>
      </GoldenMedallionFrame>
    );
  }

  // Crisp Official Infinite-Resolution Vector SVG from SimpleIcons inside pure clear optical glass
  if (primaryOfficialUrl && !svgFailed) {
    const chamberBg = `radial-gradient(circle at 32% 24%, rgba(255, 255, 255, 0.16) 0%, ${item.color}1e 48%, rgba(6, 10, 28, 0.44) 100%)`;

    return (
      <GoldenMedallionFrame size={size} accentColor={item.color} innerBg={chamberBg}>
        <img
          src={primaryOfficialUrl}
          alt={item.name}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setSvgFailed(true)}
          style={{
            width: '60%',
            height: '60%',
            objectFit: 'contain',
            filter: `drop-shadow(0 2px 6px rgba(0,0,0,0.48)) drop-shadow(0 0 8px ${item.color}66)`,
          }}
          className="relative z-10 select-none pointer-events-none"
        />
      </GoldenMedallionFrame>
    );
  }

  // Fallback Crisp Bespoke 3D Vector Medallion (inside matching brushed-gold watch bezel!)
  const renderBrandVector = () => {
    if (variant === 'radio' || item.isAudioChannel) {
      const subBadge =
        item.region === 'News'
          ? 'NEWS AUDIO'
          : item.isAudioChannel
          ? 'MUSIC AUDIO'
          : 'LIVE FM';
      return (
        <g>
          {/* Acoustic Broadcast Waves */}
          <path
            d="M46 72c-14 16-14 40 0 56M154 72c14 16 14 40 0 56"
            fill="none"
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <path
            d="M60 82c-8 10-8 26 0 36M140 82c8 10 8 26 0 36"
            fill="none"
            stroke="#fde047"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <text
            x="100"
            y="98"
            textAnchor="middle"
            fill="#ffffff"
            fontSize={item.monogram.length > 6 ? '19' : item.monogram.length > 4 ? '23' : '29'}
            fontWeight="900"
            letterSpacing="0.8"
          >
            {item.monogram}
          </text>
          <text
            x="100"
            y="126"
            textAnchor="middle"
            fill="#fef08a"
            fontSize="14.5"
            fontWeight="800"
            letterSpacing="1.8"
          >
            {subBadge}
          </text>
        </g>
      );
    }

    switch (item.id) {
      case 'primevideo':
        return (
          <g>
            <text
              x="100"
              y="88"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="36"
              fontWeight="900"
              letterSpacing="0.5"
            >
              prime
            </text>
            <text
              x="100"
              y="114"
              textAnchor="middle"
              fill="#e0f2fe"
              fontSize="21"
              fontWeight="800"
              letterSpacing="2.5"
            >
              VIDEO
            </text>
            <path
              d="M52 132 Q100 158 148 130"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <path
              d="M137 124 L151 130 L142 142"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      case 'jiohotstar':
        return (
          <g>
            {/* Signature Radiant 4-Point JioHotstar Star Emblem */}
            <path
              d="M100 32 C104 68 114 78 150 82 C114 86 104 96 100 132 C96 96 86 86 50 82 C86 78 96 68 100 32 Z"
              fill="#ffffff"
              opacity="0.98"
            />
            <path
              d="M100 48 C102.5 72 108 77.5 132 82 C108 86.5 102.5 92 100 116 C97.5 92 92 86.5 68 82 C92 77.5 97.5 72 100 48 Z"
              fill="#fde047"
            />
            <circle cx="132" cy="54" r="5" fill="#f9a8d4" />
            <text
              x="100"
              y="156"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="24"
              fontWeight="900"
              letterSpacing="0.4"
            >
              JioHotstar
            </text>
          </g>
        );
      case 'sonyliv':
        return (
          <g>
            <rect
              x="44"
              y="56"
              width="112"
              height="84"
              rx="22"
              fill="rgba(15,23,42,0.42)"
              stroke="#ffffff"
              strokeWidth="4"
            />
            <text
              x="100"
              y="90"
              textAnchor="middle"
              fill="#fef08a"
              fontSize="19"
              fontWeight="800"
              letterSpacing="4"
            >
              SONY
            </text>
            <text
              x="100"
              y="126"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="38"
              fontWeight="900"
              letterSpacing="2"
            >
              LIV
            </text>
          </g>
        );
      case 'zee5':
        return (
          <g>
            <circle
              cx="100"
              cy="100"
              r="58"
              fill="rgba(15,23,42,0.34)"
              stroke="#f472b6"
              strokeWidth="6"
              strokeDasharray="240 42"
              strokeLinecap="round"
            />
            <circle
              cx="100"
              cy="100"
              r="49"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3"
              opacity="0.88"
            />
            <text x="100" y="114" textAnchor="middle" fill="#ffffff" fontSize="40" fontWeight="900" letterSpacing="1">
              ZEE5
            </text>
          </g>
        );
      case 'jiosaavn':
        return (
          <g>
            {/* Iconic JioSaavn Acoustic S-Wave Monogram */}
            <circle cx="100" cy="84" r="42" fill="rgba(15,23,42,0.30)" stroke="rgba(255,255,255,0.65)" strokeWidth="3" />
            <path
              d="M78 96 C78 72 100 62 116 68 C126 72 126 84 114 88 L88 94 C76 98 76 112 92 114 C108 116 122 106 122 94"
              fill="none"
              stroke="#ffffff"
              strokeWidth="9.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="100" cy="84" r="6" fill="#fde047" />
            <text
              x="100"
              y="154"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="24"
              fontWeight="900"
              letterSpacing="0.4"
            >
              JioSaavn
            </text>
          </g>
        );
      case 'gaana':
        return (
          <g>
            <circle cx="100" cy="86" r="34" fill="none" stroke="#ffffff" strokeWidth="10" />
            <path
              d="M134 86v26c0 16-14 26-34 26-14 0-24-5-30-12"
              fill="none"
              stroke="#ffffff"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <circle cx="100" cy="86" r="10" fill="#fde047" />
            <text x="100" y="164" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="900" letterSpacing="1">
              gaana
            </text>
          </g>
        );
      case 'mxplayer':
        return (
          <g>
            <circle cx="100" cy="88" r="40" fill="rgba(255,255,255,0.20)" stroke="#ffffff" strokeWidth="5.5" />
            <polygon points="88,68 124,88 88,108" fill="#ffffff" />
            <text x="100" y="154" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="900" letterSpacing="1">
              MX PLAYER
            </text>
          </g>
        );
      case 'amazonmusic':
        return (
          <g>
            <text x="100" y="96" textAnchor="middle" fill="#ffffff" fontSize="34" fontWeight="900" letterSpacing="0.5">
              music
            </text>
            <path
              d="M58 112 Q100 138 142 112"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M132 106 L146 112 L138 124"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text x="100" y="154" textAnchor="middle" fill="#e0f2fe" fontSize="18" fontWeight="800" letterSpacing="2">
              AMAZON
            </text>
          </g>
        );
      case 'wynkmusic':
        return (
          <g>
            <path
              d="M54 72l17 48 21-34 21 34 17-48"
              fill="none"
              stroke="#ffffff"
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text x="100" y="152" textAnchor="middle" fill="#fef08a" fontSize="24" fontWeight="900" letterSpacing="2">
              WYNK
            </text>
          </g>
        );
      case 'saregama':
        return (
          <g>
            <circle cx="100" cy="86" r="38" fill="rgba(15,23,42,0.34)" stroke="#fef08a" strokeWidth="4.5" />
            <circle cx="100" cy="86" r="11" fill="#ffffff" />
            <circle cx="100" cy="86" r="4" fill="#b45309" />
            <text x="100" y="152" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="900" letterSpacing="1">
              SAREGAMA
            </text>
          </g>
        );
      case 'radiomirchi':
        return (
          <g>
            <text x="100" y="96" textAnchor="middle" fill="#ffffff" fontSize="40" fontWeight="900">
              98.3
            </text>
            <text x="100" y="128" textAnchor="middle" fill="#fde047" fontSize="22" fontWeight="900" letterSpacing="2">
              MIRCHI
            </text>
          </g>
        );
      case 'allindiaradio':
        return (
          <g>
            <path
              d="M52 72c-12 14-12 36 0 50M148 72c12 14 12 36 0 50"
              fill="none"
              stroke="#fde047"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <text x="100" y="106" textAnchor="middle" fill="#ffffff" fontSize="42" fontWeight="900" letterSpacing="2">
              AIR
            </text>
            <text x="100" y="136" textAnchor="middle" fill="#bae6fd" fontSize="15" fontWeight="800" letterSpacing="2">
              AKASHVANI
            </text>
          </g>
        );
      case 'sunnxt':
        return (
          <g>
            <circle cx="100" cy="82" r="24" fill="#fde047" />
            <path
              d="M100 44v10M100 110v10M62 82h10M128 82h10M73 55l7 7M120 102l7 7M127 55l-7 7M80 102l-7 7"
              stroke="#ffffff"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <text x="100" y="152" textAnchor="middle" fill="#ffffff" fontSize="24" fontWeight="900" letterSpacing="1.5">
              SUN NXT
            </text>
          </g>
        );
      case 'disneyplus':
        return (
          <g>
            <path
              d="M52 76 Q100 42 148 78"
              fill="none"
              stroke="#7dd3fc"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <text x="100" y="116" textAnchor="middle" fill="#ffffff" fontSize="38" fontWeight="900">
              Disney+
            </text>
          </g>
        );
      default: {
        const len = item.monogram.length;
        const fz = len >= 4 ? 34 : len === 3 ? 42 : 52;
        return (
          <g>
            <circle
              cx="100"
              cy="100"
              r="56"
              fill="none"
              stroke="rgba(255,255,255,0.34)"
              strokeWidth="3.5"
              strokeDasharray="10 8"
            />
            <text
              x="100"
              y="115"
              textAnchor="middle"
              fill="#ffffff"
              fontSize={fz}
              fontWeight="900"
              letterSpacing="1"
            >
              {item.monogram}
            </text>
          </g>
        );
      }
    }
  };

  return (
    <GoldenMedallionFrame size={size} accentColor={item.color}>
      <svg
        width="100%"
        height="100%"
        viewBox="12 12 176 176"
        className="select-none pointer-events-none"
      >
        <defs>
          <radialGradient id={`${uid}_bg`} cx="32%" cy="24%" r="78%">
            <stop offset="0%" stopColor={item.accent2} />
            <stop offset="48%" stopColor={item.color} />
            <stop offset="100%" stopColor="#14183a" />
          </radialGradient>
        </defs>

        <circle cx="100" cy="100" r="92" fill={`url(#${uid}_bg)`} />
        <circle cx="100" cy="100" r="78" fill="none" stroke="rgba(254, 240, 185, 0.36)" strokeWidth="1.6" />
        <g>{renderBrandVector()}</g>
      </svg>
    </GoldenMedallionFrame>
  );
};

/**
 * S.OTT, S.MUSIC & RADIO Dedicated 360° 3D Open-Wing Neon-Crystal Wheel
 * - Exact mirrored open-wing tilt (`rotY = +sign * turnDeg`) and non-overlapping spacing
 *   so EVERY pill up to the outermost wing is clearly readable!
 * - Ultra-clean floating title + 1-line subtitle (ZERO clutter chips/counters!)
 * - Freezes completely when `disabled={true}` (while corner Settings modal is open)
 */
export const PlatformWheel3D: React.FC<PlatformWheel3DProps> = ({
  items,
  variant,
  selectedIndex,
  onSelect,
  onLaunch,
  portrait,
  disabled = false,
  directLinkOnCenter = false,
  hideArrows = false,
}) => {
  const n = items.length;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stage, setStage] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? Math.round(window.innerHeight * 0.72) : 540,
  }));

  const posRef = useRef<number>(selectedIndex);
  const targetRef = useRef<number>(selectedIndex);
  const velRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const lastReportedSelRef = useRef<number>(selectedIndex);

  const [renderPos, setRenderPos] = useState<number>(selectedIndex);
  const [renderVel, setRenderVel] = useState<number>(0);

  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const downXRef = useRef(0);
  const dragStartPosRef = useRef(0);
  const dragMovedRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const velocitySamplesRef = useRef<{ x: number; t: number }[]>([]);
  const wheelAccumRef = useRef(0);
  const wheelLockUntilRef = useRef(0);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStage({ w: rect.width, h: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Reset wheel cleanly when filter list changes
  useEffect(() => {
    if (n === 0) return;
    const safeIdx = clamp(selectedIndex, 0, n - 1);
    posRef.current = safeIdx;
    targetRef.current = safeIdx;
    velRef.current = 0;
    lastReportedSelRef.current = safeIdx;
    setRenderPos(safeIdx);
    setRenderVel(0);
  }, [n]);

  const reportSelection = (rawTarget: number) => {
    if (n <= 0) return;
    const idx = mod(Math.round(rawTarget), n);
    if (idx !== lastReportedSelRef.current) {
      lastReportedSelRef.current = idx;
      onSelect(idx);
    }
  };

  const kickSpring = () => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = 0;

    const tick = (now: number) => {
      if (draggingRef.current) {
        lastTimeRef.current = now;
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      const dt =
        lastTimeRef.current === 0
          ? 0.016
          : Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const k = 720;
      const c = 2 * Math.sqrt(k) * 0.95;
      const steps = Math.max(1, Math.ceil(dt / 0.008));
      const h = dt / steps;

      let p = posRef.current;
      let v = velRef.current;
      const t = targetRef.current;

      for (let i = 0; i < steps; i++) {
        const acc = k * (t - p) - c * v;
        v += acc * h;
        p += v * h;
      }

      posRef.current = p;
      velRef.current = v;

      if (Math.abs(t - p) < 0.0008 && Math.abs(v) < 0.012) {
        posRef.current = t;
        velRef.current = 0;
        rafRef.current = null;
        setRenderPos(t);
        setRenderVel(0);
      } else {
        setRenderPos(p);
        setRenderVel(v);
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (n <= 0) return;
    const cur = mod(Math.round(targetRef.current), n);
    if (selectedIndex !== cur) {
      let d = mod(selectedIndex - cur, n);
      if (d > n / 2) d -= n;
      targetRef.current += d;
      lastReportedSelRef.current = selectedIndex;
      kickSpring();
    }
  }, [selectedIndex, n]);

  const stepWheel = (dir: number) => {
    if (disabled || n <= 1) return;
    targetRef.current = Math.round(targetRef.current) + dir;
    if (targetRef.current - posRef.current > 2.6) posRef.current = targetRef.current - 2.6;
    if (posRef.current - targetRef.current > 2.6) posRef.current = targetRef.current + 2.6;
    reportSelection(targetRef.current);
    kickSpring();
  };

  const moveToIndex = (tileIdx: number) => {
    if (disabled || n <= 1) return;
    const cur = mod(Math.round(targetRef.current), n);
    let d = mod(tileIdx - cur, n);
    if (d > n / 2) d -= n;
    if (d === 0) return;
    targetRef.current = Math.round(targetRef.current) + d;
    reportSelection(targetRef.current);
    kickSpring();
  };

  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepWheel(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepWheel(-1);
      } else if (e.key === 'Enter' && n > 0) {
        e.preventDefault();
        const curIdx = mod(Math.round(targetRef.current), n);
        onLaunch(items[curIdx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [n, items, onLaunch, disabled]);

  if (n === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-white/80 text-sm font-bold">
        No matching items found
      </div>
    );
  }

  const metrics = computeWheelMetrics(stage.w, stage.h, portrait, variant === 'radio' ? 92 : portrait ? 42 : 44);
  const { orbSize, itemW, itemH, iconSize, wheelOffsetY, perCardPx, localPerspectivePx } = metrics;

  const handlePointerDown = (e: React.PointerEvent) => {
    if (disabled) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    draggingRef.current = true;
    pointerIdRef.current = e.pointerId;
    dragMovedRef.current = false;
    downXRef.current = e.clientX;
    dragStartPosRef.current = posRef.current;
    velocitySamplesRef.current = [{ x: e.clientX, t: performance.now() }];
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (disabled || !draggingRef.current || pointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - downXRef.current;
    if (!dragMovedRef.current && Math.abs(dx) < 10) return;

    if (!dragMovedRef.current) {
      dragMovedRef.current = true;
      downXRef.current = e.clientX;
      dragStartPosRef.current = posRef.current;
      velRef.current = 0;
      velocitySamplesRef.current = [{ x: e.clientX, t: performance.now() }];
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    const now = performance.now();
    const samples = velocitySamplesRef.current;
    samples.push({ x: e.clientX, t: now });
    while (samples.length > 6 && now - samples[0].t > 120) {
      samples.shift();
    }

    const nextPos = dragStartPosRef.current - (e.clientX - downXRef.current) / perCardPx;
    posRef.current = nextPos;
    targetRef.current = Math.round(nextPos);
    velRef.current = 0;
    reportSelection(targetRef.current);
    setRenderPos(nextPos);
    setRenderVel(0);
  };

  const finishDrag = (e?: React.PointerEvent) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;

    if (e && pointerIdRef.current === e.pointerId) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    pointerIdRef.current = null;

    if (dragMovedRef.current) {
      suppressClickUntilRef.current = performance.now() + 200;
      const samples = velocitySamplesRef.current;
      let fv = 0;
      if (samples.length >= 2) {
        const first = samples[0];
        const last = samples[samples.length - 1];
        const dtSec = (last.t - first.t) / 1000;
        if (dtSec > 0.008) {
          const pxPerSec = (last.x - first.x) / dtSec;
          fv = clamp(-pxPerSec / perCardPx, -18, 18);
        }
      }
      const fly = Math.abs(fv) > 1.2 ? fv * 0.28 : 0;
      targetRef.current = Math.round(posRef.current + fly);
      velRef.current = fv;
      reportSelection(targetRef.current);
      kickSpring();
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (disabled) return;
    const now = performance.now();
    if (now < wheelLockUntilRef.current) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    wheelAccumRef.current += delta;
    if (Math.abs(wheelAccumRef.current) >= 30) {
      const dir = wheelAccumRef.current > 0 ? 1 : -1;
      wheelAccumRef.current = 0;
      wheelLockUntilRef.current = now + 115;
      stepWheel(dir);
    }
  };

  const activeRoundedIdx = mod(Math.round(renderPos), n);
  const activeItem = items[activeRoundedIdx] || items[0];

  return (
    <div
      ref={stageRef}
      data-testid="platform-wheel-stage"
      className="relative isolate z-0 flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden touch-pan-y select-none cursor-grab active:cursor-grabbing"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onWheel={handleWheel}
    >
      {/* Dynamic Jewel Spotlight Halo Behind Active Center Crystal Orb (Matches Home Wheel!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-500"
        style={{
          top: `calc(50% + ${wheelOffsetY}px)`,
          width: Math.round(orbSize * 1.44),
          height: Math.round(orbSize * 1.44),
          background: `radial-gradient(circle, ${activeItem.color}44 0%, #fbbf2424 42%, transparent 72%)`,
          filter: 'blur(20px)',
        }}
      />

      {/* Grounded Luxury Stage Shadow Under Hero Crystal Sphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2"
        style={{
          top: `calc(50% + ${Math.round(orbSize * 0.37) + wheelOffsetY}px)`,
          width: Math.round(orbSize * 0.88),
          height: Math.round(orbSize * 0.088),
          background:
            'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.10) 55%, rgba(0,0,0,0) 80%)',
        }}
      />

      <div className="relative w-full h-full">
        {items.map((item, i) => {
          const slot = computeWheelSlot(i, renderPos, renderVel, n, metrics, stage.w, portrait);
          const a = slot.absOffset;

          // Render the 9 visible slots (-4..0..+4)
          if (a > 4.6) return null;

          const { zIndex, opacity, isCenter } = slot;
          const useDirectAnchor =
            directLinkOnCenter && isCenter && a < 0.35 && /^https?:\/\//i.test(item.url);

          const slotStyle: React.CSSProperties = {
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: itemW,
            height: itemH,
            marginLeft: -itemW / 2,
            marginTop: -itemH / 2 + wheelOffsetY,
            zIndex,
            opacity,
            transform:
              a < 0.001
                ? `perspective(${localPerspectivePx}px) scale(1)`
                : `translate3d(${slot.x.toFixed(2)}px, ${slot.y.toFixed(1)}px, ${slot.z}px) perspective(${localPerspectivePx}px) rotateX(${slot.rotX.toFixed(2)}deg) rotateY(${slot.rotY.toFixed(2)}deg) rotateZ(${slot.rotZ.toFixed(2)}deg) scale(${slot.scale.toFixed(4)})`,
            transformOrigin: 'center center',
          };

          const orbInner = (
            <div
              style={{
                width: orbSize,
                height: orbSize,
                boxShadow: isCenter
                  ? `0 24px 50px -14px rgba(0,0,0,0.48), 0 0 18px 0px ${item.color}e8, 0 0 38px -2px #fbbf24aa, inset 0 0 14px -2px ${item.color}88, inset 0 2.5px 4px rgba(255,255,255,0.96)`
                  : `0 14px 28px -12px rgba(0,0,0,0.36), 0 0 14px -1px ${item.color}cc, 0 0 24px -5px #f59e0b88, inset 0 0 10px -2px ${item.color}66, inset 0 1.5px 2px rgba(255,255,255,0.82)`,
              }}
              className={`relative rounded-full flex items-center justify-center shrink-0 ${
                isCenter ? 'crystal-sphere-orb-active' : 'crystal-sphere-orb'
              }`}
            >
              {/* Signature Outer Orbital Dashed Crystal Halo Ring */}
              {isCenter && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-2.5 rounded-full neon-ring-breathe"
                  style={{
                    border: '1.25px dashed rgba(255, 255, 255, 0.72)',
                    boxShadow: `0 0 22px -4px ${item.color}bb, 0 0 12px -4px ${item.accent2}88`,
                  }}
                />
              )}

              {/* Per-Platform Pure Clear Crystal Rim Band (Zero Opaque Gold!) */}
              <span
                aria-hidden="true"
                className={
                  isCenter
                    ? 'neon-crystal-ring neon-ring-breathe'
                    : 'neon-crystal-ring-side'
                }
                style={{
                  background: isCenter
                    ? `conic-gradient(from 205deg, rgba(255,255,255,0.96) 0deg, ${item.color} 72deg, rgba(255,255,255,0.88) 148deg, ${item.accent2} 225deg, rgba(255,255,255,0.96) 360deg)`
                    : `conic-gradient(from 165deg, rgba(255,255,255,0.88) 0deg, ${item.color}cc 92deg, rgba(255,255,255,0.55) 182deg, ${item.accent2}cc 274deg, rgba(255,255,255,0.88) 360deg)`,
                  filter: isCenter
                    ? `drop-shadow(0 0 8px ${item.color}dd) drop-shadow(0 0 14px ${item.accent2}88)`
                    : `drop-shadow(0 0 5px ${item.color}aa)`,
                }}
              />

              {/* Top & Bottom 4-Point Diamond Star Glints on EVERY Platform Orb */}
              <CrystalStarGlints
                variant="orb"
                accent={item.color}
                accent2="#fde047"
                orbSize={orbSize}
                isCenter={isCenter}
              />

              {/* 3D Sculpted Optical Crystal Glass Reflections */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full overflow-hidden"
              >
                <div
                  className="absolute rounded-full"
                  style={{
                    top: '1.2%',
                    left: '18%',
                    width: '64%',
                    height: '14%',
                    background:
                      'radial-gradient(ellipse 52% 62% at 50% 10%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.22) 56%, rgba(255,255,255,0) 100%)',
                  }}
                />
                <div
                  className="absolute rounded-full"
                  style={{
                    bottom: '1.2%',
                    left: '20%',
                    width: '60%',
                    height: '13%',
                    background:
                      'radial-gradient(ellipse 52% 58% at 50% 92%, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.08) 58%, rgba(255,255,255,0) 100%)',
                  }}
                />
                {isCenter && (
                  <div
                    className="luxury-center-sheen absolute -inset-y-6 w-[28%]"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.22) 50%, rgba(255,255,255,0) 100%)',
                    }}
                  />
                )}
              </div>

              {/* Dead-Center Official Real Brand Logo inside 3D Circular Crystal Medallion */}
              <div
                className={`relative z-10 flex items-center justify-center ${
                  isCenter ? 'transition-transform duration-300 ease-out hover:scale-[1.03]' : ''
                }`}
              >
                <PlatformBrandMedallion item={item} size={iconSize} variant={variant} />
              </div>
            </div>
          );

          if (useDirectAnchor) {
            return (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                draggable={false}
                data-wheel-slot="center"
                data-testid={`ott-direct-link-${item.id}`}
                onClick={(e) => {
                  if (disabled || performance.now() < suppressClickUntilRef.current) {
                    e.preventDefault();
                    return;
                  }
                  onLaunch(item);
                }}
                aria-label={`Open official ${item.name} website`}
                style={slotStyle}
                className="flex flex-col items-center justify-start text-white cursor-pointer focus-visible:outline-none will-change-transform no-underline"
              >
                {orbInner}
              </a>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              data-wheel-slot={isCenter ? 'center' : 'flank'}
              onClick={() => {
                if (disabled || performance.now() < suppressClickUntilRef.current) return;
                if (i === activeRoundedIdx && a < 0.35) {
                  onLaunch(item);
                } else {
                  moveToIndex(i);
                }
              }}
              aria-label={isCenter ? `Enter ${item.name}` : `Focus ${item.name}`}
              style={slotStyle}
              className="flex flex-col items-center justify-start text-white cursor-pointer focus-visible:outline-none will-change-transform"
            >
              {orbInner}
            </button>
          );
        })}
      </div>

      {/* Desktop Windows Mouse Left / Right Navigation Arrows (hidden when hideArrows=true) */}
      {!hideArrows && !portrait && !disabled && n > 1 && (
        <>
          <div
            style={{ top: `calc(50% + ${wheelOffsetY}px)` }}
            className="absolute left-3 sm:left-5 -translate-y-1/2 z-[160]"
          >
            <button
              type="button"
              data-testid="platform-wheel-prev"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                stepWheel(-1);
              }}
              aria-label="Previous app"
              title="Previous (Left Arrow)"
              className="w-11 h-11 rounded-full crystal-orb text-white/95 hover:text-white flex items-center justify-center cursor-pointer active:scale-95"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>
          <div
            style={{ top: `calc(50% + ${wheelOffsetY}px)` }}
            className="absolute right-3 sm:right-5 -translate-y-1/2 z-[160]"
          >
            <button
              type="button"
              data-testid="platform-wheel-next"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                stepWheel(1);
              }}
              aria-label="Next app"
              title="Next (Right Arrow)"
              className="w-11 h-11 rounded-full crystal-orb text-white/95 hover:text-white flex items-center justify-center cursor-pointer active:scale-95"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </>
      )}

      {/* Fixed-Width Sculpted 3D Clear Optical Glass Platform Pill (Matches Home Wheel!) */}
      <div
        data-testid="platform-wheel-fixed-pill"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-30 inline-flex items-center justify-center"
        style={{
          bottom: variant === 'radio' ? '54px' : portrait || stage.w < 540 ? '10px' : '14px',
          filter: `drop-shadow(0 14px 28px rgba(0,0,0,0.56)) drop-shadow(0 0 18px ${activeItem.color}66)`,
        }}
      >
        <div className="relative inline-flex items-center justify-center">
          <CrystalStarGlints variant="pill" accent={activeItem.color} accent2="#fde047" />

          <div
            data-testid="platform-wheel-pill-surface"
            className="relative w-[228px] sm:w-[282px] h-[44px] sm:h-[52px] px-6 flex items-center justify-center gap-3 overflow-hidden transition-all duration-300"
            style={{
              clipPath:
                'polygon(16px 0%, calc(100% - 16px) 0%, 100% 50%, calc(100% - 16px) 100%, 16px 100%, 0% 50%)',
              background: `linear-gradient(155deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 44%, rgba(6,10,28,0.32) 100%)`,
              backdropFilter: 'blur(20px) saturate(165%)',
              WebkitBackdropFilter: 'blur(20px) saturate(165%)',
              boxShadow: `inset 0 1.5px 2px rgba(255,255,255,0.86), inset 0 -2px 6px rgba(0,0,0,0.28)`,
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 top-[1px] h-[2px]"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.92) 50%, rgba(255,255,255,0) 100%)',
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 bottom-[1.5px] h-[1.5px]"
              style={{
                background:
                  `linear-gradient(90deg, rgba(255,255,255,0) 0%, ${activeItem.color}dd 50%, rgba(255,255,255,0) 100%)`,
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                clipPath:
                  'polygon(evenodd, 16px 0%, calc(100% - 16px) 0%, 100% 50%, calc(100% - 16px) 100%, 16px 100%, 0% 50%, 16px 0%, 16.8px 1.8px, calc(100% - 16.8px) 1.8px, calc(100% - 2.4px) 50%, calc(100% - 16.8px) calc(100% - 1.8px), 16.8px calc(100% - 1.8px), 2.4px 50%, 16.8px 1.8px)',
                background: `linear-gradient(135deg, rgba(255,255,255,0.96) 0%, ${activeItem.color}cc 30%, rgba(255,255,255,0.88) 54%, ${activeItem.accent2}cc 78%, rgba(255,255,255,0.96) 100%)`,
              }}
            />
            <span
              aria-hidden="true"
              className="relative z-10 w-[7px] h-[7px] rotate-45 shrink-0"
              style={{
                background: `linear-gradient(135deg, #ffffff, ${activeItem.color})`,
                boxShadow: `0 0 10px ${activeItem.color}`,
              }}
            />
            <span
              className="relative z-10 font-extrabold uppercase whitespace-nowrap truncate leading-none text-center text-white"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: portrait ? 14.5 : 18.5,
                letterSpacing: '0.13em',
                textShadow: `0 2px 10px rgba(0,0,0,0.85), 0 0 14px ${activeItem.color}aa`,
              }}
            >
              {activeItem.name}
            </span>
            <span
              aria-hidden="true"
              className="relative z-10 w-[7px] h-[7px] rotate-45 shrink-0"
              style={{
                background: `linear-gradient(135deg, #ffffff, ${activeItem.accent2})`,
                boxShadow: `0 0 10px ${activeItem.accent2}`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
