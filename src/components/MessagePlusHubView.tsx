import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  Grid2x2,
  Menu,
  MessageCircle,
  Orbit,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  MESSAGE_APPS,
  MessageAppItem,
  MessageGroup,
  filterMessageApps,
} from '../data/messageCatalog';
import type { HubAppItem } from '../data/stvCatalog';
import type { CrystalTheme500 } from '../utils/themeCatalog';
import { PlatformBrandMedallion, PlatformWheel3D } from './PlatformWheel3D';
import { WindowsMouseScrollRow } from './WindowsMouseScrollRow';
import { CrystalHexGem, CrystalOrbButton } from './CrystalOrbButton';
import { InAppNativeBrowserStage } from './InAppNativeBrowserStage';
import { CosmicStarfield } from './CosmicStarfield';
import { CrystalStarGlints } from './CrystalStarGlints';

interface MessagePlusHubViewProps {
  portrait: boolean;
  accent: string;
  activeTheme?: CrystalTheme500;
  topWidgetsNode?: React.ReactNode;
  onBackHome: () => void;
  onOpenSettings: () => void;
  onToast: (msg: string) => void;
}

const GROUP_TABS: { id: MessageGroup; label: string; badge: number }[] = [
  {
    id: 'Message 1',
    label: 'Message 1',
    badge: MESSAGE_APPS.filter((a) => a.group === 'Message 1').length,
  },
  {
    id: 'Message 2',
    label: 'Message 2',
    badge: MESSAGE_APPS.filter((a) => a.group === 'Message 2').length,
  },
];

export const MessagePlusHubView: React.FC<MessagePlusHubViewProps> = ({
  portrait,
  accent,
  activeTheme,
  topWidgetsNode,
  onBackHome,
  onOpenSettings,
  onToast,
}) => {
  const [group, setGroup] = useState<MessageGroup>('Message 1');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'wheel' | 'grid'>('wheel');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeApp, setActiveApp] = useState<MessageAppItem | null>(null);

  const filteredApps = useMemo(
    () => filterMessageApps(MESSAGE_APPS, group, searchQuery),
    [group, searchQuery]
  );

  const safeIdx = filteredApps.length > 0 ? Math.min(selectedIdx, filteredApps.length - 1) : 0;
  const centeredApp = filteredApps[safeIdx] || MESSAGE_APPS[0];

  // ==================== CLEAN FULL-BLEED SINGLE-APP STAGE (IN-APP ONLY, BOTTOM-LEFT CRYSTAL BACK ORBS) ====================
  if (activeApp) {
    return (
      <InAppNativeBrowserStage
        app={activeApp as unknown as HubAppItem}
        variant="message"
        partitionPrefix="msg"
        backLabel={activeApp.group}
        activeTheme={activeTheme}
        onBack={() => setActiveApp(null)}
        onBackHome={onBackHome}
        onToast={onToast}
        testId="message-single-app-view"
      />
    );
  }

  // ==================== MAIN MESSAGE+ HUB (FULLY CIRCULAR 3D CRYSTAL ORBS + NO ARROW PILLS + RIGHT MENU ORB) ====================
  const wash = activeTheme?.homeWash || ['#0284c7', '#0e7490', '#164e63'];

  return (
    <div
      data-testid="message-plus-hub"
      className="relative isolate z-0 w-full h-full flex flex-col overflow-hidden text-white select-none transition-all duration-500"
      style={{
        background: `
          radial-gradient(ellipse 70% 58% at 50% 50%, ${centeredApp.color}46 0%, ${centeredApp.accent2}24 44%, transparent 72%),
          radial-gradient(ellipse 52% 44% at 82% 16%, ${accent}30 0%, transparent 62%),
          linear-gradient(155deg, ${wash[0]} 0%, ${wash[1]} 54%, ${wash[2]} 100%)
        `,
      }}
    >
      <CosmicStarfield accent={centeredApp.color} accent2={centeredApp.accent2} density="home" />

      {/* Top Widgets Bar */}
      {topWidgetsNode && <div className="shrink-0 z-30">{topWidgetsNode}</div>}

      {/* Sleek 360° Crystal Orb + Faceted Hex-Gem Control Bar */}
      <div className="shrink-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 pt-2.5 pb-1.5">
        {/* Left: 360° Back Orb + Brand Title */}
        <div className="flex items-center gap-3 shrink-0">
          <CrystalOrbButton
            icon={<ChevronLeft className="w-4 h-4" />}
            label="Home"
            size="sm"
            theme={activeTheme}
            accent={accent}
            onClick={onBackHome}
            ariaLabel="Back to Home"
            testId="message-home-orb"
          />

          <h1
            className="hidden sm:block text-base font-extrabold tracking-tight drop-shadow"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Message<span className="text-sky-200">+</span>
          </h1>
        </div>

        {/* Center: 3D Chamfered Crystal Hex-Gem Tabs (Message 1 [5] & Message 2 [21]) */}
        <WindowsMouseScrollRow
          ariaLabel="Message groups"
          innerClassName="flex items-center gap-3 py-0.5"
          className="max-w-full"
        >
          {GROUP_TABS.map((tab) => (
            <CrystalHexGem
              key={tab.id}
              label={tab.label}
              count={tab.badge}
              icon={<MessageCircle className="w-3.5 h-3.5" />}
              active={group === tab.id}
              theme={activeTheme}
              accent={centeredApp.color}
              accentSecondary={accent}
              testId={`message-tab-${tab.id.toLowerCase().replace(/\s+/g, '-')}`}
              onClick={() => {
                setGroup(tab.id);
                setSelectedIdx(0);
                setSearchQuery('');
              }}
            />
          ))}
        </WindowsMouseScrollRow>

        {/* Right: 360° Search Orb + Grid/Wheel Orb (Single Menu Orb sits cleanly at Bottom-Right) */}
        <div className="flex items-center gap-3 shrink-0">
          <CrystalOrbButton
            icon={<Search className="w-4 h-4" />}
            label="Search"
            size="sm"
            active={searchOpen || Boolean(searchQuery)}
            theme={activeTheme}
            accent={accent}
            onClick={() => setSearchOpen((s) => !s)}
            ariaLabel="Toggle search messaging apps"
            testId="message-search-orb"
          />
          <CrystalOrbButton
            icon={
              viewMode === 'wheel' ? (
                <Grid2x2 className="w-4 h-4 text-amber-200" />
              ) : (
                <Orbit className="w-4 h-4 text-sky-200" />
              )
            }
            label={viewMode === 'wheel' ? 'Grid' : 'Wheel'}
            size="sm"
            active={viewMode === 'grid'}
            theme={activeTheme}
            accent={centeredApp.color}
            onClick={() => setViewMode((v) => (v === 'wheel' ? 'grid' : 'wheel'))}
            ariaLabel={viewMode === 'wheel' ? 'Switch to Circular Crystal Grid' : 'Switch to 3D Wheel View'}
            testId="message-view-toggle"
          />
        </div>
      </div>

      {/* Expandable Translucent Crystal Search Bar */}
      {searchOpen && (
        <div className="shrink-0 z-20 px-4 sm:px-6 pb-2 flex justify-center">
          <div className="w-full max-w-md rounded-full px-4 py-2 border border-white/45 bg-white/15 backdrop-blur-2xl flex items-center gap-2.5 shadow-[0_12px_30px_rgba(15,23,42,0.3)]">
            <Search className="w-4 h-4 text-white/85 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedIdx(0);
              }}
              placeholder={`Search ${group} (WhatsApp, Telegram, X, Gmail…)`}
              aria-label="Search messaging apps"
              className="flex-1 bg-transparent text-xs sm:text-sm font-bold text-white placeholder:text-white/65 focus:outline-none"
            />
            {searchQuery && (
              <CrystalOrbButton
                icon={<X className="w-3.5 h-3.5" />}
                size="xs"
                theme={activeTheme}
                onClick={() => setSearchQuery('')}
                ariaLabel="Clear search"
              />
            )}
          </div>
        </div>
      )}

      {/* Center Stage: 3D Wheel (NO left/right arrow pills!) OR 100% Fully Round 3D Crystal Sphere Grid */}
      <div className="flex-1 min-h-0 relative z-10 flex flex-col overflow-hidden">
        {filteredApps.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center p-6">
            <Sparkles className="w-10 h-10 text-sky-200 opacity-85" />
            <div className="text-lg font-extrabold" style={{ fontFamily: 'var(--font-display)' }}>
              No apps matched &ldquo;{searchQuery}&rdquo; in {group}
            </div>
            <CrystalOrbButton
              icon={<X className="w-5 h-5" />}
              label="Clear"
              size="md"
              active
              theme={activeTheme}
              onClick={() => setSearchQuery('')}
              ariaLabel="Clear search"
            />
          </div>
        ) : viewMode === 'wheel' ? (
          <div className="flex-1 min-h-0 flex flex-col justify-center">
            <PlatformWheel3D
              items={filteredApps as unknown as HubAppItem[]}
              variant="message"
              selectedIndex={safeIdx}
              onSelect={(idx) => setSelectedIdx(idx)}
              onLaunch={(item) => setActiveApp(item as unknown as MessageAppItem)}
              portrait={portrait}
              hideArrows
            />
          </div>
        ) : (
          <div
            data-testid="message-circular-grid"
            className="flex-1 overflow-y-auto crystal-scroll px-6 sm:px-10 pb-16 pt-6 flex items-start justify-center"
          >
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-8 sm:gap-10 max-w-6xl w-full justify-items-center">
              {filteredApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  data-testid={`message-card-${app.id}`}
                  onClick={() => setActiveApp(app)}
                  className="group relative flex flex-col items-center gap-3 cursor-pointer focus-visible:outline-none"
                >
                  {/* 100% FULLY ROUND 3D OPTICAL CRYSTAL GLASS SPHERE (Matches 3D Wheel Medallion!) */}
                  <div
                    style={{
                      width: 132,
                      height: 132,
                      boxShadow: `0 22px 44px -14px rgba(0,0,0,0.52), 0 0 22px -2px ${app.color}cc, inset 0 3px 5px rgba(255,255,255,0.96), inset 0 -4px 10px rgba(255,255,255,0.32)`,
                    }}
                    className="relative rounded-full crystal-sphere-orb-active flex items-center justify-center transition-transform duration-200 group-hover:scale-108 group-active:scale-95"
                  >
                    {/* Prismatic Conic Rim */}
                    <span
                      aria-hidden="true"
                      className="neon-crystal-ring"
                      style={{
                        background: `conic-gradient(from 200deg, rgba(255,255,255,0.98) 0deg, ${app.color} 78deg, rgba(255,255,255,0.88) 160deg, ${app.accent2} 252deg, rgba(255,255,255,0.98) 360deg)`,
                      }}
                    />
                    <CrystalStarGlints
                      variant="mini"
                      accent={app.color}
                      accent2={app.accent2}
                    />
                    {/* Top Optical Glass Glare Dome */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[3%] left-[18%] right-[18%] h-[24%] rounded-full"
                      style={{
                        background:
                          'radial-gradient(ellipse 56% 70% at 50% 10%, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0) 100%)',
                      }}
                    />
                    <PlatformBrandMedallion
                      item={app as unknown as HubAppItem}
                      size={94}
                      variant="message"
                    />
                  </div>
                  <div className="text-center max-w-[140px]">
                    <div
                      className="text-sm font-extrabold text-white truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {app.name}
                    </div>
                    <div className="text-[11px] font-semibold text-white/80 truncate">
                      {app.featuredGenre}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Right Single Enlarged Pure Clear Optical Glass Menu Orb */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-end p-3.5">
        <button
          type="button"
          data-testid="message-menu-orb"
          onClick={onOpenSettings}
          aria-label="Open Menu & Settings"
          style={{
            background: `radial-gradient(circle at 30% 24%, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0.05) 52%, rgba(6,10,28,0.28) 100%)`,
            borderColor: 'rgba(255, 255, 255, 0.88)',
            boxShadow: `0 16px 32px -8px rgba(0,0,0,0.58), 0 0 22px -4px ${centeredApp.color}88, inset 0 1.5px 2.5px rgba(255,255,255,0.92)`,
          }}
          className="pointer-events-auto crystal-orb relative w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full flex items-center justify-center text-white hover:scale-108 active:scale-95 cursor-pointer transition-all !overflow-visible"
        >
          <CrystalStarGlints variant="mini" accent={centeredApp.color} accent2="#fde047" />
          <Menu className="w-6 h-6 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]" />
        </button>
      </div>
    </div>
  );
};
