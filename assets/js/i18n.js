import { BRAND_CONFIG } from "./brand.js";

const STORAGE_KEY_LOCALE = "icg_locale";

function getNestedValue(obj, keyPath) {
  if (!obj || !keyPath) return undefined;
  return keyPath.split(".").reduce((acc, part) => {
    if (acc && Object.prototype.hasOwnProperty.call(acc, part)) {
      return acc[part];
    }
    return undefined;
  }, obj);
}

export class I18nEngine {
  constructor() {
    this.locale = BRAND_CONFIG.defaultLocale;
    this.dictionary = {};
    this.fallbackDictionary = {};
  }

  resolveInitialLocale() {
    const saved = window.localStorage.getItem(STORAGE_KEY_LOCALE);
    const supportedCodes = BRAND_CONFIG.supportedLocales.map((l) => l.code);
    if (saved === "kmr") {
      window.localStorage.setItem(STORAGE_KEY_LOCALE, "ckb");
      return "ckb";
    }
    if (saved && supportedCodes.includes(saved)) {
      return saved;
    }
    return BRAND_CONFIG.defaultLocale;
  }

  getDirectionForLocale(localeCode) {
    const found = BRAND_CONFIG.supportedLocales.find((l) => l.code === localeCode);
    if (found) return found.dir;
    return BRAND_CONFIG.rtlLocales.includes(localeCode) ? "rtl" : "ltr";
  }

  async fetchJson(localeCode) {
    const response = await fetch(`./assets/i18n/${localeCode}.json`, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Failed to load translation file for ${localeCode}: ${response.status}`);
    }
    return response.json();
  }

  async init() {
    this.locale = this.resolveInitialLocale();
    try {
      this.fallbackDictionary = await this.fetchJson(BRAND_CONFIG.defaultLocale);
    } catch (_) {
      this.fallbackDictionary = {};
    }
    await this.setLocale(this.locale, { persist: false });
  }

  async setLocale(localeCode, { persist = true } = {}) {
    const supportedCodes = BRAND_CONFIG.supportedLocales.map((l) => l.code);
    const targetLocale = supportedCodes.includes(localeCode)
      ? localeCode
      : BRAND_CONFIG.defaultLocale;

    try {
      this.dictionary = await this.fetchJson(targetLocale);
      this.locale = targetLocale;
    } catch (error) {
      console.warn(`[i18n] Falling back to ${BRAND_CONFIG.defaultLocale}:`, error.message);
      this.dictionary = this.fallbackDictionary;
      this.locale = BRAND_CONFIG.defaultLocale;
    }

    const dir = this.getDirectionForLocale(this.locale);
    document.documentElement.lang = this.locale;
    document.documentElement.dir = dir;

    if (persist) {
      window.localStorage.setItem(STORAGE_KEY_LOCALE, this.locale);
    }

    this.applyTranslations();
    document.dispatchEvent(
      new CustomEvent("icg:locale-changed", { detail: { locale: this.locale, dir } })
    );
  }

  t(key) {
    const primary = getNestedValue(this.dictionary, key);
    if (typeof primary === "string") return primary;
    const fallback = getNestedValue(this.fallbackDictionary, key);
    if (typeof fallback === "string") return fallback;
    return key;
  }

  applyTranslations(root = document) {
    root.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = this.t(key);
    });

    root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      el.setAttribute("placeholder", this.t(key));
    });

    root.querySelectorAll("[data-i18n-title]").forEach((el) => {
      const key = el.getAttribute("data-i18n-title");
      el.setAttribute("title", this.t(key));
    });

    root.querySelectorAll("[data-i18n-aria-label]").forEach((el) => {
      const key = el.getAttribute("data-i18n-aria-label");
      el.setAttribute("aria-label", this.t(key));
    });
  }

  formatNumber(value, options = {}) {
    return new Intl.NumberFormat(this.locale, options).format(value);
  }

  formatCurrency(amount, currency = BRAND_CONFIG.defaultCurrency) {
    return new Intl.NumberFormat(this.locale, {
      style: "currency",
      currency
    }).format(amount);
  }

  formatDate(dateInput, options = { year: "numeric", month: "short", day: "numeric" }) {
    const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
    return new Intl.DateTimeFormat(this.locale, options).format(date);
  }
}

export const i18n = new I18nEngine();
