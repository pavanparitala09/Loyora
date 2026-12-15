import type { ReactNode } from 'react';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

export function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mk-root flex min-h-screen flex-col bg-white text-[#111111]">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
