import { render as rtlRender, type RenderOptions } from '@testing-library/react';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { clientMessages, getDictionary } from '@/lib/i18n/dictionaries';
import type { Locale } from '@/lib/i18n/config';

function wrapperFor(locale: Locale) {
  const messages = clientMessages(getDictionary(locale));
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <I18nProvider locale={locale} messages={messages}>{children}</I18nProvider>;
  };
}

/** Testing Library's render inside an app language (English by default; rerender keeps the wrapper). */
export function render(ui: React.ReactElement, options?: Omit<RenderOptions, 'wrapper'> & { locale?: Locale }) {
  const { locale = 'en', ...rest } = options ?? {};
  return rtlRender(ui, { wrapper: wrapperFor(locale), ...rest });
}
