import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  Grid2x2,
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
import { InAppNativeBrowserStage } from './InAppNativeBrowserStage';
import { CosmicStarfield } from './CosmicStarfield';
import { LuxuryMenuCommandIcon } from './BrandMarks';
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

  // ==================== MAIN MESSAGE+ HUB (DYNAMIC WHEEL-REACTIVE WALLPAPER + LIVING UNIVERSE) ====================
  const appColor = centeredApp.color || '#0284c7';

  return (
    <div
      data-testid="message-plus-hub"
      className="relative isolate z-0 w-full h-full flex flex-col overflow-hidden text-white select-none transition-[background] duration-500"
      style={{
        background: `radial-gradient(ellipse 92% 76% at 50% 42%, ${appColor}f0 0%, ${appColor}88 46%, #070d1f 100%)`,
      }}
    >
      <CosmicStarfield accent={appColor} accent2={accent} intensity={0.95} />

      {/* Top Widgets Bar */}
      {topWidgetsNode && <div className="shrink-0 z-30">{topWidgetsNode}</div>}

      {/* Center Stage: 3D Wheel (Golden Patti Medallions!) OR 100% Fully Round 3D Crystal Sphere Grid */}
      <div className="flex-1 min-h-0 relative z-10 flex flex-col overflow-hidden">
        {filteredApps.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center p-6">
            <Sparkles className="w-10 h-10 text-amber-200 opacity-90" />
            <div className="text-lg font-extrabold" style={{ fontFamily: 'var(--font-display)' }}>
              No apps matched &ldquo;{searchQuery}&rdquo; in {group}
            </div>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="crystal-3d-pill h-10 px-5 rounded-full inline-flex items-center gap-2 text-xs font-extrabold text-white cursor-pointer active:scale-95"
            >
              <X className="w-4 h-4 relative z-10" />
              <span className="relative z-10">Clear</span>
            </button>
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
            className="flex-1 overflow-y-auto crystal-scroll px-6 sm:px-10 pb-8 pt-6 flex items-start justify-center"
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
                  {/* 100% FULLY ROUND 3D OPTICAL CRYSTAL GLASS SPHERE WITH GOLDEN PATTI RIM */}
                  <div
                    style={{
                      width: 132,
                      height: 132,
                      boxShadow:
                        '0 22px 44px -14px rgba(0,0,0,0.48), 0 0 22px -4px rgba(253,224,71,0.48), inset 0 3px 5px rgba(255,255,255,0.92), inset 0 -4px 10px rgba(254,240,138,0.28)',
                    }}
                    className="relative rounded-full crystal-sphere-orb-active flex items-center justify-center transition-transform duration-200 group-hover:scale-108 group-active:scale-95"
                  >
                    {/* Home-Wheel Brushed Champagne-Gold Rim Band */}
                    <span
                      aria-hidden="true"
                      className="neon-crystal-ring"
                      style={{
                        background:
                          'conic-gradient(from 200deg, #fffbeb 0deg, #fde047 68deg, #f59e0b 145deg, #fef08a 220deg, #d97706 295deg, #fffbeb 360deg)',
                        filter: 'drop-shadow(0 0 8px rgba(253,224,71,0.75))',
                      }}
                    />
                    {/* Top Optical Glass Glare Dome */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[3%] left-[18%] right-[18%] h-[24%] rounded-full"
                      style={{
                        background:
                          'radial-gradient(ellipse 56% 70% at 50% 10%, rgba(255,255,255,0.84) 0%, rgba(255,255,255,0) 100%)',
                      }}
                    />
                    <PlatformBrandMedallion
                      item={app as unknown as HubAppItem}
                      size={96}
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

      {/* Expandable Glossy Crystal Search Bar right above the Bottom Dock */}
      {searchOpen && (
        <div className="shrink-0 z-30 px-4 sm:px-6 pb-2 flex justify-center">
          <div className="crystal-3d-pill w-full max-w-md rounded-full px-4 py-2 flex items-center gap-2.5">
            <Search className="w-4 h-4 text-white/95 shrink-0 relative z-10" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedIdx(0);
              }}
              placeholder={`Search ${group} (WhatsApp, Telegram, X, Gmail…)`}
              aria-label="Search messaging apps"
              className="relative z-10 flex-1 bg-transparent text-xs sm:text-sm font-bold text-white placeholder:text-white/80 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="relative z-10 crystal-orb w-7 h-7 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90 shrink-0"
              >
                <X className="w-3.5 h-3.5 relative z-10" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Unified Bottom Glossy Crystal Control Dock — ALL Buttons Polished Identically + Home Menu Orb */}
      <div
        data-testid="message-bottom-dock"
        style={{
          paddingLeft: 'calc(env(safe-area-inset-left, 0px) + 14px)',
          paddingRight: 'calc(env(safe-area-inset-right, 0px) + 14px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)',
        }}
        className="shrink-0 z-30 flex items-end justify-between gap-2 sm:gap-3 pt-1.5"
      >
        {/* Left: Glossy Crystal Home Orb + Message+ Brand Title */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              data-testid="message-home-orb"
              onClick={onBackHome}
              aria-label="Back to Home"
              title="Back to Home"
              className="crystal-orb w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-95"
            >
              <ChevronLeft className="w-5 h-5 relative z-10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]" />
            </button>
            <span
              className="text-[10px] font-extrabold tracking-wide leading-none text-white/95"
              style={{ textShadow: '0 1.5px 6px rgba(0,0,0,0.88)' }}
            >
              Home
            </span>
          </div>

          <h1
            className="hidden md:block text-base font-extrabold tracking-tight drop-shadow pb-3.5"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Message<span className="text-amber-200">+</span>
          </h1>
        </div>

        {/* Center: Glossy Crystal Message 1 & Message 2 Pill Tabs (Exact Same Crystal Polish + Golden Active Glow) */}
        <WindowsMouseScrollRow
          ariaLabel="Message groups"
          innerClassName="flex items-center gap-2.5 sm:gap-3 py-1 px-0.5"
          className="max-w-full pb-1"
        >
          {GROUP_TABS.map((tab) => {
            const isActive = group === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`message-tab-${tab.id.toLowerCase().replace(/\s+/g, '-')}`}
                aria-label={tab.label}
                aria-pressed={isActive}
                onClick={() => {
                  setGroup(tab.id);
                  setSelectedIdx(0);
                  setSearchQuery('');
                }}
                style={
                  isActive
                    ? {
                        borderColor: '#fef08a',
                        boxShadow:
                          '0 10px 26px -6px rgba(0,0,0,0.6), 0 0 20px -2px rgba(253,224,71,0.62), inset 0 2px 3px rgba(255,255,255,0.98), inset 0 -2px 6px rgba(254,240,138,0.52)',
                      }
                    : undefined
                }
                className={`crystal-3d-pill h-10 sm:h-11 px-4 sm:px-5 rounded-full inline-flex items-center gap-2 text-xs font-extrabold tracking-wide text-white whitespace-nowrap cursor-pointer active:scale-95 shrink-0 ${
                  isActive ? 'scale-[1.03]' : 'opacity-92 hover:opacity-100'
                }`}
              >
                <MessageCircle
                  className={`w-3.5 h-3.5 relative z-10 shrink-0 ${
                    isActive ? 'text-amber-200' : 'text-white'
                  }`}
                />
                <span className="relative z-10">{tab.label}</span>
                <span
                  className={`relative z-10 text-[10.5px] font-black tabular-nums px-1.5 py-0.5 rounded-full ${
                    isActive
                      ? 'bg-amber-300/25 text-amber-100 border border-amber-200/60'
                      : 'bg-white/15 text-white/95 border border-white/30'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </WindowsMouseScrollRow>

        {/* Right: Search Orb + Grid/Wheel Orb + Exact Home Luxury Menu Orb (All Unified Glossy Crystal Polish) */}
        <div className="flex items-end gap-2.5 sm:gap-3 shrink-0">
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              data-testid="message-search-orb"
              onClick={() => setSearchOpen((s) => !s)}
              aria-label="Toggle search messaging apps"
              aria-pressed={searchOpen || Boolean(searchQuery)}
              title="Search messaging apps"
              style={
                searchOpen || Boolean(searchQuery)
                  ? {
                      borderColor: '#fef08a',
                      boxShadow:
                        '0 10px 24px -6px rgba(0,0,0,0.58), 0 0 18px -2px rgba(253,224,71,0.58), inset 0 2px 3px rgba(255,255,255,0.98)',
                    }
                  : undefined
              }
              className="crystal-orb w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-95"
            >
              <Search className="w-4 h-4 sm:w-[18px] sm:h-[18px] relative z-10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]" />
            </button>
            <span
              className="text-[10px] font-extrabold tracking-wide leading-none text-white/95"
              style={{ textShadow: '0 1.5px 6px rgba(0,0,0,0.88)' }}
            >
              Search
            </span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              data-testid="message-view-toggle"
              onClick={() => setViewMode((v) => (v === 'wheel' ? 'grid' : 'wheel'))}
              aria-label={
                viewMode === 'wheel'
                  ? 'Switch to Circular Crystal Grid'
                  : 'Switch to 3D Wheel View'
              }
              aria-pressed={viewMode === 'grid'}
              title={viewMode === 'wheel' ? 'Grid View' : '3D Wheel View'}
              style={
                viewMode === 'grid'
                  ? {
                      borderColor: '#fef08a',
                      boxShadow:
                        '0 10px 24px -6px rgba(0,0,0,0.58), 0 0 18px -2px rgba(253,224,71,0.58), inset 0 2px 3px rgba(255,255,255,0.98)',
                    }
                  : undefined
              }
              className="crystal-orb w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-95"
            >
              {viewMode === 'wheel' ? (
                <Grid2x2 className="w-4 h-4 sm:w-[18px] sm:h-[18px] relative z-10 text-amber-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]" />
              ) : (
                <Orbit className="w-4 h-4 sm:w-[18px] sm:h-[18px] relative z-10 text-sky-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]" />
              )}
            </button>
            <span
              className="text-[10px] font-extrabold tracking-wide leading-none text-white/95"
              style={{ textShadow: '0 1.5px 6px rgba(0,0,0,0.88)' }}
            >
              {viewMode === 'wheel' ? 'Grid' : 'Wheel'}
            </span>
          </div>

          {/* Exact Home Luxury Crystal Menu Orb (Replaces old plain Menu corner button!) */}
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              data-testid="message-menu-orb"
              onClick={onOpenSettings}
              aria-label="Open Menu & Settings"
              title="Open Menu & Settings"
              className="crystal-orb relative w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white hover:scale-108 active:scale-95 cursor-pointer transition-all !overflow-visible"
            >
              <CrystalStarGlints variant="orb" accent={accent} orbSize={44} />
              <span className="relative z-10 flex items-center justify-center">
                <LuxuryMenuCommandIcon size={21} />
              </span>
            </button>
            <span
              className="text-[10px] font-extrabold tracking-wide leading-none text-white/95"
              style={{ textShadow: '0 1.5px 6px rgba(0,0,0,0.88)' }}
            >
              Menu
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
