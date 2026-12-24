import { SEED } from "./seed-data.js";

/* ------------------------------------------------------------------ *
 * SMRITHI site backend
 * Public API + password protected admin API.
 * Storage: Cloudflare D1 (data) and R2 (uploaded images).
 * ------------------------------------------------------------------ */

const JSON_CT = "application/json; charset=utf-8";
const SESSION_COOKIE = "torque_admin";
const SESSION_TTL = 60 * 60 * 24 * 7; // 7 days
const MAX_UPLOAD = 8 * 1024 * 1024;
const DEFAULT_PASSWORD = "smrithi2026";
const PBKDF2_ITERATIONS = 20000;

const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

const DEFAULT_SETTINGS = {
  brand: { name: "SMRITHI", version: "2026", logoUrl: "/assets/smriti-logo.svg" },
  hero: {
    title: "INTERCOLLEGIATE SPORTS FEST",
    subtitle: "KOTTAYAM, KERALA",
    location: "Main Campus Ground, Kottayam",
    ruleBookUrl: "",
    ruleBookLabel: "Rule Book",
    primaryCtaLabel: "View Leaderboard",
    primaryCtaTarget: "leaderboard",
    photoUrl: "",
    dates: [{ day: "20", month: "MAR" }],
  },
  ticker: { enabled: false, text: "" },
  banner: { enabled: true, label: "LIVE NOW" },
  sponsorsTitle: "OFFICIAL SPONSORS",
  map: {
    embedUrl: "",
    linkUrl: "",
    linkLabel: "View on Google Maps",
    directions: [
      {
        from: "Kottayam Railway Station",
        details: "About 3 km — auto or bus to the campus gate, 10 minutes. Example route: replace with your own.",
      },
      {
        from: "Kottayam KSRTC Bus Stand",
        details: "About 2.5 km — auto to the main gate, 8 minutes. Example route: replace with your own.",
      },
    ],
  },
  blueprintUrl: "",
  clubs: [
    { name: "Fuego Sports Club", logoUrl: "/assets/photo-placeholder.svg" },
    { name: "Mithra Students Union", logoUrl: "/assets/photo-placeholder.svg" },
  ],
  tribute: { title: "", text: "" },
  documents: {
    ruleBookUrl: "",
    ruleBookLabel: "Rule Book",
    brochureUrl: "",
    brochureLabel: "Brochure",
  },
  games: [
    {
      name: "Football",
      fee: "₹100 per player",
      prize: "₹10,000 for the winning team",
      link: "",
    },
  ],
  about: {
    kicker: "About the fest",
    heading: "One campus. Every sport. One day of it.",
    intro:
      "SMRITHI 2026 is an intercollegiate sports fest in Kottayam. This is example text — replace it, the numbers and the highlight list from the admin dashboard.",
    stats: [{ value: "1", label: "Day of sport" }],
    hostKicker: "About the host",
    hostTitle: "Kottayam, Kerala",
    hostParagraphs: [
      "One example paragraph about your college and the city — edit it from the admin dashboard.",
    ],
    highlightsTitle: "Campus Highlights",
    highlights: ["Main Ground"],
  },
  points: { first: 10, second: 5, third: 3 },
  theme: {
    accent: "#e50914",
    accentHover: "#f6121d",
    bg: "#000000",
    surface: "#141414",
    surface2: "#1c1c1c",
    line: "#262626",
    text: "#ffffff",
    muted: "#b3b3b3",
    nav: "#000000",
    footer: "#000000",
    backgroundUrl: "",
    backgroundRandom: true,
    defaultMode: "dark",
  },
  locations: [
    {
      event: "Volleyball",
      venue: "Indoor court, main campus",
      lat: "9.5916",
      lng: "76.5222",
      note: "",
    },
    {
      event: "Basketball",
      venue: "Outdoor court, main campus",
      lat: "9.5928",
      lng: "76.5234",
      note: "",
    },
    {
      event: "Football",
      venue: "Main ground",
      lat: "9.5905",
      lng: "76.5210",
      note: "",
    },
  ],
  footer: {
    tagline: "Intercollegiate Sports Fest 2026",
    copyright: "© 2026 SMRITHI. All rights reserved.",
    credits: "",
  },
  contacts: [
    { name: "Event Coordinator", role: "Convenor", phone: "+919000000000" },
    { name: "Student Coordinator", role: "Co-convenor", phone: "+919000000001" },
  ],
  socials: [
    { label: "Instagram", type: "instagram", url: "https://www.instagram.com/smriti.kottayam/" },
    { label: "WhatsApp", type: "whatsapp", url: "https://wa.me/919000000000" },
  ],
  home: {
    blocks: [
      { id: "hero", label: "Hero", enabled: true },
      { id: "events", label: "Event spotlight", enabled: true },
      { id: "map", label: "Map & blueprint", enabled: true },
      { id: "sponsors", label: "Sponsor carousel", enabled: true },
    ],
    align: "left",
    spacing: "normal",
    animations: true,
    showCountdown: true,
    countdownDate: "",
    countdownTime: "",
    countdownLabel: "",
  },
  look: {
    headingFont: "Outfit",
    bodyFont: "Inter",
    baseSize: 16,
    headingScale: 100,
    radius: 18,
    shadow: 24,
    gradient: true,
    buttonRadius: 999,
    buttonCase: "none",
    desktopScale: 100,
    mobileScale: 100,
  },
  carousel: { auto: true, interval: 4000, gap: 18, visible: 0, arrows: true, smooth: true, swipe: true },
  leaderboard: {
    visible: true,
    showLogos: true,
    showPodium: true,
    showMedals: true,
    maxRows: 50,
    position: "before",
  },
  nav: {
    items: [
      { id: "home", label: "Home", visible: true },
      { id: "schedule", label: "Events", visible: true },
      { id: "bracket", label: "Fixture Map", visible: true },
      { id: "teams", label: "Venue Map", visible: true },
      { id: "locations", label: "Locations", visible: true },
      { id: "leaderboard", label: "Leaderboard", visible: true },
      { id: "results", label: "Results", visible: true },
      { id: "gallery", label: "Gallery", visible: true },
      { id: "committee", label: "Committee", visible: true },
      { id: "sponsors", label: "Sponsors", visible: true },
      { id: "about", label: "About Us", visible: true },
    ],
    footerLinks: ["home", "teams", "about", "schedule", "leaderboard", "results", "locations"],
  },
  advanced: {
    title: "",
    description: "",
    faviconUrl: "",
    defaultImage: "",
    announcement: { enabled: false, text: "" },
    maintenance: { enabled: false, message: "SMRITHI is being updated. Please come back soon." },
    loading: { enabled: false, text: "" },
  },
};

const SETTINGS_SECTIONS = Object.keys(DEFAULT_SETTINGS);

const TABLES = {
  teams: {
    cols: ["name", "short_name", "logo_url", "sort_order"],
    required: ["name"],
    order: "name COLLATE NOCASE",
    slugFrom: "name",
  },
  events: {
    cols: [
      "name",
      "description",
      "category",
      "poster_url",
      "event_date",
      "event_time",
      "venue",
      "status",
      "visible",
      "sort_order",
    ],
    required: ["name"],
    order: "sort_order ASC, name COLLATE NOCASE",
    slugFrom: "name",
  },
  days: {
    cols: ["label", "date", "highlight", "sort_order"],
    required: ["label"],
    order: "sort_order ASC, label COLLATE NOCASE",
  },
  fixtures: {
    cols: [
      "day_id",
      "event_id",
      "event_name",
      "category",
      "team_one_id",
      "team_one_name",
      "team_two_id",
      "team_two_name",
      "round",
      "pool_name",
      "match_no",
      "next_match_id",
      "next_slot",
      "time",
      "status",
      "winner",
      "loser_name",
      "score",
      "score_detail",
      "score_round",
      "live_link",
      "sort_order",
    ],
    required: [],
    order: "sort_order ASC, id ASC",
  },
  pools: {
    cols: ["event_name", "team_id", "team_name", "pool_name", "sort_order"],
    required: ["event_name"],
    order: "sort_order ASC, id ASC",
  },
  results: {
    cols: [
      "event_id",
      "name",
      "category",
      "first_team_id",
      "second_team_id",
      "third_team_id",
      "visible",
      "note",
    ],
    required: ["name"],
    order: "name COLLATE NOCASE",
  },
  champions: {
    cols: [
      "event_name",
      "category",
      "champion_team_id",
      "runner_team_id",
      "note",
      "visible",
      "sort_order",
    ],
    required: ["event_name", "champion_team_id"],
    order: "sort_order ASC, id ASC",
  },
  winners: {
    cols: [
      "event_name",
      "category",
      "award",
      "winner_name",
      "team_id",
      "photo_url",
      "jersey",
      "description",
      "match_ref",
      "visible",
      "sort_order",
    ],
    required: ["award", "winner_name"],
    order: "sort_order ASC, id ASC",
  },
  sponsors: {
    cols: ["name", "category", "logo_url", "link", "visible", "sort_order"],
    required: ["logo_url"],
    order: "sort_order ASC, id ASC",
  },
  gallery: {
    cols: ["url", "caption", "group_name", "visible", "featured", "sort_order"],
    required: ["url"],
    order: "sort_order ASC, created_at DESC",
  },
};

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, short_name TEXT, logo_url TEXT, created_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS days (
      id TEXT PRIMARY KEY, label TEXT NOT NULL, date TEXT, highlight TEXT, sort_order INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS fixtures (
      id TEXT PRIMARY KEY, day_id TEXT, event_id TEXT, event_name TEXT,
      team_one_id TEXT, team_one_name TEXT, team_two_id TEXT, team_two_name TEXT,
      round TEXT, time TEXT, status TEXT NOT NULL DEFAULT 'upcoming', winner TEXT,
      score TEXT, score_round TEXT, live_link TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS pools (
      id TEXT PRIMARY KEY, event_name TEXT, team_id TEXT, team_name TEXT, pool_name TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS results (
      id TEXT PRIMARY KEY, event_id TEXT, name TEXT NOT NULL,
      first_team_id TEXT, second_team_id TEXT, third_team_id TEXT, note TEXT,
      created_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS sponsors (
      id TEXT PRIMARY KEY, name TEXT, logo_url TEXT NOT NULL, link TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS gallery (
      id TEXT PRIMARY KEY, url TEXT NOT NULL, caption TEXT, group_name TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS champions (
      id TEXT PRIMARY KEY, event_name TEXT NOT NULL, category TEXT,
      champion_team_id TEXT, runner_team_id TEXT, note TEXT,
      visible INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS winners (
      id TEXT PRIMARY KEY, event_name TEXT, category TEXT, award TEXT NOT NULL,
      winner_name TEXT NOT NULL, team_id TEXT, photo_url TEXT, jersey TEXT,
      description TEXT, match_ref TEXT, visible INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, detail TEXT, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_fixtures_day ON fixtures (day_id)`,
  `CREATE INDEX IF NOT EXISTS idx_results_event ON results (event_id)`,
];

/* ----------------------------- helpers ----------------------------- */

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": JSON_CT, "cache-control": "no-store", ...headers },
  });

const bad = (message, status = 400) => json({ error: message }, status);

const now = () => Date.now();

const str = (value, max = 2000) =>
  typeof value === "string" ? value.trim().slice(0, max) : value == null ? "" : String(value).slice(0, max);

function bytesToB64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function b64ToBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function safeEqual(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    out[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return out;
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

async function runBatch(db, statements, size = 40) {
  for (let i = 0; i < statements.length; i += size) {
    await db.batch(statements.slice(i, i + size));
  }
}

/* ----------------------------- database ---------------------------- */

let initPromise = null;

/* Short-lived in-memory caches. They cut the database work on every page view.
   Any admin change clears them, so new data still shows at once. */
const SITE_CACHE_MS = 10000;
const MAINT_CACHE_MS = 20000;
let siteCache = null; // { at, payload }
let sitePending = null;
let maintCache = null; // { at, enabled, message, name }

function invalidateSiteCache() {
  siteCache = null;
  sitePending = null;
  maintCache = null;
}

async function cachedSite(env) {
  if (siteCache && now() - siteCache.at < SITE_CACHE_MS) return siteCache.payload;
  if (!sitePending) {
    sitePending = buildSite(env)
      .then((payload) => {
        siteCache = { at: now(), payload };
        return payload;
      })
      .finally(() => {
        sitePending = null;
      });
  }
  return sitePending;
}

function ready(env) {
  if (!initPromise) {
    initPromise = initDatabase(env).catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

async function initDatabase(env) {
  await env.DB.batch(SCHEMA.map((sql) => env.DB.prepare(sql)));
  // Older installations predate these columns; add them once, ignore if present.
  // Adding a column never touches existing rows, so no data is lost.
  const extraColumns = [
    "ALTER TABLE days ADD COLUMN highlight TEXT",
    "ALTER TABLE events ADD COLUMN description TEXT",
    "ALTER TABLE events ADD COLUMN category TEXT",
    "ALTER TABLE events ADD COLUMN poster_url TEXT",
    "ALTER TABLE events ADD COLUMN event_date TEXT",
    "ALTER TABLE events ADD COLUMN event_time TEXT",
    "ALTER TABLE events ADD COLUMN venue TEXT",
    "ALTER TABLE events ADD COLUMN status TEXT",
    "ALTER TABLE events ADD COLUMN visible INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE events ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE sponsors ADD COLUMN category TEXT",
    "ALTER TABLE sponsors ADD COLUMN visible INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE gallery ADD COLUMN visible INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE gallery ADD COLUMN featured INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE teams ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE fixtures ADD COLUMN category TEXT",
    "ALTER TABLE fixtures ADD COLUMN score_detail TEXT",
    "ALTER TABLE fixtures ADD COLUMN finished_at INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE fixtures ADD COLUMN pool_name TEXT",
    "ALTER TABLE fixtures ADD COLUMN match_no INTEGER",
    "ALTER TABLE fixtures ADD COLUMN next_match_id TEXT",
    "ALTER TABLE fixtures ADD COLUMN next_slot INTEGER",
    "ALTER TABLE fixtures ADD COLUMN loser_name TEXT",
    "ALTER TABLE results ADD COLUMN category TEXT",
    "ALTER TABLE results ADD COLUMN visible INTEGER NOT NULL DEFAULT 1",
  ];
  for (const sql of extraColumns) {
    try {
      await env.DB.prepare(sql).run();
    } catch {
      /* column already exists */
    }
  }
  const existing = await env.DB.prepare("SELECT COUNT(*) AS n FROM settings").first();
  if (!existing || Number(existing.n) > 0) return;

  const statements = [
    env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)").bind(
      "site",
      JSON.stringify(DEFAULT_SETTINGS),
    ),
    env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)").bind(
      "admin.password",
      await hashPassword(env.ADMIN_PASSWORD || DEFAULT_PASSWORD),
    ),
    env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)").bind(
      "auth.secret",
      bytesToB64(crypto.getRandomValues(new Uint8Array(32))),
    ),
  ];

  for (const team of SEED.teams) {
    statements.push(
      env.DB.prepare(
        "INSERT OR IGNORE INTO teams (id, name, short_name, logo_url, created_at) VALUES (?, ?, '', '', ?)",
      ).bind(team.id, team.name, now()),
    );
  }
  for (const event of SEED.events) {
    statements.push(
      env.DB.prepare("INSERT OR IGNORE INTO events (id, name, created_at) VALUES (?, ?, ?)").bind(
        event.id,
        event.name,
        now(),
      ),
    );
  }
  for (const day of SEED.days) {
    statements.push(
      env.DB.prepare(
        "INSERT OR IGNORE INTO days (id, label, date, highlight, sort_order) VALUES (?, ?, '', ?, ?)",
      ).bind(day.id, day.label, day.highlight || "", day.sort_order),
    );
  }
  for (const fixture of SEED.fixtures) {
    statements.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO fixtures (
          id, day_id, event_id, event_name, team_one_id, team_one_name, team_two_id, team_two_name,
          round, time, status, winner, score, score_round, live_link, sort_order, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        fixture.id,
        fixture.day_id,
        fixture.event_id,
        fixture.event_name,
        fixture.team_one_id,
        fixture.team_one_name,
        fixture.team_two_id,
        fixture.team_two_name,
        fixture.round,
        fixture.time,
        fixture.status,
        fixture.winner,
        fixture.score,
        fixture.score_round,
        fixture.live_link,
        fixture.sort_order,
        now(),
      ),
    );
  }
  for (const result of SEED.results) {
    statements.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO results (id, event_id, name, first_team_id, second_team_id, third_team_id, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, '', ?)`,
      ).bind(
        result.id,
        result.event_id,
        result.name,
        result.first_team_id,
        result.second_team_id,
        result.third_team_id,
        now(),
      ),
    );
  }

  for (const sponsor of SEED.sponsors) {
    statements.push(
      env.DB.prepare(
        "INSERT OR IGNORE INTO sponsors (id, name, logo_url, link, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(sponsor.id, sponsor.name, sponsor.logo_url, sponsor.link, sponsor.sort_order, now()),
    );
  }
  for (const item of SEED.gallery) {
    statements.push(
      env.DB.prepare(
        "INSERT OR IGNORE INTO gallery (id, url, caption, group_name, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(item.id, item.url, item.caption, item.group_name, item.sort_order, now()),
    );
  }

  await runBatch(env.DB, statements);
}

async function getSetting(env, key) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first();
  if (!row) return null;
  try {
    return JSON.parse(row.value);
  } catch {
    return row.value;
  }
}

async function putSetting(env, key, value) {
  await env.DB.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  )
    .bind(key, JSON.stringify(value))
    .run();
}

function mergeSettings(base, patch) {
  const out = { ...base };
  for (const key of SETTINGS_SECTIONS) {
    if (!(key in patch)) continue;
    const incoming = patch[key];
    const current = out[key];
    if (Array.isArray(incoming)) {
      out[key] = incoming;
    } else if (incoming && typeof incoming === "object" && current && typeof current === "object") {
      out[key] = { ...current, ...incoming };
    } else if (incoming !== undefined) {
      out[key] = incoming;
    }
  }
  return out;
}

function asNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normaliseSettings(settings) {
  const out = { ...settings };
  out.brand = {
    name: str(out.brand?.name, 40) || DEFAULT_SETTINGS.brand.name,
    version: str(out.brand?.version, 20),
    logoUrl: str(out.brand?.logoUrl, 500),
  };
  const colour = (value, fallback) => {
    const text = str(value, 20);
    return /^#[0-9a-fA-F]{6}$/.test(text) ? text : fallback;
  };
  const themeDefault = DEFAULT_SETTINGS.theme;
  out.theme = {
    accent: colour(out.theme?.accent, themeDefault.accent),
    accentHover: colour(out.theme?.accentHover, themeDefault.accentHover),
    bg: colour(out.theme?.bg, themeDefault.bg),
    surface: colour(out.theme?.surface, themeDefault.surface),
    surface2: colour(out.theme?.surface2, themeDefault.surface2),
    line: colour(out.theme?.line, themeDefault.line),
    text: colour(out.theme?.text, themeDefault.text),
    muted: colour(out.theme?.muted, themeDefault.muted),
    nav: colour(out.theme?.nav, themeDefault.nav),
    footer: colour(out.theme?.footer, themeDefault.footer),
    backgroundUrl: str(out.theme?.backgroundUrl, 500),
    backgroundRandom: out.theme?.backgroundRandom !== false,
    defaultMode: out.theme?.defaultMode === "light" ? "light" : "dark",
  };
  out.locations = Array.isArray(out.locations)
    ? out.locations
        .slice(0, 20)
        .map((row) => ({
          event: str(row?.event, 80),
          venue: str(row?.venue, 140),
          lat: str(row?.lat, 20),
          lng: str(row?.lng, 20),
          note: str(row?.note, 200),
        }))
        .filter((row) => row.event || row.venue)
    : [];
  out.points = {
    first: Math.max(0, asNumber(out.points?.first, 10)),
    second: Math.max(0, asNumber(out.points?.second, 5)),
    third: Math.max(0, asNumber(out.points?.third, 3)),
  };
  out.hero = {
    ...DEFAULT_SETTINGS.hero,
    ...(out.hero || {}),
    dates: Array.isArray(out.hero?.dates)
      ? out.hero.dates
          .slice(0, 14)
          .map((d) => ({ day: str(d?.day, 8), month: str(d?.month, 8).toUpperCase() }))
          .filter((d) => d.day || d.month)
      : [],
  };
  out.about = { ...DEFAULT_SETTINGS.about, ...(out.about || {}) };
  out.about.stats = Array.isArray(out.about.stats) ? out.about.stats.slice(0, 6) : [];
  out.about.highlights = Array.isArray(out.about.highlights) ? out.about.highlights.slice(0, 40) : [];
  out.about.hostParagraphs = Array.isArray(out.about.hostParagraphs)
    ? out.about.hostParagraphs.slice(0, 10)
    : [];
  out.contacts = Array.isArray(out.contacts) ? out.contacts.slice(0, 20) : [];
  out.socials = Array.isArray(out.socials) ? out.socials.slice(0, 10) : [];
  out.ticker = { ...DEFAULT_SETTINGS.ticker, ...(out.ticker || {}) };
  out.banner = {
    enabled: out.banner?.enabled !== false,
    label: str(out.banner?.label, 30) || DEFAULT_SETTINGS.banner.label,
  };
  out.map = {
    ...DEFAULT_SETTINGS.map,
    ...(out.map || {}),
    directions: Array.isArray(out.map?.directions)
      ? out.map.directions
          .slice(0, 10)
          .map((row) => ({ from: str(row?.from, 120), details: str(row?.details, 300) }))
          .filter((row) => row.from || row.details)
      : [],
  };
  out.clubs = Array.isArray(out.clubs)
    ? out.clubs
        .slice(0, 8)
        .map((club) => ({ name: str(club?.name, 80), logoUrl: str(club?.logoUrl, 500) }))
        .filter((club) => club.name)
    : [];
  out.games = Array.isArray(out.games)
    ? out.games
        .slice(0, 40)
        .map((game) => ({
          name: str(game?.name, 80),
          fee: str(game?.fee, 160),
          prize: str(game?.prize, 200),
          link: str(game?.link, 500),
        }))
        .filter((game) => game.name)
    : [];
  out.tribute = { title: str(out.tribute?.title, 140), text: str(out.tribute?.text, 1600) };
  out.documents = {
    ruleBookUrl: str(out.documents?.ruleBookUrl, 500),
    ruleBookLabel: str(out.documents?.ruleBookLabel, 40),
    brochureUrl: str(out.documents?.brochureUrl, 500),
    brochureLabel: str(out.documents?.brochureLabel, 40),
  };
  out.footer = { ...DEFAULT_SETTINGS.footer, ...(out.footer || {}) };

  const bool = (value, fallback) =>
    value === undefined || value === null
      ? fallback
      : !(value === false || value === "false" || value === 0 || value === "0" || value === "off");
  const range = (value, fallback, min, max) => Math.min(max, Math.max(min, asNumber(value, fallback)));
  const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
  const fontName = (value, fallback) => {
    const text = str(value, 40);
    return /^[A-Za-z0-9 ]{2,40}$/.test(text) ? text : fallback;
  };

  const homeDefaults = DEFAULT_SETTINGS.home;
  const home = { ...homeDefaults, ...(out.home || {}) };
  home.blocks =
    Array.isArray(home.blocks) && home.blocks.length
      ? home.blocks
          .slice(0, 12)
          .map((block) => ({ id: str(block?.id, 30), label: str(block?.label, 40), enabled: bool(block?.enabled, true) }))
          .filter((block) => block.id)
      : homeDefaults.blocks;
  home.align = oneOf(home.align, ["left", "center"], homeDefaults.align);
  home.spacing = oneOf(home.spacing, ["compact", "normal", "roomy"], homeDefaults.spacing);
  home.animations = bool(home.animations, true);
  home.showCountdown = bool(home.showCountdown, true);
  home.countdownDate = str(home.countdownDate, 40);
  home.countdownTime = str(home.countdownTime, 20);
  home.countdownLabel = str(home.countdownLabel, 60);
  out.home = home;

  const look = { ...DEFAULT_SETTINGS.look, ...(out.look || {}) };
  look.headingFont = fontName(look.headingFont, DEFAULT_SETTINGS.look.headingFont);
  look.bodyFont = fontName(look.bodyFont, DEFAULT_SETTINGS.look.bodyFont);
  look.baseSize = range(look.baseSize, 16, 12, 22);
  look.headingScale = range(look.headingScale, 100, 70, 150);
  look.radius = range(look.radius, 18, 0, 40);
  look.shadow = range(look.shadow, 24, 0, 60);
  look.buttonRadius = range(look.buttonRadius, 999, 0, 999);
  look.desktopScale = range(look.desktopScale, 100, 80, 120);
  look.mobileScale = range(look.mobileScale, 100, 80, 120);
  look.gradient = bool(look.gradient, true);
  look.buttonCase = oneOf(look.buttonCase, ["none", "upper", "lower"], "none");
  out.look = look;

  const carousel = { ...DEFAULT_SETTINGS.carousel, ...(out.carousel || {}) };
  carousel.auto = bool(carousel.auto, true);
  carousel.arrows = bool(carousel.arrows, true);
  carousel.smooth = bool(carousel.smooth, true);
  carousel.swipe = bool(carousel.swipe, true);
  carousel.interval = range(carousel.interval, 4000, 1500, 20000);
  carousel.gap = range(carousel.gap, 18, 0, 60);
  carousel.visible = range(carousel.visible, 0, 0, 8);
  out.carousel = carousel;

  const board = { ...DEFAULT_SETTINGS.leaderboard, ...(out.leaderboard || {}) };
  board.visible = bool(board.visible, true);
  board.showLogos = bool(board.showLogos, true);
  board.showPodium = bool(board.showPodium, true);
  board.showMedals = bool(board.showMedals, true);
  board.maxRows = range(board.maxRows, 50, 0, 200);
  board.position = oneOf(board.position, ["before", "after"], "before");
  out.leaderboard = board;

  const SECTION_IDS = [
    "home",
    "schedule",
    "bracket",
    "teams",
    "locations",
    "leaderboard",
    "results",
    "gallery",
    "committee",
    "sponsors",
    "about",
  ];
  const defaultsById = new Map(DEFAULT_SETTINGS.nav.items.map((item) => [item.id, item]));
  const nav = { ...DEFAULT_SETTINGS.nav, ...(out.nav || {}) };
  nav.items =
    Array.isArray(nav.items) && nav.items.length
      ? nav.items
          .slice(0, 20)
          .filter((item) => SECTION_IDS.includes(item?.id))
          .map((item) => ({
            id: item.id,
            label: str(item.label, 30) || defaultsById.get(item.id)?.label || item.id,
            visible: bool(item.visible, true),
          }))
      : DEFAULT_SETTINGS.nav.items;
  nav.footerLinks = Array.isArray(nav.footerLinks)
    ? nav.footerLinks.filter((id) => SECTION_IDS.includes(id)).slice(0, 12)
    : DEFAULT_SETTINGS.nav.footerLinks;
  out.nav = nav;

  const adv = { ...DEFAULT_SETTINGS.advanced, ...(out.advanced || {}) };
  adv.title = str(adv.title, 90);
  adv.description = str(adv.description, 300);
  adv.faviconUrl = str(adv.faviconUrl, 500);
  adv.defaultImage = str(adv.defaultImage, 500);
  adv.announcement = {
    enabled: bool(adv.announcement?.enabled, false),
    text: str(adv.announcement?.text, 200),
  };
  adv.maintenance = {
    enabled: bool(adv.maintenance?.enabled, false),
    message: str(adv.maintenance?.message, 300),
  };
  adv.loading = { enabled: bool(adv.loading?.enabled, false), text: str(adv.loading?.text, 80) };
  out.advanced = adv;

  return out;
}

/* ------------------------------ auth ------------------------------- */

async function hashPassword(password, saltB64, iterations = PBKDF2_ITERATIONS) {
  const salt = saltB64 ? b64ToBytes(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    256,
  );
  return `pbkdf2$${iterations}$${bytesToB64(salt)}$${bytesToB64(new Uint8Array(bits))}`;
}

async function verifyPassword(env, password) {
  if (env.ADMIN_PASSWORD) return safeEqual(password, env.ADMIN_PASSWORD);
  const stored = await getSetting(env, "admin.password");
  if (typeof stored !== "string") return false;
  const [algo, iterations, salt] = stored.split("$");
  if (algo !== "pbkdf2") return false;
  const candidate = await hashPassword(password, salt, Number(iterations) || PBKDF2_ITERATIONS);
  return safeEqual(candidate, stored);
}

async function signSession(env, exp) {
  const secret = await getSetting(env, "auth.secret");
  const payload = `v1.${exp}`;
  const key = await crypto.subtle.importKey(
    "raw",
    b64ToBytes(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return `${payload}.${bytesToB64(new Uint8Array(signature)).replace(/=+$/, "")}`;
}

async function hasValidSession(env, request) {
  const token = parseCookies(request.headers.get("cookie"))[SESSION_COOKIE];
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const payload = `${parts[0]}.${parts[1]}`;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < now() / 1000) return false;
  const expected = await signSession(env, parts[1]);
  return safeEqual(expected, token);
}

function sessionCookie(request, token, maxAge) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function originAllowed(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

async function requireAdmin(env, request) {
  if (!originAllowed(request)) return bad("Cross-origin request blocked", 403);
  if (!(await hasValidSession(env, request))) return bad("Not authenticated", 401);
  if (request.method !== "GET" && request.headers.get("x-requested-with") !== "torque-admin") {
    return bad("Missing request header", 400);
  }
  return null;
}

/* ----------------------------- activity ---------------------------- */

async function logActivity(env, action, detail) {
  await env.DB.prepare("INSERT INTO activity (action, detail, created_at) VALUES (?, ?, ?)")
    .bind(action, str(detail, 300), now())
    .run();
  await env.DB.prepare(
    "DELETE FROM activity WHERE id NOT IN (SELECT id FROM activity ORDER BY id DESC LIMIT 120)",
  )
    .run();
}

/* --------------------------- public payload ------------------------ */

/* One source of truth for the leaderboard and the medal tally.
   Published event podiums count 1st/2nd/3rd, published sport champions
   count champion/runner-up, and finished matches with a winner count the
   winner as 1st and the other team as 2nd. One event and category is
   counted once, so a declared podium or champion replaces its match wins. */

const standingsText = (value) => (value == null ? "" : String(value).trim());

function standingsBase(name) {
  return standingsText(name)
    .replace(/\b(women'?s?|ladies|men'?s?|gents)\b/gi, "")
    .replace(/[\s|·/,-]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function standingsCategory(row) {
  const declared = standingsText(row?.category).toLowerCase();
  if (declared === "women" || declared === "men") return declared === "women" ? "Women" : "Men";
  const text = `${declared} ${row?.round || ""} ${row?.event_name || ""} ${row?.name || ""}`.toLowerCase();
  if (/women|ladies|female/.test(text)) return "Women";
  if (/\bmen\b|gents|male/.test(text)) return "Men";
  return "";
}

const standingsKey = (row) =>
  `${standingsBase(row?.event_name || row?.name).toLowerCase()}|${standingsCategory(row)}`;

async function buildSite(env, overrideSettings = null) {
  const [settingsRow, teamsRes, eventsRes, daysRes, fixturesRes, resultsRes, sponsorsRes, galleryRes, poolsRes, championsRes, winnersRes] =
    await Promise.all([
      getSetting(env, "site"),
      env.DB.prepare("SELECT * FROM teams ORDER BY name COLLATE NOCASE").all(),
      env.DB.prepare("SELECT * FROM events ORDER BY sort_order ASC, name COLLATE NOCASE").all(),
      env.DB.prepare("SELECT * FROM days ORDER BY sort_order ASC, label COLLATE NOCASE").all(),
      env.DB.prepare("SELECT * FROM fixtures ORDER BY sort_order ASC, id ASC").all(),
      env.DB.prepare("SELECT * FROM results ORDER BY name COLLATE NOCASE").all(),
      env.DB.prepare("SELECT * FROM sponsors ORDER BY sort_order ASC, id ASC").all(),
      env.DB.prepare("SELECT * FROM gallery ORDER BY sort_order ASC, created_at DESC").all(),
      env.DB.prepare("SELECT * FROM pools ORDER BY sort_order ASC, id ASC").all(),
      env.DB.prepare("SELECT * FROM champions ORDER BY sort_order ASC, id ASC").all(),
      env.DB.prepare("SELECT * FROM winners ORDER BY sort_order ASC, id ASC").all(),
    ]);

  const settings = normaliseSettings(
    mergeSettings(DEFAULT_SETTINGS, overrideSettings || settingsRow || {}),
  );
  const teams = teamsRes.results || [];
  const results = resultsRes.results || [];
  const fixtures = fixturesRes.results || [];
  const champions = championsRes.results || [];
  const points = settings.points;

  const table = new Map();
  const teamById = new Map();
  const teamByText = new Map();
  const norm = (value) => standingsText(value).toLowerCase();
  for (const team of teams) {
    table.set(team.id, { teamId: team.id, name: team.name, first: 0, second: 0, third: 0, points: 0 });
    teamById.set(team.id, team);
    for (const label of [team.name, team.short_name]) {
      if (norm(label)) teamByText.set(norm(label), team);
    }
  }
  const teamOf = (value) => {
    const text = standingsText(value);
    if (!text) return null;
    return teamById.get(text) || teamByText.get(text.toLowerCase()) || null;
  };
  const award = (team, place) => {
    const entry = team && table.get(team.id);
    if (entry) entry[place] += 1;
  };

  // 1. Published event podiums: 1st, 2nd and 3rd place.
  const settled = new Set();
  const openBase = new Set();
  for (const result of results) {
    if (Number(result.visible ?? 1) === 0) continue;
    settled.add(standingsKey(result));
    if (!standingsCategory(result)) openBase.add(standingsBase(result.name).toLowerCase());
    award(teamOf(result.first_team_id), "first");
    award(teamOf(result.second_team_id), "second");
    award(teamOf(result.third_team_id), "third");
  }

  // 2. Published sport champions: champion and runner-up.
  for (const row of champions) {
    if (Number(row.visible ?? 1) === 0) continue;
    const key = standingsKey(row);
    if (settled.has(key)) continue;
    settled.add(key);
    if (!standingsCategory(row)) openBase.add(standingsBase(row.event_name).toLowerCase());
    award(teamOf(row.champion_team_id), "first");
    award(teamOf(row.runner_team_id), "second");
  }

  // 3. Finished matches: the winner is 1st, the other team is 2nd.
  for (const fixture of fixtures) {
    if (standingsText(fixture.status).toLowerCase() !== "finished") continue;
    const key = standingsKey(fixture);
    if (settled.has(key) || openBase.has(standingsBase(fixture.event_name).toLowerCase())) continue;
    const wanted = norm(fixture.winner);
    if (!wanted) continue;
    const sides = [
      {
        team: teamOf(fixture.team_one_id) || teamOf(fixture.team_one_name),
        name: norm(fixture.team_one_name),
      },
      {
        team: teamOf(fixture.team_two_id) || teamOf(fixture.team_two_name),
        name: norm(fixture.team_two_name),
      },
    ];
    const hits = (side) => {
      if (!side.team && !side.name) return false;
      if (wanted === side.name) return true;
      if (
        side.team &&
        (norm(side.team.name) === wanted ||
          norm(side.team.short_name) === wanted ||
          String(side.team.id).toLowerCase() === wanted)
      ) {
        return true;
      }
      return Boolean(side.name && (side.name.includes(wanted) || wanted.includes(side.name)));
    };
    const winnerSide = sides.find(hits);
    if (!winnerSide) continue;
    const loserSide = sides.find((side) => side !== winnerSide);
    award(winnerSide.team, "first");
    award(loserSide?.team, "second");
  }

  for (const entry of table.values()) {
    entry.points =
      entry.first * points.first + entry.second * points.second + entry.third * points.third;
  }
  const leaderboard = [...table.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.first - a.first ||
      b.second - a.second ||
      a.name.localeCompare(b.name),
  );

  return {
    settings,
    teams,
    events: eventsRes.results || [],
    days: daysRes.results || [],
    fixtures,
    results,
    sponsors: sponsorsRes.results || [],
    gallery: galleryRes.results || [],
    pools: poolsRes.results || [],
    champions,
    winners: winnersRes.results || [],
    leaderboard,
    generatedAt: now(),
  };
}

/* ----------------------------- routing ----------------------------- */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (path.startsWith("/api/")) {
        await ready(env);
        if (path.startsWith("/api/admin/") && request.method !== "GET") invalidateSiteCache();
        return await handleApi(request, env, url);
      }
      if (path.startsWith("/media/")) {
        return await serveMedia(request, env, url);
      }
      if (path === "/" || path === "/index.html") {
        const closed = await maintenancePage(env, request, url);
        if (closed) return closed;
      }
      // /admin is resolved to admin.html by the assets layer (HTML handling),
      // so it must not be redirected here or the two rules fight each other.
      const response = await env.ASSETS.fetch(request);
      return withSecurityHeaders(response, path, url);
    } catch (error) {
      console.error("Request failed", path, error);
      return json({ error: "Something went wrong. Please retry." }, 500);
    }
  },
};

/* A closed site shows a short notice instead of the page. Admins keep access
   so they can switch maintenance mode off again. */
async function maintenancePage(env, request, url) {
  if (url.searchParams.get("preview") === "1") return null;
  try {
    let maint = maintCache && now() - maintCache.at < MAINT_CACHE_MS ? maintCache : null;
    if (!maint) {
      await ready(env);
      const site = normaliseSettings(
        mergeSettings(DEFAULT_SETTINGS, (await getSetting(env, "site")) || {}),
      );
      maint = {
        at: now(),
        enabled: Boolean(site.advanced.maintenance.enabled),
        message: site.advanced.maintenance.message || "We will be back soon.",
        name: `${site.brand.name || "SMRITHI"} ${site.brand.version || ""}`.trim(),
      };
      maintCache = maint;
    }
    if (!maint.enabled) return null;
    if (await hasValidSession(env, request)) return null;
    const message = maint.message;
    const name = maint.name;
    return new Response(
      `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b0d;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px}strong{display:block;font-size:13px;letter-spacing:3px;color:#8b8b93;margin-bottom:12px}h1{font-size:26px;margin:0 0 10px}p{color:#a9a9b2;max-width:520px;line-height:1.6;margin:0 auto}</style></head><body><div><strong>${name}</strong><h1>We are updating the site</h1><p>${message.replace(/[<>]/g, "")}</p></div></body></html>`,
      { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
    );
  } catch {
    return null;
  }
}

function withSecurityHeaders(response, path, url) {
  const headers = new Headers(response.headers);
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "strict-origin-when-cross-origin");
  // Let the browser keep images, and versioned CSS/JS, for longer.
  if (path.startsWith("/assets/")) {
    headers.set("cache-control", "public, max-age=604800");
  } else if (
    (path.endsWith(".css") || path.endsWith(".js")) &&
    url &&
    url.searchParams.has("v")
  ) {
    headers.set("cache-control", "public, max-age=31536000, immutable");
  }
  if (path.endsWith(".html") || path === "/") {
    headers.set("x-frame-options", "SAMEORIGIN");
  }
  return new Response(response.body, { status: response.status, headers });
}

async function handleApi(request, env, url) {
  const path = url.pathname;
  const method = request.method;

  if (path === "/api/site" && method === "GET") {
    // Admins can look at unpublished changes with ?preview=1.
    let override = null;
    if (url.searchParams.get("preview") === "1" && (await hasValidSession(env, request))) {
      override = await getSetting(env, "site.draft");
    }
    if (override && typeof override === "object") {
      return json(await buildSite(env, override));
    }
    return json(await cachedSite(env));
  }

  if (path === "/api/admin/login" && method === "POST") {
    return handleLogin(request, env);
  }

  if (!path.startsWith("/api/admin/")) {
    return bad("Not found", 404);
  }

  if (path === "/api/admin/logout" && method === "POST") {
    return json({ ok: true }, 200, { "set-cookie": sessionCookie(request, "", 0) });
  }

  const denied = await requireAdmin(env, request);
  if (denied) return denied;

  if (path === "/api/admin/session" && method === "GET") {
    return json({
      authenticated: true,
      passwordManagedBySecret: Boolean(env.ADMIN_PASSWORD),
      usingDefaultPassword: !env.ADMIN_PASSWORD && (await verifyPassword(env, DEFAULT_PASSWORD)),
    });
  }

  if (path === "/api/admin/data" && method === "GET") {
    const data = await buildSite(env);
    const activity = await env.DB.prepare(
      "SELECT id, action, detail, created_at FROM activity ORDER BY id DESC LIMIT 25",
    ).all();
    const draftRow = await getSetting(env, "site.draft");
    return json({
      ...data,
      draft:
        draftRow && typeof draftRow === "object"
          ? normaliseSettings(mergeSettings(DEFAULT_SETTINGS, draftRow))
          : null,
      dirty: Boolean(draftRow && typeof draftRow === "object"),
      activity: activity.results || [],
      passwordManagedBySecret: Boolean(env.ADMIN_PASSWORD),
      usingDefaultPassword: !env.ADMIN_PASSWORD && (await verifyPassword(env, DEFAULT_PASSWORD)),
    });
  }

  if (path === "/api/admin/reset-sports" && method === "POST") {
    const body = await readJson(request);
    if (!body || body.confirm !== "DELETE") {
      return bad("Send confirm: DELETE to remove every sport, match and result.", 400);
    }
    for (const table of ["fixtures", "results", "pools", "champions", "winners", "events"]) {
      await env.DB.prepare(`DELETE FROM ${table}`).run();
    }
    await logActivity(env, "sports.reset", "All sports, matches and results deleted");
    return json({ ok: true });
  }

  if (path === "/api/admin/settings" && method === "PUT") {
    const body = await readJson(request);
    if (!body || typeof body !== "object") return bad("Invalid payload");
    // Settings are saved as a draft first. The public site changes only when
    // the admin presses Publish changes.
    const base =
      (await getSetting(env, "site.draft")) || (await getSetting(env, "site")) || {};
    const current = mergeSettings(DEFAULT_SETTINGS, base);
    const merged = normaliseSettings(mergeSettings(current, body));
    await putSetting(env, "site.draft", merged);
    await logActivity(env, "settings.draft", "Changes saved as draft");
    return json({ ok: true, settings: merged, draft: true });
  }

  if (path === "/api/admin/publish" && method === "POST") {
    const draft = await getSetting(env, "site.draft");
    if (!draft || typeof draft !== "object") return bad("There are no unpublished changes", 409);
    const merged = normaliseSettings(mergeSettings(DEFAULT_SETTINGS, draft));
    await putSetting(env, "site", merged);
    await env.DB.prepare("DELETE FROM settings WHERE key = ?").bind("site.draft").run();
    await logActivity(env, "settings.publish", "Website changes published");
    return json({ ok: true, settings: merged });
  }

  if (path === "/api/admin/discard" && method === "POST") {
    await env.DB.prepare("DELETE FROM settings WHERE key = ?").bind("site.draft").run();
    await logActivity(env, "settings.discard", "Draft changes discarded");
    return json({ ok: true });
  }

  if (path === "/api/admin/reset" && method === "POST") {
    const body = await readJson(request);
    const section = str(body?.section, 40);
    if (!section || !SETTINGS_SECTIONS.includes(section)) return bad("Unknown section");
    const base =
      (await getSetting(env, "site.draft")) || (await getSetting(env, "site")) || {};
    const next = { ...mergeSettings(DEFAULT_SETTINGS, base) };
    next[section] = DEFAULT_SETTINGS[section];
    const merged = normaliseSettings(next);
    await putSetting(env, "site.draft", merged);
    await logActivity(env, "settings.reset", `${section} reset to default`);
    return json({ ok: true, settings: merged });
  }

  if (path === "/api/admin/password" && method === "POST") {
    return handlePasswordChange(request, env);
  }

  if (path === "/api/admin/upload" && method === "POST") {
    return handleUpload(request, env);
  }

  if (path === "/api/admin/backup" && method === "GET") {
    const site = await buildSite(env);
    return json({
      format: "torque-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      content: {
        settings: site.settings,
        teams: site.teams,
        events: site.events,
        days: site.days,
        fixtures: site.fixtures,
        results: site.results,
        sponsors: site.sponsors,
        gallery: site.gallery,
        pools: site.pools,
        champions: site.champions,
        winners: site.winners,
      },
    });
  }

  if (path === "/api/admin/backup" && method === "POST") {
    return handleImport(request, env);
  }

  const match = path.match(/^\/api\/admin\/([a-z]+)(?:\/([A-Za-z0-9_-]+))?$/);
  if (!match) return bad("Not found", 404);
  const [, table, id] = match;
  const config = TABLES[table];
  if (!config) return bad("Not found", 404);

  if (method === "POST" && !id) return createRow(request, env, table, config);
  if (method === "PUT" && id) return updateRow(request, env, table, config, id);
  if (method === "PATCH" && id) return updateRow(request, env, table, config, id);
  if (method === "DELETE" && id) return deleteRow(env, table, id);
  return bad("Method not allowed", 405);
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/* ------------------------------ login ------------------------------ */

async function handleLogin(request, env) {
  if (!originAllowed(request)) return bad("Cross-origin request blocked", 403);
  const guard = (await getSetting(env, "auth.guard")) || { fails: 0, until: 0 };
  if (guard.until && guard.until > now()) {
    return bad("Too many attempts. Try again in a few minutes.", 429);
  }

  const body = await readJson(request);
  const password = typeof body?.password === "string" ? body.password : "";
  if (!password) return bad("Password required");

  const ok = await verifyPassword(env, password);
  if (!ok) {
    const fails = (guard.fails || 0) + 1;
    const locked = fails >= 5;
    await putSetting(env, "auth.guard", {
      fails: locked ? 0 : fails,
      until: locked ? now() + 10 * 60 * 1000 : 0,
    });
    return bad(locked ? "Too many attempts. Locked for 10 minutes." : "Incorrect password", 401);
  }

  await putSetting(env, "auth.guard", { fails: 0, until: 0 });
  const exp = Math.floor(now() / 1000) + SESSION_TTL;
  const token = await signSession(env, exp);
  await logActivity(env, "admin.login", "Admin signed in");
  return json({ ok: true }, 200, { "set-cookie": sessionCookie(request, token, SESSION_TTL) });
}

async function handlePasswordChange(request, env) {
  if (env.ADMIN_PASSWORD) {
    return bad(
      "The password is set by the ADMIN_PASSWORD secret. Change that secret to update it.",
      409,
    );
  }
  const body = await readJson(request);
  const current = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const next = typeof body?.newPassword === "string" ? body.newPassword : "";
  if (next.length < 8) return bad("New password must be at least 8 characters");
  if (!(await verifyPassword(env, current))) return bad("Current password is incorrect", 401);
  await putSetting(env, "admin.password", await hashPassword(next));
  await putSetting(env, "auth.guard", { fails: 0, until: 0 });
  await logActivity(env, "admin.password", "Admin password changed");
  return json({ ok: true });
}

/* ------------------------------ media ------------------------------ */

async function handleUpload(request, env) {
  if (!env.FILES) return bad("File storage is not configured", 503);
  let form;
  try {
    form = await request.formData();
  } catch {
    return bad("Invalid upload");
  }
  const file = form.get("file");
  if (!file || typeof file === "string") return bad("No file received");
  if (file.size > MAX_UPLOAD) return bad("Image is larger than 8 MB", 413);
  const type = (file.type || "").toLowerCase();
  const ext = IMAGE_TYPES[type];
  if (!ext) return bad("Use a JPG, PNG, WebP, GIF or AVIF image", 415);

  const key = `m/${now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  await env.FILES.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" },
  });
  return json({ ok: true, url: `/media/${key}`, key });
}

async function serveMedia(request, env, url) {
  if (!env.FILES) return new Response("Not found", { status: 404 });
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }
  const key = decodeURIComponent(url.pathname.replace("/media/", ""));
  if (!key.startsWith("m/") || key.includes("..")) return new Response("Not found", { status: 404 });
  const object = await env.FILES.get(key);
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set("x-content-type-options", "nosniff");
  return new Response(object.body, { headers });
}

async function deleteMedia(env, url) {
  if (!env.FILES || typeof url !== "string") return;
  const match = url.match(/^\/media\/(m\/[A-Za-z0-9._-]+)$/);
  if (!match) return;
  await env.FILES.delete(match[1]);
}

/* ------------------------------- CRUD ------------------------------ */

function pickColumns(config, body) {
  const values = {};
  for (const col of config.cols) {
    if (!(col in body)) continue;
    const key = col;
    if (key === "sort_order") values[key] = Math.trunc(asNumber(body[key], 0));
    else if (key === "visible" || key === "featured") {
      const raw = body[key];
      values[key] = raw === false || raw === 0 || raw === "0" || raw === "false" ? 0 : 1;
    } else if (key === "status") values[key] = ["upcoming", "live", "finished"].includes(body[key])
      ? body[key]
      : "upcoming";
    else values[key] = str(body[key], 1200);
  }
  return values;
}

async function generateId(env, table, config, body) {
  const base = config.slugFrom ? slugify(body?.[config.slugFrom] || "") : "";
  if (base) {
    let candidate = base;
    let suffix = 2;
    while (
      await env.DB.prepare(`SELECT 1 AS hit FROM ${table} WHERE id = ?`).bind(candidate).first()
    ) {
      candidate = `${base}_${suffix++}`;
      if (suffix > 40) {
        candidate = `${base}_${Math.random().toString(36).slice(2, 7)}`;
        break;
      }
    }
    return candidate;
  }
  return crypto.randomUUID();
}

/* Match number must be unique inside one event, category and pool. */
async function duplicateMatchNumber(env, row, id = "") {
  const matchNo = Number(row.match_no || 0);
  if (!matchNo) return "";
  const found = await env.DB.prepare(
    `SELECT id FROM fixtures
      WHERE lower(ifnull(event_name,'')) = lower(ifnull(?,''))
        AND lower(ifnull(category,'')) = lower(ifnull(?,''))
        AND lower(ifnull(pool_name,'')) = lower(ifnull(?,''))
        AND match_no = ? AND id <> ?
      LIMIT 1`,
  )
    .bind(str(row.event_name), str(row.category), str(row.pool_name), matchNo, String(id || ""))
    .first();
  if (!found) return "";
  const where = [str(row.event_name), str(row.category), str(row.pool_name)].filter(Boolean).join(" · ");
  return `Match ${matchNo} is already used for ${where || "this event"}. Pick another match number or pool.`;
}

/* Winner of a finished match moves into the next match automatically. */
async function advanceWinner(env, id, previous) {
  const fixture = await env.DB.prepare("SELECT * FROM fixtures WHERE id = ?").bind(id).first();
  if (!fixture) return;
  const nextId = str(fixture.next_match_id);
  if (!nextId || nextId === id) return;
  const slot = Number(fixture.next_slot) === 2 ? "two" : "one";
  const winner = str(fixture.winner);
  const one = str(fixture.team_one_name).toLowerCase();
  const two = str(fixture.team_two_name).toLowerCase();
  const needle = winner.toLowerCase();
  const hits = (name) => Boolean(name && needle && (name.includes(needle) || needle.includes(name)));
  const side = hits(one) ? 1 : hits(two) ? 2 : 0;

  if (fixture.status === "finished" && side) {
    const name = side === 1 ? fixture.team_one_name : fixture.team_two_name;
    const teamId = side === 1 ? fixture.team_one_id : fixture.team_two_id;
    await env.DB.prepare(
      `UPDATE fixtures SET team_${slot}_id = ?, team_${slot}_name = ?, updated_at = ? WHERE id = ?`,
    )
      .bind(teamId || null, name || null, now(), nextId)
      .run();
    return;
  }

  // The result was changed or cleared: take back the place we filled.
  const oldWinner = str(previous?.winner);
  if (!oldWinner) return;
  await env.DB.prepare(
    `UPDATE fixtures SET team_${slot}_id = NULL, team_${slot}_name = NULL, updated_at = ?
      WHERE id = ? AND lower(ifnull(team_${slot}_name,'')) = lower(?)`,
  )
    .bind(now(), nextId, oldWinner)
    .run();
}

async function createRow(request, env, table, config) {
  const body = await readJson(request);
  if (!body || typeof body !== "object") return bad("Invalid payload");
  for (const field of config.required) {
    if (!str(body[field])) return bad(`${field.replace(/_/g, " ")} is required`);
  }
  const values = pickColumns(config, body);
  const id = str(body.id, 64) || (await generateId(env, table, config, body));
  values.id = id;
  if (table === "fixtures") {
    const clash = await duplicateMatchNumber(env, values);
    if (clash) return json({ error: clash, field: "match_no" }, 409);
    values.updated_at = now();
    // A result created as finished is stamped with the publish time too.
    if (values.status === "finished") values.finished_at = now();
  }
  if (
    table === "teams" ||
    table === "events" ||
    table === "results" ||
    table === "gallery" ||
    table === "pools" ||
    table === "champions" ||
    table === "winners"
  ) {
    values.created_at = now();
  }
  const columns = Object.keys(values);
  const sql = `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`;
  await env.DB.prepare(sql)
    .bind(...columns.map((c) => values[c]))
    .run();
  await logActivity(env, `${table}.create`, `Added ${values.name || values.label || values.url || id}`);
  return json({ ok: true, id });
}

async function updateRow(request, env, table, config, id) {
  const body = await readJson(request);
  if (!body || typeof body !== "object") return bad("Invalid payload");
  for (const field of config.required) {
    if (field in body && !str(body[field])) return bad(`${field.replace(/_/g, " ")} is required`);
  }
  const values = pickColumns(config, body);
  let currentFixture = null;
  if (table === "fixtures") {
    const current = await env.DB.prepare("SELECT * FROM fixtures WHERE id = ?").bind(id).first();
    currentFixture = current;
    const clash = await duplicateMatchNumber(env, { ...current, ...values }, id);
    if (clash) return json({ error: clash, field: "match_no" }, 409);
    values.updated_at = now();
    if (values.status === "finished") {
      values.finished_at = Number(current?.finished_at || 0) || now();
    } else if (values.status) {
      values.finished_at = 0;
    }
  }
  const columns = Object.keys(values);
  if (!columns.length) return bad("Nothing to update");
  const sql = `UPDATE ${table} SET ${columns.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`;
  const result = await env.DB.prepare(sql)
    .bind(...columns.map((c) => values[c]), id)
    .run();
  if (!result.meta || result.meta.changes === 0) return bad("Record not found", 404);
  if (table === "fixtures") await advanceWinner(env, id, currentFixture);
  await logActivity(env, `${table}.update`, `Updated ${id}`);
  return json({ ok: true, id });
}

async function deleteRow(env, table, id) {
  const row = await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
  if (!row) return bad("Record not found", 404);

  if (table === "gallery") await deleteMedia(env, row.url);
  if (table === "sponsors") await deleteMedia(env, row.logo_url);
  if (table === "teams") await deleteMedia(env, row.logo_url);
  if (table === "events") {
    await env.DB.prepare("DELETE FROM results WHERE event_id = ?").bind(id).run();
    await env.DB.prepare("DELETE FROM fixtures WHERE event_id = ?").bind(id).run();
  }
  if (table === "days") {
    await env.DB.prepare("DELETE FROM fixtures WHERE day_id = ?").bind(id).run();
  }

  await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
  await logActivity(env, `${table}.delete`, `Deleted ${row.name || row.label || id}`);
  return json({ ok: true });
}

async function handleImport(request, env) {
  const body = await readJson(request);
  const content = body?.content;
  if (!content || typeof content !== "object") return bad("Invalid backup file");

  const settings = normaliseSettings(mergeSettings(DEFAULT_SETTINGS, content.settings || {}));
  await putSetting(env, "site", settings);

  const statements = [];
  for (const table of [
    "fixtures",
    "results",
    "pools",
    "champions",
    "winners",
    "gallery",
    "sponsors",
    "days",
    "events",
    "teams",
  ]) {
    statements.push(env.DB.prepare(`DELETE FROM ${table}`));
  }
  await runBatch(env.DB, statements);

  const inserts = [];
  for (const team of content.teams || []) {
    if (!team?.id || !team?.name) continue;
    inserts.push(
      env.DB.prepare(
        "INSERT INTO teams (id, name, short_name, logo_url, created_at) VALUES (?, ?, ?, ?, ?)",
      ).bind(team.id, str(team.name), str(team.short_name), str(team.logo_url, 500), now()),
    );
  }
  for (const event of content.events || []) {
    if (!event?.id || !event?.name) continue;
    inserts.push(
      env.DB.prepare("INSERT INTO events (id, name, created_at) VALUES (?, ?, ?)").bind(
        event.id,
        str(event.name),
        now(),
      ),
    );
  }
  for (const day of content.days || []) {
    if (!day?.id || !day?.label) continue;
    inserts.push(
      env.DB.prepare(
        "INSERT INTO days (id, label, date, highlight, sort_order) VALUES (?, ?, ?, ?, ?)",
      ).bind(
        day.id,
        str(day.label),
        str(day.date, 40),
        str(day.highlight, 200),
        Math.trunc(asNumber(day.sort_order, 0)),
      ),
    );
  }
  for (const fixture of content.fixtures || []) {
    if (!fixture?.id) continue;
    inserts.push(
      env.DB.prepare(
        `INSERT OR REPLACE INTO fixtures (
          id, day_id, event_id, event_name, category, team_one_id, team_one_name, team_two_id,
          team_two_name, round, time, status, winner, score, score_round, live_link, sort_order,
          updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        str(fixture.id, 64),
        str(fixture.day_id, 64),
        str(fixture.event_id, 64),
        str(fixture.event_name),
        str(fixture.category, 10),
        str(fixture.team_one_id, 64),
        str(fixture.team_one_name),
        str(fixture.team_two_id, 64),
        str(fixture.team_two_name),
        str(fixture.round),
        str(fixture.time, 40),
        ["upcoming", "live", "finished"].includes(fixture.status) ? fixture.status : "upcoming",
        str(fixture.winner),
        str(fixture.score),
        str(fixture.score_round),
        str(fixture.live_link, 500),
        Math.trunc(asNumber(fixture.sort_order, 0)),
        now(),
      ),
    );
  }
  for (const result of content.results || []) {
    if (!result?.id) continue;
    inserts.push(
      env.DB.prepare(
        `INSERT OR REPLACE INTO results (id, event_id, name, first_team_id, second_team_id, third_team_id, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        str(result.id, 64),
        str(result.event_id, 64),
        str(result.name) || "Event",
        str(result.first_team_id, 64),
        str(result.second_team_id, 64),
        str(result.third_team_id, 64),
        str(result.note),
        now(),
      ),
    );
  }
  for (const champion of content.champions || []) {
    if (!champion?.id || !champion?.event_name) continue;
    inserts.push(
      env.DB.prepare(
        `INSERT OR REPLACE INTO champions (
          id, event_name, category, champion_team_id, runner_team_id, note, visible, sort_order, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        str(champion.id, 64),
        str(champion.event_name),
        str(champion.category, 10),
        str(champion.champion_team_id, 64),
        str(champion.runner_team_id, 64),
        str(champion.note),
        champion.visible === 0 || champion.visible === "0" || champion.visible === false ? 0 : 1,
        Math.trunc(asNumber(champion.sort_order, 0)),
        now(),
      ),
    );
  }
  for (const winner of content.winners || []) {
    if (!winner?.id || !winner?.award || !winner?.winner_name) continue;
    inserts.push(
      env.DB.prepare(
        `INSERT OR REPLACE INTO winners (
          id, event_name, category, award, winner_name, team_id, photo_url, jersey,
          description, match_ref, visible, sort_order, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        str(winner.id, 64),
        str(winner.event_name),
        str(winner.category, 10),
        str(winner.award, 120),
        str(winner.winner_name, 120),
        str(winner.team_id, 64),
        str(winner.photo_url, 500),
        str(winner.jersey, 20),
        str(winner.description, 800),
        str(winner.match_ref, 200),
        winner.visible === 0 || winner.visible === "0" || winner.visible === false ? 0 : 1,
        Math.trunc(asNumber(winner.sort_order, 0)),
        now(),
      ),
    );
  }
  for (const pool of content.pools || []) {
    if (!pool?.id || !pool?.event_name) continue;
    inserts.push(
      env.DB.prepare(
        `INSERT OR REPLACE INTO pools (id, event_name, team_id, team_name, pool_name, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        str(pool.id, 64),
        str(pool.event_name),
        str(pool.team_id, 64),
        str(pool.team_name),
        str(pool.pool_name, 60),
        Math.trunc(asNumber(pool.sort_order, 0)),
        now(),
      ),
    );
  }
  for (const sponsor of content.sponsors || []) {
    if (!sponsor?.id || !sponsor?.logo_url) continue;
    inserts.push(
      env.DB.prepare(
        "INSERT OR REPLACE INTO sponsors (id, name, logo_url, link, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(
        str(sponsor.id, 64),
        str(sponsor.name),
        str(sponsor.logo_url, 500),
        str(sponsor.link, 500),
        Math.trunc(asNumber(sponsor.sort_order, 0)),
        now(),
      ),
    );
  }
  for (const photo of content.gallery || []) {
    if (!photo?.id || !photo?.url) continue;
    inserts.push(
      env.DB.prepare(
        "INSERT OR REPLACE INTO gallery (id, url, caption, group_name, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(
        str(photo.id, 64),
        str(photo.url, 500),
        str(photo.caption),
        str(photo.group_name, 60),
        Math.trunc(asNumber(photo.sort_order, 0)),
        now(),
      ),
    );
  }
  await runBatch(env.DB, inserts);
  await logActivity(env, "backup.import", `Restored ${inserts.length} records`);
  return json({ ok: true, imported: inserts.length });
}
