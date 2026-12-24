/* SMRITHI admin dashboard — talks to the protected /api/admin/* API. */

const state = {
  data: null,
  tab: "matchcenter",
  selectedDay: null,
  galleryGroup: "",
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });

const fmtTime = (value) => {
  const date = new Date(Number(value) || Date.now());
  return date.toLocaleString([], {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/* ------------------------------ plumbing ---------------------------- */

async function api(path, { method = "GET", body, form } = {}) {
  const headers = { accept: "application/json" };
  if (method !== "GET") headers["x-requested-with"] = "torque-admin";
  if (body) headers["content-type"] = "application/json";

  const response = await fetch(path, {
    method,
    headers,
    credentials: "same-origin",
    body: form || (body ? JSON.stringify(body) : undefined),
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (response.status === 401) {
    showLogin();
    throw new Error("Your session expired. Please sign in again.");
  }
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

let toastTimer;
function toast(message, type = "success") {
  const node = $("#toast");
  node.textContent = message;
  node.className = `toast show ${type === "error" ? "error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (node.className = "toast"), 3200);
}

async function uploadImage(file) {
  if (!file) throw new Error("No file selected");
  if (file.size > 8 * 1024 * 1024) throw new Error("Image is larger than 8 MB");
  const form = new FormData();
  form.append("file", file);
  const result = await api("/api/admin/upload", { method: "POST", form });
  return result.url;
}

/* ------------------------------- auth ------------------------------- */

function showLogin() {
  $("#adminApp").hidden = true;
  $("#loginOverlay").style.display = "flex";
  $("#adminPassword").focus();
}

function showApp() {
  $("#loginOverlay").style.display = "none";
  $("#adminApp").hidden = false;
  setTab(state.tab || "matchcenter");
}

async function boot() {
  try {
    const session = await api("/api/admin/session");
    if (!session.authenticated) return showLogin();
    showApp();
    await loadData();
  } catch {
    showLogin();
  }
}

$("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("#loginButton");
  const error = $("#loginError");
  error.textContent = "";
  button.disabled = true;
  button.textContent = "Signing in...";
  try {
    await api("/api/admin/login", {
      method: "POST",
      body: { password: $("#adminPassword").value },
    });
    $("#adminPassword").value = "";
    showApp();
    await loadData();
  } catch (err) {
    error.textContent = err.message;
  } finally {
    button.disabled = false;
    button.textContent = "Sign in";
  }
});

$("#passwordToggle")?.addEventListener("click", () => {
  const input = $("#adminPassword");
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  $("#passwordToggle").textContent = show ? "Hide" : "Show";
  input.focus();
});

async function logout() {
  try {
    await api("/api/admin/logout", { method: "POST" });
  } catch {
    /* ignore */
  }
  location.reload();
}

/* ------------------------------- data ------------------------------- */

async function loadData() {
  try {
    state.data = await api("/api/admin/data");
    if (!state.selectedDay) state.selectedDay = state.data.days[0]?.id || null;
    renderAll();
    $("#lastSaved").textContent = `Synced ${new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  } catch (error) {
    toast(error.message, "error");
  }
}

function teamName(id, fallback = "—") {
  return state.data?.teams.find((team) => team.id === id)?.name || fallback;
}

function renderAll() {
  const data = state.data;
  if (!data) return;

  $("#adminBrandName").textContent = data.settings.brand?.name || "SMRITHI";
  $("#adminBrandVersion").textContent = data.settings.brand?.version || "";
  if (data.settings.brand?.logoUrl) $("#adminLogo").src = data.settings.brand.logoUrl;

  const counts = {
    teams: data.teams.length,
    fixtures: data.fixtures.length,
    results: data.results.length,
    sponsors: data.sponsors.length,
    gallery: data.gallery.length,
    champions: (data.champions || []).length,
    winners: (data.winners || []).length,
  };
  for (const [key, value] of Object.entries(counts)) {
    $$(`[data-count="${key}"]`).forEach((node) => (node.textContent = value));
  }

  const banner = $("#securityBanner");
  if (data.usingDefaultPassword) {
    banner.hidden = false;
    banner.innerHTML =
      "⚠ You are still using the default password. Open <strong>Security &amp; backup</strong> and set your own before sharing this site widely.";
  } else if (data.passwordManagedBySecret) {
    banner.hidden = false;
    banner.innerHTML =
      "The admin password is managed by the <strong>ADMIN_PASSWORD</strong> secret for this deployment. Update that secret to change it.";
  } else {
    banner.hidden = true;
  }

  renderPublishBar();
  renderOverview();
  renderTeams();
  renderEventsAdmin();
  renderPools();
  renderMatchCenter();
  renderFixtureMapAdmin();
  renderResultDesk();
  renderScheduleAdmin();
  renderMatchDesk();
  renderResults();
  renderChampions();
  renderWinners();
  renderSponsors();
  renderGallery();
  renderHomepage();
  renderTheme();
  renderNavigation();
  renderCarousel();
  renderLeaderboardSettings();
  renderVenues();
  renderCommitteeAdmin();
  renderAdvanced();
  renderContent();
  renderSecurity();
}

/* ------------------------------ overview ---------------------------- */

function renderOverview() {
  const data = state.data;
  const leader = data.leaderboard[0];
  const stats = [
    { label: "Teams", value: data.teams.length, hint: "Colleges competing" },
    { label: "Fixtures", value: data.fixtures.length, hint: `${data.days.length} fest days` },
    { label: "Results", value: data.results.length, hint: "Published events" },
    { label: "Gallery", value: data.gallery.length, hint: "Live photos" },
    { label: "Leader", value: leader ? leader.points : 0, hint: leader ? leader.name : "No points yet" },
  ];

  $("#statGrid").innerHTML = stats
    .map(
      (stat) => `<div class="stat-card">
        <span>${esc(stat.label)}</span>
        <strong>${esc(stat.value)}</strong>
        <small>${esc(stat.hint)}</small>
      </div>`,
    )
    .join("");

  $("#overviewLeaderboard").innerHTML = data.leaderboard.length
    ? data.leaderboard
        .slice(0, 8)
        .map(
          (row, index) => `<tr>
            <td>${index + 1}</td>
            <td>${esc(row.name)}</td>
            <td>${row.first}</td>
            <td>${row.second}</td>
            <td>${row.third}</td>
            <td><strong>${row.points}</strong></td>
          </tr>`,
        )
        .join("")
    : '<tr class="empty-row"><td colspan="6">Add teams and results to build the leaderboard.</td></tr>';

  $("#activityList").innerHTML = (data.activity || []).length
    ? data.activity
        .map(
          (entry) => `<li>
            <div><strong>${esc(entry.action)}</strong> · ${esc(entry.detail || "")}<time>${fmtTime(
              entry.created_at,
            )}</time></div>
          </li>`,
        )
        .join("")
    : "<li>No changes yet. Everything you edit is logged here.</li>";

  const upcoming = data.fixtures
    .filter((fixture) => fixture.status !== "finished")
    .sort((a, b) => (a.status === "live" ? -1 : 0) - (b.status === "live" ? -1 : 0))
    .slice(0, 8);

  $("#overviewFixtures").innerHTML = upcoming.length
    ? upcoming
        .map((fixture) => {
          const day = data.days.find((item) => item.id === fixture.day_id);
          return `<tr>
            <td>${esc(day?.label || "—")}</td>
            <td>${esc(fixture.event_name || "—")}</td>
            <td>${esc([fixture.team_one_name, fixture.team_two_name].filter(Boolean).join(" vs ") || "TBA")}</td>
            <td>${esc(fixture.time || "—")}</td>
            <td><span class="pill ${esc(fixture.status)}">${esc(fixture.status)}</span></td>
          </tr>`;
        })
        .join("")
    : '<tr class="empty-row"><td colspan="5">No fixtures scheduled yet.</td></tr>';
}

/* ------------------------------- teams ------------------------------ */

function renderTeams() {
  const teams = state.data.teams;
  $("#teamsBody").innerHTML = teams.length
    ? teams
        .map(
          (team) => `<tr>
            <td>${
              team.logo_url
                ? `<img class="thumb" src="${esc(team.logo_url)}" alt="">`
                : '<span class="thumb empty">—</span>'
            }</td>
            <td><strong>${esc(team.name)}</strong></td>
            <td>${esc(team.short_name || "—")}</td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn" data-edit-team="${esc(team.id)}">Edit</button>
                <button type="button" class="icon-btn danger" data-delete-team="${esc(team.id)}">Delete</button>
              </div>
            </td>
          </tr>`,
        )
        .join("")
    : '<tr class="empty-row"><td colspan="4">No teams yet. Add the participating colleges.</td></tr>';

  $$("[data-edit-team]").forEach((button) =>
    button.addEventListener("click", () => editTeam(button.dataset.editTeam)),
  );
  $$("[data-delete-team]").forEach((button) =>
    button.addEventListener("click", () => removeRecord("teams", button.dataset.deleteTeam, "team")),
  );
}

function editTeam(id) {
  const team = state.data.teams.find((item) => item.id === id);
  openForm({
    title: team ? "Edit team" : "Add team",
    subtitle: "Teams appear in fixtures, results and the leaderboard.",
    values: team || {},
    fields: [
      { name: "name", label: "College / team name", required: true, full: true },
      { name: "short_name", label: "Short name", placeholder: "e.g. TMC" },
      { name: "sort_order", label: "Display order", type: "number" },
      { name: "logo_url", label: "Team logo", type: "image", full: true },
    ],
    submitLabel: team ? "Save team" : "Add team",
    onSubmit: async (values) => {
      if (team) await api(`/api/admin/teams/${encodeURIComponent(team.id)}`, { method: "PUT", body: values });
      else await api("/api/admin/teams", { method: "POST", body: values });
    },
  });
}

/* ----------------------------- schedule ---------------------------- */

function renderScheduleAdmin() {
  const { days, fixtures } = state.data;

  $("#dayList").innerHTML = days.length
    ? days
        .map((day) => {
          const count = fixtures.filter((fixture) => fixture.day_id === day.id).length;
          return `<li class="day-row ${
            state.selectedDay === day.id ? "active" : ""
          }" data-day-select="${esc(day.id)}">
            <strong>${esc(day.label)}</strong>
            <small>${count} fixture${count === 1 ? "" : "s"}</small>
            <div class="row-actions">
              <button type="button" class="icon-btn" data-edit-day="${esc(day.id)}">Edit</button>
              <button type="button" class="icon-btn danger" data-delete-day="${esc(day.id)}">Delete</button>
            </div>
          </li>`;
        })
        .join("")
    : '<li class="empty-row">No days yet. Add the fest days first.</li>';

  $$("[data-day-select]").forEach((row) =>
    row.addEventListener("click", (event) => {
      if (event.target.closest("button")) return;
      state.selectedDay = row.dataset.daySelect;
      renderScheduleAdmin();
    }),
  );
  $$("[data-edit-day]").forEach((button) =>
    button.addEventListener("click", () => editDay(button.dataset.editDay)),
  );
  $$("[data-delete-day]").forEach((button) =>
    button.addEventListener("click", async () => {
      const ok = await confirmDialog(
        "Delete this day?",
        "Every fixture scheduled on this day will be removed as well.",
      );
      if (!ok) return;
      await run(() => api(`/api/admin/days/${encodeURIComponent(button.dataset.deleteDay)}`, { method: "DELETE" }));
      if (state.selectedDay === button.dataset.deleteDay) state.selectedDay = state.data.days[0]?.id || null;
      renderScheduleAdmin();
    }),
  );

  const selected = days.find((day) => day.id === state.selectedDay);
  $("#fixturePanelTitle").textContent = selected ? `Fixtures — ${selected.label}` : "Fixtures";
  $("#fixturePanelHint").textContent = selected
    ? `${fixtures.filter((fixture) => fixture.day_id === selected.id).length} fixtures on this day`
    : "Select a day to manage its fixtures.";

  const list = selected ? fixtures.filter((fixture) => fixture.day_id === selected.id) : [];
  $("#fixturesBody").innerHTML = list.length
    ? list
        .map(
          (fixture) => `<tr>
            <td>${esc(fixture.event_name || "—")}</td>
            <td>${esc(
              [fixture.team_one_name, fixture.team_two_name].filter(Boolean).join(" vs ") || "TBA",
            )}<br><small class="muted">${esc(fixture.round || "")}</small></td>
            <td>${esc(fixture.time || "—")}</td>
            <td><span class="pill ${esc(fixture.status)}">${esc(fixture.status)}</span></td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn" data-edit-fixture="${esc(fixture.id)}">Edit</button>
                <button type="button" class="icon-btn danger" data-delete-fixture="${esc(fixture.id)}">Delete</button>
              </div>
            </td>
          </tr>`,
        )
        .join("")
    : '<tr class="empty-row"><td colspan="5">No fixtures on this day yet.</td></tr>';

  $$("[data-edit-fixture]").forEach((button) =>
    button.addEventListener("click", () => editFixture(button.dataset.editFixture)),
  );
  $$("[data-delete-fixture]").forEach((button) =>
    button.addEventListener("click", () => removeRecord("fixtures", button.dataset.deleteFixture, "fixture")),
  );
}

/* ------------------------------ schedule ---------------------------- */

function editDay(id) {
  const day = state.data.days.find((item) => item.id === id);
  openForm({
    title: day ? "Edit day" : "Add fest day",
    values: day || { sort_order: (state.data.days.length || 0) + 1 },
    fields: [
      { name: "label", label: "Day label", required: true, placeholder: "Day 1 — 27 Apr", full: true },
      { name: "date", label: "Date (LIVE needs this)", placeholder: "20 March 2027" },
      { name: "highlight", label: "Highlight of the day", placeholder: "Opening ceremony + football final", full: true },
      { name: "sort_order", label: "Order", type: "number" },
    ],
    submitLabel: day ? "Save day" : "Add day",
    onSubmit: async (values) => {
      if (day) await api(`/api/admin/days/${encodeURIComponent(day.id)}`, { method: "PUT", body: values });
      else {
        const created = await api("/api/admin/days", { method: "POST", body: values });
        state.selectedDay = created.id;
      }
    },
  });
}

function editFixture(id, preset = {}) {
  const fixture = state.data.fixtures.find((item) => item.id === id);
  const teams = state.data.teams;
  const events = state.data.events;
  openForm({
    wide: true,
    title: fixture ? "Edit fixture" : "Add fixture",
    subtitle: "Fixtures drive the live ticker and the events page.",
    values: fixture || {
      day_id: state.selectedDay || "",
      sort_order: state.data.fixtures.filter((item) => item.day_id === state.selectedDay).length + 1,
      status: "upcoming",
      ...preset,
    },
    fields: [
      {
        name: "day_id",
        label: "Fest day",
        type: "select",
        options: state.data.days.map((day) => ({ value: day.id, label: day.label })),
        required: true,
      },
      {
        name: "event_id",
        label: "Event / sport",
        type: "select",
        options: events.map((event) => ({ value: event.id, label: event.name })),
        required: true,
      },
      {
        name: "team_one_id",
        label: "Team one",
        type: "select",
        options: [{ value: "", label: "— Custom / TBD —" }, ...teams.map((team) => ({ value: team.id, label: team.name }))],
      },
      {
        name: "team_two_id",
        label: "Team two",
        type: "select",
        options: [{ value: "", label: "— Custom / TBD —" }, ...teams.map((team) => ({ value: team.id, label: team.name }))],
      },
      { name: "team_one_name", label: "Custom name (team one)", placeholder: "e.g. TMC A" },
      { name: "team_two_name", label: "Custom name (team two)", placeholder: "e.g. TMC B" },
      {
        name: "category",
        label: "Women / Men event (optional)",
        type: "select",
        options: [
          { value: "", label: "— Not set —" },
          { value: "Women", label: "Women" },
          { value: "Men", label: "Men" },
        ],
      },
      { name: "pool_name", label: "Pool", placeholder: "Pool 1" },
      { name: "match_no", label: "Match number", type: "number", placeholder: "1" },
      {
        name: "next_match_id",
        label: "Winner moves into this match",
        type: "select",
        options: [
          { value: "", label: "— No next match —" },
          ...state.data.fixtures
            .filter((item) => item.id !== id)
            .map((item) => ({
              value: item.id,
              label: [
                item.event_name,
                item.category,
                item.pool_name,
                `Match ${item.match_no || "?"}`,
                [item.team_one_name, item.team_two_name].filter(Boolean).join(" vs "),
              ]
                .filter(Boolean)
                .join(" · "),
            })),
        ],
      },
      {
        name: "next_slot",
        label: "Place winner as",
        type: "select",
        options: [
          { value: "1", label: "Team one of that match" },
          { value: "2", label: "Team two of that match" },
        ],
      },
      { name: "loser_name", label: "Loser", placeholder: "Filled by the match result form" },
      { name: "round", label: "Round", placeholder: "Quarter final" },
      { name: "time", label: "Time", placeholder: "7:30 PM" },
      {
        name: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "upcoming", label: "Upcoming" },
          { value: "live", label: "Live" },
          { value: "finished", label: "Finished" },
        ],
      },
      { name: "score", label: "Score", placeholder: "TMC A: 67/4 | Karakonam: 66/7", full: true },
      {
        name: "score_detail",
        label: "Scorecard — one line for each set or quarter",
        type: "textarea",
        full: true,
        placeholder: "Set 1: 25-20\nSet 2: 25-18\nSet 3: 15-12",
      },
      { name: "score_round", label: "Score note", placeholder: "Full time / 2nd set" },
      { name: "winner", label: "Winner note", placeholder: "TMC A won" },
      { name: "live_link", label: "Live scorecard link", placeholder: "https://...", full: true },
      { name: "sort_order", label: "Order", type: "number" },
    ],
    submitLabel: fixture ? "Save fixture" : "Add fixture",
    onSubmit: async (values) => {
      const resolve = (idKey, nameKey) => {
        const idValue = values[idKey] || "";
        const team = teams.find((item) => item.id === idValue);
        values[idKey] = idValue;
        if (team) values[nameKey] = team.name;
        else if (!values[nameKey]) values[nameKey] = "";
      };
      resolve("team_one_id", "team_one_name");
      resolve("team_two_id", "team_two_name");
      const event = events.find((item) => item.id === values.event_id);
      values.event_name = event ? event.name : "";

      if (fixture) await api(`/api/admin/fixtures/${encodeURIComponent(fixture.id)}`, { method: "PUT", body: values });
      else await api("/api/admin/fixtures", { method: "POST", body: values });
    },
  });
}

/* ----------------------------- match desk ---------------------------
   Event, then Women / Men, then pool, then the match. The match already
   exists, so the admin only adds the result. */

let matchDeskState = null;

function renderMatchDesk() {
  const host = $("#matchDeskForm");
  if (!host) return;
  const fixtures = state.data.fixtures || [];
  const desk = (matchDeskState = matchDeskState || {});
  const eventSel = $("#matchDeskEvent");
  const catSel = $("#matchDeskCategory");
  const poolSel = $("#matchDeskPool");
  const matchSel = $("#matchDeskMatch");

  const events = [...new Set(fixtures.map((item) => item.event_name).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b),
  );
  if (!events.includes(desk.event)) desk.event = events[0] || "";
  eventSel.innerHTML = events.length
    ? events
        .map(
          (name) =>
            `<option value="${esc(name)}"${name === desk.event ? " selected" : ""}>${esc(name)}</option>`,
        )
        .join("")
    : '<option value="">No event yet</option>';

  const ofEvent = fixtures.filter((item) => item.event_name === desk.event);
  const cats = [...new Set(ofEvent.map((item) => item.category || ""))];
  if (!cats.includes(desk.category)) desk.category = cats[0] || "";
  catSel.innerHTML = cats.length
    ? cats
        .map(
          (value) =>
            `<option value="${esc(value)}"${
              value === desk.category ? " selected" : ""
            }>${esc(value || "Not set")}</option>`,
        )
        .join("")
    : '<option value="">—</option>';

  const ofCat = ofEvent.filter((item) => (item.category || "") === desk.category);
  const pools = [...new Set(ofCat.map((item) => item.pool_name || ""))];
  if (!pools.includes(desk.pool)) desk.pool = pools[0] || "";
  poolSel.innerHTML = pools.length
    ? pools
        .map(
          (value) =>
            `<option value="${esc(value)}"${
              value === desk.pool ? " selected" : ""
            }>${esc(value || "No pool")}</option>`,
        )
        .join("")
    : '<option value="">—</option>';

  const matches = ofCat
    .filter((item) => (item.pool_name || "") === desk.pool)
    .sort((a, b) => Number(a.match_no || 0) - Number(b.match_no || 0));
  if (!matches.some((item) => item.id === desk.match)) desk.match = matches[0]?.id || "";
  matchSel.innerHTML = matches.length
    ? matches
        .map(
          (item) =>
            `<option value="${esc(item.id)}"${
              item.id === desk.match ? " selected" : ""
            }>${esc(
              [
                `Match ${item.match_no || "?"}`,
                [item.team_one_name, item.team_two_name].filter(Boolean).join(" vs ") || "Teams to be announced",
                item.status === "finished" ? "Completed" : item.status === "live" ? "Live" : "Upcoming",
              ].join(" · "),
            )}</option>`,
        )
        .join("")
    : '<option value="">No match here yet</option>';

  const fixture = matches.find((item) => item.id === desk.match);
  if (!fixture) {
    host.innerHTML =
      '<p class="panel-note">Add the match in <strong>Matches &amp; days</strong> first, then come back here to add the result.</p>';
    return;
  }

  const sides = [fixture.team_one_name, fixture.team_two_name].filter(Boolean);
  host.innerHTML = `
    <div class="match-desk-form">
      <label class="field"><span>Winner</span><select id="mrWinner">
        <option value="">— Not decided —</option>
        ${sides
          .map(
            (name) =>
              `<option value="${esc(name)}"${fixture.winner === name ? " selected" : ""}>${esc(name)}</option>`,
          )
          .join("")}
      </select></label>
      <label class="field"><span>Loser</span><input id="mrLoser" value="${esc(
        fixture.loser_name || "",
      )}" placeholder="Filled in automatically"></label>
      <label class="field"><span>Status</span><select id="mrStatus">
        ${[
          ["upcoming", "Upcoming"],
          ["live", "Live"],
          ["finished", "Completed"],
        ]
          .map(
            ([value, label]) =>
              `<option value="${value}"${
                (fixture.status || "upcoming") === value ? " selected" : ""
              }>${label}</option>`,
          )
          .join("")}
      </select></label>
      <label class="field"><span>Score line</span><input id="mrScore" value="${esc(
        fixture.score || "",
      )}" placeholder="67 - 62"></label>
      <label class="field is-full"><span>Points in each set, quarter or innings</span>
        <textarea id="mrDetail" rows="5" placeholder="Set 1: 25-20&#10;Set 2: 25-18&#10;Cricket: 180/6 - 174/8">${esc(
          fixture.score_detail || "",
        )}</textarea>
      </label>
      <div class="match-desk-actions">
        <button type="button" class="btn btn-primary" id="mrSave">Save match result</button>
        <span class="muted">${
          fixture.next_match_id
            ? "The winner moves into the next match automatically."
            : "Tip: link the next match in the fixture editor to move the winner on automatically."
        }</span>
      </div>
    </div>`;

  const reselect = (field, node) =>
    node.addEventListener("change", () => {
      desk[field] = node.value;
      renderMatchDesk();
    });
  reselect("event", eventSel);
  reselect("category", catSel);
  reselect("pool", poolSel);
  reselect("match", matchSel);

  const winnerField = $("#mrWinner");
  const loserField = $("#mrLoser");
  winnerField.addEventListener("change", () => {
    const other = sides.find((name) => name !== winnerField.value);
    if (winnerField.value && other) loserField.value = other;
  });

  $("#mrSave").addEventListener("click", async () => {
    const button = $("#mrSave");
    button.disabled = true;
    try {
      const winner = winnerField.value;
      const loser = loserField.value || sides.find((name) => name !== winner) || "";
      await api(`/api/admin/fixtures/${encodeURIComponent(fixture.id)}`, {
        method: "PUT",
        body: {
          status: $("#mrStatus").value,
          winner,
          loser_name: winner ? loser : "",
          score: $("#mrScore").value,
          score_detail: $("#mrDetail").value,
        },
      });
      toast("Match result saved. The site updates now.");
      await loadData();
    } catch (error) {
      toast(error.message, "error");
      button.disabled = false;
    }
  });
}

/* ------------------------------- results ---------------------------- */

function renderResults() {
  const teams = state.data.teams;
  const results = state.data.results;
  const points = state.data.settings.points;

  $("#resultsBody").innerHTML = results.length
    ? results
        .map(
          (result) => `<tr>
            <td><strong>${esc(result.name)}</strong>${result.note ? `<br><small class="muted">${esc(result.note)}</small>` : ""}</td>
            <td>${esc(teamName(result.first_team_id))}</td>
            <td>${esc(teamName(result.second_team_id))}</td>
            <td>${esc(teamName(result.third_team_id))}</td>
            <td>${Number(result.visible ?? 1) !== 0 ? "Shown" : "Hidden"}</td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn" data-edit-result="${esc(result.id)}">Edit</button>
                <button type="button" class="icon-btn danger" data-delete-result="${esc(result.id)}">Delete</button>
              </div>
            </td>
          </tr>`,
        )
        .join("")
    : '<tr class="empty-row"><td colspan="6">No results published yet.</td></tr>';

  $$("[data-edit-result]").forEach((button) =>
    button.addEventListener("click", () => editResult(button.dataset.editResult)),
  );
  $$("[data-delete-result]").forEach((button) =>
    button.addEventListener("click", () => removeRecord("results", button.dataset.deleteResult, "result")),
  );

  $("#pointsSummary").textContent = `Leaderboard weights — 1st: ${points.first} points, 2nd: ${points.second}, 3rd: ${points.third}. Change these in Site content → Scoring. ${teams.length} teams are ranked.`;
}

function editResult(id) {
  const result = state.data.results.find((item) => item.id === id);
  const teams = state.data.teams;
  const teamOptions = (current) => [
    { value: "", label: "— None —" },
    ...teams.map((team) => ({ value: team.id, label: team.name })),
  ];
  openForm({
    title: result ? "Edit result" : "Publish result",
    subtitle: "Podium teams earn leaderboard points based on your scoring rule.",
    values: result || { visible: 1 },
    fields: [
      {
        name: "event_id",
        label: "Linked event",
        type: "select",
        options: [
          { value: "", label: "— Optional —" },
          ...state.data.events.map((event) => ({ value: event.id, label: event.name })),
        ],
      },
      { name: "name", label: "Result title", required: true, placeholder: "Badminton M" },
      {
        name: "category",
        label: "Women / Men",
        type: "select",
        options: [
          { value: "", label: "— Not set —" },
          { value: "Women", label: "Women" },
          { value: "Men", label: "Men" },
        ],
      },
      { name: "first_team_id", label: "1st place", type: "select", options: teamOptions() },
      { name: "second_team_id", label: "2nd place", type: "select", options: teamOptions() },
      { name: "third_team_id", label: "3rd place", type: "select", options: teamOptions() },
      { name: "visible", label: "Show this result on the site", type: "checkbox" },
      { name: "note", label: "Note (optional)", type: "textarea", full: true },
    ],
    submitLabel: result ? "Save result" : "Publish result",
    onSubmit: async (values) => {
      const body = { ...values, visible: values.visible ? 1 : 0 };
      if (result) await api(`/api/admin/results/${encodeURIComponent(result.id)}`, { method: "PUT", body });
      else await api("/api/admin/results", { method: "POST", body });
    },
  });
}

/* ------------------------- sport champions -------------------------- */

function renderChampions() {
  const rows = state.data.champions || [];
  const box = $("#championsBody");
  if (!box) return;
  box.innerHTML = rows.length
    ? rows
        .map(
          (row) => `<tr>
            <td><strong>${esc(row.event_name)}</strong></td>
            <td>${esc(row.category || "—")}</td>
            <td>${esc(teamName(row.champion_team_id))}</td>
            <td>${esc(teamName(row.runner_team_id))}</td>
            <td><span class="pill ${Number(row.visible ?? 1) !== 0 ? "" : "muted"}">${
              Number(row.visible ?? 1) !== 0 ? "Shown" : "Hidden"
            }</span></td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn" data-edit-champion="${esc(row.id)}">Edit</button>
                <button type="button" class="icon-btn danger" data-delete-champion="${esc(row.id)}">Delete</button>
              </div>
            </td>
          </tr>`,
        )
        .join("")
    : '<tr class="empty-row"><td colspan="6">No sport champions yet.</td></tr>';

  $$("[data-edit-champion]").forEach((button) =>
    button.addEventListener("click", () => editChampion(button.dataset.editChampion)),
  );
  $$("[data-delete-champion]").forEach((button) =>
    button.addEventListener("click", () => removeRecord("champions", button.dataset.deleteChampion, "sport champion")),
  );
}

function editChampion(id, preset = {}) {
  const row = (state.data.champions || []).find((item) => item.id === id);
  const teams = state.data.teams || [];
  const teamOptions = [
    { value: "", label: "— None —" },
    ...teams.map((team) => ({ value: team.id, label: team.name })),
  ];
  openForm({
    title: row ? "Edit sport champion" : "Add sport champion",
    subtitle: "The champion of one sport and category. This is not the overall tournament winner.",
    values: row || { visible: 1, sort_order: (state.data.champions || []).length + 1, ...preset },
    fields: [
      { name: "event_name", label: "Sport / event", required: true, placeholder: "Basketball", full: true },
      {
        name: "category",
        label: "Women / Men",
        type: "select",
        options: [
          { value: "", label: "— Not set —" },
          { value: "Women", label: "Women" },
          { value: "Men", label: "Men" },
        ],
      },
      { name: "champion_team_id", label: "Champion", type: "select", options: teamOptions, required: true },
      { name: "runner_team_id", label: "Runner-up", type: "select", options: teamOptions },
      { name: "note", label: "Note (optional)", type: "textarea", full: true },
      { name: "visible", label: "Show this champion on the site", type: "checkbox" },
      { name: "sort_order", label: "Order", type: "number" },
    ],
    submitLabel: row ? "Save champion" : "Add champion",
    onSubmit: async (values) => {
      if (values.runner_team_id && values.runner_team_id === values.champion_team_id) {
        throw new Error("Champion and runner-up must be different colleges");
      }
      const body = { ...values, visible: values.visible ? 1 : 0 };
      if (row) await api(`/api/admin/champions/${encodeURIComponent(row.id)}`, { method: "PUT", body });
      else await api("/api/admin/champions", { method: "POST", body });
    },
  });
}

/* ------------------------ individual winners ------------------------ */

function renderWinners() {
  const rows = state.data.winners || [];
  const box = $("#winnersBody");
  if (!box) return;
  box.innerHTML = rows.length
    ? rows
        .map(
          (row) => `<tr>
            <td>${
              row.photo_url
                ? `<img class="thumb" src="${esc(row.photo_url)}" alt="">`
                : '<span class="thumb empty">—</span>'
            }</td>
            <td>${esc([row.event_name, row.category].filter(Boolean).join(" · ") || "—")}</td>
            <td><strong>${esc(row.award)}</strong></td>
            <td>${esc(row.winner_name)}${row.jersey ? ` <small class="muted">#${esc(row.jersey)}</small>` : ""}</td>
            <td>${esc(teamName(row.team_id))}</td>
            <td><span class="pill ${Number(row.visible ?? 1) !== 0 ? "" : "muted"}">${
              Number(row.visible ?? 1) !== 0 ? "Published" : "Draft"
            }</span></td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn" data-edit-winner="${esc(row.id)}">Edit</button>
                <button type="button" class="icon-btn danger" data-delete-winner="${esc(row.id)}">Delete</button>
              </div>
            </td>
          </tr>`,
        )
        .join("")
    : '<tr class="empty-row"><td colspan="7">No individual winners yet.</td></tr>';

  $$("[data-edit-winner]").forEach((button) =>
    button.addEventListener("click", () => editWinner(button.dataset.editWinner)),
  );
  $$("[data-delete-winner]").forEach((button) =>
    button.addEventListener("click", () => removeRecord("winners", button.dataset.deleteWinner, "winner")),
  );
}

function editWinner(id, preset = {}) {
  const row = (state.data.winners || []).find((item) => item.id === id);
  const teams = state.data.teams || [];
  openForm({
    wide: true,
    title: row ? "Edit individual winner" : "Add individual winner",
    subtitle: "Awards such as MVP, best player or top scorer. Draft records stay hidden from the public site.",
    values: row || { visible: 0, sort_order: (state.data.winners || []).length + 1, ...preset },
    fields: [
      { name: "event_name", label: "Sport / event", placeholder: "Basketball" },
      {
        name: "category",
        label: "Women / Men",
        type: "select",
        options: [
          { value: "", label: "— Not set —" },
          { value: "Women", label: "Women" },
          { value: "Men", label: "Men" },
        ],
      },
      { name: "award", label: "Award title", required: true, placeholder: "MVP / Best Player" },
      { name: "winner_name", label: "Winner's full name", required: true },
      {
        name: "team_id",
        label: "College / team",
        type: "select",
        options: [{ value: "", label: "— None —" }, ...teams.map((team) => ({ value: team.id, label: team.name }))],
      },
      { name: "jersey", label: "Jersey number (optional)" },
      { name: "match_ref", label: "Event or match reference (optional)", full: true },
      { name: "description", label: "Achievement description (optional)", type: "textarea", full: true },
      { name: "photo_url", label: "Photograph (optional)", type: "image", full: true },
      { name: "visible", label: "Published (show on the public site)", type: "checkbox" },
      { name: "sort_order", label: "Order", type: "number" },
    ],
    submitLabel: row ? "Save winner" : "Add winner",
    onSubmit: async (values) => {
      const body = { ...values, visible: values.visible ? 1 : 0 };
      if (row) await api(`/api/admin/winners/${encodeURIComponent(row.id)}`, { method: "PUT", body });
      else await api("/api/admin/winners", { method: "POST", body });
    },
  });
}

/* ------------------------------ sponsors ---------------------------- */

function renderSponsors() {
  const sponsors = state.data.sponsors;
  $("#sponsorGrid").innerHTML = sponsors.length
    ? sponsors
        .map(
          (sponsor) => `<div class="sponsor-card">
            <img src="${esc(sponsor.logo_url)}" alt="${esc(sponsor.name || "Sponsor")}">
            <strong>${esc(sponsor.name || "Untitled sponsor")}</strong>
            ${sponsor.category ? `<small>${esc(sponsor.category)}</small>` : ""}
            ${sponsor.link ? `<small>${esc(sponsor.link)}</small>` : ""}
            <small>${Number(sponsor.visible ?? 1) !== 0 ? "Shown" : "Hidden"}</small>
            <div class="row-actions">
              <button type="button" class="icon-btn" data-edit-sponsor="${esc(sponsor.id)}">Edit</button>
              <button type="button" class="icon-btn danger" data-delete-sponsor="${esc(sponsor.id)}">Delete</button>
            </div>
          </div>`,
        )
        .join("")
    : '<div class="empty-row" style="grid-column:1/-1">No sponsor logos yet. Upload the first one.</div>';

  $$("[data-edit-sponsor]").forEach((button) =>
    button.addEventListener("click", () => editSponsor(button.dataset.editSponsor)),
  );
  $$("[data-delete-sponsor]").forEach((button) =>
    button.addEventListener("click", () => removeRecord("sponsors", button.dataset.deleteSponsor, "sponsor")),
  );
}

function editSponsor(id) {
  const sponsor = state.data.sponsors.find((item) => item.id === id);
  openForm({
    title: sponsor ? "Edit sponsor" : "Add sponsor",
    values: sponsor || { visible: 1 },
    fields: [
      { name: "logo_url", label: "Logo", type: "image", required: true, full: true },
      { name: "name", label: "Sponsor name" },
      { name: "category", label: "Category", placeholder: "Title sponsor / Beverage partner" },
      { name: "link", label: "Website link", placeholder: "https://..." },
      { name: "visible", label: "Show this sponsor", type: "checkbox" },
      { name: "sort_order", label: "Order", type: "number" },
    ],
    submitLabel: sponsor ? "Save sponsor" : "Add sponsor",
    onSubmit: async (values) => {
      const body = { ...values, visible: values.visible ? 1 : 0 };
      if (sponsor) await api(`/api/admin/sponsors/${encodeURIComponent(sponsor.id)}`, { method: "PUT", body });
      else await api("/api/admin/sponsors", { method: "POST", body });
    },
  });
}

/* ------------------------------ gallery ----------------------------- */

function renderGallery() {
  const photos = state.data.gallery;
  $("#adminGalleryGrid").innerHTML = photos.length
    ? photos
        .map(
          (photo) => `<figure class="admin-photo">
            <img src="${esc(photo.url)}" alt="${esc(photo.caption || "Fest photo")}" loading="lazy">
            <div class="photo-actions">
              <button type="button" class="icon-btn" data-edit-photo="${esc(photo.id)}">✎</button>
              <button type="button" class="icon-btn danger" data-delete-photo="${esc(photo.id)}">✕</button>
            </div>
            <figcaption class="photo-meta">
              ${photo.group_name ? `<em>${esc(photo.group_name)}</em>` : ""}
              <span>${esc(photo.caption || "Untitled")}</span>
            </figcaption>
          </figure>`,
        )
        .join("")
    : '<div class="empty-row" style="grid-column:1/-1">No photos yet. Upload a few from the fest.</div>';

  $$("[data-edit-photo]").forEach((button) =>
    button.addEventListener("click", () => editPhoto(button.dataset.editPhoto)),
  );
  $$("[data-delete-photo]").forEach((button) =>
    button.addEventListener("click", () => removeRecord("gallery", button.dataset.deletePhoto, "photo")),
  );
}

function editPhoto(id) {
  const photo = state.data.gallery.find((item) => item.id === id);
  openForm({
    title: "Edit photo",
    values: photo || {},
    fields: [
      { name: "url", label: "Photo", type: "image", required: true, full: true },
      { name: "caption", label: "Caption", full: true },
      { name: "group_name", label: "Album / group", placeholder: "Day 1" },
      { name: "visible", label: "Show this photo", type: "checkbox" },
      { name: "featured", label: "Featured (larger tile)", type: "checkbox" },
      { name: "sort_order", label: "Order", type: "number" },
    ],
    submitLabel: "Save photo",
    onSubmit: async (values) => {
      const body = {
        ...values,
        visible: values.visible ? 1 : 0,
        featured: values.featured ? 1 : 0,
      };
      await api(`/api/admin/gallery/${encodeURIComponent(photo.id)}`, { method: "PUT", body });
    },
  });
}

async function uploadGalleryFiles(files) {
  if (!files?.length) return;
  const group = $("#galleryGroupInput").value.trim();
  const items = [...files];
  let done = 0;
  for (const file of items) {
    try {
      const url = await uploadImage(file);
      await api("/api/admin/gallery", {
        method: "POST",
        body: {
          url,
          caption: file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "),
          group_name: group,
          visible: 1,
          featured: 0,
          sort_order: 0,
        },
      });
      done += 1;
    } catch (error) {
      toast(`${file.name}: ${error.message}`, "error");
    }
  }
  if (done) toast(`${done} photo${done === 1 ? "" : "s"} uploaded`);
  await loadData();
}

/* --------------------------- site content --------------------------- */

function renderContent() {
  const settings = liveSettings();
  const grid = $("#contentGrid");
  grid.innerHTML = "";
  grid.append(
    contentCard("brand", "Brand & colours", "Fest name, logo and every colour used across the site. Change a colour here and save — the whole site follows it.", `
      ${textField("brand.name", "Fest name", settings.brand.name)}
      ${textField("brand.version", "Version / year", settings.brand.version)}
      ${imageFieldHTML("brand.logoUrl", "Logo", settings.brand.logoUrl)}
      <p class="card-hint">Site colours</p>
      <div class="grid-2">
        <label class="field"><span>Accent (buttons, active menu, highlights)</span><input type="color" data-path="theme.accent" value="${esc(settings.theme?.accent || "#e50914")}"></label>
        <label class="field"><span>Accent hover</span><input type="color" data-path="theme.accentHover" value="${esc(settings.theme?.accentHover || "#f6121d")}"></label>
        <label class="field"><span>Page background</span><input type="color" data-path="theme.bg" value="${esc(settings.theme?.bg || "#000000")}"></label>
        <label class="field"><span>Card / panel background</span><input type="color" data-path="theme.surface" value="${esc(settings.theme?.surface || "#141414")}"></label>
        <label class="field"><span>Second background (tabs, pills)</span><input type="color" data-path="theme.surface2" value="${esc(settings.theme?.surface2 || "#1c1c1c")}"></label>
        <label class="field"><span>Border lines</span><input type="color" data-path="theme.line" value="${esc(settings.theme?.line || "#262626")}"></label>
        <label class="field"><span>Headings & main text</span><input type="color" data-path="theme.text" value="${esc(settings.theme?.text || "#ffffff")}"></label>
        <label class="field"><span>Small / muted text</span><input type="color" data-path="theme.muted" value="${esc(settings.theme?.muted || "#b3b3b3")}"></label>
        <label class="field"><span>Side menu background</span><input type="color" data-path="theme.nav" value="${esc(settings.theme?.nav || "#000000")}"></label>
        <label class="field"><span>Footer background</span><input type="color" data-path="theme.footer" value="${esc(settings.theme?.footer || "#000000")}"></label>
      </div>
      <p class="card-hint">Page background photo</p>
      ${imageFieldHTML("theme.backgroundUrl", "Your own background photo (optional)", settings.theme?.backgroundUrl || "")}
      <label class="checkbox-row"><input type="checkbox" data-path="theme.backgroundRandom" ${settings.theme?.backgroundRandom !== false ? "checked" : ""}> Use a random event photo when no photo is chosen</label>
      <label class="field"><span>Default theme for new visitors</span>
        <select data-path="theme.defaultMode">
          <option value="dark" ${settings.theme?.defaultMode === "dark" ? "selected" : ""}>Dark</option>
          <option value="light" ${settings.theme?.defaultMode === "light" ? "selected" : ""}>Light</option>
        </select>
      </label>`, collectBrand),

    contentCard("hero", "Home hero", "The first thing visitors see on the home page.", `
      ${textField("hero.title", "Headline", settings.hero.title)}
      ${textField("hero.subtitle", "Sub headline", settings.hero.subtitle)}
      ${textField("hero.location", "Location line", settings.hero.location)}
      ${textField("hero.primaryCtaLabel", "Primary button label", settings.hero.primaryCtaLabel)}
      ${textField("hero.ruleBookLabel", "Rule book button label", settings.hero.ruleBookLabel)}
      ${textField("hero.ruleBookUrl", "Rule book link", settings.hero.ruleBookUrl)}
      ${imageFieldHTML("hero.photoUrl", "Hero photo", settings.hero.photoUrl)}
      ${repeatHTML("hero.dates", settings.hero.dates, [
        { name: "day", placeholder: "27" },
        { name: "month", placeholder: "APR" },
      ], "Add date")}`, collectHero),

    contentCard("ticker", "Live banner", "The scrolling strip above the hero. Live and upcoming fixtures appear in it automatically; hide the strip here if you do not want it.", `
      <label class="checkbox-row"><input type="checkbox" data-path="banner.enabled" ${settings.banner?.enabled !== false ? "checked" : ""}> Show the live banner</label>
      ${textField("banner.label", "Banner label", settings.banner?.label || "LIVE NOW")}
      <p class="card-hint">A match shows as LIVE only between its day's date and its start time (for 2 hours). Add the date in Schedule → Days, and the time in the fixture.</p>
      <label class="checkbox-row"><input type="checkbox" data-path="ticker.enabled" ${settings.ticker.enabled ? "checked" : ""}> Show a notice in the banner</label>
      ${textField("ticker.text", "Notice text", settings.ticker.text)}`, collectTicker),

    contentCard("locations", "Event locations", "One map card for each sport. Type the latitude and longitude (for example 9.5916 and 76.5222). Each card shows a real map; a tap opens it in Google Maps. Leave the coordinates empty to hide a card.", `
      ${repeatHTML("locations", settings.locations || [], [
        { name: "event", placeholder: "Volleyball" },
        { name: "venue", placeholder: "Indoor court, main campus" },
        { name: "lat", placeholder: "9.5916" },
        { name: "lng", placeholder: "76.5222" },
        { name: "note", placeholder: "Gate 2, first floor (optional)", wide: true },
      ], "Add location")}`, collectLocations),

    contentCard("map", "Campus map & blueprint", "Optional big map on the home page and the campus blueprint image.", `
      ${textareaField("map.embedUrl", "Google Maps embed URL", settings.map.embedUrl)}
      ${textField("map.linkUrl", "Map link", settings.map.linkUrl)}
      ${textField("map.linkLabel", "Map link label", settings.map.linkLabel)}
      ${imageFieldHTML("blueprintUrl", "Campus blueprint", settings.blueprintUrl)}`, collectMap),

    contentCard("scoring", "Scoring & sponsors", "Points awarded for each podium finish.", `
      <div class="grid-3">
        ${numberField("points.first", "1st place", settings.points.first)}
        ${numberField("points.second", "2nd place", settings.points.second)}
        ${numberField("points.third", "3rd place", settings.points.third)}
      </div>
      ${textField("sponsorsTitle", "Sponsor section title", settings.sponsorsTitle)}`, collectScoring),

    contentCard("about", "About section", "Story, statistics and campus highlights.", `
      ${textField("about.kicker", "Kicker", settings.about.kicker)}
      ${textField("about.heading", "Heading", settings.about.heading)}
      ${textareaField("about.intro", "Intro paragraph", settings.about.intro)}
      ${repeatHTML("about.stats", settings.about.stats, [
        { name: "value", placeholder: "20+" },
        { name: "label", placeholder: "Medical colleges" },
      ], "Add statistic")}
      ${textField("about.hostKicker", "Host kicker", settings.about.hostKicker)}
      ${textField("about.hostTitle", "Host title", settings.about.hostTitle)}
      ${repeatHTML("about.hostParagraphs", settings.about.hostParagraphs.map((text) => ({ text })), [
        { name: "text", placeholder: "Paragraph", wide: true },
      ], "Add paragraph")}
      ${textField("about.highlightsTitle", "Highlights title", settings.about.highlightsTitle)}
      ${repeatHTML("about.highlights", settings.about.highlights.map((text) => ({ text })), [
        { name: "text", placeholder: "Campus highlight", wide: true },
      ], "Add highlight")}`, collectAbout),

    contentCard("clubs", "Organising clubs", "Shown in the footer of every page and in the about section. Upload a logo for each club, or type the name only. Leave empty to hide it.", `
      ${repeatHTML("clubs", settings.clubs, [
        { name: "name", placeholder: "Fuego Sports Club" },
        { name: "logoUrl", placeholder: "/media/... or https://...", type: "image" },
      ], "Add club")}`, collectClubs),

    contentCard("tribute", "Tribute / briefing", "A dedication or briefing block, for example “In loving memory of …”. Leave empty to hide it.", `
      ${textField("tribute.title", "Title", settings.tribute?.title)}
      ${textareaField("tribute.text", "Tribute text", settings.tribute?.text)}`, collectTribute),

    contentCard("documents", "Rule book & brochure", "Paste a link to the PDF (Google Drive, college site or any public URL). Empty links hide the buttons.", `
      ${textField("documents.ruleBookLabel", "Rule book button label", settings.documents?.ruleBookLabel)}
      ${textField("documents.ruleBookUrl", "Rule book URL", settings.documents?.ruleBookUrl)}
      ${textField("documents.brochureLabel", "Brochure button label", settings.documents?.brochureLabel)}
      ${textField("documents.brochureUrl", "Brochure URL", settings.documents?.brochureUrl)}`, collectDocuments),

    contentCard("footer", "Footer", "Tagline, copyright and credits.", `
      ${textField("footer.tagline", "Tagline", settings.footer.tagline)}
      ${textField("footer.copyright", "Copyright line", settings.footer.copyright)}
      ${textField("footer.credits", "Credits line", settings.footer.credits)}`, collectFooter),

    contentCard("contacts", "Contact people", "Shown in the footer with WhatsApp and call links.", `
      ${repeatHTML("contacts", settings.contacts, [
        { name: "name", placeholder: "Name" },
        { name: "role", placeholder: "Role" },
        { name: "phone", placeholder: "+919876543210" },
      ], "Add contact")}`, collectContacts),

    contentCard("socials", "Social links", "Icons in the footer.", `
      ${repeatHTML("socials", settings.socials, [
        { name: "label", placeholder: "Instagram" },
        { name: "url", placeholder: "https://instagram.com/..." },
        { name: "type", placeholder: "instagram", options: ["instagram", "whatsapp", "facebook", "youtube", "x", "website"] },
      ], "Add social link")}`, collectSocials),
  );

  wireContentCard(grid);
}

function selectField(path, label, value, options) {
  return `<label class="field"><span>${esc(label)}</span>
    <select data-path="${esc(path)}">
      ${options
        .map(
          (option) =>
            `<option value="${esc(option.value)}" ${
              String(value) === String(option.value) ? "selected" : ""
            }>${esc(option.label)}</option>`,
        )
        .join("")}
    </select>
  </label>`;
}

function toggleField(path, label, value, help = "") {
  return `<label class="checkbox-row"><input type="checkbox" data-path="${esc(path)}" ${
    value !== false ? "checked" : ""
  }> ${esc(label)}${help ? ` <small class="muted">${esc(help)}</small>` : ""}</label>`;
}

function colorField(path, label, value) {
  return `<label class="field"><span>${esc(label)}</span>
    <input type="color" data-path="${esc(path)}" value="${esc(value || "#000000")}">
  </label>`;
}

function numberRangeField(path, label, value, min, max) {
  return `<label class="field"><span>${esc(label)}</span>
    <input type="number" min="${min}" max="${max}" step="1" data-path="${esc(path)}" value="${esc(
      value ?? min,
    )}">
  </label>`;
}

/* A list the admin can drag, or move with the arrows, to set an order. */
function orderListHTML(path, rows, options = {}) {
  const list = (rows || [])
    .map(
      (row) => `<div class="order-row" draggable="true" data-id="${esc(row.id)}" data-label="${esc(
        row.label || row.id,
      )}">
        <span class="order-grip" aria-hidden="true">⋮⋮</span>
        ${
          options.labelInput
            ? `<input type="text" class="order-label" data-order-label value="${esc(row.label || "")}" placeholder="${esc(
                row.id,
              )}">`
            : `<strong>${esc(row.label || row.id)}</strong>`
        }
        <label class="order-toggle"><input type="checkbox" data-order-visible ${
          row.enabled !== false && row.visible !== false ? "checked" : ""
        }> Show</label>
        <div class="order-actions">
          <button type="button" class="icon-btn" data-order-up aria-label="Move up">↑</button>
          <button type="button" class="icon-btn" data-order-down aria-label="Move down">↓</button>
        </div>
      </div>`,
    )
    .join("");
  return `<div class="field">
      <span>${esc(options.title || "Order")}</span>
      <p class="card-hint">${esc(options.hint || "Drag a row, or use the arrows, to change the order.")}</p>
      <div class="order-list" data-order="${esc(path)}">${list}</div>
    </div>`;
}

function wireOrderLists(root) {
  root.querySelectorAll("[data-order]").forEach((list) => {
    if (list.dataset.ready) return;
    list.dataset.ready = "1";
    const move = (row, direction) => {
      const sibling = direction < 0 ? row.previousElementSibling : row.nextElementSibling;
      if (!sibling) return;
      if (direction < 0) list.insertBefore(row, sibling);
      else list.insertBefore(sibling, row);
    };
    list.addEventListener("click", (event) => {
      const row = event.target.closest(".order-row");
      if (!row) return;
      if (event.target.closest("[data-order-up]")) move(row, -1);
      if (event.target.closest("[data-order-down]")) move(row, 1);
    });
    list.addEventListener("dragstart", (event) => {
      const row = event.target.closest(".order-row");
      if (!row) return;
      row.classList.add("dragging");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", row.dataset.id || "");
    });
    list.addEventListener("dragend", () => {
      list.querySelectorAll(".order-row").forEach((row) => row.classList.remove("dragging"));
    });
    list.addEventListener("dragover", (event) => {
      event.preventDefault();
      const dragging = list.querySelector(".order-row.dragging");
      const target = event.target.closest(".order-row");
      if (!dragging || !target || dragging === target) return;
      const box = target.getBoundingClientRect();
      const after = event.clientY > box.top + box.height / 2;
      list.insertBefore(dragging, after ? target.nextSibling : target);
    });
  });
}

function readOrder(root, path, { labelInput = false } = {}) {
  const list = root.querySelector(`[data-order="${CSS.escape(path)}"]`);
  if (!list) return [];
  return [...list.querySelectorAll(".order-row")].map((row) => ({
    id: row.dataset.id,
    label: labelInput
      ? row.querySelector("[data-order-label]")?.value.trim() || row.dataset.label || row.dataset.id
      : row.dataset.label || row.dataset.id,
    enabled: row.querySelector("[data-order-visible]")?.checked !== false,
  }));
}

function textField(path, label, value, options = {}) {
  return `<label class="field"><span>${esc(label)}</span>
    <input type="text" data-path="${esc(path)}" value="${esc(value ?? "")}" placeholder="${esc(
      options.placeholder || "",
    )}" ${options.required ? "required" : ""}>
  </label>`;
}

function numberField(path, label, value) {
  return `<label class="field"><span>${esc(label)}</span>
    <input type="number" min="0" step="1" data-path="${esc(path)}" value="${esc(value ?? 0)}">
  </label>`;
}

function textareaField(path, label, value) {
  return `<label class="field"><span>${esc(label)}</span>
    <textarea data-path="${esc(path)}">${esc(value ?? "")}</textarea>
  </label>`;
}

function imageFieldHTML(path, label, value) {
  return `<div class="field" style="text-transform:none;">
      <span style="text-transform:uppercase;font-size:12px;letter-spacing:.4px;">${esc(label)}</span>
      <div class="image-field" data-image-field data-path="${esc(path)}" data-url="${esc(value || "")}">
        <img class="image-preview" src="${esc(value || "")}" alt="" style="${value ? "" : "opacity:.35;"}">
        <div class="image-controls">
          <button type="button" class="icon-btn" data-upload>Upload image</button>
          <button type="button" class="icon-btn danger" data-clear>Remove</button>
          <small>JPG, PNG, WebP — max 8 MB</small>
        </div>
        <input type="file" accept="image/*" hidden>
      </div>
    </div>`;
}

function repeatHTML(path, rows, fields, addLabel) {
  const rowsHTML = (rows || [])
    .map((row) => repeatRowHTML(fields, row))
    .join("");
  return `<div class="field" style="text-transform:none;">
      <span style="text-transform:uppercase;font-size:12px;letter-spacing:.4px;">${esc(addLabel.replace(
        /^Add /,
        "",
      ))}</span>
      <div class="repeatable" data-repeat="${esc(path)}" data-fields="${esc(
        JSON.stringify(
          fields.map((field) => ({
            name: field.name,
            options: field.options || null,
            type: field.type || null,
            placeholder: field.placeholder || null,
          })),
        ),
      )}">
        ${rowsHTML}
      </div>
      <button type="button" class="icon-btn repeat-add" data-add-row>+ ${esc(addLabel)}</button>
    </div>`;
}

function repeatRowHTML(fields, row = {}) {
  const gridClass = fields.length >= 3 ? "three" : fields.length === 2 ? "two" : "";
  const inputs = fields
    .map((field) => {
      if (field.options) {
        return `<select data-row-field="${esc(field.name)}">
          ${field.options
            .map(
              (option) =>
                `<option value="${esc(option)}" ${
                  row[field.name] === option ? "selected" : ""
                }>${esc(option)}</option>`,
            )
            .join("")}
        </select>`;
      }
      if (field.wide) {
        return `<textarea data-row-field="${esc(field.name)}" placeholder="${esc(
          field.placeholder || "",
        )}" style="min-height:64px;">${esc(row[field.name] || "")}</textarea>`;
      }
      if (field.type === "image") {
        const src = String(row[field.name] || "");
        return `<div class="row-image-field" data-row-image>
          <img src="${esc(src)}" alt="" class="row-image-preview" style="${
            src ? "" : "opacity:.3;"
          }">
          <input type="text" data-row-field="${esc(field.name)}" placeholder="${esc(
            field.placeholder || "/media/... or https://...",
          )}" value="${esc(src)}">
          <button type="button" class="icon-btn" data-row-upload>Upload logo</button>
          <input type="file" accept="image/*" hidden>
        </div>`;
      }
      return `<input type="text" data-row-field="${esc(field.name)}" placeholder="${esc(
        field.placeholder || field.name,
      )}" value="${esc(row[field.name] || "")}">`;
    })
    .join("");
  return `<div class="repeat-row">
      <div class="repeat-fields ${gridClass}">${inputs}</div>
      <button type="button" class="icon-btn danger" data-remove-row>✕</button>
    </div>`;
}

function contentCard(id, title, hint, bodyHTML, collect) {
  const card = document.createElement("div");
  card.className = "content-card";
  card.dataset.card = id;
  card.innerHTML = `
    <h3>${esc(title)}</h3>
    <p class="card-hint">${esc(hint)}</p>
    ${bodyHTML}
    <div class="card-foot">
      <button type="button" class="btn btn-primary admin-btn-sm card-save" data-save-card>Save changes</button>
      <button type="button" class="btn btn-ghost admin-btn-sm" data-reset-card>Reset to default</button>
    </div>`;
  card._collect = collect;
  return card;
}

function wireContentCard(root) {
  root.querySelectorAll("[data-image-field]").forEach((field) => {
    const input = field.querySelector('input[type="file"]');
    const preview = field.querySelector(".image-preview");
    field.querySelector("[data-upload]").addEventListener("click", () => input.click());
    field.querySelector("[data-clear]").addEventListener("click", () => {
      field.dataset.url = "";
      preview.src = "";
      preview.style.opacity = "0.35";
    });
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const url = await uploadImage(file);
        field.dataset.url = url;
        preview.src = url;
        preview.style.opacity = "1";
        toast("Image uploaded — remember to save this card");
      } catch (error) {
        toast(error.message, "error");
      } finally {
        input.value = "";
      }
    });
  });

  root.querySelectorAll("[data-row-image]").forEach((box) => {
    const input = box.querySelector('input[type="file"]');
    const text = box.querySelector("input[data-row-field]");
    const preview = box.querySelector(".row-image-preview");
    box.querySelector("[data-row-upload]").addEventListener("click", () => input.click());
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const url = await uploadImage(file);
        text.value = url;
        preview.src = url;
        preview.style.opacity = "1";
        toast("Logo uploaded — remember to save this card");
      } catch (error) {
        toast(error.message, "error");
      } finally {
        input.value = "";
      }
    });
  });

  root.querySelectorAll("[data-repeat]").forEach((list) => {
    const fields = JSON.parse(list.dataset.fields);
    const fullFields = fields.map((field) => ({
      ...field,
      options: field.options,
      wide: list.dataset.repeat === "about.hostParagraphs" || list.dataset.repeat === "about.highlights",
    }));
    list.parentElement.querySelector("[data-add-row]").addEventListener("click", () => {
      list.insertAdjacentHTML("beforeend", repeatRowHTML(fullFields, {}));
      wireRemoveRows(list);
    });
    wireRemoveRows(list);
  });

  root.querySelectorAll("[data-reset-card]").forEach((button) => {
    button.addEventListener("click", async () => {
      const card = button.closest(".content-card");
      const path = card.querySelector("[data-path]")?.dataset.path || "";
      const section = path.split(".")[0];
      if (!section) return toast("Nothing to reset on this card", "error");
      const ok = await confirmDialog(
        "Reset this section?",
        `Every setting in "${section}" goes back to the built-in default. Save or publish after this.`,
      );
      if (!ok) return;
      try {
        await api("/api/admin/reset", { method: "POST", body: { section } });
        toast("Section reset to default. Publish to make it live.");
        await loadData();
      } catch (error) {
        toast(error.message, "error");
      }
    });
  });

  root.querySelectorAll("[data-save-card]").forEach((button) => {
    button.addEventListener("click", async () => {
      const card = button.closest(".content-card");
      try {
        const payload = card._collect(card);
        await api("/api/admin/settings", { method: "PUT", body: payload });
        toast("Saved as a draft. Press Publish changes to show it on the site.");
        await loadData();
      } catch (error) {
        toast(error.message, "error");
      }
    });
  });
}

function wireRemoveRows(list) {
  list.querySelectorAll("[data-remove-row]").forEach((button) => {
    if (button.dataset.wired) return;
    button.dataset.wired = "1";
    button.addEventListener("click", () => button.closest(".repeat-row")?.remove());
  });
}

/* ----------------------------- collectors --------------------------- */

function readPath(root, path) {
  const input = root.querySelector(`[data-path="${CSS.escape(path)}"]`);
  if (!input) return "";
  if (input.type === "checkbox") return input.checked;
  return input.value.trim();
}

function readImage(root, path) {
  const field = root.querySelector(`[data-image-field][data-path="${CSS.escape(path)}"]`);
  return field ? field.dataset.url || "" : "";
}

function readRepeat(root, path, fields) {
  const list = root.querySelector(`[data-repeat="${CSS.escape(path)}"]`);
  if (!list) return [];
  return $$(".repeat-row", list)
    .map((row) => {
      const item = {};
      for (const field of fields) {
        const input = row.querySelector(`[data-row-field="${CSS.escape(field)}"]`);
        item[field] = input ? input.value.trim() : "";
      }
      return item;
    })
    .filter((item) => Object.values(item).some(Boolean));
}

function collectBrand(card) {
  return {
    brand: {
      name: readPath(card, "brand.name"),
      version: readPath(card, "brand.version"),
      logoUrl: readImage(card, "brand.logoUrl"),
    },
    theme: {
      accent: readPath(card, "theme.accent"),
      accentHover: readPath(card, "theme.accentHover"),
      bg: readPath(card, "theme.bg"),
      surface: readPath(card, "theme.surface"),
      surface2: readPath(card, "theme.surface2"),
      line: readPath(card, "theme.line"),
      text: readPath(card, "theme.text"),
      muted: readPath(card, "theme.muted"),
      nav: readPath(card, "theme.nav"),
      footer: readPath(card, "theme.footer"),
      backgroundUrl: readImage(card, "theme.backgroundUrl"),
      backgroundRandom: readPath(card, "theme.backgroundRandom"),
      defaultMode: readPath(card, "theme.defaultMode"),
    },
  };
}

function collectLocations(card) {
  return { locations: readRepeat(card, "locations", ["event", "venue", "lat", "lng", "note"]) };
}

function collectHero(card) {
  return {
    hero: {
      title: readPath(card, "hero.title"),
      subtitle: readPath(card, "hero.subtitle"),
      location: readPath(card, "hero.location"),
      primaryCtaLabel: readPath(card, "hero.primaryCtaLabel"),
      ruleBookLabel: readPath(card, "hero.ruleBookLabel"),
      ruleBookUrl: readPath(card, "hero.ruleBookUrl"),
      photoUrl: readImage(card, "hero.photoUrl"),
      dates: readRepeat(card, "hero.dates", ["day", "month"]),
    },
  };
}

function collectTicker(card) {
  return {
    banner: {
      enabled: readPath(card, "banner.enabled"),
      label: readPath(card, "banner.label"),
    },
    ticker: { enabled: readPath(card, "ticker.enabled"), text: readPath(card, "ticker.text") },
  };
}

function collectMap(card) {
  return {
    map: {
      embedUrl: readPath(card, "map.embedUrl"),
      linkUrl: readPath(card, "map.linkUrl"),
      linkLabel: readPath(card, "map.linkLabel"),
      directions: readRepeat(card, "map.directions", ["from", "details"]),
    },
    blueprintUrl: readImage(card, "blueprintUrl"),
  };
}

function collectClubs(card) {
  return { clubs: readRepeat(card, "clubs", ["name", "logoUrl"]) };
}

function collectTribute(card) {
  return {
    tribute: {
      title: readPath(card, "tribute.title"),
      text: readPath(card, "tribute.text"),
    },
  };
}

function collectDocuments(card) {
  return {
    documents: {
      ruleBookUrl: readPath(card, "documents.ruleBookUrl"),
      ruleBookLabel: readPath(card, "documents.ruleBookLabel"),
      brochureUrl: readPath(card, "documents.brochureUrl"),
      brochureLabel: readPath(card, "documents.brochureLabel"),
    },
  };
}

function collectScoring(card) {
  return {
    points: {
      first: Number(readPath(card, "points.first")) || 0,
      second: Number(readPath(card, "points.second")) || 0,
      third: Number(readPath(card, "points.third")) || 0,
    },
    sponsorsTitle: readPath(card, "sponsorsTitle"),
  };
}

function collectAbout(card) {
  return {
    about: {
      kicker: readPath(card, "about.kicker"),
      heading: readPath(card, "about.heading"),
      intro: readPath(card, "about.intro"),
      stats: readRepeat(card, "about.stats", ["value", "label"]),
      hostKicker: readPath(card, "about.hostKicker"),
      hostTitle: readPath(card, "about.hostTitle"),
      hostParagraphs: readRepeat(card, "about.hostParagraphs", ["text"]).map((row) => row.text),
      highlightsTitle: readPath(card, "about.highlightsTitle"),
      highlights: readRepeat(card, "about.highlights", ["text"]).map((row) => row.text),
    },
  };
}

function collectFooter(card) {
  return {
    footer: {
      tagline: readPath(card, "footer.tagline"),
      copyright: readPath(card, "footer.copyright"),
      credits: readPath(card, "footer.credits"),
    },
  };
}

function collectContacts(card) {
  return { contacts: readRepeat(card, "contacts", ["name", "role", "phone"]) };
}

function collectSocials(card) {
  return { socials: readRepeat(card, "socials", ["label", "url", "type"]) };
}

/* ------------------------------ security ---------------------------- */

function renderSecurity() {
  const data = state.data;
  const note = $("#passwordNote");
  if (data.passwordManagedBySecret) {
    note.textContent =
      "This deployment verifies the ADMIN_PASSWORD secret, so the password form is disabled here. Rotate the secret to change it.";
    $("#passwordForm").querySelectorAll("input, button").forEach((node) => (node.disabled = true));
  } else {
    note.textContent = data.usingDefaultPassword
      ? "You are using the default password (smrithi2026). Change it now."
      : "Password updated. Use at least 8 characters and share it only with the core team.";
    $("#passwordForm").querySelectorAll("input, button").forEach((node) => (node.disabled = false));
  }
}

$("#passwordForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const current = $("#currentPassword").value;
  const next = $("#newPassword").value;
  const confirm = $("#confirmPassword").value;
  if (next !== confirm) return toast("New passwords do not match", "error");
  try {
    await api("/api/admin/password", {
      method: "POST",
      body: { currentPassword: current, newPassword: next },
    });
    event.target.reset();
    toast("Password updated");
    await loadData();
  } catch (error) {
    toast(error.message, "error");
  }
});

async function exportBackup() {
  try {
    const response = await fetch("/api/admin/backup", { credentials: "same-origin" });
    if (!response.ok) throw new Error("Could not build backup");
    const blob = await response.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `smrithi-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast("Backup downloaded");
  } catch (error) {
    toast(error.message, "error");
  }
}

async function importBackup(file) {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const content = parsed.content || parsed;
    const ok = await confirmDialog(
      "Restore this backup?",
      "Teams, fixtures, results, sponsors, gallery and content will be replaced by the backup.",
    );
    if (!ok) return;
    const result = await api("/api/admin/backup", { method: "POST", body: { content } });
    toast(`Restored ${result.imported} records`);
    await loadData();
  } catch (error) {
    toast(error.message, "error");
  }
}

/* ------------------------- modal form factory ----------------------- */

let activeModal = null;

function closeModal() {
  $("#modalRoot").classList.remove("open");
  $("#modalRoot").innerHTML = "";
  activeModal = null;
}

function openForm({ title, subtitle, fields, values = {}, submitLabel = "Save", wide, onSubmit }) {
  const body = fields
    .map((field) => {
      const value = values[field.name] ?? field.default ?? "";
      const required = field.required ? "required" : "";
      if (field.type === "select") {
        return `<label class="field"><span>${esc(field.label)}</span>
          <select data-field="${esc(field.name)}" ${required}>
            ${field.options
              .map(
                (option) =>
                  `<option value="${esc(option.value)}" ${
                    String(value) === String(option.value) ? "selected" : ""
                  }>${esc(option.label)}</option>`,
              )
              .join("")}
          </select>
        </label>`;
      }
      if (field.type === "textarea") {
        return `<label class="field"><span>${esc(field.label)}</span>
          <textarea data-field="${esc(field.name)}" placeholder="${esc(
            field.placeholder || "",
          )}" ${required}>${esc(value)}</textarea>
        </label>`;
      }
      if (field.type === "number") {
        return `<label class="field"><span>${esc(field.label)}</span>
          <input type="number" data-field="${esc(field.name)}" value="${esc(value)}" ${required}>
        </label>`;
      }
      if (field.type === "checkbox") {
        return `<label class="checkbox-row"><input type="checkbox" data-field="${esc(
          field.name,
        )}" ${value ? "checked" : ""}> ${esc(field.label)}</label>`;
      }
      if (field.type === "image") {
        return `<div class="field" style="text-transform:none;">
            <span style="text-transform:uppercase;font-size:12px;letter-spacing:.4px;">${esc(field.label)}</span>
            <div class="image-field" data-image-field data-field="${esc(field.name)}" data-url="${esc(value)}">
              <img class="image-preview" src="${esc(value)}" alt="" style="${value ? "" : "opacity:.35;"}">
              <div class="image-controls">
                <button type="button" class="icon-btn" data-upload>Upload image</button>
                <button type="button" class="icon-btn danger" data-clear>Remove</button>
                <small>JPG, PNG, WebP — max 8 MB</small>
              </div>
              <input type="file" accept="image/*" hidden>
            </div>
          </div>`;
      }
      return `<label class="field"><span>${esc(field.label)}</span>
        <input type="text" data-field="${esc(field.name)}" value="${esc(value)}" placeholder="${esc(
          field.placeholder || "",
        )}" ${required}>
      </label>`;
    })
    .join("");

  const root = $("#modalRoot");
  root.innerHTML = `<div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">
      <div class="modal-head">
        <div>
          <h2>${esc(title)}</h2>
          ${subtitle ? `<p>${esc(subtitle)}</p>` : ""}
        </div>
        <button type="button" class="modal-close" data-close>✕</button>
      </div>
      <form class="modal-body" id="modalForm">${body}<p class="modal-error" id="modalError"></p></form>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost admin-btn-sm" data-close>Cancel</button>
        <button type="submit" form="modalForm" class="btn btn-primary admin-btn-sm">${esc(submitLabel)}</button>
      </div>
    </div>`;
  root.classList.add("open");

  root.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", closeModal));
  root.addEventListener("click", (event) => {
    if (event.target === root) closeModal();
  });

  root.querySelectorAll("[data-image-field]").forEach((field) => {
    const input = field.querySelector('input[type="file"]');
    const preview = field.querySelector(".image-preview");
    field.querySelector("[data-upload]").addEventListener("click", () => input.click());
    field.querySelector("[data-clear]").addEventListener("click", () => {
      field.dataset.url = "";
      preview.src = "";
      preview.style.opacity = "0.35";
    });
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const url = await uploadImage(file);
        field.dataset.url = url;
        preview.src = url;
        preview.style.opacity = "1";
        toast("Image uploaded");
      } catch (error) {
        toast(error.message, "error");
      } finally {
        input.value = "";
      }
    });
  });

  activeModal = { fields, onSubmit };

  $("#modalForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const error = $("#modalError");
    error.textContent = "";
    const values = {};
    for (const field of fields) {
      if (field.type === "image") {
        const node = root.querySelector(`[data-image-field][data-field="${CSS.escape(field.name)}"]`);
        values[field.name] = node?.dataset.url || "";
      } else if (field.type === "checkbox") {
        const node = root.querySelector(`input[type="checkbox"][data-field="${CSS.escape(field.name)}"]`);
        values[field.name] = Boolean(node?.checked);
      } else {
        const node = root.querySelector(`[data-field="${CSS.escape(field.name)}"]`);
        values[field.name] = node ? node.value.trim() : "";
      }
      if (field.required && !values[field.name]) {
        error.textContent = `${field.label} is required`;
        return;
      }
    }
    const submit = root.querySelector('.modal-foot button[type="submit"]');
    submit.disabled = true;
    try {
      await onSubmit(values);
      closeModal();
      toast("Saved");
      await loadData();
    } catch (err) {
      error.textContent = err.message;
    } finally {
      submit.disabled = false;
    }
  });

  document.addEventListener("keydown", function onKey(event) {
    if (event.key === "Escape") {
      closeModal();
      document.removeEventListener("keydown", onKey);
    }
  });
}

function confirmDialog(title, message) {
  return new Promise((resolve) => {
    const root = $("#modalRoot");
    root.innerHTML = `<div class="modal" role="dialog" aria-modal="true" style="max-width:460px;">
        <div class="modal-head"><div><h2>${esc(title)}</h2><p>${esc(message)}</p></div></div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost admin-btn-sm" data-no>Cancel</button>
          <button type="button" class="btn btn-danger admin-btn-sm" data-yes>Delete</button>
        </div>
      </div>`;
    root.classList.add("open");
    const finish = (value) => {
      root.classList.remove("open");
      root.innerHTML = "";
      resolve(value);
    };
    root.querySelector("[data-yes]").addEventListener("click", () => finish(true));
    root.querySelector("[data-no]").addEventListener("click", () => finish(false));
    root.addEventListener("click", (event) => {
      if (event.target === root) finish(false);
    });
  });
}

async function removeRecord(table, id, label) {
  const ok = await confirmDialog(`Delete this ${label}?`, "This action cannot be undone.");
  if (!ok) return;
  await run(() => api(`/api/admin/${table}/${encodeURIComponent(id)}`, { method: "DELETE" }), `${label} deleted`);
}

async function run(action, message = "Saved") {
  try {
    await action();
    toast(message);
    await loadData();
  } catch (error) {
    toast(error.message, "error");
  }
}

/* --------------- homepage, theme, navigation and more --------------- */

/* The dashboard edits the draft. When no draft exists it edits the live copy. */
function liveSettings() {
  return state.data?.draft || state.data?.settings || {};
}

const FONT_OPTIONS = [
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
const fontOptions = (current) =>
  FONT_OPTIONS.map((name) => ({ value: name, label: name === "system-ui" ? "System font" : name })).map(
    (option) => ({ ...option, value: option.value === current ? current : option.value }),
  );

function renderHomepage() {
  const settings = liveSettings();
  const grid = $("#homepageGrid");
  grid.innerHTML = "";
  grid.append(
    contentCard(
      "home-blocks",
      "Home page sections",
      "Drag a section, or use the arrows, to change the order. Untick Show to hide a section. The sponsor strip stays last by default.",
      `
      ${orderListHTML("home.blocks", settings.home?.blocks || [], {
        title: "Sections, top to bottom",
      })}
      <div class="grid-2">
        ${selectField("home.spacing", "Space between sections", settings.home?.spacing, [
          { value: "compact", label: "Compact" },
          { value: "normal", label: "Normal" },
          { value: "roomy", label: "Roomy" },
        ])}
        ${selectField("home.align", "Hero alignment", settings.home?.align, [
          { value: "left", label: "Left" },
          { value: "center", label: "Centered" },
        ])}
      </div>
      ${toggleField("home.animations", "Enable animations", settings.home?.animations)}
      ${toggleField("home.showCountdown", "Show the countdown", settings.home?.showCountdown)}`,
      collectHome,
    ),
    contentCard(
      "hero-copy",
      "Hero text and buttons",
      "The first block visitors see. Change the headline, the buttons and the photo here.",
      `
      ${textField("hero.title", "Headline", settings.hero?.title)}
      ${textField("hero.subtitle", "Sub headline", settings.hero?.subtitle)}
      ${textField("hero.location", "Location line", settings.hero?.location)}
      ${textField("hero.primaryCtaLabel", "Primary button label", settings.hero?.primaryCtaLabel)}
      ${selectField("hero.primaryCtaTarget", "Primary button opens", settings.hero?.primaryCtaTarget || "leaderboard", [
        { value: "leaderboard", label: "Leaderboard" },
        { value: "schedule", label: "Events / schedule" },
        { value: "results", label: "Results" },
        { value: "gallery", label: "Gallery" },
        { value: "about", label: "About" },
      ])}
      ${imageFieldHTML("hero.photoUrl", "Hero photo", settings.hero?.photoUrl)}
      ${repeatHTML(
        "hero.dates",
        settings.hero?.dates || [],
        [
          { name: "day", placeholder: "20" },
          { name: "month", placeholder: "MAR" },
        ],
        "Add date",
      )}`,
      collectHeroBlock,
    ),
    contentCard(
      "countdown",
      "Countdown",
      "Leave the date empty to count down to the first fest day in Schedule → Days. A date here wins.",
      `
      ${textField("home.countdownDate", "Countdown date (YYYY-MM-DD)", settings.home?.countdownDate, {
        placeholder: "2027-03-20",
      })}
      ${textField("home.countdownTime", "Start time (HH:MM)", settings.home?.countdownTime, {
        placeholder: "09:00",
      })}
      ${textField("home.countdownLabel", "Kicker text", settings.home?.countdownLabel, {
        placeholder: "Countdown to glory",
      })}`,
      collectCountdown,
    ),
  );
  wireContentCard(grid);
  wireOrderLists(grid);
}

function renderTheme() {
  const settings = liveSettings();
  const grid = $("#themeGrid");
  grid.innerHTML = "";
  grid.append(
    contentCard(
      "colours",
      "Colours",
      "Every colour on the public site. Save, preview, then publish.",
      `
      <div class="grid-2">
        ${colorField("theme.accent", "Accent (buttons, links, active menu)", settings.theme?.accent)}
        ${colorField("theme.accentHover", "Accent hover", settings.theme?.accentHover)}
        ${colorField("theme.bg", "Page background", settings.theme?.bg)}
        ${colorField("theme.surface", "Cards and panels", settings.theme?.surface)}
        ${colorField("theme.surface2", "Second background", settings.theme?.surface2)}
        ${colorField("theme.line", "Borders and lines", settings.theme?.line)}
        ${colorField("theme.text", "Headings and main text", settings.theme?.text)}
        ${colorField("theme.muted", "Small and muted text", settings.theme?.muted)}
        ${colorField("theme.nav", "Side menu", settings.theme?.nav)}
        ${colorField("theme.footer", "Footer", settings.theme?.footer)}
      </div>
      ${imageFieldHTML("theme.backgroundUrl", "Background photo", settings.theme?.backgroundUrl)}
      ${toggleField(
        "theme.backgroundRandom",
        "Use a random event photo when no background is chosen",
        settings.theme?.backgroundRandom,
      )}
      ${selectField("theme.defaultMode", "Theme for new visitors", settings.theme?.defaultMode, [
        { value: "dark", label: "Dark" },
        { value: "light", label: "Light" },
      ])}`,
      collectColours,
    ),
    contentCard(
      "typography",
      "Fonts and sizes",
      "Pick from common web fonts. Sizes apply to the whole public site.",
      `
      <div class="grid-2">
        ${selectField("look.headingFont", "Heading font", settings.look?.headingFont, fontOptions(settings.look?.headingFont))}
        ${selectField("look.bodyFont", "Body font", settings.look?.bodyFont, fontOptions(settings.look?.bodyFont))}
        ${numberRangeField("look.baseSize", "Base text size (px)", settings.look?.baseSize, 12, 22)}
        ${numberRangeField("look.headingScale", "Heading size (%)", settings.look?.headingScale, 70, 150)}
        ${numberRangeField("look.desktopScale", "Desktop text scale (%)", settings.look?.desktopScale, 80, 120)}
        ${numberRangeField("look.mobileScale", "Phone text scale (%)", settings.look?.mobileScale, 80, 120)}
      </div>`,
      collectLookFonts,
    ),
    contentCard(
      "cards",
      "Cards and buttons",
      "Corner roundness, shadows and button shape.",
      `
      <div class="grid-2">
        ${numberRangeField("look.radius", "Card corner radius (px)", settings.look?.radius, 0, 40)}
        ${numberRangeField("look.shadow", "Shadow strength (0-60)", settings.look?.shadow, 0, 60)}
        ${numberRangeField("look.buttonRadius", "Button radius (999 = pill)", settings.look?.buttonRadius, 0, 999)}
        ${selectField("look.buttonCase", "Button text case", settings.look?.buttonCase, [
          { value: "none", label: "As typed" },
          { value: "upper", label: "UPPER CASE" },
          { value: "lower", label: "lower case" },
        ])}
      </div>
      ${toggleField("look.gradient", "Gradient and glass shading on cards", settings.look?.gradient)}
      ${imageFieldHTML("advanced.defaultImage", "Default image (used when an event has no poster)", liveSettings().advanced?.defaultImage)}`,
      collectLookCards,
    ),
  );
  wireContentCard(grid);
}

function renderNavigation() {
  const settings = liveSettings();
  const grid = $("#navigationGrid");
  const footerLinks = settings.nav?.footerLinks || [];
  const footerHTML = (settings.nav?.items || [])
    .map(
      (item) => `<label class="check-chip"><input type="checkbox" data-footer-id="${esc(item.id)}" ${
        footerLinks.includes(item.id) ? "checked" : ""
      }> ${esc(item.label)}</label>`,
    )
    .join("");
  grid.innerHTML = "";
  grid.append(
    contentCard(
      "nav-items",
      "Menu items",
      "Rename an item, hide it, or drag it to a new place. A hidden item is removed from the menu, the footer links and the page itself.",
      `
      ${orderListHTML("nav.items", settings.nav?.items || [], {
        title: "Menu, top to bottom",
        labelInput: true,
      })}
      <div class="field">
        <span>Footer quick links</span>
        <p class="card-hint">Pick the links shown in the footer. Save this card to apply.</p>
        <div class="check-chip-row">${footerHTML}</div>
      </div>`,
      collectNavigation,
    ),
  );
  wireContentCard(grid);
  wireOrderLists(grid);
}

function renderCarousel() {
  const settings = liveSettings();
  const grid = $("#carouselGrid");
  grid.innerHTML = "";
  grid.append(
    contentCard(
      "carousel-settings",
      "Carousel and scrolling",
      "These values control the event rail on the home page and the sponsor rows.",
      `
      ${toggleField("carousel.auto", "Automatic scrolling", settings.carousel?.auto)}
      ${numberRangeField("carousel.interval", "Move to the next card every (milliseconds)", settings.carousel?.interval, 1500, 20000)}
      ${numberRangeField("carousel.gap", "Space between cards (px)", settings.carousel?.gap, 0, 60)}
      ${numberRangeField("carousel.visible", "Sponsor cards across the row (0 = automatic)", settings.carousel?.visible, 0, 8)}
      ${toggleField("carousel.arrows", "Show previous / next arrows", settings.carousel?.arrows)}
      ${toggleField("carousel.smooth", "Smooth scrolling movement", settings.carousel?.smooth)}
      ${toggleField("carousel.swipe", "Allow drag and finger swipe", settings.carousel?.swipe)}
      <p class="card-hint">Manual scrolling and swiping always stay available when swipe is on.</p>`,
      collectCarousel,
    ),
  );
  wireContentCard(grid);
}

function renderLeaderboardSettings() {
  const settings = liveSettings();
  const grid = $("#leaderboardGrid");
  grid.innerHTML = "";
  grid.append(
    contentCard(
      "leaderboard-settings",
      "Leaderboard display",
      "These options change only how the table looks. Ranks and points always come from published results.",
      `
      ${toggleField("leaderboard.visible", "Show the leaderboard page", settings.leaderboard?.visible)}
      ${toggleField("leaderboard.showPodium", "Show the top-three podium", settings.leaderboard?.showPodium)}
      ${toggleField("leaderboard.showLogos", "Show college logos in the table", settings.leaderboard?.showLogos)}
      ${toggleField("leaderboard.showMedals", "Show the medal tally switch", settings.leaderboard?.showMedals)}
      ${numberRangeField("leaderboard.maxRows", "Colleges shown (0 = all)", settings.leaderboard?.maxRows, 0, 200)}
      ${selectField("leaderboard.position", "Order on the page", settings.leaderboard?.position, [
        { value: "before", label: "Leaderboard before results" },
        { value: "after", label: "Leaderboard after results" },
      ])}
      ${selectField("theme.leaderboardStyle", "Rank badge style", settings.theme?.leaderboardStyle || "rank", [
        { value: "rank", label: "Rank numbers" },
      ])}`,
      collectLeaderboard,
    ),
    contentCard(
      "scoring",
      "Points for each place",
      "Points decide the ranking. Change them here and the table recalculates at once.",
      `
      <div class="grid-3">
        ${numberField("points.first", "1st place", settings.points?.first)}
        ${numberField("points.second", "2nd place", settings.points?.second)}
        ${numberField("points.third", "3rd place", settings.points?.third)}
      </div>`,
      collectScoring,
    ),
  );
  wireContentCard(grid);
}

function renderVenues() {
  const settings = liveSettings();
  const grid = $("#venuesGrid");
  grid.innerHTML = "";
  grid.append(
    contentCard(
      "venue-list",
      "Venues",
      "One card for each place. A card needs a latitude and a longitude to show a map. Leave both empty to hide that card.",
      `
      ${repeatHTML(
        "locations",
        settings.locations || [],
        [
          { name: "event", placeholder: "Volleyball" },
          { name: "venue", placeholder: "Indoor court, main campus" },
          { name: "lat", placeholder: "9.5916" },
          { name: "lng", placeholder: "76.5222" },
          { name: "note", placeholder: "Gate 2, first floor", wide: true },
        ],
        "Add venue",
      )}`,
      collectVenues,
    ),
    contentCard(
      "venue-map",
      "Campus map and blueprint",
      "The big map on the home page and the venue blueprint image.",
      `
      ${textareaField("map.embedUrl", "Google Maps embed URL", settings.map?.embedUrl)}
      ${textField("map.linkUrl", "Map link", settings.map?.linkUrl)}
      ${textField("map.linkLabel", "Map link label", settings.map?.linkLabel)}
      ${imageFieldHTML("blueprintUrl", "Venue blueprint image", settings.blueprintUrl)}`,
      collectVenueMap,
    ),
  );
  wireContentCard(grid);
}

function renderCommitteeAdmin() {
  const settings = liveSettings();
  const grid = $("#committeeAdminGrid");
  grid.innerHTML = "";
  grid.append(
    contentCard(
      "contacts",
      "Convenor, co-convenor and committee",
      "Each person appears in the footer and on the committee page. Set the role to Convenor or Co-convenor for the main two.",
      `
      ${repeatHTML(
        "contacts",
        settings.contacts || [],
        [
          { name: "name", placeholder: "Name" },
          { name: "role", placeholder: "Convenor" },
          { name: "phone", placeholder: "+919876543210" },
          { name: "email", placeholder: "name@college.edu" },
        ],
        "Add person",
      )}`,
      collectContacts,
    ),
    contentCard(
      "socials",
      "Social media links",
      "Icons in the footer. Leave a link empty to hide that icon.",
      repeatHTML(
        "socials",
        settings.socials || [],
        [
          { name: "label", placeholder: "Instagram" },
          { name: "url", placeholder: "https://instagram.com/..." },
          {
            name: "type",
            placeholder: "instagram",
            options: ["instagram", "whatsapp", "facebook", "youtube", "x", "website"],
          },
        ],
        "Add social link",
      ),
      collectSocials,
    ),
    contentCard(
      "clubs",
      "Sports club and student union",
      "Names and logos shown in the about section and the footer.",
      repeatHTML(
        "clubs",
        settings.clubs || [],
        [
          { name: "name", placeholder: "Fuego Sports Club" },
          { name: "logoUrl", placeholder: "/media/... or https://...", type: "image" },
        ],
        "Add club",
      ),
      collectClubs,
    ),
  );
  wireContentCard(grid);
}

function renderAdvanced() {
  const settings = liveSettings();
  const adv = settings.advanced || {};
  const grid = $("#advancedGrid");
  grid.innerHTML = "";
  grid.append(
    contentCard(
      "advanced-seo",
      "Browser title, description and favicon",
      "The title on the browser tab and the short text search engines show. Leave empty to build them from the fest name.",
      `
      ${textField("advanced.title", "Browser title", adv.title, { placeholder: "SMRITHI 2026 | Sports Fest" })}
      ${textareaField("advanced.description", "Browser description", adv.description)}
      ${imageFieldHTML("advanced.faviconUrl", "Favicon (small tab icon)", adv.faviconUrl)}`,
      collectAdvSeo,
    ),
    contentCard(
      "advanced-notice",
      "Announcement and loading screen",
      "A notice strip shows above every page. The loading screen covers the page for one second while it opens.",
      `
      ${toggleField("advanced.announcement.enabled", "Show the announcement strip", adv.announcement?.enabled)}
      ${textField("advanced.announcement.text", "Announcement text", adv.announcement?.text)}
      ${toggleField("advanced.loading.enabled", "Show a loading screen", adv.loading?.enabled)}
      ${textField("advanced.loading.text", "Loading text", adv.loading?.text, { placeholder: "LOADING SMRITHI" })}`,
      collectAdvNotice,
    ),
    contentCard(
      "advanced-maintenance",
      "Maintenance mode",
      "When this is on, visitors see a short notice instead of the site. You stay signed in and can switch it off.",
      `
      ${toggleField("advanced.maintenance.enabled", "Close the public site", adv.maintenance?.enabled)}
      ${textField("advanced.maintenance.message", "Notice text", adv.maintenance?.message)}
      <p class="card-hint">Maintenance mode takes effect only after you press Publish changes.</p>`,
      collectAdvMaintenance,
    ),
  );
  wireContentCard(grid);
}

/* ------------------------------ collectors -------------------------- */

function collectHome(card) {
  return {
    home: {
      blocks: readOrder(card, "home.blocks"),
      spacing: readPath(card, "home.spacing"),
      align: readPath(card, "home.align"),
      animations: readPath(card, "home.animations"),
      showCountdown: readPath(card, "home.showCountdown"),
    },
  };
}

function collectHeroBlock(card) {
  return {
    hero: {
      title: readPath(card, "hero.title"),
      subtitle: readPath(card, "hero.subtitle"),
      location: readPath(card, "hero.location"),
      primaryCtaLabel: readPath(card, "hero.primaryCtaLabel"),
      primaryCtaTarget: readPath(card, "hero.primaryCtaTarget"),
      photoUrl: readImage(card, "hero.photoUrl"),
      dates: readRepeat(card, "hero.dates", ["day", "month"]) .map((row) => ({
        day: row.day,
        month: row.month.toUpperCase(),
      })),
    },
  };
}

function collectCountdown(card) {
  return {
    home: {
      countdownDate: readPath(card, "home.countdownDate"),
      countdownTime: readPath(card, "home.countdownTime"),
      countdownLabel: readPath(card, "home.countdownLabel"),
    },
  };
}

function collectColours(card) {
  return {
    theme: {
      accent: readPath(card, "theme.accent"),
      accentHover: readPath(card, "theme.accentHover"),
      bg: readPath(card, "theme.bg"),
      surface: readPath(card, "theme.surface"),
      surface2: readPath(card, "theme.surface2"),
      line: readPath(card, "theme.line"),
      text: readPath(card, "theme.text"),
      muted: readPath(card, "theme.muted"),
      nav: readPath(card, "theme.nav"),
      footer: readPath(card, "theme.footer"),
      backgroundUrl: readImage(card, "theme.backgroundUrl"),
      backgroundRandom: readPath(card, "theme.backgroundRandom"),
      defaultMode: readPath(card, "theme.defaultMode"),
    },
  };
}

function collectLookFonts(card) {
  return {
    look: {
      headingFont: readPath(card, "look.headingFont"),
      bodyFont: readPath(card, "look.bodyFont"),
      baseSize: Number(readPath(card, "look.baseSize")) || 16,
      headingScale: Number(readPath(card, "look.headingScale")) || 100,
      desktopScale: Number(readPath(card, "look.desktopScale")) || 100,
      mobileScale: Number(readPath(card, "look.mobileScale")) || 100,
    },
  };
}

function collectLookCards(card) {
  return {
    look: {
      radius: Number(readPath(card, "look.radius")) || 0,
      shadow: Number(readPath(card, "look.shadow")) || 0,
      buttonRadius: Number(readPath(card, "look.buttonRadius")) || 0,
      buttonCase: readPath(card, "look.buttonCase"),
      gradient: readPath(card, "look.gradient"),
    },
    advanced: { defaultImage: readImage(card, "advanced.defaultImage") },
  };
}

function collectNavigation(card) {
  return {
    nav: {
      items: readOrder(card, "nav.items", { labelInput: true }).map((row) => ({
        id: row.id,
        label: row.label,
        visible: row.enabled,
      })),
      footerLinks: $$("[data-footer-id]", card)
        .filter((input) => input.checked)
        .map((input) => input.dataset.footerId),
    },
  };
}

function collectCarousel(card) {
  return {
    carousel: {
      auto: readPath(card, "carousel.auto"),
      interval: Number(readPath(card, "carousel.interval")) || 4000,
      gap: Number(readPath(card, "carousel.gap")) || 0,
      visible: Number(readPath(card, "carousel.visible")) || 0,
      arrows: readPath(card, "carousel.arrows"),
      smooth: readPath(card, "carousel.smooth"),
      swipe: readPath(card, "carousel.swipe"),
    },
  };
}

function collectLeaderboard(card) {
  return {
    leaderboard: {
      visible: readPath(card, "leaderboard.visible"),
      showPodium: readPath(card, "leaderboard.showPodium"),
      showLogos: readPath(card, "leaderboard.showLogos"),
      showMedals: readPath(card, "leaderboard.showMedals"),
      maxRows: Number(readPath(card, "leaderboard.maxRows")) || 0,
      position: readPath(card, "leaderboard.position"),
    },
  };
}

function collectVenues(card) {
  return { locations: readRepeat(card, "locations", ["event", "venue", "lat", "lng", "note"]) };
}

function collectVenueMap(card) {
  return {
    map: {
      embedUrl: readPath(card, "map.embedUrl"),
      linkUrl: readPath(card, "map.linkUrl"),
      linkLabel: readPath(card, "map.linkLabel"),
    },
    blueprintUrl: readImage(card, "blueprintUrl"),
  };
}

function collectAdvSeo(card) {
  return {
    advanced: {
      title: readPath(card, "advanced.title"),
      description: readPath(card, "advanced.description"),
      faviconUrl: readImage(card, "advanced.faviconUrl"),
    },
  };
}

function collectAdvNotice(card) {
  return {
    advanced: {
      announcement: {
        enabled: readPath(card, "advanced.announcement.enabled"),
        text: readPath(card, "advanced.announcement.text"),
      },
      loading: {
        enabled: readPath(card, "advanced.loading.enabled"),
        text: readPath(card, "advanced.loading.text"),
      },
    },
  };
}

function collectAdvMaintenance(card) {
  return {
    advanced: {
      maintenance: {
        enabled: readPath(card, "advanced.maintenance.enabled"),
        message: readPath(card, "advanced.maintenance.message"),
      },
    },
  };
}

/* ------------------------------- events ----------------------------- */

function renderEventsAdmin() {
  const events = state.data.events || [];
  $("#eventsBody").innerHTML = events.length
    ? events
        .map((event) => {
          const when = [event.event_date, event.event_time].filter(Boolean).join(" · ");
          return `<tr>
            <td>${
              event.poster_url
                ? `<img class="thumb" src="${esc(event.poster_url)}" alt="">`
                : '<span class="thumb empty">—</span>'
            }</td>
            <td><strong>${esc(event.name)}</strong>${
              event.description ? `<br><small class="muted">${esc(event.description)}</small>` : ""
            }</td>
            <td>${esc(event.category || "—")}</td>
            <td>${esc([when, event.venue].filter(Boolean).join(" · ") || "—")}</td>
            <td><span class="pill ${Number(event.visible ?? 1) !== 0 ? "" : "muted"}">${
              Number(event.visible ?? 1) !== 0 ? "Shown" : "Hidden"
            }</span></td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn" data-edit-event="${esc(event.id)}">Edit</button>
                <button type="button" class="icon-btn danger" data-delete-event="${esc(event.id)}">Delete</button>
              </div>
            </td>
          </tr>`;
        })
        .join("")
    : '<tr class="empty-row"><td colspan="6">No sports yet. Add the first one.</td></tr>';

  $$("[data-edit-event]").forEach((button) =>
    button.addEventListener("click", () => editEvent(button.dataset.editEvent)),
  );
  $$("[data-delete-event]").forEach((button) =>
    button.addEventListener("click", () => removeRecord("events", button.dataset.deleteEvent, "event")),
  );
}

function editEvent(id) {
  const event = (state.data.events || []).find((item) => item.id === id);
  openForm({
    wide: true,
    title: event ? "Edit event" : "Add event",
    subtitle: "Poster, description, place and order for one sport.",
    values: event || { status: "upcoming", visible: 1, sort_order: (state.data.events || []).length + 1 },
    fields: [
      { name: "name", label: "Event name", required: true, placeholder: "Basketball" },
      {
        name: "category",
        label: "Women / Men event",
        type: "select",
        options: [
          { value: "", label: "— No group —" },
          { value: "Women", label: "Women" },
          { value: "Men", label: "Men" },
        ],
      },
      { name: "poster_url", label: "Poster", type: "image", full: true },
      {
        name: "description",
        label: "Description",
        type: "textarea",
        full: true,
        placeholder: "Two lines about this sport, shown when a visitor taps it.",
      },
      { name: "event_date", label: "Date", placeholder: "20 March 2027" },
      { name: "event_time", label: "Start time", placeholder: "9:00 AM" },
      { name: "venue", label: "Venue", placeholder: "Indoor court, main campus" },
      {
        name: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "upcoming", label: "Upcoming" },
          { value: "live", label: "Live" },
          { value: "finished", label: "Finished" },
        ],
      },
      { name: "visible", label: "Show this event on the site", type: "checkbox" },
      { name: "sort_order", label: "Order", type: "number" },
    ],
    submitLabel: event ? "Save event" : "Add event",
    onSubmit: async (values) => {
      const body = { ...values, visible: values.visible ? 1 : 0 };
      if (event) await api(`/api/admin/events/${encodeURIComponent(event.id)}`, { method: "PUT", body });
      else await api("/api/admin/events", { method: "POST", body });
    },
  });
}

/* --------------------------- pools -------------------------------- */

/* Same labels as the public site: Basketball, Basketball Women, ... */
function adminEventLabels() {
  const base = (value) =>
    String(value || "")
      .replace(/\b(women'?s?|ladies|men'?s?|gents)\b/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  const category = (row) => {
    const declared = String(row?.category || "").trim().toLowerCase();
    if (declared === "women" || declared === "men") return declared === "women" ? "Women" : "Men";
    const text = `${declared} ${row?.round || ""} ${row?.event_name || ""} ${row?.name || ""}`.toLowerCase();
    if (/women|ladies|female/.test(text)) return "Women";
    if (/\bmen\b|gents|male/.test(text)) return "Men";
    return "";
  };
  const out = new Set();
  const push = (name, group) => {
    const clean = base(name);
    if (clean) out.add([clean, group].filter(Boolean).join(" "));
  };
  for (const event of state.data.events || []) push(event.name, category(event));
  for (const fixture of state.data.fixtures || []) push(fixture.event_name, category(fixture));
  for (const result of state.data.results || []) push(result.name, category(result));
  const labels = [...out];
  // Drop a plain "Basketball" when "Basketball Women/Men" exist.
  return labels
    .filter(
      (label) =>
        /\b(women|men)$/i.test(label) ||
        !labels.some((other) => /\b(women|men)$/i.test(other) && other.replace(/\s(women|men)$/i, "") === label),
    )
    .sort((a, b) => a.localeCompare(b));
}

function renderPools() {
  const box = $("#poolsBody");
  if (!box) return;
  const pools = state.data.pools || [];
  const labels = adminEventLabels();
  const teams = state.data.teams || [];

  const groups = new Map();
  for (const row of pools) {
    const key = `${row.event_name}||${row.pool_name || "Pool"}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }

  const list = [...groups.entries()]
    .map(([key, rows]) => {
      const [eventName, poolName] = key.split("||");
      return `<div class="pool-row">
        <div class="pool-head"><strong>${esc(eventName)}</strong><span class="muted">${esc(
          poolName,
        )} · ${rows.length} ${rows.length === 1 ? "team" : "teams"}</span></div>
        <div class="pool-teams">${rows
          .map(
            (row) => `<span class="pool-chip">${esc(
              row.team_name || teamName(row.team_id),
            )}<button type="button" data-del-pool="${esc(row.id)}" aria-label="Remove team">&times;</button></span>`,
          )
          .join("")}</div>
      </div>`;
    })
    .join("");

  box.innerHTML = `
    <div class="pool-form">
      <label>Event<select id="poolEvent">${labels
        .map((label) => `<option>${esc(label)}</option>`)
        .join("")}</select></label>
      <label>Pool name<input id="poolName" placeholder="Pool A"></label>
      <label>Team<select id="poolTeam">${teams
        .map((team) => `<option value="${esc(team.id)}">${esc(team.name)}</option>`)
        .join("")}</select></label>
      <button type="button" class="btn btn-primary admin-btn-sm" id="poolAdd">+ Add team to pool</button>
    </div>
    <div class="pool-list">${list || '<p class="muted">No teams in any pool yet.</p>'}</div>`;

  $("#poolAdd")?.addEventListener("click", async () => {
    const eventName = $("#poolEvent")?.value || "";
    const poolName = ($("#poolName")?.value || "").trim() || "Pool A";
    const team = teams.find((row) => row.id === $("#poolTeam")?.value);
    if (!eventName || !team) return toast("Pick an event and a team", "error");
    await run(
      () =>
        api("/api/admin/pools", {
          method: "POST",
          body: {
            event_name: eventName,
            pool_name: poolName,
            team_id: team.id,
            team_name: team.name,
          },
        }),
      "Team added to the pool",
    );
    renderPools();
  });

  box.querySelectorAll("[data-del-pool]").forEach((button) =>
    button.addEventListener("click", async () => {
      await run(
        () =>
          api(`/api/admin/pools/${encodeURIComponent(button.dataset.delPool)}`, { method: "DELETE" }),
        "Team removed from the pool",
      );
      renderPools();
    }),
  );
}

/* ---------------------- fixture map and results desk ------------------
   The admin edits the fixture map as a bracket tree: one tree for each pool.
   The results desk keeps matches, the event champion and the individual
   winners of one event and category on one screen. */

let mapDesk = null;
let resultDesk = null;

function adminBaseName(value) {
  return String(value || "")
    .replace(/\b(women'?s?|ladies|men'?s?|gents)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function adminCategoryOf(row) {
  const declared = String(row?.category || "").trim().toLowerCase();
  if (declared === "women" || declared === "men") return declared === "women" ? "Women" : "Men";
  const text = `${declared} ${row?.round || ""} ${row?.event_name || ""} ${row?.name || ""}`.toLowerCase();
  if (/women|ladies|female/.test(text)) return "Women";
  if (/\bmen\b|gents|male/.test(text)) return "Men";
  return "";
}

const splitAdminLabel = (label) => {
  const found = /^(.*?)\s+(Women|Men)$/.exec(String(label || ""));
  return found ? { base: found[1], category: found[2] } : { base: String(label || ""), category: "" };
};

const adminLabelOf = (row) =>
  [adminBaseName(row.event_name || row.name), adminCategoryOf(row)].filter(Boolean).join(" ");

function adminFixturesOfLabel(label) {
  const { base, category } = splitAdminLabel(label);
  return (state.data.fixtures || []).filter(
    (row) =>
      adminBaseName(row.event_name).toLowerCase() === base.toLowerCase() &&
      (adminCategoryOf(row) || "") === (category || ""),
  );
}

function adminPoolsOfLabel(label) {
  const { base, category } = splitAdminLabel(label);
  return (state.data.pools || []).filter((row) => {
    const rowCategory = adminCategoryOf(row);
    return (
      adminBaseName(row.event_name).toLowerCase() === base.toLowerCase() &&
      (!rowCategory || rowCategory === (category || ""))
    );
  });
}

const ADMIN_ORDER = (a, b) =>
  Number(a.match_no || 0) - Number(b.match_no || 0) ||
  Number(a.sort_order || 0) - Number(b.sort_order || 0);

function adminMatchCard(match) {
  const phase =
    match.status === "finished" ? "finished" : match.status === "live" ? "live" : "upcoming";
  const one = String(match.team_one_name || "").trim() || "TBD";
  const two = String(match.team_two_name || "").trim() || "TBD";
  const next = (state.data.fixtures || []).find((row) => row.id === match.next_match_id);
  return `<div class="bx-match is-${phase}">
    <span class="bx-top">${
      match.match_no ? `<b>M${esc(String(match.match_no))}</b>` : ""
    }<span>${esc(match.round || "Fixture")}</span></span>
    <span class="bx-team">${esc(one)}</span>
    <span class="bx-vs">VS</span>
    <span class="bx-team">${esc(two)}</span>
    <span class="bx-down">${esc(match.score || match.time || "TBA")}</span>
    ${
      match.winner
        ? `<span class="bx-won">${esc(match.winner)} won${
            match.loser_name ? ` · ${esc(match.loser_name)} lost` : ""
          }</span>`
        : `<span class="bx-won is-pending">${phase === "live" ? "Live" : phase === "finished" ? "Completed" : "Upcoming"}</span>`
    }
    ${next ? `<span class="bx-next">Winner → ${next.match_no ? `M${esc(String(next.match_no))}` : "next match"}</span>` : ""}
    <div class="bx-actions">
      <button type="button" class="icon-btn" data-map-edit="${esc(match.id)}">Edit</button>
      <button type="button" class="icon-btn danger" data-map-del="${esc(match.id)}">Delete</button>
    </div>
  </div>`;
}

function adminBracketTree(matches) {
  const byId = new Map(matches.map((match) => [match.id, match]));
  const children = new Map();
  const roots = [];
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
  roots.sort(ADMIN_ORDER);
  const node = (match) => {
    const kids = (children.get(match.id) || []).sort(ADMIN_ORDER);
    return `<li>${adminMatchCard(match)}${kids.length ? `<ul>${kids.map(node).join("")}</ul>` : ""}</li>`;
  };
  return `<div class="bx-tree">${`<ul>${roots.map(node).join("")}</ul>`}</div>`;
}

function renderFixtureMapAdmin() {
  const stage = $("#fixtureMapBody");
  const eventSel = $("#mapEvent");
  if (!stage || !eventSel) return;

  const labels = adminEventLabels();
  const desk = (mapDesk = mapDesk || {});
  if (!labels.includes(desk.label)) desk.label = labels[0] || "";

  eventSel.innerHTML = labels.length
    ? labels
        .map((label) => `<option value="${esc(label)}"${label === desk.label ? " selected" : ""}>${esc(label)}</option>`)
        .join("")
    : '<option value="">No event yet</option>';

  const all = adminFixturesOfLabel(desk.label);
  const poolRows = adminPoolsOfLabel(desk.label);
  const poolNames = [
    ...new Set([
      ...all.map((row) => row.pool_name || "Main draw"),
      ...poolRows.map((row) => row.pool_name || "Pool A"),
    ]),
  ];
  if (!poolNames.length) poolNames.push("Main draw");
  const teamsAll = state.data.teams || [];

  stage.innerHTML = poolNames.length
    ? poolNames
        .map((pool, index) => {
          const matches = all
            .filter((row) => (row.pool_name || "Main draw") === pool)
            .sort(ADMIN_ORDER);
          const teams = poolRows.filter((row) => (row.pool_name || "Pool A") === pool);
          return `<details class="map-pool"${index === 0 ? " open" : ""}>
            <summary class="map-pool-head">
              <strong>${esc(pool)}</strong>
              <span class="muted">${teams.length} ${
                teams.length === 1 ? "team" : "teams"
              } · ${matches.length} ${matches.length === 1 ? "match" : "matches"}</span>
              <span class="map-pool-caret" aria-hidden="true">▾</span>
            </summary>
            <div class="map-pool-body">
              <div class="map-team-row">
                <div class="map-chips">${
                  teams
                    .map(
                      (row) =>
                        `<span class="map-chip">${esc(row.team_name || teamName(row.team_id))}<button type="button" data-map-team-del="${esc(row.id)}" aria-label="Remove team">&times;</button></span>`,
                    )
                    .join("") || '<span class="muted">No team in this pool yet.</span>'
                }</div>
                <label class="field-inline"><span>Team</span>
                  <select data-map-team-pick="${esc(pool)}">${teamsAll
                    .map((team) => `<option value="${esc(team.id)}">${esc(team.name)}</option>`)
                    .join("")}</select>
                </label>
                <button type="button" class="btn btn-secondary admin-btn-sm" data-map-team-add="${esc(pool)}">+ Add team</button>
              </div>
              ${
                matches.length
                  ? adminBracketTree(matches)
                  : '<p class="panel-note">No match in this pool yet.</p>'
              }
              <div class="map-pool-actions">
                <button type="button" class="btn btn-primary admin-btn-sm" data-map-add="${esc(pool)}">+ Add match to ${esc(pool)}</button>
              </div>
            </div>
          </details>`;
        })
        .join("")
    : '<p class="panel-note">No pool yet. Add a team in Events &amp; pools.</p>';

  eventSel.onchange = () => {
    desk.label = eventSel.value;
    renderFixtureMapAdmin();
  };

  stage.querySelectorAll("[data-map-edit]").forEach((button) => {
    button.onclick = () => editFixture(button.dataset.mapEdit);
  });
  stage.querySelectorAll("[data-map-del]").forEach((button) => {
    button.onclick = () => removeRecord("fixtures", button.dataset.mapDel, "match");
  });
  stage.querySelectorAll("[data-map-add]").forEach((button) => {
    button.onclick = () => {
      if (!state.data.days.length) return toast("Add a fest day first", "error");
      editFixture(undefined, mapPresetFor(desk.label, button.dataset.mapAdd));
    };
  });
  stage.querySelectorAll("[data-map-team-del]").forEach((button) => {
    button.onclick = () =>
      run(
        () => api(`/api/admin/pools/${encodeURIComponent(button.dataset.mapTeamDel)}`, { method: "DELETE" }),
        "Team removed from the pool",
      );
  });
  stage.querySelectorAll("[data-map-team-add]").forEach((button) => {
    button.onclick = async () => {
      const pool = button.dataset.mapTeamAdd;
      const pick = stage.querySelector(`[data-map-team-pick="${pool}"]`);
      const team = teamsAll.find((row) => row.id === pick?.value);
      if (!team) return toast("Pick a team", "error");
      await run(
        () =>
          api("/api/admin/pools", {
            method: "POST",
            body: {
              event_name: desk.label,
              pool_name: pool,
              team_id: team.id,
              team_name: team.name,
            },
          }),
        "Team added to the pool",
      );
    };
  });
}

function mapPresetFor(label, pool) {
  const { base, category } = splitAdminLabel(label);
  const event = (state.data.events || []).find(
    (row) =>
      adminBaseName(row.name).toLowerCase() === base.toLowerCase() &&
      (!adminCategoryOf(row) || adminCategoryOf(row) === category),
  );
  const matches = adminFixturesOfLabel(label).filter(
    (row) => (row.pool_name || "Main draw") === (pool || "Main draw"),
  );
  const nextNo = matches.reduce((max, row) => Math.max(max, Number(row.match_no || 0)), 0) + 1;
  return {
    day_id: state.selectedDay || state.data.days[0]?.id || "",
    event_id: event?.id || "",
    category,
    pool_name: pool === "Main draw" ? "" : pool,
    match_no: nextNo,
  };
}

/* --------------------------- match center ---------------------------
   One screen for the daily work: pick the event, then Women or Men, see
   the matches that still need a result and type the score for that sport.
   Volleyball and badminton use sets, basketball uses quarters, cricket
   uses innings, chess uses a result. An empty field never reaches the
   public site. */

let matchCenterState = { base: "" };
const scoreDrafts = new Map();

function sportProfileFor(name) {
  const text = String(name || "").toLowerCase();
  if (/volley/.test(text)) return { type: "numeric", unit: "Set", max: 5, start: 3, sets: true };
  if (/basket/.test(text)) return { type: "numeric", unit: "Quarter", max: 4, start: 4, sets: false };
  if (/badminton|shuttle/.test(text)) return { type: "numeric", unit: "Game", max: 3, start: 3, sets: true };
  if (/table tennis|ping pong/.test(text)) return { type: "numeric", unit: "Game", max: 5, start: 3, sets: true };
  if (/cricket/.test(text)) return { type: "pair", unit: "Innings", max: 1, start: 1 };
  if (/chess/.test(text)) return { type: "result", unit: "Result", max: 0, start: 0 };
  if (/kabaddi/.test(text)) return { type: "numeric", unit: "Half", max: 3, start: 2, sets: false };
  if (/football|soccer|hockey/.test(text)) return { type: "numeric", unit: "Half", max: 2, start: 2, sets: false };
  return { type: "numeric", unit: "Period", max: 5, start: 3, sets: false };
}

const scoreNumber = (value) => {
  const found = String(value ?? "").match(/-?\d+(\.\d+)?/);
  return found ? Number(found[0]) : 0;
};

function scoreDraftOf(fixture) {
  if (scoreDrafts.has(fixture.id)) return scoreDrafts.get(fixture.id);
  const profile = sportProfileFor(fixture.event_name);
  const rows = [];
  if (profile.type !== "result") {
    for (const line of String(fixture.score_detail || "").split(/\n|;/)) {
      const found = line.trim().match(/^([^:]{1,28}):\s*(.+)$/);
      if (!found) continue;
      const parts = found[2].split(/\s*[-–]\s*/);
      if (parts.length < 2) continue;
      rows.push({ label: found[1].trim(), a: parts[0].trim(), b: parts.slice(1).join("-").trim() });
    }
  }
  while (rows.length < profile.start) {
    rows.push({ label: `${profile.unit} ${rows.length + 1}`, a: "", b: "" });
  }
  const draft = { rows };
  scoreDrafts.set(fixture.id, draft);
  return draft;
}

function draftSummary(fixture, draft) {
  const profile = sportProfileFor(fixture.event_name);
  const filled = draft.rows.filter(
    (row) => String(row.a).trim() !== "" || String(row.b).trim() !== "",
  );
  if (!filled.length || profile.type === "result") {
    return { score: "", detail: "", side: "", note: "" };
  }
  if (profile.type === "pair") {
    const a = String(filled[0]?.a || "").trim();
    const b = String(filled[0]?.b || "").trim();
    const runsA = scoreNumber(a);
    const runsB = scoreNumber(b);
    return {
      score: a && b ? `${a} - ${b}` : "",
      detail: "",
      side: runsA > runsB ? "one" : runsB > runsA ? "two" : "",
      note: a && b ? `${runsA} to ${runsB}` : "",
    };
  }
  let a = 0;
  let b = 0;
  if (profile.sets) {
    for (const row of filled) {
      const left = scoreNumber(row.a);
      const right = scoreNumber(row.b);
      if (left > right) a += 1;
      else if (right > left) b += 1;
    }
  } else {
    for (const row of filled) {
      a += scoreNumber(row.a);
      b += scoreNumber(row.b);
    }
  }
  return {
    score: `${a} - ${b}`,
    detail: filled
      .map((row, index) => `${row.label || `${profile.unit} ${index + 1}`}: ${String(row.a).trim() || "0"} - ${String(row.b).trim() || "0"}`)
      .join("\n"),
    side: a > b ? "one" : b > a ? "two" : "",
    note: profile.sets
      ? `${a} ${profile.unit.toLowerCase()}${a === 1 ? "" : "s"} to ${b}`
      : `${a} to ${b}`,
  };
}

function scoreEditorHTML(fixture) {
  const profile = sportProfileFor(fixture.event_name);
  if (profile.type === "result") {
    return `<div class="sc-editor" data-sc-editor="${esc(fixture.id)}">
      <p class="sc-hint">${esc(profile.unit)} only. Pick the winner above.</p>
    </div>`;
  }
  return `<div class="sc-editor" data-sc-editor="${esc(fixture.id)}">
    <div class="sc-head">
      <span>${esc(profile.unit)} by ${esc(profile.unit.toLowerCase())}</span>
      <span class="muted">Team one on the left, team two on the right</span>
    </div>
    <div class="sc-rows" data-sc-rows></div>
    <div class="sc-foot">
      <button type="button" class="icon-btn" data-sc-add="${esc(fixture.id)}">+ Add ${esc(
        profile.unit.toLowerCase(),
      )}</button>
      <span class="sc-preview" data-sc-preview></span>
    </div>
  </div>`;
}

function mcMatchCard(fixture) {
  const profile = sportProfileFor(fixture.event_name);
  const status = fixture.status || "upcoming";
  const one = cleanAdminName(fixture.team_one_name) || "Team to be decided";
  const two = cleanAdminName(fixture.team_two_name) || "Team to be decided";
  const score = String(fixture.score || "").trim();
  const statusLabel = status === "finished" ? "Completed" : status === "live" ? "Live" : "Not started";
  return `<article class="mc-match is-${esc(status)}">
    <header class="mc-match-head">
      <span class="mc-match-no">${fixture.match_no ? `M${esc(String(fixture.match_no))}` : "Match"}</span>
      <span class="mc-match-meta">${esc(
        [fixture.pool_name, fixture.round].filter(Boolean).join(" · ") || "No pool yet",
      )}</span>
      <span class="pill ${esc(status)}">${esc(statusLabel)}</span>
    </header>
    <div class="mc-teams">
      <strong>${esc(one)}</strong><span class="mc-vs">vs</span><strong>${esc(two)}</strong>
      ${score ? `<span class="mc-score">${esc(score)}</span>` : ""}
    </div>
    ${
      fixture.winner
        ? `<p class="mc-winner">Winner: <strong>${esc(fixture.winner)}</strong>${
            fixture.loser_name ? ` · Lost: ${esc(fixture.loser_name)}` : ""
          }</p>`
        : ""
    }
    <div class="mc-entry">
      <label class="field"><span>Winner</span>
        <select data-sc-winner="${esc(fixture.id)}">
          <option value="">— Not decided —</option>
          ${[one, two]
            .filter((name) => name && name !== "Team to be decided")
            .map(
              (name) =>
                `<option value="${esc(name)}"${fixture.winner === name ? " selected" : ""}>${esc(
                  name,
                )}</option>`,
            )
            .join("")}
        </select>
      </label>
      <label class="field"><span>Status</span>
        <select data-sc-status="${esc(fixture.id)}">
          ${[
            ["upcoming", "Not started"],
            ["live", "Live"],
            ["finished", "Completed"],
          ]
            .map(
              ([value, label]) =>
                `<option value="${value}"${status === value ? " selected" : ""}>${label}</option>`,
            )
            .join("")}
        </select>
      </label>
      ${scoreEditorHTML(fixture)}
      <div class="mc-save-row">
        <button type="button" class="btn btn-primary admin-btn-sm" data-sc-save="${esc(
          fixture.id,
        )}">Save result</button>
        <button type="button" class="icon-btn" data-mc-edit="${esc(fixture.id)}">Edit match</button>
        <button type="button" class="icon-btn danger" data-mc-del="${esc(
          fixture.id,
        )}">Delete</button>
      </div>
    </div>
  </article>`;
}

function cleanAdminName(value) {
  return String(value || "").trim();
}

function paintScoreRows(fixture) {
  const editor = document.querySelector(`[data-sc-editor="${fixture.id}"]`);
  if (!editor) return;
  const profile = sportProfileFor(fixture.event_name);
  const draft = scoreDraftOf(fixture);
  const rows = editor.querySelector("[data-sc-rows]");
  if (!rows) {
    paintScorePreview(fixture);
    return;
  }
  const inputType = profile.type === "pair" ? "text" : "number";
  rows.innerHTML = draft.rows
    .map(
      (row, index) => `<div class="sc-row">
        <span class="sc-label">${esc(row.label || `${profile.unit} ${index + 1}`)}</span>
        <input type="${inputType}" inputmode="numeric" min="0" data-sc-i="${index}" data-sc-side="a" value="${esc(
          row.a,
        )}" placeholder="${profile.type === "pair" ? "180/6" : "0"}" aria-label="Team one">
        <span class="sc-dash">–</span>
        <input type="${inputType}" inputmode="numeric" min="0" data-sc-i="${index}" data-sc-side="b" value="${esc(
          row.b,
        )}" placeholder="${profile.type === "pair" ? "174/8" : "0"}" aria-label="Team two">
        ${
          draft.rows.length > 1
            ? `<button type="button" class="sc-remove" data-sc-remove="${index}" aria-label="Remove">−</button>`
            : ""
        }
      </div>`,
    )
    .join("");

  editor.querySelectorAll("[data-sc-side]").forEach((input) => {
    input.addEventListener("input", () => {
      const row = draft.rows[Number(input.dataset.scI)];
      if (!row) return;
      row[input.dataset.scSide] = input.value;
      paintScorePreview(fixture);
    });
  });
  editor.querySelectorAll("[data-sc-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      draft.rows.splice(Number(button.dataset.scRemove), 1);
      paintScoreRows(fixture);
      paintScorePreview(fixture);
    });
  });

  const add = editor.querySelector("[data-sc-add]");
  if (add) {
    add.disabled = draft.rows.length >= profile.max;
    add.addEventListener("click", () => {
      if (draft.rows.length >= profile.max) return;
      draft.rows.push({ label: `${profile.unit} ${draft.rows.length + 1}`, a: "", b: "" });
      paintScoreRows(fixture);
      paintScorePreview(fixture);
    });
  }
  paintScorePreview(fixture);
}

function paintScorePreview(fixture) {
  const editor = document.querySelector(`[data-sc-editor="${fixture.id}"]`);
  if (!editor) return;
  const profile = sportProfileFor(fixture.event_name);
  const draft = scoreDraftOf(fixture);
  const summary = draftSummary(fixture, draft);
  const preview = editor.querySelector("[data-sc-preview]");
  if (preview) preview.textContent = summary.score ? `Score: ${summary.score}` : "No score yet";
  const winnerSelect = document.querySelector(`[data-sc-winner="${fixture.id}"]`);
  if (winnerSelect && summary.side) {
    const other = matchCenterWinnerName(fixture, summary.side);
    if (other) winnerSelect.value = other;
  } else if (winnerSelect && summary.score && winnerSelect.value) {
    // A level score has no winner yet. The admin can still pick one by hand.
    winnerSelect.value = "";
  }
  if (profile.type === "result" && winnerSelect) {
    const winner = winnerSelect.value;
    if (preview) {
      preview.textContent = winner
        ? `Result: ${winner === fixture.team_two_name ? "0 - 1" : "1 - 0"}`
        : "No result yet";
    }
  }
  const statusSelect = document.querySelector(`[data-sc-status="${fixture.id}"]`);
  if (statusSelect && summary.side && statusSelect.value === "upcoming") {
    statusSelect.value = "finished";
  }
}

function matchCenterWinnerName(fixture, side) {
  return side === "one"
    ? cleanAdminName(fixture.team_one_name)
    : side === "two"
      ? cleanAdminName(fixture.team_two_name)
      : "";
}

function adminBaseEvents() {
  const set = new Set();
  for (const label of adminEventLabels()) set.add(splitAdminLabel(label).base);
  return [...set].sort((a, b) => a.localeCompare(b));
}

function renderMatchCenter() {
  const host = $("#mcBody");
  const eventSel = $("#mcEvent");
  const daySel = $("#mcDay");
  if (!host || !eventSel) return;

  const desk = matchCenterState;
  const bases = adminBaseEvents();
  if (!bases.includes(desk.base)) desk.base = bases[0] || "";
  eventSel.innerHTML = bases.length
    ? bases
        .map((base) => `<option value="${esc(base)}"${base === desk.base ? " selected" : ""}>${esc(base)}</option>`)
        .join("")
    : '<option value="">No event yet</option>';

  if (daySel) {
    const days = state.data.days || [];
    if (!days.some((day) => day.id === state.selectedDay)) state.selectedDay = days[0]?.id || null;
    daySel.innerHTML = days.length
      ? days
          .map((day) => `<option value="${esc(day.id)}"${day.id === state.selectedDay ? " selected" : ""}>${esc(day.label)}</option>`)
          .join("")
      : '<option value="">No day yet</option>';
    daySel.onchange = () => {
      state.selectedDay = daySel.value;
    };
  }

  eventSel.onchange = () => {
    desk.base = eventSel.value;
    renderMatchCenter();
  };

  if (!desk.base) {
    host.innerHTML = '<p class="panel-note">Add an event first. Then add its matches here.</p>';
    return;
  }

  const labels = adminEventLabels().filter((label) => splitAdminLabel(label).base === desk.base);
  const categories = [...new Set(labels.map((label) => splitAdminLabel(label).category))];
  if (!categories.length) categories.push("");
  const order = { Women: 0, Men: 1, "": 2 };
  categories.sort((a, b) => (order[a] ?? 3) - (order[b] ?? 3));

  host.innerHTML = `<div class="mc-event-title">
      <h3>${esc(desk.base)}</h3>
      <p class="muted">Pick the sub event. The matches that still need a result are at the top.</p>
    </div>
    ${categories.map((category) => matchCenterSection(desk.base, category)).join("")}`;

  host.querySelectorAll("[data-mc-add]").forEach((button) => {
    button.onclick = () => {
      if (!state.data.days.length) return toast("Add a fest day first", "error");
      editFixture(undefined, mapPresetFor(button.dataset.mcAdd, "Main draw"));
    };
  });
  host.querySelectorAll("[data-mc-edit]").forEach((button) => {
    button.onclick = () => editFixture(button.dataset.mcEdit);
  });
  host.querySelectorAll("[data-mc-del]").forEach((button) => {
    button.onclick = () => removeRecord("fixtures", button.dataset.mcDel, "match");
  });

  for (const label of labels.length ? labels : [desk.base]) {
    for (const fixture of adminFixturesOfLabel(label)) {
      paintScoreRows(fixture);
      host.querySelector(`[data-sc-save="${fixture.id}"]`)?.addEventListener("click", () => saveMatchCenterResult(fixture));
      host.querySelector(`[data-sc-winner="${fixture.id}"]`)?.addEventListener("change", () => paintScorePreview(fixture));
    }
  }

  host.querySelectorAll("[data-mc-champion-add]").forEach((button) => {
    button.onclick = () => editChampion(undefined, { event_name: desk.base, category: button.dataset.mcChampionAdd });
  });
  host.querySelectorAll("[data-mc-champion-edit]").forEach((button) => {
    button.onclick = () => editChampion(button.dataset.mcChampionEdit);
  });
  host.querySelectorAll("[data-mc-champion-del]").forEach((button) => {
    button.onclick = () => removeRecord("champions", button.dataset.mcChampionDel, "event champion");
  });
  host.querySelectorAll("[data-mc-winner-add]").forEach((button) => {
    button.onclick = () =>
      editWinner(undefined, { event_name: desk.base, category: button.dataset.mcWinnerAdd, visible: 1 });
  });
  host.querySelectorAll("[data-mc-winner-edit]").forEach((button) => {
    button.onclick = () => editWinner(button.dataset.mcWinnerEdit);
  });
  host.querySelectorAll("[data-mc-winner-del]").forEach((button) => {
    button.onclick = () => removeRecord("winners", button.dataset.mcWinnerDel, "individual winner");
  });
}

function matchCenterSection(base, category) {
  const label = [base, category].filter(Boolean).join(" ");
  const fixtures = adminFixturesOfLabel(label).sort(ADMIN_ORDER);
  const open = fixtures.filter((fixture) => fixture.status !== "finished");
  const done = fixtures.filter((fixture) => fixture.status === "finished");
  const champions = (state.data.champions || []).filter((row) => adminLabelOf(row) === label);
  const champion = champions[0];
  const winners = (state.data.winners || []).filter((row) => adminLabelOf(row) === label);
  const profile = sportProfileFor(base);

  return `<section class="mc-event">
    <header class="mc-event-head">
      <div>
        <h3>${esc(category || "Open")}</h3>
        <p>${open.length} still to play · ${done.length} completed · ${esc(profile.unit)} scoring</p>
      </div>
      <button type="button" class="btn btn-secondary admin-btn-sm" data-mc-add="${esc(label)}">+ Add match</button>
    </header>
    ${
      open.length
        ? `<div class="mc-list">${open.map(mcMatchCard).join("")}</div>`
        : `<p class="panel-note">No match is waiting for a result in this sub event.</p>`
    }
    ${
      done.length
        ? `<details class="mc-done"><summary>Completed matches (${done.length})</summary>
            <div class="mc-list">${done.map(mcMatchCard).join("")}</div>
          </details>`
        : ""
    }
    <div class="mc-block">
      <div class="rd-block-head">
        <h3>Event champion</h3>
        <div class="panel-actions">
          ${
            champion
              ? `<button type="button" class="icon-btn" data-mc-champion-edit="${esc(champion.id)}">Edit</button>
                 <button type="button" class="icon-btn danger" data-mc-champion-del="${esc(champion.id)}">Delete</button>`
              : ""
          }
          <button type="button" class="btn btn-primary admin-btn-sm" data-mc-champion-add="${esc(category)}">+ Add champion</button>
        </div>
      </div>
      ${
        champion
          ? `<div class="rd-champion">
              <div><span class="rd-champion-kicker">Champion</span><strong>${esc(
                teamName(champion.champion_team_id),
              )}</strong></div>
              <div><span class="rd-champion-kicker">Runner-up</span><strong>${
                champion.runner_team_id ? esc(teamName(champion.runner_team_id)) : "—"
              }</strong></div>
              <div><span class="rd-champion-kicker">Public</span><strong>${
                Number(champion.visible ?? 1) !== 0 ? "Shown" : "Hidden"
              }</strong></div>
            </div>`
          : '<p class="panel-note">No name yet. Nothing shows on the public site until you add the champion.</p>'
      }
    </div>
    <div class="mc-block">
      <div class="rd-block-head">
        <h3>Individual winners</h3>
        <button type="button" class="btn btn-primary admin-btn-sm" data-mc-winner-add="${esc(category)}">+ Add individual winner</button>
      </div>
      ${
        winners.length
          ? `<div class="mc-awards">${winners
              .map(
                (row) => `<div class="mc-award">
                  <span class="mc-award-role">${esc(row.award)}</span>
                  <strong>${esc(row.winner_name || "No name")}</strong>
                  <span class="muted">${esc(teamName(row.team_id, ""))}${
                    Number(row.visible ?? 1) !== 0 ? "" : " · hidden"
                  }</span>
                  <div class="row-actions">
                    <button type="button" class="icon-btn" data-mc-winner-edit="${esc(row.id)}">Edit</button>
                    <button type="button" class="icon-btn danger" data-mc-winner-del="${esc(row.id)}">Delete</button>
                  </div>
                </div>`,
              )
              .join("")}</div>`
          : '<p class="panel-note">No name yet. An award without a name stays hidden from the public site.</p>'
      }
    </div>
  </section>`;
}

async function saveMatchCenterResult(fixture) {
  const button = document.querySelector(`[data-sc-save="${fixture.id}"]`);
  if (button) button.disabled = true;
  try {
    const profile = sportProfileFor(fixture.event_name);
    const draft = scoreDraftOf(fixture);
    const summary = draftSummary(fixture, draft);
    const winnerSelect = document.querySelector(`[data-sc-winner="${fixture.id}"]`);
    const statusSelect = document.querySelector(`[data-sc-status="${fixture.id}"]`);
    const winner = winnerSelect?.value || "";
    const one = cleanAdminName(fixture.team_one_name);
    const two = cleanAdminName(fixture.team_two_name);
    const loser = winner ? (winner === one ? two : one) : "";
    let score = summary.score;
    if (profile.type === "result" && winner) score = winner === two ? "0 - 1" : "1 - 0";
    await api(`/api/admin/fixtures/${encodeURIComponent(fixture.id)}`, {
      method: "PUT",
      body: {
        status: statusSelect?.value || "upcoming",
        winner,
        loser_name: loser,
        score,
        score_detail: profile.type === "result" || profile.type === "pair" ? "" : summary.detail,
      },
    });
    scoreDrafts.delete(fixture.id);
    toast("Match saved. The public site updates now.");
    await loadData();
  } catch (error) {
    toast(error.message, "error");
    if (button) button.disabled = false;
  }
}

function renderResultDesk() {
  const host = $("#resultDeskBody");
  const eventSel = $("#resultDeskEvent");
  if (!host || !eventSel) return;

  const labels = adminEventLabels();
  const desk = (resultDesk = resultDesk || {});
  if (!labels.includes(desk.label)) desk.label = labels[0] || "";

  eventSel.innerHTML = labels.length
    ? labels
        .map((label) => `<option value="${esc(label)}"${label === desk.label ? " selected" : ""}>${esc(label)}</option>`)
        .join("")
    : '<option value="">No event yet</option>';

  const { base, category } = splitAdminLabel(desk.label);
  const fixtures = adminFixturesOfLabel(desk.label).sort(ADMIN_ORDER);
  const champions = (state.data.champions || []).filter((row) => adminLabelOf(row) === desk.label);
  const champion = champions[0];
  const winners = (state.data.winners || []).filter((row) => adminLabelOf(row) === desk.label);

  host.innerHTML = `
    <div class="rd-stats">
      <div class="rd-stat"><span>Matches</span><strong>${fixtures.length}</strong></div>
      <div class="rd-stat"><span>Completed</span><strong>${fixtures.filter((row) => row.status === "finished").length}</strong></div>
      <div class="rd-stat"><span>Event champion</span><strong>${champion ? esc(teamName(champion.champion_team_id)) : "Not added"}</strong></div>
      <div class="rd-stat"><span>Individual winners</span><strong>${winners.length}</strong></div>
    </div>

    <div class="rd-block">
      <div class="rd-block-head">
        <h3>Match results — ${esc(desk.label || "no event")}</h3>
        <button type="button" class="btn btn-secondary admin-btn-sm" data-rd-add-match>+ Add match</button>
      </div>
      ${
        fixtures.length
          ? `<div class="table-responsive"><table class="admin-table">
              <thead><tr><th>Match</th><th>Teams</th><th>Score</th><th>Winner / loser</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${fixtures
                .map((row) => {
                  const stage = row.status === "finished" ? "Final" : row.status === "live" ? "Live" : "Upcoming";
                  return `<tr>
                    <td><strong>${esc(row.match_no ? `M${row.match_no}` : "—")}</strong>${
                      row.pool_name ? `<br><small class="muted">${esc(row.pool_name)}</small>` : ""
                    }</td>
                    <td>${esc([row.team_one_name, row.team_two_name].filter(Boolean).join(" vs ") || "TBA")}${
                      row.round ? `<br><small class="muted">${esc(row.round)}</small>` : ""
                    }</td>
                    <td>${esc(row.score || "—")}</td>
                    <td>${
                      row.winner
                        ? `<span class="rd-win">${esc(row.winner)}</span>${
                            row.loser_name ? ` <small class="muted">beat ${esc(row.loser_name)}</small>` : ""
                          }`
                        : '<span class="muted">Not decided</span>'
                    }</td>
                    <td><span class="pill ${esc(row.status || "upcoming")}">${esc(stage)}</span></td>
                    <td>
                      <div class="row-actions">
                        <button type="button" class="icon-btn" data-rd-result="${esc(row.id)}">Enter result</button>
                        <button type="button" class="icon-btn" data-rd-edit="${esc(row.id)}">Edit</button>
                        <button type="button" class="icon-btn danger" data-rd-del="${esc(row.id)}">Delete</button>
                      </div>
                    </td>
                  </tr>`;
                })
                .join("")}</tbody>
            </table></div>`
          : '<p class="panel-note">No match in this event yet. Add a match first.</p>'
      }
    </div>

    <div class="rd-block">
      <div class="rd-block-head">
        <h3>Event champion</h3>
        <div class="panel-actions">
          ${
            champion
              ? `<button type="button" class="icon-btn" data-rd-champion-edit="${esc(champion.id)}">Edit</button>
                 <button type="button" class="icon-btn danger" data-rd-champion-del="${esc(champion.id)}">Delete</button>`
              : ""
          }
          <button type="button" class="btn btn-primary admin-btn-sm" data-rd-champion-add>+ Add champion</button>
        </div>
      </div>
      ${
        champion
          ? `<div class="rd-champion">
              <div><span class="rd-champion-kicker">Champion</span><strong>${esc(teamName(champion.champion_team_id))}</strong></div>
              <div><span class="rd-champion-kicker">Runner-up</span><strong>${
                champion.runner_team_id ? esc(teamName(champion.runner_team_id)) : "—"
              }</strong></div>
              <div><span class="rd-champion-kicker">Shown on site</span><strong>${
                Number(champion.visible ?? 1) !== 0 ? "Yes" : "No"
              }</strong></div>
            </div>`
          : '<p class="panel-note">No champion added. The public page stays empty until you add the name.</p>'
      }
    </div>

    <div class="rd-block">
      <div class="rd-block-head">
        <h3>Individual winners</h3>
        <button type="button" class="btn btn-primary admin-btn-sm" data-rd-winner-add>+ Add individual winner</button>
      </div>
      ${
        winners.length
          ? `<div class="table-responsive"><table class="admin-table">
              <thead><tr><th>Award</th><th>Winner</th><th>College</th><th>Shown</th><th>Actions</th></tr></thead>
              <tbody>${winners
                .map(
                  (row) => `<tr>
                    <td><strong>${esc(row.award)}</strong></td>
                    <td>${esc(row.winner_name)}${row.jersey ? ` <small class="muted">#${esc(row.jersey)}</small>` : ""}</td>
                    <td>${esc(teamName(row.team_id))}</td>
                    <td>${Number(row.visible ?? 1) !== 0 ? "Published" : "Draft"}</td>
                    <td>
                      <div class="row-actions">
                        <button type="button" class="icon-btn" data-rd-winner-edit="${esc(row.id)}">Edit</button>
                        <button type="button" class="icon-btn danger" data-rd-winner-del="${esc(row.id)}">Delete</button>
                      </div>
                    </td>
                  </tr>`,
                )
                .join("")}</tbody>
            </table></div>`
          : '<p class="panel-note">No individual winner added yet.</p>'
      }
    </div>`;

  eventSel.onchange = () => {
    desk.label = eventSel.value;
    renderResultDesk();
  };

  host.querySelectorAll("[data-rd-edit]").forEach((button) => {
    button.onclick = () => editFixture(button.dataset.rdEdit);
  });
  host.querySelectorAll("[data-rd-del]").forEach((button) => {
    button.onclick = () => removeRecord("fixtures", button.dataset.rdDel, "match");
  });
  host.querySelectorAll("[data-rd-result]").forEach((button) => {
    button.onclick = () => {
      const fixture = state.data.fixtures.find((row) => row.id === button.dataset.rdResult);
      if (!fixture) return;
      matchDeskState = {
        event: fixture.event_name,
        category: fixture.category || "",
        pool: fixture.pool_name || "",
        match: fixture.id,
      };
      setTab("schedule");
      renderMatchDesk();
    };
  });
  host.querySelector("[data-rd-add-match]").onclick = () => {
    if (!state.data.days.length) return toast("Add a fest day first", "error");
    editFixture(undefined, mapPresetFor(desk.label, "Main draw"));
  };
  host.querySelector("[data-rd-champion-add]").onclick = () =>
    editChampion(undefined, { event_name: desk.label, category });
  host.querySelectorAll("[data-rd-champion-edit]").forEach((button) => {
    button.onclick = () => editChampion(button.dataset.rdChampionEdit);
  });
  host.querySelectorAll("[data-rd-champion-del]").forEach((button) => {
    button.onclick = () => removeRecord("champions", button.dataset.rdChampionDel, "event champion");
  });
  host.querySelector("[data-rd-winner-add]").onclick = () =>
    editWinner(undefined, { event_name: base, category, visible: 1 });
  host.querySelectorAll("[data-rd-winner-edit]").forEach((button) => {
    button.onclick = () => editWinner(button.dataset.rdWinnerEdit);
  });
  host.querySelectorAll("[data-rd-winner-del]").forEach((button) => {
    button.onclick = () => removeRecord("winners", button.dataset.rdWinnerDel, "individual winner");
  });
}

/* ---------------------------- publish bar --------------------------- */

function renderPublishBar() {
  const bar = $("#publishBar");
  if (!bar) return;
  bar.hidden = !state.data?.dirty;
}

async function publishChanges() {
  try {
    await api("/api/admin/publish", { method: "POST" });
    toast("Changes are live on the website");
    await loadData();
  } catch (error) {
    toast(error.message, "error");
  }
}

async function discardChanges() {
  const ok = await confirmDialog(
    "Discard unpublished changes?",
    "The site goes back to the published version. This cannot be undone.",
  );
  if (!ok) return;
  try {
    await api("/api/admin/discard", { method: "POST" });
    toast("Draft discarded");
    await loadData();
  } catch (error) {
    toast(error.message, "error");
  }
}

/* ------------------------------ wiring ------------------------------ */

function setTab(tab) {
  state.tab = tab;
  $$(".admin-panel").forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === tab));
  $$(".admin-nav-item").forEach((item) => item.classList.toggle("active", item.dataset.tab === tab));
  const titles = {
    matchcenter: ["Match center", "Event, then Women or Men, then the matches that still need a result."],
    overview: ["Dashboard", "Everything on the public site is controlled from here."],
    homepage: ["Homepage editor", "Sections, order, hero text and the countdown."],
    theme: ["Theme & fonts", "Colours, fonts, sizes, cards and buttons."],
    navigation: ["Navigation", "Menu labels, order, visibility and footer links."],
    carousel: ["Carousel & scroll", "Automatic scrolling, speed, spacing and arrows."],
    events: ["Events / sports", "Posters, descriptions, places and visibility."],
    fixturemap: ["Fixture map", "One bracket for each pool. Edit any match here."],
    resultdesk: ["Results & winners", "Matches, event champion and individual winners of each event and category."],
    teams: ["Colleges & teams", "Participating colleges, short names and logos."],
    schedule: ["Matches & days", "Fest days and the fixtures played on each day."],
    results: ["Results", "Publish podiums and keep the leaderboard accurate."],
    champions: ["Sport champions", "Winner and runner-up of each sport and category."],
    winners: ["Individual winners", "Awards such as MVP, best player and top scorer."],
    leaderboard: ["Leaderboard", "Display options. Ranking always follows the results."],
    sponsors: ["Sponsors", "Logo carousel shown on the public site."],
    gallery: ["Gallery", "Upload and curate live fest photos."],
    venues: ["Venues & map", "Places, coordinates and the campus map."],
    committee: ["Committee & contacts", "Convenor, co-convenor, committee and social links."],
    content: ["Site content", "Every headline, paragraph, contact and colour on the site."],
    advanced: ["Advanced settings", "Browser title, favicon, notices and maintenance mode."],
    security: ["Security & backup", "Password and full content backups."],
  };
  const [title, subtitle] = titles[tab] || ["Dashboard", ""];
  $("#pageTitle").textContent = title;
  $("#pageSubtitle").textContent = subtitle;
  $("#adminSidebar").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

$$(".admin-nav-item").forEach((item) =>
  item.addEventListener("click", () => setTab(item.dataset.tab)),
);
$$("[data-goto-tab]").forEach((link) =>
  link.addEventListener("click", (event) => {
    event.preventDefault();
    setTab(link.dataset.gotoTab);
  }),
);

$("#adminMenuToggle").addEventListener("click", () => $("#adminSidebar").classList.toggle("open"));
$("#refreshButton").addEventListener("click", loadData);
$("#logoutButton").addEventListener("click", logout);
$("#logoutButtonBottom").addEventListener("click", logout);

$("[data-action='add-team']").addEventListener("click", () => editTeam());
$$("[data-action='add-day']").forEach((button) =>
  button.addEventListener("click", () => editDay()),
);
$("[data-action='add-fixture']").addEventListener("click", () => {
  if (!state.data.days.length) return toast("Add a fest day first", "error");
  editFixture();
});
$("[data-action='add-result']").addEventListener("click", () => editResult());
$("[data-action='add-sponsor']").addEventListener("click", () => editSponsor());
$$("[data-action='add-event']").forEach((button) =>
  button.addEventListener("click", () => editEvent()),
);
$("[data-action='map-add-match']").addEventListener("click", () => {
  if (!state.data.days.length) return toast("Add a fest day first", "error");
  const desk = mapDesk || {};
  editFixture(undefined, mapPresetFor(desk.label, desk.pool));
});
$("[data-action='add-champion']").addEventListener("click", () => editChampion());
$("[data-action='add-winner']").addEventListener("click", () => editWinner());
$("#publishBtn").addEventListener("click", publishChanges);
$("#discardBtn").addEventListener("click", discardChanges);
$("#previewBtn").addEventListener("click", () =>
  window.open(`/?preview=1&t=${Date.now()}`, "_blank", "noopener"),
);

$("[data-action='upload-gallery']").addEventListener("click", () => $("#galleryUpload").click());
$("#galleryUpload").addEventListener("change", async (event) => {
  await uploadGalleryFiles(event.target.files);
  event.target.value = "";
});

$("[data-action='export-backup']").addEventListener("click", exportBackup);
$("[data-action='import-backup']").addEventListener("click", () => $("#importFile").click());
$("#importFile").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (file) await importBackup(file);
  event.target.value = "";
});

document.addEventListener("DOMContentLoaded", boot);
