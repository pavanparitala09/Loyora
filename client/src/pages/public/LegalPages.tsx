import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BottomCtaSection } from '@/components/marketing/BottomCtaSection';

const LEGAL_NAV = [
  { to: '/terms', label: 'Terms of service' },
  { to: '/privacy', label: 'Privacy policy' },
  { to: '/refunds', label: 'Refund policy' },
  { to: '/support', label: 'Support' },
];

function LegalShell({ title, children }: { title: string; children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <div className="mk-root pt-24">
      <section className="bg-white py-16">
        <div className="mx-auto max-w-[920px] px-4 sm:px-6">
          <nav className="flex flex-wrap gap-2 border-b border-[#E3E3DD] pb-5">
            {LEGAL_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  pathname === item.to
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#F1F1ED] text-[#5F5F59] hover:text-[#111111]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <h1 className="mk-display mt-8 text-[46px] text-[#111111] sm:text-[72px]">
            <span className="mk-black">{title}</span>
          </h1>
          <p className="mt-2 text-xs text-[#5F5F59]">Last updated December 11, 2026</p>

          <div className="mt-8 space-y-5 rounded-2xl border border-[#E3E3DD] bg-[#F1F1ED] p-8 text-sm leading-relaxed text-[#111111]">
            {children}
          </div>
        </div>
      </section>
      <BottomCtaSection />
    </div>
  );
}

export function TermsPage() {
  return (
    <LegalShell title="TERMS OF SERVICE">
      <p>
        You must be at least 18 years old and authorized to act on behalf of the business you
        register on Fourth Visit. You are responsible for keeping owner and staff credentials
        confidential.
      </p>
      <p>
        Every new shop starts on the Starter allowance (your first 100 stamps free, with every
        feature included). Paid Unlimited subscriptions renew automatically on a monthly or annual
        cycle unless cancelled before renewal.
      </p>
      <p>
        Cancelled or expired subscriptions never delete existing customer loyalty cards or visit
        history. You retain read access and may resume issuing stamps anytime.
      </p>
    </LegalShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell title="PRIVACY POLICY">
      <p>
        Fourth Visit collects shop owner and staff account details (name, email, hashed password,
        locations, and card designs) plus minimal customer loyalty data (first name and optional
        email, WhatsApp number, or birthday month/day) solely to run each shop’s loyalty program.
      </p>
      <p>
        All business tenant records are isolated per shop. Customers can delete their loyalty card
        at any time directly from their digital pass page or request data removal via{' '}
        <a href="mailto:hello@fourthvisit.com" className="font-semibold underline decoration-[#B8F000] decoration-2">
          hello@fourthvisit.com
        </a>
        .
      </p>
    </LegalShell>
  );
}

export function RefundsPage() {
  return (
    <LegalShell title="REFUND POLICY">
      <p>
        You can cancel your subscription anytime from your Plan & Billing page. Your plan remains
        active through the end of the current paid billing cycle.
      </p>
      <p>
        Your first paid subscription charge is eligible for a full refund within 14 days of payment
        by contacting{' '}
        <a href="mailto:hello@fourthvisit.com" className="font-semibold underline decoration-[#B8F000] decoration-2">
          hello@fourthvisit.com
        </a>
        . Subsequent renewals are non-refundable except for verified duplicate or post-cancellation
        charges.
      </p>
    </LegalShell>
  );
}

export function SupportPage() {
  return (
    <LegalShell title="SUPPORT">
      <p>
        Need help setting up your digital loyalty card, printing your counter poster, or configuring
        staff logins?
      </p>
      <p>
        Email us at{' '}
        <a href="mailto:hello@fourthvisit.com" className="font-semibold underline decoration-[#B8F000] decoration-2">
          hello@fourthvisit.com
        </a>{' '}
        or request a free done-for-you card design at{' '}
        <Link to="/design" className="font-semibold underline decoration-[#B8F000] decoration-2">
          /design
        </Link>
        .
      </p>
    </LegalShell>
  );
}
