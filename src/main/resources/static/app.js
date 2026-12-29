/**
 * =========================================
 * Jobbsøkertracking Frontend (app.js)
 * =========================================
 *
 * Beskrivelse:
 * Denne filen håndterer hele frontend-logikken i applikasjonen.
 *
 * Ansvar:
 * - autentisering (login, register, logout)
 * - API-kall mot backend
 * - rendering av søknader, statistikk og antall sendte søknader
 * - språkstøtte (norsk / engelsk)
 * - dynamisk auth-modal
 * - håndtering av verify-status fra URL
 *
 * Teknisk:
 * - Vanilla JavaScript
 * - REST API via fetch()
 * - credentials: "include" for cookie-basert auth
 * - state-basert UI-oppdatering
 */

const API = {
  register: "/api/auth/register",
  login: "/api/auth/login",
  me: "/api/auth/me",
  logout: "/api/auth/logout",

  resendVerification: "/api/auth/resend-verification",
  forgotPassword: "/api/auth/forgot-password",
  resetPassword: "/api/auth/reset-password",

  apps: "/api/apps",
};

const STORAGE_LANG = "lang";

function storedLanguage() {
  try { return localStorage.getItem(STORAGE_LANG) === "en" ? "en" : "no"; }
  catch { return "no"; }
}

const state = {
  me: null,
  apps: [],
  filter: "ALL",
  lang: storedLanguage(),

  authView: "login",
  resetToken: null,
};

const T = {
  no: {
    subtitle: "Hold oversikt over søknadene dine.",
    login: "Logg inn",
    logout: "Logg ut",
    register: "Opprett bruker",
    email: "E-post",
    password: "Passord",
    confirmPassword: "Bekreft passord",

    newApp: "Ny søknad",
    apps: "Søknader",
    add: "Legg til",
    companyReq: "Firma og stilling er påkrevd",
    loginHint: "Logg inn for å lagre og se dine søknader.",
    emptyLogin: "Ingen treff. Logg inn for å se dine søknader.",
    empty: "Ingen treff.",

    link: "Link",
    deadline: "Frist",
    status: "Status",
    del: "Slett",

    planned: "Planlagt",
    applied: "Søkt",
    interview: "Intervju",
    rejectedAfterInterview: "Intervju-Avslått",
    rejected: "Avslått",
    offer: "Tilbud",
    all: "Alle",

    forgotPassword: "Glemt passord?",
    resendVerification: "Send ny bekreftelseslenke",
    send: "Send",
    back: "Tilbake",
    resetTitle: "Reset passord",
    resetBtn: "Reset",
    passwordMismatch: "Passord er ikke samme",
    fillEmail: "Fyll inn e-post",
    fillEmailAndPassword: "Fyll inn e-post og passord",
    regOk: "Bruker opprettet. Sjekk e-posten din for bekreftelseslenke.",
    resetLinkSent: "Hvis e-post finnes, er reset-link sendt.",
    verificationSent: "Hvis e-post finnes, er ny bekreftelse sendt.",
    resetOk: "Passord er oppdatert. Du kan logge inn nå.",
    total: "Total",
    missingToken: "Token mangler",
    genericError: "Noe gikk galt",
    error: "Feil",
    companyLabel: "Firma *",
    roleLabel: "Stilling *",
    companyPlaceholder: "F.eks. DNB / Telenor",
    rolePlaceholder: "F.eks. Junior utvikler",
    applicationsSent: "søknader sendt",
    footerDescription: "Jobbsøkertracking er en moderne webapplikasjon under kontinuerlig utvikling, med fokus på funksjonalitet, brukervennlighet, sikkerhet og ytelse.",
    switchToLight: "Bytt til lys modus",
    switchToDark: "Bytt til mørk modus",
    closeDialog: "Lukk dialog",
    language: "Språk",

    verifySuccess: "Kontoen din er aktivert. Du kan logge inn nå.",
    verifyUsed: "Denne bekreftelseslenken er allerede brukt.",
    verifyExpired: "Bekreftelseslenken er utløpt. Be om en ny.",
    verifyInvalid: "Ugyldig bekreftelseslenke.",
    verifyError: "Det oppstod en feil under aktivering av konto.",
  },
  en: {
    subtitle: "Keep track of your applications.",
    login: "Sign in",
    logout: "Sign out",
    register: "Create account",
    email: "Email",
    password: "Password",
    confirmPassword: "Confirm password",

    newApp: "New application",
    apps: "Applications",
    add: "Add",
    companyReq: "Company and role are required",
    loginHint: "Sign in to save and view your applications.",
    emptyLogin: "No results. Sign in to view your applications.",
    empty: "No results.",

    link: "Link",
    deadline: "Deadline",
    status: "Status",
    del: "Delete",

    planned: "Planned",
    applied: "Applied",
    interview: "Interview",
    rejectedAfterInterview: "Rejected after interview",
    rejected: "Rejected",
    offer: "Offer",
    all: "All",

    forgotPassword: "Forgot password?",
    resendVerification: "Resend verification",
    send: "Send",
    back: "Back",
    resetTitle: "Reset password",
    resetBtn: "Reset",
    passwordMismatch: "Passwords do not match",
    fillEmail: "Enter email",
    fillEmailAndPassword: "Enter email and password",
    regOk: "Account created. Check your email to verify your account.",
    resetLinkSent: "If the email exists, a reset link was sent.",
    verificationSent: "If the email exists, a new verification email was sent.",
    resetOk: "Password updated. You can sign in now.",
    total: "Total",
    missingToken: "Missing token",
    genericError: "Something went wrong",
    error: "Error",
    companyLabel: "Company *",
    roleLabel: "Role *",
    companyPlaceholder: "e.g. DNB / Telenor",
    rolePlaceholder: "e.g. Junior developer",
    applicationsSent: "applications sent",
    footerDescription: "Jobbsøkertracking is a modern web application under continuous development, with a focus on functionality, usability, security and performance.",
    switchToLight: "Switch to light mode",
    switchToDark: "Switch to dark mode",
    closeDialog: "Close dialog",
    language: "Language",

    verifySuccess: "Your account has been activated. You can sign in now.",
    verifyUsed: "This verification link has already been used.",
    verifyExpired: "This verification link has expired. Request a new one.",
    verifyInvalid: "Invalid verification link.",
    verifyError: "An error occurred while activating the account.",
  }
};

function t(key) {
  return (T[state.lang] && T[state.lang][key]) || key;
}

const $ = (sel) => document.querySelector(sel);

const loginBtn = $("#loginBtn");
const logoutBtn = $("#logoutBtn");
const whoami = $("#whoami");
const languageSelector = $("#languageSelector");
const languageOptions = Array.from(document.querySelectorAll(".languageOption"));
const themeBtn = $("#themeBtn");

function updateThemeButton() {
  if (!themeBtn) return;
  const label = t(document.documentElement.dataset.theme === "light" ? "switchToDark" : "switchToLight");
  themeBtn.setAttribute("aria-label", label);
  themeBtn.title = label;
}

themeBtn?.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem("theme", theme); } catch { /* Keep in-memory selection. */ }
  updateThemeButton();
});

const authModal = $("#authModal");
const closeAuth = $("#closeAuth");
const authForm = $("#authForm");
const authTitle = $("#authTitle");

const createForm = $("#createForm");
const formMsg = $("#formMsg");
const stats = $("#stats");
const listEl = $("#list");
const filterBtns = Array.from(document.querySelectorAll(".filter"));

const sentCount = $("#sentCount");

function setMsg(el, text, ok = false) {
  if (!el) return;
  el.textContent = text || "";
  el.classList.toggle("ok", !!ok);
}

function show(el) {
  el?.classList.remove("hidden");
}

function hide(el) {
  el?.classList.add("hidden");
}

let modalReturnFocus = null;

function openModal() {
  if (!authModal) return;
  modalReturnFocus = document.activeElement;
  authModal.classList.remove("hidden");
  authForm?.querySelector("input")?.focus();
}

function closeModal() {
  if (!authModal) return;
  authModal.classList.add("hidden");
  if (modalReturnFocus?.isConnected && !modalReturnFocus.closest(".hidden")) modalReturnFocus.focus();
}

function fmtDate(iso) {
  if (!iso) return "";
  if (state.lang === "no") {
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  }
  return iso;
}

function statusLabel(s) {
  switch (s) {
    case "PLANLAGT": return t("planned");
    case "SOKT": return t("applied");
    case "INTERVJU": return t("interview");
    case "INTERVJU_AVSLATT": return t("rejectedAfterInterview");
    case "AVSLATT": return t("rejected");
    case "TILBUD": return t("offer");
    default: return s;
  }
}

function statusClass(status) {
  switch ((status || "").trim().toUpperCase()) {
    case "PLANLAGT": return "status-planlagt";
    case "SOKT": return "status-sokt";
    case "INTERVJU": return "status-intervju";
    case "INTERVJU_AVSLATT": return "status-intervju-avslatt";
    case "TILBUD": return "status-tilbud";
    case "AVSLATT": return "status-avslatt";
    default: return "";
  }
}

async function apiFetch(url, options = {}) {
  return fetch(url, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
}

async function readError(res) {
  const txt = await res.text().catch(() => "");
  if (!txt) return `HTTP ${res.status}`;
  try {
    const obj = JSON.parse(txt);
    return obj?.error || obj?.message || txt;
  } catch {
    return txt;
  }
}

function getQueryToken() {
  const url = new URL(window.location.href);
  return url.searchParams.get("token");
}

function getVerifiedStatus() {
  const url = new URL(window.location.href);
  return url.searchParams.get("verified");
}

function clearQueryParams(...keys) {
  const url = new URL(window.location.href);
  keys.forEach((key) => url.searchParams.delete(key));
  window.history.replaceState({}, "", url.toString());
}

function verifiedMessage(status) {
  switch (status) {
    case "success": return t("verifySuccess");
    case "used": return t("verifyUsed");
    case "expired": return t("verifyExpired");
    case "invalid": return t("verifyInvalid");
    case "error": return t("verifyError");
    default: return "";
  }
}

function isVerifiedOk(status) {
  return status === "success";
}

function renderAuthView(message = "", ok = false) {
  if (!authForm) return;

  if (authTitle) {
    if (state.authView === "reset") authTitle.textContent = t("resetTitle");
    else if (state.authView === "register") authTitle.textContent = t("register");
    else if (state.authView === "forgot") authTitle.textContent = t("forgotPassword");
    else if (state.authView === "resend") authTitle.textContent = t("resendVerification");
    else authTitle.textContent = t("login");
  }

  const baseLinks = `
    <div class="modalLinks">
      <button type="button" class="linkBtn" data-action="forgot">${t("forgotPassword")}</button>
      <button type="button" class="linkBtn" data-action="resend">${t("resendVerification")}</button>
    </div>
  `;

  const msgBlock = `<div id="authMsg" class="msg ${ok ? "ok" : ""}">${message || ""}</div>`;

  if (state.authView === "login" || state.authView === "register") {
    authForm.innerHTML = `
      <input id="authEmail" type="email" autocomplete="email" aria-label="${t("email")}" placeholder="${t("email")}" required />
      <input id="authPassword" type="password" autocomplete="${state.authView === "login" ? "current-password" : "new-password"}" aria-label="${t("password")}" placeholder="${t("password")}" required />
      <div class="modalActions">
        <button class="btn primary" type="submit">
          ${state.authView === "login" ? t("login") : t("register")}
        </button>
        <button id="toggleAuthMode" class="btn ghost" type="button">
          ${state.authView === "login" ? t("register") : t("login")}
        </button>
      </div>
      ${baseLinks}
      ${msgBlock}
    `;
  }

  if (state.authView === "forgot") {
    authForm.innerHTML = `
      <input id="fpEmail" type="email" autocomplete="email" aria-label="${t("email")}" placeholder="${t("email")}" required />
      <div class="modalActions">
        <button class="btn primary" type="submit">${t("send")}</button>
        <button class="btn ghost" type="button" data-action="back">${t("back")}</button>
      </div>
      ${msgBlock}
    `;
  }

  if (state.authView === "resend") {
    authForm.innerHTML = `
      <input id="rvEmail" type="email" autocomplete="email" aria-label="${t("email")}" placeholder="${t("email")}" required />
      <div class="modalActions">
        <button class="btn primary" type="submit">${t("send")}</button>
        <button class="btn ghost" type="button" data-action="back">${t("back")}</button>
      </div>
      ${msgBlock}
    `;
  }

  if (state.authView === "reset") {
    authForm.innerHTML = `
      <input id="rpNew" type="password" autocomplete="new-password" aria-label="${t("password")}" placeholder="${t("password")}" required />
      <input id="rpConfirm" type="password" autocomplete="new-password" aria-label="${t("confirmPassword")}" placeholder="${t("confirmPassword")}" required />
      <div class="modalActions">
        <button class="btn primary" type="submit">${t("resetBtn")}</button>
        <button class="btn ghost" type="button" data-action="back">${t("back")}</button>
      </div>
      ${baseLinks}
      ${msgBlock}
    `;
  }
  // Rendered fields are ready now; never schedule focus that can steal input later.
  if (authModal && !authModal.classList.contains("hidden")) authForm.querySelector("input")?.focus();
}

function setAuthView(view, message = "", ok = false) {
  state.authView = view;
  renderAuthView(message, ok);
}

function applyI18n() {
  $("#t_footerDescription") && ($("#t_footerDescription").textContent = t("footerDescription"));
  document.documentElement.lang = state.lang === "no" ? "nb" : "en";
  $("#copyrightYear") && ($("#copyrightYear").textContent = String(new Date().getFullYear()));
  if (closeAuth) closeAuth.setAttribute("aria-label", t("closeDialog"));
  updateThemeButton();

  const subEl = $("#t_subtitle");
  if (subEl) subEl.textContent = t("subtitle");

  if (loginBtn) loginBtn.textContent = t("login");
  if (logoutBtn) logoutBtn.textContent = t("logout");
  if (languageSelector) languageSelector.setAttribute("aria-label", t("language"));
  languageOptions.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.lang === state.lang)));

  $("#t_newAppTitle") && ($("#t_newAppTitle").textContent = t("newApp"));
  $("#t_appsTitle") && ($("#t_appsTitle").textContent = t("apps"));
  $("#t_addBtn") && ($("#t_addBtn").textContent = t("add"));

  $("#t_f_all") && ($("#t_f_all").textContent = t("all"));
  $("#t_f_planned") && ($("#t_f_planned").textContent = t("planned"));
  $("#t_f_applied") && ($("#t_f_applied").textContent = t("applied"));
  $("#t_f_interview") && ($("#t_f_interview").textContent = t("interview"));
  $("#t_f_rejectedAfterInterview") && ($("#t_f_rejectedAfterInterview").textContent = t("rejectedAfterInterview"));
  $("#t_f_rejected") && ($("#t_f_rejected").textContent = t("rejected"));
  $("#t_f_offer") && ($("#t_f_offer").textContent = t("offer"));

  $("#t_companyLabel") && ($("#t_companyLabel").textContent = t("companyLabel"));
  $("#t_roleLabel") && ($("#t_roleLabel").textContent = t("roleLabel"));
  $("#t_linkLabel") && ($("#t_linkLabel").textContent = t("link"));
  $("#t_deadlineLabel") && ($("#t_deadlineLabel").textContent = t("deadline"));

  $("#t_companyPh") && ($("#t_companyPh").placeholder = t("companyPlaceholder"));
  $("#t_rolePh") && ($("#t_rolePh").placeholder = t("rolePlaceholder"));
  $("#t_linkPh") && ($("#t_linkPh").placeholder = "https://...");

  $("#t_loginHint") && ($("#t_loginHint").textContent = t("loginHint"));
  $("#t_emptyLogin") && ($("#t_emptyLogin").textContent = state.me ? t("empty") : t("emptyLogin"));
}

function updateAuthUI() {
  if (state.me?.email) {
    whoami.textContent = state.me.email;
    show(whoami);
    show(logoutBtn);
    hide(loginBtn);
  } else {
    whoami.textContent = "—";
    hide(whoami);
    hide(logoutBtn);
    show(loginBtn);
  }

  document.querySelector("#t_loginHint")?.classList.toggle("hidden", !!state.me);
  applyI18n();
}

function filteredApps() {
  if (state.filter === "ALL") return state.apps;
  return state.apps.filter(a => a.status === state.filter);
}

function renderStats() {
  if (!stats) return;

  const counts = { PLANLAGT: 0, SOKT: 0, INTERVJU: 0, INTERVJU_AVSLATT: 0, AVSLATT: 0, TILBUD: 0 };
  for (const a of state.apps) {
    if (counts[a.status] !== undefined) counts[a.status]++;
  }

  const total = state.apps.length;

  stats.textContent =
      `${t("planned")}: ${counts.PLANLAGT} • ` +
      `${t("applied")}: ${counts.SOKT} • ` +
      `${t("interview")}: ${counts.INTERVJU} • ` +
      `${t("rejectedAfterInterview")}: ${counts.INTERVJU_AVSLATT} • ` +
      `${t("rejected")}: ${counts.AVSLATT} • ` +
      `${t("offer")}: ${counts.TILBUD} • ` +
      `${t("total")}: ${total}`;

  const sent = counts.SOKT + counts.INTERVJU + counts.INTERVJU_AVSLATT + counts.AVSLATT + counts.TILBUD;
  if (sentCount) sentCount.textContent = `${sent} ${t("applicationsSent")}`;
}

function renderList() {
  if (!listEl) return;

  const apps = filteredApps();
  renderStats();
  listEl.innerHTML = "";

  if (!state.me) {
    const div = document.createElement("div");
    div.className = "muted";
    div.textContent = t("emptyLogin");
    listEl.appendChild(div);
    return;
  }

  if (apps.length === 0) {
    const div = document.createElement("div");
    div.className = "muted";
    div.textContent = t("empty");
    listEl.appendChild(div);
    return;
  }

  const today = new Date();
  const toISODate = (d) => d.toISOString().slice(0, 10);

  for (const a of apps) {
    const item = document.createElement("div");
    item.className = "item";

    if (a.deadline && a.status !== "AVSLATT" && a.status !== "INTERVJU_AVSLATT" && a.status !== "TILBUD") {
      if (a.deadline < toISODate(today)) item.classList.add("overdue");
    }

    const top = document.createElement("div");
    top.className = "top";

    const left = document.createElement("div");

    const title = document.createElement("div");
    title.className = "title";
    title.textContent = `${a.company} — ${a.role}`;
    left.appendChild(title);

    const meta = document.createElement("div");
    meta.className = "meta";

    const d = document.createElement("span");
    d.className = "badge";
    d.textContent = `${t("deadline")}: ${a.deadline ? fmtDate(a.deadline) : "—"}`;
    meta.appendChild(d);

    const s = document.createElement("span");
    s.className = `badge ${statusClass(a.status)}`;
    s.textContent = `${t("status")}: ${statusLabel(a.status)}`;
    meta.appendChild(s);

    if (a.link) {
      const link = document.createElement("a");
      link.href = a.link;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = t("link");
      meta.appendChild(link);
    }

    left.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "actions";

    const select = document.createElement("select");
    select.setAttribute("aria-label", `${t("status")}: ${a.company} — ${a.role}`);
    ["PLANLAGT", "SOKT", "INTERVJU", "INTERVJU_AVSLATT", "AVSLATT", "TILBUD"].forEach(st => {
      const opt = document.createElement("option");
      opt.value = st;
      opt.textContent = statusLabel(st);
      if (st === a.status) opt.selected = true;
      select.appendChild(opt);
    });

    select.addEventListener("change", async () => {
      try {
        await updateStatus(a.id, select.value);
      } catch (e) {
        select.value = a.status;
        console.error(e);
      }
    });

    const delBtn = document.createElement("button");
    delBtn.className = "btn ghost";
    delBtn.textContent = t("del");
    delBtn.addEventListener("click", async () => {
      try {
        await deleteApp(a.id);
      } catch (e) {
        console.error(e);
      }
    });

    actions.appendChild(select);
    actions.appendChild(delBtn);

    top.appendChild(left);
    top.appendChild(actions);

    item.appendChild(top);
    listEl.appendChild(item);
  }
}

async function loadMe() {
  try {
    const res = await apiFetch(API.me, { method: "GET" });
    if (!res.ok) {
      state.me = null;
      updateAuthUI();
      return;
    }
    state.me = await res.json();
    updateAuthUI();
  } catch {
    state.me = null;
    updateAuthUI();
  }
}

async function loadApps() {
  if (!state.me) {
    state.apps = [];
    renderList();
    return;
  }

  const res = await apiFetch(API.apps, { method: "GET" });
  if (!res.ok) {
    state.apps = [];
    renderList();
    return;
  }

  state.apps = await res.json();
  renderList();
}

async function doLogin(email, password) {
  const res = await apiFetch(API.login, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(await readError(res));
  state.me = await res.json();
  updateAuthUI();
  await loadApps();
}

async function doRegister(email, password) {
  const res = await apiFetch(API.register, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(await readError(res));
}

async function doResendVerification(email) {
  const res = await apiFetch(API.resendVerification, {
    method: "POST",
    body: JSON.stringify({ email }),
  });
  if (!res.ok) throw new Error(await readError(res));
}

async function doForgotPassword(email) {
  const res = await apiFetch(API.forgotPassword, {
    method: "POST",
    body: JSON.stringify({ email }),
  });
  if (!res.ok) throw new Error(await readError(res));
}

async function doResetPassword(token, password) {
  const res = await apiFetch(API.resetPassword, {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
  if (!res.ok) throw new Error(await readError(res));
}

async function doLogout() {
  await apiFetch(API.logout, { method: "POST" });
  state.me = null;
  state.apps = [];
  updateAuthUI();
  renderList();
}

async function createApp(payload) {
  const res = await apiFetch(API.apps, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await readError(res));
  const created = await res.json();
  state.apps = [created, ...state.apps];
  renderList();
}

async function updateStatus(id, status) {
  const res = await apiFetch(`${API.apps}/${id}/status`, {
    method: "PUT",
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error(await readError(res));
  const updated = await res.json();
  state.apps = state.apps.map(a => (a.id === id ? updated : a));
  renderList();
}

async function deleteApp(id) {
  const res = await apiFetch(`${API.apps}/${id}`, { method: "DELETE" });
  if (!(res.status === 204 || res.ok)) throw new Error(await readError(res));
  state.apps = state.apps.filter(a => a.id !== id);
  renderList();
}

loginBtn?.addEventListener("click", (e) => {
  e.preventDefault();
  setAuthView("login");
  openModal();
});

closeAuth?.addEventListener("click", (e) => {
  e.preventDefault();
  closeModal();
});

authModal?.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { e.preventDefault(); closeModal(); return; }
  if (e.key !== "Tab") return;
  const controls = Array.from(authModal.querySelectorAll("button, input, select, a[href], [tabindex='0']"))
    .filter(el => !el.disabled && el.getClientRects().length);
  const first = controls[0], last = controls[controls.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
});

authModal?.addEventListener("click", (e) => {
  if (e.target === authModal) closeModal();
});

authForm?.addEventListener("click", (e) => {
  const btn = e.target?.closest?.("button");
  if (!btn) return;

  const action = btn.getAttribute("data-action");
  if (!action) return;

  e.preventDefault();

  if (action === "forgot") return setAuthView("forgot");
  if (action === "resend") return setAuthView("resend");
  if (action === "back") return setAuthView("login");
});

authForm?.addEventListener("click", (e) => {
  const toggle = e.target?.closest?.("#toggleAuthMode");
  if (!toggle) return;
  e.preventDefault();
  setAuthView(state.authView === "login" ? "register" : "login");
});

authForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    if (state.authView === "login" || state.authView === "register") {
      const email = (authForm.querySelector("#authEmail")?.value || "").trim().toLowerCase();
      const password = authForm.querySelector("#authPassword")?.value || "";
      if (!email || !password) return renderAuthView(t("fillEmailAndPassword"), false);

      if (state.authView === "register") {
        await doRegister(email, password);
        setAuthView("login", t("regOk"), true);
        return;
      }

      await doLogin(email, password);
      closeModal();
      return;
    }

    if (state.authView === "forgot") {
      const email = (authForm.querySelector("#fpEmail")?.value || "").trim().toLowerCase();
      if (!email) return renderAuthView(t("fillEmail"), false);
      await doForgotPassword(email);
      setAuthView("login", t("resetLinkSent"), true);
      return;
    }

    if (state.authView === "resend") {
      const email = (authForm.querySelector("#rvEmail")?.value || "").trim().toLowerCase();
      if (!email) return renderAuthView(t("fillEmail"), false);
      await doResendVerification(email);
      setAuthView("login", t("verificationSent"), true);
      return;
    }

    if (state.authView === "reset") {
      const newPass = authForm.querySelector("#rpNew")?.value || "";
      const confirm = authForm.querySelector("#rpConfirm")?.value || "";
      if (newPass !== confirm) return renderAuthView(t("passwordMismatch"), false);
      if (!state.resetToken) return renderAuthView(t("missingToken"), false);

      await doResetPassword(state.resetToken, newPass);

      clearQueryParams("token");
      state.resetToken = null;
      setAuthView("login", t("resetOk"), true);
      return;
    }
  } catch (err) {
    renderAuthView(err?.message || t("genericError"), false);
    console.error(err);
  }
});

logoutBtn?.addEventListener("click", async () => {
  try {
    await doLogout();
  } catch (e) {
    console.error(e);
  }
});

createForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  setMsg(formMsg, "");

  if (!state.me) {
    setMsg(formMsg, t("loginHint"));
    setAuthView("login");
    openModal();
    return;
  }

  const fd = new FormData(createForm);
  const company = (fd.get("company") || "").toString().trim();
  const role = (fd.get("role") || "").toString().trim();
  const link = (fd.get("link") || "").toString().trim();
  const deadline = (fd.get("deadline") || "").toString().trim();

  if (!company || !role) return setMsg(formMsg, t("companyReq"));

  try {
    await createApp({ company, role, link, deadline });
    createForm.reset();
    setMsg(formMsg, "", true);
  } catch (err) {
    setMsg(formMsg, err?.message || t("error"));
    console.error(err);
  }
});

filterBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    filterBtns.forEach(b => {
      b.classList.remove("active");
      b.setAttribute("aria-pressed", "false");
    });
    btn.classList.add("active");
    btn.setAttribute("aria-pressed", "true");
    state.filter = btn.dataset.filter || "ALL";
    renderList();
  });
});

languageOptions.forEach(button => button.addEventListener("click", () => {
  const language = button.dataset.lang;
  if (language === state.lang || !["no", "en"].includes(language)) return;
  state.lang = language;
  try { localStorage.setItem(STORAGE_LANG, state.lang); } catch { /* Keep current language. */ }
  applyI18n();
  renderList();
  if (authModal && !authModal.classList.contains("hidden")) renderAuthView();
}));

/**
INIT
Kjører når siden lastes:
- setter språk
- oppdaterer login-visning
- sjekker reset-token
- laster bruker og søknader
*/
(async function init() {
  applyI18n();
  updateAuthUI();

  const token = getQueryToken();
  const verified = getVerifiedStatus();

  await loadMe();
  await loadApps();

  if (token) {
    state.resetToken = token;
    state.authView = "reset";
    openModal();
    renderAuthView();
    return;
  }

  if (verified) {
    const msg = verifiedMessage(verified);
    const ok = isVerifiedOk(verified);

    state.authView = "login";
    openModal();
    renderAuthView(msg, ok);

    clearQueryParams("verified");
    return;
  }
})();
