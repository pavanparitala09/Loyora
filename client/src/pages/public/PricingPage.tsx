import { PricingSection } from '@/components/marketing/PricingSection';
import { FaqSection } from '@/components/marketing/FaqSection';
import { BottomCtaSection } from '@/components/marketing/BottomCtaSection';

export function PricingPage() {
  return (
    <div className="mk-root pt-16">
      <PricingSection id="pricing-page" />
      <FaqSection id="pricing-faq" />
      <BottomCtaSection />
    </div>
  );
}
