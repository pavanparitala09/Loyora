import { FaqSection } from '@/components/marketing/FaqSection';
import { BottomCtaSection } from '@/components/marketing/BottomCtaSection';

export function FaqPage() {
  return (
    <div className="mk-root pt-16">
      <FaqSection id="faq-page" />
      <BottomCtaSection />
    </div>
  );
}
