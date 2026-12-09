import { render as rtlRender, type RenderOptions } from '@testing-library/react';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { clientMessages, getDictionary } from '@/lib/i18n/dictionaries';

const messages = clientMessages(getDictionary('en'));

function English({ children }: { children: React.ReactNode }) {
  return <I18nProvider locale="en" messages={messages}>{children}</I18nProvider>;
}

/** Testing Library's render inside the English app language (rerender keeps the wrapper). */
export function render(ui: React.ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  return rtlRender(ui, { wrapper: English, ...options });
}
