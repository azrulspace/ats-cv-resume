'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { FileText, LayoutDashboard, Settings, LogOut, ChevronDown } from 'lucide-react';
import type { Profile } from '@/types/resume';

interface AppNavProps {
  profile: Profile | null;
}

export default function AppNav({ profile }: AppNavProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSignOut = async () => {
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
  };

  const initials = profile?.full_name
    ?.split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() ?? '?';

  return (
    <nav className="h-14 border-b border-border bg-background flex items-center px-4 gap-4 shrink-0">
      <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-foreground mr-4">
        <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
          <FileText className="w-4 h-4 text-primary-foreground" />
        </div>
        <span className="text-sm">ResumeATS</span>
      </Link>

      <div className="flex items-center gap-1">
        {/* Base UI Button uses render prop instead of asChild */}
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/dashboard" />} className="text-sm flex items-center gap-1.5">
          <LayoutDashboard className="w-3.5 h-3.5" />
          Dashboard
        </Button>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button variant="ghost" size="sm" className="flex items-center gap-2 h-8 px-2" />
          }>
            <Avatar className="w-6 h-6">
              <AvatarImage src={profile?.avatar_url ?? undefined} />
              <AvatarFallback className="text-xs">{initials}</AvatarFallback>
            </Avatar>
            <span className="text-sm text-muted-foreground hidden sm:block max-w-32 truncate">
              {profile?.full_name ?? profile?.email}
            </span>
            <ChevronDown className="w-3 h-3 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <div className="px-2 py-1.5">
              <p className="text-sm font-medium truncate">{profile?.full_name}</p>
              <p className="text-xs text-muted-foreground truncate">{profile?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/settings" />} className="cursor-pointer">
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut} disabled={loading} className="text-destructive cursor-pointer">
              <LogOut className="w-4 h-4 mr-2" />
              {loading ? 'Signing out...' : 'Sign out'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  );
}
