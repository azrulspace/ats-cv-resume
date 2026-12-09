'use server';

import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { isLocale, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from '@/lib/i18n/config';

/**
 * Saves the app language: on this device (cookie) and, when signed in, on the account
 * (`profiles.locale`, own row under RLS) so it follows the user to other devices.
 * Resume content is never touched.
 */
export async function setLocaleAction(locale: string): Promise<{ ok: true; saved: boolean } | { error: 'invalid' }> {
  if (!isLocale(locale)) return { error: 'invalid' };
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: '/',
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    // Read by the pre-paint script that sets <html lang>; holds no personal data.
    httpOnly: false,
  });

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { ok: true, saved: false };
  const { error } = await db.from('profiles').update({ locale }).eq('id', user.id);
  // Before the 1.3.3 migration the column doesn't exist: the device preference still works.
  if (error) console.error('[locale] profile update failed:', error.code);
  return { ok: true, saved: !error };
}
