'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { Send } from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/primitives';
import { endpoints } from '@/lib/api/endpoints';

/** Form đăng ký học thử (RHF + Zod) → POST appointments theo CONTRACT. */
export function TrialForm() {
  const t = useTranslations('trial');
  const [state, setState] = useState<'idle' | 'success' | 'error'>('idle');

  const schema = z.object({
    name: z.string().trim().min(2, t('nameRequired')),
    phone: z
      .string()
      .trim()
      .regex(/^[+0-9][0-9\s.()-]{7,}$/, t('phoneRequired')),
    email: z.union([z.literal(''), z.email()]).optional(),
    note: z.string().trim().max(500).optional(),
  });
  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setState('idle');
    try {
      await endpoints.bookTrial({
        name: values.name,
        fullName: values.name,
        phone: values.phone,
        phoneNumber: values.phone,
        email: values.email || undefined,
        note: values.note || undefined,
        type: 'trial',
        source: 'student-web',
      });
      setState('success');
    } catch {
      setState('error');
    }
  };

  if (state === 'success') {
    return (
      <Card className="ec-pop relative overflow-hidden border-mint-400/40">
        <span aria-hidden className="pointer-events-none absolute -top-24 left-1/2 size-72 -translate-x-1/2 rounded-full bg-mint-500/25 blur-3xl" />
        <CardContent className="relative flex flex-col items-center gap-3 py-10 text-center" role="status">
          <Mascot mood="cheer" variant="mint" className="ec-float size-32" />
          <p className="max-w-md text-lg font-extrabold leading-relaxed">{t('success')}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="pt-5">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
          <div>
            <Label htmlFor="trial-name">{t('name')}</Label>
            <Input
              id="trial-name"
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              {...register('name')}
            />
            {errors.name ? (
              <p role="alert" className="mt-1 text-sm font-semibold text-heart-400">
                {errors.name.message}
              </p>
            ) : null}
          </div>
          <div>
            <Label htmlFor="trial-phone">{t('phone')}</Label>
            <Input
              id="trial-phone"
              type="tel"
              autoComplete="tel"
              aria-invalid={Boolean(errors.phone)}
              {...register('phone')}
            />
            {errors.phone ? (
              <p role="alert" className="mt-1 text-sm font-semibold text-heart-400">
                {errors.phone.message}
              </p>
            ) : null}
          </div>
          <div>
            <Label htmlFor="trial-email">{t('email')}</Label>
            <Input id="trial-email" type="email" autoComplete="email" {...register('email')} />
          </div>
          <div>
            <Label htmlFor="trial-note">{t('note')}</Label>
            <Textarea id="trial-note" {...register('note')} />
          </div>
          {state === 'error' ? (
            <p role="alert" className="rounded-2xl bg-heart-500/15 px-4 py-3 text-sm font-semibold text-heart-400">
              {t('error')}
            </p>
          ) : null}
          <Button type="submit" size="xl" variant="mint" disabled={isSubmitting} className="w-full">
            <Send aria-hidden /> {t('submit')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
