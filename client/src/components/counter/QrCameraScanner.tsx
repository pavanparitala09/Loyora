import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function QrCameraScanner({
  onScanSuccess,
}: {
  onScanSuccess: (decodedText: string) => void;
}) {
  const scannerId = useId().replace(/:/g, '_');
  const [active, setActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });

  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    const qr = new Html5Qrcode(scannerId);
    scannerRef.current = qr;

    qr.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (decodedText) => {
        const now = Date.now();
        if (
          lastScanRef.current.text === decodedText &&
          now - lastScanRef.current.at < 3000
        ) {
          return;
        }
        lastScanRef.current = { text: decodedText, at: now };
        onScanSuccess(decodedText);
      },
      () => {
        // ignore frame decode misses
      },
    ).catch((err) => {
      if (!cancelled) {
        setCamError(
          err instanceof Error
            ? err.message
            : 'Camera unavailable. Use HTTPS or paste the customer code below.',
        );
        setActive(false);
      }
    });

    return () => {
      cancelled = true;
      if (qr.isScanning) {
        void qr.stop().catch(() => {});
      }
      scannerRef.current = null;
    };
  }, [active, scannerId, onScanSuccess]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#5F5F59]">
          Point your camera at a customer’s unique pass QR code to stamp automatically.
        </p>
        <Button
          type="button"
          size="sm"
          variant={active ? 'danger' : 'primary'}
          onClick={() => {
            setCamError(null);
            setActive((v) => !v);
          }}
        >
          {active ? (
            <>
              <CameraOff className="h-4 w-4" />
              Stop Camera
            </>
          ) : (
            <>
              <Camera className="h-4 w-4" />
              Scan Customer QR with Camera
            </>
          )}
        </Button>
      </div>

      {camError && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-800">
          {camError}
        </p>
      )}

      {active && (
        <div
          id={scannerId}
          className="mx-auto max-w-[320px] overflow-hidden rounded-2xl border border-[#E3E3DD] bg-black"
        />
      )}
    </div>
  );
}
