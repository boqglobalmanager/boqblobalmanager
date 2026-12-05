/**
 * Centralized brand and domain configuration for IRONCREST GLOBAL.
 * Update values here to reflect confirmed domains or visual tokens.
 */
export const BRAND_CONFIG = Object.freeze({
  name: "IRONCREST GLOBAL",
  tagline: "Intelligent Global Procurement",
  domain: "procurement.ironcrest.invalid",
  supportEmail: "support@ironcrest.invalid",
  rfqEmail: "rfq@ironcrest.invalid",
  defaultCurrency: "USD",
  defaultLocale: "en",
  rtlLocales: ["ar", "ckb"],
  supportedLocales: [
    { code: "en", name: "English", nativeName: "English", dir: "ltr" },
    { code: "ar", name: "Arabic", nativeName: "العربية", dir: "rtl" },
    { code: "ckb", name: "Sorani", nativeName: "Sorani", dir: "rtl" },
    { code: "fr", name: "French", nativeName: "Français", dir: "ltr" },
    { code: "de", name: "German", nativeName: "Deutsch", dir: "ltr" },
    { code: "tr", name: "Turkish", nativeName: "Türkçe", dir: "ltr" },
    { code: "zh-CN", name: "Chinese Simplified", nativeName: "简体中文", dir: "ltr" },
    { code: "es", name: "Spanish", nativeName: "Español", dir: "ltr" },
    { code: "ru", name: "Russian", nativeName: "Русский", dir: "ltr" }
  ],
  logoMark: "/assets/images/Ironcrest Global Logistics Emblem.png"
});
