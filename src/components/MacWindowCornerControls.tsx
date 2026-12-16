import React from 'react';
import { ChevronLeft, Maximize2, Minus, X } from 'lucide-react';
import { getNativeWindowsBridge } from '../utils/windowsNativeBridge';
import { CrystalStarGlints } from './CrystalStarGlints';

interface MacWindowCornerControlsProps {
  onBack?: () => void;
  backLabel?: string;
  position?: 'top-left' | 'top-right';
  className?: string;
  testId?: string;
}

/**
 * Pure Crystal-Orb MacBook Window & Back Controls (ZERO outer box/boundary):
 * - All 4 buttons sit cleanly in ONE horizontal line right in the top corner
 * - Identical 3D `.crystal-orb` glass polish + twin diamond glints as the bottom Menu orb
 * - Close (Ruby Crystal), Minimize (Amber Crystal), Restore/Maximize (Emerald Crystal), Back (Diamond Crystal)
 */
export const MacWindowCornerControls: React.FC<MacWindowCornerControlsProps> = ({
  onBack,
  backLabel = 'Back to Home',
  position = 'top-right',
  className = '',
  testId = 'mac-window-corner-pill',
}) => {
  const handleWindowAction = (action: 'close' | 'minimize' | 'maximize') => {
    const bridge = getNativeWindowsBridge();
    if (bridge) {
      void bridge.windowControl(action);
      return;
    }
    if (action === 'maximize') {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      } else {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      }
    } else if (action === 'close' && onBack) {
      onBack();
    }
  };

  const posStyle: React.CSSProperties =
    position === 'top-right'
      ? {
          top: 'max(8px, env(safe-area-inset-top, 0px))',
          right: 'max(10px, env(safe-area-inset-right, 0px))',
        }
      : {
          top: 'max(8px, env(safe-area-inset-top, 0px))',
          left: 'max(10px, env(safe-area-inset-left, 0px))',
        };

  return (
    <div
      data-testid={testId}
      style={posStyle}
      className={`fixed z-[75] inline-flex items-center gap-1.5 select-none shrink-0 ${className}`}
    >
      {/* Close (Cut) Mini Crystal Orb */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleWindowAction('close');
        }}
        aria-label="Close application"
        title="Close"
        className="crystal-orb relative w-[18px] h-[18px] sm:w-5 sm:h-5 min-w-[18px] min-h-[18px] shrink-0 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90 !overflow-visible"
        style={{
          background:
            'radial-gradient(circle at 32% 24%, rgba(255,155,165,0.68) 0%, rgba(239,68,68,0.54) 52%, rgba(127,29,29,0.72) 100%)',
        }}
      >
        <X className="relative z-10 w-2.5 h-2.5 text-white stroke-[2.8] drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]" />
      </button>

      {/* Minimize Mini Crystal Orb */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleWindowAction('minimize');
        }}
        aria-label="Minimize window"
        title="Minimize"
        className="crystal-orb relative w-[18px] h-[18px] sm:w-5 sm:h-5 min-w-[18px] min-h-[18px] shrink-0 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90 !overflow-visible"
        style={{
          background:
            'radial-gradient(circle at 32% 24%, rgba(254,240,138,0.72) 0%, rgba(245,158,11,0.56) 52%, rgba(120,53,15,0.72) 100%)',
        }}
      >
        <Minus className="relative z-10 w-2.5 h-2.5 text-white stroke-[3] drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]" />
      </button>

      {/* Restore / Maximize Mini Crystal Orb */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleWindowAction('maximize');
        }}
        aria-label="Restore or Maximize window"
        title="Restore / Maximize"
        className="crystal-orb relative w-[18px] h-[18px] sm:w-5 sm:h-5 min-w-[18px] min-h-[18px] shrink-0 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90 !overflow-visible"
        style={{
          background:
            'radial-gradient(circle at 32% 24%, rgba(167,243,208,0.70) 0%, rgba(16,185,129,0.56) 52%, rgba(6,78,59,0.72) 100%)',
        }}
      >
        <Maximize2 className="relative z-10 w-2 h-2 text-white stroke-[2.8] drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]" />
      </button>

      {/* Back Mini Crystal Orb — Strictly Last (Far Right) */}
      {onBack && (
        <button
          type="button"
          data-testid="mac-corner-back-dot"
          onClick={(e) => {
            e.stopPropagation();
            onBack();
          }}
          aria-label={backLabel}
          title={backLabel}
          className="crystal-orb relative w-[18px] h-[18px] sm:w-5 sm:h-5 min-w-[18px] min-h-[18px] shrink-0 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90 !overflow-visible"
          style={{
            background:
              'radial-gradient(circle at 32% 24%, rgba(165,243,252,0.70) 0%, rgba(56,189,248,0.54) 52%, rgba(30,58,138,0.74) 100%)',
          }}
        >
          <ChevronLeft className="relative z-10 w-3 h-3 text-white stroke-[2.8] drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]" />
        </button>
      )}
    </div>
  );
};
