import { redirect } from 'next/navigation';
import { createResumeAction } from '@/app/(auth)/dashboard/actions';

export default async function NewResumePage() {
  const result = await createResumeAction();
  if ('id' in result) {
    redirect(`/resume/${result.id}/edit`);
  }
  redirect('/dashboard');
}
