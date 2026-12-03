const AOL_REPOSITORY = "https://github.com/perfscale/advent-of-load-2026-2027";
const AOL_MIRROR = "https://gitflic.ru/project/perfscale/advent-of-load-2026-2027";
const requestedSubmissionProvider = new URLSearchParams(location.search).get("submission");
const AOL_SUBMISSION_PROVIDER = ["github", "gitflic"].includes(requestedSubmissionProvider) ? requestedSubmissionProvider : location.hostname === "perfscale.ru" ? "gitflic" : "github";
let authContinuation = null;
let authUser = null;
let authProviders = { github: false, gitflic: false };
try { authUser = JSON.parse(localStorage.getItem("advent-of-load-auth") || "null"); } catch {}

function authEscape(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function renderAuth() {
  document.querySelectorAll("[data-auth-ui]").forEach((container) => {
    container.innerHTML = authUser
      ? `<button class="auth-profile" data-auth-signout title="${t("auth.signout")}"><span class="auth-avatar">${authUser.provider === "github" ? "GH" : "GF"}</span><span>@${authEscape(authUser.login)}</span></button>`
      : `<button class="auth-signin" data-auth-open><span data-i18n="auth.signin">${t("auth.signin")}</span> <span>↗</span></button>`;
  });
  document.querySelector("[data-auth-open]")?.addEventListener("click", () => openAuth());
  document.querySelector("[data-auth-signout]")?.addEventListener("click", signOut);
}

function openAuth(afterAuth = null) {
  authContinuation = afterAuth;
  const dialog = document.querySelector("#auth-dialog");
  document.querySelector("#auth-content").innerHTML = `<div class="submit-intro"><span class="section-kicker">${t("auth.kicker")}</span><h3>${t("auth.title")}</h3><p>${t("auth.description")}</p></div><div class="auth-providers"><button class="auth-provider github" data-provider="github"><span class="auth-provider-icon">GH</span><span><b>GitHub</b><small>${t("auth.github")}</small></span><i>→</i></button><button class="auth-provider" data-provider="gitflic"><span class="auth-provider-icon">GF</span><span><b>GitFlic</b><small>${t("auth.gitflic")}</small></span><i>→</i></button></div><div class="auth-demo-note">${t(authProviders.github || authProviders.gitflic ? "auth.live" : "auth.demo")}</div><a class="mirror-link" href="${AOL_MIRROR}" target="_blank" rel="noreferrer">${t("auth.mirror")} ↗</a>`;
  dialog.querySelectorAll("[data-provider]").forEach((button) => button.addEventListener("click", () => signIn(button.dataset.provider)));
  if (!dialog.open) dialog.showModal();
}

function signIn(provider) {
  if (authProviders[provider]) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    location.assign(`/api/auth/${provider}?return=${encodeURIComponent(returnTo)}`);
    return;
  }
  authUser = { provider, login: provider === "github" ? "performance-engineer" : "sre-engineer" };
  localStorage.setItem("advent-of-load-auth", JSON.stringify(authUser));
  document.querySelector("#auth-dialog").close();
  renderAuth();
  const continuation = authContinuation;
  authContinuation = null;
  continuation?.();
}

function signOut() {
  if (authUser?.remote) fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  authUser = null;
  localStorage.removeItem("advent-of-load-auth");
  renderAuth();
}

function authGateTemplate() {
  const providerName = AOL_SUBMISSION_PROVIDER === "github" ? "GitHub" : "GitFlic";
  return `<div class="submit-intro"><span class="section-kicker">${t("submit.kicker")}</span><h3>${t("submit.title")}</h3><p>${t(`submit.${AOL_SUBMISSION_PROVIDER}Description`)}</p></div><div class="submission-auth-gate"><span class="access-icon">${AOL_SUBMISSION_PROVIDER === "github" ? "GH" : "GF"}</span><div><b>${providerName} · ${t("submit.authRequired")}</b><p>${t("submit.authHint")}</p></div></div><button class="button button-primary" id="submission-signin">${t(`auth.${AOL_SUBMISSION_PROVIDER}Button`)} →</button><a class="mirror-link" href="${AOL_SUBMISSION_PROVIDER === "github" ? AOL_REPOSITORY : AOL_MIRROR}" target="_blank" rel="noreferrer">${t("submit.repository")} ↗</a>`;
}

function submissionTemplate(prefix) {
  if (!authUser || authUser.provider !== AOL_SUBMISSION_PROVIDER) return authGateTemplate();
  const github = AOL_SUBMISSION_PROVIDER === "github";
  const repository = github ? "github.com/perfscale/advent-of-load-2026-2027" : "gitflic.ru/project/perfscale/advent-of-load-2026-2027";
  return `<div class="submit-intro"><span class="section-kicker">${t("submit.kicker")}</span><h3>${t("submit.title")}</h3><p>${t(`submit.${AOL_SUBMISSION_PROVIDER}Description`)}</p></div><div class="access-note"><span class="access-icon">${github ? "GH" : "GF"}</span><p><b>@${authEscape(authUser.login)}</b> · ${t(`submit.${AOL_SUBMISSION_PROVIDER}Access`)}</p></div><form id="${prefix}-submission-form" class="submission-form"><label>${t("submit.url")}<input id="${prefix}-report-url" name="report" type="url" placeholder="https://app.perfscale.su/reports/…" required></label><label>${t("submit.notes")}<textarea id="${prefix}-submission-notes" name="notes" rows="5" placeholder="${t("submit.notesPlaceholder")}" required></textarea></label><div class="attached-artifacts"><span>↳ ${t("workspace.artifacts")}</span><b>${github ? "GITHUB" : "GITFLIC"} ISSUE</b></div><label class="consent-row"><input id="${prefix}-submission-consent" type="checkbox" required><span>${t("submit.consent")}</span></label><div id="${prefix}-submission-message" role="status"></div><button class="button button-primary" type="submit">${t(`submit.${AOL_SUBMISSION_PROVIDER}Button`)} ↗</button><p class="submit-repository">${repository}</p></form>`;
}

function bindSubmission({ prefix, day, files, onSubmitted, reopen }) {
  document.querySelector("#submission-signin")?.addEventListener("click", () => { authContinuation = reopen; signIn(AOL_SUBMISSION_PROVIDER); });
  const form = document.querySelector(`#${prefix}-submission-form`);
  if (!form) return;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const message = document.querySelector(`#${prefix}-submission-message`);
    if (!form.checkValidity()) {
      message.className = "form-message error";
      message.textContent = t("submit.required");
      form.reportValidity();
      return;
    }
    const report = form.elements.report.value;
    const notes = form.elements.notes.value;
    const source = Object.entries(files).filter(([name]) => ["challenge.yaml", "baseline.yaml", "config.yaml"].includes(name));
    const body = [
      `## Day ${String(day).padStart(2, "0")} submission`, "", `**Report:** ${report}`, "", "### Root cause and evidence", notes, "",
      "### Configuration", ...source.flatMap(([name, content]) => [`<details><summary>${name}</summary>`, "", "```yaml", content || "# empty", "```", "</details>", ""]),
      "Submitted from the Advent of Load workspace.",
    ].join("\n");
    const title = `[Day ${String(day).padStart(2, "0")}] Submission`;
    let url;
    if (AOL_SUBMISSION_PROVIDER === "github") {
      url = `${AOL_REPOSITORY}/issues/new?${new URLSearchParams({ title, body, labels: `submission,day-${day}` })}`;
    } else {
      url = `${AOL_MIRROR}/issue/create`;
      navigator.clipboard?.writeText(`${title}\n\nLabels: submission, day-${day}\n\n${body}`).catch(() => {});
    }
    window.open(url, "_blank", "noopener,noreferrer");
    message.className = "form-message success";
    message.textContent = t(`submit.${AOL_SUBMISSION_PROVIDER}Success`);
    form.querySelector("button[type=submit]").disabled = true;
    onSubmitted?.();
  });
}

function mountAuth() {
  if (!document.querySelector("#auth-dialog")) {
    document.body.insertAdjacentHTML("beforeend", `<dialog class="challenge-dialog auth-dialog" id="auth-dialog"><button class="dialog-close" aria-label="Close">×</button><div id="auth-content"></div></dialog>`);
    document.querySelector("#auth-dialog .dialog-close").addEventListener("click", () => document.querySelector("#auth-dialog").close());
  }
  renderAuth();
}

mountAuth();

fetch("/api/auth/session", { headers: { Accept: "application/json" } }).then((response) => {
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return null;
  return response.json();
}).then((session) => {
  if (!session) return;
  authProviders = session.providers;
  if (session.user) authUser = { ...session.user, remote: true };
  renderAuth();
}).catch(() => {});
