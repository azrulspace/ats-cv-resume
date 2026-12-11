import 'server-only';
import { cookies } from 'next/headers';
import { LOCALE_COOKIE, toLocale, type Locale } from './config';
import { getDictionary, clientMessages, type Dictionary, type ClientDictionary } from './dictionaries';

/** The app language of this request: the saved cookie, else English. Makes the render dynamic. */
export async function getLocale(): Promise<Locale> {
  return toLocale((await cookies()).get(LOCALE_COOKIE)?.value);
}

export async function getI18n(): Promise<{ locale: Locale; t: Dictionary; messages: ClientDictionary }> {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return { locale, t, messages: clientMessages(t) };
}
