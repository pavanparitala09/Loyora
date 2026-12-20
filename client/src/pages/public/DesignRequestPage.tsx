import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Upload } from 'lucide-react';
import { SplitAuthLayout } from '@/components/marketing/SplitAuthLayout';
import { Input, Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { apiRequest } from '@/lib/api';

const SHOP_TYPES = [
  { id: 'barber', label: 'Barber' },
  { id: 'custom', label: 'Hair salon' },
  { id: 'nails', label: 'Nails' },
  { id: 'lashes', label: 'Beauty' },
  { id: 'cafe', label: 'Café' },
  { id: 'bakery', label: 'Bakery' },
  { id: 'custom_rest', label: 'Restaurant' },
  { id: 'gym', label: 'Gym' },
  { id: 'pet_grooming', label: 'Pet groomer' },
  { id: 'florist', label: 'Florist' },
  { id: 'other', label: 'Other' },
];

const designFormSchema = z.object({
  shopName: z.string().trim().min(2, 'Shop name is required'),
  ownerName: z.string().trim().min(2, 'Your name is required'),
  email: z.string().trim().email('Valid email required'),
  category: z.string().min(1),
  instagramHandle: z.string().trim().optional(),
  desiredReward: z.string().trim().optional().default('Free reward on full card'),
  designInstructions: z.string().trim().max(1000).optional(),
  websiteUrl: z.string().trim().optional(),
  consent: z.literal(true, {
    errorMap: () => ({ message: 'Please accept to submit your design request' }),
  }),
});

type DesignFormValues = z.infer<typeof designFormSchema>;

export function DesignRequestPage() {
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DesignFormValues>({
    resolver: zodResolver(designFormSchema),
    defaultValues: { category: 'Barber' },
  });

  const selectedCategory = watch('category');

  async function onSubmit(values: DesignFormValues) {
    setSubmitError(null);
    try {
      const fd = new FormData();
      fd.append('shopName', values.shopName);
      fd.append('ownerName', values.ownerName);
      fd.append('email', values.email);
      fd.append('category', values.category);
      fd.append('desiredReward', values.desiredReward || 'Free reward on full card');
      if (values.instagramHandle) fd.append('instagramHandle', values.instagramHandle);
      if (values.designInstructions) fd.append('designInstructions', values.designInstructions);
      if (values.websiteUrl) fd.append('websiteUrl', values.websiteUrl);
      fd.append('consent', 'true');
      if (logoFile) fd.append('logo', logoFile);
      photoFiles.forEach((f) => fd.append('photos', f));

      const res = await apiRequest<{ requestId: string }>('/design-requests', {
        method: 'POST',
        body: fd,
      });
      setSubmittedId(res.requestId);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit request');
    }
  }

  return (
    <SplitAuthLayout>
      {submittedId ? (
        <div className="space-y-4 rounded-2xl border border-[#E3E3DD] bg-white p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h1 className="text-2xl font-bold text-[#111111]">We’re designing your card!</h1>
          <p className="text-sm text-[#5F5F59]">
            Confirmation sent. Reference ID:{' '}
            <span className="font-mono font-semibold text-[#111111]">{submittedId}</span>. Expect
            your finished design within 1 working day.
          </p>
          <Button variant="outline" onClick={() => setSubmittedId(null)}>
            Submit another shop
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <span className="inline-block rounded-full bg-[#B8F000] px-3 py-1 text-xs font-bold text-[#111111]">
              Free design · no password needed
            </span>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight text-[#111111]">
              We’ll design your loyalty card.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#5F5F59]">
              Tell us about your shop and send your logo. We’ll email you the finished card within
              1 working day, ready for Apple Wallet and Google Wallet.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label="Your shop’s name *"
              required
              minLength={2}
              maxLength={100}
              placeholder="Northside Barbers"
              {...register('shopName')}
              error={errors.shopName?.message}
            />
            <Input
              label="Your name *"
              required
              minLength={2}
              maxLength={80}
              placeholder="Alex Morgan"
              {...register('ownerName')}
              error={errors.ownerName?.message}
            />
            <Input
              label="Email *"
              type="email"
              required
              maxLength={120}
              placeholder="you@shop.com"
              hint="We send the design here."
              {...register('email')}
              error={errors.email?.message}
            />

            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#111111]">What kind of shop is it?</p>
              <div className="flex flex-wrap gap-2">
                {SHOP_TYPES.map((st) => (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => setValue('category', st.label)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      selectedCategory === st.label
                        ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                        : 'border-[#E3E3DD] bg-white text-[#5F5F59] hover:text-[#111111]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-[#111111]">Your logo</p>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-[#E3E3DD] bg-white px-4 py-3 text-xs font-medium text-[#111111] hover:border-[#111111]">
                <Upload className="h-4 w-4 text-[#111111]" />
                <span>{logoFile ? logoFile.name : 'Add your logo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <p className="text-[11px] text-[#5F5F59]">
                A PNG or JPG. No logo file? Give us your Instagram below and we’ll work from your
                profile.
              </p>
            </div>

            <Input
              label="Instagram (optional)"
              placeholder="@northsidebarbers"
              {...register('instagramHandle')}
            />

            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-[#111111]">
                Photos of your shop (optional)
              </p>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-[#E3E3DD] bg-white px-4 py-3 text-xs font-medium text-[#111111] hover:border-[#111111]">
                <Upload className="h-4 w-4 text-[#111111]" />
                <span>
                  {photoFiles.length > 0 ? `${photoFiles.length} photo(s) selected` : 'Add photos'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => setPhotoFiles(Array.from(e.target.files ?? []).slice(0, 3))}
                />
              </label>
              <p className="text-[11px] text-[#5F5F59]">
                Up to 3: your chair, your counter, your work. One of them can go on the card.
              </p>
            </div>

            <Input
              label="What do you want to give for a full card? (optional)"
              placeholder="Free haircut on your 6th visit"
              {...register('desiredReward')}
            />

            <Textarea
              label="Anything else? (optional)"
              rows={3}
              placeholder="Colours you like, a style, or what your customers call you."
              {...register('designInstructions')}
            />

            <label className="flex items-start gap-2.5 text-xs text-[#5F5F59]">
              <input
                type="checkbox"
                className="mt-0.5 accent-[#111111]"
                {...register('consent')}
              />
              <span>
                Keep these details to design my card, and email the design to me. If I don’t use
                the card, delete them 90 days after your last email.
              </span>
            </label>
            {errors.consent && <p className="text-xs text-rose-600">{errors.consent.message}</p>}

            {submitError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mk-btn mk-btn-primary w-full rounded-full"
            >
              {isSubmitting ? 'Sending…' : 'Design my card'}
            </button>
          </form>

          <p className="text-center text-xs text-[#5F5F59]">
            Rather do it yourself?{' '}
            <Link
              to="/signup"
              className="font-semibold text-[#111111] underline decoration-[#B8F000] decoration-2 underline-offset-4"
            >
              Make your card now
            </Link>
          </p>
        </div>
      )}
    </SplitAuthLayout>
  );
}
