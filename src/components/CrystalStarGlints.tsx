import React from 'react';

interface CrystalStarGlintsProps {
  variant: 'pill' | 'orb' | 'mini';
  accent?: string;
  accent2?: string;
  orbSize?: number;
  isCenter?: boolean;
}

/**
 * Reusable 4-Point Diamond Star Glints (✦) for 3D Crystal Glass surfaces:
 * - "orb": Top & Bottom specular rim stars on EVERY 3D wheel sphere (Home, S.OTT+, S.Music+, Radio)
 * - "pill": Top-left & Bottom-right corner stars on Top Widgets (Festival, Sports, Watch, Weather, Gauges)
 * - "mini": Crisp twin rim stars on circular Menu & Music buttons
 */
export const CrystalStarGlints: React.FC<CrystalStarGlintsProps> = ({
  variant,
  accent = '#ffffff',
  accent2 = '#fde68a',
  orbSize = 360,
  isCenter = false,
}) => {
  if (variant === 'orb') {
    const topSize = Math.round(
      Math.max(15, Math.min(34, orbSize * (isCenter ? 0.072 : 0.056)))
    );
    const botSize = Math.round(
      Math.max(13, Math.min(28, orbSize * (isCenter ? 0.058 : 0.048)))
    );

    return (
      <>
        <svg
          aria-hidden="true"
          viewBox="0 0 28 28"
          className="diamond-glint-pin pointer-events-none absolute z-30"
          style={{
            width: topSize,
            height: topSize,
            top: '5.5%',
            left: '13%',
            filter: `drop-shadow(0 0 7px #ffffff) drop-shadow(0 0 11px ${accent})`,
          }}
        >
          <path
            d="M14 0 Q15.5 12.5 28 14 Q15.5 15.5 14 28 Q12.5 15.5 0 14 Q12.5 12.5 14 0 Z"
            fill="#FFFFFF"
          />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="diamond-glint-pin pointer-events-none absolute z-30"
          style={{
            width: botSize,
            height: botSize,
            bottom: '6.5%',
            right: '13%',
            animationDelay: '1.1s',
            filter: `drop-shadow(0 0 6px #ffffff) drop-shadow(0 0 10px ${accent2})`,
          }}
        >
          <path
            d="M12 0 Q13.3 10.7 24 12 Q13.3 13.3 12 24 Q10.7 13.3 0 12 Q10.7 10.7 12 0 Z"
            fill="#FFFFFF"
          />
        </svg>
      </>
    );
  }

  if (variant === 'mini') {
    return (
      <>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="diamond-glint-pin pointer-events-none absolute z-30"
          style={{
            width: 12,
            height: 12,
            top: '-2px',
            left: '1px',
            filter: `drop-shadow(0 0 5px #ffffff) drop-shadow(0 0 7px ${accent})`,
          }}
        >
          <path
            d="M12 0 Q13.3 10.7 24 12 Q13.3 13.3 12 24 Q10.7 13.3 0 12 Q10.7 10.7 12 0 Z"
            fill="#FFFFFF"
          />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="diamond-glint-pin pointer-events-none absolute z-30"
          style={{
            width: 10,
            height: 10,
            bottom: '-1px',
            right: '1px',
            animationDelay: '1.3s',
            filter: `drop-shadow(0 0 4px #ffffff) drop-shadow(0 0 6px ${accent2})`,
          }}
        >
          <path
            d="M12 0 Q13.3 10.7 24 12 Q13.3 13.3 12 24 Q10.7 13.3 0 12 Q10.7 10.7 12 0 Z"
            fill="#FFFFFF"
          />
        </svg>
      </>
    );
  }

  // "pill" variant for Top Widgets (Festival, Cricket/Football, Watch, Weather, System Gauges)
  // Anchored directly on the outer beveled glass rim so stars sparkle cleanly with ZERO text overlap
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="diamond-glint-pin pointer-events-none absolute z-30"
        style={{
          width: 15,
          height: 15,
          top: '-7px',
          left: '16px',
          filter: `drop-shadow(0 0 5px #ffffff) drop-shadow(0 0 8px ${accent})`,
        }}
      >
        <path
          d="M12 0 Q13.3 10.7 24 12 Q13.3 13.3 12 24 Q10.7 13.3 0 12 Q10.7 10.7 12 0 Z"
          fill="#FFFFFF"
        />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="diamond-glint-pin pointer-events-none absolute z-30"
        style={{
          width: 13,
          height: 13,
          bottom: '-6px',
          right: '16px',
          animationDelay: '1.2s',
          filter: `drop-shadow(0 0 4px #ffffff) drop-shadow(0 0 7px ${accent2})`,
        }}
      >
        <path
          d="M12 0 Q13.3 10.7 24 12 Q13.3 13.3 12 24 Q10.7 13.3 0 12 Q10.7 10.7 12 0 Z"
          fill="#FFFFFF"
        />
      </svg>
    </>
  );
};
