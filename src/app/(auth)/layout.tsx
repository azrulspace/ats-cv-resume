import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { connection } from 'next/server';

// Signed-in pages depend on the session, so they can't be prerendered: render them per request
// (Next.js 16 otherwise warns about connection() outside <Suspense>).
export const instant = false;

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return <>{children}</>;
}
