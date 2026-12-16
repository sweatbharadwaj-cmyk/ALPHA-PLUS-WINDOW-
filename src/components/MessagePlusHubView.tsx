import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  Grid2x2,
  Home,
  MessageCircle,
  Orbit,
  Search,
  Settings,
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
  const [menuOpen, setMenuOpen] = useState(false);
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

      {/* Clean Single Corner Menu Orb — Keeps Top Widgets 100% Untouched & Dock Zero-Clutter */}
      <div
        data-testid="message-bottom-dock"
        style={{
          paddingLeft: 'calc(env(safe-area-inset-left, 0px) + 14px)',
          paddingRight: 'calc(env(safe-area-inset-right, 0px) + 14px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
        }}
        className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-end"
      >
        <div className="pointer-events-auto flex flex-col items-center gap-1">
          <button
            type="button"
            data-testid="message-menu-orb"
            onClick={() => setMenuOpen(true)}
            aria-label="Open Message+ Menu"
            title="Message+ Menu"
            className="crystal-orb relative w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center text-white hover:scale-108 active:scale-95 cursor-pointer transition-all !overflow-visible"
            style={{
              background:
                'radial-gradient(circle at 30% 24%, rgba(255,255,255,0.42) 0%, rgba(56,189,248,0.42) 45%, rgba(244,63,94,0.48) 100%)',
            }}
          >
            <CrystalStarGlints variant="orb" accent={accent} orbSize={52} />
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

      {/* Unified Message+ Crystal Menu Drawer (Search · Collections · Grid/Wheel · Settings · Back · Home) */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Message+ Menu"
          data-testid="message-menu-drawer"
          className="fixed inset-0 z-[85] flex justify-end p-2.5 sm:p-4 bg-black/45 backdrop-blur-md"
          onClick={() => setMenuOpen(false)}
          onWheel={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="menu-glass-shell crystal-scroll h-full w-full max-w-[340px] rounded-[28px] p-4 flex flex-col gap-4 overflow-y-auto overscroll-contain text-white"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-white/20 shrink-0">
              <div className="flex items-center gap-2">
                <LuxuryMenuCommandIcon size={18} />
                <span className="text-sm font-black tracking-wide">Message+ Menu</span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close Message+ menu"
                className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-black text-white/75 uppercase tracking-widest">
                Search Messaging Apps
              </div>
              <div className="crystal-3d-input rounded-full flex items-center gap-2 h-10 px-3.5">
                <Search className="w-3.5 h-3.5 text-cyan-200 relative z-10 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSelectedIdx(0);
                  }}
                  placeholder={`Search ${group} (WhatsApp, Telegram, X, Gmail…)`}
                  aria-label="Search messaging apps"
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
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-black text-white/75 uppercase tracking-widest">
                Message Collections
              </div>
              <div className="space-y-1.5">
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
                        setMenuOpen(false);
                      }}
                      className={`w-full rounded-full px-3.5 py-2.5 flex items-center justify-between text-xs font-black cursor-pointer transition ${
                        isActive ? 'menu-coral-pill menu-coral-pill-active text-white' : 'menu-blue-pill text-white/95'
                      }`}
                    >
                      <span className="flex items-center gap-2 relative z-10">
                        <MessageCircle className="w-3.5 h-3.5 text-amber-200" />
                        <span>{tab.label}</span>
                      </span>
                      <span className="text-[10.5px] opacity-90 relative z-10">{tab.badge}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-black text-white/75 uppercase tracking-widest">
                Layout Mode
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="message-view-wheel"
                  onClick={() => {
                    setViewMode('wheel');
                    setMenuOpen(false);
                  }}
                  className={`rounded-full py-2.5 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    viewMode === 'wheel' ? 'menu-coral-pill menu-coral-pill-active text-white' : 'menu-teal-pill text-white/90'
                  }`}
                >
                  <Orbit className="w-3.5 h-3.5 relative z-10 text-cyan-200" />
                  <span className="relative z-10">3D Wheel</span>
                </button>
                <button
                  type="button"
                  data-testid="message-view-toggle"
                  onClick={() => {
                    setViewMode('grid');
                    setMenuOpen(false);
                  }}
                  className={`rounded-full py-2.5 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    viewMode === 'grid' ? 'menu-coral-pill menu-coral-pill-active text-white' : 'menu-teal-pill text-white/90'
                  }`}
                >
                  <Grid2x2 className="w-3.5 h-3.5 relative z-10 text-amber-200" />
                  <span className="relative z-10">Crystal Grid</span>
                </button>
              </div>
            </div>

            <div className="mt-auto grid grid-cols-3 gap-2 pt-2 border-t border-white/15">
              <button
                type="button"
                data-testid="message-home-orb"
                onClick={() => {
                  setMenuOpen(false);
                  onBackHome();
                }}
                className="menu-blue-pill rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5 relative z-10 text-cyan-200" />
                <span className="relative z-10">Back</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onBackHome();
                }}
                className="menu-coral-pill menu-coral-pill-active rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 relative z-10 text-amber-200" />
                <span className="relative z-10">Home</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSettings();
                }}
                className="menu-teal-pill rounded-full px-2.5 py-2.5 flex items-center justify-center gap-1 text-xs font-black cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 relative z-10 text-emerald-200" />
                <span className="relative z-10">Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
