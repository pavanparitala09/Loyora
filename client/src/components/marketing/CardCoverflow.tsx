import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  REFERENCE_NINE_CARDS,
  WalletPassShowcaseCard,
} from './WalletPassShowcaseCard';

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

  function getOffset(idx: number) {
    let diff = idx - activeIndex;
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
    return diff;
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
      className="scroll-mt-20 overflow-x-clip bg-white py-20"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="mk-eyebrow">Make your card</p>
          <h2
            id="design-title"
            className="mk-display mt-2 text-[48px] text-[#111111] sm:text-[76px]"
          >
            <span className="mk-thin">PICK A CARD.</span>{' '}
            <span className="mk-black">MAKE IT YOURS.</span>
          </h2>
          <p className="mt-4 text-base text-[#5F5F59] sm:text-lg">
            Choose the one that fits how you sell. A few questions later, it is ready for your
            customers.
          </p>
        </div>

        {/* 3D Coverflow Stage matching reference stone gradient */}
        <div
          className="relative mx-auto mt-10 flex h-[430px] max-w-[1160px] items-center justify-center rounded-3xl"
          style={{
            perspective: '1300px',
            background:
              'radial-gradient(ellipse at center, #F1F1ED 0%, rgba(241,241,237,0.45) 55%, transparent 80%)',
          }}
        >
          {REFERENCE_NINE_CARDS.map((card, idx) => {
            const offset = getOffset(idx);
            const abs = Math.abs(offset);
            const hidden = abs > 3;

            const translateX = offset * 235;
            const translateZ = -abs * 150;
            const rotateY = offset === 0 ? 0 : offset > 0 ? -16 : 16;
            const scale = offset === 0 ? 1 : Math.max(0.76, 1 - abs * 0.11);
            const opacity = hidden ? 0 : 1;

            return (
              <div
                key={card.slug}
                onClick={() => setActiveIndex(idx)}
                role="button"
                tabIndex={hidden ? -1 : 0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setActiveIndex(idx);
                }}
                aria-label={`Select ${card.title} card`}
                aria-hidden={hidden}
                className={`absolute cursor-pointer transition-all duration-300 ease-out ${
                  hidden ? 'pointer-events-none' : ''
                }`}
                style={{
                  zIndex: hidden ? 0 : 20 - abs,
                  opacity,
                  transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                }}
              >
                <WalletPassShowcaseCard spec={card} />
                {/* Subtle mirrored floor reflection */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none mt-1 h-12 overflow-hidden opacity-20 blur-[1px]"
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

        {/* Active card label & controls */}
        <div className="mt-4 space-y-5 text-center">
          <div>
            <h3 className="font-sans text-2xl font-bold text-[#111111]">{activeCard.title}</h3>
            <p className="mt-1 text-sm text-[#5F5F59]">{activeCard.description}</p>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={prev}
              aria-label="Card before"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E3E3DD] bg-white text-[#111111] shadow-sm transition-colors hover:border-[#111111]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <Link
              to={`/signup?design=${signupPayload}`}
              className="mk-btn mk-btn-primary rounded-full px-8"
            >
              Make this card
            </Link>

            <button
              type="button"
              onClick={next}
              aria-label="Next card"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E3E3DD] bg-white text-[#111111] shadow-sm transition-colors hover:border-[#111111]"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
