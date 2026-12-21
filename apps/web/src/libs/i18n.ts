import { watchEffect } from "vue";
import { createI18n } from "vue-i18n";
import en from "~web/locales/en";
import fr from "~web/locales/fr";

const messages = { fr, en };
export type Locale = keyof typeof messages;
export const locales = Object.keys(messages) as Locale[];

const isLocale = (value: string | null | undefined): value is Locale =>
  locales.includes(value as Locale);

// The choice made with the switcher, else the browser's first language we have, else French.
const browserLocale = navigator.languages.map((tag) => tag.split("-")[0]).find(isLocale);
const stored = localStorage.getItem("locale");

export const i18n = createI18n({
  legacy: false,
  locale: isLocale(stored) ? stored : (browserLocale ?? "fr"),
  fallbackLocale: "fr",
  messages,
  // Zero is singular in French.
  pluralRules: { fr: (count: number) => (count > 1 ? 1 : 0) },
});

/** Also sent to the server as `Accept-Language`, so its messages follow it. */
export const locale = i18n.global.locale;
/** For code outside components, which use `useI18n()` or `$t`. */
export const t = i18n.global.t;

export function setLocale(value: Locale) {
  locale.value = value;
  localStorage.setItem("locale", value);
}

watchEffect(() => {
  document.documentElement.lang = locale.value;
});

/** Dates and numbers in the current locale; a date alone without options. */
export const formatDate = (date: Date | string, options?: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale.value, options).format(new Date(date));
export const formatNumber = (value: number) => value.toLocaleString(locale.value);
