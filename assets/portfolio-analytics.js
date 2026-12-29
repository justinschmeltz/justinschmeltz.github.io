/* Portfolio analytics: load Google Analytics only after an affirmative choice. */
(() => {
  "use strict";
  const ID = "G-QDDZ709D12";
  const HOST = "justinschmeltz.github.io";
  const KEY = "portfolio-analytics-choice-v1";
  const trackPage = document.currentScript?.dataset.track !== "false";
  const prefs = document.getElementById("portfolio-analytics-preferences");
  const panel = document.getElementById("portfolio-analytics-panel");
  const accept = document.getElementById("portfolio-analytics-accept");
  const decline = document.getElementById("portfolio-analytics-decline");
  const status = document.getElementById("portfolio-analytics-status");
  if (!prefs || !panel || !accept || !decline || !status) return;
  prefs.hidden = false;
  const privacySignal = () => navigator.globalPrivacyControl === true ||
    navigator.doNotTrack === "1" || window.doNotTrack === "1";
  let choice = null;
  try { choice = localStorage.getItem(KEY); } catch (_) {}
  let started = false;
  let manualOpen = false;
  const disableKey = "ga-disable-" + ID;
  const consentOff = {
    analytics_storage: "denied", ad_storage: "denied",
    ad_user_data: "denied", ad_personalization: "denied"
  };
  const clearCookies = () => {
    if (location.hostname !== HOST) return;
    document.cookie.split(";").forEach(entry => {
      const name = entry.split("=")[0].trim();
      if (name === "_ga" || name.startsWith("_ga_")) {
        document.cookie = name + "=; Max-Age=0; Path=/; SameSite=Lax; Secure";
        document.cookie = name + "=; Max-Age=0; Path=/; Domain=" + HOST + "; SameSite=Lax; Secure";
      }
    });
  };
  const permitted = () => choice === "allow" && !privacySignal() && location.hostname === HOST && trackPage;
  window[disableKey] = !permitted();
  // Keep campaign attribution, but discard arbitrary query parameters and hash
  // fragments. Do not send a full external referring URL or contact details.
  const cleanLocation = () => {
    const url = new URL(location.href);
    const result = new URL(url.origin + url.pathname);
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(key => {
      const value = url.searchParams.get(key);
      if (value && /^[a-zA-Z0-9_-]{1,80}$/.test(value)) result.searchParams.set(key, value);
    });
    return result.href;
  };
  const cleanReferrer = () => {
    if (!document.referrer) return "";
    try {
      const url = new URL(document.referrer);
      return url.origin === location.origin ? url.origin + url.pathname : url.origin + "/";
    } catch (_) { return ""; }
  };
  function start() {
    if (!permitted() || started) return;
    started = true;
    window[disableKey] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", consentOff);
    window.gtag("consent", "update", {...consentOff, analytics_storage: "granted"});
    window.gtag("js", new Date());
    window.gtag("config", ID, {
      send_page_view: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_expires: 7776000,
      cookie_update: false,
      page_location: cleanLocation(),
      page_referrer: cleanReferrer(),
      page_title: document.title
    });
    const tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
    tag.id = "portfolio-google-analytics";
    document.head.appendChild(tag);
  }
  const showStatus = () => {
    if (privacySignal()) {
      status.textContent = "Analytics is off because your browser sends a privacy preference.";
      accept.disabled = true;
    } else {
      accept.disabled = false;
      status.textContent = choice === "allow" ? "Analytics is currently allowed." :
        choice === "deny" ? "Analytics is currently off." :
        "Optional analytics helps me understand how visitors use this portfolio.";
    }
  };
  function openPanel(userInitiated) {
    manualOpen = userInitiated;
    showStatus();
    panel.hidden = false;
    prefs.setAttribute("aria-expanded", "true");
    if (userInitiated) panel.focus();
  }
  function closePanel() {
    panel.hidden = true;
    prefs.setAttribute("aria-expanded", "false");
    if (manualOpen) prefs.focus();
    manualOpen = false;
  }
  function setChoice(value) {
    if (value === "allow" && privacySignal()) return;
    choice = value;
    try { localStorage.setItem(KEY, value); } catch (_) {}
    if (value === "allow") {
      if (started && window.gtag) {
        window[disableKey] = false;
        window.gtag("consent", "update", {...consentOff, analytics_storage: "granted"});
      } else start();
    } else {
      // Stop sending events before removing the analytics cookies.
      window[disableKey] = true;
      if (started && window.gtag) window.gtag("consent", "update", consentOff);
      clearCookies();
      // Reload only if a tag has already been loaded so no old tag survives.
      if (started) { location.reload(); return; }
    }
    closePanel();
  }
  prefs.addEventListener("click", () => panel.hidden ? openPanel(true) : closePanel());
  accept.addEventListener("click", () => setChoice("allow"));
  decline.addEventListener("click", () => setChoice("deny"));
  panel.addEventListener("keydown", e => {
    if (e.key === "Escape" && manualOpen) closePanel();
  });
  // Keep the choice consistent when changed in another portfolio tab.
  window.addEventListener("storage", e => {
    if (e.key !== KEY) return;
    choice = e.newValue;
    if (!permitted()) {
      window[disableKey] = true;
      if (started && window.gtag) window.gtag("consent", "update", consentOff);
      clearCookies();
      if (started) { location.reload(); return; }
    } else start();
    if (!panel.hidden) showStatus();
  });
  // Explicit fixed event names: never send link text, raw hrefs, form data,
  // visitor-entered values or contact addresses.
  const pdfs = {
    "/assets/Justin_Schmeltz_Resume.pdf": "resume_download_click",
    "/assets/AI_Fluency_Workflow.pdf": "workflow_job_aid_click",
    "/assets/Northstar_Prompt_Library.pdf": "prompt_library_click",
    "/assets/Northstar_Evaluation_Plan.pdf": "evaluation_plan_click"
  };
  function eventFor(link) {
    const raw = link.getAttribute("href") || "";
    if (/^(mailto:|tel:)/i.test(raw)) return "contact_click";
    let url;
    try { url = new URL(raw, location.href); } catch (_) { return null; }
    if (url.origin === location.origin) {
      if (raw.startsWith("#")) return null;
      if (pdfs[url.pathname]) return pdfs[url.pathname];
      if (url.pathname === "/resume.html") return "resume_page_click";
      if (url.pathname === "/northstar.html") return "northstar_case_study_click";
      if (url.pathname === "/everwell.html") return "everwell_case_study_click";
    }
    if (url.hostname === "www.figma.com" && url.pathname.startsWith("/make/")) return "prototype_launch_click";
    if (url.hostname === "www.linkedin.com") return "linkedin_click";
    return null;
  }
  function trackLink(e) {
    if (!permitted() || !started || typeof window.gtag !== "function") return;
    if (!(e.target instanceof Element)) return;
    const link = e.target.closest("a[href]");
    if (!link) return;
    const event = eventFor(link);
    if (event) window.gtag("event", event, {transport_type: "beacon"});
  }
  document.addEventListener("click", trackLink, true);
  document.addEventListener("auxclick", e => { if (e.button === 1) trackLink(e); }, true);
  if (privacySignal() || choice === "deny") clearCookies();
  else if (choice === "allow") start();
  else if (trackPage && location.hostname === HOST) openPanel(false);
})();
