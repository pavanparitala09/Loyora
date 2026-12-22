import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  REFERENCE_NINE_CARDS,
  WalletPassShowcaseCard,
} from './WalletPassShowcaseCard';

export interface CardCoverflowStageProps {
  activeIndex: number;
  onChangeIndex: (nextIndex: number) => void;
  showRadialBg?: boolean;
  className?: string;
}

/**
 * Interactive 3D coverflow stage supporting:
 * - Direct touch & mouse/trackpad horizontal swipe/drag on the cards
 * - Tap/click side cards to center them (suppressed during drag)
 * - Keyboard Left/Right arrow navigation
 * - Responsive card spacing for 320px phones through large desktops
 */
export function CardCoverflowStage({
  activeIndex,
  onChangeIndex,
  showRadialBg = false,
  className = '',
}: CardCoverflowStageProps) {
  const total = REFERENCE_NINE_CARDS.length;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = useState(1160);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    lockedAxis: 'x' | 'y' | null;
    moved: boolean;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    lockedAxis: null,
    moved: false,
  });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateWidth = () => {
      setStageWidth(el.getBoundingClientRect().width || window.innerWidth);
    };
    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  function getOffset(idx: number) {
    let diff = idx - activeIndex;
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
    return diff;
  }

  function stepPrev() {
    onChangeIndex((activeIndex - 1 + total) % total);
  }

  function stepNext() {
    onChangeIndex((activeIndex + 1) % total);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lockedAxis: null,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
    setIsDragging(true);
    setDragOffset(0);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;

    if (!st.lockedAxis) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      st.lockedAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (st.lockedAxis === 'y') return;

    if (Math.abs(dx) > 10) {
      st.moved = true;
    }
    // Gentle resistance at very large drag distances
    const clamped = Math.max(-280, Math.min(280, dx));
    setDragOffset(clamped);
  }

  function finishDrag(e: React.PointerEvent<HTMLDivElement>) {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const dx = e.clientX - st.startX;
    const didHorizontalSwipe = st.lockedAxis === 'x' && Math.abs(dx) > 42;

    if (didHorizontalSwipe) {
      if (dx < 0) stepNext();
      else stepPrev();
    }

    st.pointerId = null;
    st.lockedAxis = null;
    setIsDragging(false);
    setDragOffset(0);

    // Clear moved flag on next tick so click handler can suppress drag-releases
    window.setTimeout(() => {
      dragStateRef.current.moved = false;
    }, 50);
  }

  const isMobile = stageWidth < 560;
  const stepX = isMobile
    ? Math.max(115, Math.min(175, Math.round(stageWidth * 0.42)))
    : stageWidth < 860
      ? 195
      : 235;
  const centerScale = stageWidth < 360 ? 0.84 : stageWidth < 420 ? 0.92 : 1;
  const maxVisibleOffset = isMobile ? 2 : 3;
  const dragProgress = dragOffset / stepX;

  return (
    <div
      ref={stageRef}
      data-testid="card-coverflow-stage"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepPrev();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepNext();
        }
      }}
      tabIndex={0}
      aria-roledescription="carousel"
      aria-label="Loyalty card types carousel. Swipe or use arrow keys to browse cards."
      className={`relative mx-auto flex h-[390px] w-full max-w-[1160px] select-none items-center justify-center overflow-x-clip rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-[#111111] sm:h-[430px] ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      } ${className}`}
      style={{
        perspective: '1300px',
        touchAction: 'pan-y',
        background: showRadialBg
          ? 'radial-gradient(ellipse at center, #F1F1ED 0%, rgba(241,241,237,0.45) 55%, transparent 80%)'
          : undefined,
      }}
    >
      {REFERENCE_NINE_CARDS.map((card, idx) => {
        const rawOffset = getOffset(idx);
        const offset = rawOffset + dragProgress;
        const abs = Math.abs(offset);
        const hidden = abs > maxVisibleOffset + 0.35;

        const translateX = offset * stepX;
        const translateZ = -abs * (isMobile ? 120 : 150);
        const rotateY = Math.abs(offset) < 0.05 ? 0 : offset > 0 ? -16 : 16;
        const scale =
          Math.max(isMobile ? 0.68 : 0.76, 1 - abs * (isMobile ? 0.14 : 0.11)) * centerScale;
        const opacity = hidden ? 0 : abs > maxVisibleOffset ? Math.max(0, 1 - (abs - maxVisibleOffset) / 0.35) : 1;

        return (
          <div
            key={card.slug}
            draggable={false}
            onClick={() => {
              if (dragStateRef.current.moved) return;
              onChangeIndex(idx);
            }}
            role="button"
            tabIndex={hidden ? -1 : 0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onChangeIndex(idx);
              }
            }}
            aria-label={`Select ${card.title} card`}
            aria-hidden={hidden}
            className={`absolute ease-out ${isDragging ? 'transition-none' : 'transition-all duration-300'} ${
              hidden ? 'pointer-events-none' : ''
            }`}
            style={{
              zIndex: hidden ? 0 : Math.round(20 - abs * 2),
              opacity,
              transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
            }}
          >
            <div className="pointer-events-none">
              <WalletPassShowcaseCard spec={card} />
            </div>
            {/* Subtle mirrored floor reflection */}
            <div
              aria-hidden="true"
              className="pointer-events-none mt-1 h-10 overflow-hidden opacity-20 blur-[1px] sm:h-12"
              style={{
                transform: 'scaleY(-1)',
                maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.6), transparent)',
                WebkitMaskImage:
                  'linear-gradient(to bottom, rgba(0,0,0,0.6), transparent)',
              }}
            >
              <WalletPassShowcaseCard spec={card} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function CardCoverflow() {
  const [activeIndex, setActiveIndex] = useState(0);
  const total = REFERENCE_NINE_CARDS.length;
  const activeCard = REFERENCE_NINE_CARDS[activeIndex];

  function prev() {
    setActiveIndex((i) => (i - 1 + total) % total);
  }

  function next() {
    setActiveIndex((i) => (i + 1) % total);
  }

  const signupPayload = encodeURIComponent(
    JSON.stringify({
      cardType: activeCard.slug,
      primaryColor: activeCard.bgColor,
      accentColor: activeCard.accentColor,
    }),
  );

  return (
    <section
      id="design"
      aria-labelledby="design-title"
      className="scroll-mt-20 overflow-x-clip bg-white py-14 sm:py-20"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="mk-eyebrow">Make your card</p>
          <h2
            id="design-title"
            className="mk-display mt-2 text-[42px] text-[#111111] sm:text-[76px]"
          >
            <span className="mk-thin">PICK A CARD.</span>{' '}
            <span className="mk-black">MAKE IT YOURS.</span>
          </h2>
          <p className="mt-4 text-sm text-[#5F5F59] sm:text-lg">
            Choose the one that fits how you sell. Swipe cards directly or use the arrows below.
          </p>
        </div>

        <CardCoverflowStage
          activeIndex={activeIndex}
          onChangeIndex={setActiveIndex}
          showRadialBg
          className="mt-8 sm:mt-10"
        />

        {/* Active card label & controls */}
        <div className="mt-4 space-y-4 text-center sm:space-y-5">
          <div>
            <h3 className="font-sans text-2xl font-bold text-[#111111]">{activeCard.title}</h3>
            <p className="mt-1 text-sm text-[#5F5F59]">{activeCard.description}</p>
            <p className="mt-1.5 text-[11px] font-medium text-[#5F5F59]/80 sm:hidden">
              ← Swipe cards to explore ({activeIndex + 1}/{total}) →
            </p>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={prev}
              aria-label="Card before"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#E3E3DD] bg-white text-[#111111] shadow-sm transition-colors hover:border-[#111111]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <Link
              to={`/signup?design=${signupPayload}`}
              className="mk-btn mk-btn-primary rounded-full px-6 sm:px-8"
            >
              Make this card
            </Link>

            <button
              type="button"
              onClick={next}
              aria-label="Next card"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#E3E3DD] bg-white text-[#111111] shadow-sm transition-colors hover:border-[#111111]"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
