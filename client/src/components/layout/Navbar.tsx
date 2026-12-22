import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Equal, X } from 'lucide-react';
import { CloverLogo } from '@/components/marketing/CloverLogo';

const NAV_ITEMS = [
  { label: 'How it works', href: '/#how' },
  { label: 'Make your card', href: '/#design' },
  { label: 'Card types', href: '/cards' },
  { label: 'Pricing', href: '/#pricing' },
  { label: 'FAQ', href: '/#faq' },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      data-scrolled={scrolled ? 'true' : 'false'}
      className="mk-nav fixed inset-x-0 top-0 z-50 h-[68px]"
    >
      <nav
        aria-label="Primary"
        className="mx-auto flex h-[68px] max-w-[1320px] items-center justify-between px-4 sm:px-6"
      >
        <Link
          to="/"
          onClick={() => setDrawerOpen(false)}
          className="flex items-center gap-2.5 text-[#111111]"
        >
          <CloverLogo leafColor="#111111" accentColor="#B8F000" />
          <span className="font-sans text-[17px] font-bold tracking-tight uppercase">
            LOYORA
          </span>
        </Link>

        <div className="hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.map((item) =>
            item.href.startsWith('/#') ? (
              <a key={item.label} href={item.href} className="mk-nav-link">
                {item.label}
              </a>
            ) : (
              <Link key={item.label} to={item.href} className="mk-nav-link">
                {item.label}
              </Link>
            ),
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link to="/login" className="mk-nav-link hidden sm:inline-flex">
            Sign in
          </Link>
          <Link to="/signup" className="mk-btn mk-btn-dark mk-btn-sm hidden sm:inline-flex">
            Start free
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={drawerOpen}
            className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border-[1.5px] border-[#111111] bg-white text-[#111111] hover:bg-[#F1F1ED] lg:hidden"
          >
            {drawerOpen ? <X className="h-5 w-5" /> : <Equal className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {drawerOpen && (
        <div className="max-h-[calc(100dvh-68px)] overflow-y-auto border-b border-[#E3E3DD] bg-white px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2 shadow-xl sm:px-6 lg:hidden">
          <div className="mx-auto max-w-[1320px] divide-y divide-[#E3E3DD]">
            {NAV_ITEMS.map((item) =>
              item.href.startsWith('/#') ? (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  className="mk-display flex items-center justify-between py-4 text-[30px] text-[#111111] hover:text-[#5F5F59]"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-5 w-5" />
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.href}
                  onClick={() => setDrawerOpen(false)}
                  className="mk-display flex items-center justify-between py-4 text-[30px] text-[#111111] hover:text-[#5F5F59]"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-5 w-5" />
                </Link>
              ),
            )}
          </div>

          <div className="mx-auto mt-5 grid max-w-[1320px] grid-cols-2 gap-3">
            <Link
              to="/login"
              onClick={() => setDrawerOpen(false)}
              className="mk-btn mk-btn-ghost w-full"
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              onClick={() => setDrawerOpen(false)}
              className="mk-btn mk-btn-primary w-full"
            >
              Start free
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
