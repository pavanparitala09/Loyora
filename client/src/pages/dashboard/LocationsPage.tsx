import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, QrCode } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  AddressAutocompleteInput,
  type SelectedAddress,
} from '@/components/marketing/AddressAutocompleteInput';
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

export function LocationsPage({ embedded = false }: { embedded?: boolean }) {
  const queryClient = useQueryClient();
  const { data: locations = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiRequest<LocationItem[]>('/locations'),
  });

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | undefined>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locQr, setLocQr] = useState<{ joinUrl: string; qrDataUrl: string } | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/locations', {
        method: 'POST',
        body: JSON.stringify({
          name,
          address,
          coordinates: coords,
        }),
      });
      setName('');
      setAddress('');
      setCoords(undefined);
      setAddOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['locations'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save location');
    } finally {
      setSaving(false);
    }
  }

  async function showLocationQr(slug: string) {
    setError(null);
    try {
      const res = await apiRequest<{ joinUrl: string; qrDataUrl: string }>(
        `/qr/join-code?locationSlug=${encodeURIComponent(slug)}`,
      );
      setLocQr(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate location QR');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {!embedded ? (
          <div>
            <h1 className="font-display text-2xl font-bold">Locations</h1>
            <p className="text-sm text-[#5F5F59]">
              Manage shop storefronts and location-specific joining QR codes.
            </p>
          </div>
        ) : (
          <p className="text-sm text-[#5F5F59]">
            Add storefronts so customers see lock-screen cards when walking nearby.
          </p>
        )}
        <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Location
        </Button>
      </div>

      {(error || isError) && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          <span>{error ?? 'Failed to load locations.'}</span>
          {isError && (
            <button type="button" onClick={() => void refetch()} className="font-bold underline">
              Retry
            </button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-36 animate-pulse rounded-2xl bg-white/70" />
          <div className="h-36 animate-pulse rounded-2xl bg-white/70" />
        </div>
      ) : locations.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm font-semibold">No locations added yet.</p>
          <p className="mt-1 text-xs text-[#5F5F59]">
            Add your first shop address to enable lock-screen proximity alerts.
          </p>
        </Card>
      ) : (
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
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Business Location">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Location Name *"
            required
            placeholder="Downtown Branch"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#111111]">Shop Address *</label>
            <AddressAutocompleteInput
              value={address}
              onChange={(val) => {
                setAddress(val);
                setCoords(undefined);
              }}
              onSelectAddress={(sel: SelectedAddress) => {
                setAddress(sel.formattedAddress);
                if (sel.lat !== undefined && sel.lng !== undefined) {
                  setCoords({ lat: sel.lat, lng: sel.lng });
                }
              }}
            />
          </div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <Button type="submit" variant="primary" isLoading={saving} className="w-full">
            Save Location
          </Button>
        </form>
      </Modal>

      <Modal open={Boolean(locQr)} onClose={() => setLocQr(null)} title="Location Joining QR">
        {locQr && (
          <div className="space-y-4 text-center">
            <img
              src={locQr.qrDataUrl}
              alt="Location QR"
              className="mx-auto h-52 w-52 rounded-2xl border border-[#E3E3DD] bg-white p-3"
            />
            <p className="break-all rounded-xl bg-[#F4F3EE] px-3 py-2 font-mono text-xs text-[#111111]">
              {locQr.joinUrl}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
