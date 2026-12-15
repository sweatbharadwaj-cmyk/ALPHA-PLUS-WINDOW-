import React, { useEffect, useMemo, useState } from 'react';
import { resolveChannelLogoCandidates } from '../utils/channelLogoResolver';

interface RealChannelLogoProps {
  name: string;
  logoUrl?: string | null;
  className?: string;
  imgClassName?: string;
  fallback: React.ReactNode;
}

/**
 * Real Official Broadcast Logo Loader:
 * - Tries every resolved real logo candidate in sequence (direct HTTPS -> server proxy -> curated 160+ real channel PNGs).
 * - Renders transparent broadcast PNGs directly on crystal glass with ZERO opaque black box.
 * - Falls back smoothly to bespoke SVG / monogram only if all real image candidates fail.
 */
export const RealChannelLogo: React.FC<RealChannelLogoProps> = ({
  name,
  logoUrl,
  className = '',
  imgClassName = 'max-w-[82%] max-h-[82%] object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]',
  fallback,
}) => {
  const candidates = useMemo(
    () => resolveChannelLogoCandidates(name, logoUrl),
    [name, logoUrl]
  );

  const [candidateIdx, setCandidateIdx] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setCandidateIdx(0);
    setLoaded(false);
  }, [name, logoUrl]);

  const activeSrc = candidateIdx < candidates.length ? candidates[candidateIdx] : null;

  const advanceCandidate = () => {
    setLoaded(false);
    setCandidateIdx((prev) => prev + 1);
  };

  return (
    <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
      <div
        className={`w-full h-full flex items-center justify-center transition-opacity duration-200 ${
          loaded ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        {fallback}
      </div>

      {activeSrc && (
        <div
          className={`absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${
            loaded ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <img
            key={activeSrc}
            src={activeSrc}
            alt={name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={(e) => {
              if (e.currentTarget.naturalWidth >= 16 && e.currentTarget.naturalHeight >= 16) {
                setLoaded(true);
              } else {
                advanceCandidate();
              }
            }}
            onError={advanceCandidate}
            className={imgClassName}
          />
        </div>
      )}
    </div>
  );
};
