import { Plus } from 'lucide-react';

export const REFERENCE_FAQ_ITEMS = [
  {
    q: 'Do my customers need to download an app?',
    a: 'No. They scan the poster or tap the stand on your counter, and the card goes into Apple Wallet or Google Wallet. No app and no account.',
  },
  {
    q: 'Does it work on Android phones?',
    a: 'Yes. iPhone users get the card in Apple Wallet and Android users get it in Google Wallet. Both update the same way when you stamp.',
  },
  {
    q: 'Can you design the card for me?',
    a: 'Yes, for free. Send your shop’s details and logo at fourthvisit.com/design, with no password needed, and we email you the finished card within 1 working day.',
  },
  {
    q: 'Can I use points or a membership instead of stamps?',
    a: 'Yes. Pick from nine kinds of card: stamps, a challenge, spin to win, points, levels, a prepaid balance, a membership, a visit pack or a coupon.',
  },
  {
    q: 'How does stamping work at the counter?',
    a: 'Staff scan the code on the customer’s card, or the customer scans the code on any old tablet by the till. The code changes every 20 seconds and each card gets one stamp per visit, so it is hard to cheat.',
  },
  {
    q: 'What messages will my customers see?',
    a: 'A short lock screen note with each stamp. You can also turn on win-back messages, birthday rewards and your own offers.',
  },
  {
    q: 'What happens to my customers’ data?',
    a: 'It is kept per shop and only used to run your card. A customer can delete their card at any time.',
  },
  {
    q: 'How much does it cost?',
    a: 'You start on the Starter plan: your first 100 stamps are free, with every feature included and no card needed. After that the Unlimited plan is $8 a month for your first year, then $29 a month, or $290 a year.',
  },
];

export function FaqSection({ id = 'faq' }: { id?: string }) {
  return (
    <section id={id} aria-labelledby="faq-title" className="scroll-mt-28 bg-white py-20">
      <div className="mx-auto grid max-w-[1320px] gap-12 px-4 sm:px-6 lg:grid-cols-12">
        {/* Left sticky column */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <p className="mk-eyebrow">FAQ</p>
            <h2
              id="faq-title"
              className="mk-display mt-2 text-[46px] text-[#111111] sm:text-[62px]"
            >
              <div className="mk-black">QUESTIONS</div>
              <div className="mk-thin">FROM THE COUNTER.</div>
            </h2>
            <p className="mt-4 max-w-sm text-base text-[#5F5F59]">
              The things shop owners ask us before they print the poster.
            </p>
          </div>
        </div>

        {/* Right 8 <details> accordions */}
        <div className="border-t border-[#E3E3DD] lg:col-span-7">
          {REFERENCE_FAQ_ITEMS.map((item, idx) => (
            <details key={item.q} open={idx === 0} className="mk-faq group">
              <summary className="flex items-center justify-between gap-4 py-5 text-left text-base font-bold text-[#111111] sm:text-lg">
                <span>{item.q}</span>
                <span className="mk-faq-plus flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E3E3DD] bg-[#F1F1ED] text-[#111111]">
                  <Plus className="h-4 w-4" />
                </span>
              </summary>
              <div className="pb-5 pr-10 text-[15px] leading-relaxed text-[#5F5F59]">{item.a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
