import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { safeNextPath } from '@/lib/safeRedirect';
import { isLocale, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from '@/lib/i18n/config';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeNextPath(searchParams.get('next'));

  if (code) {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll(); },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
            } catch {}
          },
        },
      }
    );
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(`${origin}${next}`);
      await syncLocale(supabase, data.user?.id, cookieStore.get(LOCALE_COOKIE)?.value, response);
      return response;
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`);
}

/**
 * The account's language preference wins on sign-in, so it follows the user to a new device.
 * A first-time user keeps the language they picked on the landing page, saved to the account.
 * Before the v1.3.3 migration the column is missing: errors are ignored (device cookie only).
 */
async function syncLocale(
  supabase: ReturnType<typeof createServerClient>,
  userId: string | undefined,
  deviceLocale: string | undefined,
  response: NextResponse,
) {
  if (!userId) return;
  const { data, error } = await supabase.from('profiles').select('locale').eq('id', userId).maybeSingle();
  if (error) return;
  const saved = (data as { locale?: string | null } | null)?.locale;
  if (isLocale(saved)) {
    if (saved !== deviceLocale) {
      response.cookies.set(LOCALE_COOKIE, saved, { path: '/', maxAge: LOCALE_COOKIE_MAX_AGE, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });
    }
  } else if (isLocale(deviceLocale)) {
    await supabase.from('profiles').update({ locale: deviceLocale }).eq('id', userId);
  }
}
