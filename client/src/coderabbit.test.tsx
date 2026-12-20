import { fireEvent, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GoogleSignInButton } from './components/auth/GoogleSignInButton';

describe('CodeRabbit Frontend Regression Tests (CR-12, CR-13)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    document.head.innerHTML = '';
    delete (window as unknown as { google?: unknown }).google;
  });

  it('CR-12: removes failed Google script element and retries cleanly with a fresh script', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: { googleClientId: 'test-client.apps.googleusercontent.com' },
        }),
      }),
    );

    const { unmount } = render(<GoogleSignInButton onCredential={vi.fn()} />);
    await waitFor(() => {
      expect(document.querySelector('script[src="https://accounts.google.com/gsi/client"]')).toBeTruthy();
    });

    const firstScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    )!;
    fireEvent.error(firstScript);

    await waitFor(() => {
      expect(document.querySelector('script[src="https://accounts.google.com/gsi/client"]')).toBeNull();
    });
    unmount();

    // Retry mounting should insert a fresh script element
    render(<GoogleSignInButton onCredential={vi.fn()} />);
    await waitFor(() => {
      expect(document.querySelector('script[src="https://accounts.google.com/gsi/client"]')).toBeTruthy();
    });
  });

  it('CR-13: ignores stale Google credential callback once disabled becomes true or unmounted', async () => {
    let capturedCallback = null as ((resp: { credential: string }) => void) | null;
    const initialize = vi.fn((cfg: { callback: (resp: { credential: string }) => void }) => {
      capturedCallback = cfg.callback;
    });
    (window as unknown as { google?: unknown }).google = {
      accounts: {
        id: {
          initialize,
          renderButton: vi.fn(),
        },
      },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: { googleClientId: 'test-client.apps.googleusercontent.com' },
        }),
      }),
    );

    const onCredential = vi.fn();
    const { rerender, unmount } = render(
      <GoogleSignInButton onCredential={onCredential} disabled={false} />,
    );
    await waitFor(() => expect(capturedCallback).not.toBeNull());

    capturedCallback!({ credential: 'valid-cred-1' });
    expect(onCredential).toHaveBeenCalledTimes(1);

    rerender(<GoogleSignInButton onCredential={onCredential} disabled={true} />);
    capturedCallback!({ credential: 'stale-cred-while-disabled' });
    expect(onCredential).toHaveBeenCalledTimes(1);

    rerender(<GoogleSignInButton onCredential={onCredential} disabled={false} />);
    await waitFor(() => expect(initialize).toHaveBeenCalledTimes(2));
    capturedCallback!({ credential: 'valid-cred-2' });
    expect(onCredential).toHaveBeenCalledTimes(2);

    unmount();
    capturedCallback!({ credential: 'stale-cred-after-unmount' });
    expect(onCredential).toHaveBeenCalledTimes(2);
  });
});
