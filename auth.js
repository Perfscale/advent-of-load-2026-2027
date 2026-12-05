const AOL_REPOSITORY = "https://github.com/perfscale/advent-of-load-2026-2027";
let authContinuation = null;
let authUser = null;
let authProviders = { github: false };
try { authUser = JSON.parse(localStorage.getItem("advent-of-load-auth") || "null"); } catch {}

function authEscape(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function renderAuth() {
  document.querySelectorAll("[data-auth-ui]").forEach((container) => {
    container.innerHTML = authUser
      ? `<button class="auth-profile" data-auth-signout title="${t("auth.signout")}"><span class="auth-avatar">GH</span><span>@${authEscape(authUser.login)}</span></button>`
      : `<button class="auth-signin" data-auth-open><span data-i18n="auth.signin">${t("auth.signin")}</span> <span>↗</span></button>`;
  });
  document.querySelector("[data-auth-open]")?.addEventListener("click", () => openAuth());
  document.querySelector("[data-auth-signout]")?.addEventListener("click", signOut);
  document.dispatchEvent(new CustomEvent("advent-auth-changed"));
}

function openAuth(afterAuth = null) {
  authContinuation = afterAuth;
  const dialog = document.querySelector("#auth-dialog");
  document.querySelector("#auth-content").innerHTML = `<div class="submit-intro"><span class="section-kicker">${t("auth.kicker")}</span><h3>${t("auth.title")}</h3><p>${t("auth.description")}</p></div><div class="auth-providers"><button class="auth-provider github" data-provider="github"><span class="auth-provider-icon">GH</span><span><b>GitHub</b><small>${t("auth.github")}</small></span><i>→</i></button></div><div class="auth-demo-note">${t(authProviders.github ? "auth.live" : "auth.demo")}</div>`;
  dialog.querySelector("[data-provider]").addEventListener("click", signIn);
  if (!dialog.open) dialog.showModal();
}

function signIn() {
  if (authProviders.github) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    location.assign(`/api/auth/github?return=${encodeURIComponent(returnTo)}`);
    return;
  }
  authUser = { provider: "github", login: "performance-engineer" };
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
  return `<div class="submit-intro"><span class="section-kicker">${t("submit.kicker")}</span><h3>${t("submit.title")}</h3><p>${t("submit.githubDescription")}</p></div><div class="submission-auth-gate"><span class="access-icon">GH</span><div><b>GitHub · ${t("submit.authRequired")}</b><p>${t("submit.authHint")}</p></div></div><button class="button button-primary" id="submission-signin">${t("auth.githubButton")} →</button><a class="mirror-link" href="${AOL_REPOSITORY}" target="_blank" rel="noreferrer">${t("submit.repository")} ↗</a>`;
}

function submissionTemplate(prefix) {
  if (!authUser || authUser.provider !== "github") return authGateTemplate();
  return `<div class="submit-intro"><span class="section-kicker">${t("submit.kicker")}</span><h3>${t("submit.title")}</h3><p>${t("submit.githubDescription")}</p></div><div class="access-note"><span class="access-icon">GH</span><p><b>@${authEscape(authUser.login)}</b> · ${t("submit.githubAccess")}</p></div><form id="${prefix}-submission-form" class="submission-form"><label>${t("submit.url")}<input id="${prefix}-report-url" name="report" type="url" placeholder="https://app.perfscale.su/reports/…" required></label><label>${t("submit.notes")}<textarea id="${prefix}-submission-notes" name="notes" rows="5" placeholder="${t("submit.notesPlaceholder")}" required></textarea></label><div class="attached-artifacts"><span>↳ ${t("workspace.artifacts")}</span><b>GITHUB ISSUE</b></div><label class="consent-row"><input id="${prefix}-submission-consent" type="checkbox" required><span>${t("submit.consent")}</span></label><div id="${prefix}-submission-message" role="status"></div><button class="button button-primary" type="submit">${t("submit.githubButton")} ↗</button><p class="submit-repository">github.com/perfscale/advent-of-load-2026-2027</p></form>`;
}

function bindSubmission({ prefix, day, files, acceptance, onSubmitted, reopen }) {
  document.querySelector("#submission-signin")?.addEventListener("click", () => { authContinuation = reopen; signIn(); });
  const form = document.querySelector(`#${prefix}-submission-form`);
  if (!form) return;
  form.addEventListener("submit", async (event) => {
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
    const configuration = source.flatMap(([name, content]) => [`# ${name}`, content || "# empty", ""]).join("\n");
    const dayLabel = `Day ${String(day).padStart(2, "0")}`;
    const agent = form.dataset.agentSubmission === "true" ? window.adventAgent?.metadata({ effortTokens: form.dataset.agentTokens, model: form.dataset.agentModel, effort: form.dataset.agentEffort }) : null;
    const submitButton = form.querySelector("button[type=submit]");
    submitButton.disabled = true;
    message.className = "form-message";
    message.textContent = t("submit.publishing");
    if (authUser.remote) {
      try {
        const submissionId = form.dataset.submissionId ||= crypto.randomUUID().replaceAll("-", "");
        const response = await fetch("/api/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ day, report, notes, configuration, agent, acceptance, submissionId }),
        });
        const result = await response.json();
        if (response.status === 401) {
          authUser = null;
          renderAuth();
          throw new Error("github_authentication_expired");
        }
        if (!response.ok) {
          const error = new Error(result.error || "submission_failed");
          error.retryAfter = response.headers.get("Retry-After");
          throw error;
        }
        message.className = "form-message success";
        message.innerHTML = `${t("submit.published")} <a href="${result.submission.url}" target="_blank" rel="noreferrer">#${result.submission.number} ↗</a>`;
        onSubmitted?.(result.submission);
      } catch (error) {
        message.className = "form-message error";
        const key = error.message === "github_authentication_expired" ? "submit.sessionExpired" : error.message === "submission_rate_limited" || error.message === "github_rate_limited" ? "submit.rateLimited" : error.message === "payload_too_large" ? "submit.tooLarge" : "submit.error";
        message.textContent = t(key).replace("{seconds}", error.retryAfter || "3600");
        submitButton.disabled = false;
      }
      return;
    }
    const submittedNotes = agent ? `${notes}\n\nAgent: ${agent.agentName}\nModel: ${agent.model}\nEffort: ${agent.effort} · ${agent.agentTokens.toLocaleString("en-US")} tokens` : notes;
    const url = `${AOL_REPOSITORY}/issues/new?${new URLSearchParams({ template: "submission.yml", title: `[${dayLabel}] Submission`, day: dayLabel, report, notes: submittedNotes, configuration, labels: `submission,day-${day}` })}`;
    window.open(url, "_blank", "noopener,noreferrer");
    message.className = "form-message success";
    message.textContent = t("submit.githubSuccess");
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
  authProviders = { github: Boolean(session.providers?.github) };
  if (session.user?.provider === "github") {
    authUser = { ...session.user, remote: true };
    if (typeof syncVerifiedSubmissions === "function") syncVerifiedSubmissions();
  }
  renderAuth();
}).catch(() => {});
