import 'server-only';
import type { Locale } from './config';
import type { Messages } from './types';
import * as common from './messages/common';
import * as settings from './messages/settings';
import * as dashboard from './messages/dashboard';
import * as importer from './messages/importer';
import * as editor from './messages/editor';
import * as guidance from './messages/guidance';
import * as forms from './messages/forms';
import * as landing from './messages/landing';
import * as login from './messages/login';
import * as analysis from './messages/analysis';
import * as salary from './messages/salary';
import * as improve from './messages/improve';

/**
 * All app messages by language. Server only: client components get one language's messages
 * through <I18nProvider> (see `clientMessages`), never this module.
 */
const en = {
  common: common.en,
  settings: settings.en,
  dashboard: dashboard.en,
  importer: importer.en,
  editor: editor.en,
  guidance: guidance.en,
  forms: forms.en,
  landing: landing.en,
  login: login.en,
  analysis: analysis.en,
  salary: salary.en,
  improve: improve.en,
};

export type Dictionary = Messages<typeof en>;

const id: Dictionary = {
  common: common.id,
  settings: settings.id,
  dashboard: dashboard.id,
  importer: importer.id,
  editor: editor.id,
  guidance: guidance.id,
  forms: forms.id,
  landing: landing.id,
  login: login.id,
  analysis: analysis.id,
  salary: salary.id,
  improve: improve.id,
};

const DICTIONARIES: Record<Locale, Dictionary> = { en, id };

/** Messages rendered only on the server (landing and sign-in pages) stay out of the client payload. */
type ServerOnlyNamespace = 'landing' | 'login';
export type ClientDictionary = Omit<Dictionary, ServerOnlyNamespace>;

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}

export function clientMessages(dict: Dictionary): ClientDictionary {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { landing, login, ...rest } = dict;
  return rest;
}
