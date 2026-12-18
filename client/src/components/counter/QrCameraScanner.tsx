import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, CameraOff, ImageUp, RefreshCw, SwitchCamera } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface QrCameraScannerProps {
  onScanSuccess: (decodedText: string) => void;
  scannerId?: string;
  autoStart?: boolean;
}

interface CameraDevice {
  id: string;
  label: string;
}

export function QrCameraScanner({
  onScanSuccess,
  scannerId = 'qr-reader-station',
  autoStart = false,
}: QrCameraScannerProps) {
  const [active, setActive] = useState(autoStart);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [cameraIndex, setCameraIndex] = useState<number>(0);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastScannedPreview, setLastScannedPreview] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const onScanSuccessRef = useRef(onScanSuccess);
  const lastScanRef = useRef<{ value: string; time: number }>({ value: '', time: 0 });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Keep callback ref fresh so changing parent props (e.g. timer ticks or spend amount)
  // NEVER tears down and restarts the active camera stream.
  useEffect(() => {
    onScanSuccessRef.current = onScanSuccess;
  }, [onScanSuccess]);

  useEffect(() => {
    if (!active) return;

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setError(
        'Camera access requires HTTPS (or localhost). Open this page over https:// or use "Scan from Photo" below.',
      );
      setActive(false);
      return;
    }

    let cancelled = false;
    let isRunning = false;
    const qr = new Html5Qrcode(scannerId, {
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      verbose: false,
    });
    scannerRef.current = qr;
    setStarting(true);
    setError(null);

    async function startCamera() {
      let selectedCamera: string | { facingMode: 'environment' } = { facingMode: 'environment' };

      try {
        const list = await Html5Qrcode.getCameras();
        if (cancelled) return;

        if (list.length > 0) {
          setCameras(list);
          // Pick requested index, or auto-prefer rear/back camera on initial load
          let idx = cameraIndex;
          if (idx >= list.length || (idx === 0 && list.length > 1)) {
            const backIdx = list.findIndex((c) => /back|rear|environment/i.test(c.label));
            if (backIdx !== -1 && idx === 0) {
              idx = backIdx;
            }
          }
          selectedCamera = list[idx]?.id ?? list[0].id;
        }
      } catch {
        // Ignore getCameras failure and let qr.start request environment camera directly
      }

      const config = {
        fps: 15,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
          const side = Math.max(180, Math.min(300, Math.round(minEdge * 0.72)));
          return { width: side, height: side };
        },
        aspectRatio: 1.0,
      };

      const onDecoded = (decodedText: string) => {
        const cleaned = decodedText.trim();
        if (!cleaned) return;
        const now = Date.now();
        if (lastScanRef.current.value === cleaned && now - lastScanRef.current.time < 4000) {
          return;
        }
        lastScanRef.current = { value: cleaned, time: now };
        setLastScannedPreview(cleaned);
        onScanSuccessRef.current(cleaned);
      };

      try {
        await qr.start(selectedCamera, config, onDecoded, () => {});
        isRunning = true;
        if (!cancelled) setStarting(false);
      } catch {
        if (cancelled) return;
        // Fallback: retry with permissive video constraints if exact cameraId failed
        try {
          await qr.start({ facingMode: 'user' }, config, onDecoded, () => {});
          isRunning = true;
          if (!cancelled) setStarting(false);
        } catch (err) {
          if (cancelled) return;
          setStarting(false);
          const msg = err instanceof Error ? err.message : String(err);
          setError(
            msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied')
              ? 'Camera permission blocked. Enable camera access in browser settings or use "Scan from Photo".'
              : `Unable to start camera (${msg || 'unavailable'}). Try switching camera or "Scan from Photo".`,
          );
          setActive(false);
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      scannerRef.current = null;
      if (isRunning) {
        void qr
          .stop()
          .then(() => qr.clear())
          .catch(() => {});
      } else {
        // Handle unmount while startCamera was still resolving
        void Promise.resolve()
          .then(() => qr.stop())
          .then(() => qr.clear())
          .catch(() => {});
      }
    };
  }, [active, scannerId, cameraIndex]);

  async function handleFileScan(file: File) {
    setError(null);
    const tempId = `${scannerId}-file-temp`;
    try {
      // Stop live stream temporarily if active so file scan never conflicts
      if (active) setActive(false);
      const fileQr = new Html5Qrcode(tempId, {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        verbose: false,
      });
      const decoded = await fileQr.scanFile(file, false);
      fileQr.clear();
      const cleaned = decoded.trim();
      if (cleaned) {
        setLastScannedPreview(cleaned);
        onScanSuccessRef.current(cleaned);
      }
    } catch {
      setError('No readable QR code found in that photo. Make sure the QR is bright and centered.');
    }
  }

  function cycleCamera() {
    if (cameras.length < 2) return;
    setCameraIndex((prev) => (prev + 1) % cameras.length);
  }

  return (
    <div className="space-y-3">
      {/* Hidden mount node for photo-upload QR decoding */}
      <div id={`${scannerId}-file-temp`} className="hidden" />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={active ? 'outline' : 'primary'}
            size="sm"
            onClick={() => {
              setError(null);
              setActive((prev) => !prev);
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
                Start Camera Scanner
              </>
            )}
          </Button>

          {active && cameras.length > 1 && (
            <Button type="button" variant="outline" size="sm" onClick={cycleCamera}>
              <SwitchCamera className="h-4 w-4" />
              Switch Camera
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImageUp className="h-4 w-4" />
            Scan from Photo
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void handleFileScan(f);
            }}
          />
        </div>

        <span className="text-xs text-[#5F5F59]">
          {starting
            ? 'Starting camera…'
            : active
              ? 'Hold customer card QR inside the frame'
              : 'Tap Start Camera or Scan from Photo'}
        </span>
      </div>

      {active && (
        <div className="relative overflow-hidden rounded-2xl border border-[#293247] bg-[#090D16]">
          <div
            id={scannerId}
            className="mx-auto w-full max-w-[380px] min-h-[260px] [&_video]:rounded-xl [&_video]:object-cover"
          />
          {starting && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs font-semibold text-white">
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              Opening camera…
            </div>
          )}
        </div>
      )}

      {lastScannedPreview && (
        <p className="truncate rounded-xl border border-[#E3E3DD] bg-[#F1F1ED] px-3 py-1.5 font-mono text-[11px] text-[#5F5F59]">
          Last read: {lastScannedPreview}
        </p>
      )}

      {error && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {error}
        </p>
      )}
    </div>
  );
}
