/* SMRITHI public site — renders all content from /api/site and polls for updates. */

const state = {
  data: null,
  section: "home",
  galleryGroup: "all",
  expanded: new Set(),
  defaultsApplied: false,
  sportFilter: "",
  eventsSport: "",
  eventsGender: "all",
  eventsView: "overview",
  resultsSport: "all",
  resultsGender: "all",
  resultsTab: "matches",
  resultsOpen: new Set(),
  standingsView: "points",
  eventOpen: "",
  eventsQuery: "",
  bgPick: "",
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const escapeHTML = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });

const teamName = (id, fallback = "—") => {
  if (!id) return fallback;
  const team = state.data?.teams.find((item) => item.id === id);
  return team ? team.name : fallback;
};

const statusLabel = (status) =>
  ({ live: "Live", finished: "Finished", upcoming: "Upcoming" })[status] || "Upcoming";

function lighten(hex, amount = 0.14) {
  const value = hex.replace("#", "");
  if (value.length !== 6) return hex;
  const channels = [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16));
  const lifted = channels.map((channel) =>
    Math.min(255, Math.round(channel + (255 - channel) * amount)),
  );
  return `#${lifted.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

/* ------------------------------- theme ------------------------------- */

function initTheme() {
  const stored = localStorage.getItem("torque-theme");
  if (stored === "light" || stored === "dark") {
    document.body.classList.toggle("light-theme", stored === "light");
    document.body.classList.toggle("dark-theme", stored === "dark");
  }
  $("#themeToggle")?.addEventListener("click", () => {
    const isLight = document.body.classList.toggle("light-theme");
    document.body.classList.toggle("dark-theme", !isLight);
    localStorage.setItem("torque-theme", isLight ? "light" : "dark");
    // Colours depend on the mode, so paint them again after the switch.
    if (state.data?.settings) applyAccent(state.data.settings);
  });
}

function applyThemeDefaults(settings) {
  if (localStorage.getItem("torque-theme") || state.defaultsApplied) return;
  state.defaultsApplied = true;
  const mode = settings.theme?.defaultMode === "light" ? "light" : "dark";
  document.body.classList.toggle("light-theme", mode === "light");
  document.body.classList.toggle("dark-theme", mode === "dark");
}

const HEX = /^#[0-9a-fA-F]{6}$/;

function applyAccent(settings) {
  const theme = settings.theme || {};
  const pick = (value, fallback) => (HEX.test(String(value || "")) ? value : fallback);
  const accent = pick(theme.accent, "#e50914");
  const accentHover = theme.accentHover && HEX.test(theme.accentHover) ? theme.accentHover : lighten(accent);
  const root = document.documentElement.style;
  root.setProperty("--accent-gold", accent);
  root.setProperty("--accent-gold-hover", accentHover);
  root.setProperty("--site-accent", accent);
  root.setProperty("--site-accent-hover", accentHover);
  // Light mode needs its own surfaces and text colours to stay readable,
  // whatever dark palette the admin saved.
  const light = document.body.classList.contains("light-theme");
  if (light) {
    root.setProperty("--site-bg", "#f4f5f7");
    root.setProperty("--site-surface", "#ffffff");
    root.setProperty("--site-surface-2", "#eceef3");
    root.setProperty("--site-line", "#d7dbe3");
    root.setProperty("--site-text", "#14161a");
    root.setProperty("--site-muted", "#5a6472");
    root.setProperty("--site-nav", "#ffffff");
    root.setProperty("--site-footer", "#ffffff");
  } else {
    root.setProperty("--site-bg", pick(theme.bg, "#000000"));
    root.setProperty("--site-surface", pick(theme.surface, "#141414"));
    root.setProperty("--site-surface-2", pick(theme.surface2, "#1c1c1c"));
    root.setProperty("--site-line", pick(theme.line, "#262626"));
    root.setProperty("--site-text", pick(theme.text, "#ffffff"));
    root.setProperty("--site-muted", pick(theme.muted, "#b3b3b3"));
    root.setProperty("--site-nav", pick(theme.nav, "#000000"));
    root.setProperty("--site-footer", pick(theme.footer, "#000000"));
  }

  // Background photo: the admin's own image wins. Otherwise one event photo
  // is chosen at random for this visit.
  const safeUrl = (value) => {
    const text = String(value || "").trim();
    return /^(\/|https?:\/\/)/i.test(text) ? text.replace(/"/g, "%22") : "";
  };
  if (!state.bgPick) {
    const photos = Object.values(EVENT_IMAGES);
    state.bgPick = photos[Math.floor(Math.random() * photos.length)] || "";
  }
  const background = safeUrl(theme.backgroundUrl) || (theme.backgroundRandom !== false ? state.bgPick : "");
  root.setProperty("--site-bg-image", background ? `url("${background}")` : "none");

  // Remember the painted colours. A small script in index.html reads this on
  // the next visit, so the page opens in the saved colour and never flashes
  // the default red first.
  try {
    localStorage.setItem(
      "torque-theme-vars",
      JSON.stringify({
        mode: light ? "light" : "dark",
        accent,
        accentHover,
        bg: root.getPropertyValue("--site-bg").trim(),
        surface: root.getPropertyValue("--site-surface").trim(),
        surface2: root.getPropertyValue("--site-surface-2").trim(),
        line: root.getPropertyValue("--site-line").trim(),
        text: root.getPropertyValue("--site-text").trim(),
        muted: root.getPropertyValue("--site-muted").trim(),
        nav: root.getPropertyValue("--site-nav").trim(),
        footer: root.getPropertyValue("--site-footer").trim(),
      }),
    );
  } catch (error) {
    /* Private mode can block storage. The page still works. */
  }
  document.documentElement.classList.remove("theme-booting");
}

/* ---------------------------- navigation ----------------------------- */

function showSection(target, { updateHash = true } = {}) {
  const section = document.getElementById(target);
  if (!section) return;
  state.section = target;
  $$(".page-section").forEach((item) => item.classList.toggle("active", item === section));
  $$(".nav-item[data-target]").forEach((item) =>
    item.classList.toggle("active", item.dataset.target === target),
  );
  $("#sidebar")?.classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (updateHash && window.location.hash !== `#${target}`) {
    history.replaceState(null, "", `#${target}`);
  }
}

function initNavigation() {
  $$(".nav-item[data-target]").forEach((item) => {
    item.addEventListener("click", (event) => {
      event.preventDefault();
      showSection(item.dataset.target);
    });
  });
  $$("[data-goto]").forEach((item) => {
    item.addEventListener("click", () => showSection(item.dataset.goto));
  });
  const hash = window.location.hash.replace("#", "");
  if (hash && document.getElementById(hash)) showSection(hash, { updateHash: false });
}

function initMobileMenu() {
  $("#hamburger")?.addEventListener("click", () => $("#sidebar")?.classList.add("open"));
  $("#closeMenu")?.addEventListener("click", () => $("#sidebar")?.classList.remove("open"));
}

/* ------------------------------ lightbox ----------------------------- */

function initLightbox() {
  const box = $("#imageLightbox");
  const img = $("#lightboxImg");
  const close = () => {
    box.style.display = "none";
    document.body.style.overflow = "";
  };
  $("#lightboxClose")?.addEventListener("click", close);
  box?.addEventListener("click", (event) => {
    if (event.target === box || event.target === img?.parentElement) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && box.style.display === "flex") close();
  });
  window.openLightbox = (src, caption = "") => {
    if (!src) return;
    img.src = src;
    img.alt = caption;
    box.style.display = "flex";
    document.body.style.overflow = "hidden";
  };
}

/* ------------------------------ rendering ---------------------------- */

function renderBrand(settings) {
  const name = settings.brand?.name || "SMRITHI";
  const version = settings.brand?.version || "";
  const logo = settings.brand?.logoUrl || "/assets/smriti-logo.svg";
  for (const id of ["brandLogo", "mobileLogo", "footerLogo"]) {
    const img = document.getElementById(id);
    if (!img) continue;
    img.src = logo;
    img.style.display = logo ? "" : "none";
  }
  $("#mobileBrandName").textContent = name;
  $("#mobileBrandVersion").textContent = version;
  $("#footerBrand").textContent = name;
  $("#footerBrandVersion").textContent = version;
  document.title = `${name}${version ? ` ${version}` : ""} | ${settings.hero?.title || "Sports Fest"}`;
  $("#aboutSectionTitle").textContent = `ABOUT ${`${name} ${version}`.trim().toUpperCase()}`;
  $("#footerTagline").textContent = settings.footer?.tagline || "";
  $("#footerCopyright").textContent = settings.footer?.copyright || "";
  $("#footerCredits").textContent = settings.footer?.credits || "";
}

function setVisible(node, visible) {
  if (!node) return;
  node.style.display = visible ? "" : "none";
}

function renderHero(settings) {
  const hero = settings.hero || {};
  $("#heroTitle").textContent = hero.title || "";
  $("#heroSubtitle").textContent = hero.subtitle || "";
  $("#heroLocation").textContent = hero.location || "";
  setVisible($("#heroLocation"), Boolean(hero.location));
  const primary = $("#heroPrimary");
  primary.textContent = hero.primaryCtaLabel || "View Leaderboard";
  primary.dataset.goto = hero.primaryCtaTarget || "leaderboard";

  $("#heroDates").innerHTML = (hero.dates || [])
    .map(
      (date) =>
        `<div class="date-item"><span>${escapeHTML(date.day)}</span>${escapeHTML(date.month)}</div>`,
    )
    .join("");
  setVisible($("#heroDates"), (hero.dates || []).length > 0);

  const photoWrap = $("#heroImageContainer");
  const photo = $("#heroImage");
  if (hero.photoUrl) {
    photo.src = hero.photoUrl;
    photo.alt = `${settings.brand?.name || "Fest"} photo`;
    photo.onclick = () => window.openLightbox(hero.photoUrl, "Fest photo");
    photoWrap.style.display = "block";
  } else {
    photoWrap.style.display = "none";
  }

  const ruleBook = $("#heroRuleBook");
  const ruleBookUrl = settings.documents?.ruleBookUrl || hero.ruleBookUrl;
  if (ruleBookUrl) {
    ruleBook.href = ruleBookUrl;
    ruleBook.textContent = settings.documents?.ruleBookLabel || hero.ruleBookLabel || "Rule Book";
    ruleBook.style.display = "";
  } else {
    ruleBook.style.display = "none";
  }

  const brochure = $("#heroBrochure");
  if (brochure) {
    if (settings.documents?.brochureUrl) {
      brochure.href = settings.documents.brochureUrl;
      brochure.textContent = settings.documents.brochureLabel || "Brochure";
      brochure.style.display = "";
    } else {
      brochure.style.display = "none";
    }
  }
}

function renderMap(settings) {
  const map = settings.map || {};
  const card = $("#mapCard");

  const frame = $("#mapFrame");
  const frameWrap = $("#mapFrameWrap");
  if (map.embedUrl) {
    frame.src = map.embedUrl;
    frame.style.display = "";
  } else {
    frame.removeAttribute("src");
    frame.style.display = "none";
  }
  setVisible(frameWrap, Boolean(map.embedUrl));

  const link = $("#mapLink");
  if (map.linkUrl) {
    link.href = map.linkUrl;
    link.textContent = map.linkLabel || "View on Google Maps";
    link.style.display = "";
  } else {
    link.style.display = "none";
  }

  setVisible(card, Boolean(map.embedUrl) || Boolean(map.linkUrl));
}

/* ------------------------- event locations ------------------------- */

function coordsOf(row) {
  const lat = Number(String(row?.lat || "").trim());
  const lng = Number(String(row?.lng || "").trim());
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

function renderLocations(settings) {
  const grid = $("#locationGrid");
  if (!grid) return;
  const rows = (settings.locations || []).filter((row) => coordsOf(row));
  if (!rows.length) {
    grid.innerHTML = "";
    return;
  }
  grid.innerHTML = rows
    .map((row) => {
      const { lat, lng } = coordsOf(row);
      const pad = 0.006;
      const bbox = [lng - pad, lat - pad * 0.6, lng + pad, lat + pad * 0.6]
        .map((n) => n.toFixed(5))
        .join(",");
      const embed = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
        bbox,
      )}&layer=mapnik&marker=${lat}%2C${lng}`;
      const google = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
      const title = escapeHTML(row.event || row.venue || "Venue");
      return `<article class="location-card">
        <a class="location-map" href="${google}" target="_blank" rel="noopener" aria-label="Open ${title} in Google Maps">
          <iframe src="${embed}" title="Map of ${title}" loading="lazy" tabindex="-1" aria-hidden="true"></iframe>
          <span class="location-map-open"><span>Open in Google Maps</span></span>
        </a>
        <div class="location-body">
          <p class="location-event">${title}</p>
          ${row.venue ? `<p class="location-venue">${escapeHTML(row.venue)}</p>` : ""}
          <p class="location-coords">${lat.toFixed(5)}, ${lng.toFixed(5)}</p>
          ${row.note ? `<p class="location-note">${escapeHTML(row.note)}</p>` : ""}
          <div class="location-actions">
            <a href="${google}" target="_blank" rel="noopener">Google Maps</a>
            <a class="secondary" href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}" target="_blank" rel="noopener">Directions</a>
          </div>
        </div>
      </article>`;
    })
    .join("");
}

function renderBlueprint(settings) {
  const url = settings.blueprintUrl || "";
  for (const id of ["homeBlueprint", "venueBlueprint"]) {
    const img = document.getElementById(id);
    if (!img) continue;
    img.style.display = url ? "" : "none";
    if (url) {
      img.src = url;
      img.onclick = () => window.openLightbox(url, "Venue blueprint");
    }
  }
  setVisible($("#homeBlueprintCard"), Boolean(url));
  setVisible($("#venueBlueprintCard"), Boolean(url));
}

function dayLabelFor(fixture) {
  const day = state.data?.days.find((item) => item.id === fixture.day_id);
  return day?.label || "";
}

const MATCH_MINUTES = 120;

function parseClock(value) {
  const text = String(value || "").trim();
  const clock = text.match(/^(\d{1,2})[:.](\d{2})\s*(am|pm)?$/i);
  if (clock) {
    let hours = Number(clock[1]);
    const minutes = Number(clock[2]);
    const suffix = (clock[3] || "").toLowerCase();
    if (suffix === "pm" && hours < 12) hours += 12;
    if (suffix === "am" && hours === 12) hours = 0;
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
  }
  const loose = text.match(/^(\d{1,2})\s*(am|pm)$/i);
  if (loose) {
    let hours = Number(loose[1]);
    if (loose[2].toLowerCase() === "pm" && hours < 12) hours += 12;
    if (loose[2].toLowerCase() === "am" && hours === 12) hours = 0;
    return hours * 60;
  }
  return null;
}

/* "2026-12-21" must mean that calendar day where the visitor is, not UTC. */
function parseDayDate(value) {
  const text = String(value || "").trim();
  if (!text) return null;
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const date = iso
    ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
    : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

function fixtureTiming(fixture) {
  const day = (state.data?.days || []).find((item) => item.id === fixture.day_id);
  const clock = parseClock(fixture.time);
  const date = parseDayDate(day?.date);
  if (!date || clock === null) {
    return { start: null, end: null };
  }
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, clock, 0, 0);
  return { start, end: new Date(start.getTime() + MATCH_MINUTES * 60 * 1000) };
}

/**
 * A match is live only while its clock window is open. Once its day has passed
 * it counts as finished, even if the dashboard still says "live".
 */
function fixturePhase(fixture, now = new Date()) {
  if (fixture.status === "finished") return "finished";
  const { start, end } = fixtureTiming(fixture);
  // A match is live only inside the date and time the admin entered.
  // Without a date on its day, it cannot be live.
  if (!start || !end) return "upcoming";
  if (now < start) return "upcoming";
  if (now <= end) return "live";
  return "finished";
}

/* ------------------------ fest clock helpers ------------------------ */

function festStartDate() {
  const custom = state.data?.settings?.home?.countdownDate;
  if (custom) {
    const date = parseDayDate(custom);
    if (date) {
      const clock = parseClock(state.data?.settings?.home?.countdownTime);
      if (clock !== null) {
        date.setHours(Math.floor(clock / 60), clock % 60, 0, 0);
      }
      return date;
    }
  }
  const dates = (state.data?.days || [])
    .map((day) => parseDayDate(day.date))
    .filter(Boolean);
  if (dates.length) return dates.sort((a, b) => a - b)[0];

  // Fallback: hero date chips (day + month) when no day has a calendar date.
  const months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const heroDates = state.data?.settings?.hero?.dates || [];
  const year = new Date().getFullYear();
  const parsed = heroDates
    .map((entry) => {
      const day = parseInt(String(entry.day || "").replace(/\D/g, ""), 10);
      const month = months[String(entry.month || "").slice(0, 3).toLowerCase()];
      if (!day || day > 31 || month === undefined) return null;
      let date = new Date(year, month, day);
      if (date.getTime() < Date.now() - 120 * 86400000) date = new Date(year + 1, month, day);
      return date;
    })
    .filter(Boolean);
  return parsed.length ? new Date(Math.min(...parsed.map((date) => date.getTime()))) : null;
}

/* The last day of the fest. The countdown switches to "ends in" once the
   fest starts, and the card goes away after the last day. */
function festEndDate() {
  const dates = (state.data?.days || [])
    .map((day) => parseDayDate(day.date))
    .filter(Boolean);
  if (!dates.length) return null;
  const last = dates.sort((a, b) => a - b)[dates.length - 1];
  const end = new Date(last.getFullYear(), last.getMonth(), last.getDate());
  end.setDate(end.getDate() + 1);
  return end;
}

const formatDay = (date) =>
  date.toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });

function renderCountdown() {
  const card = $("#countdown");
  if (!card) return;
  if (state.data?.settings?.home?.showCountdown === false) {
    card.style.display = "none";
    return;
  }
  const start = festStartDate();
  const end = festEndDate();
  if (!start) {
    card.style.display = "none";
    return;
  }

  const now = Date.now();
  const started = now >= start.getTime();
  const ended = end ? now >= end.getTime() : started;

  // After the last day there is nothing left to count — remove the card.
  if (ended) {
    card.style.display = "none";
    return;
  }

  const target = started ? end : start;
  const remaining = Math.max(0, target.getTime() - now);
  card.style.display = "";
  card.classList.toggle("is-running", started);

  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor((remaining % 86400000) / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);

  const set = (selector, value) => {
    const node = $(selector);
    if (node) node.textContent = String(value).padStart(2, "0");
  };
  set("#countdownDays", days);
  set("#countdownHours", hours);
  set("#countdownMinutes", minutes);
  set("#countdownSeconds", seconds);

  const kicker = $("#countdownKicker");
  const customLabel = state.data?.settings?.home?.countdownLabel;
  if (kicker)
    kicker.textContent = started ? "The fest ends in" : customLabel || "Countdown to glory";
  const note = $("#countdownNote");
  if (note) {
    note.textContent = started
      ? `Final day ${formatDay(new Date(target.getTime() - 86400000))} — see you at the grounds`
      : `Opening day ${formatDay(target)}`;
  }
}

function startCountdown() {
  renderCountdown();
  setInterval(() => {
    if (document.visibilityState === "visible") renderCountdown();
  }, 1000);
}

function renderNextMatch(live, upcoming) {
  const card = $("#nextMatchCard");
  if (!card) return;
  const fixture = live[0] || upcoming[0];
  if (!fixture) {
    card.style.display = "none";
    return;
  }
  const isLive = live.length > 0;
  card.style.display = "";
  card.classList.toggle("is-live", isLive);
  const label = $("#nextMatchLabel");
  if (label) label.textContent = isLive ? "Live now" : "Next up";
  const teams = $("#nextMatchTeams");
  if (teams) {
    teams.innerHTML = `${escapeHTML(fixture.team_one_name || "TBD")} <em class="nm-vs">VS</em> ${escapeHTML(
      fixture.team_two_name || "TBD",
    )}`;
  }
  const time = $("#nextMatchTime");
  if (time) time.textContent = [fixture.time, fixture.round].filter(Boolean).join(" · ") || "Time TBA";
  const venue = $("#nextMatchVenue");
  if (venue) venue.textContent = [fixture.event_name, dayLabelFor(fixture)].filter(Boolean).join(" · ");
}

function renderTicker(settings) {
  const container = $("#liveBannerContainer");
  const track = $("#liveBannerTrack");
  if (!container || !track) return;

  if (settings.banner?.enabled === false) {
    const quietNow = new Date();
    const quietFixtures = (state.data?.fixtures || []).filter(
      (fixture) => fixture.team_one_name || fixture.team_two_name,
    );
    const quietStart = (fixture) =>
      fixtureTiming(fixture).start?.getTime() ?? Number.POSITIVE_INFINITY;
    container.style.display = "none";
    renderNextMatch(
      quietFixtures
        .filter((fixture) => fixturePhase(fixture, quietNow) === "live")
        .sort((a, b) => quietStart(a) - quietStart(b)),
      quietFixtures
        .filter((fixture) => fixturePhase(fixture, quietNow) === "upcoming")
        .sort((a, b) => quietStart(a) - quietStart(b)),
    );
    return;
  }

  const fixtures = (state.data?.fixtures || []).filter(
    (fixture) => fixture.team_one_name || fixture.team_two_name,
  );
  const now = new Date();
  const startOf = (fixture) => fixtureTiming(fixture).start?.getTime() ?? Number.POSITIVE_INFINITY;

  const live = fixtures
    .filter((fixture) => fixturePhase(fixture, now) === "live")
    .sort((a, b) => startOf(a) - startOf(b) || (a.sort_order || 0) - (b.sort_order || 0));
  const upcoming = fixtures
    .filter((fixture) => fixturePhase(fixture, now) === "upcoming")
    .sort((a, b) => startOf(a) - startOf(b) || (a.sort_order || 0) - (b.sort_order || 0));

  const items = live.length ? live : upcoming.slice(0, 8);
  const isLiveMode = live.length > 0;

  const parts = [];
  if (settings.ticker?.enabled && settings.ticker.text) {
    parts.push(
      `<div class="banner-item"><div class="banner-event-info"><span class="banner-day">NOTICE</span><span class="banner-title">${escapeHTML(
        settings.ticker.text,
      )}</span></div></div>`,
    );
  }
  for (const fixture of items) {
    const teams = [fixture.team_one_name, fixture.team_two_name].filter(Boolean).join(" vs ");
    const isLive = fixturePhase(fixture, now) === "live";
    parts.push(`<div class="banner-item" data-goto="schedule">
        <div class="banner-event-info">
          <span class="banner-day">${escapeHTML(dayLabelFor(fixture) || "FIXTURE")}</span>
          <span class="banner-title">${escapeHTML(fixture.event_name || "Match")}${
            isLive ? '<span class="banner-live-tag">LIVE</span>' : ""
          }</span>
          <span class="banner-teams">${escapeHTML(teams || "Teams to be announced")}</span>
        </div>
        <div class="banner-event-info">
          <span class="banner-time">${escapeHTML(fixture.time || "")}</span>
          <span class="banner-time">${escapeHTML(fixture.round || "")}</span>
        </div>
      </div>`);
  }

  if (!parts.length) {
    container.style.display = "none";
    renderNextMatch(live, upcoming);
    return;
  }
  // Two copies of the row make a smooth, never-ending leftward movement.
  const row = parts.join("");
  track.innerHTML = `<div class="banner-group">${row}</div><div class="banner-group" aria-hidden="true">${row}</div>`;
  container.classList.toggle("is-scrolling", parts.length > 1);
  track.querySelectorAll("[data-goto]").forEach((item) => {
    item.addEventListener("click", () => showSection(item.dataset.goto));
  });
  const label = $("#liveBannerLabel");
  if (label) label.textContent = isLiveMode ? (settings.banner?.label?.trim() || "LIVE NOW") : "UP NEXT";
  container.classList.toggle("is-live", isLiveMode);
  container.style.display = "block";
  renderNextMatch(live, upcoming);
}

/* --------------------------- event rail ---------------------------- */

const EVENT_IMAGES = {
  volleyball: "/assets/rail/volleyball.jpg",
  basketball: "/assets/rail/basketball.jpg",
  football: "/assets/rail/football.jpg",
};

const cleanName = (value) => String(value ?? "").trim();

/* "Basketball Men" -> "Basketball". One sport can have a women's event
   and a men's event, and both use the same base name. */
function baseNameOf(name) {
  return cleanName(name)
    .replace(/\b(women'?s?|ladies|men'?s?|gents)\b/gi, "")
    .replace(/[\s|·/,-]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/* Women / Men group of a fixture, an event or a result. The admin can set it
   on a fixture; otherwise the words in the name or the round decide. */
function categoryOf(row) {
  const declared = cleanName(row?.category).toLowerCase();
  if (declared === "women" || declared === "men") {
    return declared === "women" ? "Women" : "Men";
  }
  const text = `${declared} ${row?.round || ""} ${row?.event_name || ""} ${row?.name || ""}`.toLowerCase();
  if (/women|ladies|female/.test(text)) return "Women";
  if (/\bmen\b|gents|male/.test(text)) return "Men";
  return "";
}

/* One list of events: every sport splits into its women's and men's event. */
function eventEntries() {
  const map = new Map();
  const add = (name, category) => {
    const base = baseNameOf(name);
    if (!base) return null;
    const key = `${base.toLowerCase()}|${category}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        base,
        category,
        label: [base, category].filter(Boolean).join(" "),
        meta: null,
        order: 999,
      });
    }
    return map.get(key);
  };

  for (const fixture of state.data?.fixtures || []) add(fixture.event_name, categoryOf(fixture));
  for (const result of state.data?.results || []) add(result.name, categoryOf(result));

  const events = (state.data?.events || []).filter((event) => Number(event.visible ?? 1) !== 0);
  events.forEach((event, index) => {
    const base = baseNameOf(event.name);
    const category = categoryOf(event);
    const sameBase = [...map.values()].filter(
      (row) => row.base.toLowerCase() === base.toLowerCase(),
    );
    // An event with no matches yet still gets its own card, but a plain
    // "Basketball" entry is not added when women's and men's entries exist.
    if ((category || !sameBase.length) && !sameBase.some((row) => row.category === category)) {
      const made = add(event.name, category);
      if (made) {
        made.order = Number(event.sort_order ?? index + 1);
        made.meta = event;
      }
    }
    for (const row of sameBase) {
      if ((row.category || "") === (category || "")) row.meta = event;
    }
  });

  return [...map.values()].sort(
    (a, b) => a.order - b.order || a.label.localeCompare(b.label),
  );
}

const entryOfLabel = (label) => {
  const wanted = cleanName(label).toLowerCase();
  if (!wanted) return null;
  return eventEntries().find((entry) => entry.label.toLowerCase() === wanted) || null;
};

/* The event label a fixture belongs to: "Basketball" -> "Basketball Women". */
function labelOfFixture(fixture) {
  const base = baseNameOf(fixture.event_name).toLowerCase();
  const category = categoryOf(fixture);
  const found = eventEntries().find(
    (entry) => entry.base.toLowerCase() === base && entry.category === category,
  );
  return found ? found.label : cleanName(fixture.event_name) || "Other events";
}

const eventImage = (name) =>
  eventMeta(name)?.poster_url ||
  EVENT_IMAGES[baseNameOf(name).toLowerCase()] ||
  EVENT_IMAGES[String(name || "").toLowerCase().trim()] ||
  state.data?.settings?.advanced?.defaultImage ||
  "";

const fixturesOfEvent = (name) => {
  const entry = entryOfLabel(name);
  if (!entry) return [];
  return (state.data?.fixtures || []).filter(
    (fixture) =>
      baseNameOf(fixture.event_name).toLowerCase() === entry.base.toLowerCase() &&
      categoryOf(fixture) === entry.category,
  );
};

/* Sports are listed in the order and visibility set in the admin panel. */
function sportNames() {
  return eventEntries().map((entry) => entry.label);
}

/* ------------------------ sports and categories ----------------------
   One card for each sport. A sport holds its women's and men's events, so
   "Basketball" shows "Basketball Women" and "Basketball Men" inside it. */

const SPORT_ICONS = {
  basketball:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.5 2 3.5 10.8 0 12.8M18.4 5.6c-3.5 2-3.5 10.8 0 12.8"/></svg>',
  volleyball:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 3c3.6 3.2 4.8 8.5 3.2 13.6M12 3c-3.6 3.2-4.8 8.5-3.2 13.6M4.2 8.6c4.4-.9 9.2 1.2 11.6 5.4M19.8 8.6c-4.4-.9-9.2 1.2-11.6 5.4"/></svg>',
  football:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 5h-5L8 10l4-3ZM12 3v4M3.6 9.6 8 10M20.4 9.6 16 10M6.6 20c1.2-2.4 3-4 5.4-5M17.4 20c-1.2-2.4-3-4-5.4-5"/></svg>',
  badminton:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M14 3 21 10l-7.5 7.5-4.3-4.3L14 3Z"/><path d="m8.6 12.6 2.8 2.8M4 20l4.6-4.6M3 15l6 6"/></svg>',
  cricket:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="m14.5 3.5 6 6-8 8-6-6 8-8Z"/><path d="m4 15 3 3M3 21l4-4"/><circle cx="19" cy="7" r="1.6"/></svg>',
  default:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M7 7c3 3 3 7 0 10M17 7c-3 3-3 7 0 10"/></svg>',
};

function sportIconHTML(base) {
  const key = Object.keys(SPORT_ICONS).find(
    (name) => name !== "default" && String(base || "").toLowerCase().includes(name),
  );
  return `<span class="sport-icon" aria-hidden="true">${SPORT_ICONS[key || "default"]}</span>`;
}

const catRank = (category) => (category === "Women" ? 0 : category === "Men" ? 1 : 2);
const catLabel = (category) =>
  category === "Women" ? "Women's" : category === "Men" ? "Men's" : "Open";

/* The event sheet always offers both categories, even before data arrives. */
const SHEET_CATEGORIES = ["Women", "Men"];

const labelForCategory = (group, category) =>
  group?.entries.find((entry) => entry.category === category)?.label ||
  [group?.base, category].filter(Boolean).join(" ");

/* A rail card or an old link can name a sport or one of its categories. */
function sheetTarget(value) {
  const key = baseNameOf(value).toLowerCase();
  const group = groupOfKey(key);
  if (!group) return null;
  const category =
    categoryOf({ name: value }) ||
    (group.categories.includes(EVS.category) ? EVS.category : group.categories[0]) ||
    "Women";
  return { group, key, category, label: labelForCategory(group, category) };
}

/* Every sport once, with its women's and men's entries inside. */
function sportGroups() {
  const map = new Map();
  for (const entry of eventEntries()) {
    const key = entry.base.toLowerCase();
    if (!map.has(key)) {
      map.set(key, { key, base: entry.base, entries: [], order: 999, meta: null });
    }
    const group = map.get(key);
    group.entries.push(entry);
    group.order = Math.min(group.order, Number(entry.order) || 999);
    if (entry.meta && !group.meta) group.meta = entry.meta;
  }

  const allFixtures = state.data?.fixtures || [];
  for (const group of map.values()) {
    group.entries.sort((a, b) => catRank(a.category) - catRank(b.category));
    group.categories = [...new Set(group.entries.map((entry) => entry.category))]
      .filter(Boolean)
      .sort((a, b) => catRank(a) - catRank(b));
    group.fixtures = allFixtures.filter(
      (fixture) => baseNameOf(fixture.event_name).toLowerCase() === group.key,
    );
    group.image = group.entries.map((entry) => eventImage(entry.label)).find(Boolean) || "";
    group.live = group.fixtures.filter((fixture) => fixturePhase(fixture) === "live").length;
    group.done = group.fixtures.filter((fixture) => fixturePhase(fixture) === "finished").length;
    group.upcoming = group.fixtures.length - group.live - group.done;
    group.results = group.entries.reduce(
      (total, entry) => total + resultsOfEvent(entry.label).length,
      0,
    );
    group.description = group.meta?.description || "";
    group.venue = group.meta?.venue || "";
  }

  return [...map.values()].sort(
    (a, b) => a.order - b.order || a.base.localeCompare(b.base),
  );
}

const groupOfKey = (key) =>
  sportGroups().find((group) => group.key === String(key || "").toLowerCase()) || null;

function sportStatus(group) {
  if (group.live) return { key: "live", label: "Live now" };
  if (group.done && !group.upcoming) return { key: "done", label: "Completed" };
  if (group.fixtures.length) {
    return { key: "upcoming", label: group.done ? "In progress" : "Upcoming" };
  }
  return { key: "tba", label: "To be announced" };
}

/* Every fixture with the sport and event it belongs to. */
function allMatchRows() {
  const rows = [];
  for (const group of sportGroups()) {
    for (const fixture of group.fixtures) {
      const label = labelOfFixture(fixture);
      rows.push({ fixture, label, group });
    }
  }
  return rows;
}

const dayOfFixture = (fixture) =>
  (state.data?.days || []).find((day) => day.id === fixture?.day_id) || null;

function fixtureStamp(fixture) {
  const date = parseDayDate(dayOfFixture(fixture)?.date);
  return date ? date.getTime() : 0;
}

/* Latest finished match first: the database time the result was published
   wins, then the match clock, then the saved order. */
function finishedOrder(fixture) {
  const stamp =
    Number(fixture.finished_at || 0) ||
    Number(fixture.updated_at || 0) ||
    fixtureStamp(fixture) + (parseClock(fixture.time) ?? 0) * 60000;
  return stamp;
}

function compareFinished(a, b) {
  const clock = (row) => parseClock(row.time) ?? 0;
  return (
    finishedOrder(b) - finishedOrder(a) ||
    clock(b) - clock(a) ||
    Number(b.sort_order || 0) - Number(a.sort_order || 0)
  );
}

function scoreLines(fixture) {
  return String(fixture.score_detail || "")
    .split(/[\n;|]+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const split = line.match(/^([^:]{1,24}):\s*(.+)$/);
      return split
        ? { label: split[1].trim(), value: split[2].trim() }
        : { label: "", value: line };
    });
}

/* The word for one part of a match, per sport. */
function scoreUnitFor(name) {
  const text = String(name || "").toLowerCase();
  if (/volley/.test(text)) return "Set";
  if (/basket/.test(text)) return "Quarter";
  if (/badminton|shuttle/.test(text)) return "Game";
  if (/cricket/.test(text)) return "Innings";
  if (/chess/.test(text)) return "Result";
  if (/kabaddi/.test(text)) return "Half";
  if (/football|soccer|hockey/.test(text)) return "Half";
  if (/table tennis|ping pong/.test(text)) return "Game";
  return "Period";
}

function teamBadgeHTML(id, name) {
  const team = (state.data?.teams || []).find((item) => item.id === id);
  const url = team?.logo_url || "";
  if (url) {
    return `<img class="rm-logo" src="${escapeHTML(url)}" alt="" loading="lazy">`;
  }
  return `<span class="rm-logo is-initials" aria-hidden="true">${escapeHTML(
    initialsOf(name || team?.name || ""),
  )}</span>`;
}

function matchRowHTML(fixture) {
  const phase = fixturePhase(fixture);
  const teams = `${escapeHTML(fixture.team_one_name || "TBD")} <em>vs</em> ${escapeHTML(
    fixture.team_two_name || "TBD",
  )}`;
  const meta = [fixture.round, fixture.time].filter(Boolean).join(" · ");
  return `<div class="ed-row ed-row-${escapeHTML(phase)}">
      <div class="ed-row-main">
        <span class="ed-teams">${teams}</span>
        ${meta ? `<span class="ed-meta">${escapeHTML(meta)}</span>` : ""}
      </div>
      <div class="ed-row-side">
        ${fixture.score ? `<span class="ed-score">${escapeHTML(fixture.score)}</span>` : ""}
        ${fixture.winner ? `<span class="ed-winner">${escapeHTML(fixture.winner)}</span>` : ""}
        <span class="ed-badge ed-badge-${escapeHTML(phase)}">${escapeHTML(statusLabel(phase))}</span>
      </div>
    </div>`;
}

/* A result the admin hid in the dashboard stays off the public site. */
const shownResults = () =>
  (state.data?.results || []).filter((item) => Number(item.visible ?? 1) !== 0);

const resultsOfEvent = (name) => {
  const entry = entryOfLabel(name);
  if (!entry) return [];
  const eventId = entry.meta?.id || "";
  return shownResults().filter((item) => {
    if (categoryOf(item) !== entry.category) return false;
    if (eventId && item.event_id && item.event_id === eventId) return true;
    return baseNameOf(item.name).toLowerCase().includes(entry.base.toLowerCase());
  });
};

function eventStats(name) {
  const now = new Date();
  const fixtures = fixturesOfEvent(name);
  const order = (fixture) => fixture.sort_order || 0;
  return {
    fixtures,
    live: fixtures.filter((fixture) => fixturePhase(fixture, now) === "live").sort((a, b) => order(a) - order(b)),
    finished: fixtures
      .filter((fixture) => fixturePhase(fixture, now) === "finished")
      .sort((a, b) => order(b) - order(a)),
    upcoming: fixtures
      .filter((fixture) => fixturePhase(fixture, now) === "upcoming")
      .sort((a, b) => order(a) - order(b)),
    results: resultsOfEvent(name),
  };
}

function eventSummary(name) {
  const { fixtures, live, finished, upcoming, results } = eventStats(name);
  if (!fixtures.length && !results.length) {
    const teams = sportColleges(name, 4);
    if (teams.length) {
      return `${teams.length} ${teams.length === 1 ? "team is" : "teams are"} listed.`;
    }
    return "";
  }
  const bits = [];
  if (fixtures.length) {
    bits.push(`${fixtures.length} ${fixtures.length === 1 ? "match" : "matches"} on the schedule`);
  } else {
    bits.push("no matches on the schedule yet");
  }
  if (live.length) bits.push(`${live.length} live now`);
  if (upcoming.length) bits.push(`${upcoming.length} up next`);
  if (finished.length) bits.push(`${finished.length} finished`);
  if (results.length) {
    bits.push(`${results.length} ${results.length === 1 ? "result" : "results"} published`);
  } else {
    bits.push("no results published yet");
  }
  return `${bits.join(" · ")}.`;
}

const EVS_ICONS = {
  results:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
  schedule:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  calendar:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  trophy:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0V4Z"/></svg>',
};

/* Tap on a sport: the card grows, the words sit on the right, the Results
   and Schedule buttons sit under the words, and the other events fade in
   below. */
function renderEventOverview(names) {
  const panel = $("#eventDetail");
  const others = $("#eventOthers");
  if (!panel) return;
  const name = state.eventOpen && names.includes(state.eventOpen) ? state.eventOpen : "";
  state.eventOpen = name;

  if (!name) {
    panel.hidden = true;
    panel.innerHTML = "";
    if (others) {
      others.hidden = true;
      others.innerHTML = "";
    }
    return;
  }

  const { fixtures, live, finished, upcoming, results } = eventStats(name);
  const next = live[0] || upcoming[0];
  const image = eventImage(name);
  const days = [...new Set(fixtures.map(dayLabelFor).filter(Boolean))];
  const rounds = [...new Set(fixtures.map((fixture) => fixture.round).filter(Boolean))];
  const status = live.length ? "Live now" : finished.length && !upcoming.length ? "Completed" : "Upcoming";

  panel.hidden = false;
  panel.innerHTML = `
    <article class="event-spotlight">
      <div class="evs-poster"${image ? ` style="--evs-img:url('${escapeHTML(image)}')"` : ""}>
        <div class="evs-poster-top">
          <span class="evs-status${live.length ? " is-live" : ""}">${live.length ? '<i class="evs-dot"></i>' : ""}${escapeHTML(
            status,
          )}</span>
        </div>
        <div class="evs-poster-bottom">
          <span class="evs-poster-kicker">SMRITHI 2026</span>
          <h3 class="evs-poster-name">${escapeHTML(name)}</h3>
        </div>
      </div>
      <div class="evs-details">
        <div class="evs-details-top">
          <p class="evs-kicker">${escapeHTML(rounds.join(" · ") || "Event spotlight")}</p>
          <h4 class="evs-title">${escapeHTML(name)} championship</h4>
          <p class="evs-text">${escapeHTML(eventMeta(name)?.description || eventSummary(name))}</p>
          ${
            next
              ? `<p class="evs-next"><span>${live.length ? "Live now" : "Next match"}</span>${escapeHTML(
                  next.team_one_name || "TBD",
                )} vs ${escapeHTML(next.team_two_name || "TBD")}${
                  [next.round, next.time, dayLabelFor(next)].filter(Boolean).length
                    ? ` · ${escapeHTML([next.round, next.time, dayLabelFor(next)].filter(Boolean).join(" · "))}`
                    : ""
                }</p>`
              : ""
          }
          <div class="evs-meta">
            ${
              days.length || eventMeta(name)?.event_date
                ? `<span class="evs-chip">${EVS_ICONS.calendar}${escapeHTML(
                    days.join(", ") || eventMeta(name).event_date,
                  )}</span>`
                : ""
            }
            ${
              eventMeta(name)?.venue
                ? `<span class="evs-chip">${escapeHTML(eventMeta(name).venue)}</span>`
                : ""
            }
            <span class="evs-chip">${fixtures.length} ${fixtures.length === 1 ? "match" : "matches"}</span>
            <span class="evs-chip">${results.length} ${results.length === 1 ? "result" : "results"}</span>
          </div>
        </div>
        <div class="evs-actions">
          <button type="button" class="evs-btn evs-btn-results" data-ev-action="results" data-ev-name="${escapeHTML(
            name,
          )}">${EVS_ICONS.results}Results</button>
          <button type="button" class="evs-btn evs-btn-schedule" data-ev-action="schedule" data-ev-name="${escapeHTML(
            name,
          )}">${EVS_ICONS.schedule}Schedule</button>
        </div>
      </div>
    </article>
    <p class="evs-scope">Results and schedule open for ${escapeHTML(name)} only.</p>`;

  panel.querySelectorAll("[data-ev-action]").forEach((button) => {
    button.addEventListener("click", () => openEventModal(button.dataset.evName, button.dataset.evAction));
  });

  if (!others) return;
  const rest = names.filter((item) => item !== name);
  if (!rest.length) {
    others.hidden = true;
    others.innerHTML = "";
    return;
  }
  others.hidden = false;
  others.innerHTML = `
    <p class="evs-others-title">Other events · tap to focus</p>
    <div class="evs-others-grid">${rest
      .map((item) => {
        const stats = eventStats(item);
        const thumb = eventImage(item);
        const meta = stats.live.length
          ? `${stats.live.length} live now`
          : stats.fixtures.length
            ? `${stats.fixtures.length} ${stats.fixtures.length === 1 ? "match" : "matches"}`
            : "To be announced";
        return `<button type="button" class="evs-other" data-ev-pick="${escapeHTML(item)}">
            <span class="evs-other-thumb"${
              thumb ? ` style="--evs-thumb:url('${escapeHTML(thumb)}')"` : ""
            }>${thumb ? "" : escapeHTML(initialsOf(item))}</span>
            <span class="evs-other-text">
              <span class="evs-other-name">${escapeHTML(item)}</span>
              <span class="evs-other-meta">${escapeHTML(meta)}</span>
            </span>
          </button>`;
      })
      .join("")}</div>`;
  others.querySelectorAll("[data-ev-pick]").forEach((button) => {
    button.addEventListener("click", () => focusEvent(button.dataset.evPick));
  });
}

function focusEvent(name) {
  state.eventOpen = name;
  pauseRailAuto(12000);
  renderEventRail();
  const rail = $("#eventRail");
  const card = rail?.querySelector(`[data-event-card="${CSS.escape(name)}"]`);
  if (card) card.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  const panel = $("#eventDetail");
  if (panel && !panel.hidden) panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

/* Results or schedule for one event only. */
function openEventModal(name, mode) {
  const backdrop = $("#eventModal");
  const body = $("#evmBody");
  if (!backdrop || !body) return;
  const { live, finished, upcoming, results } = eventStats(name);
  const isResults = mode === "results";

  $("#evmTitle").textContent = `${name} ${isResults ? "results" : "schedule"}`;
  $("#evmKicker").textContent = `SMRITHI 2026 · ${name} only`;

  if (isResults) {
    body.innerHTML = results.length
      ? results
          .map((result) => {
            const podium = [
              ["1st", "gold", result.first_team_id],
              ["2nd", "silver", result.second_team_id],
              ["3rd", "bronze", result.third_team_id],
            ].filter(([, , id]) => id);
            return `<div class="evm-card">
                <p class="evm-card-title">${escapeHTML(result.name)}</p>
                ${podium
                  .map(
                    ([place, medal, id]) => `<div class="evm-row">
                      <span class="evm-medal evm-medal-${medal}">${place}</span>
                      <span class="evm-team">${escapeHTML(teamName(id))}</span>
                    </div>`,
                  )
                  .join("")}
                ${result.note ? `<p class="evm-note">${escapeHTML(result.note)}</p>` : ""}
              </div>`;
          })
          .join("")
      : `<p class="evm-empty">No ${escapeHTML(name)} results are published yet. They will appear here after the event.</p>`;
  } else {
    const groups = [
      ["Live now", live],
      ["Up next", upcoming],
      ["Finished", finished],
    ].filter(([, rows]) => rows.length);
    body.innerHTML = groups.length
      ? groups
          .map(
            ([label, rows]) => `<p class="evm-group-title">${label}</p>${rows
              .map((fixture) => {
                const phase = fixturePhase(fixture);
                return `<div class="evm-fixture">
                    <div class="evm-fixture-top">
                      <span class="evm-badge evm-badge-${escapeHTML(phase)}">${escapeHTML(statusLabel(phase))}</span>
                      <span class="evm-fixture-meta">${escapeHTML(
                        [dayLabelFor(fixture), fixture.round, fixture.time].filter(Boolean).join(" · "),
                      )}</span>
                    </div>
                    <p class="evm-fixture-teams">${escapeHTML(fixture.team_one_name || "TBD")} <em>vs</em> ${escapeHTML(
                      fixture.team_two_name || "TBD",
                    )}</p>
                    ${
                      fixture.score || fixture.winner
                        ? `<p class="evm-fixture-result">${escapeHTML(
                            [fixture.score, fixture.winner].filter(Boolean).join(" · "),
                          )}</p>`
                        : ""
                    }
                  </div>`;
              })
              .join("")}`,
          )
          .join("")
      : `<p class="evm-empty">No ${escapeHTML(name)} matches are on the schedule yet.</p>`;
  }

  backdrop.hidden = false;
  document.body.classList.add("evm-open");
  $("#evmClose")?.focus();
}

function closeEventModal() {
  const backdrop = $("#eventModal");
  if (!backdrop || backdrop.hidden) return;
  backdrop.hidden = true;
  document.body.classList.remove("evm-open");
}

function initEventModal() {
  const backdrop = $("#eventModal");
  if (!backdrop || backdrop.dataset.ready) return;
  backdrop.dataset.ready = "1";
  $("#evmClose")?.addEventListener("click", closeEventModal);
  $("#evmBack")?.addEventListener("click", closeEventModal);
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closeEventModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeEventModal();
  });
}

function renderEventRail() {
  const section = $("#eventRailSection");
  const rail = $("#eventRail");
  if (!section || !rail) return;

  const groups = sportGroups();
  if (!groups.length) {
    section.style.display = "none";
    section.dataset.autoHidden = "1";
    return;
  }

  section.dataset.autoHidden = "0";
  if (state.data?.settings?.home?.blocks?.find((b) => b.id === "events")?.enabled === false) {
    section.style.display = "none";
    return;
  }
  section.style.display = "";

  const keepScroll = rail.scrollLeft;
  rail.innerHTML = groups
    .map((group) => {
      const list = group.fixtures;
      const live = list.filter((fixture) => fixturePhase(fixture) === "live").length;
      const done = list.filter((fixture) => fixturePhase(fixture) === "finished").length;
      const next = list.length - live - done;
      const bits =
        [
          live ? `${live} live` : "",
          done ? `${done} result${done === 1 ? "" : "s"}` : "",
          next ? `${next} up next` : "",
        ]
          .filter(Boolean)
          .join(" · ") || "Matches to be announced";
      const image = group.image || eventImage(group.base);
      const active = EVS.sport === group.key;
      return `<button class="rail-card${active ? " active" : ""}" type="button" role="tab" aria-selected="${active}" data-event-card="${escapeHTML(
        group.key,
      )}"${image ? ` data-rail-img="${escapeHTML(image)}"` : ""}>
          <span class="rail-card-shade" aria-hidden="true"></span>
          ${live ? '<span class="rail-live">LIVE</span>' : ""}
          <span class="rail-card-info">
            <span class="rail-card-title">${escapeHTML(group.base)}</span>
            <span class="rail-card-meta">${escapeHTML(bits)}</span>
          </span>
        </button>`;
    })
    .join("");
  rail.querySelectorAll("[data-rail-img]").forEach((card) => {
    card.style.setProperty("--rail-img", `url("${card.dataset.railImg}")`);
  });
  rail.scrollLeft = keepScroll;
  updateRailCenter();

  rail.querySelectorAll("[data-event-card]").forEach((card) => {
    card.addEventListener("click", () => openEventSheet(card.dataset.eventCard, card));
  });
}

/* ----------------------- event view (in this page) --------------------
   The card grows and fills the screen, but no page load happens. The phone
   Back button only closes the view, so the screen never gets stuck on a
   photo. It looks like its own page, and it keeps the site colours. */

const EVS = { name: "", sport: "", category: "", tab: "results", query: "" };

const evsSheet = () => $("#evSheet");

function groupByCategory(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = categoryOf(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const order = (key) => (key === "Women" ? 0 : key === "Men" ? 1 : 2);
  return [...groups.entries()].sort((a, b) => order(a[0]) - order(b[0]));
}

function evsMatchHTML(fixture) {
  const phase = fixturePhase(fixture);
  const one = fixture.team_one_name || "TBD";
  const two = fixture.team_two_name || "TBD";
  const winner = String(fixture.winner || "").trim();
  const won = winner && one.toLowerCase().includes(winner.toLowerCase()) ? one : winner && two.toLowerCase().includes(winner.toLowerCase()) ? two : "";
  const meta = [fixture.round, dayLabelFor(fixture), fixture.time].filter(Boolean).join(" · ");
  const tag = phase === "live" ? "Live now" : phase === "finished" ? "Result" : "Upcoming";
  const score = phase === "upcoming" ? "" : String(fixture.score || "").trim();
  return `<article class="evs-match is-${escapeHTML(phase)}">
      <div class="evs-match-top">
        <span class="evs-tag is-${escapeHTML(phase)}">${phase === "live" ? '<i class="evs-live-dot"></i>' : ""}${tag}</span>
        <span class="evs-match-meta">${escapeHTML(meta)}</span>
      </div>
      <p class="evs-match-teams">
        <span class="evs-team${won === one ? " is-winner" : ""}">${escapeHTML(one)}</span>
        <span class="evs-vs">vs</span>
        <span class="evs-team${won === two ? " is-winner" : ""}">${escapeHTML(two)}</span>
      </p>
      ${
        score || won
          ? `<p class="evs-match-result">${score ? `<span class="evs-score">${escapeHTML(score)}</span>` : ""}${
              won ? `<span class="evs-winner">${escapeHTML(won)} won</span>` : ""
            }</p>`
          : phase === "upcoming"
            ? `<p class="evs-match-result is-dim">${escapeHTML(
                fixture.time || "Time to be announced",
              )}</p>`
            : ""
      }
      ${
        fixture.live_link && phase === "live"
          ? `<a class="evs-live-link" href="${escapeHTML(fixture.live_link)}" target="_blank" rel="noopener">Live scorecard &#8599;</a>`
          : ""
      }
    </article>`;
}

function evsSearchMatch(fixture, needle) {
  return !needle || matchesSearch(fixtureTerms(fixture), needle);
}

function evsResultsHTML(name) {
  const needle = EVS.query.toLowerCase();
  const fixtures = fixturesOfEvent(name) || [];
  const matches = fixtures.filter(
    (fixture) => fixturePhase(fixture) === "finished" && evsSearchMatch(fixture, needle),
  );
  const entry = entryOfLabel(name);
  const honours = entry ? eventHonoursHTML(entry) : "";
  if (matches.length) return honours + byDayHTML(entry?.base || name, matches, evsMatchHTML);

  if (honours && !needle) return honours;
  return `${honours}<div class="evs-empty"><strong>${
    needle ? "No match for this search" : "No results yet"
  }</strong><p>${
    needle
      ? `Nothing in ${escapeHTML(name)} matches “${escapeHTML(EVS.query)}”.`
      : `Finished ${escapeHTML(name)} matches will appear here.`
  }</p></div>`;
}

function evsScheduleHTML(name) {
  const needle = EVS.query.toLowerCase();
  const fixtures = (fixturesOfEvent(name) || []).filter(
    (fixture) => fixturePhase(fixture) !== "finished" && evsSearchMatch(fixture, needle),
  );
  if (!fixtures.length) {
    return `<div class="evs-empty"><strong>${
      needle ? "No fixture for this search" : "No schedule yet"
    }</strong><p>${
      needle
        ? `Nothing in the ${escapeHTML(name)} schedule matches “${escapeHTML(EVS.query)}”.`
        : `The ${escapeHTML(name)} schedule is not published yet.`
    }</p></div>`;
  }
  const days = state.data?.days || [];
  const order = (fixture) => days.findIndex((day) => day.id === fixture.day_id);
  return `<section class="evs-group">${fixtures
    .slice()
    .sort((a, b) => order(a) - order(b) || (a.sort_order || 0) - (b.sort_order || 0))
    .map(evsMatchHTML)
    .join("")}</section>`;
}

/* The card opens as a description. The Results and Schedule tabs above this
   body are the only way in, so no second pair of buttons is drawn here. */
function evsOverviewHTML(name) {
  const { fixtures, live, upcoming } = eventStats(name);
  const meta = eventMeta(name) || {};
  const teams = sportColleges(name, 8);
  const next = live[0] || upcoming[0];
  return `<div class="evs-overview">
      ${meta.description ? `<p class="evs-overview-text">${escapeHTML(meta.description)}</p>` : ""}
      ${
        teams.length
          ? `<div class="evs-meta">${teams
              .map((team) => `<span class="evs-chip">${escapeHTML(team)}</span>`)
              .join("")}</div>`
          : ""
      }
      ${
        next
          ? `<p class="evs-next"><span>${live.length ? "Live now" : "Next match"}</span>${escapeHTML(
              next.team_one_name || "TBD",
            )} vs ${escapeHTML(next.team_two_name || "TBD")}</p>`
          : fixtures.length || teams.length
            ? ""
            : `<p class="evs-overview-text">Teams and matches are not published yet.</p>`
      }
    </div>`;
}

function renderEventSheet() {
  const group = groupOfKey(EVS.sport);
  if (!group) return;
  if (!group.categories.length) {
    EVS.category = "";
  } else if (!SHEET_CATEGORIES.includes(EVS.category)) {
    EVS.category = group.categories[0] || "Women";
  }
  const name = labelForCategory(group, EVS.category);
  EVS.name = name;

  const title = $("#evsTitle");
  if (title) title.textContent = group.base;
  const { fixtures, live, results } = eventStats(name);
  const image = group.image || eventImage(name);
  const status = live.length ? "Live now" : results.length ? "Results published" : "Upcoming";
  const meta = eventMeta(name) || {};
  $("#evsHero").innerHTML = `<article class="evs-hero">
      <div class="evs-hero-thumb"${image ? ` style="background-image:url('${escapeHTML(image)}')"` : ""}></div>
      <div class="evs-hero-text">
        <span class="evs-tag${live.length ? " is-live" : ""}">${live.length ? '<i class="evs-live-dot"></i>' : ""}${escapeHTML(status)}</span>
        <h3 class="evs-hero-name">${escapeHTML(group.base)} <span class="evs-hero-cat">${escapeHTML(
          catLabel(EVS.category),
        )}</span></h3>
        <p class="evs-hero-meta">${escapeHTML(
          [
            meta.event_date,
            meta.venue,
            `${fixtures.length} ${fixtures.length === 1 ? "match" : "matches"}`,
          ]
            .filter(Boolean)
            .join(" · "),
        )}</p>
      </div>
    </article>`;

  const cats = $("#evsCats");
  if (cats) {
    cats.innerHTML = (group.categories.length ? SHEET_CATEGORIES : []).map(
      (value) => `<button type="button" class="evsheet-cat${
        EVS.category === value ? " is-active" : ""
      }" data-evs-cat="${escapeHTML(value)}" role="tab" aria-selected="${
        EVS.category === value
      }">${escapeHTML(catLabel(value))}</button>`,
    ).join("");
  }

  $("#evsBody").innerHTML =
    EVS.tab === "schedule"
      ? evsScheduleHTML(name)
      : EVS.tab === "results"
        ? evsResultsHTML(name)
        : evsOverviewHTML(name);
  $$("[data-evs-tab]").forEach((button) => {
    const active = button.dataset.evsTab === EVS.tab;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });

  const others = sportGroups().filter((item) => item.key !== group.key);
  $("#evsOthers").innerHTML = others.length
    ? `<p class="evs-others-title">Other events</p><div class="evs-others-grid">${others
        .map(
          (item) => `<button type="button" class="evs-other" data-evs-other="${escapeHTML(item.key)}">
            <span class="evs-other-name">${escapeHTML(item.base)}</span>
            <span class="evs-other-meta">${escapeHTML(`${item.fixtures.length} matches`)}</span>
          </button>`,
        )
        .join("")}</div>`
    : "";

  $$("[data-evs-other]").forEach((button) => {
    button.addEventListener("click", () => swapEventSheet(button.dataset.evsOther));
  });
}

/* The card grows into the full screen. The page itself never reloads. */
function openEventSheet(name, card, tab = "") {
  const sheet = evsSheet();
  const target = sheetTarget(name);
  if (!sheet || !target) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  EVS.sport = target.key;
  EVS.category = target.category;
  EVS.name = target.label;
  EVS.tab = tab === "schedule" ? "schedule" : tab === "results" ? "results" : "";
  EVS.query = "";
  const input = $("#evsSearch");
  if (input) input.value = "";

  renderEventSheet();
  sheet.hidden = false;
  document.body.classList.add("evsheet-open");
  $("#evsScroll").scrollTop = 0;

  if (!history.state?.evSheet) {
    history.pushState({ evSheet: target.key }, "", `#event-${encodeURIComponent(target.group.base)}`);
  }

  if (calm || !card) {
    sheet.classList.add("is-open");
    return;
  }

  const box = card.getBoundingClientRect();
  const flyer = document.createElement("div");
  flyer.className = "ev-morph-card ev-flyer";
  const image = card.dataset.railImg || eventImage(target.label);
  flyer.style.backgroundImage = image ? `url("${image}")` : "";
  flyer.innerHTML = `<span class="ev-morph-shade"></span><span class="ev-morph-text"><span class="ev-morph-title">${escapeHTML(
    target.group.base,
  )}</span></span>`;
  Object.assign(flyer.style, {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    zIndex: "10000",
  });
  document.body.appendChild(flyer);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      sheet.classList.add("is-open");
      flyer.classList.add("is-gone");
    });
  });
  window.setTimeout(() => flyer.remove(), 520);
}

function swapEventSheet(name) {
  const target = sheetTarget(name);
  if (!target) return;
  EVS.sport = target.key;
  EVS.category = target.category;
  EVS.name = target.label;
  EVS.query = "";
  const input = $("#evsSearch");
  if (input) input.value = "";
  renderEventSheet();
  $("#evsScroll").scrollTop = 0;
  history.replaceState({ evSheet: target.key }, "", `#event-${encodeURIComponent(target.group.base)}`);
}

function closeEventSheet({ updateHistory = true } = {}) {
  const sheet = evsSheet();
  if (!sheet || sheet.hidden) return;
  sheet.classList.remove("is-open");
  document.body.classList.remove("evsheet-open");
  EVS.name = "";
  EVS.sport = "";
  EVS.category = "";
  window.setTimeout(() => {
    if (!sheet.classList.contains("is-open")) sheet.hidden = true;
  }, 240);
  if (updateHistory && history.state?.evSheet) history.back();
}

function initEventSheet() {
  const sheet = evsSheet();
  if (!sheet || sheet.dataset.ready) return;
  sheet.dataset.ready = "1";
  $("#evsClose")?.addEventListener("click", () => {
    // Back leaves the list first and returns to the description.
    if (EVS.tab) {
      EVS.tab = "";
      renderEventSheet();
      const scroll = $("#evsScroll");
      if (scroll) scroll.scrollTop = 0;
      return;
    }
    closeEventSheet();
  });
  $("#evsBody")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-evs-tab]");
    if (!button) return;
    EVS.tab = button.dataset.evsTab === "schedule" ? "schedule" : "results";
    renderEventSheet();
    const scroll = $("#evsScroll");
    if (scroll) scroll.scrollTop = 0;
  });
  $("#evsTabs")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-evs-tab]");
    if (!button) return;
    EVS.tab = button.dataset.evsTab === "schedule" ? "schedule" : "results";
    renderEventSheet();
  });
  $("#evsCats")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-evs-cat]");
    if (!button) return;
    EVS.category = SHEET_CATEGORIES.includes(button.dataset.evsCat)
      ? button.dataset.evsCat
      : EVS.category;
    EVS.query = "";
    const input = $("#evsSearch");
    if (input) input.value = "";
    renderEventSheet();
  });
  $("#evsSearch")?.addEventListener("input", (event) => {
    EVS.query = event.target.value || "";
    renderEventSheet();
  });
  sheet.querySelector("[data-evs-map]")?.addEventListener("click", () => {
    closeEventSheet();
    showSection("bracket");
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeEventSheet();
  });
  window.addEventListener("popstate", () => {
    if (history.state?.evSheet) {
      const key = baseNameOf(history.state.evSheet).toLowerCase();
      if (EVS.sport !== key) swapEventSheet(history.state.evSheet);
      return;
    }
    closeEventSheet({ updateHistory: false });
  });
}

/* The Events tab search filters the day-by-day fixture list. */
function initEventsSearch() {
  const input = $("#eventsSearch");
  if (!input) return;
  input.value = state.eventsQuery || "";
  input.addEventListener("input", () => {
    state.eventsQuery = input.value;
    renderSchedule();
  });
}

/* Event rail auto-scroll: moves one card every 7 seconds. The visitor can
   take over at any time (drag, swipe, arrows or wheel); auto-scroll pauses
   while they do that and starts again 9 seconds after they stop. */
const RAIL_AUTO_MS = 4000;
let railPausedUntil = 0;
let railTimer = null;
let railSmooth = true;
let railSwipe = true;

/* Start or stop the automatic carousel movement from an admin setting. */
function setRailAuto(enabled, ms = RAIL_AUTO_MS) {
  if (railTimer) {
    clearInterval(railTimer);
    railTimer = null;
  }
  if (!enabled) return;
  railTimer = window.setInterval(railAutoStep, Math.max(1500, Number(ms) || RAIL_AUTO_MS));
}

function pauseRailAuto(ms = 9000) {
  railPausedUntil = Date.now() + ms;
}

/* The card closest to the middle of the rail gets a little bigger. */
function railCenterIndex(rail) {
  const cards = [...rail.querySelectorAll(".rail-card")];
  if (!cards.length) return -1;
  const railBox = rail.getBoundingClientRect();
  const middle = railBox.left + railBox.width / 2;
  let best = 0;
  let bestGap = Infinity;
  cards.forEach((card, index) => {
    const box = card.getBoundingClientRect();
    const gap = Math.abs(box.left + box.width / 2 - middle);
    if (gap < bestGap) {
      bestGap = gap;
      best = index;
    }
  });
  return best;
}

function centerRailCard(rail, index, behavior = railSmooth ? "smooth" : "auto") {
  const cards = [...rail.querySelectorAll(".rail-card")];
  const card = cards[index];
  if (!card) return;
  const target = card.offsetLeft - (rail.clientWidth - card.offsetWidth) / 2;
  rail.scrollTo({ left: Math.max(0, target), behavior });
}

function updateRailCenter() {
  const rail = $("#eventRail");
  if (!rail) return;
  const index = railCenterIndex(rail);
  [...rail.querySelectorAll(".rail-card")].forEach((card, cardIndex) => {
    card.classList.toggle("is-center", cardIndex === index);
  });
}

function railAutoStep() {
  const rail = $("#eventRail");
  if (!rail || document.visibilityState !== "visible") return;
  if (Date.now() < railPausedUntil) return;
  const cards = [...rail.querySelectorAll(".rail-card")];
  if (cards.length < 2) return;
  const next = (railCenterIndex(rail) + 1) % cards.length;
  centerRailCard(rail, next);
}

function initEventRail() {
  const rail = $("#eventRail");
  if (!rail || rail.dataset.ready) return;
  rail.dataset.ready = "1";
  const step = (direction) => {
    pauseRailAuto(15000);
    const cards = [...rail.querySelectorAll(".rail-card")];
    if (!cards.length) return;
    const current = railCenterIndex(rail);
    const next = (current + direction + cards.length) % cards.length;
    centerRailCard(rail, next);
  };
  $("#railPrev")?.addEventListener("click", () => step(-1));
  $("#railNext")?.addEventListener("click", () => step(1));

  // Visitor takes control: pause while they touch, drag, hover or scroll.
  rail.addEventListener("pointerenter", () => pauseRailAuto(2500));
  rail.addEventListener("pointerleave", () => pauseRailAuto(6000));
  rail.addEventListener("pointerdown", () => pauseRailAuto(15000));
  rail.addEventListener("touchstart", () => pauseRailAuto(15000), { passive: true });
  rail.addEventListener("wheel", () => pauseRailAuto(12000), { passive: true });
  let centerTick = 0;
  rail.addEventListener(
    "scroll",
    () => {
      if (centerTick) return;
      centerTick = requestAnimationFrame(() => {
        centerTick = 0;
        updateRailCenter();
      });
    },
    { passive: true },
  );
  setRailAuto(true, RAIL_AUTO_MS);

  let dragging = false;
  let moved = false;
  let startX = 0;
  let startLeft = 0;
  rail.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" || !railSwipe) return;
    dragging = true;
    moved = false;
    startX = event.clientX;
    startLeft = rail.scrollLeft;
  });
  rail.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const delta = event.clientX - startX;
    if (Math.abs(delta) > 5) moved = true;
    rail.scrollLeft = startLeft - delta;
  });
  const stop = () => {
    dragging = false;
  };
  rail.addEventListener("pointerup", stop);
  rail.addEventListener("pointerleave", stop);
  rail.addEventListener("pointercancel", stop);
  rail.addEventListener(
    "click",
    (event) => {
      if (!moved) return;
      event.preventDefault();
      event.stopPropagation();
      moved = false;
    },
    true,
  );
}

function renderSponsors(settings) {
  const sponsors = (state.data?.sponsors || []).filter(
    (sponsor) => Number(sponsor.visible ?? 1) !== 0,
  );
  const containers = ["homeSponsors", "boardSponsors"].map((id) => document.getElementById(id));
  const wall = $("#sponsorWall");
  if (!sponsors.length) {
    containers.forEach((node) => node && (node.style.display = "none"));
    if (wall) wall.innerHTML = "";
    return;
  }

  // Each sponsor gets a wide slide with its logo and its name.
  const slides = sponsors
    .map((sponsor) => {
      const inner = `<img src="${escapeHTML(sponsor.logo_url)}" alt="${escapeHTML(
        sponsor.name || "Sponsor logo",
      )}" loading="lazy">${
        sponsor.name ? `<span class="carousel-name">${escapeHTML(sponsor.name)}</span>` : ""
      }`;
      return sponsor.link
        ? `<a class="carousel-slide" href="${escapeHTML(sponsor.link)}" target="_blank" rel="noopener">${inner}</a>`
        : `<div class="carousel-slide">${inner}</div>`;
    })
    .join("");

  // The sponsor page uses the same moving row as the home page.
  if (wall) {
    wall.innerHTML = `<div class="sponsor-marquee"><div class="sponsor-group">${slides}</div><div class="sponsor-group" aria-hidden="true">${slides}</div></div>`;
  }

  for (const container of containers) {
    if (!container) continue;
    container.style.display = "";
    container.querySelector(".carousel-title").textContent =
      settings.sponsorsTitle || "OFFICIAL SPONSORS";
    const track = container.querySelector("[data-sponsor-track]");
    track.innerHTML = `<div class="sponsor-group">${slides}</div><div class="sponsor-group" aria-hidden="true">${slides}</div>`;
  }
}

/* The medal tally reads the same standings the server builds for the leaderboard,
   so both tabs always show the same gold / silver / bronze counts. */
function medalTally() {
  return (state.data?.leaderboard || [])
    .map((row) => ({
      id: row.teamId,
      name: row.name,
      gold: Number(row.first) || 0,
      silver: Number(row.second) || 0,
      bronze: Number(row.third) || 0,
    }))
    .filter((row) => row.gold + row.silver + row.bronze > 0)
    .sort(
      (a, b) =>
        b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze || a.name.localeCompare(b.name),
    );
}

function renderPodium(rows, show = true) {
  const box = $("#leaderboardPodium");
  if (!box) return;
  if (!show) {
    box.innerHTML = "";
    box.style.display = "none";
    return;
  }
  const top = rows.slice(0, 3);
  if (!top.length) {
    box.innerHTML = "";
    box.style.display = "none";
    return;
  }
  box.style.display = "";
  const labels = ["1st place", "2nd place", "3rd place"];
  const classes = ["gold", "silver", "bronze"];
  box.innerHTML = top
    .map((row, index) => `<div class="podium-card ${classes[index]}">
      <span>${labels[index]}</span>
      <strong>${escapeHTML(row.name)}</strong>
      <em>${
        row.points !== undefined
          ? `${row.points} pts`
          : `${row.gold}G · ${row.silver}S · ${row.bronze}B`
      }</em>
    </div>`)
    .join("");
}

function renderLeaderboard(settings) {
  const body = $("#leaderboardBody");
  const head = $("#leaderboardHead");
  if (!body) return;
  const board = settings.leaderboard || {};
  const limit = Number(board.maxRows) || 0;
  const rows = (state.data?.leaderboard || []).slice(0, limit > 0 ? limit : undefined);
  const showMedals = board.showMedals !== false;
  if (!showMedals) state.standingsView = "points";
  const medalMode = state.standingsView === "medals" && showMedals;
  const toggle = $("#standingsToggle");
  if (toggle) toggle.style.display = showMedals ? "" : "none";
  const updated = $("#lastUpdated");
  if (updated) {
    updated.textContent = `Updated ${new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  }

  if (head) {
    head.innerHTML = medalMode
      ? "<tr><th>Rank</th><th>Team</th><th>G</th><th>S</th><th>B</th></tr>"
      : "<tr><th>Rank</th><th>Team</th><th>Points</th></tr>";
  }

  const medals = medalTally();
  const medalsModeRows = medals.length > 0;

  if (medalMode) {
    renderPodium(medals, board.showPodium !== false);
    const medalsShown = medals.slice(0, limit > 0 ? limit : undefined);
    body.innerHTML = medalsModeRows
      ? medalsShown
          .map(
            (row, index) => `<tr class="${index < 3 ? `rank-${index + 1}` : ""}">
            <td><div class="rank-badge">${index + 1}</div></td>
            <td><div class="team-name">${teamLogoHTML(row.id)}${escapeHTML(row.name)}</div></td>
            <td><strong class="points">${row.gold}</strong></td>
            <td>${row.silver}</td>
            <td>${row.bronze}</td>
          </tr>`,
          )
          .join("")
      : '<tr class="loading-row"><td colspan="5">Medal tally appears once results are published.</td></tr>';
  } else {
    renderPodium(
      rows.filter((row) => row.points > 0),
      board.showPodium !== false,
    );
    body.innerHTML = rows.length
      ? rows
          .map((row, index) => {
            const rank = index + 1;
            const hasPoints = row.points > 0;
            return `<tr class="${rank <= 3 && hasPoints ? `rank-${rank}` : ""}">
              <td><div class="rank-badge">${rank}</div></td>
              <td><div class="team-name">${board.showLogos === false ? "" : teamLogoHTML(row.teamId)}${escapeHTML(
                row.name,
              )}</div></td>
              <td><div class="points">${row.points}</div></td>
            </tr>`;
          })
          .join("")
      : '<tr class="loading-row"><td colspan="3">Leaderboard will appear once teams are added.</td></tr>';
  }

  const points = settings.points || {};
  const note = $("#pointsNote");
  if (note) {
    note.textContent = medalMode
      ? "Medal tally uses the same published results as the points table: match winners, event podiums and sport champions."
      : `Points: 1st place ${points.first ?? 10} · 2nd place ${points.second ?? 5} · 3rd place ${
          points.third ?? 3
        }. Standings update automatically from published match results, event podiums and sport champions.`;
  }
}

/* ---------------------------- events page ---------------------------
   Sport cards come first. Tapping one opens the sport view with its
   women's and men's events, then each event opens its own sheet. */

function renderSportGrid() {
  const grid = $("#sportGrid");
  if (!grid) return;
  const groups = sportGroups();
  const needle = (state.eventsQuery || "").trim().toLowerCase();
  const visible = groups.filter(
    (group) =>
      !needle ||
      matchesSearch(
        [group.base, group.entries.map(entryTerms), group.fixtures.map(fixtureTerms)].flat(2),
        needle,
      ),
  );
  const count = $("#eventsSearchCount");
  if (count) {
    count.textContent = needle
      ? `${visible.length} of ${groups.length} sports`
      : `${groups.length} ${groups.length === 1 ? "sport" : "sports"}`;
  }

  if (!groups.length) {
    grid.innerHTML = "";
    return;
  }
  if (!visible.length) {
    grid.innerHTML = `<div class="empty-state"><strong>Nothing found for “${escapeHTML(
      state.eventsQuery,
    )}”</strong>Try a college, player, sport or date, or clear the search.</div>`;
    return;
  }

  grid.innerHTML = visible
    .map((group) => {
      const status = sportStatus(group);
      const cats = group.categories.length
        ? group.categories
            .map((category) => `<span class="sport-cat">${catLabel(category)}</span>`)
            .join("")
        : '<span class="sport-cat is-muted">Open</span>';
      return `<button type="button" class="sport-card is-${status.key}" data-sport-open="${escapeHTML(
        group.key,
      )}" aria-label="Open ${escapeHTML(group.base)}">
        <span class="sport-card-media"${
          group.image ? ` style="--sport-img:url('${escapeHTML(group.image)}')"` : ""
        }>
          <span class="sport-card-status">${
            status.key === "live" ? '<i class="sport-live-dot"></i>' : ""
          }${escapeHTML(status.label)}</span>
          <span class="sport-card-glyph">${sportIconHTML(group.base)}</span>
        </span>
        <span class="sport-card-body">
          <span class="sport-card-title">${escapeHTML(group.base)}</span>
          <span class="sport-card-meta">${group.fixtures.length} ${
            group.fixtures.length === 1 ? "match" : "matches"
          } · ${group.results} ${group.results === 1 ? "result" : "results"}</span>
          <span class="sport-card-open">View events <span aria-hidden="true">&#8594;</span></span>
        </span>
      </button>`;
    })
    .join("");

  grid.querySelectorAll("[data-sport-open]").forEach((card) => {
    card.addEventListener("click", () => openSportHub(card.dataset.sportOpen));
  });
}

/* Teams of one event: from its matches and from its pools. */
function sportColleges(label, limit = 6) {
  const names = new Set();
  for (const fixture of fixturesOfEvent(label)) {
    for (const name of [fixture.team_one_name, fixture.team_two_name]) {
      const text = cleanName(name);
      if (text) names.add(text);
    }
  }
  for (const [, teams] of poolsOfEvent(label)) for (const name of teams) names.add(name);
  return [...names].slice(0, limit);
}

function sportEventCardHTML(entry) {
  const { fixtures, live, upcoming, results } = eventStats(entry.label);
  const meta = entry.meta || {};
  const phase = live.length
    ? "live"
    : fixtures.length && !upcoming.length
      ? "done"
      : fixtures.length
        ? "upcoming"
        : "tba";
  const statusText = live.length
    ? "Live now"
    : phase === "done"
      ? "Completed"
      : fixtures.length
        ? "Upcoming"
        : "To be announced";
  const image = eventImage(entry.label);
  const when = [meta.event_date, fixtures.map(dayLabelFor).find(Boolean)]
    .filter(Boolean)
    .join(" · ");
  const colleges = sportColleges(entry.label);

  return `<article class="event-tile is-${phase}">
      <div class="event-tile-media"${
        image ? ` style="--tile-img:url('${escapeHTML(image)}')"` : ""
      }>
        <span class="event-tile-status">${escapeHTML(statusText)}</span>
        <span class="event-tile-glyph">${sportIconHTML(entry.base)}</span>
      </div>
      <div class="event-tile-body">
        <p class="event-tile-kicker">${escapeHTML(entry.base)}${
          entry.category ? ` · ${catLabel(entry.category)}` : ""
        }</p>
        <h3 class="event-tile-name">${escapeHTML(entry.label)}</h3>
        <p class="event-tile-text">${escapeHTML(meta.description || eventSummary(entry.label))}</p>
        <div class="event-tile-meta">
          <span class="evs-chip">${EVS_ICONS.calendar}${escapeHTML(
            when || "Date to be announced",
          )}</span>
          ${meta.venue ? `<span class="evs-chip">${escapeHTML(meta.venue)}</span>` : ""}
          <span class="evs-chip">${fixtures.length} ${
            fixtures.length === 1 ? "match" : "matches"
          }</span>
          <span class="evs-chip">${results.length} ${
            results.length === 1 ? "result" : "results"
          }</span>
        </div>
        ${
          colleges.length
            ? `<p class="event-tile-colleges"><span>Teams</span>${colleges
                .map((name) => `<em>${escapeHTML(name)}</em>`)
                .join("")}</p>`
            : ""
        }
        <div class="event-tile-actions">
          <button type="button" class="evs-btn evs-btn-results" data-ev-open="${escapeHTML(
            entry.label,
          )}">${EVS_ICONS.results}Results</button>
          <button type="button" class="evs-btn evs-btn-schedule" data-ev-open="${escapeHTML(
            entry.label,
          )}">${EVS_ICONS.schedule}Schedule</button>
        </div>
      </div>
    </article>`;
}

/* One sport view: gender selector plus Overview / Fixtures / Results in
   place. There is no second Schedule or Results page. */
function renderSportHub() {
  const hub = $("#sportHub");
  if (!hub) return;
  const group = groupOfKey(state.eventsSport);
  if (!group) {
    if (state.eventsSport) state.eventsSport = "";
    hub.hidden = true;
    hub.innerHTML = "";
    return;
  }

  // Every sport offers both categories. The ones with data come first.
  const categories = [...group.categories, ...["Women", "Men"].filter((c) => !group.categories.includes(c))];
  if (!categories.length) state.eventsGender = "all";
  else if (!categories.includes(state.eventsGender)) state.eventsGender = categories[0];
  const category = state.eventsGender === "all" ? "" : state.eventsGender;
  const entries = category ? group.entries.filter((entry) => entry.category === category) : group.entries;
  const rows = allMatchRows()
    .filter((row) => row.group.key === group.key)
    .map((row) => ({
      ...row,
      category: entryOfLabel(row.label)?.category || categoryOf(row.fixture),
    }))
    .filter((row) => !category || row.category === category)
    .filter(
      (row) => !state.eventsQuery?.trim() || matchesSearch(fixtureTerms(row.fixture), state.eventsQuery),
    );
  const status = sportStatus(group);
  const views = [
    ["overview", "Overview"],
    ["fixtures", "Fixtures"],
    ["results", "Results"],
  ];
  const phase = state.eventsPhase || "all";
  const shown = phase === "all" ? rows : rows.filter((row) => fixturePhase(row.fixture) === phase);

  hub.hidden = false;
  hub.innerHTML = `
    <div class="sport-hub-head">
      <button type="button" class="sport-hub-back" data-sport-back>&#8592; All sports</button>
      <div class="sport-hub-id">
        <span class="sport-hub-glyph">${sportIconHTML(group.base)}</span>
        <div>
          <h3 class="sport-hub-title">${escapeHTML(group.base)}</h3>
          <p class="sport-hub-meta">${escapeHTML(
            [
              categories.length ? categories.map(catLabel).join(" & ") : "",
              `${rows.length} ${rows.length === 1 ? "match" : "matches"}`,
              group.venue,
            ]
              .filter(Boolean)
              .join(" · "),
          )}</p>
        </div>
        <span class="sport-card-status is-${status.key}">${
          status.key === "live" ? '<i class="sport-live-dot"></i>' : ""
        }${escapeHTML(status.label)}</span>
      </div>
      ${
        categories.length
          ? `<div class="sport-hub-tabs" role="tablist" aria-label="${escapeHTML(
              group.base,
            )} categories">${categories
              .map(
                (value) => `<button type="button" class="sport-hub-tab${
                  state.eventsGender === value ? " is-active" : ""
                }" data-sport-gender="${escapeHTML(value)}" role="tab" aria-selected="${
                  state.eventsGender === value
                }">${escapeHTML(catLabel(value))}</button>`,
              )
              .join("")}</div>`
          : ""
      }
      ${phaseFilterHTML(phase, "sport")}
      <div class="sport-hub-views" role="tablist" aria-label="Sport sections">${views
        .map(
          ([value, label]) => `<button type="button" class="sport-hub-view-tab${
            state.eventsView === value ? " is-active" : ""
          }" data-sport-view="${value}" role="tab" aria-selected="${
            state.eventsView === value
          }">${label}</button>`,
        )
        .join("")}</div>
    </div>
    <div class="sport-hub-view">${sportViewHTML(group, entries, shown, category)}</div>`;

  hub.querySelector("[data-sport-back]")?.addEventListener("click", () => closeSportHub());
  hub.querySelectorAll("[data-sport-gender]").forEach((button) =>
    button.addEventListener("click", () => {
      state.eventsGender = button.dataset.sportGender || "all";
      state.eventsView = "overview";
      renderSportHub();
    }),
  );
  hub.querySelectorAll("[data-sport-view]").forEach((button) =>
    button.addEventListener("click", () => {
      state.eventsView = button.dataset.sportView || "overview";
      renderSportHub();
    }),
  );
  hub.querySelectorAll("[data-phase-filter]").forEach((button) =>
    button.addEventListener("click", () => {
      state.eventsPhase = button.dataset.phaseFilter || "all";
      renderSportHub();
    }),
  );
}

/* All / Live / Upcoming / Completed chips. */
const PHASE_FILTERS = [
  ["all", "All"],
  ["live", "Live"],
  ["upcoming", "Upcoming"],
  ["finished", "Completed"],
];

function phaseFilterHTML(active, scope) {
  return `<div class="phase-filter" role="tablist" aria-label="Match status">${PHASE_FILTERS.map(
    ([value, label]) =>
      `<button type="button" class="phase-chip${
        active === value ? " is-active" : ""
      }" data-phase-filter="${value}" data-phase-scope="${escapeHTML(scope)}" role="tab" aria-selected="${
        active === value
      }">${label}</button>`,
  ).join("")}</div>`;
}

/* Body of the selected sport section. */
function sportViewHTML(group, entries, rows, category) {
  const meta = group.meta || {};
  if (state.eventsView === "fixtures") {
    const live = rows.filter((row) => fixturePhase(row.fixture) === "live");
    const upcoming = rows
      .filter((row) => fixturePhase(row.fixture) === "upcoming")
      .sort((a, b) => fixtureStamp(a.fixture) - fixtureStamp(b.fixture));
    const finished = rows
      .filter((row) => fixturePhase(row.fixture) === "finished")
      .sort((a, b) => finishedOrder(b.fixture) - finishedOrder(a.fixture));
    const parts = [];
    if (live.length) parts.push(`<section class="rs-section"><h3 class="rs-heading is-live"><i class="sport-live-dot"></i>Live now<small>${live.length}</small></h3><div class="rs-cards">${live.map(resultCardHTML).join("")}</div></section>`);
    if (upcoming.length) parts.push(`<section class="rs-section"><h3 class="rs-heading">Upcoming<small>${upcoming.length}</small></h3><div class="rs-cards">${upcoming.map(resultCardHTML).join("")}</div></section>`);
    if (finished.length) parts.push(`<section class="rs-section"><h3 class="rs-heading">Completed<small>${finished.length}</small></h3><div class="rs-cards">${finished.map(resultCardHTML).join("")}</div></section>`);
    return parts.join("");
  }

  if (state.eventsView === "results") {
    const finished = rows
      .filter((row) => fixturePhase(row.fixture) === "finished")
      .sort((a, b) => finishedOrder(b.fixture) - finishedOrder(a.fixture));
    const honours = entries.map(eventHonoursHTML).join("");
    const matches = finished.length
      ? byDayHTML(group.base, finished.map((row) => row.fixture), (fixture) =>
          resultCardHTML(finished.find((row) => row.fixture === fixture)),
        )
      : "";
    return honours + matches || `<p class="rs-event-empty">No results yet.</p>`;
  }

  const colleges = [...new Set(rows.flatMap((row) => [row.fixture.team_one_name, row.fixture.team_two_name]).filter(Boolean))];
  return `<div class="sport-overview">
    ${meta.description ? `<p class="sport-overview-text">${escapeHTML(meta.description)}</p>` : ""}
    <div class="sport-overview-meta">
      ${meta.event_date ? `<span class="evs-chip">${EVS_ICONS.calendar}${escapeHTML(meta.event_date)}</span>` : ""}
      ${meta.venue ? `<span class="evs-chip">${escapeHTML(meta.venue)}</span>` : ""}
      ${category ? `<span class="evs-chip">${catLabel(category)}</span>` : ""}
    </div>
    ${colleges.length ? `<p class="event-tile-colleges"><span>Teams</span>${colleges.map((name) => `<em>${escapeHTML(name)}</em>`).join("")}</p>` : ""}
  </div>`;
}

function renderSportHubLegacy() {
  const hub = $("#sportHub");
  if (!hub) return;
  const group = groupOfKey(state.eventsSport);
  if (!group) {
    if (state.eventsSport) state.eventsSport = "";
    hub.hidden = true;
    hub.innerHTML = "";
    return;
  }

  if (state.eventsGender !== "all" && !group.categories.includes(state.eventsGender)) {
    state.eventsGender = "all";
  }
  const entries =
    state.eventsGender === "all"
      ? group.entries
      : group.entries.filter((entry) => entry.category === state.eventsGender);
  const status = sportStatus(group);

  hub.hidden = false;
  hub.innerHTML = `
    <div class="sport-hub-head">
      <button type="button" class="sport-hub-back" data-sport-back>&#8592; All sports</button>
      <div class="sport-hub-id">
        <span class="sport-hub-glyph">${sportIconHTML(group.base)}</span>
        <div>
          <h3 class="sport-hub-title">${escapeHTML(group.base)}</h3>
          <p class="sport-hub-meta">${escapeHTML(
            [
              `${group.fixtures.length} ${group.fixtures.length === 1 ? "match" : "matches"}`,
              `${group.results} ${group.results === 1 ? "result" : "results"}`,
              group.venue,
            ]
              .filter(Boolean)
              .join(" · "),
          )}</p>
        </div>
        <span class="sport-card-status is-${status.key}">${
          status.key === "live" ? '<i class="sport-live-dot"></i>' : ""
        }${escapeHTML(status.label)}</span>
      </div>
      ${
        group.categories.length > 1 || state.eventsGender !== "all"
          ? `<div class="sport-hub-tabs" role="tablist" aria-label="${escapeHTML(
              group.base,
            )} categories">
              ${[["all", "All"], ...group.categories.map((category) => [category, catLabel(category)])]
                .map(
                  ([value, label]) =>
                    `<button type="button" class="sport-hub-tab${
                      state.eventsGender === value ? " is-active" : ""
                    }" data-sport-gender="${escapeHTML(value)}" role="tab" aria-selected="${
                      state.eventsGender === value
                    }">${escapeHTML(label)}</button>`,
                )
                .join("")}
            </div>`
          : ""
      }
    </div>
    <div class="sport-hub-events">${entries.map(sportEventCardHTML).join("")}</div>`;

  hub.querySelector("[data-sport-back]")?.addEventListener("click", () => closeSportHub());
  hub.querySelectorAll("[data-sport-gender]").forEach((button) =>
    button.addEventListener("click", () => {
      state.eventsGender = button.dataset.sportGender || "all";
      renderSportHub();
    }),
  );
  hub.querySelectorAll("[data-ev-open]").forEach((button) =>
    button.addEventListener("click", () => openEventSheet(button.dataset.evOpen, null, "")),
  );
}

function openSportHub(key) {
  state.eventsSport = key || "";
  const group = groupOfKey(key);
  state.eventsGender = group?.categories?.length ? group.categories[0] : "all";
  state.eventsView = "overview";
  renderSportGrid();
  renderSportHub();
  const hub = $("#sportHub");
  if (hub && !hub.hidden) hub.scrollIntoView({ block: "start", behavior: "smooth" });
}

function closeSportHub() {
  state.eventsSport = "";
  state.eventsGender = "all";
  state.eventsView = "overview";
  renderSportHub();
  $("#sportGrid")?.scrollIntoView({ block: "start", behavior: "smooth" });
}

/* The Events page: sport cards, then the open sport and its events. */
function renderSchedule() {
  renderSportGrid();
  renderSportHub();
}

function renderResultsRelated(query, needle) {
  const box = $("#resultsRelated");
  if (!box) return;
  if (!needle) {
    box.innerHTML = "";
    box.style.display = "none";
    return;
  }

  const fixtures = (state.data?.fixtures || [])
    .filter((fixture) =>
      matchesSearch(fixtureTerms(fixture), needle),
    )
    .slice(0, 6);
  const teams = (state.data?.teams || [])
    .filter((team) => matchesSearch([team.name, team.short_name], needle))
    .slice(0, 6);

  const blocks = [];
  if (fixtures.length) {
    blocks.push(`<div class="related-block"><h4>Related matches</h4>${fixtures
      .map((fixture) => {
        const teamsText =
          [fixture.team_one_name, fixture.team_two_name].filter(Boolean).join(" vs ") ||
          "Teams to be announced";
        return `<button type="button" class="related-row" data-goto="schedule">
          <span><strong>${escapeHTML(labelOfFixture(fixture))}</strong> ${escapeHTML(teamsText)}</span>
          <em>${escapeHTML(fixturePhase(fixture) === "live" ? "LIVE" : fixture.status === "finished" ? "Finished" : fixture.time || "Upcoming")}</em>
        </button>`;
      })
      .join("")}</div>`);
  }
  if (teams.length) {
    blocks.push(`<div class="related-block"><h4>Teams</h4>${teams
      .map(
        (team) => `<button type="button" class="related-row" data-goto="leaderboard">
          <span>${escapeHTML(team.name)}</span><em>See standings</em>
        </button>`,
      )
      .join("")}</div>`);
  }

  if (!blocks.length) {
    box.innerHTML = "";
    box.style.display = "none";
    return;
  }

  box.innerHTML = `<div class="glass-panel related-panel">
    <p class="related-hint">Related to “${escapeHTML(query)}”</p>
    ${blocks.join("")}
  </div>`;
  box.style.display = "";
  box.querySelectorAll("[data-goto]").forEach((item) => {
    item.addEventListener("click", () => showSection(item.dataset.goto));
  });
}

/* ------------------------------ search ------------------------------
   Every typed word must be found somewhere: team, college short name,
   sport, round, venue, day, date, score, winner or player name. */
const searchTokens = (value) =>
  String(value ?? "").toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

function matchesSearch(parts, query) {
  const hay = searchTokens(parts.flat().filter(Boolean).join(" "));
  return searchTokens(query).every((word) => hay.some((item) => item.startsWith(word)));
}

/* "KMC" also finds the college saved under its full name, and the reverse. */
function teamTerms(id, text) {
  const wanted = String(text || "").trim().toLowerCase();
  const team = (state.data?.teams || []).find(
    (item) =>
      (id && item.id === id) ||
      (wanted &&
        [item.name, item.short_name].some((name) => String(name || "").trim().toLowerCase() === wanted)),
  );
  return [text, team?.name, team?.short_name];
}

function dateTerms(value) {
  const date = parseDayDate(value);
  if (!date) return [value];
  return ["en-GB", "en-US"].flatMap((locale) => [
    date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    date.toLocaleDateString(locale, { day: "numeric", month: "short" }),
  ]);
}

function fixtureTerms(fixture) {
  const label = labelOfFixture(fixture);
  return [
    label,
    categoryOf(fixture),
    teamTerms(fixture.team_one_id, fixture.team_one_name),
    teamTerms(fixture.team_two_id, fixture.team_two_name),
    teamTerms("", fixture.winner),
    fixture.loser_name,
    fixture.round,
    fixture.score,
    fixture.score_round,
    fixture.score_detail,
    fixture.pool_name,
    fixture.match_no ? `match ${fixture.match_no}` : "",
    fixture.time,
    fixture.status,
    fixturePhase(fixture),
    dayLabelFor(fixture),
    dateTerms(dayOfFixture(fixture)?.date),
    eventMeta(label)?.venue,
  ].flat();
}

function entryTerms(entry) {
  const champion = championOfEntry(entry);
  return [
    entry.label,
    catLabel(entry.category),
    entry.meta?.venue,
    entry.meta?.description,
    teamTerms("", champion?.champion),
    teamTerms("", champion?.runner),
    winnerRowsOfEntry(entry).map((row) => [
      row.award,
      row.winner_name,
      ...teamTerms(row.team_id, teamName(row.team_id, "")),
    ]),
    resultsOfEvent(entry.label).map((row) =>
      [row.first_team_id, row.second_team_id, row.third_team_id].map((id) =>
        teamTerms(id, teamName(id, "")),
      ),
    ),
  ].flat(3);
}

/* Champion and individual winners, shown above the matches of an event. */
function eventHonoursHTML(entry) {
  const champion = championOfEntry(entry);
  const awards = winnerRowsOfEntry(entry);
  if (!champion && !awards.length) return "";
  return `<div class="rs-honours" style="display:grid;gap:14px;margin-bottom:14px">
    ${champion ? championCardHTML(entry, champion) : ""}
    ${
      awards.length
        ? `<div class="rs-event-awards">
            <h4 class="rs-event-sub">Individual winners</h4>
            <div class="winner-grid">${awards.map(winnerCardHTML).join("")}</div>
          </div>`
        : ""
    }
  </div>`;
}

/* Matches under headings such as "Badminton · Day 1 · 20 March". */
function byDayHTML(sport, fixtures, cardHTML) {
  const days = new Map();
  for (const fixture of fixtures) {
    const key = dayOfFixture(fixture)?.id || "";
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(fixture);
  }
  const rank = (list) => {
    const day = dayOfFixture(list[0]);
    if (!day) return Number.MAX_SAFE_INTEGER;
    return fixtureStamp(list[0]) || Number(day.sort_order || 0);
  };
  const clock = (row) => parseClock(row.time) ?? 24 * 60;
  return [...days.values()]
    .sort((a, b) => rank(a) - rank(b))
    .map((list) => {
      const day = dayOfFixture(list[0]);
      const date = parseDayDate(day?.date);
      const title = [
        sport,
        day?.label || "Date to be announced",
        date ? date.toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : "",
      ]
        .filter(Boolean)
        .join(" · ");
      const sorted = list
        .slice()
        .sort((a, b) => clock(a) - clock(b) || (a.sort_order || 0) - (b.sort_order || 0));
      return `<section class="rs-date"><h4 class="rs-date-title">${escapeHTML(title)}</h4><div class="rs-cards">${sorted
        .map(cardHTML)
        .join("")}</div></section>`;
    })
    .join("");
}

/* ---------------------------- results page --------------------------
   Results, sport by sport: All Sports tab, men's and women's filter,
   live matches, then finished matches newest first, then upcoming. */

function resultDateKey(fixture) {
  const date = parseDayDate(dayOfFixture(fixture)?.date);
  if (date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
      date.getDate(),
    ).padStart(2, "0")}`;
  }
  return `label:${dayOfFixture(fixture)?.label || "none"}`;
}

function resultDateLabel(fixture) {
  const date = parseDayDate(dayOfFixture(fixture)?.date);
  if (date) return formatDay(date);
  const day = dayOfFixture(fixture);
  return day?.label || "Date to be announced";
}

function resultTimeLabel(fixture) {
  return [fixture.time, dayOfFixture(fixture)?.label].filter(Boolean).join(" · ");
}

function renderResultsTabs(groups) {
  const tabs = $("#resultsSportTabs");
  const gender = $("#resultsGenderFilter");
  if (!tabs) return;

  if (
    state.resultsSport !== "all" &&
    !groups.some((group) => group.key === state.resultsSport)
  ) {
    state.resultsSport = "all";
  }

  tabs.innerHTML = [{ key: "all", label: "All sports" }, ...groups]
    .map(
      (group) => `<button type="button" class="rs-tab${
        state.resultsSport === group.key ? " is-active" : ""
      }" data-results-sport="${escapeHTML(group.key)}" role="tab" aria-selected="${
        state.resultsSport === group.key
      }">${group.key === "all" ? "" : sportIconHTML(group.base)}<span>${escapeHTML(
        group.key === "all" ? group.label : group.base,
      )}</span></button>`,
    )
    .join("");

  if (gender) {
    const open = groupOfKey(state.resultsSport);
    const cats = open ? open.categories : [...new Set(groups.flatMap((group) => group.categories))];
    const options = [
      { key: "all", label: "All" },
      { key: "Women", label: "Women's" },
      { key: "Men", label: "Men's" },
    ].filter((item) => item.key === "all" || !cats.length || cats.includes(item.key));
    if (state.resultsGender !== "all" && !options.some((item) => item.key === state.resultsGender)) {
      state.resultsGender = "all";
    }
    gender.innerHTML = options
      .map(
        (item) => `<button type="button" class="rs-gender-btn${
          state.resultsGender === item.key ? " is-active" : ""
        }" data-results-gender="${escapeHTML(item.key)}" role="tab" aria-selected="${
          state.resultsGender === item.key
        }">${escapeHTML(item.label)}</button>`,
      )
      .join("");
    gender.style.display = options.length > 1 ? "" : "none";
    gender.querySelectorAll("[data-results-gender]").forEach((button) =>
      button.addEventListener("click", () => {
        state.resultsGender = button.dataset.resultsGender || "all";
        state.resultsOpen.clear();
        renderResults();
      }),
    );
  }

  tabs.querySelectorAll("[data-results-sport]").forEach((button) =>
          button.addEventListener("click", () => {
        state.resultsSport = button.dataset.resultsSport || "all";
        state.resultsOpen.clear();
        renderResults();
      }),
  );
}

/* One match, shown like a broadcast result card. */
function resultCardHTML(row) {
  const fixture = row.fixture;
  const label = row.label;
  const group = row.group;
  const phase = fixturePhase(fixture);
  const meta = eventMeta(label) || {};
  const category = row.category || categoryOf(fixture);
  const one = cleanName(fixture.team_one_name) || "TBD";
  const two = cleanName(fixture.team_two_name) || "TBD";
  const winner = cleanName(fixture.winner).toLowerCase();
  const wonBy = (name) =>
    Boolean(winner) &&
    name !== "TBD" &&
    (name.toLowerCase().includes(winner) || winner.includes(name.toLowerCase()));
  const oneWon = wonBy(one);
  const twoWon = wonBy(two);
  const score = String(fixture.score || "").trim();
  const lines = scoreLines(fixture);
  const tag =
    phase === "live" ? "Live" : phase === "finished" ? "Final" : "Upcoming";

  return `<article class="rm-card is-${escapeHTML(phase)}">
      <div class="rm-head">
        <span class="rm-sport">${sportIconHTML(group.base)}<span>${escapeHTML(group.base)}</span></span>
        ${
          category
            ? `<span class="rm-cat is-${escapeHTML(category.toLowerCase())}">${catLabel(category)}</span>`
            : ""
        }
        <span class="rm-when">${escapeHTML(
          [resultTimeLabel(fixture), fixture.round].filter(Boolean).join(" · "),
        )}</span>
        <span class="rm-tag is-${escapeHTML(phase)}">${
          phase === "live" ? '<i class="sport-live-dot"></i>' : ""
        }${tag}</span>
      </div>
      <div class="rm-body">
        <div class="rm-side${oneWon ? " is-winner" : ""}">
          ${teamBadgeHTML(fixture.team_one_id, one)}
          <span class="rm-name">${escapeHTML(one)}</span>
        </div>
        <div class="rm-middle">
          <span class="rm-score${score ? "" : " is-empty"}">${escapeHTML(
            score || (phase === "upcoming" ? "vs" : "—"),
          )}</span>
          ${
            fixture.score_round
              ? `<span class="rm-round">${escapeHTML(fixture.score_round)}</span>`
              : ""
          }
          ${
            fixture.winner
              ? `<span class="rm-winner-note">${escapeHTML(fixture.winner)}</span>`
              : ""
          }
        </div>
        <div class="rm-side is-right${twoWon ? " is-winner" : ""}">
          <span class="rm-name">${escapeHTML(two)}</span>
          ${teamBadgeHTML(fixture.team_two_id, two)}
        </div>
      </div>
      ${
        phase === "finished" && (winner || cleanName(fixture.loser_name))
          ? `<div class="rm-outcome">
              ${oneWon || twoWon ? `<span class="rm-outcome-win">Won: ${escapeHTML(oneWon ? one : two)}</span>` : ""}
              ${
                cleanName(fixture.loser_name)
                  ? `<span class="rm-outcome-loss">Lost: ${escapeHTML(cleanName(fixture.loser_name))}</span>`
                  : oneWon || twoWon
                    ? `<span class="rm-outcome-loss">Lost: ${escapeHTML(oneWon ? two : one)}</span>`
                    : ""
              }
            </div>`
          : ""
      }
      <div class="rm-foot">
        ${meta.venue ? `<span class="rm-chip">${escapeHTML(meta.venue)}</span>` : ""}
        ${fixture.match_no ? `<span class="rm-chip">Match ${escapeHTML(String(fixture.match_no))}</span>` : ""}
        ${fixture.pool_name ? `<span class="rm-chip">${escapeHTML(fixture.pool_name)}</span>` : ""}
        ${fixture.round ? `<span class="rm-chip">${escapeHTML(fixture.round)}</span>` : ""}
        ${
          fixture.live_link && phase === "live"
            ? `<a class="rm-live-link" href="${escapeHTML(
                fixture.live_link,
              )}" target="_blank" rel="noopener">Live scorecard &#8599;</a>`
            : ""
        }
      </div>
      ${
        lines.length
          ? `<details class="rm-detail">
              <summary>${escapeHTML(scoreUnitFor(group.base))} scorecard</summary>
              <div class="rm-detail-rows">${lines
                .map(
                  (line) => `<div class="rm-detail-row">
                    <span class="rm-detail-label">${escapeHTML(line.label)}</span>
                    <span class="rm-detail-value">${escapeHTML(line.value)}</span>
                  </div>`,
                )
                .join("")}</div>
            </details>`
          : ""
      }
    </article>`;
}

function resultsRows() {
  const groups = sportGroups();
  const chosen =
    state.resultsSport === "all"
      ? groups
      : groups.filter((group) => group.key === state.resultsSport);
  const labels = new Set(chosen.flatMap((group) => group.entries.map((entry) => entry.label)));
  const needle = (state.resultsQuery || "").trim().toLowerCase();

  let rows = allMatchRows()
    .filter((row) => labels.has(row.label))
    .map((row) => ({
      ...row,
      category: entryOfLabel(row.label)?.category || categoryOf(row.fixture),
    }));

  if (state.resultsGender !== "all") {
    rows = rows.filter((row) => row.category === state.resultsGender);
  }

  if (state.resultsPhase && state.resultsPhase !== "all") {
    rows = rows.filter((row) => fixturePhase(row.fixture) === state.resultsPhase);
  }

  if (needle) {
    rows = rows.filter((row) => matchesSearch([row.group.base, fixtureTerms(row.fixture)].flat(), needle));
  }

  return { chosen, rows };
}

/* Published individual award winners. Draft records never reach this list. */
const publishedWinners = () =>
  (state.data?.winners || []).filter((row) => Number(row.visible ?? 1) !== 0);

const publishedChampions = () =>
  (state.data?.champions || []).filter((row) => Number(row.visible ?? 1) !== 0);

/* The Results page picks one view: matches, individual winners or trophies.
   A view tab is shown only when it has published content. */
function renderResults() {
  const winnerCount = publishedWinners().length;
  const championCount = publishedChampions().length;
  const sportTabs = $("#resultsSportTabs");
  const genderTabs = $("#resultsGenderFilter");
  const grid = $("#resultsGrid");
  const winnersGrid = $("#winnersGrid");
  const trophiesGrid = $("#trophiesGrid");
  const views = $("#resultsViewTabs");
  const search = $("#resultsSearchBar");
  if (!grid) return;

  state.resultsTab = "matches";
  const available = [];
  void winnerCount;
  void championCount;

  if (views) {
    views.innerHTML = available
      .map(
        (item) => `<button type="button" class="rs-view-tab${
          state.resultsTab === item.key ? " is-active" : ""
        }" data-results-view="${item.key}" role="tab" aria-selected="${
          state.resultsTab === item.key
        }">${escapeHTML(item.label)}</button>`,
      )
      .join("");
    views.querySelectorAll("[data-results-view]").forEach((button) =>
      button.addEventListener("click", () => {
        state.resultsTab = button.dataset.resultsView || "matches";
        renderResults();
      }),
    );
  }

  const isMatches = state.resultsTab === "matches";
  if (search) search.style.display = isMatches ? "" : "none";
  // Live / Upcoming / Completed filter for the match list.
  let phaseBar = $("#resultsPhaseBar");
  if (!phaseBar) {
    phaseBar = document.createElement("div");
    phaseBar.id = "resultsPhaseBar";
    if (grid.parentElement) grid.parentElement.insertBefore(phaseBar, grid);
  }
  if (phaseBar) {
    phaseBar.className = "phase-filter results-phase";
    phaseBar.style.display = isMatches ? "" : "none";
    phaseBar.innerHTML = `<div class="phase-filter" role="tablist" aria-label="Match status">${PHASE_FILTERS.map(
      ([value, label]) =>
        `<button type="button" class="phase-chip${
          (state.resultsPhase || "all") === value ? " is-active" : ""
        }" data-phase-filter="${value}" role="tab" aria-selected="${
          (state.resultsPhase || "all") === value
        }">${label}</button>`,
    ).join("")}</div>`;
    phaseBar.querySelectorAll("[data-phase-filter]").forEach((button) =>
      button.addEventListener("click", () => {
        state.resultsPhase = button.dataset.phaseFilter || "all";
        state.resultsOpen.clear();
        renderResults();
      }),
    );
  }
  if (sportTabs) sportTabs.style.display = isMatches ? "" : "none";
  if (genderTabs) genderTabs.style.display = isMatches ? "" : "none";
  grid.style.display = isMatches ? "" : "none";
  if (winnersGrid) winnersGrid.style.display = "none";
  if (trophiesGrid) trophiesGrid.style.display = "none";
  renderResultsMatches();
}

function winnerSportFilter(winners) {
  const groups = sportGroups();
  let list = winners;
  if (state.resultsSport !== "all") {
    const group = groupOfKey(state.resultsSport);
    if (group) list = list.filter((row) => baseNameOf(row.event_name).toLowerCase() === group.key);
  }
  if (state.resultsGender !== "all") list = list.filter((row) => categoryOf(row) === state.resultsGender);
  return { list, groups };
}

function renderIndividualWinners(grid) {
  if (!grid) return;
  const winners = publishedWinners();
  if (!winners.length) {
    grid.innerHTML = "";
    return;
  }
  const { list } = winnerSportFilter(winners);
  if (!list.length) {
    grid.innerHTML = "";
    return;
  }
  grid.innerHTML = `<div class="winner-grid">${list
    .map((row) => {
      const team = teamName(row.team_id, "");
      const photo = row.photo_url
        ? `<img class="winner-photo" src="${escapeHTML(row.photo_url)}" alt="${escapeHTML(
            row.winner_name,
          )}" loading="lazy">`
        : `<span class="winner-photo is-initials">${escapeHTML(initialsOf(row.winner_name))}</span>`;
      return `<article class="winner-card">
        ${photo}
        <div class="winner-body">
          <span class="winner-award">${EVS_ICONS.trophy}${escapeHTML(row.award)}</span>
          <h3 class="winner-name">${escapeHTML(row.winner_name)}${row.jersey ? `<small>#${escapeHTML(row.jersey)}</small>` : ""}</h3>
          <p class="winner-meta">${escapeHTML(
            [team, baseNameOf(row.event_name), row.category ? catLabel(row.category) : ""]
              .filter(Boolean)
              .join(" · "),
          )}</p>
          ${row.description ? `<p class="winner-note">${escapeHTML(row.description)}</p>` : ""}
        </div>
      </article>`;
    })
    .join("")}</div>`;
}

function renderTrophies(grid) {
  if (!grid) return;
  const champions = publishedChampions();
  const board = (state.data?.leaderboard || []).filter((row) => row.points > 0).slice(0, 3);
  const parts = [];
  if (board.length) {
    parts.push(`<section class="rs-section"><h3 class="rs-heading">Overall standings</h3><div class="trophy-grid">${board
      .map(
        (row) => `<article class="trophy-card is-rank-${board.indexOf(row) + 1}">
          ${teamBadgeHTML(row.teamId, row.name)}
          <div class="trophy-body"><span class="trophy-place">${["Overall champion", "Overall runner-up", "Third place"][board.indexOf(row)] || `#${board.indexOf(row) + 1}`}</span><h3>${escapeHTML(row.name)}</h3><p>${row.points} points</p></div>
        </article>`,
      )
      .join("")}</div></section>`);
  }
  if (champions.length) {
    parts.push(`<section class="rs-section"><h3 class="rs-heading">Sport champions</h3><div class="trophy-grid">${champions
      .map(
        (row) => `<article class="trophy-card">
          ${teamBadgeHTML(row.champion_team_id, teamName(row.champion_team_id))}
          <div class="trophy-body"><span class="trophy-place">${escapeHTML(
            [baseNameOf(row.event_name), row.category ? catLabel(row.category) : ""]
              .filter(Boolean)
              .join(" · "),
          )}</span><h3>${escapeHTML(teamName(row.champion_team_id))}</h3><p>${row.runner_team_id ? `Runner-up: ${escapeHTML(teamName(row.runner_team_id))}` : "Champion"}</p></div>
        </article>`,
      )
      .join("")}</div></section>`);
  }
  grid.innerHTML = parts.join("");
}

/* Individual award winners of one event and category. A record without a
   name never reaches the public page. */
function winnerRowsOfEntry(entry) {
  return publishedWinners().filter((row) => {
    if (!cleanName(row.winner_name)) return false;
    if (baseNameOf(row.event_name).toLowerCase() !== entry.base.toLowerCase()) return false;
    const category = categoryOf(row);
    return !category || category === entry.category;
  });
}

/* Champion of one event and category. The admin champions list wins. When it
   is empty, the podium of the final result is used. */
function championOfEntry(entry) {
  const row = publishedChampions().find((item) => {
    if (!cleanName(teamName(item.champion_team_id, ""))) return false;
    if (baseNameOf(item.event_name).toLowerCase() !== entry.base.toLowerCase()) return false;
    const category = categoryOf(item);
    return !category || category === entry.category;
  });
  if (row) {
    return {
      champion: teamName(row.champion_team_id, ""),
      runner: row.runner_team_id ? teamName(row.runner_team_id, "") : "",
      note: cleanName(row.note),
    };
  }
  const podium = eventPodium(entry.label);
  const first = podium.find((place) => place.place === 1);
  if (!first || !cleanName(first.team)) return null;
  return {
    champion: first.team,
    runner: podium.find((place) => place.place === 2)?.team || "",
    note: "",
  };
}

function winnerCardHTML(row) {
  const team = teamName(row.team_id, "");
  const photo = row.photo_url
    ? `<img class="winner-photo" src="${escapeHTML(row.photo_url)}" alt="${escapeHTML(
        row.winner_name,
      )}" loading="lazy">`
    : `<span class="winner-photo is-initials">${escapeHTML(initialsOf(row.winner_name))}</span>`;
  return `<article class="winner-card">
    ${photo}
    <div class="winner-body">
      <span class="winner-award">${EVS_ICONS.trophy}${escapeHTML(row.award)}</span>
      <h3 class="winner-name">${escapeHTML(row.winner_name)}${
        row.jersey ? `<small>#${escapeHTML(row.jersey)}</small>` : ""
      }</h3>
      <p class="winner-meta">${escapeHTML([team, row.match_ref].filter(Boolean).join(" · "))}</p>
      ${row.description ? `<p class="winner-note">${escapeHTML(row.description)}</p>` : ""}
    </div>
  </article>`;
}

function championCardHTML(entry, champion) {
  return `<div class="rs-event-champ">
    <span class="rs-event-champ-icon">${EVS_ICONS.trophy}</span>
    <div>
      <p class="rs-event-champ-kicker">${escapeHTML(catLabel(entry.category))} champion</p>
      <h4>${escapeHTML(champion.champion)}</h4>
      ${champion.runner ? `<p class="rs-event-champ-runner">Runner-up: ${escapeHTML(champion.runner)}</p>` : ""}
      ${champion.note ? `<p class="rs-event-champ-note">${escapeHTML(champion.note)}</p>` : ""}
    </div>
  </div>`;
}

/* One block for each sport and category: its matches, then its champion and
   its individual winners. Nothing is shown before the admin adds it. */
function resultsBlocks(chosen, rows, needle) {
  const blocks = [];
  for (const group of chosen) {
    for (const entry of group.entries) {
      if (state.resultsGender !== "all" && entry.category !== state.resultsGender) continue;
      const list = rows.filter((row) => row.label === entry.label);
      const champion = championOfEntry(entry);
      const awards = winnerRowsOfEntry(entry);
      if (!list.length && !champion && !awards.length) continue;
      if (needle && !list.length && !matchesSearch([group.base, entryTerms(entry)].flat(), needle)) {
        continue;
      }
      blocks.push({ group, entry, list, champion, awards });
    }
  }
  return blocks;
}

function resultBlockHTML(block) {
  const { group, entry, list } = block;
  const matches = list.map((row) => row.fixture);
  const cardFor = (fixture) => resultCardHTML(list.find((row) => row.fixture === fixture));
  /* Closed at first. Only the reader opens an event block. A new filter
     shows every block closed again. */
  const expanded = state.resultsOpen.has(entry.label) || Boolean(state.resultsQuery?.trim());
  return `<details class="rs-event" data-entry-key="${escapeHTML(entry.label)}"${expanded ? " open" : ""}>
    <summary class="rs-event-head">
      <span class="rs-event-icon">${sportIconHTML(group.base)}</span>
      <div class="rs-event-titles">
        <h3>${escapeHTML(group.base)}</h3>
        <p>${escapeHTML(catLabel(entry.category) || "Open")}</p>
      </div>
      <span class="rs-event-count">${matches.length} ${matches.length === 1 ? "match" : "matches"}</span>
      <span class="rs-event-caret" aria-hidden="true">▾</span>
    </summary>
    <div class="rs-event-body">
      ${eventHonoursHTML(entry)}
      ${
        matches.length
          ? byDayHTML(group.base, matches, cardFor)
          : `<p class="rs-event-empty">No match added in this event yet.</p>`
      }
    </div>
  </details>`;
}

function renderResultsMatches() {
  const grid = $("#resultsGrid");
  if (!grid) return;
  const query = (state.resultsQuery || "").trim();
  const needle = query.toLowerCase();
  const groups = sportGroups().filter((group) => group.entries.length);

  renderResultsTabs(groups);
  renderResultsRelated(query, needle);

  const { chosen, rows } = resultsRows();
  const count = $("#resultsSearchCount");
  if (count) count.textContent = `${rows.length} ${rows.length === 1 ? "match" : "matches"}`;

  const blocks = resultsBlocks(chosen, rows, needle);
  if (!blocks.length) {
    grid.innerHTML = query
      ? `<div class="empty-state"><strong>No result for “${escapeHTML(
          query,
        )}”</strong>Try a team name, a sport, or clear the search.</div>`
      : "";
    return;
  }
  grid.innerHTML = blocks.map(resultBlockHTML).join("");
  grid.querySelectorAll("details.rs-event").forEach((node) => {
    node.addEventListener("toggle", () => {
      if (!node.isConnected) return;
      const key = node.dataset.entryKey || "";
      if (!key) return;
      if (node.open) state.resultsOpen.add(key);
      else state.resultsOpen.delete(key);
    });
  });
}

/* The last match of the event is its final. The podium waits for it. */
function eventFinalDone(label) {
  const fixtures = fixturesOfEvent(label)
    .slice()
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  if (!fixtures.length) return true;
  return fixturePhase(fixtures[fixtures.length - 1]) === "finished";
}

function eventPodium(label) {
  if (!eventFinalDone(label)) return [];
  const result = resultsOfEvent(label)[0];
  if (!result) return [];
  return [
    { place: 1, label: "Champion", team: teamName(result.first_team_id) },
    { place: 2, label: "Runner-up", team: teamName(result.second_team_id) },
    { place: 3, label: "Third place", team: teamName(result.third_team_id) },
  ].filter((row) => row.team && row.team !== "—");
}

function renderGallery() {
  const grid = $("#publicGalleryGrid");
  const filters = $("#galleryFilters");
  const photos = (state.data?.gallery || []).filter((photo) => Number(photo.visible ?? 1) !== 0);

  if (!photos.length) {
    filters.innerHTML = "";
    grid.innerHTML = "";
    return;
  }

  const groups = ["all", ...new Set(photos.map((photo) => photo.group_name).filter(Boolean))];
  if (!groups.includes(state.galleryGroup)) state.galleryGroup = "all";

  filters.innerHTML = groups
    .map(
      (group) =>
        `<button type="button" class="filter-chip ${
          state.galleryGroup === group ? "active" : ""
        }" data-group="${escapeHTML(group)}">${
          group === "all" ? "All photos" : escapeHTML(group)
        }</button>`,
    )
    .join("");

  filters.querySelectorAll("[data-group]").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.galleryGroup = chip.dataset.group;
      renderGallery();
    });
  });

  const visible =
    state.galleryGroup === "all"
      ? photos
      : photos.filter((photo) => photo.group_name === state.galleryGroup);

  grid.innerHTML = `<div class="gallery-grid">${visible
    .map(
      (photo) => `<figure class="gallery-item${Number(photo.featured) === 1 ? " is-featured" : ""}" data-src="${escapeHTML(photo.url)}">
        <img src="${escapeHTML(photo.url)}" alt="${escapeHTML(
          photo.caption || "Fest photo",
        )}" loading="lazy">
        ${photo.caption ? `<figcaption class="gallery-caption">${escapeHTML(photo.caption)}</figcaption>` : ""}
      </figure>`,
    )
    .join("")}</div>`;

  grid.querySelectorAll(".gallery-item").forEach((item) => {
    item.addEventListener("click", () => window.openLightbox(item.dataset.src, "Fest photo"));
  });
}

function socialIcon(type) {
  const icons = {
    instagram:
      '<rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>',
    whatsapp:
      '<path d="M12.05 2a10 10 0 0 0-8.5 15.3L2 22l4.85-1.5A10 10 0 1 0 12.05 2Zm0 18a8 8 0 0 1-4.1-1.13l-.29-.17-2.9.85.87-2.83-.19-.29A8 8 0 1 1 12.05 20Zm4.4-5.8c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06-.24-.12-1.01-.37-1.93-1.19-.71-.63-1.19-1.42-1.33-1.66-.14-.24-.02-.37.1-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.47-.39-.4-.54-.41h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.69 2.58 4.1 3.52.57.22 1.02.35 1.37.45.57.18 1.1.16 1.51.1.46-.07 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28Z"',
    facebook:
      '<path d="M22 12a10 10 0 1 0-11.56 9.87v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.77l-.44 2.88h-2.33v6.99A10 10 0 0 0 22 12Z"',
    youtube:
      '<path d="M23 12s0-3.44-.44-5.1a2.78 2.78 0 0 0-1.95-1.96C18.94 4.5 12 4.5 12 4.5s-6.94 0-8.61.44A2.78 2.78 0 0 0 1.44 6.9C1 8.56 1 12 1 12s0 3.44.44 5.1a2.78 2.78 0 0 0 1.95 1.96c1.67.44 8.61.44 8.61.44s6.94 0 8.61-.44a2.78 2.78 0 0 0 1.95-1.96C23 15.44 23 12 23 12Zm-13.5 3.27V8.73L15.5 12Z"',
    x: '<path d="M18.9 2H22l-6.77 7.74L23 22h-6.9l-4.83-6.32L5.7 22H2.6l7.24-8.28L1.5 2h7.06l4.3 5.7L18.9 2Zm-1.2 18h1.72L6.4 3.9H4.56L17.7 20Z"',
    website:
      '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.93 6h-2.95a15.7 15.7 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.93 8ZM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96ZM4.26 14A8.2 8.2 0 0 1 4 12c0-.69.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 0 .68.06 1.34.14 2H4.26Zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56A8.03 8.03 0 0 1 5.08 16Zm2.95-8H5.08a8.03 8.03 0 0 1 4.33-3.56A15.7 15.7 0 0 0 8.03 8ZM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96ZM14.34 14H9.66A13 13 0 0 1 9.5 12c0-.68.06-1.35.16-2h4.68c.1.65.16 1.32.16 2 0 .68-.06 1.35-.16 2Zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56ZM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2 0 .69-.1 1.36-.26 2h-3.38Z"',
  };
  const fill = type === "instagram" ? 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' : 'fill="currentColor"';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" ${fill}>${
    icons[type] || icons.website
  }</svg>`;
}

function renderContacts(settings) {
  const contacts = settings.contacts || [];
  setVisible($("#footerContacts")?.closest(".footer-contact"), contacts.length > 0);
  setVisible($("#socialLinks")?.closest(".social-links"), (settings.socials || []).some((s) => s.url));
  $("#footerContacts").innerHTML = contacts
    .map((contact) => {
      const digits = String(contact.phone || "").replace(/[^\d]/g, "");
      const links = digits
        ? `<div class="mini-links">
            <a href="https://wa.me/${digits}" target="_blank" rel="noopener" class="footer-icon-link">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.87 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.41 0 .004 5.41 0 12.05c0 2.12.55 4.2 1.6 6.01L0 24l6.14-1.61a11.74 11.74 0 0 0 5.91 1.6h.005c6.63 0 12.04-5.41 12.05-12.05a11.85 11.85 0 0 0-3.49-8.45"/></svg>
              WhatsApp
            </a>
            <a href="tel:${escapeHTML(contact.phone)}" class="footer-icon-link">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M6.62 10.79a15.15 15.15 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.11-.27 11.72 11.72 0 0 0 3.7.59 1 1 0 0 1 1 1v3.59a1 1 0 0 1-1 1A16 16 0 0 1 3 4a1 1 0 0 1 1-1h3.59a1 1 0 0 1 1 1 11.72 11.72 0 0 0 .59 3.7 1 1 0 0 1-.27 1.11z"/></svg>
              Call
            </a>
          </div>`
        : "";
      return `<div class="footer-contact-item">
          <span>${escapeHTML(contact.name)}${
            contact.role ? ` (${escapeHTML(contact.role)})` : ""
          }</span>
          ${links}
        </div>`;
    })
    .join("");

  $("#socialLinks").innerHTML = (settings.socials || [])
    .filter((social) => social.url)
    .map(
      (social) =>
        `<a href="${escapeHTML(social.url)}" target="_blank" rel="noopener" class="social-icon" title="${escapeHTML(
          social.label || social.type || "Social",
        )}" aria-label="${escapeHTML(social.label || social.type || "Social")}">${socialIcon(
          social.type,
        )}</a>`,
    )
    .join("");
}

function renderAbout(settings) {
  const about = settings.about || {};
  $("#aboutKicker").textContent = about.kicker || "";
  $("#aboutHeading").textContent = about.heading || "";
  $("#aboutIntro").textContent = about.intro || "";
  $("#aboutStats").innerHTML = (about.stats || [])
    .map(
      (stat) =>
        `<div class="about-stat"><strong>${escapeHTML(stat.value)}</strong><span>${escapeHTML(
          stat.label,
        )}</span></div>`,
    )
    .join("");
  $("#aboutHostKicker").textContent = about.hostKicker || "";
  $("#aboutHostTitle").textContent = about.hostTitle || "";
  $("#aboutHostBody").innerHTML = (about.hostParagraphs || [])
    .map((paragraph) => `<p>${escapeHTML(paragraph)}</p>`)
    .join("");
  $("#aboutHighlightsTitle").textContent = about.highlightsTitle || "";
  $("#aboutHighlights").innerHTML = (about.highlights || [])
    .map((item) => `<li>${escapeHTML(item)}</li>`)
    .join("");
  setVisible($("#aboutStats"), (about.stats || []).length > 0);
  setVisible(
    $("#aboutHeading")?.closest(".about-hero-card"),
    Boolean(about.heading || about.intro || (about.stats || []).length),
  );
  setVisible(
    $("#aboutHostTitle")?.closest(".about-copy-card"),
    Boolean(about.hostTitle || (about.hostParagraphs || []).length),
  );
  setVisible(
    $("#aboutHighlights")?.closest(".about-list-card"),
    (about.highlights || []).length > 0,
  );
  $("#aboutSectionSubtitle").textContent = settings.hero?.title || "Intercollegiate Sports Fest";

}

const initialsOf = (name) =>
  String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

/* Only a real image link can be shown. A search-page link or a broken link
   falls back to the club initials, so the strip never shows a blank gap. */
function logoImage(club) {
  const url = String(club.logoUrl || "").trim();
  const looksLikeImage = /^\/media\//i.test(url) || /\.(png|jpe?g|svg|webp|gif|avif)(\?|#|$)/i.test(url);
  if (!url || !looksLikeImage) {
    return `<span class="club-badge" aria-hidden="true">${escapeHTML(initialsOf(club.name))}</span>`;
  }
  return `<img src="${escapeHTML(url)}" alt="${escapeHTML(club.name)}" loading="lazy">`;
}

function renderClubs(settings) {
  const clubs = settings.clubs || [];
  const html = clubs
    .map(
      (club) =>
        `<div class="club-item">${logoImage(club)}<span>${escapeHTML(club.name)}</span></div>`,
    )
    .join("");
  // The about page strip and the footer strip (the footer shows on every page).
  for (const id of ["clubStrip", "footerClubs"]) {
    const strip = document.getElementById(id);
    if (!strip) continue;
    strip.innerHTML = html;
    setVisible(strip, clubs.length > 0);
  }
}

function renderTribute(settings) {
  const card = $("#tributeCard");
  if (!card) return;
  const tribute = settings.tribute || {};
  const hasTribute = Boolean(tribute.title || tribute.text);
  $("#tributeTitle").textContent = tribute.title || "";
  $("#tributeText").innerHTML = String(tribute.text || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHTML(line)}</p>`)
    .join("");
  setVisible(card, hasTribute);
}

function renderDocuments(settings) {
  const card = $("#documentsCard");
  const links = $("#documentLinks");
  if (!card || !links) return;
  const docs = settings.documents || {};
  const items = [];
  if (docs.ruleBookUrl) {
    items.push(
      `<a class="btn btn-secondary" href="${escapeHTML(docs.ruleBookUrl)}" target="_blank" rel="noopener">${escapeHTML(
        docs.ruleBookLabel || "Rule Book",
      )}</a>`,
    );
  }
  if (docs.brochureUrl) {
    items.push(
      `<a class="btn btn-secondary" href="${escapeHTML(docs.brochureUrl)}" target="_blank" rel="noopener">${escapeHTML(
        docs.brochureLabel || "Brochure",
      )}</a>`,
    );
  }
  links.innerHTML = items.join("");
  setVisible(card, items.length > 0);
}

/* Pools of one event, set in the admin panel. Teams can be added or removed,
   so the fixture map grows or shrinks with them. */
function poolsOfEvent(label) {
  const rows = (state.data?.pools || []).filter(
    (row) => cleanName(row.event_name).toLowerCase() === cleanName(label).toLowerCase(),
  );
  const groups = new Map();
  for (const row of rows) {
    const key = cleanName(row.pool_name) || "Pool";
    if (!groups.has(key)) groups.set(key, []);
    const name = cleanName(row.team_name) || teamName(row.team_id, "");
    if (name && !groups.get(key).includes(name)) groups.get(key).push(name);
  }
  return [...groups.entries()];
}

/* Teams that already won a finished match of this event. */
function poolWinners(label) {
  return new Set(
    fixturesOfEvent(label)
      .filter((fixture) => fixturePhase(fixture) === "finished")
      .map((fixture) => cleanName(fixture.winner).toLowerCase())
      .filter(Boolean),
  );
}

/* Fixture map: one card for each event and category, one tree for each pool.
   A winner moves into the next match, so the tree grows from the links the
   admin sets. */
function bracketMatchesOf(label, pool) {
  return fixturesOfEvent(label)
    .filter((fixture) => (cleanName(fixture.pool_name) || "Main draw") === pool)
    .sort(
      (a, b) =>
        Number(a.match_no || 0) - Number(b.match_no || 0) ||
        Number(a.sort_order || 0) - Number(b.sort_order || 0),
    );
}

function bracketMatchHTML(match) {
  const phase = fixturePhase(match);
  const one = cleanName(match.team_one_name) || "TBD";
  const two = cleanName(match.team_two_name) || "TBD";
  const winner = cleanName(match.winner).toLowerCase();
  const wonBy = (name) =>
    Boolean(winner) &&
    name !== "TBD" &&
    (name.toLowerCase().includes(winner) || winner.includes(name.toLowerCase()));
  const oneWon = wonBy(one);
  const twoWon = wonBy(two);
  return `<div class="bx-match is-${escapeHTML(phase)}">
    <span class="bx-top">
      ${match.match_no ? `<b>M${escapeHTML(String(match.match_no))}</b>` : ""}
      <span>${escapeHTML(match.round || "Fixture")}</span>
    </span>
    <span class="bx-team${oneWon ? " is-won" : ""}">${escapeHTML(one)}</span>
    <span class="bx-vs">VS</span>
    <span class="bx-team${twoWon ? " is-won" : ""}">${escapeHTML(two)}</span>
    <span class="bx-down">${escapeHTML(match.score || match.time || "TBA")}</span>
    ${
      oneWon || twoWon
        ? `<span class="bx-won">${escapeHTML(oneWon ? one : two)} won</span>`
        : `<span class="bx-won is-pending">${phase === "live" ? "Live now" : "Upcoming"}</span>`
    }
  </div>`;
}

function bracketTreeHTML(matches) {
  const byId = new Map(matches.map((match) => [match.id, match]));
  const children = new Map();
  const roots = [];
  const order = (a, b) =>
    Number(a.match_no || 0) - Number(b.match_no || 0) ||
    Number(a.sort_order || 0) - Number(b.sort_order || 0);
  for (const match of matches) {
    const parentId =
      match.next_match_id && byId.has(match.next_match_id) ? match.next_match_id : null;
    if (parentId) {
      if (!children.has(parentId)) children.set(parentId, []);
      children.get(parentId).push(match);
    } else {
      roots.push(match);
    }
  }
  roots.sort(order);
  const node = (match) => {
    const kids = (children.get(match.id) || []).sort(order);
    return `<li>${bracketMatchHTML(match)}${
      kids.length ? `<ul>${kids.map(node).join("")}</ul>` : ""
    }</li>`;
  };
  return `<div class="bx-tree"><ul>${roots.map(node).join("")}</ul></div>`;
}

function renderBracket() {
  const grid = $("#bracketGrid");
  if (!grid) return;
  const labels = sportNames().filter(
    (label) =>
      fixturesOfEvent(label).some(
        (fixture) => fixture.round || fixture.pool_name || fixture.match_no,
      ) || poolsOfEvent(label).length,
  );

  if (!labels.length) {
    grid.innerHTML = "";
    return;
  }

  grid.innerHTML = labels
    .map((label) => {
      const pools = poolsOfEvent(label);
      const poolNames = new Set(pools.map(([name]) => name));
      for (const fixture of fixturesOfEvent(label)) {
        poolNames.add(cleanName(fixture.pool_name) || "Main draw");
      }
      const sections = [...poolNames]
        .filter((name) => pools.some(([pool]) => pool === name) || bracketMatchesOf(label, name).length)
        .map((pool) => {
          const matches = bracketMatchesOf(label, pool);
          const teams = pools.find(([name]) => name === pool)?.[1] || [];
          return `<section class="bx-pool">
            <div class="bx-pool-head">
              <p class="bx-pool-title">${escapeHTML(pool)} · ${matches.length} ${
                matches.length === 1 ? "match" : "matches"
              }</p>
              ${
                teams.length
                  ? `<div class="bx-pool-teams">${teams
                      .map((team) => `<span class="bx-pool-team">${escapeHTML(team)}</span>`)
                      .join("")}</div>`
                  : ""
              }
            </div>
            ${
              matches.length
                ? bracketTreeHTML(matches)
                : '<p class="bx-empty">No match added in this pool yet.</p>'
            }
          </section>`;
        })
        .join("");
      const total = fixturesOfEvent(label).length;
      return `<details class="glass-panel bracket-card bracket-fold">
        <summary class="bx-head">
          <h3 class="event-title">${sportIconHTML(baseNameOf(label))}${escapeHTML(label)}</h3>
          <span class="bx-count">${poolNames.size} ${
            poolNames.size === 1 ? "pool" : "pools"
          } · ${total} ${total === 1 ? "match" : "matches"}</span>
          <span class="bx-caret" aria-hidden="true">▾</span>
        </summary>
        <div class="bx-scroll">${sections}</div>
      </details>`;
    })
    .join("");
}

function renderCommittee(settings) {
  const grid = $("#committeeGrid");
  if (!grid) return;
  const contacts = settings.contacts || [];
  grid.innerHTML = contacts
    .map((contact) => {
      const digits = String(contact.phone || "").replace(/[^\d]/g, "");
      return `<div class="glass-panel committee-card">
        <span class="committee-role">${escapeHTML(contact.role || "Committee")}</span>
        <strong>${escapeHTML(contact.name)}</strong>
        ${contact.phone ? `<span class="committee-phone">${escapeHTML(contact.phone)}</span>` : ""}
        ${
          digits || contact.email
            ? `<div class="mini-links">
                ${
                  digits
                    ? `<a class="footer-icon-link" href="https://wa.me/${digits}" target="_blank" rel="noopener">WhatsApp</a>
                <a class="footer-icon-link" href="tel:${escapeHTML(contact.phone)}">Call</a>`
                    : ""
                }
                ${
                  contact.email
                    ? `<a class="footer-icon-link" href="mailto:${escapeHTML(contact.email)}">Email</a>`
                    : ""
                }
              </div>`
            : ""
        }
      </div>`;
    })
    .join("");
  setVisible(document.getElementById("committee"), contacts.length > 0);
}

function syncVisibility() {
  const data = state.data || {};
  const settings = data.settings || {};
  const about = settings.about || {};
  const hasAbout = Boolean(
    about.heading ||
      about.intro ||
      (about.stats || []).length ||
      about.hostTitle ||
      (about.hostParagraphs || []).length ||
      (about.highlights || []).length ||
      (settings.clubs || []).length ||
      settings.tribute?.title ||
      settings.tribute?.text ||
      settings.documents?.ruleBookUrl ||
      settings.documents?.brochureUrl,
  );

  const pages = {
    schedule: (data.days || []).length + (data.fixtures || []).length > 0,
    bracket: (data.fixtures || []).some((fixture) => fixture.round),
    teams: Boolean(settings.blueprintUrl),
    locations: (settings.locations || []).some((row) => coordsOf(row)),
    leaderboard: (data.teams || []).length > 0 && settings.leaderboard?.visible !== false,
    results:
      (data.results || []).some((item) => Number(item.visible ?? 1) !== 0) ||
      (data.fixtures || []).length > 0 ||
      (data.champions || []).some((item) => Number(item.visible ?? 1) !== 0) ||
      (data.winners || []).some((item) => Number(item.visible ?? 1) !== 0),
    gallery: (data.gallery || []).some((photo) => Number(photo.visible ?? 1) !== 0),
    about: hasAbout,
    sponsors: (data.sponsors || []).some((sponsor) => Number(sponsor.visible ?? 1) !== 0),
    committee: (settings.contacts || []).length > 0,
  };
  const navVisible = new Map(
    (settings.nav?.items || []).map((item) => [item.id, item.visible !== false]),
  );
  const shown = {};

  for (const [id, visible] of Object.entries(pages)) {
    const allowed = navVisible.has(id) ? navVisible.get(id) : true;
    shown[id] = visible && allowed;
    const section = document.getElementById(id);
    if (section) section.style.display = shown[id] ? "" : "none";
    $$(`.nav-item[data-target="${id}"]`).forEach((item) => {
      item.style.display = shown[id] ? "" : "none";
    });
  }

  if (!shown[state.section] && state.section !== "home") showSection("home");
}

/* -------------------- admin controlled appearance -------------------- */

const FONT_NAMES = [
  "Outfit",
  "Inter",
  "Poppins",
  "Manrope",
  "Montserrat",
  "Space Grotesk",
  "Bebas Neue",
  "Oswald",
  "Playfair Display",
  "Lora",
  "system-ui",
];
const fontsLoaded = new Set();

/* A font picked in the admin panel is fetched only when it is used. */
function loadFont(name) {
  const family = String(name || "").trim();
  if (!family || family === "system-ui" || fontsLoaded.has(family)) return;
  fontsLoaded.add(family);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(
    /%20/g,
    "+",
  )}:wght@300;400;500;600;700;800&display=swap`;
  document.head.appendChild(link);
}

function applyDesign(settings) {
  const look = settings.look || {};
  const root = document.documentElement.style;
  root.setProperty("--site-radius", `${look.radius ?? 18}px`);
  root.setProperty("--site-shadow", String(look.shadow ?? 24));
  root.setProperty("--site-btn-radius", `${look.buttonRadius ?? 999}px`);
  root.setProperty("--site-base-size", `${look.baseSize ?? 16}px`);
  root.setProperty("--site-heading-scale", String((look.headingScale ?? 100) / 100));
  root.setProperty("--site-gap", `${settings.carousel?.gap ?? 18}px`);
  root.setProperty("--site-font-head", `"${look.headingFont || "Outfit"}", system-ui, sans-serif`);
  root.setProperty("--site-font-body", `"${look.bodyFont || "Inter"}", system-ui, sans-serif`);
  loadFont(look.headingFont);
  loadFont(look.bodyFont);

  const mobile = window.matchMedia("(max-width: 899px)").matches;
  const scale = mobile ? look.mobileScale : look.desktopScale;
  root.setProperty("--site-scale", String((scale ?? 100) / 100));

  document.body.dataset.btnCase = look.buttonCase || "none";
  document.body.classList.toggle("look-flat", look.gradient === false);
  document.body.classList.toggle("look-no-anim", settings.home?.animations === false);
  document.body.dataset.spacing = settings.home?.spacing || "normal";
  document.body.classList.toggle("site-align-center", settings.home?.align === "center");
}

/* The home page blocks are moved into the saved order. */
function applyHomeBlocks(settings) {
  const home = document.getElementById("home");
  if (!home) return;
  const nodes = {
    hero: home.querySelector(".hero-container"),
    events: document.getElementById("eventRailSection"),
    map: home.querySelector(".home-info-grid"),
    sponsors: document.getElementById("homeSponsors"),
  };
  for (const block of settings.home?.blocks || []) {
    const node = nodes[block.id];
    if (!node) continue;
    if (block.enabled === false) node.style.display = "none";
    else if (block.id === "sponsors" || block.id === "events") {
      if (node.dataset.autoHidden !== "1") node.style.display = "";
    } else if (block.id === "map") {
      // A grid with no visible card must not leave empty padding behind.
      const filled = [...node.children].some((child) => child.style.display !== "none");
      node.style.display = filled ? "" : "none";
    } else node.style.display = "";
    home.appendChild(node);
  }
  // A grid whose cards are all hidden must not keep its empty space.
  const info = home.querySelector(".home-info-grid");
  if (info && info.style.display !== "none") {
    const hideIfEmpty = () => {
      if (info.getBoundingClientRect().height < 4) info.style.display = "none";
    };
    hideIfEmpty();
    requestAnimationFrame(hideIfEmpty);
  }
}

const NAV_FALLBACK_LABELS = {
  home: "Home",
  schedule: "Events",
  bracket: "Fixture Map",
  teams: "Venue Map",
  locations: "Locations",
  leaderboard: "Leaderboard",
  results: "Results",
  gallery: "Gallery",
  committee: "Committee",
  sponsors: "Sponsors",
  about: "About Us",
};

function applyNavigation(settings) {
  const list = document.querySelector(".nav-links");
  const items = settings.nav?.items || [];
  if (!list || !items.length) return;
  // Keep links that are not a page (for example the admin link) at the end.
  const extras = [...list.children].filter(
    (row) => !row.querySelector(".nav-item[data-target]"),
  );
  const ordered = [];
  for (const item of items) {
    const link = list.querySelector(`.nav-item[data-target="${CSS.escape(item.id)}"]`);
    if (!link) continue;
    const label = link.querySelector("span:last-child");
    if (label && item.label) label.textContent = item.label;
    link.dataset.adminVisible = item.visible === false ? "0" : "1";
    const row = link.closest("li");
    if (row) ordered.push(row);
  }
  // Pages the admin did not list keep their place after the listed ones.
  const unlisted = [...list.children].filter(
    (row) =>
      row.querySelector(".nav-item[data-target]") && !ordered.includes(row),
  );
  [...ordered, ...unlisted, ...extras].forEach((row) => list.appendChild(row));

  // Footer quick links follow the same list, in the saved order.
  const footerList = document.querySelector(".footer-links ul");
  const picked = settings.nav?.footerLinks || [];
  if (footerList && picked.length) {
    const labels = new Map(items.map((item) => [item.id, item.label]));
    footerList.innerHTML = picked
      .map(
        (id) =>
          `<li><a href="#${escapeHTML(id)}" data-goto="${escapeHTML(id)}">${escapeHTML(
            labels.get(id) || NAV_FALLBACK_LABELS[id] || id,
          )}</a></li>`,
      )
      .join("");
    footerList.querySelectorAll("[data-goto]").forEach((link) =>
      link.addEventListener("click", (event) => {
        event.preventDefault();
        showSection(link.dataset.goto);
      }),
    );
  }
}

/* Carousel behaviour: automatic scrolling, its speed, spacing, arrows,
   smooth movement and finger swipe. */
function applyCarousel(settings) {
  const carousel = settings.carousel || {};
  document.body.classList.toggle("look-no-auto", carousel.auto === false);
  document.body.classList.toggle("look-no-arrows", carousel.arrows === false);
  document.body.classList.toggle("look-no-swipe", carousel.swipe === false);
  setRailAuto(carousel.auto !== false, carousel.interval || 4000);
  railSmooth = carousel.smooth !== false;
  railSwipe = carousel.swipe !== false;

  const cards = Number(carousel.visible) || 0;
  document.body.classList.toggle("look-fixed-cards", cards > 0);
  if (cards > 0) document.documentElement.style.setProperty("--site-visible", String(cards));
}

function applyAdvanced(settings) {
  const adv = settings.advanced || {};
  const brand = `${settings.brand?.name || "SMRITHI"} ${settings.brand?.version || ""}`.trim();
  document.title =
    adv.title || `${brand}${settings.hero?.title ? ` | ${settings.hero.title}` : ""}`;

  let description = document.querySelector('meta[name="description"]');
  if (!description) {
    description = document.createElement("meta");
    description.name = "description";
    document.head.appendChild(description);
  }
  if (adv.description) description.setAttribute("content", adv.description);

  if (adv.faviconUrl) {
    let icon = document.querySelector('link[rel="icon"]');
    if (!icon) {
      icon = document.createElement("link");
      icon.rel = "icon";
      document.head.appendChild(icon);
    }
    icon.href = adv.faviconUrl;
  }

  // Announcement strip above every page.
  let bar = document.querySelector(".site-announce");
  if (adv.announcement?.enabled && adv.announcement.text) {
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "site-announce";
      const main = document.querySelector(".main-content");
      const header = main?.querySelector(".mobile-header");
      if (header) header.insertAdjacentElement("afterend", bar);
      else main?.prepend(bar);
    }
    bar.innerHTML = `<strong>NOTICE</strong><span>${escapeHTML(adv.announcement.text)}</span>`;
    bar.style.display = "";
  } else if (bar) {
    bar.style.display = "none";
  }

  // Optional loading screen.
  if (adv.loading?.enabled) {
    let splash = document.querySelector(".site-loading");
    if (!splash) {
      splash = document.createElement("div");
      splash.className = "site-loading";
      splash.textContent = adv.loading.text || "LOADING";
      document.body.appendChild(splash);
    }
    window.setTimeout(() => splash.classList.add("hide"), 900);
  }
}

/* A sport can carry its own poster, description, venue and date now. */
function eventMeta(name) {
  const entry = entryOfLabel(name);
  if (entry?.meta) return entry.meta;
  const wanted = cleanName(name).toLowerCase();
  return (state.data?.events || []).find(
    (item) => cleanName(item.name).toLowerCase() === wanted,
  );
}

function teamLogoHTML(teamId) {
  const team = (state.data?.teams || []).find((item) => item.id === teamId);
  if (!team?.logo_url) return "";
  return `<img class="team-logo-inline" src="${escapeHTML(team.logo_url)}" alt="" loading="lazy">`;
}

/* ------------------------------- loading ----------------------------- */

function renderAll() {
  const settings = state.data.settings;
  applyThemeDefaults(settings);
  applyAccent(settings);
  applyDesign(settings);
  applyAdvanced(settings);
  renderBrand(settings);
  renderHero(settings);
  renderMap(settings);
  renderLocations(settings);
  renderBlueprint(settings);
  renderTicker(settings);
  renderEventRail();
  renderCountdown();
  renderSponsors(settings);
  renderLeaderboard(settings);
  renderSchedule();
  renderResults();
  renderGallery();
  renderAbout(settings);
  renderClubs(settings);
  renderTribute(settings);
  renderDocuments(settings);
  renderBracket();
  renderCommittee(settings);
  renderContacts(settings);
  applyNavigation(settings);
  applyCarousel(settings);
  syncVisibility();
  applyHomeBlocks(settings);
  document.body.classList.add("site-ready");
}

async function loadSite({ quiet = false } = {}) {
  const spinner = $("#refreshSpinner");
  if (!quiet && spinner) spinner.style.display = "block";
  try {
    const preview =
    new URLSearchParams(window.location.search).get("preview") === "1" ? "?preview=1" : "";
  const response = await fetch(`/api/site${preview}`, {
    headers: { accept: "application/json" },
    cache: "no-store",
  });
    if (!response.ok) throw new Error(`API responded ${response.status}`);
    const data = await response.json();
    state.data = data;
    renderAll();
  } catch (error) {
    console.error("Could not load site content", error);
    if (!state.data) {
      const grid = $("#sportGrid");
      if (grid) {
        grid.innerHTML =
          '<div class="glass-panel placeholder-panel"><p>Could not load content. Refresh to retry.</p></div>';
      }
      $("#lastUpdated").textContent = "Offline";
    }
  } finally {
    if (spinner) spinner.style.display = "none";
  }
}

function initResultsSearch() {
  const input = $("#resultsSearch");
  if (!input) return;
  input.value = state.resultsQuery || "";
  input.addEventListener("input", () => {
    state.resultsQuery = input.value;
    state.resultsOpen.clear();
    renderResults();
  });
}

function initStandingsToggle() {
  const toggle = $("#standingsToggle");
  if (!toggle) return;
  toggle.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    if (state.data?.settings?.leaderboard?.showMedals === false) return;
    state.standingsView = button.dataset.view === "medals" ? "medals" : "points";
    $$("#standingsToggle button").forEach((item) =>
      item.classList.toggle("active", item.dataset.view === state.standingsView),
    );
    renderLeaderboard(state.data?.settings || {});
  });
}

function init() {
  initTheme();
  initNavigation();
  initMobileMenu();
  initLightbox();
  initEventRail();
  initEventModal();
  initEventSheet();
  initEventsSearch();
  initResultsSearch();
  initStandingsToggle();
  startCountdown();
  loadSite();
  setInterval(() => {
    if (document.visibilityState === "visible") loadSite({ quiet: true });
  }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") loadSite({ quiet: true });
  });
}

document.addEventListener("DOMContentLoaded", init);
