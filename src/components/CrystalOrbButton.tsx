import React from 'react';
import type { CrystalTheme500 } from '../utils/themeCatalog';

export interface CrystalOrbButtonProps {
  icon: React.ReactNode;
  label?: string;
  active?: boolean;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  accent?: string;
  accentSecondary?: string;
  theme?: CrystalTheme500;
  badge?: string | number;
  badgeDot?: boolean;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  ariaLabel: string;
  title?: string;
  testId?: string;
  className?: string;
  type?: 'button' | 'submit';
  /** Pure transparent optical 3D water-droplet glass style (always true) */
  waterDrop?: boolean;
}

const SIZE_MAP = {
  xs: 'w-8 h-8',
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-14 h-14',
} as const;

/**
 * 100% Pure Transparent 3D Optical Water-Drop Crystal Orb Button:
 * - Zero solid colored paint or dark interior slabs in idle OR active states
 * - Matches the exact Menu Orb / Music Widget water-drop crystal glass finish
 */
export const CrystalOrbButton: React.FC<CrystalOrbButtonProps> = ({
  icon,
  label,
  active = false,
  disabled = false,
  size = 'md',
  badge,
  badgeDot = false,
  onClick,
  ariaLabel,
  title,
  testId,
  className = '',
  type = 'button',
}) => {
  const outerRimBg = active
    ? 'conic-gradient(from 215deg, rgba(255,255,255,1) 0deg, rgba(255,255,255,0.72) 90deg, rgba(255,255,255,1) 180deg, rgba(255,255,255,0.72) 270deg, rgba(255,255,255,1) 360deg)'
    : 'conic-gradient(from 200deg, rgba(255,255,255,0.88) 0deg, rgba(255,255,255,0.28) 90deg, rgba(255,255,255,0.70) 185deg, rgba(255,255,255,0.24) 280deg, rgba(255,255,255,0.88) 360deg)';

  const innerBg = active
    ? 'linear-gradient(180deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.08) 48%, rgba(0,0,0,0.28) 100%)'
    : 'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.14) 48%, rgba(0,0,0,0.40) 100%)';

  return (
    <button
      type={type}
      disabled={disabled}
      data-testid={testId}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={active || undefined}
      title={title || ariaLabel}
      className={`group flex flex-col items-center gap-1 shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none select-none ${className}`}
    >
      <span
        style={{
          background: outerRimBg,
          padding: active ? '1.65px' : '1.3px',
          boxShadow: active
            ? '0 10px 24px -5px rgba(0,0,0,0.44), 0 0 18px -2px rgba(255,255,255,0.52), inset 0 1px 2px rgba(255,255,255,0.98)'
            : '0 8px 18px -5px rgba(0,0,0,0.38), 0 1px 4px rgba(255,255,255,0.16), inset 0 1px 1.5px rgba(255,255,255,0.88)',
          transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className={`relative ${SIZE_MAP[size]} rounded-full flex items-center justify-center transition-all duration-150 group-hover:scale-[1.09] group-hover:brightness-110 group-active:scale-[0.92] group-active:translate-y-[0.5px] group-focus-visible:ring-2 group-focus-visible:ring-white/90 ${
          active ? 'scale-[1.05]' : ''
        }`}
      >
        <span
          style={{
            background: innerBg,
            backdropFilter: 'blur(6px) saturate(145%)',
            WebkitBackdropFilter: 'blur(6px) saturate(145%)',
            boxShadow: active
              ? 'inset 0 2.5px 5px rgba(255,255,255,0.92), inset 0 -3px 6px rgba(255,255,255,0.22)'
              : 'inset 0 2.5px 5px rgba(255,255,255,0.78), inset 0 -3px 6px rgba(255,255,255,0.14)',
          }}
          className="relative w-full h-full rounded-full flex items-center justify-center overflow-hidden text-white"
        >
          {/* Curved upper dewdrop meniscus specular dome */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[2px] inset-x-[15%] h-[32%] rounded-full"
            style={{
              background:
                'radial-gradient(ellipse 74% 88% at 46% 12%, rgba(255,255,255,0.86) 0%, rgba(255,255,255,0.16) 56%, rgba(255,255,255,0) 100%)',
            }}
          />
          {/* Signature 3D water-drop pinpoint specular light bead */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[14%] left-[19%] w-[18%] h-[11%] rounded-full -rotate-[28deg]"
            style={{
              background: 'rgba(255,255,255,0.94)',
              boxShadow: '0 0 4px rgba(255,255,255,0.9)',
            }}
          />
          {/* Bottom internal water-droplet caustic bounce */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[2px] inset-x-[20%] h-[22%] rounded-full"
            style={{
              background:
                'radial-gradient(ellipse 72% 90% at 50% 95%, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.10) 60%, transparent 100%)',
            }}
          />
          <span className="relative z-10 flex items-center justify-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.88)] transition-transform duration-150 group-hover:scale-105">
            {icon}
          </span>
        </span>

        {badge !== undefined && badge !== '' && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[9.5px] font-black text-white crystal-orb flex items-center justify-center tabular-nums">
            {badge}
          </span>
        )}

        {badgeDot && badge === undefined && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-white border border-white/90 shadow-[0_0_8px_rgba(255,255,255,0.95)]"
          />
        )}
      </span>

      {label && (
        <span
          className={`text-[10px] font-extrabold tracking-wide leading-none whitespace-nowrap transition-colors ${
            active ? 'text-white' : 'text-white/90 group-hover:text-white'
          }`}
          style={{ textShadow: '0 1.5px 7px rgba(0,0,0,0.88)' }}
        >
          {label}
        </span>
      )}
    </button>
  );
};

export interface CrystalHexGemProps {
  label: string;
  count?: string | number;
  icon?: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  accent?: string;
  accentSecondary?: string;
  theme?: CrystalTheme500;
  onClick?: () => void;
  testId?: string;
  ariaLabel?: string;
}

const HEX_CLIP =
  'polygon(11px 0%, calc(100% - 11px) 0%, 100% 50%, calc(100% - 11px) 100%, 11px 100%, 0% 50%)';

/**
 * 100% Pure Transparent Faceted Optical Glass Hex-Gem Selector
 */
export const CrystalHexGem: React.FC<CrystalHexGemProps> = ({
  label,
  count,
  icon,
  active = false,
  disabled = false,
  onClick,
  testId,
  ariaLabel,
}) => {
  const innerBg = active
    ? 'linear-gradient(180deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.08) 48%, rgba(0,0,0,0.28) 100%)'
    : 'linear-gradient(180deg, rgba(255,255,255,0.20) 0%, rgba(0,0,0,0.14) 48%, rgba(0,0,0,0.40) 100%)';

  return (
    <button
      type="button"
      disabled={disabled}
      data-testid={testId}
      aria-label={ariaLabel || label}
      aria-pressed={active}
      onClick={onClick}
      className="group relative shrink-0 cursor-pointer disabled:opacity-45 transition-transform duration-200 hover:scale-[1.04] active:scale-95 focus-visible:outline-none select-none"
      style={{
        filter: active
          ? 'drop-shadow(0 10px 22px rgba(255,255,255,0.36)) drop-shadow(0 6px 14px rgba(0,0,0,0.58))'
          : 'drop-shadow(0 8px 16px rgba(0,0,0,0.52))',
      }}
    >
      <span
        className="block p-[1.8px]"
        style={{
          clipPath: HEX_CLIP,
          background: active
            ? 'linear-gradient(135deg, #FFFFFF 0%, rgba(255,255,255,0.92) 50%, #FFFFFF 100%)'
            : 'linear-gradient(135deg, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.72) 50%, rgba(255,255,255,0.96) 100%)',
        }}
      >
        <span
          className="relative flex items-center gap-1.5 px-4 py-1.5 text-[11px] font-black tracking-wide text-white whitespace-nowrap overflow-hidden"
          style={{
            clipPath: HEX_CLIP,
            background: innerBg,
            backdropFilter: 'blur(12px) saturate(175%)',
            WebkitBackdropFilter: 'blur(12px) saturate(175%)',
            boxShadow: active
              ? 'inset 0 2px 3px rgba(255,255,255,0.98), inset 0 -2px 5px rgba(255,255,255,0.48)'
              : 'inset 0 1.8px 2.5px rgba(255,255,255,0.96), inset 0 -2px 5px rgba(255,255,255,0.38)',
          }}
        >
          {/* Upper curved YT-TV glossy specular capsule */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[2px] inset-x-2.5 h-[50%] rounded-full"
            style={{
              background: active
                ? 'linear-gradient(180deg, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.38) 55%, rgba(255,255,255,0.03) 100%)'
                : 'linear-gradient(180deg, rgba(255,255,255,0.84) 0%, rgba(255,255,255,0.34) 55%, rgba(255,255,255,0.02) 100%)',
            }}
          />
          {/* Bottom white crystal caustic streak */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 inset-x-3 h-[2px] rounded-full"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,1) 50%, rgba(255,255,255,0) 100%)',
              boxShadow: '0 0 8px rgba(255,255,255,0.92)',
            }}
          />
          {icon && (
            <span className="relative z-10 flex items-center drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
              {icon}
            </span>
          )}
          <span className="relative z-10" style={{ textShadow: '0 1px 5px rgba(0,0,0,0.78)' }}>
            {label}
          </span>
          {count !== undefined && (
            <span
              className="relative z-10 text-[10px] font-black text-white/90 tabular-nums"
              style={{ textShadow: '0 1px 5px rgba(0,0,0,0.85)' }}
            >
              {count}
            </span>
          )}
        </span>
      </span>
    </button>
  );
};

export interface CrystalRoundPillProps {
  label: string;
  count?: string | number;
  icon?: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  accent?: string;
  accentSecondary?: string;
  theme?: CrystalTheme500;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  testId?: string;
  ariaLabel?: string;
  title?: string;
  className?: string;
}

/**
 * 100% Pure Transparent Rounded-Full Water-Drop Crystal Glass Pill:
 * Zero solid color fill or tinted bleed in idle or active states.
 */
export const CrystalRoundPill: React.FC<CrystalRoundPillProps> = ({
  label,
  count,
  icon,
  active = false,
  disabled = false,
  size = 'sm',
  onClick,
  testId,
  ariaLabel,
  title,
  className = '',
}) => {
  const sizePad =
    size === 'xs'
      ? 'px-3 py-1 text-[10.5px] gap-1.5'
      : size === 'md'
      ? 'px-4.5 py-2 text-xs gap-2'
      : 'px-3.5 py-1.5 text-[11px] gap-1.5';

  const innerBg = active
    ? 'linear-gradient(180deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.08) 48%, rgba(0,0,0,0.28) 100%)'
    : 'linear-gradient(180deg, rgba(255,255,255,0.20) 0%, rgba(0,0,0,0.14) 48%, rgba(0,0,0,0.40) 100%)';

  return (
    <button
      type="button"
      disabled={disabled}
      data-testid={testId}
      aria-label={ariaLabel || label}
      aria-pressed={active || undefined}
      title={title || ariaLabel || label}
      onClick={onClick}
      className={`group relative inline-flex items-center justify-center rounded-full shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-all duration-150 hover:scale-[1.05] hover:brightness-110 active:scale-[0.94] active:translate-y-[0.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/85 select-none ${className}`}
      style={{
        padding: active ? '1.85px' : '1.75px',
        background: active
          ? 'linear-gradient(135deg, #FFFFFF 0%, rgba(255,255,255,0.92) 50%, #FFFFFF 100%)'
          : 'linear-gradient(135deg, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.72) 50%, rgba(255,255,255,0.96) 100%)',
        boxShadow: active
          ? '0 12px 26px -6px rgba(0,0,0,0.62), 0 0 24px -2px rgba(255,255,255,0.64)'
          : '0 10px 22px -6px rgba(0,0,0,0.56), 0 2px 10px -2px rgba(255,255,255,0.26)',
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <span
        className={`relative flex items-center justify-center rounded-full font-extrabold tracking-wide text-white whitespace-nowrap overflow-hidden ${sizePad}`}
        style={{
          background: innerBg,
          backdropFilter: 'blur(12px) saturate(175%)',
          WebkitBackdropFilter: 'blur(12px) saturate(175%)',
          boxShadow: active
            ? 'inset 0 2px 3px rgba(255,255,255,0.98), inset 0 -2px 6px rgba(255,255,255,0.48)'
            : 'inset 0 1.8px 2.5px rgba(255,255,255,0.96), inset 0 -2px 5px rgba(255,255,255,0.38)',
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-[2px] inset-x-[4px] h-[50%] rounded-full"
          style={{
            background: active
              ? 'linear-gradient(180deg, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.38) 55%, rgba(255,255,255,0.03) 100%)'
              : 'linear-gradient(180deg, rgba(255,255,255,0.84) 0%, rgba(255,255,255,0.34) 55%, rgba(255,255,255,0.02) 100%)',
          }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 inset-x-[12%] h-[2px] rounded-full"
          style={{
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,1), transparent)',
            boxShadow: '0 0 8px rgba(255,255,255,0.92)',
          }}
        />
        {icon && (
          <span className="relative z-10 flex items-center drop-shadow-[0_1px_4px_rgba(0,0,0,0.82)]">
            {icon}
          </span>
        )}
        <span
          className="relative z-10 leading-none"
          style={{ textShadow: '0 1.5px 6px rgba(0,0,0,0.88)' }}
        >
          {label}
        </span>
        {count !== undefined && count !== '' && (
          <span
            className="relative z-10 text-[10px] font-black text-white/90 tabular-nums leading-none"
            style={{ textShadow: '0 1px 5px rgba(0,0,0,0.88)' }}
          >
            {count}
          </span>
        )}
      </span>
    </button>
  );
};
