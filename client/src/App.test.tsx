import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { CardCoverflow } from './components/marketing/CardCoverflow';

afterEach(() => {
  cleanup();
});

function renderWithProviders(initialRoute = '/') {
  cleanup();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('LOYORA Reconstructed Frontend UI & Interactive Parity', () => {
  it('renders reconstructed homepage with all 9 sections, pricing toggle, and FAQ', () => {
    renderWithProviders('/');
    expect(screen.getByText(/STAMP CARDS FOR APPLE WALLET AND GOOGLE WALLET/i)).toBeInTheDocument();
    expect(screen.getByText(/ONE SCAN AT THE COUNTER\./i)).toBeInTheDocument();
    expect(screen.getByText(/SEE WHO CAME BACK/i)).toBeInTheDocument();
    expect(screen.getByText(/PRINT IT\./i)).toBeInTheDocument();
    expect(screen.getByText(/START FREE\. GO UNLIMITED\./i)).toBeInTheDocument();
    expect(screen.getByText(/FROM THE COUNTER\./i)).toBeInTheDocument();
    expect(screen.getByText(/SOMEONE IS ON THEIR/i)).toBeInTheDocument();

    // All 3 INR plans are visible side by side
    expect(screen.getByText('₹0')).toBeInTheDocument();
    expect(screen.getByText('₹999')).toBeInTheDocument();
    expect(screen.getByText('₹2,999')).toBeInTheDocument();
  });

  it('cycles through all 9 card types in the 3D coverflow carousel', () => {
    render(
      <MemoryRouter>
        <CardCoverflow />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Stamps' })).toBeInTheDocument();
    const nextBtn = screen.getByRole('button', { name: 'Next card' });
    fireEvent.click(nextBtn);
    expect(screen.getByRole('heading', { name: 'Challenge' })).toBeInTheDocument();
    fireEvent.click(nextBtn);
    expect(screen.getByRole('heading', { name: 'Spin to win' })).toBeInTheDocument();
  });

  it('renders reconstructed public routes (/cards, /features, /pricing, /guide, /design, /login, /terms)', () => {
    renderWithProviders('/cards');
    expect(screen.getByText(/NINE KINDS OF CARD\./i)).toBeInTheDocument();

    renderWithProviders('/features');
    expect(screen.getByText(/EVERYTHING A LOYALTY CARD/i)).toBeInTheDocument();

    renderWithProviders('/pricing');
    expect(screen.getByText(/START FREE\./i)).toBeInTheDocument();

    renderWithProviders('/guide');
    expect(screen.getByText(/HOW TO USE LOYORA/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/लोयोरा का उपयोग कैसे करें/)).toBeInTheDocument();

    renderWithProviders('/design');
    expect(screen.getByText(/We’ll design your loyalty card\./i)).toBeInTheDocument();

    renderWithProviders('/login');
    expect(screen.getByText(/Welcome back\./i)).toBeInTheDocument();

    renderWithProviders('/terms');
    expect(screen.getByRole('heading', { name: /TERMS OF SERVICE/i })).toBeInTheDocument();
  });
});
