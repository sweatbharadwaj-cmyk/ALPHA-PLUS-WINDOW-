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
}

const SIZE_MAP = {
  xs: 'w-8 h-8',
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-14 h-14',
} as const;

/**
 * 360° Round 3D Crystal Orb Button — ZERO capsule pills!
 * Iridescent conic crystal rim + frosted translucent dome + optical top specular arc.
 */
export const CrystalOrbButton: React.FC<CrystalOrbButtonProps> = ({
  icon,
  label,
  active = false,
  disabled = false,
  size = 'md',
  accent,
  accentSecondary,
  theme,
  badge,
  badgeDot = false,
  onClick,
  ariaLabel,
  title,
  testId,
  className = '',
  type = 'button',
}) => {
  const c1 = accent || theme?.accent || '#38bdf8';
  const c2 = accentSecondary || theme?.accentSecondary || '#c084fc';
  const glow = theme?.accentGlow || `${c1}99`;
  const activeBg =
    theme?.orbActive ||
    `linear-gradient(145deg, ${c1}58 0%, ${c2}44 55%, rgba(6,10,28,0.34) 100%)`;
  const idleBg =
    theme?.orbIdle ||
    `linear-gradient(150deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 52%, rgba(6,10,28,0.28) 100%)`;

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
          background: active
            ? `conic-gradient(from 215deg, rgba(255,255,255,0.96) 0deg, ${c1} 75deg, rgba(255,255,255,0.9) 155deg, ${c2} 250deg, rgba(255,255,255,0.96) 360deg)`
            : `conic-gradient(from 210deg, rgba(255,255,255,0.82) 0deg, ${c1}88 95deg, rgba(255,255,255,0.38) 190deg, ${c2}88 285deg, rgba(255,255,255,0.82) 360deg)`,
          padding: active ? '1.8px' : '1.4px',
          boxShadow: active
            ? `0 10px 24px -5px rgba(0,0,0,0.48), 0 0 20px -3px ${glow}`
            : `0 8px 18px -6px rgba(0,0,0,0.40), 0 0 10px -4px ${glow}`,
        }}
        className={`relative ${SIZE_MAP[size]} rounded-full flex items-center justify-center transition-all duration-200 group-hover:scale-108 group-active:scale-95 ${
          active ? 'scale-[1.06]' : ''
        }`}
      >
        <span
          style={{
            background: active ? activeBg : idleBg,
            backdropFilter: 'blur(18px) saturate(165%)',
            WebkitBackdropFilter: 'blur(18px) saturate(165%)',
            boxShadow: active
              ? 'inset 0 1.5px 2.5px rgba(255,255,255,0.82), inset 0 -2px 5px rgba(0,0,0,0.28)'
              : 'inset 0 1.2px 2px rgba(255,255,255,0.62), inset 0 -2px 4px rgba(0,0,0,0.24)',
          }}
          className="relative w-full h-full rounded-full flex items-center justify-center overflow-hidden text-white"
        >
          {/* Crisp top glass rim reflection (no milky haze) */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[1.5px] inset-x-[22%] h-[18%] rounded-full"
            style={{
              background:
                'radial-gradient(ellipse 65% 80% at 50% 10%, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0) 100%)',
            }}
          />
          <span className="relative z-10 flex items-center justify-center drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]">
            {icon}
          </span>
        </span>

        {badge !== undefined && badge !== '' && (
          <span
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[9.5px] font-black text-slate-950 bg-gradient-to-br from-white via-amber-200 to-amber-400 border border-white flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.35)] tabular-nums"
          >
            {badge}
          </span>
        )}

        {badgeDot && badge === undefined && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-300 border border-white shadow-[0_0_8px_rgba(253,224,71,0.95)]"
          />
        )}
      </span>

      {label && (
        <span
          className={`text-[10px] font-extrabold tracking-wide leading-none whitespace-nowrap transition-colors ${
            active ? 'text-white' : 'text-white/90 group-hover:text-white'
          }`}
          style={{ textShadow: '0 1px 6px rgba(0,0,0,0.82)' }}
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
 * 3D Faceted Clear Optical Glass Hex-Gem Selector
 */
export const CrystalHexGem: React.FC<CrystalHexGemProps> = ({
  label,
  count,
  icon,
  active = false,
  disabled = false,
  accent,
  accentSecondary,
  theme,
  onClick,
  testId,
  ariaLabel,
}) => {
  const c1 = accent || theme?.accent || '#38bdf8';
  const c2 = accentSecondary || theme?.accentSecondary || '#c084fc';
  const innerBg = active
    ? `linear-gradient(145deg, ${c1}58 0%, ${c2}40 58%, rgba(6,10,28,0.42) 100%)`
    : 'linear-gradient(160deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 50%, rgba(6,10,28,0.34) 100%)';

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
          ? `drop-shadow(0 8px 18px ${c1}66)`
          : 'drop-shadow(0 4px 12px rgba(0,0,0,0.45))',
      }}
    >
      {/* Outer crystalline faceted bevel */}
      <span
        className="block p-[1.5px]"
        style={{
          clipPath: HEX_CLIP,
          background: active
            ? `linear-gradient(125deg, #FFFFFF 0%, ${c1} 45%, #FFFFFF 75%, ${c2} 100%)`
            : 'linear-gradient(125deg, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.22) 50%, rgba(255,255,255,0.68) 100%)',
        }}
      >
        {/* Inner translucent clear optical glass chamber */}
        <span
          className="relative flex items-center gap-1.5 px-4 py-1.5 text-[11px] font-black tracking-wide text-white whitespace-nowrap overflow-hidden"
          style={{
            clipPath: HEX_CLIP,
            background: innerBg,
            backdropFilter: 'blur(18px) saturate(165%)',
            WebkitBackdropFilter: 'blur(18px) saturate(165%)',
            boxShadow: active
              ? 'inset 0 1.2px 2px rgba(255,255,255,0.72), inset 0 -2px 5px rgba(0,0,0,0.34)'
              : 'inset 0 1px 2px rgba(255,255,255,0.42), inset 0 -2px 4px rgba(0,0,0,0.28)',
          }}
        >
          {/* Thin top specular glass edge */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[1px] inset-x-4 h-[1.5px]"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.72) 50%, rgba(255,255,255,0) 100%)',
            }}
          />
          {icon && <span className="relative z-10 flex items-center drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{icon}</span>}
          <span className="relative z-10" style={{ textShadow: '0 1px 5px rgba(0,0,0,0.78)' }}>
            {label}
          </span>
          {count !== undefined && (
            <span
              className="relative z-10 text-[10px] font-black text-amber-200 tabular-nums"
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
