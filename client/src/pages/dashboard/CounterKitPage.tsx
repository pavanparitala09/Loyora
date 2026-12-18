import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { Download, MonitorSmartphone, Printer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { apiRequest } from '@/lib/api';

type KitFormat = 'poster' | 'table_tent' | 'tap_to_join' | 'instagram_story';

interface ProgramSummary {
  appearance: {
    shopName: string;
    primaryColor: string;
    secondaryColor: string;
  };
  stampConfig?: { rewardName: string };
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}

export function CounterKitPage({ embedded = false }: { embedded?: boolean }) {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const { data: joinQr } = useQuery({
    queryKey: ['join-qr'],
    queryFn: () => apiRequest<{ joinUrl: string; qrDataUrl: string }>('/qr/join-code'),
  });

  const { data: programs } = useQuery({
    queryKey: ['loyalty-programs'],
    queryFn: () => apiRequest<ProgramSummary[]>('/loyalty-programs'),
  });

  const activeProgram = programs?.[0];
  const shopName = activeProgram?.appearance.shopName ?? 'Your Shop';
  const primaryColor = activeProgram?.appearance.primaryColor ?? '#111318';
  const secondaryColor = activeProgram?.appearance.secondaryColor ?? '#B8F000';
  const rewardText = activeProgram?.stampConfig?.rewardName ?? 'Earn rewards on every visit';
  const lightBg = isLightHex(primaryColor);
  const fgPrimary = lightBg ? '#111111' : '#FFFFFF';
  const fgMuted = lightBg ? '#5F5F59' : '#CBD5E1';
  const subtitleColor = isLightHex(secondaryColor) && lightBg ? '#2F7D4A' : secondaryColor;

  async function renderKitCanvas(format: KitFormat): Promise<HTMLCanvasElement> {
    const canvas = document.createElement('canvas');
    const isStory = format === 'instagram_story';
    canvas.width = isStory ? 1080 : 1200;
    canvas.height = isStory ? 1920 : 1600;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    ctx.fillStyle = primaryColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Accent header bar
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(0, 0, canvas.width, 28);

    // Shop title
    ctx.fillStyle = fgPrimary;
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(shopName, canvas.width / 2, isStory ? 260 : 210);

    // Format subtitle
    ctx.fillStyle = subtitleColor;
    ctx.font = 'bold 34px sans-serif';
    const subtitle =
      format === 'table_tent'
        ? 'TABLE TENT · SCAN TO JOIN'
        : format === 'tap_to_join'
          ? 'TAP OR SCAN TO COLLECT STAMPS'
          : format === 'instagram_story'
            ? 'JOIN OUR VIP WALLET CLUB'
            : 'SCAN & SAVE TO APPLE OR GOOGLE WALLET';
    ctx.fillText(subtitle, canvas.width / 2, isStory ? 340 : 280);

    // White QR card container
    const boxSize = 560;
    const boxX = (canvas.width - boxSize) / 2;
    const boxY = isStory ? 560 : 410;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(boxX, boxY, boxSize, boxSize);

    if (joinQr?.joinUrl) {
      const qrCanvas = document.createElement('canvas');
      await QRCode.toCanvas(qrCanvas, joinQr.joinUrl, { width: 500, margin: 1 });
      ctx.drawImage(qrCanvas, boxX + 30, boxY + 30, 500, 500);
    }

    // Reward footer with proper contrast against primaryColor
    ctx.fillStyle = fgPrimary;
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(rewardText, canvas.width / 2, boxY + boxSize + 120);

    ctx.fillStyle = fgMuted;
    ctx.font = '28px sans-serif';
    ctx.fillText(
      '1. Scan QR  ·  2. Enter First Name  ·  3. Save to Phone Wallet',
      canvas.width / 2,
      boxY + boxSize + 200,
    );

    return canvas;
  }

  async function downloadAsset(format: KitFormat, ext: 'png' | 'pdf') {
    setDownloading(`${format}-${ext}`);
    setDownloadError(null);
    try {
      const canvas = await renderKitCanvas(format);
      const dataUrl = canvas.toDataURL('image/png');
      const filename = `${shopName.toLowerCase().replace(/\s+/g, '-')}-${format}.${ext}`;

      if (ext === 'png') {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = filename;
        a.click();
      } else {
        const pdf = new jsPDF({
          orientation: 'portrait',
          unit: 'px',
          format: [canvas.width, canvas.height],
        });
        pdf.addImage(dataUrl, 'PNG', 0, 0, canvas.width, canvas.height);
        pdf.save(filename);
      }
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Unable to generate poster');
    } finally {
      setDownloading(null);
    }
  }

  const assets: Array<{ id: KitFormat; title: string; desc: string }> = [
    {
      id: 'poster',
      title: 'QR Counter Poster',
      desc: 'High-contrast portrait poster sized for A4/Letter frames beside your till.',
    },
    {
      id: 'table_tent',
      title: 'Table Tent',
      desc: 'Tabletop card designed for café tables, salon stations, and waiting areas.',
    },
    {
      id: 'tap_to_join',
      title: 'Tap-to-Join Stand Card',
      desc: 'Clear 1-2-3 customer onboarding instructions paired with your shop QR.',
    },
    {
      id: 'instagram_story',
      title: 'Instagram Story Graphic (1080×1920)',
      desc: 'Vertical social media story card branded with your colors and join QR.',
    },
  ];

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">Counter Kit</h1>
            <p className="text-sm text-[#5F5F59]">
              Print branded posters and table tents for customers to scan and join.
            </p>
          </div>
          <Link to="/counter">
            <Button variant="primary" size="sm">
              <MonitorSmartphone className="h-4 w-4" />
              Stamp a card
            </Button>
          </Link>
        </div>
      )}

      {downloadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {downloadError}
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {assets.map((asset) => (
          <Card key={asset.id} className="flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">{asset.title}</h2>
                <Badge variant="secondary">Branded</Badge>
              </div>
              <p className="mt-1.5 text-sm text-[#5F5F59]">{asset.desc}</p>

              <div
                className="mt-4 flex items-center gap-4 rounded-2xl border border-black/10 p-4"
                style={{ backgroundColor: primaryColor, color: fgPrimary }}
              >
                {joinQr?.qrDataUrl ? (
                  <img
                    src={joinQr.qrDataUrl}
                    alt={asset.title}
                    className="h-20 w-20 shrink-0 rounded-xl bg-white p-1.5"
                  />
                ) : (
                  <div className="h-20 w-20 shrink-0 rounded-xl bg-white/80" />
                )}
                <div className="min-w-0">
                  <p className="truncate font-bold">{shopName}</p>
                  <p className="truncate text-xs opacity-80">{rewardText}</p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                isLoading={downloading === `${asset.id}-png`}
                onClick={() => void downloadAsset(asset.id, 'png')}
              >
                <Download className="h-3.5 w-3.5" />
                Download PNG
              </Button>
              <Button
                size="sm"
                variant="primary"
                isLoading={downloading === `${asset.id}-pdf`}
                onClick={() => void downloadAsset(asset.id, 'pdf')}
              >
                <Printer className="h-3.5 w-3.5" />
                Download PDF
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
