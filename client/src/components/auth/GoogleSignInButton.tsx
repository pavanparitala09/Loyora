import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/lib/api';

interface GoogleIdentityGlobal {
  accounts?: {
    id?: {
      initialize: (config: {
        client_id: string;
        callback: (response: { credential: string }) => void;
        auto_select?: boolean;
      }) => void;
      renderButton: (
        parent: HTMLElement,
        options: {
          theme?: 'outline' | 'filled_blue' | 'filled_black';
          size?: 'large' | 'medium' | 'small';
          text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
          shape?: 'rectangular' | 'pill' | 'circle' | 'square';
          width?: number;
        },
      ) => void;
    };
  };
}

function getGoogleIdentity(): GoogleIdentityGlobal | undefined {
  return (window as unknown as { google?: GoogleIdentityGlobal }).google;
}

export interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void;
  onError?: (message: string) => void;
  width?: number;
  disabled?: boolean;
}

let cachedScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (getGoogleIdentity()?.accounts?.id) return Promise.resolve();
  if (cachedScriptPromise) return cachedScriptPromise;

  cachedScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    const cleanupAndReject = (scriptEl: HTMLScriptElement | null, error: Error) => {
      cachedScriptPromise = null;
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
      reject(error);
    };

    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => cleanupAndReject(existing, new Error('Failed to load Google Sign-In')),
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      cleanupAndReject(script, new Error('Failed to load Google Sign-In script'));
    document.head.appendChild(script);
  });

  return cachedScriptPromise;
}

export function GoogleSignInButton({
  onCredential,
  onError,
  width = 340,
  disabled = false,
}: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const callbackRef = useRef(onCredential);
  const disabledRef = useRef(disabled);
  const [clientId, setClientId] = useState<string>(
    (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? '',
  );
  const [loadingConfig, setLoadingConfig] = useState(!clientId);
  const [scriptError, setScriptError] = useState<string | null>(null);

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  useEffect(() => {
    if (clientId) {
      setLoadingConfig(false);
      return;
    }
    apiRequest<{ googleClientId: string }>('/auth/config')
      .then((res) => {
        if (res.googleClientId) setClientId(res.googleClientId.trim());
      })
      .catch(() => {})
      .finally(() => setLoadingConfig(false));
  }, [clientId]);

  useEffect(() => {
    if (!clientId || !containerRef.current || disabled) return;
    let cancelled = false;

    loadGoogleIdentityScript()
      .then(() => {
        const gsi = getGoogleIdentity()?.accounts?.id;
        if (cancelled || !containerRef.current || !gsi) return;
        containerRef.current.innerHTML = '';
        gsi.initialize({
          client_id: clientId,
          callback: (resp) => {
            if (cancelled || disabledRef.current) return;
            if (resp.credential) {
              callbackRef.current(resp.credential);
            } else {
              onError?.('Google did not return a valid credential.');
            }
          },
        });
        gsi.renderButton(containerRef.current, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          width: Math.min(400, Math.max(220, width)),
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setScriptError(err instanceof Error ? err.message : 'Google Sign-In failed to load');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, width, disabled, onError]);

  if (loadingConfig) {
    return (
      <div className="mx-auto flex h-11 w-full max-w-[340px] items-center justify-center rounded-full border border-[#E3E3DD] bg-[#F4F3EE] text-xs font-medium text-[#5F5F59]">
        Loading Google Sign-In…
      </div>
    );
  }

  if (!clientId) {
    return (
      <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center">
        <p className="text-xs font-bold text-amber-900">Google OAuth Client ID Not Set Yet</p>
        <p className="text-[11px] leading-relaxed text-amber-800">
          Add <code className="font-mono font-semibold">GOOGLE_OAUTH_CLIENT_ID</code> and{' '}
          <code className="font-mono font-semibold">VITE_GOOGLE_CLIENT_ID</code> to your{' '}
          <code className="font-mono">.env</code> (and Render/Vercel env) to enable{' '}
          <strong>Continue with Google</strong>.
        </p>
      </div>
    );
  }

  if (scriptError) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-center text-xs text-rose-700">
        {scriptError}
      </div>
    );
  }

  return (
    <div
      className={`flex justify-center ${disabled ? 'pointer-events-none opacity-50' : ''}`}
      ref={containerRef}
    />
  );
}
