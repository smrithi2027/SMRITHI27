/* SMRITHI event page — one sport, its schedule and its results.
   The home page cards fly here, so this page owns the event details. */

const state = { data: null, name: "", tab: "results" };

const $ = (selector, root = document) => root.querySelector(selector);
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
  const value = String(hex || "").replace("#", "");
  if (value.length !== 6) return hex;
  const channels = [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16));
  const lifted = channels.map((channel) =>
    Math.min(255, Math.round(channel + (255 - channel) * amount)),
  );
  return `#${lifted.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

/* ------------------------------- theme ------------------------------- */

const HEX = /^#[0-9a-fA-F]{6}$/;

function applyTheme(settings) {
  const theme = settings.theme || {};
  const pick = (value, fallback) => (HEX.test(String(value || "")) ? value : fallback);
  const accent = pick(theme.accent, "#e50914");
  const accentHover = theme.accentHover && HEX.test(theme.accentHover) ? theme.accentHover : lighten(accent);
  const root = document.documentElement.style;
  root.setProperty("--accent-gold", accent);
  root.setProperty("--accent-gold-hover", accentHover);
  root.setProperty("--site-accent", accent);
  root.setProperty("--site-accent-hover", accentHover);

  const stored = localStorage.getItem("torque-theme");
  const mode = stored || (theme.defaultMode === "light" ? "light" : "dark");
  const light = mode === "light";
  document.body.classList.toggle("light-theme", light);
  document.body.classList.toggle("dark-theme", !light);
  if (light) {
    root.setProperty("--site-bg", "#f4f5f7");
    root.setProperty("--site-surface", "#ffffff");
    root.setProperty("--site-surface-2", "#eceef3");
    root.setProperty("--site-line", "#d7dbe3");
    root.setProperty("--site-text", "#14161a");
    root.setProperty("--site-muted", "#5a6472");
  } else {
    root.setProperty("--site-bg", pick(theme.bg, "#000000"));
    root.setProperty("--site-surface", pick(theme.surface, "#141414"));
    root.setProperty("--site-surface-2", pick(theme.surface2, "#1c1c1c"));
    root.setProperty("--site-line", pick(theme.line, "#262626"));
    root.setProperty("--site-text", pick(theme.text, "#ffffff"));
    root.setProperty("--site-muted", pick(theme.muted, "#b3b3b3"));
  }

  // Same size and font knobs as the home page.
  const look = settings.look || {};
  root.setProperty("--site-radius", `${look.radius ?? 18}px`);
  root.setProperty("--site-shadow", String(look.shadow ?? 24));
  root.setProperty("--site-btn-radius", `${look.buttonRadius ?? 999}px`);
  root.setProperty("--site-base-size", `${look.baseSize ?? 16}px`);
  root.setProperty("--site-heading-scale", String((look.headingScale ?? 100) / 100));
  root.setProperty("--site-font-head", `"${look.headingFont || "Outfit"}", system-ui, sans-serif`);
  root.setProperty("--site-font-body", `"${look.bodyFont || "Inter"}", system-ui, sans-serif`);
  loadFont(look.headingFont);
  loadFont(look.bodyFont);

  const mobile = window.matchMedia("(max-width: 899px)").matches;
  const scale = mobile ? look.mobileScale : look.desktopScale;
  root.setProperty("--site-scale", String((scale ?? 100) / 100));
}

const fontsLoaded = new Set();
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

/* ------------------------------ helpers ------------------------------ */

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
  if (!date || clock === null) return { start: null, end: null };
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, clock, 0, 0);
  return { start, end: new Date(start.getTime() + MATCH_MINUTES * 60 * 1000) };
}

function fixturePhase(fixture, now = new Date()) {
  if (fixture.status === "finished") return "finished";
  const { start, end } = fixtureTiming(fixture);
  if (!start || !end) return "upcoming";
  if (now < start) return "upcoming";
  if (now <= end) return "live";
  return "finished";
}

const EVENT_IMAGES = {
  volleyball: "/assets/rail/volleyball.jpg",
  basketball: "/assets/rail/basketball.jpg",
  football: "/assets/rail/football.jpg",
};

const eventRecord = (name) => {
  const wanted = String(name || "").toLowerCase().trim();
  return (state.data?.events || []).find(
    (item) => String(item.name || "").toLowerCase().trim() === wanted,
  );
};

const posterFor = (name) =>
  eventRecord(name)?.poster_url ||
  EVENT_IMAGES[String(name || "").toLowerCase().trim()] ||
  state.data?.settings?.advanced?.defaultImage ||
  "";

function sportNames() {
  const events = (state.data?.events || []).filter((event) => Number(event.visible ?? 1) !== 0);
  const fromFixtures = (state.data?.fixtures || []).map((fixture) => fixture.event_name);
  return [...new Set([...events.map((event) => event.name), ...fromFixtures].filter(Boolean))];
}

const fixturesOf = (name) =>
  (state.data?.fixtures || []).filter((fixture) => fixture.event_name === name);

function resultsOf(name) {
  const wanted = String(name || "").toLowerCase().trim();
  const record = eventRecord(name);
  return (state.data?.results || []).filter((item) => {
    if (record && item.event_id && item.event_id === record.id) return true;
    return String(item.name || "").toLowerCase().includes(wanted);
  });
}

function eventStats(name) {
  const now = new Date();
  const fixtures = fixturesOf(name);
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
    results: resultsOf(name),
  };
}

/* ------------------------------ rendering ---------------------------- */

const ICONS = {
  calendar:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>',
  flag:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V4M4 5h12l-2 4 2 4H4"/></svg>',
  cup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
};

function podiumHTML(result) {
  const rows = [
    { place: 1, team: teamName(result.first_team_id), label: "Champion" },
    { place: 2, team: teamName(result.second_team_id), label: "Runner-up" },
    { place: 3, team: teamName(result.third_team_id), label: "Third place" },
  ].filter((row) => row.team !== "—");
  if (!rows.length) return '<p class="evs-text">Winners will be published soon.</p>';
  return `<div class="podium-list">${rows
    .map(
      (row) => `<div class="podium-row is-${["first", "second", "third"][row.place - 1]}">
        <span class="podium-rank">${row.place === 1 ? ICONS.cup : row.place}</span>
        <span class="podium-team">${escapeHTML(row.team)}</span>
        <span class="podium-label">${row.label}</span>
      </div>`,
    )
    .join("")}</div>`;
}

function renderHero(name) {
  const hero = $("#evpHero");
  const { fixtures, live, finished, upcoming, results } = eventStats(name);
  const next = live[0] || upcoming[0];
  const image = posterFor(name);
  const days = [...new Set(fixtures.map(dayLabelFor).filter(Boolean))];
  const rounds = [...new Set(fixtures.map((fixture) => fixture.round).filter(Boolean))];
  const meta = eventRecord(name);
  const status = live.length
    ? "Live now"
    : results.length && !upcoming.length
      ? "Results published"
      : finished.length && !upcoming.length
        ? "Completed"
        : "Upcoming";

  const summary =
    meta?.description ||
    (fixtures.length || results.length
      ? `${fixtures.length} ${fixtures.length === 1 ? "match" : "matches"} · ${results.length} ${
          results.length === 1 ? "result" : "results"
        } published.`
      : "Schedule and results for this event will be added soon.");

  hero.innerHTML = `<article class="event-spotlight evp-spotlight">
      <div class="evs-poster"${image ? ` style="--evs-img:url('${escapeHTML(image)}')"` : ""}>
        <div class="evs-poster-top">
          <span class="evs-status${live.length ? " is-live" : ""}">${live.length ? '<i class="evs-dot"></i>' : ""}${escapeHTML(
            status,
          )}</span>
        </div>
        <div class="evs-poster-bottom">
          <span class="evs-poster-kicker">SMRITHI 2026</span>
          <h1 class="evs-poster-name">${escapeHTML(name)}</h1>
        </div>
      </div>
      <div class="evs-details">
        <div class="evs-details-top">
          <p class="evs-kicker">${escapeHTML(rounds.join(" · ") || "Event spotlight")}</p>
          <h2 class="evs-title">${escapeHTML(name)} championship</h2>
          <p class="evs-text">${escapeHTML(summary)}</p>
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
              days.length || meta?.event_date
                ? `<span class="evs-chip">${ICONS.calendar}${escapeHTML(days.join(", ") || meta.event_date)}</span>`
                : ""
            }
            ${meta?.venue ? `<span class="evs-chip">${ICONS.pin}${escapeHTML(meta.venue)}</span>` : ""}
            <span class="evs-chip">${ICONS.flag}${fixtures.length} ${fixtures.length === 1 ? "match" : "matches"}</span>
            <span class="evs-chip">${ICONS.cup}${results.length} ${results.length === 1 ? "result" : "results"}</span>
          </div>
        </div>
      </div>
    </article>`;
}

function renderResults(name) {
  const results = resultsOf(name);
  if (!results.length) {
    return `<div class="evp-empty"><strong>No results yet</strong><p>Results for ${escapeHTML(
      name,
    )} appear here after the event.</p></div>`;
  }
  return results
    .map(
      (result) => `<article class="evp-result">
        <div class="evp-result-head">
          <h3>${escapeHTML(result.name)}</h3>
          <span class="evp-result-tag">Final standings</span>
        </div>
        ${podiumHTML(result)}
        ${result.note ? `<p class="evp-note">${escapeHTML(result.note)}</p>` : ""}
      </article>`,
    )
    .join("");
}

function fixtureHTML(fixture) {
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
}

function renderSchedule(name) {
  const { live, finished, upcoming } = eventStats(name);
  const groups = [
    ["Live now", live],
    ["Up next", upcoming],
    ["Finished", finished],
  ].filter(([, rows]) => rows.length);
  if (!groups.length) {
    return `<div class="evp-empty"><strong>No matches yet</strong><p>The ${escapeHTML(
      name,
    )} schedule is not published yet.</p></div>`;
  }
  return groups
    .map(
      ([label, rows]) =>
        `<p class="evp-group-title">${label}</p>${rows.map(fixtureHTML).join("")}`,
    )
    .join("");
}

function renderPanel() {
  const panel = $("#evpPanel");
  panel.innerHTML =
    state.tab === "schedule" ? renderSchedule(state.name) : renderResults(state.name);
  document.querySelectorAll(".evp-tab").forEach((button) => {
    const active = button.dataset.tab === state.tab;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
}

function renderOthers(name) {
  const rest = sportNames().filter((item) => item !== name);
  const box = $("#evpOthers");
  const grid = $("#evpOtherGrid");
  if (!rest.length) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  grid.innerHTML = rest
    .map((item) => {
      const stats = eventStats(item);
      const thumb = posterFor(item);
      const meta = stats.live.length
        ? `${stats.live.length} live now`
        : stats.fixtures.length
          ? `${stats.fixtures.length} ${stats.fixtures.length === 1 ? "match" : "matches"}`
          : "To be announced";
      return `<a class="evp-other" href="/event/?name=${encodeURIComponent(item)}${previewSuffix()}">
          <span class="evp-other-thumb"${thumb ? ` style="background-image:url('${escapeHTML(thumb)}')"` : ""}>${
            thumb ? "" : escapeHTML(item.slice(0, 2).toUpperCase())
          }</span>
          <span class="evp-other-text">
            <span class="evp-other-name">${escapeHTML(item)}</span>
            <span class="evp-other-meta">${escapeHTML(meta)}</span>
          </span>
          <span class="evp-other-go" aria-hidden="true">&#8594;</span>
        </a>`;
    })
    .join("");
}

function previewSuffix() {
  return new URLSearchParams(window.location.search).get("preview") === "1" ? "&preview=1" : "";
}

/* The card that flew from the home page lands as this hero. */
function playMorph(name) {
  let stored = null;
  try {
    stored = JSON.parse(sessionStorage.getItem("smrithi-event-morph") || "null");
    sessionStorage.removeItem("smrithi-event-morph");
  } catch (error) {}
  if (!stored || stored.name !== name || Date.now() - (stored.at || 0) > 8000) return;
  const hero = $(".evp-spotlight");
  if (!hero) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) return;
  const rect = hero.getBoundingClientRect();
  const from = stored.rect || {};
  if (!from.width || !rect.width) return;
  const dx = from.left + from.width / 2 - (rect.left + rect.width / 2);
  const dy = from.top + from.height / 2 - (rect.top + rect.height / 2);
  const sx = from.width / rect.width;
  const sy = from.height / rect.height;
  hero.style.transformOrigin = "center center";
  hero.style.transition = "none";
  hero.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
  hero.style.opacity = "0.85";
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      hero.style.transition =
        "transform .5s cubic-bezier(.2,.8,.2,1), opacity .35s ease";
      hero.style.transform = "none";
      hero.style.opacity = "1";
    }),
  );
}

function renderChrome(settings, name) {
  const brand = settings.brand || {};
  const logo = brand.logoUrl || "/assets/smriti-logo.svg";
  const label = `${brand.name || "SMRITHI"}${brand.version ? ` ${brand.version}` : ""}`;
  const logoImg = $("#evpLogo");
  if (logoImg) logoImg.src = logo;
  $("#evpBrand").innerHTML = `${escapeHTML(brand.name || "SMRITHI")}<em>${escapeHTML(
    brand.version || "",
  )}</em>`;
  $("#evpCrumb").textContent = name;
  document.title = `${name} | ${label}`;
  const icon = settings.advanced?.faviconUrl;
  if (icon) {
    const link = document.querySelector('link[rel="icon"]') || document.createElement("link");
    link.rel = "icon";
    link.href = icon;
    document.head.appendChild(link);
  }
}

function showMissing(name) {
  $("#evpHero").innerHTML = `<div class="evp-empty evp-missing">
      <strong>${name ? `No event called “${escapeHTML(name)}”` : "Pick an event"}</strong>
      <p>Open the home page and tap a sport card, or use one of the links below.</p>
      <div class="evp-missing-links">${sportNames()
        .map(
          (item) =>
            `<a href="/event/?name=${encodeURIComponent(item)}${previewSuffix()}">${escapeHTML(item)}</a>`,
        )
        .join("")}</div>
    </div>`;
  $("#evpTabs").hidden = true;
  $("#evpPanel").innerHTML = "";
  $("#evpOthers").hidden = true;
  $("#evpCrumb").textContent = name || "Events";
  if (name) document.title = `${name} | Event`;
}

function initTabs() {
  $("#evpTabs").addEventListener("click", (event) => {
    const button = event.target.closest(".evp-tab");
    if (!button) return;
    state.tab = button.dataset.tab === "schedule" ? "schedule" : "results";
    renderPanel();
    history.replaceState(null, "", `#${state.tab}`);
  });
}

async function load() {
  const params = new URLSearchParams(window.location.search);
  const wanted = String(params.get("name") || "").trim();
  const preview = params.get("preview") === "1" ? "?preview=1" : "";
  state.tab = window.location.hash === "#schedule" ? "schedule" : "results";

  try {
    const response = await fetch(`/api/site${preview}`, {
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`API responded ${response.status}`);
    state.data = await response.json();
  } catch (error) {
    console.error("Could not load event", error);
    $("#evpHero").innerHTML =
      '<div class="evp-empty"><strong>Could not load this event</strong><p>Check your connection and refresh the page.</p></div>';
    return;
  }

  applyTheme(state.data.settings || {});
  const names = sportNames();
  const name =
    names.find((item) => item.toLowerCase() === wanted.toLowerCase()) || (wanted ? "" : names[0]);
  if (!name) {
    showMissing(wanted);
    return;
  }

  state.name = name;
  renderChrome(state.data.settings || {}, name);
  renderHero(name);
  $("#evpTabs").hidden = false;
  renderPanel();
  renderOthers(name);
  initTabs();
  playMorph(name);
}

document.addEventListener("DOMContentLoaded", load);
