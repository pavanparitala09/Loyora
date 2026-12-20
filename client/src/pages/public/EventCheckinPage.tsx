import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CalendarHeart, CheckCircle2, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { apiRequest, resolveAssetUrl } from '@/lib/api';

interface PublicEventPayload {
  event: {
    _id: string;
    name: string;
    description?: string;
    startAt: string;
    endAt: string;
    status: string;
    rewardSummary: string;
  };
  business: {
    name: string;
    slug: string;
    logoUrl?: string;
  };
}

export function EventCheckinPage() {
  const { eventToken } = useParams();
  const [data, setData] = useState<PublicEventPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [consent, setConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    publicCardUrl: string;
    stampsAwarded: number;
    pointsAwarded: number;
    rewardSummary: string;
    customerName: string;
  } | null>(null);

  useEffect(() => {
    if (!eventToken) return;
    apiRequest<PublicEventPayload>(`/events/public/${eventToken}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Event not found'))
      .finally(() => setLoading(false));
  }, [eventToken]);

  async function submitCheckin(e: React.FormEvent) {
    e.preventDefault();
    if (!eventToken) return;
    if (firstName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^\d{10}$/.test(whatsapp.trim())) {
      setError('Please enter a valid 10-digit WhatsApp number to claim your event card.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!consent) {
      setError('Please accept the privacy terms to receive your event card.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{
        publicCardUrl: string;
        stampsAwarded: number;
        pointsAwarded: number;
        rewardSummary: string;
        customer: { firstName: string };
      }>(`/events/public/${eventToken}/checkin`, {
        method: 'POST',
        body: JSON.stringify({
          firstName: firstName.trim(),
          whatsapp: whatsapp.trim(),
          email: email.trim() || undefined,
          privacyConsent: consent,
          enrollIfMissing: true,
        }),
      });
      setResult({
        publicCardUrl: res.publicCardUrl,
        stampsAwarded: res.stampsAwarded,
        pointsAwarded: res.pointsAwarded,
        rewardSummary: res.rewardSummary,
        customerName: res.customer.firstName,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim event card');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F3EE] p-6 text-sm text-[#5F5F59]">
        Loading event check-in…
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F3EE] p-6">
        <Card className="max-w-md p-6 text-center">
          <p className="font-bold text-rose-600">{error || 'Invalid event link'}</p>
        </Card>
      </div>
    );
  }

  const { event, business } = data;
  const isClosed =
    event.status === 'paused' || event.status === 'cancelled' || event.status === 'completed';

  return (
    <div
      className="min-h-screen px-4 py-8 sm:py-12"
      style={{
        background:
          'linear-gradient(180deg, #E8F1E4 0px, #E8F1E4 260px, #F4F3EE 260px, #F4F3EE 100%)',
      }}
    >
      <div className="mx-auto max-w-md space-y-6">
        <div className="text-center">
          {business.logoUrl && (
            <img
              src={resolveAssetUrl(business.logoUrl)}
              alt={business.name}
              className="mx-auto mb-3 h-14 w-14 rounded-2xl border border-black/10 bg-white object-cover p-1"
            />
          )}
          <Badge variant={event.status === 'live' ? 'success' : 'primary'}>
            <CalendarHeart className="mr-1 h-3 w-3" />
            {business.name} Event
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-[#111111]">
            {event.name}
          </h1>
          {event.description && <p className="mt-1.5 text-sm text-[#5F5F59]">{event.description}</p>}
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#B8F000] px-4 py-1.5 text-xs font-extrabold text-[#111111]">
            <Sparkles className="h-3.5 w-3.5" />
            {event.rewardSummary}
          </div>
          <p className="mt-2 text-xs text-[#5F5F59]">
            You’ll receive a brand-new loyalty card pre-loaded with your event stamps. Keep collecting normal stamps on future visits!
          </p>
        </div>

        {result ? (
          <Card className="space-y-4 p-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h2 className="font-display text-2xl font-extrabold text-[#111111]">
              Your Event Card Is Ready, {result.customerName}!
            </h2>
            <p className="text-sm text-[#5F5F59]">
              {result.stampsAwarded > 0
                ? `Your new loyalty card starts with ${result.stampsAwarded} stamps.`
                : result.pointsAwarded > 0
                  ? `Your new loyalty card starts with ${result.pointsAwarded} points.`
                  : result.rewardSummary}
            </p>
            <Link to={result.publicCardUrl} className="block">
              <Button variant="primary" className="w-full">
                Open My New Loyalty Card
              </Button>
            </Link>
          </Card>
        ) : (
          <Card className="space-y-4 p-5 sm:p-6">
            {isClosed ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-800">
                This event is currently <strong>{event.status}</strong> and not issuing new cards.
              </div>
            ) : (
              <>
                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {error}
                  </div>
                )}

                <form onSubmit={submitCheckin} className="space-y-3">
                  <Input
                    label="Full Name *"
                    required
                    minLength={2}
                    maxLength={100}
                    placeholder="Alex Sharma"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                  <Input
                    label="WhatsApp Number *"
                    type="tel"
                    inputMode="numeric"
                    required
                    minLength={10}
                    pattern="[0-9]{10}"
                    title="Enter a valid 10-digit WhatsApp number"
                    placeholder="9876543210"
                    hint="10-digit WhatsApp number"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, ''))}
                  />
                  <Input
                    label="Email (optional)"
                    type="email"
                    maxLength={120}
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />

                  <label className="flex items-start gap-2 text-xs text-[#5F5F59]">
                    <input
                      type="checkbox"
                      required
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5 accent-[#111111]"
                    />
                    <span>
                      I agree to receive a new loyalty card from {business.name} with my event bonus stamps.
                    </span>
                  </label>

                  <Button type="submit" variant="primary" className="w-full" isLoading={submitting}>
                    Get My Event Card
                  </Button>
                </form>
              </>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
