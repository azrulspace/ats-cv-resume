// Signs the staging test user in the same way the app does (@supabase/ssr cookies),
// so browser tests can use signed-in pages without Google.
import { createServerClient } from '@supabase/ssr';

export const hasTestUser = () => !!(process.env.E2E_USER_EMAIL && process.env.E2E_USER_PASSWORD);

export async function signInTestUser() {
  const jar = new Map<string, string>();
  const supabase = createServerClient(process.env.E2E_SUPABASE_URL!, process.env.E2E_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: items => items.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { data, error } = await supabase.auth.signInWithPassword({
    email: process.env.E2E_USER_EMAIL!,
    password: process.env.E2E_USER_PASSWORD!,
  });
  if (error) throw new Error(`Test user sign-in failed: ${error.message}`);
  const cookies = [...jar].map(([name, value]) => ({ name, value, domain: 'localhost', path: '/' }));
  return { supabase, cookies, userId: data.user.id };
}
