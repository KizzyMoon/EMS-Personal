(() => {
  const DAY_ONE_GUIDE = "https://docs.google.com/document/d/1cCbYAlOkZ0ZSn1kbN2U_4Ql-bUiunQJwxBfY1hMsF2w/preview";
  const DAY_TWO_GUIDE = "https://docs.google.com/document/d/1pE2pAXrG3TDVf6JPaqYqKDCvTts2KecbG0X0aOLF9Ro/preview";
  const INTERVIEW_SIGNUP = "https://docs.google.com/spreadsheets/d/1ZxxFzXMv2BS9bDO3fJUpNWEYe-0767W-fslO1bbsv78/edit?usp=drivesdk";
  const INTERVIEW_RECORDS = "https://docs.google.com/spreadsheets/d/1eNASopPX0MXnh7CuQVy3fL7Y5WQdou2HqFn2vDztLqw/edit?gid=398040619#gid=398040619";

  const html = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[character]));

  const displayDate = (value) => {
    if (!value) return "Not recorded";
    try { return formatDate(value); } catch { return String(value); }
  };

  function deadlineInfo(cadet, field) {
    const value = cadet?.[field];
    if (!value) return { label: "Not set", date: "No deadline recorded" };
    const due = new Date(`${value}T12:00:00`);
    if (Number.isNaN(due.getTime())) return { label: "Not set", date: String(value) };
    const days = Math.ceil((due - new Date()) / 86400000);
    const label = days < 0
      ? `${Math.abs(days)} ${Math.abs(days) === 1 ? "day" : "days"} overdue`
      : days === 0
        ? "Due today"
        : `${days} ${days === 1 ? "day" : "days"} left`;
    return { label, date: `Due ${displayDate(value)}` };
  }

  function cadetRow(cadet) {
    const ras = Number(cadet.trainingRaCount || 0);
    const progress = Math.min(100, Math.round((ras / 4) * 100));
    const day14 = deadlineInfo(cadet, "day14Due");
    const day28 = deadlineInfo(cadet, "day28Due");
    const identity = [cadet.callsign, cadet.employeeNumber ? `#${cadet.employeeNumber}` : "", cadet.timezone].filter(Boolean).join(" · ");
    return `
      <button class="cadet-stage-row" data-view-sheet-notes="${html(cadet.id)}" type="button">
        <span class="cadet-stage-person"><strong>${html(cadet.name || "Unnamed cadet")}</strong><small>${html(identity || "No callsign or employee number")}</small></span>
        <span class="cadet-stage-status">${html(cadet.status || cadet.rank || "Cadet")}</span>
        <span class="cadet-deadline"><strong>${html(day14.label)}</strong><small>${html(day14.date)}</small></span>
        <span class="cadet-deadline"><strong>${html(day28.label)}</strong><small>${html(day28.date)}</small></span>
        <span class="cadet-last-ra"><strong>${html(displayDate(cadet.lastRaDate))}</strong><small>${Number(cadet.uniqueFtoRaCount || 0)} unique FTO ${Number(cadet.uniqueFtoRaCount || 0) === 1 ? "RA" : "RAs"}</small></span>
        <span class="cadet-stage-progress"><i><b style="width:${progress}%"></b></i><strong>${ras} / 4</strong></span>
      </button>`;
  }

  function renderStage(container, count, cadets, emptyText) {
    if (count) count.textContent = String(cadets.length);
    if (container) container.innerHTML = `
      <div class="cadet-stage-columns" aria-hidden="true">
        <span>Cadet</span><span>Status</span><span>14-day limit</span><span>28-day limit</span><span>Last RA / FTOs</span><span>RA progress</span>
      </div>
      ${cadets.length ? cadets.map(cadetRow).join("") : `<p class="workspace-empty">${html(emptyText)}</p>`}`;
  }

  renderCadetTrainingGroups = function renderCadetTrainingGroupsRedesign() {
    const cadets = filteredCadets().slice().sort((a, b) => String(a.name || a.callsign).localeCompare(String(b.name || b.callsign)));
    renderStage(els.needsDay1List, els.needsDay1Count, cadets.filter((cadet) => !cadet.day1 && !cadet.day2), "No cadets are waiting for Day 1 training.");
    renderStage(els.needsDay2List, els.needsDay2Count, cadets.filter((cadet) => cadet.day1 && !cadet.day2), "No cadets are waiting for Day 2 training.");
    renderStage(els.trainingCompleteList, els.trainingCompleteCount, cadets.filter((cadet) => cadet.day2), "No cadets have completed Day 2 training yet.");
  };

  const originalRenderCadets = renderCadets;
  renderCadets = function renderCadetsRedesign() {
    originalRenderCadets();
    if (els.cadetPageSummary) els.cadetPageSummary.textContent = "Grouped by completed training day. Select a cadet to view focus areas and feedback.";
  };

  function renderOverviewSummary() {
    const overview = document.querySelector('[data-view="overview"]');
    const priority = overview?.querySelector(".overview-priority-grid");
    if (!overview || !priority) return;
    let summary = overview.querySelector("[data-workspace-overview-summary]");
    if (!summary) {
      summary = document.createElement("section");
      summary.dataset.workspaceOverviewSummary = "true";
      summary.className = "workspace-summary-strip";
      priority.before(summary);
    }
    const active = state.cadets.filter((cadet) => cadet.day1).length;
    const trainingRequired = state.cadets.filter((cadet) => !cadet.day1 || !cadet.day2).length;
    summary.innerHTML = `
      <div><small>Active cadets</small><strong>${active}</strong></div>
      <div><small>Training required</small><strong>${trainingRequired}</strong></div>
      <div><small>Upcoming training</small><strong>${liveTrainingSessions.length}</strong></div>
      <div><small>Upcoming interviews</small><strong>${liveInterviewSessions.length}</strong></div>`;
  }

  const originalRenderOverview = renderOverview;
  renderOverview = function renderOverviewRedesign() {
    originalRenderOverview();
    renderOverviewSummary();
  };

  let selectedRaCadetId = "";
  function raCadets() {
    return state.cadets
      .filter((cadet) => cadet.lastRaDate || Number(cadet.trainingRaCount || 0) || Number(cadet.uniqueFtoRaCount || 0))
      .sort((a, b) => String(b.lastRaDate || "").localeCompare(String(a.lastRaDate || "")));
  }

  function renderRaWorkspace() {
    const page = document.querySelector('[data-view="ras"]');
    const layout = page?.querySelector(".ras-two-column-layout");
    const acceptedPanel = page?.querySelector(".ras-accepted-panel");
    if (!page || !layout || !acceptedPanel) return;
    page.querySelector(".ras-page-header h2").textContent = "RA's";
    const cadets = raCadets();
    if (!selectedRaCadetId || !cadets.some((cadet) => String(cadet.id) === selectedRaCadetId)) {
      selectedRaCadetId = String(cadets[0]?.id || "");
    }
    let table = acceptedPanel.querySelector("[data-ra-workspace-cadets]");
    if (!table) {
      table = document.createElement("div");
      table.dataset.raWorkspaceCadets = "true";
      acceptedPanel.querySelector(".ras-simple-table")?.after(table);
    }
    table.innerHTML = cadets.length ? `
      <div class="ra-workspace-columns"><span>Cadet</span><span>Last RA</span><span>Unique FTOs</span><span>RA progress</span></div>
      ${cadets.map((cadet) => {
        const count = Number(cadet.trainingRaCount || 0);
        const progress = Math.min(100, Math.round((count / 4) * 100));
        return `<button class="ra-workspace-row ${String(cadet.id) === selectedRaCadetId ? "selected" : ""}" data-ra-detail-cadet="${html(cadet.id)}" type="button"><span><strong>${html(cadet.name || "Unnamed cadet")}</strong><small>${html(cadet.callsign || "No callsign")}</small></span><span>${html(displayDate(cadet.lastRaDate))}</span><span>${Number(cadet.uniqueFtoRaCount || 0)}</span><span class="ra-table-progress"><i><b style="width:${progress}%"></b></i><strong>${count} / 4</strong></span></button>`;
      }).join("")}` : `<p class="workspace-empty">No completed RAs were found yet.</p>`;
    acceptedPanel.querySelector(".ras-simple-table")?.classList.add("legacy-ra-list-hidden");

    let detail = layout.querySelector("[data-ra-workspace-detail]");
    if (!detail) {
      detail = document.createElement("aside");
      detail.dataset.raWorkspaceDetail = "true";
      detail.className = "ra-workspace-detail";
      layout.appendChild(detail);
    }
    const cadet = cadets.find((entry) => String(entry.id) === selectedRaCadetId);
    if (!cadet) {
      detail.innerHTML = `<p class="workspace-empty">Select a cadet to view their RA details.</p>`;
      return;
    }
    const count = Number(cadet.trainingRaCount || 0);
    const progress = Math.min(100, Math.round((count / 4) * 100));
    detail.innerHTML = `
      <header><div><small>Selected cadet</small><h2>${html(cadet.name || "Unnamed cadet")}</h2><p>${html(cadet.callsign || "No callsign")}</p></div><button data-view-sheet-notes="${html(cadet.id)}" type="button">View Record</button></header>
      <div class="ra-detail-metrics"><div><small>Last RA</small><strong>${html(displayDate(cadet.lastRaDate))}</strong></div><div><small>Unique FTO RAs</small><strong>${Number(cadet.uniqueFtoRaCount || 0)}</strong></div><div><small>RA progress</small><strong>${count} / 4</strong></div></div>
      <div class="ra-detail-progress"><i><b style="width:${progress}%"></b></i><span>${progress}%</span></div>
      <section><h3>Current training stage</h3><p>${cadet.day2 ? "Day 2 trained" : cadet.day1 ? "Day 1 trained" : "Not trained"}</p></section>
      <section><h3>Current focus</h3><p>${cadet.latestStruggles?.length ? `${cadet.latestStruggles.length} focus group${cadet.latestStruggles.length === 1 ? "" : "s"} recorded` : "No focus areas recorded"}</p></section>`;
  }

  const originalRenderMassPings = renderMassPingPanels;
  renderMassPingPanels = function renderMassPingWorkspace() {
    originalRenderMassPings();
    renderRaWorkspace();
  };

  function trainingRows() {
    if (trainingLoadState === "loading") return `<p class="workspace-empty">Refreshing live training information...</p>`;
    if (trainingLoadState === "error") return `<p class="workspace-empty workspace-error">${html(trainingLoadMessage)}</p>`;
    if (!liveTrainingSessions.length) return `<p class="workspace-empty">There are no upcoming Day 1 or Day 2 dates on the Training Attendance Sheet.</p>`;
    return liveTrainingSessions.map((session, index) => `
      <button class="workspace-data-row ${index === 0 ? "selected" : ""}" data-training-session="${index}" type="button">
        <span><small>Date</small>${html(displayDate(session.date))}</span>
        <span><small>Time</small>${html(scheduleTime12Hour(session.time) || "Not set")}</span>
        <span><small>Training</small><b class="stage-chip day-${Number(session.day) || 1}">Day ${html(session.day)}</b></span>
        <span><small>Host</small>${html(session.host || "Not entered")}</span>
        <span><small>Cadets</small>${session.cadets.length}</span>
        <span><small>FTOs</small>${session.staff.length}</span>
      </button>`).join("");
  }

  function sessionDetail(session) {
    if (!session) return `<aside class="workspace-detail"><p class="workspace-empty">Select a training session to see its details.</p></aside>`;
    const people = session.cadets.length
      ? session.cadets.map((person) => `<li><span>${html([person.callsign, person.name].filter(Boolean).join(" | ") || person.employeeNumber)}</span><b>Signed up</b></li>`).join("")
      : `<li class="muted">No cadets signed up yet.</li>`;
    return `<aside class="workspace-detail">
      <div class="workspace-detail-head"><div><small>Selected session</small><h2>Day ${html(session.day)} Training</h2></div><span class="stage-chip day-${html(session.day)}">Day ${html(session.day)}</span></div>
      <dl><div><dt>Date</dt><dd>${html(displayDate(session.date))}</dd></div><div><dt>Time</dt><dd>${html(scheduleTime12Hour(session.time) || "Not set")}</dd></div><div><dt>Host</dt><dd>${html(session.host || "Not entered")}</dd></div><div><dt>FTOs</dt><dd>${session.staff.length}</dd></div></dl>
      <div class="workspace-detail-list"><h3>Cadets signed up (${session.cadets.length})</h3><ul>${people}</ul></div>
      <a class="workspace-link-button full" href="${html(state.settings?.trainingUrl || DEFAULT_TRAINING_URL)}" target="_blank" rel="noopener">Open Attendance Sheet</a>
    </aside>`;
  }

  let selectedTraining = 0;
  let trainingView = "schedule";
  function renderTrainingWorkspace() {
    const root = document.querySelector("[data-training-workspace-content]");
    if (!root) return;
    document.querySelectorAll("[data-training-view]").forEach((button) => button.classList.toggle("active", button.dataset.trainingView === trainingView));
    if (trainingView === "day1" || trainingView === "day2") {
      const day = trainingView === "day1" ? 1 : 2;
      root.innerHTML = `<section class="guide-workspace"><header><div><small>Training guide</small><h2>Day ${day} Guide</h2></div><a class="workspace-link-button" href="${day === 1 ? DAY_ONE_GUIDE.replace("/preview", "/edit?tab=t.0") : DAY_TWO_GUIDE.replace("/preview", "/edit?tab=t.0")}" target="_blank" rel="noopener">Open in Google Docs</a></header><iframe title="Day ${day} Training Guide" src="${day === 1 ? DAY_ONE_GUIDE : DAY_TWO_GUIDE}"></iframe></section>`;
      return;
    }
    root.innerHTML = `<div class="workspace-filterbar"><div><button class="active" type="button">All Training</button><button type="button">Day 1</button><button type="button">Day 2</button></div><button data-action="refresh-training" type="button">Refresh</button></div><div class="workspace-split"><section class="workspace-list"><div class="workspace-list-head"><h2>Upcoming Training Sessions</h2><span>${liveTrainingSessions.length}</span></div>${trainingRows()}</section>${sessionDetail(liveTrainingSessions[selectedTraining])}</div>`;
  }

  const originalRenderTraining = renderTraining;
  renderTraining = function renderTrainingWithWorkspace() {
    originalRenderTraining();
    if (selectedTraining >= liveTrainingSessions.length) selectedTraining = 0;
    renderTrainingWorkspace();
  };

  let interviewView = "sessions";
  function renderInterviewWorkspace() {
    const root = document.querySelector("[data-interviews-workspace-content]");
    if (!root) return;
    document.querySelectorAll("[data-interview-view]").forEach((button) => button.classList.toggle("active", button.dataset.interviewView === interviewView));
    if (interviewView === "records") {
      root.innerHTML = `<section class="guide-workspace"><header><div><small>Interview records</small><h2>Interview Records</h2></div><a class="workspace-link-button" href="${INTERVIEW_RECORDS}" target="_blank" rel="noopener">Open in Google Sheets</a></header><iframe title="Interview Records" src="https://docs.google.com/spreadsheets/d/1eNASopPX0MXnh7CuQVy3fL7Y5WQdou2HqFn2vDztLqw/preview?gid=398040619"></iframe></section>`;
      return;
    }
    if (interviewView === "signup") {
      root.innerHTML = `<section class="guide-workspace"><header><div><small>Records</small><h2>Interview Sign Up</h2></div><a class="workspace-link-button" href="${INTERVIEW_SIGNUP}" target="_blank" rel="noopener">Open in Google Sheets</a></header><iframe title="Interview Sign Up" src="https://docs.google.com/spreadsheets/d/1ZxxFzXMv2BS9bDO3fJUpNWEYe-0767W-fslO1bbsv78/preview"></iframe></section>`;
      return;
    }
    if (interviewView === "leads") {
      root.innerHTML = `<section class="guide-workspace"><header><div><small>Form</small><h2>Interview &amp; Training Leads</h2></div><a class="workspace-link-button" href="https://docs.google.com/forms/d/1aEklsLAsuXEcMWzytzEW15mFkB12pZGixmu3Mb4-SnM/viewform?edit_requested=true" target="_blank" rel="noopener">Open Form</a></header><iframe title="Interview and Training Leads" src="https://docs.google.com/forms/d/1aEklsLAsuXEcMWzytzEW15mFkB12pZGixmu3Mb4-SnM/viewform?embedded=true"></iframe></section>`;
      return;
    }
    const rows = liveInterviewSessions.length ? liveInterviewSessions.map((session) => `
      <div class="workspace-data-row static"><span><small>Date</small>${html(displayDate(session.date))}</span><span><small>Time</small>${html(scheduleTime12Hour(session.time) || "Not set")}</span><span><small>Session</small>${html(session.type)} ${html(session.session)}</span><span><small>Region</small>${html(session.region)}</span><span><small>Lead</small>${html(session.lead || "Not entered")}</span><span><small>FTOs</small>${session.attendees.length}</span></div>`).join("") : `<p class="workspace-empty">${html(interviewLoadMessage || "No upcoming interview sessions.")}</p>`;
    root.innerHTML = `<section class="workspace-list interview-session-list"><div class="workspace-list-head"><h2>Upcoming Interview Sessions</h2><span>${liveInterviewSessions.length}</span></div>${rows}</section>`;
  }

  const originalRenderInterviews = renderInterviews;
  renderInterviews = function renderInterviewsWithWorkspace() { originalRenderInterviews(); renderInterviewWorkspace(); };

  function renderResources() {
    const root = document.querySelector("[data-resource-browser]");
    if (!root) return;
    const groups = [
      ["Clinical & Treatment", [["Basic Treatment Guide", "Guide", "https://docs.google.com/spreadsheets/d/10wmM-u_9DZTCWArD_eGuSkbXvdjTFJpiOlQ5siERWCM/edit?gid=0#gid=0"], ["Cheat Sheet", "Dashboard tool", "#cheat-sheet"]]],
      ["SOPs & Guides", [["EMS SOPs", "SOP", "https://tinyurl.com/HL-EMS-SOPs"], ["Senior SOPs", "SOP", "https://tinyurl.com/HL-EMS-SV-SOPs"], ["FTO SOPs", "SOP", "https://docs.google.com/document/u/1/d/1XqbCbo75uqUo2JrawDIAxai8Auwhjqzgd-r3Uc2jamA/mobilebasic"], ["Doctor SOPs", "SOP", "https://docs.google.com/document/u/0/d/1_zsHZkz2KC4S3FevElqWjee72QiO44Ee8rNkC77cPuM/mobilebasic"]]],
      ["Forms", [["LOA Form", "Form", "https://tinyurl.com/HL-EMS-LOA"], ["Complaints", "Form", "https://tinyurl.com/HL-EMS-Complaints"], ["Civ RA Form", "Form", "https://tinyurl.com/EMS-HL-CivRA-Form"]]]
    ];
    root.innerHTML = groups.map(([title, items]) => `<section class="resource-group"><header><h2>${html(title)}</h2><span>${items.length}</span></header>${items.map(([name, type, url]) => url === "#cheat-sheet" ? `<button class="resource-row" data-tab="cheat-sheet" type="button"><strong>${html(name)}</strong><span>${html(type)}</span><b>Open</b></button>` : `<a class="resource-row" href="${html(url)}" target="_blank" rel="noopener"><strong>${html(name)}</strong><span>${html(type)}</span><b>Open</b></a>`).join("")}</section>`).join("");
  }

  document.addEventListener("click", (event) => {
    const trainingTab = event.target.closest("[data-training-view]");
    if (trainingTab) { trainingView = trainingTab.dataset.trainingView; renderTrainingWorkspace(); }
    const interviewTab = event.target.closest("[data-interview-view]");
    if (interviewTab) { interviewView = interviewTab.dataset.interviewView; renderInterviewWorkspace(); }
    const raCadet = event.target.closest("[data-ra-detail-cadet]");
    if (raCadet) { selectedRaCadetId = String(raCadet.dataset.raDetailCadet || ""); renderRaWorkspace(); }
    const session = event.target.closest("[data-training-session]");
    if (session) { selectedTraining = Number(session.dataset.trainingSession) || 0; renderTrainingWorkspace(); }
  });

  renderResources();
  renderOverviewSummary();
  renderRaWorkspace();
  if (els.cadetPageSummary) els.cadetPageSummary.textContent = "Grouped by completed training day. Select a cadet to view focus areas and feedback.";
  renderCadetTrainingGroups();
  renderTrainingWorkspace();
  renderInterviewWorkspace();
})();
