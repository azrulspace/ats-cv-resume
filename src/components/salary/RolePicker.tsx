'use client';

import { useMemo } from 'react';
import { Combobox } from '@base-ui/react/combobox';
import { CheckIcon, ChevronDownIcon, SearchIcon } from 'lucide-react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { INTL_LOCALE } from '@/lib/i18n/config';
import { FAMILIES } from '@/lib/salary/benchmarks';
import { OCCUPATION_GROUPS } from '@/lib/salary/estimate';
import { cn } from '@/lib/utils';

/** "family:<id>" for a listed role, "group:<code>" for a BPS occupation group (role not listed). */
export type RoleSelection = string;

interface RoleOption { value: RoleSelection; label: string; terms: string; group: boolean }

// Lowercase, accents and punctuation removed, so "UI/UX", "ui ux" and "Ui-Ux" match the same way.
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Searchable role field. Typing matches role names in both languages and the keywords of each role
 * (for example "ux", "akuntan", "frontend"). The occupation groups always stay at the bottom, so a
 * role that isn't listed can still get the Indonesian estimate by group.
 */
export default function RolePicker({ value, onChange, testId }: { value: RoleSelection; onChange: (v: RoleSelection) => void; testId?: string }) {
  const { t, locale } = useI18n();
  const s = t.salary;

  const { groups, byValue } = useMemo(() => {
    const roles: RoleOption[] = FAMILIES.map(f => {
      const label = s.families[f.id as keyof typeof s.families] ?? f.id;
      return { value: `family:${f.id}`, label, terms: norm([label, f.id.replace(/_/g, ' '), ...f.keywords].join(' ')), group: false };
    }).sort((a, b) => a.label.localeCompare(b.label, INTL_LOCALE[locale]));
    const occupationGroups: RoleOption[] = OCCUPATION_GROUPS.map(code => ({
      value: `group:${code}`, label: s.groups[code as keyof typeof s.groups] ?? code, terms: '', group: true,
    }));
    const all = [...roles, ...occupationGroups];
    return {
      groups: [{ value: 'roles', label: s.rolesHeading, items: roles }, { value: 'groups', label: s.groupsHeading, items: occupationGroups }],
      byValue: new Map(all.map(o => [o.value, o])),
    };
  }, [s, locale]);

  const selected = byValue.get(value) ?? null;

  return (
    <div className="space-y-1">
      <span className="text-xs font-medium text-muted-foreground" aria-hidden>{s.role}</span>
      <Combobox.Root
        items={groups}
        value={selected}
        onValueChange={(v: RoleOption | null) => onChange(v?.value ?? '')}
        itemToStringLabel={(o: RoleOption) => o.label}
        isItemEqualToValue={(a: RoleOption, b: RoleOption) => a.value === b.value}
        // Listed roles match on any word of their name or keywords; the groups are always offered.
        filter={(o: RoleOption, query: string) => {
          if (o.group) return true;
          const q = norm(query);
          return !q || q.split(' ').every(word => o.terms.includes(word));
        }}
      >
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Combobox.Input
            aria-label={s.role}
            placeholder={s.rolePlaceholder}
            data-testid={testId}
            className="h-8 w-full min-w-0 rounded-lg border border-input bg-transparent py-1 pr-8 pl-8 text-sm transition-colors outline-none placeholder:text-text-tertiary hover:border-edge-strong focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-10"
          />
          <Combobox.Trigger aria-label={s.role} className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground">
            <ChevronDownIcon className="size-4" aria-hidden />
          </Combobox.Trigger>
        </div>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={4} className="isolate z-50">
            <Combobox.Popup className="max-h-[min(var(--available-height),22rem)] w-(--anchor-width) overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10">
              <Combobox.List>
                {(group: { value: string; label: string; items: RoleOption[] }) => (
                  <Combobox.Group key={group.value} items={group.items} className={cn(group.value === 'groups' && 'mt-1 border-t border-border pt-1')}>
                    <Combobox.GroupLabel className="px-2 py-1 text-xs font-medium text-muted-foreground">{group.label}</Combobox.GroupLabel>
                    <Combobox.Collection>
                      {(o: RoleOption) => (
                        <Combobox.Item
                          key={o.value}
                          value={o}
                          className="relative flex cursor-default items-center rounded-md py-1.5 pr-8 pl-2 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                        >
                          {o.label}
                          <Combobox.ItemIndicator className="absolute right-2 flex size-4 items-center justify-center">
                            <CheckIcon className="size-4" aria-hidden />
                          </Combobox.ItemIndicator>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    </div>
  );
}
