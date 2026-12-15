import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, QrCode } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { apiRequest } from '@/lib/api';

interface LocationItem {
  _id: string;
  name: string;
  slug: string;
  address: string;
  coordinates?: { lat?: number; lng?: number };
  isPrimary: boolean;
  visitCount: number;
}

export function LocationsPage() {
  const queryClient = useQueryClient();
  const { data: locations = [] } = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiRequest<LocationItem[]>('/locations'),
  });

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [locQr, setLocQr] = useState<{ joinUrl: string; qrDataUrl: string } | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/locations', {
      method: 'POST',
      body: JSON.stringify({
        name,
        address,
        coordinates:
          lat && lng ? { lat: Number(lat), lng: Number(lng) } : undefined,
      }),
    });
    setName('');
    setAddress('');
    setLat('');
    setLng('');
    setAddOpen(false);
    await queryClient.invalidateQueries({ queryKey: ['locations'] });
  }

  async function showLocationQr(slug: string) {
    const res = await apiRequest<{ joinUrl: string; qrDataUrl: string }>(
      `/qr/join-code?locationSlug=${encodeURIComponent(slug)}`,
    );
    setLocQr(res);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Business Locations</h1>
          <p className="text-sm text-[#5F5F59]">
            Configure multiple storefronts, nearby coordinates, and location-specific QR codes.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Location
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {locations.map((loc) => (
          <Card key={loc._id} className="flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#111111]" />
                  <h2 className="font-semibold">{loc.name}</h2>
                </div>
                {loc.isPrimary && <Badge variant="primary">Primary</Badge>}
              </div>
              <p className="mt-2 text-sm text-[#5F5F59]">{loc.address}</p>
              {loc.coordinates?.lat && (
                <p className="mt-1 font-mono text-xs text-[#5F5F59]">
                  {loc.coordinates.lat}, {loc.coordinates.lng}
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#E3E3DD] pt-3">
              <span className="text-xs text-[#5F5F59]">{loc.visitCount} logged visits</span>
              <Button size="sm" variant="outline" onClick={() => void showLocationQr(loc.slug)}>
                <QrCode className="h-3.5 w-3.5" />
                Location QR
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Business Location">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Location Name *" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Address *" required value={address} onChange={(e) => setAddress(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Latitude" type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} />
            <Input label="Longitude" type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} />
          </div>
          <Button type="submit" variant="primary" className="w-full">
            Save Location
          </Button>
        </form>
      </Modal>

      <Modal open={Boolean(locQr)} onClose={() => setLocQr(null)} title="Location Joining QR">
        {locQr && (
          <div className="space-y-3 text-center">
            <img src={locQr.qrDataUrl} alt="Location QR" className="mx-auto h-52 w-52 rounded-xl bg-white p-2" />
            <p className="break-all font-mono text-xs text-[#111111]">{locQr.joinUrl}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
