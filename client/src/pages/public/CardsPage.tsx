import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import {
  REFERENCE_NINE_CARDS,
  WalletPassShowcaseCard,
} from '@/components/marketing/WalletPassShowcaseCard';
import { BottomCtaSection } from '@/components/marketing/BottomCtaSection';

export function CardsPage() {
  return (
    <div className="mk-root pt-24">
      <section className="bg-white py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <p className="mk-eyebrow">Card types</p>
          <h1 className="mk-display mt-3 max-w-[980px] text-[48px] text-[#111111] sm:text-[82px]">
            <span className="mk-black">NINE KINDS OF CARD.</span>{' '}
            <span className="mk-thin">PICK THE ONE THAT FITS HOW YOU SELL.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-[#5F5F59]">
            Every card type lives natively inside Apple Wallet and Google Wallet, and comes with
            its own counter workflow and server-side validation.
          </p>

          {/* 3-column grid of all 9 cards */}
          <div className="mt-14 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
            {REFERENCE_NINE_CARDS.map((card, idx) => {
              const designParam = encodeURIComponent(
                JSON.stringify({
                  cardType: card.slug,
                  primaryColor: card.bgColor,
                  accentColor: card.accentColor,
                }),
              );
              return (
                <article
                  key={card.slug}
                  className="flex flex-col justify-between rounded-[24px] border border-[#E3E3DD] bg-[#F1F1ED] p-6"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="mk-eyebrow">
                        CARD {idx + 1} OF {REFERENCE_NINE_CARDS.length}
                      </span>
                    </div>

                    <div className="my-6 flex justify-center">
                      <WalletPassShowcaseCard spec={card} />
                    </div>

                    <h2 className="mk-display text-[32px] font-black text-[#111111]">
                      {card.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#5F5F59]">
                      {card.description}
                    </p>

                    {card.bullets && (
                      <ul className="mt-4 space-y-2 border-t border-[#E3E3DD] pt-4">
                        {card.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-2 text-xs text-[#111111]">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111111]" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="mt-6 space-y-4 border-t border-[#E3E3DD] pt-4">
                    <p className="text-xs text-[#5F5F59]">
                      <strong className="text-[#111111]">Good for:</strong> {card.goodFor}
                    </p>
                    <Link
                      to={`/signup?design=${designParam}`}
                      className="mk-btn mk-btn-primary mk-btn-sm w-full"
                    >
                      Make this card
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Not sure which one fits? CTA box */}
          <div className="mt-14 flex flex-col justify-between gap-6 rounded-[24px] border border-[#E3E3DD] bg-[#F1F1ED] p-8 sm:flex-row sm:items-center">
            <div>
              <h2 className="mk-display text-[32px] font-black text-[#111111]">
                NOT SURE WHICH ONE FITS?
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[#5F5F59]">
                Tell us what kind of shop you run and we’ll design and recommend the right loyalty
                card for free within 1 working day.
              </p>
            </div>
            <Link to="/design" className="mk-btn mk-btn-ghost shrink-0">
              We’ll design it for free
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <BottomCtaSection />
    </div>
  );
}
