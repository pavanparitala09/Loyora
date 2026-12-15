import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export function BottomCtaSection() {
  return (
    <section aria-labelledby="cta-title" className="bg-[#B8F000] py-20 text-[#111111]">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <h2
          id="cta-title"
          className="mk-display text-[54px] text-[#111111] sm:text-[96px] lg:text-[132px]"
        >
          <div className="mk-thin">SOMEONE IS ON THEIR</div>
          <div className="mk-thin">FIRST VISIT</div>
          <div className="mk-black">RIGHT NOW.</div>
        </h2>

        <div className="mt-10 flex flex-col justify-between gap-6 border-t border-[#111111]/15 pt-8 lg:flex-row lg:items-end">
          <p className="max-w-lg text-lg leading-relaxed text-[#111111]/85">
            Give them a reason to make it four. Make your card, put the poster on your counter and
            start stamping today.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/signup" className="mk-btn mk-btn-dark">
              Start free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/pricing" className="mk-btn mk-btn-ghost">
              See pricing
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
