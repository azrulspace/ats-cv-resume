import type { ClientDictionary } from '@/lib/i18n/dictionaries';
import type { ThemePreference } from '@/lib/theme';

export function themeLabel(t: Pick<ClientDictionary, 'common'>, value: ThemePreference): string {
  return value === 'light' ? t.common.themeLight : value === 'dark' ? t.common.themeDark : t.common.themeSystem;
}
