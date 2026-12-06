import { BRAND_CONFIG } from "./brand.js";
import { i18n } from "./i18n.js";

const STORAGE_KEY_THEME = "icg_theme";

function applyTheme(theme) {
  const normalized = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", normalized);
  window.localStorage.setItem(STORAGE_KEY_THEME, normalized);

  const themeSelect = document.getElementById("theme-select");
  if (themeSelect && themeSelect.value !== normalized) {
    themeSelect.value = normalized;
  }
}

function populateLocaleSelect() {
  const select = document.getElementById("locale-select");
  if (!select) return;

  select.innerHTML = "";
  BRAND_CONFIG.supportedLocales.forEach((item) => {
    const option = document.createElement("option");
    option.value = item.code;
    option.textContent = `${item.nativeName} (${item.code})`;
    if (item.code === i18n.locale) {
      option.selected = true;
    }
    select.appendChild(option);
  });

  select.addEventListener("change", async (event) => {
    await i18n.setLocale(event.target.value);
  });
}

function initThemeControls() {
  const savedTheme = window.localStorage.getItem(STORAGE_KEY_THEME) || "light";
  applyTheme(savedTheme);

  const themeSelect = document.getElementById("theme-select");
  if (themeSelect) {
    themeSelect.addEventListener("change", (event) => {
      applyTheme(event.target.value);
    });
  }
}

function initMobileNav() {
  const toggleBtn = document.getElementById("menu-toggle");
  const navLinks = document.getElementById("primary-nav");
  if (!toggleBtn || !navLinks) return;

  toggleBtn.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("is-open");
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
  });
}

function initBrandAssets() {
  let favicon = document.querySelector('link[rel~="icon"]');
  if (!favicon) {
    favicon = document.createElement("link");
    favicon.rel = "icon";
    document.head.appendChild(favicon);
  }
  favicon.type = "image/svg+xml";
  const appScript = [...document.scripts].find((script) => /\/assets\/js\/app\.js(?:\?|$)/.test(script.src));
  favicon.href = appScript
    ? new URL(`../../${BRAND_CONFIG.logoMark}`, appScript.src).href
    : new URL(`./${BRAND_CONFIG.logoMark}`, document.baseURI).href;
}

async function initAuthenticatedNavigation() {
  try {
    const { getCurrentSession, signOutUser } = await import("./auth.js");
    const session = await getCurrentSession();
    if (!session) return;

    const accountLink = document.getElementById("home-account-link");
    if (accountLink) {
      const email = session.user?.email || "Account";
      accountLink.hidden = false;
      accountLink.href = "./dashboard.html";
      accountLink.textContent = i18n.t("homeAccount.signedIn").replace("{email}", email);
      accountLink.title = i18n.t("homeAccount.openDashboard").replace("{email}", email);
      accountLink.setAttribute("aria-label", accountLink.title);
    }

    document.querySelectorAll('a[href*="register.html"]').forEach((link) => {
      link.href = "./dashboard.html";
      const label = link.querySelector("span") || link;
      if (label === link) label.textContent = "Open Dashboard";
      else label.textContent = "Open Dashboard";
    });

    document.querySelectorAll('a[href*="login.html"]').forEach((link) => {
      link.href = "#logout";
      link.removeAttribute("data-i18n");
      link.classList.add("home-logout-link");
      link.textContent = i18n.t("dashboard.signOut");
      link.title = i18n.t("dashboard.signOut");
      link.setAttribute("aria-label", i18n.t("dashboard.signOut"));
      link.addEventListener("click", async (event) => {
        event.preventDefault();
        link.setAttribute("aria-disabled", "true");
        link.textContent = i18n.t("homeAccount.loggingOut");
        try {
          await signOutUser();
          window.location.assign("./index.html");
        } catch (error) {
          console.error("Could not sign out:", error);
          link.removeAttribute("aria-disabled");
          link.textContent = i18n.t("dashboard.signOut");
          window.alert(i18n.t("homeAccount.logoutError"));
        }
      });
    });

    document.addEventListener("icg:locale-changed", () => {
      if (accountLink) {
        const email = session.user?.email || "Account";
        accountLink.textContent = i18n.t("homeAccount.signedIn").replace("{email}", email);
        accountLink.title = i18n.t("homeAccount.openDashboard").replace("{email}", email);
        accountLink.setAttribute("aria-label", accountLink.title);
      }
      document.querySelectorAll(".home-logout-link").forEach((link) => {
        link.textContent = i18n.t("dashboard.signOut");
        link.setAttribute("aria-label", i18n.t("dashboard.signOut"));
      });
    });
  } catch (error) {
    console.warn("Could not check authenticated navigation:", error);
  }
}

async function bootstrap() {
  initBrandAssets();
  initThemeControls();
  initMobileNav();
  await i18n.init();
  populateLocaleSelect();
  i18n.applyTranslations();
  await initAuthenticatedNavigation();
}

document.addEventListener("DOMContentLoaded", bootstrap);
