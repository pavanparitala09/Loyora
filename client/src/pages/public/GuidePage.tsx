import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, PlayCircle } from 'lucide-react';
import { BottomCtaSection } from '@/components/marketing/BottomCtaSection';

type LangCode = 'en' | 'hi' | 'te';

const GUIDE_GROUPS = [
  {
    group: 'GETTING STARTED',
    items: [
      { slug: 'make-your-card', title: 'Make your card', desc: 'Pick a card style, add your shop details, and choose your colors.' },
      { slug: 'save-and-confirm', title: 'Save and confirm', desc: 'Save your card to your account and verify your email.' },
      { slug: 'find-your-way', title: 'Find your way around', desc: 'A quick tour of your dashboard, customers list, and analytics.' },
      { slug: 'print-your-code', title: 'Print your counter code', desc: 'Export a counter poster, table tent, or Instagram story QR.' },
    ],
  },
  {
    group: 'FOR YOUR CUSTOMERS',
    items: [
      { slug: 'apple-wallet', title: 'Apple Wallet', desc: 'How iPhone customers add and update your card.' },
      { slug: 'google-wallet', title: 'Google Wallet', desc: 'How Android customers add and keep your pass in Google Wallet.' },
    ],
  },
  {
    group: 'AT THE COUNTER',
    items: [
      { slug: 'give-a-stamp', title: 'Give a stamp', desc: 'Scan a customer pass or display the 20s rotating counter QR.' },
      { slug: 'give-the-reward', title: 'Give the reward', desc: 'Redeem completed cards and automatically reset for the next cycle.' },
      { slug: 'change-the-look', title: 'Change the look', desc: 'Update your logo, photo, or colors anytime without reprinting QRs.' },
      { slug: 'change-the-reward', title: 'Change the reward', desc: 'Adjust stamp targets, halfway gifts, or points thresholds.' },
      { slug: 'your-staff', title: 'Your staff', desc: 'Create individual logins and track stamps issued per team member.' },
    ],
  },
  {
    group: 'BRINGING THEM BACK',
    items: [
      { slug: 'send-a-message', title: 'Send a message', desc: 'Broadcast segmented lock-screen and email offers with quiet hours.' },
      { slug: 'automatic-messages', title: 'Automatic messages', desc: 'Enable win-back nudges and birthday bonus rewards.' },
      { slug: 'near-your-shop', title: 'Near your shop', desc: 'Add store coordinates so passes pop up when regulars walk by.' },
      { slug: 'google-reviews', title: 'Google reviews', desc: 'Route happy regulars to Google Reviews and issues privately to you.' },
    ],
  },
];

const TRANSLATIONS: Record<LangCode, { heading: string; videoBtn: string }> = {
  en: { heading: 'HOW TO USE FOURTH VISIT', videoBtn: 'Watch every guide as a video' },
  hi: { heading: 'फोर्थ विज़िट का उपयोग कैसे करें', videoBtn: 'सभी गाइड वीडियो के रूप में देखें' },
  te: { heading: 'ఫోర్త్ విజిట్‌ను ఎలా ఉపయోగించాలి', videoBtn: 'ప్రతి గైడ్‌ను వీడియోగా చూడండి' },
};

export function GuidePage() {
  const { topic } = useParams();
  const [lang, setLang] = useState<LangCode>('en');

  const activeGuide = topic
    ? GUIDE_GROUPS.flatMap((g) => g.items).find((i) => i.slug === topic)
    : null;

  return (
    <div className="mk-root pt-24">
      <section className="bg-white py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <div className="inline-flex items-center gap-1 rounded-full border border-[#E3E3DD] bg-[#F1F1ED] p-1">
            {[
              { code: 'te' as const, label: 'తెలుగు' },
              { code: 'hi' as const, label: 'हिन्दी' },
              { code: 'en' as const, label: 'English' },
            ].map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  lang === item.code ? 'bg-[#111111] text-white' : 'text-[#5F5F59] hover:text-[#111111]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <h1 className="mk-display mt-5 text-[46px] text-[#111111] sm:text-[78px]">
            <span className="mk-black">{TRANSLATIONS[lang].heading}</span>
          </h1>

          <div className="mt-5">
            <Link to={`/videos/${lang}`} className="mk-btn mk-btn-ghost mk-btn-sm">
              <PlayCircle className="h-4 w-4" />
              {TRANSLATIONS[lang].videoBtn}
            </Link>
          </div>

          {activeGuide && (
            <div className="mt-8 rounded-2xl border border-[#111111] bg-[#F1F1ED] p-7">
              <p className="mk-eyebrow">Guide Topic</p>
              <h2 className="mt-2 text-2xl font-bold text-[#111111]">{activeGuide.title}</h2>
              <p className="mt-2 text-base text-[#5F5F59]">{activeGuide.desc}</p>
              <Link to="/guide" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#111111] underline decoration-[#B8F000] decoration-2">
                ← Back to all 15 guides
              </Link>
            </div>
          )}

          <div className="mt-12 space-y-12">
            {GUIDE_GROUPS.map((grp) => (
              <div key={grp.group}>
                <h2 className="mk-eyebrow mb-4">{grp.group}</h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {grp.items.map((item) => (
                    <Link
                      key={item.slug}
                      to={`/guide/${item.slug}`}
                      className="group flex flex-col justify-between rounded-2xl border border-[#E3E3DD] bg-[#F1F1ED] p-6 transition-colors hover:border-[#111111] hover:bg-white"
                    >
                      <div>
                        <h3 className="text-lg font-bold text-[#111111]">{item.title}</h3>
                        <p className="mt-2 text-sm text-[#5F5F59]">{item.desc}</p>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#111111]">
                        Read guide <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <BottomCtaSection />
    </div>
  );
}

export function VideosPage() {
  const { lang } = useParams();
  const languages = [
    { code: 'te', name: 'తెలుగు', subtitle: '15 walkthrough guides in Telugu' },
    { code: 'hi', name: 'हिन्दी', subtitle: '15 walkthrough guides in Hindi' },
    { code: 'en', name: 'English', subtitle: '15 walkthrough guides in English' },
  ];

  return (
    <div className="mk-root pt-24">
      <section className="bg-white py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <p className="mk-eyebrow">Walkthroughs</p>
          <h1 className="mk-display mt-3 text-[48px] text-[#111111] sm:text-[82px]">
            <span className="mk-black">HOW-TO VIDEOS</span>
          </h1>
          <p className="mt-3 text-base text-[#5F5F59]">
            {lang
              ? `Showing walkthrough library for language: ${lang.toUpperCase()}`
              : 'Pick your preferred language to view all 15 setup & counter tutorials.'}
          </p>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {languages.map((item) => (
              <Link
                key={item.code}
                to={`/videos/${item.code}`}
                className={`rounded-2xl border p-8 transition-colors ${
                  lang === item.code
                    ? 'border-[#111111] bg-[#B8F000]'
                    : 'border-[#E3E3DD] bg-[#F1F1ED] hover:border-[#111111]'
                }`}
              >
                <p className="mk-eyebrow">15 Guides</p>
                <h2 className="mt-3 text-3xl font-bold text-[#111111]">{item.name}</h2>
                <p className="mt-2 text-sm text-[#5F5F59]">{item.subtitle}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <BottomCtaSection />
    </div>
  );
}
