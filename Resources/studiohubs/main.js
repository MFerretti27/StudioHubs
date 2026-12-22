const DEFAULT_ORDER = [
  "Netflix",
  "Disney+",
  "Apple TV+",
  "DC",
  "Marvel Studios",
  "Pixar",
  "Walt Disney Pictures",
  "Warner Bros. Pictures",
  "Lucasfilm Ltd.",
  "Columbia Pictures",
  "Paramount Pictures",
  "MGM Studios",
  "Sony Pictures",
  "DreamWorks Animation",
  "Lionsgate",
  "Amazon Prime",
  "Fox",
  "A24",
  "Blumhouse Productions",
  "Blue Sky Studios",
  "Studio Ghibli",
  "Hulu",
  "New Line Cinema",
  "Happy Madison Productions",
  "Legendary Pictures",
  "Universal"
];

const STUDIO_ALIASES = {
  "marvel studios": ["marvel", "marvel entertainment", "marvel studios llc"],
  "pixar": ["pixar animation studios", "disney pixar"],
  "walt disney pictures": ["walt disney pictures", "walt disney animation studios", "walt disney studios motion pictures"],
  "disney+": ["disney plus", "disney+ originals", "disney plus originals"],
  "apple tv+": ["apple tv", "apple tv plus", "apple original", "apple originals", "apple tv+ originals", "apple studios"],
  "dc": ["dc entertainment", "dc studios", ],
  "fox": ["20th century fox", "20th century studios", "twentieth century fox", "twentieth century studios", "fox searchlight pictures", "searchlight pictures", "20th Century Fox"],
  "warner bros. pictures": ["warner bros", "warner bros.", "warner brothers"],
  "lucasfilm ltd.": ["lucasfilm", "lucasfilm ltd"],
  "columbia pictures": ["columbia", "columbia pictures industries"],
  "paramount pictures": ["paramount", "paramount pictures corporation"],
  "mgm studios": ["mgm", "metro goldwyn mayer", "metro-goldwyn-mayer", "metro-goldwyn-mayer studios", "amazon mgm studios"],
  "sony pictures": ["sony", "sony pictures entertainment", "sony pictures classics", "sony pictures animation", "sony pictures television"],
  "dreamworks animation": ["dreamworks", "dreamworks pictures"],
  "amazon prime": ["amazon studios", "prime video", "amazon prime video", "amazon mgm studios"],
  "lionsgate": ["lions gate", "lions gate entertainment", "lions gate entertainment corp", "lions gate films"],
  "a24": ["a24 films", "a24 film"],
  "blumhouse productions": ["blumhouse", "blumhouse production"],
  "blue sky studios": ["blue sky", "blue sky animation", "blue sky films"],
  "studio ghibli": ["ghibli"],
  "hulu": ["hulu originals"],
  "new line cinema": ["new line", "new line productions", "newline cinema"],
  "happy madison productions": ["happy madison", "happy madison productions llc", "happy madison inc"],
  "legendary pictures": ["legendary", "legendary entertainment", "legendary television"]
};

const STUDIO_VIDEO_SLUGS = {
  "A24": "a24",
  "Blumhouse Productions": "blumhouse-productions",
  "Blue Sky Studios": "blue-sky-studios",
  "Studio Ghibli": "studio-ghibli",
  "Hulu": "hulu",
  "New Line Cinema": "new-line-cinema",
  "Happy Madison Productions": "happy-madison-productions",
  "Legendary Pictures": "legendary-pictures",
  "Marvel Studios": "marvel-studios",
  "Pixar": "pixar",
  "Walt Disney Pictures": "walt-disney-pictures",
  "Disney+": "disney",
  "Apple TV+": "apple-tv-plus",
  "DC": "dc",
  "Fox": "fox",
  "Warner Bros. Pictures": "warner-bros-pictures",
  "Lucasfilm Ltd.": "lucasfilm-ltd",
  "Columbia Pictures": "columbia-pictures",
  "Paramount Pictures": "paramount-pictures",
  "MGM Studios": "metro-goldwyn-mayer",
  "Sony Pictures": "sony",
  "Netflix": "netflix",
  "DreamWorks Animation": "dreamworks-animation",
  "Lionsgate": "lionsgate",
  "Amazon Prime": "prime",
  "Universal": "universal"
};

const STUDIO_LOGO_SLUGS = {
  "A24": "a24",
  "Blumhouse Productions": "blumhouse-productions",
  "Blue Sky Studios": "blue-sky-studios",
  "Studio Ghibli": "studio-ghibli",
  "Hulu": "hulu",
  "New Line Cinema": "new-line-cinema",
  "Happy Madison Productions": "happy-madison-productions",
  "Legendary Pictures": "legendary-pictures",
  "Marvel Studios": "marvel-studios",
  "Pixar": "pixar",
  "Walt Disney Pictures": "walt-disney-pictures",
  "Disney+": "disney",
  "Apple TV+": "apple-tv-plus",
  "DC": "dc",
  "Fox": "fox",
  "Warner Bros. Pictures": "warner-bros-pictures",
  "Lucasfilm Ltd.": "lucasfilm-ltd",
  "Columbia Pictures": "columbia-pictures",
  "Paramount Pictures": "paramount-pictures",
  "MGM Studios": "metro-goldwyn-mayer",
  "Sony Pictures": "sony",
  "Netflix": "netflix",
  "DreamWorks Animation": "dreamworks-animation",
  "Lionsgate": "lionsgate",
  "Amazon Prime": "prime",
  "Universal": "universal"
};

const STUDIO_LOGO_EXTENSIONS = {
  A24: "png",
  "Blumhouse Productions": "png",
  "Blue Sky Studios": "png",
  "Studio Ghibli": "png",
  Hulu: "png",
  "New Line Cinema": "webp",
  "Happy Madison Productions": "png",
  "Legendary Pictures": "png",
  Fox: "png",
  "Apple TV+": "png",
  "MGM Studios": "png",
  "Sony Pictures": "png",
  "Lionsgate": "webp",
  "Amazon Prime": "png"
};

const CANONICAL_DISPLAY_BY_KEY = (() => {
  const map = new Map();
  const add = (name) => {
    const key = String(name || "").trim().toLowerCase();
    if (!key || map.has(key)) return;
    map.set(key, String(name || "").trim());
  };

  Object.keys(STUDIO_LOGO_SLUGS).forEach(add);
  Object.keys(STUDIO_VIDEO_SLUGS).forEach(add);
  DEFAULT_ORDER.forEach(add);
  return map;
})();

let activeStudioAliases = STUDIO_ALIASES;
let configuredAliasNames = new Map();
let editedAliasNames = new Set();
let aliasConfigurationKey = "";
let ALIAS_TO_CANONICAL = new Map();
let ALIAS_TO_CANONICAL_LOOSE = new Map();

function applyStudioAliases(entries) {
  const aliasesByName = entries == null ? STUDIO_ALIASES : Object.fromEntries(
    entries.map((entry) => [normalizeName(entry?.name || entry?.Name), entry?.aliases || entry?.Aliases || []])
  );
  const key = JSON.stringify(aliasesByName);
  if (key === aliasConfigurationKey) return;
  aliasConfigurationKey = key;
  activeStudioAliases = aliasesByName;
  configuredAliasNames = new Map();
  editedAliasNames = new Set();
  for (const name of new Set([...Object.keys(STUDIO_ALIASES), ...Object.keys(aliasesByName)])) {
    const normalizeList = (list) => [...new Set((Array.isArray(list) ? list : []).map(normalizeName))].sort().join("\n");
    if (normalizeList(STUDIO_ALIASES[name]) !== normalizeList(aliasesByName[name])) editedAliasNames.add(name);
  }
  ALIAS_TO_CANONICAL = new Map();
  ALIAS_TO_CANONICAL_LOOSE = new Map();
  for (const [canonical, aliases] of Object.entries(activeStudioAliases)) {
    const canonicalKey = String(canonical || "").trim().toLowerCase();
    const entry = entries?.find((item) => normalizeName(item?.name || item?.Name) === canonicalKey);
    const canonicalDisplay = CANONICAL_DISPLAY_BY_KEY.get(canonicalKey) || entry?.name || entry?.Name || canonical;
    configuredAliasNames.set(canonicalKey, canonicalDisplay);
    ALIAS_TO_CANONICAL.set(canonicalKey, canonicalDisplay);
    for (const alias of aliases || []) {
      ALIAS_TO_CANONICAL.set(normalizeName(alias), canonicalDisplay);
    }

    const canonicalLoose = normalizeNameLoose(canonical);
    if (canonicalLoose && !ALIAS_TO_CANONICAL_LOOSE.has(canonicalLoose)) {
      ALIAS_TO_CANONICAL_LOOSE.set(canonicalLoose, canonicalDisplay);
    }
    for (const alias of aliases || []) {
      const aliasLoose = normalizeNameLoose(alias);
      if (aliasLoose && !ALIAS_TO_CANONICAL_LOOSE.has(aliasLoose)) {
        ALIAS_TO_CANONICAL_LOOSE.set(aliasLoose, canonicalDisplay);
      }
    }
  }
  STUDIO_ID_BY_NAME_CACHE.clear();
  STUDIO_IDS_BY_NAME_CACHE.clear();
  STUDIO_MODAL_ITEMS_CACHE.clear();
}

const CACHE = {
  studios: null,
  ts: 0,
  config: null,
  configTs: 0,
  manualEntries: null,
  manualEntriesTs: 0,
  visibility: null,
  visibilityTs: 0,
  videoEntries: null,
  videoEntriesTs: 0,
};
const STUDIO_ID_BY_NAME_CACHE = new Map();
const STUDIO_IDS_BY_NAME_CACHE = new Map();
const STUDIO_MEDIA_COUNTS_CACHE = new Map();
const STUDIO_MODAL_ITEMS_CACHE = new Map();
applyStudioAliases(null);
const DEBUG_STATE = {
  lastRender: [],
  lastAt: 0,
};
let studioModalRequestSeq = 0;

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const EMPTY_STUDIOS_RETRY_MS = 45 * 1000;
const CONFIG_CACHE_TTL_MS = 30 * 1000;
const CONFIG_RETRY_DELAY_MS = 15 * 60 * 1000;
const VISIBILITY_RETRY_DELAY_MS = 5 * 60 * 1000;
const NO_CARDS_RETRY_DELAY_MS = 20 * 1000;
const MIN_RENDER_INTERVAL_MS = 900;
const FAST_RENDER_DELAY_MS = 40;
const DEFAULT_RENDER_DELAY_MS = 120;
const MAIN_SCREEN_DEFER_MS = 1200;
const MAIN_SCREEN_IDLE_TIMEOUT_MS = 2200;
const HOME_CONTAINER_RETRY_MS = 250;
const PLUGIN_DATA_CACHE_TTL_MS = 15 * 1000;
const STUDIO_MODAL_LIMIT = 48;
const STUDIO_MODAL_CACHE_TTL_MS = 60 * 1000;
const STUDIO_INITIAL_HOVER_PRELOAD_COUNT = 5;
const STUDIO_MAX_INITIAL_HOVER_PRELOAD_COUNT = 24;
let busy = false;
let busyWatchdogTimer = null;
const RENDER_WATCHDOG_MS = 15000;
let renderRootRetryScheduled = false;
let renderRootRetryCount = 0;
const MAX_HOME_CONTAINER_RETRIES = 40;
let scheduleTimer = null;
let lastRenderAt = 0;
let visibilityFallbackUntil = 0;
let configFallbackUntil = 0;
let lastRenderSignature = "";
let homeVisibleLastTick = false;
let homeVisitId = 0;
let randomOrderCache = { visitId: 0, key: "", order: [] };
const BOOT_GUARD_KEY = "__studioHubsBooted";
let hoverVideoObserver = null;
let rowScrollControls = null;

function ensureCss() {
  if (document.getElementById("studiohubs-css")) return;
  const link = document.createElement("link");
  link.id = "studiohubs-css";
  link.rel = "stylesheet";
  link.href = withServer(`/studiohubs/studioHubs.css?v=${Date.now()}`);
  document.head.appendChild(link);
}

function getCfgFromLocalStorage() {
  const enabled = localStorage.getItem("studiohubs.enabled");
  const hoverVideo = localStorage.getItem("studiohubs.hoverVideo");
  const randomOrder = localStorage.getItem("studiohubs.randomOrder");
  const hideHomeSectionTitle = localStorage.getItem("studiohubs.hideHomeSectionTitle");
  const initialHoverPreloadCount = localStorage.getItem("studiohubs.initialHoverPreloadCount");
  const homePosition = String(localStorage.getItem("studiohubs.homePosition") || "after-my-media").trim();

  const parsedInitialHoverPreloadCount = Number.parseInt(String(initialHoverPreloadCount || STUDIO_INITIAL_HOVER_PRELOAD_COUNT), 10);

  return {
    enablePlugin: true,
    enableStudioHubs: enabled == null ? true : enabled !== "false",
    enabled: enabled == null ? true : enabled !== "false",
    hoverVideo: hoverVideo == null ? true : hoverVideo !== "false",
    randomOrder: randomOrder === "true",
    hideHomeSectionTitle: hideHomeSectionTitle === "true",
    initialHoverPreloadCount: Number.isFinite(parsedInitialHoverPreloadCount)
      ? Math.max(0, Math.min(STUDIO_MAX_INITIAL_HOVER_PRELOAD_COUNT, parsedInitialHoverPreloadCount))
      : STUDIO_INITIAL_HOVER_PRELOAD_COUNT,
    homePosition,
  };
}

async function getCfg() {
  if (Date.now() < configFallbackUntil) {
    const fallback = getCfgFromLocalStorage();
    CACHE.config = fallback;
    CACHE.configTs = Date.now();
    return fallback;
  }

  if (CACHE.config && (Date.now() - CACHE.configTs) < CONFIG_CACHE_TTL_MS) return CACHE.config;

  const fallback = getCfgFromLocalStorage();
  try {
    const payload = await fetchJson(`/Plugins/StudioHubs/config?ts=${Date.now()}`);
    const cfg = payload?.config || {};

    const readCfg = (camelKey, pascalKey, fallbackValue) => {
      if (Object.prototype.hasOwnProperty.call(cfg, camelKey)) return cfg[camelKey];
      if (Object.prototype.hasOwnProperty.call(cfg, pascalKey)) return cfg[pascalKey];
      return fallbackValue;
    };

    const aliases = readCfg("studioHubAliases", "StudioHubAliases", null);
    applyStudioAliases(Array.isArray(aliases) ? aliases : null);
    CACHE.config = {
      enablePlugin: readCfg("enablePlugin", "EnablePlugin", true) !== false,
      enableStudioHubs: readCfg("enableStudioHubs", "EnableStudioHubs", true) !== false,
      enabled: readCfg("enableStudioHubs", "EnableStudioHubs", true) !== false,
      hoverVideo: readCfg("studioHubsHoverVideo", "StudioHubsHoverVideo", fallback.hoverVideo) !== false,
      randomOrder: readCfg("studioHubsRandomOrder", "StudioHubsRandomOrder", fallback.randomOrder) === true,
      hideHomeSectionTitle: readCfg("studioHubsHideHomeSectionTitle", "StudioHubsHideHomeSectionTitle", fallback.hideHomeSectionTitle) === true,
      initialHoverPreloadCount: Math.max(0, Math.min(
        STUDIO_MAX_INITIAL_HOVER_PRELOAD_COUNT,
        Number.parseInt(String(readCfg("studioHubsInitialHoverPreloadCount", "StudioHubsInitialHoverPreloadCount", fallback.initialHoverPreloadCount)), 10) || 0
      )),
      homePosition: String(readCfg("studioHubsHomePosition", "StudioHubsHomePosition", "after-my-media") || "after-my-media").trim(),
      studioHubsStudioOrder: Array.isArray(readCfg("studioHubsStudioOrder", "StudioHubsStudioOrder", [])) ? readCfg("studioHubsStudioOrder", "StudioHubsStudioOrder", []) : [],
      studioHubsEnabledStudios: Array.isArray(readCfg("studioHubsEnabledStudios", "StudioHubsEnabledStudios", [])) ? readCfg("studioHubsEnabledStudios", "StudioHubsEnabledStudios", []) : [],
      studioHubsCustomStudios: Array.isArray(readCfg("studioHubsCustomStudios", "StudioHubsCustomStudios", [])) ? readCfg("studioHubsCustomStudios", "StudioHubsCustomStudios", []) : [],
      studioHubCustomStudioImageEntries: Array.isArray(readCfg("studioHubCustomStudioImageEntries", "StudioHubCustomStudioImageEntries", [])) ? readCfg("studioHubCustomStudioImageEntries", "StudioHubCustomStudioImageEntries", []) : [],
    };
    CACHE.configTs = Date.now();
    return CACHE.config;
  } catch {
    configFallbackUntil = Date.now() + CONFIG_RETRY_DELAY_MS;
    CACHE.config = fallback;
    CACHE.configTs = Date.now();
    return fallback;
  }
}

async function getHeaders(extra = {}) {
  let token = "";
  try {
    token =
      window.ApiClient?.accessToken?.() ||
      window.ApiClient?._accessToken ||
      window.ApiClient?._serverInfo?.AccessToken ||
      "";
  } catch {
    token = "";
  }

  let userId = String(window.ApiClient?._serverInfo?.UserId || "").trim();
  if (!userId) {
    userId = await getCurrentUserIdSafe();
  }

  const device = String(window.ApiClient?._deviceInfo?.name || "Browser").replace(/"/g, "");
  const deviceId = String(window.ApiClient?._deviceInfo?.id || window.ApiClient?._deviceId || "web").replace(/"/g, "");
  const version = String(window.ApiClient?._appVersion || "10.11.8").replace(/"/g, "");
  const client = String(window.ApiClient?._appName || "Jellyfin Web").replace(/"/g, "");
  const embyAuth = `MediaBrowser Client="${client}", Device="${device}", DeviceId="${deviceId}", Version="${version}", Token="${String(token || "").replace(/"/g, "")}"`;

  return {
    Accept: "application/json",
    ...(token ? { "X-Emby-Authorization": embyAuth } : {}),
    ...(token ? { "X-Emby-Token": token } : {}),
    ...(userId ? { "X-Emby-UserId": userId, "X-MediaBrowser-UserId": userId } : {}),
    ...extra,
  };
}

function withServer(url) {
  return url;
}

function getHomeContainer() {
  const candidates = Array.from(document.querySelectorAll("#indexPage, #homePage"));
  const page = candidates.find((p) => !p.classList.contains("hide") && p.offsetParent !== null) ||
    document.querySelector("#indexPage:not(.hide)") ||
    document.querySelector("#homePage:not(.hide)");
  if (!page) return null;
  return page.querySelector(".homeSectionsContainer") || page.querySelector(".itemsContainer") || null;
}

function normalizeSectionText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function getSectionTitleText(sectionEl) {
  if (!sectionEl) return "";
  const titleEl =
    sectionEl.querySelector(".sectionTitle") ||
    sectionEl.querySelector("h1, h2, h3, h4") ||
    sectionEl.querySelector("[data-role='title']");
  return normalizeSectionText(titleEl?.textContent || "");
}

const HOME_POSITION_TITLES = {
  "after-my-media": { keys: ["HeaderMyMedia", "HeaderMyMediaSmall"], fallbacks: ["My Media"] },
  "after-continue-watching": { keys: ["HeaderContinueWatching"], fallbacks: ["Continue Watching"] },
  "after-latest-media": {
    keys: ["HeaderLatestMovies", "HeaderLatestEpisodes", "HeaderLatestMedia", "HeaderLatest"],
    prefixKeys: ["LatestFromLibrary"],
    fallbacks: ["Latest Movies", "Latest TV Shows", "Latest Episodes", "Latest Media"],
    prefixFallbacks: ["Latest from"]
  },
  "after-next-up": { keys: ["NextUp", "HeaderNextUp"], fallbacks: ["Next Up"] },
  "after-continue-listening": { keys: ["HeaderContinueListening"], fallbacks: ["Continue Listening"] },
  "after-continue-reading": { keys: ["HeaderContinueReading"], fallbacks: ["Continue Reading"] },
  "after-live-tv": { keys: ["LiveTV", "HeaderLiveTV"], fallbacks: ["Live TV"] },
  "after-active-recordings": { keys: ["HeaderActiveRecordings"], fallbacks: ["Active Recordings"] }
};

function findPositionTarget(sections, position) {
  const configured = HOME_POSITION_TITLES[position];
  if (!configured) return null;
  if (position === "after-my-media") {
    const librarySection = sections.find(candidate => candidate.querySelector(".homeLibraryButtonContainer"));
    if (librarySection) return librarySection;
  }
  const translate = (key, prefix = false) => {
    try {
      const value = prefix ? window.Globalize?.translate?.(key, "") : window.Globalize?.translate?.(key);
      return value && value !== key ? value : "";
    } catch {
      return "";
    }
  };
  const titles = new Set([
    ...configured.keys.map(key => translate(key)), ...configured.fallbacks
  ].filter(Boolean).map(normalizeSectionText));
  const prefixes = [
    ...(configured.prefixKeys || []).map(key => translate(key, true)), ...(configured.prefixFallbacks || [])
  ].filter(Boolean).map(normalizeSectionText);
  return sections.find(candidate => {
    const title = getSectionTitleText(candidate);
    return title && (titles.has(title) || prefixes.some(prefix => title.startsWith(prefix)));
  }) || null;
}

// Inserting into the home container can synchronously upgrade sibling custom elements,
// whose attached/detached callbacks may throw and abort our render.
function safeInsert(root, section, referenceNode) {
  try {
    root.insertBefore(section, referenceNode);
    return true;
  } catch (err) {
    console.error("[StudioHubs] insert failed:", err);
    return section.parentElement === root;
  }
}

function placeSection(root, section) {
  if (!root || !section) return;

  const children = Array.from(root.children).filter((el) => el !== section);
  const position = CACHE.config?.homePosition || "after-my-media";
  const target = findPositionTarget(children, position);
  const reference = position === "bottom" ? null : target ? target.nextElementSibling : children[0] || null;
  // Avoid redundant DOM moves during polling and preserve focus/scroll position.
  if (reference === section || (section.parentElement === root && section.nextElementSibling === reference)) return;
  safeInsert(root, section, reference);
}

function ensureSection(root) {
  let section = document.getElementById("studio-hubs");
  const hasRow = !!section?.querySelector(".studio-hubs-row, .hub-row, .itemsContainer.hub-row");
  const hasNativeScroller = !!section?.querySelector(".studio-hubs-native-scroller");

  if (!section || !hasRow || !hasNativeScroller) {
    if (!section) {
      section = document.createElement("div");
      section.id = "studio-hubs";
    }

    section.className = "homeSection";
    section.innerHTML = `
      <div class="sectionTitleContainer sectionTitleContainer-cards">
        <h2 class="sectionTitle sectionTitle-cards">Studio Collections</h2>
      </div>
      <div class="studio-hubs-native-scroller padded-top-focusscale padded-bottom-focusscale">
        <div class="studio-hubs-row" role="list"></div>
      </div>
    `;
  }

  placeSection(root, section);
  return section;
}

function setHomeSectionTitleHidden(section, hidden) {
  const titleContainer = section?.querySelector(".sectionTitleContainer");
  if (!titleContainer) return;
  // Keep the heading row's dimensions so the scroll arrows stay above the cards.
  // Clear the old container-level hiding when reusing an existing section.
  titleContainer.hidden = false;
  titleContainer.style.display = "";
  const title = titleContainer.querySelector(".sectionTitle");
  if (title) title.style.visibility = hidden === true ? "hidden" : "";
}

// Jellyfin's home hero/backdrop code calls .pause() on elements it finds inside the home
// sections container, assuming they're real upgraded scroller/itemscontainer custom elements.
// Removing the itemsContainer/focuscontainer-x classnames wasn't sufficient to avoid this, so
// stub a harmless no-op .pause()/.play() on our own nodes to prevent the crash regardless of
// whatever selector Jellyfin's code actually uses to find them.
function shimMediaInterface(el) {
  if (!el) return;
  if (typeof el.pause !== "function") el.pause = () => {};
  if (typeof el.play !== "function") el.play = () => Promise.resolve();
}

function setupRowScroller(section, row) {
  if (!section) return;

  let activeRow = row || section.querySelector(".studio-hubs-row, .hub-row, .itemsContainer.hub-row");
  if (!activeRow) return;

  // Don't reuse Jellyfin's own itemsContainer/focuscontainer-x classnames here: their home
  // hero/backdrop script appears to treat elements with those classes as real upgraded
  // custom elements (calling e.g. .pause() on them), which this plain div doesn't implement.
  activeRow.classList.add("studio-hubs-row");
  activeRow.classList.remove("itemsContainer", "focuscontainer-x");
  shimMediaInterface(section);
  shimMediaInterface(activeRow);

  let nativeScroller = section.querySelector(".studio-hubs-native-scroller");
  if (!nativeScroller) {
    nativeScroller = document.createElement("div");
    nativeScroller.className = "studio-hubs-native-scroller padded-top-focusscale padded-bottom-focusscale";

    const parent = activeRow.parentElement;
    if (parent) {
      parent.insertBefore(nativeScroller, activeRow);
      nativeScroller.appendChild(activeRow);
    } else {
      section.appendChild(nativeScroller);
      nativeScroller.appendChild(activeRow);
    }
  }

  shimMediaInterface(nativeScroller);

  if (activeRow.parentElement !== nativeScroller) {
    nativeScroller.appendChild(activeRow);
  }
  setupRowScrollControls(section, nativeScroller, activeRow);
}

function disposeRowScrollControls() {
  if (!rowScrollControls) return;
  rowScrollControls.resizeObserver?.disconnect();
  rowScrollControls.contentObserver.disconnect();
  rowScrollControls.scroller.removeEventListener("scroll", rowScrollControls.update);
  window.removeEventListener("resize", rowScrollControls.update);
  rowScrollControls.controls.remove();
  rowScrollControls.section.classList.remove("studio-hubs-has-scroll-controls");
  rowScrollControls = null;
}

function setupRowScrollControls(section, scroller, row) {
  if (rowScrollControls?.scroller === scroller && rowScrollControls.row === row) {
    rowScrollControls.update();
    return;
  }
  disposeRowScrollControls();

  // Reuse Jellyfin's button styling, not its custom elements: those require the
  // upgraded scroller API that our plain overflow scroller intentionally avoids.
  const controls = document.createElement("div");
  controls.className = "emby-scrollbuttons padded-right studio-hubs-scroll-controls";
  controls.hidden = true;
  scroller.id = "studio-hubs-scroller";

  const createButton = (label, icon) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "paper-icon-button-light emby-scrollbuttons-button";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-controls", scroller.id);
    button.setAttribute("data-ripple", "false");
    const glyph = document.createElement("span");
    glyph.className = `material-icons ${icon}`;
    glyph.setAttribute("aria-hidden", "true");
    button.appendChild(glyph);
    controls.appendChild(button);
    return button;
  };

  const previous = createButton("Previous", "chevron_left");
  const next = createButton("Next", "chevron_right");
  section.insertBefore(controls, scroller);

  const isRTL = () => window.getComputedStyle(scroller).direction === "rtl";
  const update = () => {
    const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    const position = Math.max(0, Math.min(maxScroll, scroller.scrollLeft * (isRTL() ? -1 : 1)));
    const overflowing = scroller.clientWidth > 0 && maxScroll > 20 && !!row.querySelector(".studio-hub-card");
    controls.hidden = !overflowing;
    section.classList.toggle("studio-hubs-has-scroll-controls", overflowing);
    previous.disabled = !overflowing || position <= 1;
    next.disabled = !overflowing || position >= maxScroll - 1;
  };

  const scrollPage = (direction) => {
    const card = row.querySelector(".studio-hub-card");
    if (!card) return;
    const cardStep = card.getBoundingClientRect().width + (parseFloat(window.getComputedStyle(row).columnGap) || 0);
    const style = window.getComputedStyle(scroller);
    const viewport = scroller.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
    const distance = Math.max(1, Math.floor(viewport / cardStep)) * cardStep;
    scroller.scrollBy({
      left: direction * distance * (isRTL() ? -1 : 1),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  previous.addEventListener("click", () => scrollPage(-1));
  next.addEventListener("click", () => scrollPage(1));
  scroller.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update, { passive: true });
  const contentObserver = new MutationObserver(update);
  contentObserver.observe(row, { childList: true });
  const resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
  resizeObserver?.observe(scroller);
  resizeObserver?.observe(row);
  rowScrollControls = { section, scroller, row, controls, update, contentObserver, resizeObserver };
  update();
}

async function fetchJsonViaApiClient(url) {
  const client = window.ApiClient;
  if (!client) throw new Error("ApiClient unavailable");

  if (typeof client.getJSON === "function") {
    return await client.getJSON(url);
  }

  if (typeof client.ajax === "function") {
    return await client.ajax({
      type: "GET",
      url,
      dataType: "json",
      cache: false,
    });
  }

  throw new Error("No supported ApiClient JSON method");
}

async function fetchJson(url) {

  try {
    return await fetchJsonViaApiClient(url);
  } catch (err) {
    console.error("[StudioHubs] fetchJsonViaApiClient failed:", err, url);
    // fall back to manual request path for environments without ApiClient JSON helpers
  }

  const headers = await getHeaders();
  const token = String(headers["X-Emby-Token"] || "").trim();
  const requestUrl = token && !/[?&]api_key=/.test(url)
    ? `${url}${url.includes("?") ? "&" : "?"}api_key=${encodeURIComponent(token)}`
    : url;

  try {
    const res = await fetch(withServer(requestUrl), {
      method: "GET",
      headers,
      cache: "no-store",
      credentials: "same-origin"
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  } catch (err) {
    console.error("[StudioHubs] fetchJson failed:", err, requestUrl);
    throw err;
  }
}

async function getCurrentUserIdSafe() {
  try {
    const user = await window.ApiClient?.getCurrentUser?.();
    if (user?.Id) return String(user.Id);
  } catch {
    // ignore and fallback below
  }

  const fromServerInfo = String(window.ApiClient?._serverInfo?.UserId || "").trim();
  if (fromServerInfo) return fromServerInfo;

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) || "";
      if (!/credential|server/i.test(key)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const data = JSON.parse(raw);
      const servers = Array.isArray(data?.Servers) ? data.Servers : [];
      const uid = String(servers.find((s) => s?.UserId)?.UserId || "").trim();
      if (uid) return uid;
    }
  } catch {
    // ignore
  }

  return "";
}

async function fetchManualEntries() {
  if (CACHE.manualEntries && (Date.now() - CACHE.manualEntriesTs) < PLUGIN_DATA_CACHE_TTL_MS) {
    return CACHE.manualEntries;
  }

  const payload = await fetchJson(`/Plugins/StudioHubs/studio-hubs/collection?ts=${Date.now()}`);
  CACHE.manualEntries = Array.isArray(payload?.entries) ? payload.entries : [];
  CACHE.manualEntriesTs = Date.now();
  return CACHE.manualEntries;
}

async function fetchVisibility() {
  if (CACHE.visibility && (Date.now() - CACHE.visibilityTs) < PLUGIN_DATA_CACHE_TTL_MS) {
    return CACHE.visibility;
  }

  if (Date.now() < visibilityFallbackUntil) {
    return CACHE.visibility || { hiddenNames: [], orderNames: [] };
  }

  const payload = await fetchJson(`/Plugins/StudioHubs/studio-hubs/visibility?profile=desktop&ts=${Date.now()}`);
  visibilityFallbackUntil = 0;
  CACHE.visibility = {
    hiddenNames: Array.isArray(payload?.hiddenNames) ? payload.hiddenNames : [],
    orderNames: Array.isArray(payload?.orderNames) ? payload.orderNames : [],
  };
  CACHE.visibilityTs = Date.now();
  return CACHE.visibility;
}

async function fetchVideoEntries() {
  if (CACHE.videoEntries && (Date.now() - CACHE.videoEntriesTs) < PLUGIN_DATA_CACHE_TTL_MS) {
    return CACHE.videoEntries;
  }

  const payload = await fetchJson(`/Plugins/StudioHubs/studio-hubs/video?ts=${Date.now()}`);
  CACHE.videoEntries = Array.isArray(payload?.entries) ? payload.entries : [];
  CACHE.videoEntriesTs = Date.now();
  return CACHE.videoEntries;
}

async function fetchStudios(userId) {
  if (CACHE.studios) {
    const ageMs = Date.now() - CACHE.ts;
    const ttlMs = CACHE.studios.length ? CACHE_TTL_MS : EMPTY_STUDIOS_RETRY_MS;
    if (ageMs < ttlMs) return CACHE.studios;
  }

  let items = [];
  try {
    const payload = await fetchJson(`/Studios?Limit=400&Recursive=true&SortBy=SortName&SortOrder=Ascending`);
    items = Array.isArray(payload?.Items) ? payload.Items : [];
  } catch {
    items = [];
  }

  // Fallback for servers/configs where /Studios can be empty or restricted.
  if (!items.length && userId) {
    try {
      const qs = new URLSearchParams({
        Recursive: "true",
        Limit: "300",
        IncludeItemTypes: "Movie,Series",
        Fields: "Studios"
      });
      const payload = await fetchJson(`/Users/${encodeURIComponent(userId)}/Items?${qs.toString()}`);
      const mediaItems = Array.isArray(payload?.Items) ? payload.Items : [];
      const map = new Map();

      for (const media of mediaItems) {
        for (const studio of media?.Studios || []) {
          const id = String(studio?.Id || "").trim();
          const name = String(studio?.Name || "").trim();
          if (!id || !name) continue;
          if (!map.has(id)) {
            map.set(id, { Id: id, Name: name });
          }
        }
      }

      items = Array.from(map.values());
    } catch {
      items = [];
    }
  }

  CACHE.studios = items;
  CACHE.ts = Date.now();
  return items;
}

function normalizeName(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeNameLoose(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[().,\-:_+]/g, " ")
    .replace(/\b(ltd|ltd\.|llc|inc|inc\.|company|co\.|corp|corp\.|the|pictures|studios|animation|film|films)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toCanonicalStudioName(name, bypassAliases = false) {
  const raw = String(name || "").trim();
  if (!raw) return "";

  const exactKey = raw.toLowerCase();
  if (bypassAliases) {
    return CANONICAL_DISPLAY_BY_KEY.get(exactKey) || raw;
  }

  if (configuredAliasNames.has(exactKey)) return configuredAliasNames.get(exactKey);
  const exact = ALIAS_TO_CANONICAL.get(exactKey);
  if (exact) return exact;

  const looseKey = normalizeNameLoose(raw);
  const loose = ALIAS_TO_CANONICAL_LOOSE.get(looseKey);
  if (loose) return loose;

  return CANONICAL_DISPLAY_BY_KEY.get(exactKey) || raw;
}

function getStudioMapValue(map, name) {
  const raw = String(name || "").trim();
  if (!raw) return "";

  if (Object.prototype.hasOwnProperty.call(map, raw)) {
    return map[raw];
  }

  const lower = raw.toLowerCase();
  for (const [key, value] of Object.entries(map)) {
    if (String(key).toLowerCase() === lower) {
      return value;
    }
  }

  return "";
}

function buildStudioLookup(studios) {
  const byExact = new Map();
  const byLoose = new Map();

  for (const studio of studios || []) {
    const name = String(studio?.Name || "").trim();
    if (!name) continue;

    const exact = normalizeName(name);
    const loose = normalizeNameLoose(name);
    if (!byExact.has(exact)) byExact.set(exact, studio);
    if (loose && !byLoose.has(loose)) byLoose.set(loose, studio);

    const canonical = toCanonicalStudioName(name);
    const canonicalExact = normalizeName(canonical);
    const canonicalLoose = normalizeNameLoose(canonical);
    if (canonicalExact && !byExact.has(canonicalExact)) byExact.set(canonicalExact, studio);
    if (canonicalLoose && !byLoose.has(canonicalLoose)) byLoose.set(canonicalLoose, studio);
  }

  return { byExact, byLoose };
}

function resolveStudioByName(lookup, name) {
  const canonical = toCanonicalStudioName(name);
  const exact = normalizeName(canonical);
  const loose = normalizeNameLoose(canonical);
  return lookup.byExact.get(exact) || lookup.byLoose.get(loose) || null;
}

function scoreStudioCandidateName(studioName, targetName, bypassAliases = false) {
  const studioRaw = String(studioName || "").trim();
  const targetCanonical = toCanonicalStudioName(targetName, bypassAliases);

  const studioExact = normalizeName(studioRaw);
  const targetExact = normalizeName(targetCanonical || targetName);
  if (bypassAliases) return studioExact && studioExact === targetExact ? 10 : 0;
  const studioCanonicalExact = normalizeName(toCanonicalStudioName(studioRaw));

  const studioLoose = normalizeNameLoose(studioRaw);
  const targetLoose = normalizeNameLoose(targetCanonical || targetName);

  let score = 0;
  if (studioExact && studioExact === targetExact) score += 10;
  if (studioCanonicalExact && studioCanonicalExact === targetExact) score += 8;
  if (studioLoose && studioLoose === targetLoose) score += 5;
  if (targetExact && studioExact.includes(targetExact)) score += 2;
  return score;
}

async function fetchStudioTypeCount(userId, studioId, includeItemTypes) {
  const cacheKey = `${String(userId || "").trim()}:${String(studioId || "").trim()}:${includeItemTypes}`;
  if (STUDIO_MEDIA_COUNTS_CACHE.has(cacheKey)) {
    return Number(STUDIO_MEDIA_COUNTS_CACHE.get(cacheKey) || 0);
  }

  try {
    const qs = new URLSearchParams({
      Recursive: "true",
      Limit: "1",
      IncludeItemTypes: includeItemTypes,
      StudioIds: String(studioId || "").trim(),
    });

    const payload = await fetchJson(`/Users/${encodeURIComponent(userId)}/Items?${qs.toString()}`);
    const count = Number(payload?.TotalRecordCount || 0);
    STUDIO_MEDIA_COUNTS_CACHE.set(cacheKey, count);
    return count;
  } catch {
    STUDIO_MEDIA_COUNTS_CACHE.set(cacheKey, 0);
    return 0;
  }
}

function getStudioSearchTerms(name, bypassAliases = false) {
  const canonical = toCanonicalStudioName(name, bypassAliases);
  if (bypassAliases) return canonical ? [canonical] : [];
  const canonicalKey = normalizeName(canonical);
  const aliases = Array.isArray(activeStudioAliases[canonicalKey]) ? activeStudioAliases[canonicalKey] : [];

  const out = [];
  const seen = new Set();
  const add = (term) => {
    const clean = String(term || "").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };

  add(canonical);
  add(name);
  aliases.slice(0, 20).forEach(add);
  return out;
}

function requiresExactAliasMatching(name, bypassAliases) {
  const key = normalizeName(name);
  return bypassAliases || editedAliasNames.has(key) ||
    (configuredAliasNames.has(key) && !Object.prototype.hasOwnProperty.call(STUDIO_ALIASES, key));
}

async function resolveStudioIdByName(name) {
  const resolved = await resolveStudioIdsByName(name);
  return resolved?.primaryId || "";
}

async function resolveStudioIdsByName(name, bypassAliases = false) {
  const canonical = toCanonicalStudioName(name, bypassAliases);
  const key = normalizeName(canonical || name);
  const exactOnly = requiresExactAliasMatching(key, bypassAliases);
  const cacheKey = bypassAliases ? `custom:${key}` : key;
  if (!key) return { primaryId: "", studioIds: [] };

  if (STUDIO_IDS_BY_NAME_CACHE.has(cacheKey)) {
    const cachedIds = Array.isArray(STUDIO_IDS_BY_NAME_CACHE.get(cacheKey))
      ? STUDIO_IDS_BY_NAME_CACHE.get(cacheKey)
      : [];
    const primaryId = String(cachedIds[0] || STUDIO_ID_BY_NAME_CACHE.get(cacheKey) || "").trim();
    return {
      primaryId,
      studioIds: cachedIds.filter(Boolean),
    };
  }

  if (STUDIO_ID_BY_NAME_CACHE.has(cacheKey)) {
    const cachedPrimary = String(STUDIO_ID_BY_NAME_CACHE.get(cacheKey) || "").trim();
    return {
      primaryId: cachedPrimary,
      studioIds: cachedPrimary ? [cachedPrimary] : [],
    };
  }

  try {
    const terms = getStudioSearchTerms(canonical || name, bypassAliases);
    const payloads = await Promise.all(terms.map(async (searchTerm) => {
      const qs = new URLSearchParams({
        Recursive: "true",
        Limit: "60",
        SortBy: "SortName",
        SortOrder: "Ascending",
        ...(searchTerm ? { SearchTerm: searchTerm } : {}),
      });
      return fetchJson(`/Studios?${qs.toString()}`).catch(() => ({ Items: [] }));
    }));

    const allItems = [];
    const seenStudioIds = new Set();
    for (const payload of payloads) {
      for (const item of Array.isArray(payload?.Items) ? payload.Items : []) {
        const id = String(item?.Id || "").trim();
        const studioName = String(item?.Name || "").trim();
        if (!id || !studioName || seenStudioIds.has(id)) continue;
        seenStudioIds.add(id);
        allItems.push(item);
      }
    }

    // Some servers return sparse/empty results from /Studios for valid names.
    // Fall back to scanning user media and extracting referenced studio IDs.
    if (!allItems.length) {
      const fallbackUserId = await getCurrentUserIdSafe().catch(() => "");
      if (fallbackUserId) {
        const mediaPayloads = await Promise.all(terms.map(async (searchTerm) => {
          const qs = new URLSearchParams({
            Recursive: "true",
            Limit: "300",
            IncludeItemTypes: "Movie,Series",
            Fields: "Studios",
            ...(searchTerm ? { SearchTerm: searchTerm } : {}),
          });

          return fetchJson(`/Users/${encodeURIComponent(fallbackUserId)}/Items?${qs.toString()}`)
            .catch(() => ({ Items: [] }));
        }));

        for (const payload of mediaPayloads) {
          for (const media of Array.isArray(payload?.Items) ? payload.Items : []) {
            for (const studio of Array.isArray(media?.Studios) ? media.Studios : []) {
              const id = String(studio?.Id || "").trim();
              const studioName = String(studio?.Name || "").trim();
              if (!id || !studioName || seenStudioIds.has(id)) continue;
              seenStudioIds.add(id);
              allItems.push({ Id: id, Name: studioName });
            }
          }
        }
      }
    }

    if (!allItems.length) {
      STUDIO_ID_BY_NAME_CACHE.set(cacheKey, "");
      STUDIO_IDS_BY_NAME_CACHE.set(cacheKey, []);
      return { primaryId: "", studioIds: [] };
    }

    const allowedNames = new Set(terms.map(normalizeName));
    const scored = allItems
      .map((studio) => ({
        studio,
        score: exactOnly ? (allowedNames.has(normalizeName(studio?.Name)) ? 10 : 0) : scoreStudioCandidateName(studio?.Name, canonical || name),
      }))
      .sort((a, b) => b.score - a.score);

    let chosen = exactOnly
      ? scored.find(({ score }) => score > 0)?.studio || null
      : scored[0]?.studio || null;
    let approvedIds = [];
    const canonicalTarget = normalizeName(canonical || name);
    const aliasMatches = exactOnly ? scored.filter(({ score }) => score > 0) : scored.filter(({ studio }) => {
      if (allowedNames.has(normalizeName(studio?.Name))) return true;
      const studioCanonical = normalizeName(toCanonicalStudioName(studio?.Name || ""));
      return !!studioCanonical && studioCanonical === canonicalTarget;
    });

    // Prefer canonical alias coverage without additional per-candidate media count requests.
    if (aliasMatches.length) {
      chosen = aliasMatches[0]?.studio || chosen;
      approvedIds = aliasMatches
        .map(({ studio }) => String(studio?.Id || "").trim())
        .filter(Boolean);
    }

    const lookup = exactOnly ? null : buildStudioLookup(allItems);
    const fallback = exactOnly ? null : resolveStudioByName(lookup, canonical || name);
    const id = String(chosen?.Id || fallback?.Id || "").trim();

    if (!approvedIds.length && id) {
      approvedIds = [id];
    }

    const uniqueApprovedIds = Array.from(new Set(approvedIds.filter(Boolean)));
    STUDIO_ID_BY_NAME_CACHE.set(cacheKey, id);
    STUDIO_IDS_BY_NAME_CACHE.set(cacheKey, uniqueApprovedIds);
    return {
      primaryId: id,
      studioIds: uniqueApprovedIds,
    };
  } catch {
    STUDIO_ID_BY_NAME_CACHE.set(cacheKey, "");
    STUDIO_IDS_BY_NAME_CACHE.set(cacheKey, []);
    return { primaryId: "", studioIds: [] };
  }
}

function mergeOrder(orderFromVisibility, manualEntries, autoStudioNames) {
  const merged = [];
  const seen = new Set();
  const add = (name) => {
    const clean = toCanonicalStudioName(name);
    if (!clean) return;
    const key = normalizeName(clean);
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(clean);
  };

  orderFromVisibility.forEach(add);
  manualEntries.map((e) => e?.name || e?.Name).forEach(add);
  DEFAULT_ORDER.forEach(add);
  autoStudioNames.forEach(add);
  return merged;
}

function buildLogoUrl(entry) {
  const fileName = String(entry?.logoFileName || entry?.LogoFileName || "").trim();
  if (!fileName) return null;
  const v = Number(entry?.updatedAtUtc || entry?.UpdatedAtUtc || Date.now());
  return withServer(`/Plugins/StudioHubs/studio-hubs/logo/${encodeURIComponent(fileName)}?v=${encodeURIComponent(v)}`);
}

function buildCustomStudioImageUrl(entry) {
  const fileName = String(entry?.fileName || entry?.FileName || "").trim();
  if (!fileName) return null;
  const version = Number(entry?.updatedAtUtc || entry?.UpdatedAtUtc || Date.now());
  return withServer(`/Plugins/StudioHubs/studio-hubs/custom-studio-image/${encodeURIComponent(fileName)}?v=${encodeURIComponent(version)}`);
}

function buildBundledLogoUrl(name, bypassAliases = false) {
  const canonical = toCanonicalStudioName(name, bypassAliases);
  const slug = getStudioMapValue(STUDIO_LOGO_SLUGS, canonical) || getStudioMapValue(STUDIO_LOGO_SLUGS, name);
  if (!slug) return null;
  const resolveMappedExtension = (studioName) => {
    const rawName = String(studioName || "").trim();
    if (!rawName) return null;

    if (Object.prototype.hasOwnProperty.call(STUDIO_LOGO_EXTENSIONS, rawName)) {
      return STUDIO_LOGO_EXTENSIONS[rawName];
    }

    const lower = rawName.toLowerCase();
    for (const [key, value] of Object.entries(STUDIO_LOGO_EXTENSIONS)) {
      if (String(key).toLowerCase() === lower) {
        return value;
      }
    }

    return null;
  };

  const extension = resolveMappedExtension(canonical) ?? resolveMappedExtension(name) ?? "webp";

  if (extension === "") {
    return withServer(`/studiohubs/studios/${encodeURIComponent(slug)}`);
  }

  return withServer(`/studiohubs/studios/${encodeURIComponent(slug)}.${encodeURIComponent(extension || "webp")}`);
}

function hasBundledLogo(name, bypassAliases = false) {
  const canonical = toCanonicalStudioName(name, bypassAliases);
  const slug = getStudioMapValue(STUDIO_LOGO_SLUGS, canonical) || getStudioMapValue(STUDIO_LOGO_SLUGS, name);
  return !!slug;
}

function buildStudioPrimaryImageUrl(studio) {
  const id = String(studio?.Id || "").trim();
  if (!id) return null;

  const primaryTag = String(studio?.ImageTags?.Primary || "").trim();
  const query = primaryTag
    ? `?tag=${encodeURIComponent(primaryTag)}`
    : "";

  return withServer(`/Items/${encodeURIComponent(id)}/Images/Primary${query}`);
}

function buildVideoUrl(entry) {
  const fileName = String(entry?.fileName || entry?.FileName || "").trim();
  if (!fileName) return null;
  const v = Number(entry?.updatedAtUtc || entry?.UpdatedAtUtc || Date.now());
  return withServer(`/Plugins/StudioHubs/studio-hubs/video/${encodeURIComponent(fileName)}?v=${encodeURIComponent(v)}`);
}

function buildBundledVideoUrl(name, bypassAliases = false) {
  const canonical = toCanonicalStudioName(name, bypassAliases);
  const slug = getStudioMapValue(STUDIO_VIDEO_SLUGS, canonical) || getStudioMapValue(STUDIO_VIDEO_SLUGS, name);
  if (!slug) return null;
  return withServer(`/studiohubs/videos/${encodeURIComponent(slug)}.mp4`);
}

function pickBackdrop(item) {
  const tags = item?.BackdropImageTags || [];
  if (!tags.length) return null;
  return withServer(`/Items/${item.Id}/Images/Backdrop/0?tag=${encodeURIComponent(tags[0])}&quality=90`);
}

function buildStudioHref(studioId, name, studioIds = []) {
  const serverId = window.ApiClient?._serverInfo?.Id || "";
  const ids = Array.from(new Set(
    (Array.isArray(studioIds) ? studioIds : [])
      .map((id) => String(id || "").trim())
      .filter(Boolean)
  ));

  const appendCommonListParams = (qs) => {
    qs.set("includeItemTypes", "Movie,Series");
    qs.set("recursive", "true");
    return qs;
  };

  if (studioId && !ids.includes(studioId)) {
    ids.unshift(studioId);
  }

  if (ids.length > 1) {
    const qs = appendCommonListParams(new URLSearchParams());
    qs.set("studioId", ids[0]);
    qs.set("studioIds", ids.join(","));
    if (serverId) qs.set("serverId", String(serverId));
    return `#/list?${qs.toString()}`;
  }

  if (studioId || ids.length === 1) {
    const selectedId = String(studioId || ids[0] || "").trim();
    const qs = appendCommonListParams(new URLSearchParams());
    qs.set("studioId", selectedId);
    if (serverId) qs.set("serverId", String(serverId));
    return `#/list?${qs.toString()}`;
  }
  return `#/search.html?query=${encodeURIComponent(name)}`;
}

async function fetchStudioItems(userId, studioId) {
  const qs = new URLSearchParams({
    StartIndex: "0",
    Limit: "80",
    Fields: "ImageTags,BackdropImageTags,CommunityRating,CriticRating",
    Recursive: "true",
    IncludeItemTypes: "Movie,Series",
    StudioIds: studioId,
    SortOrder: "Descending",
  });

  const payload = await fetchJson(`/Users/${encodeURIComponent(userId)}/Items?${qs.toString()}`);
  return Array.isArray(payload?.Items) ? payload.Items : [];
}

function getStudioModalElements() {
  let root = document.getElementById("studio-hubs-modal");
  if (!root) {
    root = document.createElement("div");
    root.id = "studio-hubs-modal";
    root.className = "studio-hubs-modal";
    root.innerHTML = `
      <div class="studio-hubs-modal__backdrop" data-close="1"></div>
      <div class="studio-hubs-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="studio-hubs-modal-title">
        <button type="button" class="studio-hubs-modal__close" aria-label="Close">Close</button>
        <div class="studio-hubs-modal__header">
          <h2 id="studio-hubs-modal-title" class="studio-hubs-modal__title">Studio</h2>
        </div>
        <div class="studio-hubs-modal__body">
          <section class="studio-hubs-modal__section">
            <h3 class="studio-hubs-modal__section-title">Movies</h3>
            <div class="studio-hubs-modal__grid" data-section="movies"></div>
          </section>
          <section class="studio-hubs-modal__section">
            <h3 class="studio-hubs-modal__section-title">TV Shows</h3>
            <div class="studio-hubs-modal__grid" data-section="series"></div>
          </section>
        </div>
      </div>
    `;

    const close = () => {
      root.classList.remove("is-open");
      document.body.classList.remove("studio-hubs-modal-open");
    };

    root.querySelector(".studio-hubs-modal__backdrop")?.addEventListener("click", close);
    root.querySelector(".studio-hubs-modal__close")?.addEventListener("click", close);
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && root.classList.contains("is-open")) {
        close();
      }
    });

    document.body.appendChild(root);
  }

  return {
    root,
    title: root.querySelector("#studio-hubs-modal-title"),
    moviesGrid: root.querySelector('[data-section="movies"]'),
    seriesGrid: root.querySelector('[data-section="series"]'),
  };
}

function closeStudioSectionsModal() {
  const root = document.getElementById("studio-hubs-modal");
  if (!root) return;
  root.classList.remove("is-open");
  document.body.classList.remove("studio-hubs-modal-open");
}

function buildStudioModalItemHref(itemId) {
  const id = String(itemId || "").trim();
  if (!id) return "#/";
  const serverId = String(window.ApiClient?._serverInfo?.Id || "").trim();
  const qs = new URLSearchParams({ id });
  if (serverId) qs.set("serverId", serverId);
  return `#/details?${qs.toString()}`;
}

function buildStudioModalItemImage(item) {
  const id = String(item?.Id || "").trim();
  if (!id) return "";

  const primaryTag = String(item?.ImageTags?.Primary || "").trim();
  if (!primaryTag) return "";

  const qs = new URLSearchParams({
    tag: primaryTag,
    fillWidth: "360",
    fillHeight: "540",
    quality: "90",
  });

  return withServer(`/Items/${encodeURIComponent(id)}/Images/Primary?${qs.toString()}`);
}

async function fetchStudioItemsByTypes(userId, studioIds, includeItemTypes) {
  const ids = Array.from(new Set((studioIds || []).map((x) => String(x || "").trim()).filter(Boolean)));
  if (!userId || !ids.length) return [];

  const cacheKey = getStudioModalCacheKey(userId, ids, includeItemTypes);
  const cached = STUDIO_MODAL_ITEMS_CACHE.get(cacheKey);
  if (cached && (Date.now() - cached.ts) < STUDIO_MODAL_CACHE_TTL_MS) {
    return cached.promise;
  }

  const qs = new URLSearchParams({
    StartIndex: "0",
    Limit: String(STUDIO_MODAL_LIMIT),
    Recursive: "true",
    IncludeItemTypes: includeItemTypes,
    SortBy: "DateCreated,SortName",
    SortOrder: "Descending",
    Fields: "ImageTags,PrimaryImageAspectRatio,ProductionYear,CommunityRating",
    StudioIds: ids.join(","),
  });

  const request = fetchJson(`/Users/${encodeURIComponent(userId)}/Items?${qs.toString()}`)
    .then((payload) => Array.isArray(payload?.Items) ? payload.Items : [])
    .catch((err) => {
      STUDIO_MODAL_ITEMS_CACHE.delete(cacheKey);
      throw err;
    });

  STUDIO_MODAL_ITEMS_CACHE.set(cacheKey, {
    ts: Date.now(),
    promise: request,
  });

  return request;
}

async function fetchStudioItemsByTypesViaAliases(userId, studioName, includeItemTypes, bypassAliases = false) {
  if (!userId) return [];

  const canonicalTarget = normalizeName(toCanonicalStudioName(studioName, bypassAliases));
  const terms = getStudioSearchTerms(studioName, bypassAliases);
  const exactOnly = requiresExactAliasMatching(canonicalTarget, bypassAliases);
  if (!canonicalTarget || !terms.length) return [];

  const payloads = await Promise.all(terms.map(async (term) => {
    const qs = new URLSearchParams({
      StartIndex: "0",
      Limit: "120",
      Recursive: "true",
      IncludeItemTypes: includeItemTypes,
      SortBy: "DateCreated,SortName",
      SortOrder: "Descending",
      Fields: "ImageTags,PrimaryImageAspectRatio,ProductionYear,CommunityRating,Studios",
      SearchTerm: term,
    });

    return fetchJson(`/Users/${encodeURIComponent(userId)}/Items?${qs.toString()}`)
      .catch(() => ({ Items: [] }));
  }));

  const out = [];
  const seen = new Set();
  const aliasMatchSet = new Set(terms.map((term) => normalizeName(term)).filter(Boolean));

  for (const payload of payloads) {
    const items = Array.isArray(payload?.Items) ? payload.Items : [];
    for (const item of items) {
      const itemId = String(item?.Id || "").trim();
      if (!itemId || seen.has(itemId)) continue;

      const studioMatch = Array.isArray(item?.Studios) && item.Studios.some((studio) => {
        const studioRaw = normalizeName(studio?.Name || "");
        if (exactOnly) return aliasMatchSet.has(studioRaw);
        const studioCanonical = normalizeName(toCanonicalStudioName(studio?.Name || ""));
        return (
          (!!studioRaw && aliasMatchSet.has(studioRaw)) ||
          (!!studioCanonical && studioCanonical === canonicalTarget)
        );
      });

      if (!studioMatch) continue;
      seen.add(itemId);
      out.push(item);
      if (out.length >= STUDIO_MODAL_LIMIT) return out;
    }
  }

  return out;
}

function mergeUniqueItemsById(primaryItems, secondaryItems) {
  const out = [];
  const seen = new Set();

  for (const item of [...(primaryItems || []), ...(secondaryItems || [])]) {
    const id = String(item?.Id || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(item);
    if (out.length >= STUDIO_MODAL_LIMIT) break;
  }

  return out;
}

function renderStudioModalGrid(gridEl, items, emptyText) {
  if (!gridEl) return;
  gridEl.innerHTML = "";

  if (!Array.isArray(items) || !items.length) {
    const empty = document.createElement("div");
    empty.className = "studio-hubs-modal__empty";
    empty.textContent = emptyText;
    gridEl.appendChild(empty);
    return;
  }

  for (const item of items) {
    const id = String(item?.Id || "").trim();
    const name = String(item?.Name || "Untitled").trim() || "Untitled";

    const card = document.createElement("a");
    card.className = "studio-hubs-modal__item";
    card.href = buildStudioModalItemHref(id);
    card.setAttribute("aria-label", name);
    card.addEventListener("click", () => {
      closeStudioSectionsModal();
    });

    const imageUrl = buildStudioModalItemImage(item);
    if (imageUrl) {
      const img = document.createElement("img");
      img.className = "studio-hubs-modal__item-image";
      img.src = imageUrl;
      img.alt = name;
      card.appendChild(img);
    } else {
      const fallback = document.createElement("div");
      fallback.className = "studio-hubs-modal__item-fallback";
      fallback.textContent = name;
      card.appendChild(fallback);
    }

    const label = document.createElement("div");
    label.className = "studio-hubs-modal__item-title";
    label.textContent = name;
    card.appendChild(label);

    gridEl.appendChild(card);
  }
}

async function openStudioSectionsModal(name, studioId, studioIds = [], bypassAliases = false) {
  const modal = getStudioModalElements();
  if (!modal?.root || !modal.moviesGrid || !modal.seriesGrid) return;
  const requestSeq = ++studioModalRequestSeq;
  modal.root.dataset.requestSeq = String(requestSeq);

  const title = String(name || "Studio").trim() || "Studio";
  if (modal.title) {
    modal.title.textContent = title;
  }

  modal.moviesGrid.innerHTML = '<div class="studio-hubs-modal__empty">Loading movies...</div>';
  modal.seriesGrid.innerHTML = '<div class="studio-hubs-modal__empty">Loading TV shows...</div>';
  modal.root.classList.add("is-open");
  document.body.classList.add("studio-hubs-modal-open");

  const seedIds = normalizeStudioIdList([
    String(studioId || "").trim(),
    ...(Array.isArray(studioIds) ? studioIds : []),
  ]);
  const resolvedIdsPromise = resolveStudioSectionIds(title, studioId, studioIds, bypassAliases)
    .catch(() => []);

  const userId = await getCurrentUserIdSafe().catch(() => "");
  if (!userId) {
    renderStudioModalGrid(modal.moviesGrid, [], "Could not determine current user.");
    renderStudioModalGrid(modal.seriesGrid, [], "Could not determine current user.");
    return;
  }

  const loadAndRender = async (ids) => {
    const normalizedIds = normalizeStudioIdList(ids);
    if (!normalizedIds.length) return [];

    const isCurrentRequest = () => (
      modal.root.classList.contains("is-open") &&
      modal.root.dataset.requestSeq === String(requestSeq)
    );

    if (!isCurrentRequest()) return normalizedIds;

    const moviesPromise = fetchStudioItemsByTypes(userId, normalizedIds, "Movie")
      .catch(() => [])
      .then(async (movies) => {
        const baseMovies = Array.isArray(movies) ? movies : [];

        // Render fast path first, then augment with alias matches.
        if (baseMovies.length && isCurrentRequest()) {
          renderStudioModalGrid(modal.moviesGrid, baseMovies, "No movies found for this studio.");
        }

        const aliasMovies = await fetchStudioItemsByTypesViaAliases(userId, title, "Movie", bypassAliases).catch(() => []);
        const mergedMovies = mergeUniqueItemsById(baseMovies, aliasMovies);

        if (isCurrentRequest()) {
          if (!baseMovies.length || mergedMovies.length !== baseMovies.length) {
            renderStudioModalGrid(modal.moviesGrid, mergedMovies, "No movies found for this studio.");
          }
        }

        return mergedMovies;
      });

    const seriesPromise = fetchStudioItemsByTypes(userId, normalizedIds, "Series")
      .catch(() => [])
      .then(async (series) => {
        const baseSeries = Array.isArray(series) ? series : [];
        if (baseSeries.length && isCurrentRequest()) {
          renderStudioModalGrid(modal.seriesGrid, baseSeries, "No TV shows found for this studio.");
        }
        if (baseSeries.length >= STUDIO_MODAL_LIMIT) return baseSeries;

        const aliasSeries = await fetchStudioItemsByTypesViaAliases(userId, title, "Series", bypassAliases).catch(() => []);
        const mergedSeries = mergeUniqueItemsById(baseSeries, aliasSeries);
        if (isCurrentRequest() && (!baseSeries.length || mergedSeries.length !== baseSeries.length)) {
          renderStudioModalGrid(modal.seriesGrid, mergedSeries, "No TV shows found for this studio.");
        }
        return mergedSeries;
      });

    await Promise.allSettled([moviesPromise, seriesPromise]);
    return normalizedIds;
  };

  // Stage 1: render quickly from currently known IDs.
  let displayedIds = [];
  if (seedIds.length) {
    displayedIds = await loadAndRender(seedIds);
  }

  // Stage 2: expand with alias-resolved IDs and refresh only if set changed.
  const resolvedIds = normalizeStudioIdList(await resolvedIdsPromise);
  if (!resolvedIds.length) {
    if (!displayedIds.length) {
      renderStudioModalGrid(modal.moviesGrid, [], "No movies found for this studio.");
      renderStudioModalGrid(modal.seriesGrid, [], "No TV shows found for this studio.");
    }
    return;
  }

  if (!displayedIds.length || studioIdListKey(displayedIds) !== studioIdListKey(resolvedIds)) {
    await loadAndRender(resolvedIds);
  }
}

async function resolveStudioSectionIds(name, studioId, studioIds = [], bypassAliases = false) {
  const seedIds = Array.from(new Set([
    String(studioId || "").trim(),
    ...(Array.isArray(studioIds) ? studioIds : []).map((x) => String(x || "").trim()),
  ].filter(Boolean)));

  const resolvedByName = await resolveStudioIdsByName(name, bypassAliases).catch(() => ({ studioIds: [] }));
  return Array.from(new Set([
    ...seedIds,
    ...(Array.isArray(resolvedByName?.studioIds) ? resolvedByName.studioIds : [])
      .map((x) => String(x || "").trim())
      .filter(Boolean),
  ]));
}

function getStudioModalCacheKey(userId, studioIds, includeItemTypes) {
  const ids = Array.from(new Set((studioIds || []).map((x) => String(x || "").trim()).filter(Boolean))).sort();
  return `${String(userId || "").trim()}:${String(includeItemTypes || "").trim()}:${ids.join(",")}`;
}

function normalizeStudioIdList(studioIds = []) {
  return Array.from(new Set(
    (Array.isArray(studioIds) ? studioIds : [studioIds])
      .map((x) => String(x || "").trim())
      .filter(Boolean)
  ));
}

function studioIdListKey(studioIds = []) {
  return normalizeStudioIdList(studioIds).sort().join(",");
}

function scheduleIdleWork(callback, timeout = 800) {
  if (typeof callback !== "function") return;

  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(() => callback(), { timeout });
    return;
  }

  setTimeout(() => callback(), 0);
}

function primeHoverVideo(video) {
  if (!video || video.dataset.prewarmed === "1") return;
  video.dataset.prewarmed = "1";
  try {
    video.preload = "auto";
    video.load();
  } catch {
    // ignore preload failures and let hover playback retry
  }
}

function getHoverVideoObserver() {
  if (hoverVideoObserver || typeof IntersectionObserver !== "function") {
    return hoverVideoObserver;
  }

  hoverVideoObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const video = entry.target.querySelector(".studio-hub-video");
      primeHoverVideo(video);
      hoverVideoObserver.unobserve(entry.target);
    }
  }, {
    rootMargin: "160px",
    threshold: 0.2,
  });

  return hoverVideoObserver;
}

function observeHoverVideo(card, video) {
  if (!card || !video) return;
  const observer = getHoverVideoObserver();
  if (observer) {
    observer.observe(card);
    return;
  }

  setTimeout(() => primeHoverVideo(video), 0);
}

function preloadInitialHoverVideos(row, count = STUDIO_INITIAL_HOVER_PRELOAD_COUNT) {
  if (!row || count <= 0) return;

  const videos = Array.from(row.querySelectorAll(".studio-hub-video")).slice(0, count);
  for (const video of videos) {
    primeHoverVideo(video);
  }
}

async function prefetchStudioSections(name, studioId, studioIds = []) {
  const userId = await getCurrentUserIdSafe().catch(() => "");
  if (!userId) return;

  const resolvedIds = await resolveStudioSectionIds(name, studioId, studioIds);
  if (!resolvedIds.length) return;

  await Promise.all([
    fetchStudioItemsByTypes(userId, resolvedIds, "Movie").catch(() => []),
    fetchStudioItemsByTypes(userId, resolvedIds, "Series").catch(() => []),
  ]);
}

function createCard(name, studioId, logoUrl, backdropUrl, videoUrl, studioIds = [], isCustomStudio = false) {
  const a = document.createElement("a");
  a.className = "studio-hub-card";
  a.href = buildStudioHref(studioId, name, studioIds);
  a.dataset.studioName = String(name || "");
  a.dataset.studioId = String(studioId || "");
  a.dataset.studioIds = Array.isArray(studioIds) ? studioIds.join(",") : "";
  a.dataset.studioCustom = isCustomStudio ? "1" : "0";
  a.dataset.hrefSource = studioId ? "studioId" : "search";
  a.dataset.studioPending = studioId ? "0" : "1";
  a.setAttribute("aria-label", name);
  shimMediaInterface(a);

  if (backdropUrl || logoUrl) {
    const img = document.createElement("img");
    img.className = logoUrl ? "studio-hub-img studio-hub-logo" : "studio-hub-img";
    img.src = logoUrl || backdropUrl;
    img.alt = name;
    shimMediaInterface(img);
    a.appendChild(img);
  }

  if (videoUrl) {
    const video = document.createElement("video");
    video.className = "studio-hub-video";
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "none";
    video.src = videoUrl;
    a.appendChild(video);
    observeHoverVideo(a, video);

    a.addEventListener("mouseenter", () => {
      primeHoverVideo(video);
      video.currentTime = 0;
      video.play().catch(() => {});
      video.classList.add("on");
    });
    a.addEventListener("mouseleave", () => {
      video.pause();
      video.classList.remove("on");
    });
  }

  if (!backdropUrl && !logoUrl) {
    const title = document.createElement("span");
    title.className = "studio-hub-title";
    title.textContent = name;
    a.appendChild(title);
  }

  a.addEventListener("click", (ev) => {
    if (ev.defaultPrevented) return;
    if (ev.button !== 0) return;
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();

    // Prefer dataset values because they may have been enriched after first paint.
    const liveName = String(a.dataset.studioName || name || "").trim();
    const liveStudioId = String(a.dataset.studioId || studioId || "").trim();
    const liveStudioIds = String(a.dataset.studioIds || "")
      .split(",")
      .map((x) => String(x || "").trim())
      .filter(Boolean);

    void openStudioSectionsModal(
      liveName || name,
      liveStudioId || studioId,
      liveStudioIds.length ? liveStudioIds : studioIds,
      a.dataset.studioCustom === "1" && !configuredAliasNames.has(normalizeName(liveName)),
    );
  });

  return a;
}

async function resolvePendingCardLinks(row) {
  if (!row) return;

  const cards = Array.from(row.querySelectorAll(".studio-hub-card"));
  if (!cards.length) return;

  const nameKeys = new Map();
  for (const card of cards) {
    const rawName = String(card.dataset.studioName || card.getAttribute("aria-label") || "").trim();
    const key = normalizeName(rawName);
    if (!key) continue;
    if (!nameKeys.has(key)) nameKeys.set(key, {
      name: rawName,
      bypassAliases: card.dataset.studioCustom === "1" && !configuredAliasNames.has(key),
    });
  }

  const resolvedByKey = new Map();
  await Promise.all(Array.from(nameKeys.entries()).map(async ([key, entry]) => {
    const resolved = await resolveStudioIdsByName(entry.name, entry.bypassAliases)
      .catch(() => ({ primaryId: "", studioIds: [] }));
    resolvedByKey.set(key, {
      primaryId: String(resolved?.primaryId || "").trim(),
      studioIds: Array.isArray(resolved?.studioIds)
        ? resolved.studioIds.map((x) => String(x || "").trim()).filter(Boolean)
        : [],
    });
  }));

  for (const card of cards) {
    const rawName = String(card.dataset.studioName || card.getAttribute("aria-label") || "").trim();
    const key = normalizeName(rawName);
    const resolved = key ? resolvedByKey.get(key) : null;
    const resolvedIds = Array.isArray(resolved?.studioIds) ? resolved.studioIds : [];

    const existingId = String(card.dataset.studioId || "").trim();
    const existingIds = String(card.dataset.studioIds || "")
      .split(",")
      .map((x) => String(x || "").trim())
      .filter(Boolean);

    const mergedIds = Array.from(new Set([
      existingId,
      ...existingIds,
      ...resolvedIds,
    ].filter(Boolean))).slice(0, 4);

    const primaryId = String(resolved?.primaryId || existingId || mergedIds[0] || "").trim();
    if (!primaryId) continue;

    card.href = buildStudioHref(primaryId, rawName, mergedIds);
    card.dataset.studioId = primaryId;
    card.dataset.studioIds = mergedIds.join(",");
    card.dataset.hrefSource = resolved?.primaryId ? "studioId+aliases" : "studioId";
    card.dataset.studioPending = "0";
  }
}

function ensureEmptyState(row, message, isLoading = false) {
  if (!row) return;
  const state = document.createElement("div");
  state.className = "studio-hubs-empty";
  if (isLoading) state.dataset.loading = "1";
  state.textContent = message || "No studios available to display.";
  row.appendChild(state);
}

function ensureLoadingState(row) {
  if (!row) return;
  const hasCards = !!row.querySelector(".studio-hub-card");
  const hasState = !!row.querySelector(".studio-hubs-empty");
  if (hasCards || hasState) return;
  ensureEmptyState(row, "Loading studios...", true);
}

function isHomeVisible() {
  return !!document.querySelector("#indexPage:not(.hide), #homePage:not(.hide)");
}

function tickHomeVisitState() {
  const visible = isHomeVisible();
  if (visible && !homeVisibleLastTick) {
    homeVisitId += 1;
    randomOrderCache = { visitId: homeVisitId, key: "", order: [] };
  }
  homeVisibleLastTick = visible;
}

function shuffleArray(values) {
  const out = values.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function getVisitStableOrder(names, cfg) {
  if (!cfg?.randomOrder) {
    return names;
  }

  const key = JSON.stringify(names.map((n) => normalizeName(n)));
  if (
    randomOrderCache.visitId === homeVisitId &&
    randomOrderCache.key === key &&
    Array.isArray(randomOrderCache.order) &&
    randomOrderCache.order.length
  ) {
    return randomOrderCache.order.slice();
  }

  const shuffled = shuffleArray(names);
  randomOrderCache = {
    visitId: homeVisitId,
    key,
    order: shuffled.slice(),
  };
  return shuffled;
}

function buildRenderSignature(entries, cfg) {
  return JSON.stringify({
    hoverVideo: cfg?.hoverVideo !== false,
    entries,
  });
}

async function renderStudioHubs(force = false) {
  tickHomeVisitState();
  if (busy) {
    console.debug("[StudioHubs] renderStudioHubs skipped: busy");
    return;
  }
  const now = Date.now();
  if (!force && (now - lastRenderAt) < MIN_RENDER_INTERVAL_MS) {
    console.debug("[StudioHubs] renderStudioHubs skipped: throttled");
    return;
  }
  lastRenderAt = now;

  const root = getHomeContainer();
  if (!root) {
    // Don't gate this on isHomeVisible(): on a full page reload (e.g. browser back button),
    // boot() can run before Jellyfin has mounted the home page DOM at all, so isHomeVisible()
    // would be false even though home is about to mount. Rely on the retry cap instead so this
    // can't loop forever while genuinely stuck on a non-home page.
    if (renderRootRetryCount >= MAX_HOME_CONTAINER_RETRIES) {
      renderRootRetryCount = 0;
      return;
    }
    console.debug("[StudioHubs] renderStudioHubs: home container not found, scheduling retry", { force, attempt: renderRootRetryCount });
    if (!force || (force && !renderRootRetryScheduled)) {
      renderRootRetryScheduled = true;
      renderRootRetryCount += 1;
      setTimeout(() => {
        renderRootRetryScheduled = false;
        void renderStudioHubs(force);
      }, HOME_CONTAINER_RETRY_MS);
    }
    return;
  }
  renderRootRetryCount = 0;

  busy = true;
  // If a render gets interrupted mid-await (e.g. a fetch that never resolves because the view
  // was torn down by navigation), the finally block below would never run, permanently blocking
  // all future renders. This watchdog guarantees busy can't get stuck forever.
  clearTimeout(busyWatchdogTimer);
  busyWatchdogTimer = setTimeout(() => {
    console.warn("[StudioHubs] render watchdog: forcing busy=false after a stuck render");
    busy = false;
  }, RENDER_WATCHDOG_MS);
  try {
    const section = ensureSection(root);
    const row = section.querySelector(".studio-hubs-row");
    setupRowScroller(section, row);
    ensureLoadingState(row);

    let cfg;
    try {
      cfg = await getCfg();
    } catch (err) {
      console.error("[StudioHubs] getCfg failed:", err);
      ensureEmptyState(row, "Failed to load configuration.");
      return;
    }
    if (!cfg.enablePlugin || !cfg.enableStudioHubs || !cfg.enabled) {
      section.style.display = "none";
      return;
    }

    section.style.display = "";
    placeSection(root, section);
    setHomeSectionTitleHidden(section, cfg.hideHomeSectionTitle);
    const renderDebug = [];

    let userId;
    try {
      userId = await getCurrentUserIdSafe();
    } catch (err) {
      console.error("[StudioHubs] getCurrentUserIdSafe failed:", err);
      ensureEmptyState(row, "Failed to get user information.");
      return;
    }

    let manualEntries = [], videoEntries = [];
    try {
      [manualEntries, videoEntries] = await Promise.all([
        fetchManualEntries().catch((err) => { console.error("[StudioHubs] fetchManualEntries failed:", err); return []; }),
        fetchVideoEntries().catch((err) => { console.error("[StudioHubs] fetchVideoEntries failed:", err); return []; }),
      ]);
    } catch (err) {
      console.error("[StudioHubs] fetch manual/video entries failed:", err);
      ensureEmptyState(row, "Failed to load studio data.");
      return;
    }

    // Use admin-configured studio order and visibility (global for all users)
    const customStudioNames = new Set((cfg.studioHubsCustomStudios || []).map(normalizeName));
    const adminStudioOrder = [];
    const orderedStudioNames = new Set();
    for (const name of [
      ...(Array.isArray(cfg.studioHubsStudioOrder) ? cfg.studioHubsStudioOrder : []),
      ...DEFAULT_ORDER,
      ...(cfg.studioHubsCustomStudios || []),
    ]) {
      const key = normalizeName(name);
      if (key && !orderedStudioNames.has(key)) {
        orderedStudioNames.add(key);
        adminStudioOrder.push(name);
      }
    }
    const adminEnabledStudios = Array.isArray(cfg.studioHubsEnabledStudios) && cfg.studioHubsEnabledStudios.length > 0
      ? cfg.studioHubsEnabledStudios
      : null;

    // Build the final studio order
    let mergedOrder = getVisitStableOrder(adminStudioOrder, cfg);
    
    // If no specific studios enabled, show all in order; otherwise filter to enabled only
    if (adminEnabledStudios) {
      const enabledSet = new Set(adminEnabledStudios.map(normalizeName));
      mergedOrder = mergedOrder.filter((name) => enabledSet.has(normalizeName(name)));
    }

    // Custom studios can use a title card when there is no uploaded or bundled logo.
    mergedOrder = mergedOrder.filter((name) => {
      const manual = manualEntries.find((e) => normalizeName(e?.name || e?.Name) === normalizeName(name));
      const hasManualLogo = !!String(manual?.logoFileName || manual?.LogoFileName || "").trim();
      const isCustomStudio = customStudioNames.has(normalizeName(name));
      return hasManualLogo || hasBundledLogo(name, isCustomStudio) || isCustomStudio;
    });

    const cardModels = [];

    for (const name of mergedOrder) {
      const manual = manualEntries.find((e) => normalizeName(e?.name || e?.Name) === normalizeName(name));
      const manualStudioId = String(manual?.studioId || manual?.StudioId || "").trim();
      let studioId = manualStudioId;
      let idSource = manualStudioId ? "manual" : "none";

      const displayName = String(manual?.name || manual?.Name || name).trim();

      if (!studioId) {
        idSource = "pending";
      }

      const isCustomStudio = customStudioNames.has(normalizeName(name));
      const customImageEntries = Array.isArray(cfg.studioHubCustomStudioImageEntries)
        ? cfg.studioHubCustomStudioImageEntries
        : [];
      const customImageEntry = customImageEntries.find((entry) =>
        normalizeName(entry?.name || entry?.Name) === normalizeName(name));
      const logoUrl = buildCustomStudioImageUrl(customImageEntry) ||
        buildLogoUrl(manual) ||
        buildBundledLogoUrl(displayName || name, isCustomStudio);
      const videoEntry = videoEntries.find((e) => normalizeName(e?.name || e?.Name) === normalizeName(name));
      const videoUrl = cfg.hoverVideo
        ? (buildVideoUrl(videoEntry) || buildBundledVideoUrl(displayName || name, isCustomStudio))
        : null;

      let backdropUrl = null;
      let resolvedStudioIds = studioId ? [studioId] : [];
      if (userId) {
        const resolved = await resolveStudioSectionIds(displayName || name, studioId, studioId ? [studioId] : [], isCustomStudio)
          .catch(() => resolvedStudioIds);
        resolvedStudioIds = normalizeStudioIdList(resolved);

        const [movies, series] = await Promise.all([
          fetchStudioItemsByTypes(userId, resolvedStudioIds, "Movie")
            .catch(() => []),
          fetchStudioItemsByTypes(userId, resolvedStudioIds, "Series")
            .catch(() => []),
        ]);

        let allItems = [...(Array.isArray(movies) ? movies : []), ...(Array.isArray(series) ? series : [])];
        if (allItems.length === 0) {
          const [aliasMovies, aliasSeries] = await Promise.all([
            fetchStudioItemsByTypesViaAliases(userId, displayName || name, "Movie", isCustomStudio)
              .catch(() => []),
            fetchStudioItemsByTypesViaAliases(userId, displayName || name, "Series", isCustomStudio)
              .catch(() => []),
          ]);
          allItems = [...aliasMovies, ...aliasSeries];
        }

        if (allItems.length === 0) {
          renderDebug.push({
            inputName: String(name || ""),
            displayName: String(displayName || ""),
            manualStudioId,
            resolvedStudioId: String(resolvedStudioIds[0] || ""),
            resolvedStudioIds,
            idSource,
            href: "",
            imageUrl: logoUrl,
            videoUrl,
            hiddenReason: "no-library-items",
          });
          continue;
        }

        if (!logoUrl && resolvedStudioIds.length) {
          backdropUrl = pickBackdrop(allItems.find((i) => Array.isArray(i?.BackdropImageTags) && i.BackdropImageTags.length));
        }
      }

      cardModels.push({
        displayName: displayName || name,
        studioId: resolvedStudioIds[0] || studioId,
        studioIds: resolvedStudioIds,
        isCustomStudio,
        logoUrl,
        backdropUrl,
        videoUrl,
      });
      renderDebug.push({
        inputName: String(name || ""),
        displayName: String(displayName || ""),
        manualStudioId,
        resolvedStudioId: String(resolvedStudioIds[0] || studioId || ""),
        resolvedStudioIds,
        idSource,
        href: buildStudioHref(resolvedStudioIds[0] || studioId, displayName || name, resolvedStudioIds),
        imageUrl: logoUrl,
        videoUrl,
      });
    }

    const signature = buildRenderSignature(renderDebug, cfg);
    // Only treat this as "already rendered" if real cards exist. The loading placeholder and the
    // "no cards" empty state both use the studio-hubs-empty class, so including them here caused
    // the loading placeholder to be mistaken for a completed render, permanently skipping re-render.
    const hasExistingRowContent = !!row.querySelector(".studio-hub-card");
    if (signature === lastRenderSignature && hasExistingRowContent) {
      console.debug("[StudioHubs] renderStudioHubs skipped: signature unchanged and row already populated");
      DEBUG_STATE.lastRender = renderDebug;
      DEBUG_STATE.lastAt = Date.now();
      section.style.display = "";
      return;
    }

    const initialHoverPreloadCount = Math.max(
      0,
      Math.min(
        STUDIO_MAX_INITIAL_HOVER_PRELOAD_COUNT,
        Number.parseInt(String(cfg?.initialHoverPreloadCount ?? STUDIO_INITIAL_HOVER_PRELOAD_COUNT), 10) || 0
      )
    );

    lastRenderSignature = signature;
    row.innerHTML = "";

    for (const cardModel of cardModels) {
      row.appendChild(createCard(
        cardModel.displayName,
        cardModel.studioId,
        cardModel.logoUrl,
        cardModel.backdropUrl,
        cardModel.videoUrl,
        cardModel.studioIds,
        cardModel.isCustomStudio,
      ));
    }

    preloadInitialHoverVideos(row, initialHoverPreloadCount);

    // Avoid expensive background ID enrichment during Home render.
    // IDs are resolved lazily for the modal when the user interacts with a card.
    setupRowScroller(section, row);

    DEBUG_STATE.lastRender = renderDebug;
    DEBUG_STATE.lastAt = Date.now();

    if (!row.children.length) {
      console.warn("[StudioHubs] renderStudioHubs produced zero cards", { mergedOrder, cardModels });
      ensureEmptyState(row, "No studio cards could be generated from current data.");
      setupRowScroller(section, row);
      setTimeout(scheduleRender, NO_CARDS_RETRY_DELAY_MS);
    }

    section.style.display = "";
  } catch (err) {
    console.error("[StudioHubs] renderStudioHubs failed:", err);
    const root = getHomeContainer();
    if (root) {
      const section = ensureSection(root);
      const row = section.querySelector(".studio-hubs-row");
      ensureEmptyState(row, "An error occurred while rendering studios.");
    }
  } finally {
    clearTimeout(busyWatchdogTimer);
    busy = false;
  }
}

function scheduleRender(options = {}) {
  const force = options.force === true;
  const delayMs = Number.isFinite(options.delayMs)
    ? Math.max(0, Number(options.delayMs))
    : (force ? FAST_RENDER_DELAY_MS : DEFAULT_RENDER_DELAY_MS);

  tickHomeVisitState();


  if (options.prepaint !== false && isHomeVisible()) {
    const root = getHomeContainer();
    if (root) {
      const section = ensureSection(root);
      const row = section.querySelector(".studio-hubs-row");
      setupRowScroller(section, row);
      ensureLoadingState(row);
      section.style.display = "";
    } else {
      // Home container not ready yet, retry soon
      if (!options._retryCount || options._retryCount < 10) {
        setTimeout(() => {
          scheduleRender({ ...options, _retryCount: (options._retryCount || 0) + 1, delayMs: 100 });
        }, 100);
      }
      return;
    }
  }

  if (scheduleTimer) clearTimeout(scheduleTimer);
  scheduleTimer = setTimeout(() => {
    scheduleTimer = null;
    void renderStudioHubs(force);
  }, delayMs);
}

function scheduleRenderDeferred(options = {}) {
  const force = options.force !== false;
  scheduleIdleWork(() => {
    scheduleRender({
      force,
      prepaint: false,
      delayMs: Number.isFinite(options.delayMs) ? options.delayMs : MAIN_SCREEN_DEFER_MS,
    });
  }, MAIN_SCREEN_IDLE_TIMEOUT_MS);
}

function installLifecycleHooks() {
  const onNav = () => {
    scheduleRenderDeferred({ force: true });
    // Fallback: after a short delay, check if cards are missing and force another render if needed.
    // Only applies while actually on home — otherwise this fires (and loops) on every unrelated page.
    setTimeout(() => {
      if (!isHomeVisible()) return;
      const row = document.querySelector(".studio-hubs-row");
      // Retry if the row is missing entirely (container wasn't ready yet) or still has no content.
      // A loading placeholder doesn't count as "done" — only real cards or a final (non-loading) empty state do.
      const hasFinalContent = !!row?.querySelector(".studio-hub-card, .studio-hubs-empty:not([data-loading])");
      if (!row || !hasFinalContent) {
        console.warn("[StudioHubs] onNav fallback: row missing/empty after idle timeout, forcing retry", { rowFound: !!row });
        scheduleRenderDeferred({ force: true, delayMs: 300 });
      }
    }, MAIN_SCREEN_IDLE_TIMEOUT_MS);
  };

  // Jellyfin Web can navigate without a hard reload or hash change.
  window.addEventListener("hashchange", onNav, { passive: true });
  window.addEventListener("popstate", onNav, { passive: true });
  window.addEventListener("pageshow", onNav, { passive: true });
  window.addEventListener("focus", onNav, { passive: true });
  document.addEventListener("viewshow", onNav, { passive: true });
  document.addEventListener("viewbeforeshow", onNav, { passive: true });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) onNav();
  }, { passive: true });

  // If Home DOM is rebuilt and our section gets dropped, add it back.
  const observer = new MutationObserver(() => {
    if (rowScrollControls && !rowScrollControls.scroller.isConnected) {
      disposeRowScrollControls();
    }
    if (!isHomeVisible()) return;
    if (!document.getElementById("studio-hubs")) {
      onNav();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });
}

function snapshotHomeDomForDiagnostics() {
  try {
    const homeRoot = getHomeContainer();
    const section = document.getElementById("studio-hubs");
    const row = section?.querySelector(".studio-hubs-row") || null;
    return {
      homeVisible: isHomeVisible(),
      homeChildCount: homeRoot ? homeRoot.children.length : null,
      sectionIndex: homeRoot && section ? Array.from(homeRoot.children).indexOf(section) : -1,
      sectionClassList: section ? Array.from(section.classList) : null,
      rowClassList: row ? Array.from(row.classList) : null,
      cardCount: row ? row.querySelectorAll(".studio-hub-card").length : 0,
    };
  } catch (err) {
    return { snapshotError: String(err) };
  }
}

// Jellyfin's own home-screen hero/backdrop code logs its render errors via console.error/window
// "error" rather than throwing something we can catch directly. This was used while diagnosing
// the pause() crash; now that it's fixed structurally via shimMediaInterface, only the manual
// domSnapshot() debug helper below remains, without patching any global console/window behavior.
function boot() {
  if (window[BOOT_GUARD_KEY]) return;
  window[BOOT_GUARD_KEY] = true;

  window.__studioHubsDebug = {
    dump() {
      return JSON.parse(JSON.stringify(DEBUG_STATE.lastRender || []));
    },
    domSnapshot() {
      return snapshotHomeDomForDiagnostics();
    },
    unresolved() {
      return (DEBUG_STATE.lastRender || []).filter((x) => !String(x?.resolvedStudioId || "").trim());
    },
    cards() {
      return Array.from(document.querySelectorAll("#studio-hubs .studio-hub-card")).map((el) => ({
        title: String(el.getAttribute("aria-label") || ""),
        studioId: String(el.dataset.studioId || ""),
        hrefSource: String(el.dataset.hrefSource || ""),
        href: String(el.getAttribute("href") || ""),
      }));
    },
    async resolve(name) {
      const resolved = await resolveStudioIdsByName(name);
      return {
        name: String(name || ""),
        resolvedStudioId: String(resolved?.primaryId || ""),
        resolvedStudioIds: Array.isArray(resolved?.studioIds) ? resolved.studioIds : [],
      };
    },
    lastAt() {
      return DEBUG_STATE.lastAt || 0;
    },
  };

  ensureCss();
  scheduleRenderDeferred({ force: true });
  installLifecycleHooks();
  window.addEventListener("jms:studio-hubs-visibility-updated", () => {
    scheduleRenderDeferred({ force: true });
  }, { passive: true });
}

boot();
