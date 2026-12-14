import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface WindowsMouseScrollRowProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  scrollStep?: number;
  ariaLabel?: string;
  dataTestId?: string;
}

/**
 * Windows Mouse-Friendly Horizontal Scroll Bar:
 * - Converts vertical mouse wheel into smooth horizontal scrolling
 * - Supports left-click drag-to-scroll (desktop trackpad/mouse)
 * - Displays crisp Left / Right Crystal Glass click arrows whenever content overflows
 */
export const WindowsMouseScrollRow: React.FC<WindowsMouseScrollRowProps> = ({
  children,
  className = '',
  innerClassName = 'flex items-center gap-2',
  scrollStep = 280,
  ariaLabel = 'Scrollable options',
  dataTestId,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const dragRef = useRef<{ active: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const updateScrollBounds = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    updateScrollBounds();
    const el = scrollerRef.current;
    if (!el) return;

    const ro = new ResizeObserver(() => updateScrollBounds());
    ro.observe(el);
    window.addEventListener('resize', updateScrollBounds);
    const rafId = window.requestAnimationFrame(updateScrollBounds);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScrollBounds);
      window.cancelAnimationFrame(rafId);
    };
  }, [updateScrollBounds, children]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 2) return;

    // Convert vertical wheel delta into horizontal scroll on Windows mice
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (delta !== 0) {
      el.scrollLeft += delta;
      updateScrollBounds();
      e.preventDefault();
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const el = scrollerRef.current;
    if (!el) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 6) {
      dragRef.current.moved = true;
      el.scrollLeft = dragRef.current.scrollLeft - dx;
      updateScrollBounds();
    }
  };

  const endDrag = () => {
    dragRef.current.active = false;
  };

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * scrollStep, behavior: 'smooth' });
  };

  return (
    <div
      className={`relative flex items-center min-w-0 group/winscroll ${className}`}
      data-testid={dataTestId}
      aria-label={ariaLabel}
    >
      {canLeft && (
        <button
          type="button"
          data-testid={dataTestId ? `${dataTestId}-left` : undefined}
          onClick={() => scrollByAmount(-1)}
          aria-label="Scroll left"
          title="Scroll Left"
          className="shrink-0 z-20 mr-1.5 w-8 h-8 rounded-full flex items-center justify-center bg-[#0d1424]/90 hover:bg-white/20 border border-white/25 text-white shadow-[0_4px_14px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all cursor-pointer active:scale-95"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      <div
        ref={scrollerRef}
        onScroll={updateScrollBounds}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={endDrag}
        onMouseLeave={endDrag}
        onClickCapture={(e) => {
          if (dragRef.current.moved) {
            e.preventDefault();
            e.stopPropagation();
            dragRef.current.moved = false;
          }
        }}
        className="flex-1 min-w-0 overflow-x-auto no-scrollbar scroll-smooth select-none cursor-grab active:cursor-grabbing"
      >
        <div className={`flex items-center flex-nowrap w-max ${innerClassName}`}>{children}</div>
      </div>

      {canRight && (
        <button
          type="button"
          data-testid={dataTestId ? `${dataTestId}-right` : undefined}
          onClick={() => scrollByAmount(1)}
          aria-label="Scroll right"
          title="Scroll Right"
          className="shrink-0 z-20 ml-1.5 w-8 h-8 rounded-full flex items-center justify-center bg-[#0d1424]/90 hover:bg-white/20 border border-white/25 text-white shadow-[0_4px_14px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all cursor-pointer active:scale-95"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
