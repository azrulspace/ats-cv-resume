import Link from 'next/link';
import type { ComponentProps } from 'react';
import type { VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import { buttonVariants } from '@/components/ui/button';

/**
 * A link that looks like a button (finding F18). It stays a real <a> with role "link",
 * so screen readers announce it as navigation. Use Button for actions.
 */
export function LinkButton({
  className, variant = 'default', size = 'default', ...props
}: ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>) {
  return <Link data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
