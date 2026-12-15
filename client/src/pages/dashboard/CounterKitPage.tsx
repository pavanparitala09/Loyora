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

export function CounterKitPage() {
  const [downloading, setDownloading] = useState<string | null>(null);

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
  const primaryColor = activeProgram?.appearance.primaryColor ?? '#1E1B4B';
  const secondaryColor = activeProgram?.appearance.secondaryColor ?? '#111111';
  const rewardText = activeProgram?.stampConfig?.rewardName ?? 'Earn rewards on every visit';

  async function renderKitCanvas(format: KitFormat): Promise<HTMLCanvasElement> {
    const canvas = document.createElement('canvas');
    const isStory = format === 'instagram_story';
    canvas.width = isStory ? 1080 : 1200;
    canvas.height = isStory ? 1920 : 1600;

    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = primaryColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Accent header bar
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(0, 0, canvas.width, 28);

    // Shop title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(shopName, canvas.width / 2, isStory ? 260 : 210);

    // Format subtitle
    ctx.fillStyle = secondaryColor;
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

    // Reward footer
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(rewardText, canvas.width / 2, boxY + boxSize + 120);

    ctx.fillStyle = '#CBD5E1';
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Counter Kit Generator</h1>
          <p className="text-sm text-[#5F5F59]">
            Export branded printable counter assets in PNG or PDF format.
          </p>
        </div>
        <Link to="/counter">
          <Button variant="primary" size="sm">
            <MonitorSmartphone className="h-4 w-4" />
            Launch Counter Station
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {assets.map((asset) => (
          <Card key={asset.id} className="flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">{asset.title}</h2>
                <Badge variant="secondary">Branded</Badge>
              </div>
              <p className="mt-2 text-sm text-[#5F5F59]">{asset.desc}</p>

              <div
                className="mt-4 flex items-center gap-4 rounded-2xl p-4"
                style={{ backgroundColor: primaryColor }}
              >
                {joinQr?.qrDataUrl && (
                  <img
                    src={joinQr.qrDataUrl}
                    alt={asset.title}
                    className="h-20 w-20 rounded-xl bg-white p-1.5"
                  />
                )}
                <div className="min-w-0 text-white">
                  <p className="truncate font-bold">{shopName}</p>
                  <p className="truncate text-xs opacity-85">{rewardText}</p>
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
