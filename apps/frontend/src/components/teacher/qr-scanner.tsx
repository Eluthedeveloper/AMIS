import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function QrScanner({ onResult }: { onResult: (token: string) => void }) {
  const elementId = `qr-reader-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setActive(false);
    if (scanner) {
      try {
        if (scanner.isScanning) await scanner.stop();
        scanner.clear();
      } catch {
        // ignore cleanup errors
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        try {
          if (scanner.isScanning) void scanner.stop();
          scanner.clear();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const startScanner = async () => {
    setError(null);
    setStarting(true);
    try {
      const scanner = new Html5Qrcode(elementId, { verbose: false });
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decoded) => {
          onResult(decoded.trim());
          void stopScanner();
        },
        () => {
          // ignore per-frame failures
        },
      );
      setActive(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} — check camera permission, or type the code manually below.`
          : 'Unable to start the camera. Type the code manually below.',
      );
      await stopScanner();
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-2">
      <div
        id={elementId}
        className="mx-auto flex min-h-[200px] w-full max-w-xs items-center justify-center overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-900/5"
      />
      <div className="flex justify-center gap-2">
        {!active ? (
          <Button type="button" variant="outline" onClick={startScanner} disabled={starting}>
            <Camera className="h-4 w-4" /> {starting ? 'Starting camera…' : 'Scan QR code'}
          </Button>
        ) : (
          <Button type="button" variant="outline" onClick={() => void stopScanner()}>
            <CameraOff className="h-4 w-4" /> Stop camera
          </Button>
        )}
      </div>
      {error && <p className="text-center text-xs text-red-600">{error}</p>}
    </div>
  );
}
