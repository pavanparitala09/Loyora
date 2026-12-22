import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, MessageSquare, Send, Store } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

type SettingsTab = 'profile' | 'contact';

interface SupportMessageItem {
  _id: string;
  subject: string;
  message: string;
  status: 'open' | 'replied' | 'closed';
  adminReply?: string;
  repliedAt?: string | null;
  createdAt: string;
}

export function SettingsPage() {
  const { refreshSession } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [tab, setTab] = useState<SettingsTab>(
    initialTab === 'contact' ? 'contact' : 'profile',
  );
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const [contactSubject, setContactSubject] = useState('');
  const [contactBody, setContactBody] = useState('');
  const [sendingSupport, setSendingSupport] = useState(false);

  const { data: supportMessages = [], refetch: refetchSupport } = useQuery({
    queryKey: ['support-messages'],
    queryFn: () => apiRequest<SupportMessageItem[]>('/support/messages'),
    enabled: tab === 'contact',
  });

  useEffect(() => {
    const requested = searchParams.get('tab');
    if (requested === 'contact' || requested === 'profile') {
      setTab(requested);
    }
  }, [searchParams]);

  const { data } = useQuery({
    queryKey: ['business-current'],
    queryFn: () =>
      apiRequest<{
        business: {
          name: string;
          description?: string;
          contactEmail?: string;
          contactPhone?: string;
          websiteUrl?: string;
          timezone: string;
          googleReviewUrl?: string;
          googleReviewThresholdVisits: number;
        };
      }>('/businesses/current'),
  });

  const [bizName, setBizName] = useState('');
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [timezone, setTimezone] = useState('Asia/Calcutta');
  const [googleReviewUrl, setGoogleReviewUrl] = useState('');
  const [googleThreshold, setGoogleThreshold] = useState(3);

  useEffect(() => {
    if (data?.business) {
      const b = data.business;
      setBizName(b.name || '');
      setDescription(b.description || '');
      setContactEmail(b.contactEmail || '');
      setContactPhone(b.contactPhone || '');
      setWebsiteUrl(b.websiteUrl || '');
      setTimezone(b.timezone || 'Asia/Calcutta');
      setGoogleReviewUrl(b.googleReviewUrl || '');
      setGoogleThreshold(b.googleReviewThresholdVisits ?? 3);
    }
  }, [data]);

  async function saveBusiness(e: React.FormEvent) {
    e.preventDefault();
    const cleanPhone = contactPhone.trim();
    if (cleanPhone && !/^\d{10}$/.test(cleanPhone)) {
      setNotice({ ok: false, text: 'Enter a valid 10-digit contact phone number (or leave it blank).' });
      return;
    }
    const cleanEmail = contactEmail.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setNotice({ ok: false, text: 'Enter a valid contact email address.' });
      return;
    }
    const cleanReviewUrl = googleReviewUrl.trim();
    if (cleanReviewUrl && !/^https?:\/\/\S+$/i.test(cleanReviewUrl)) {
      setNotice({
        ok: false,
        text: 'Enter a valid Google Review link starting with https:// (e.g. https://g.page/r/.../review).',
      });
      return;
    }
    if (bizName.trim().length < 2) {
      setNotice({ ok: false, text: 'Business name must be at least 2 characters.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await apiRequest('/businesses/current', {
        method: 'PATCH',
        body: JSON.stringify({
          name: bizName.trim(),
          description,
          contactEmail: cleanEmail,
          contactPhone: cleanPhone,
          websiteUrl: websiteUrl.trim(),
          timezone,
          googleReviewUrl: cleanReviewUrl,
          googleReviewThresholdVisits: Math.max(1, Math.round(Number(googleThreshold) || 1)),
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['business-current'] });
      await refreshSession();
      setNotice({ ok: true, text: 'Business profile saved successfully.' });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Unable to save settings' });
    } finally {
      setSaving(false);
    }
  }

  async function sendSupportMessage(e: React.FormEvent) {
    e.preventDefault();
    const subject = contactSubject.trim();
    const message = contactBody.trim();
    if (subject.length < 3) {
      setNotice({ ok: false, text: 'Subject must be at least 3 characters.' });
      return;
    }
    if (message.length < 5) {
      setNotice({ ok: false, text: 'Please enter a short message (at least 5 characters).' });
      return;
    }
    setSendingSupport(true);
    setNotice(null);
    try {
      await apiRequest('/support/messages', {
        method: 'POST',
        body: JSON.stringify({ subject, message }),
      });
      setContactSubject('');
      setContactBody('');
      await refetchSupport();
      setNotice({ ok: true, text: 'Message sent to admin. You will be notified when they reply.' });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Unable to send message' });
    } finally {
      setSendingSupport(false);
    }
  }

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Store }> = [
    { id: 'profile', label: 'Business Profile', icon: Store },
    { id: 'contact', label: 'Contact Admin', icon: MessageSquare },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6">
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Settings</h1>
        <p className="mt-1 text-xs text-[#5F5F59] sm:text-sm">
          Manage your business profile, Google Review link, and contact the admin team.
        </p>

        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setNotice(null);
                  setTab(t.id);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  tab === t.id
                    ? 'bg-[#B8F000] text-[#111111]'
                    : 'bg-[#F4F3EE] text-[#5F5F59] hover:text-[#111111]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            notice.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-rose-300 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {tab === 'profile' && (
        <Card className="p-5 sm:p-6">
          <form onSubmit={saveBusiness} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Business Name *"
                required
                minLength={2}
                maxLength={100}
                value={bizName}
                onChange={(e) => setBizName(e.target.value)}
              />
              <Input
                label="Timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>

            <Textarea
              label="Business Description"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Contact Email"
                type="email"
                maxLength={120}
                placeholder="shop@example.com"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
              <Input
                label="Contact Phone"
                type="tel"
                inputMode="numeric"
                pattern="[0-9]{10}"
                title="Enter a valid 10-digit mobile number"
                placeholder="9876543210"
                hint="10-digit mobile number"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, ''))}
              />
              <Input
                label="Website URL"
                type="url"
                maxLength={240}
                placeholder="https://yourshop.com"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
              />
            </div>

            <div className="grid gap-4 rounded-2xl border border-[#E3E3DD] bg-[#F4F3EE] p-4 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <Input
                  label="Google Review Link (URL)"
                  type="url"
                  maxLength={300}
                  placeholder="https://g.page/r/your-shop/review"
                  hint="Paste your review link from Google Business Profile → Ask for reviews."
                  value={googleReviewUrl}
                  onChange={(e) => setGoogleReviewUrl(e.target.value)}
                />
              </div>
              <div className="sm:col-span-4">
                <Input
                  label="Show After Visits"
                  type="number"
                  min={1}
                  max={50}
                  hint="Minimum visits before review prompt appears."
                  value={googleThreshold}
                  onChange={(e) => setGoogleThreshold(Number(e.target.value))}
                />
              </div>
            </div>

            <Button type="submit" variant="primary" isLoading={saving}>
              <Check className="h-4 w-4" />
              Save Business Profile
            </Button>
          </form>
        </Card>
      )}

      {tab === 'contact' && (
        <div className="space-y-4">
          <Card className="space-y-4 p-5 sm:p-6">
            <div>
              <h2 className="font-display text-lg font-bold text-[#111111]">Contact Admin</h2>
              <p className="mt-0.5 text-xs text-[#5F5F59]">
                Need help with your account, billing, or card setup? Send a message directly to the
                Loyora admin team.
              </p>
            </div>
            <form onSubmit={sendSupportMessage} className="space-y-3">
              <Input
                label="Subject *"
                required
                minLength={3}
                maxLength={120}
                placeholder="e.g. Logo upload issue or billing question"
                value={contactSubject}
                onChange={(e) => setContactSubject(e.target.value)}
              />
              <Textarea
                label="Message *"
                required
                minLength={5}
                maxLength={2000}
                rows={4}
                placeholder="Describe how we can help…"
                value={contactBody}
                onChange={(e) => setContactBody(e.target.value)}
              />
              <Button type="submit" variant="primary" isLoading={sendingSupport}>
                <Send className="h-4 w-4" />
                Send Message to Admin
              </Button>
            </form>
          </Card>

          <Card className="space-y-3 p-5 sm:p-6">
            <h3 className="text-sm font-bold text-[#111111]">
              Your Sent Messages ({supportMessages.length})
            </h3>
            {supportMessages.length === 0 ? (
              <p className="text-xs text-[#5F5F59]">No messages sent yet.</p>
            ) : (
              <div className="space-y-2.5">
                {supportMessages.map((m) => (
                  <div
                    key={m._id}
                    className="space-y-2 rounded-xl border border-[#E3E3DD] bg-[#F4F3EE] p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-[#111111]">{m.subject}</p>
                      <Badge
                        variant={
                          m.status === 'replied'
                            ? 'success'
                            : m.status === 'closed'
                              ? 'default'
                              : 'warning'
                        }
                      >
                        {m.status}
                      </Badge>
                    </div>
                    <p className="whitespace-pre-wrap text-[#5F5F59]">{m.message}</p>
                    <p className="text-[11px] text-[#5F5F59]/80">
                      Sent {new Date(m.createdAt).toLocaleString()}
                    </p>
                    {m.adminReply && (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
                        <p className="font-bold">Admin reply</p>
                        <p className="mt-0.5 whitespace-pre-wrap">{m.adminReply}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
