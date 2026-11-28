(() => {
  const DAY_ONE_GUIDE = "https://docs.google.com/document/d/1cCbYAlOkZ0ZSn1kbN2U_4Ql-bUiunQJwxBfY1hMsF2w/preview";
  const DAY_TWO_GUIDE = "https://docs.google.com/document/d/1pE2pAXrG3TDVf6JPaqYqKDCvTts2KecbG0X0aOLF9Ro/preview";
  const INTERVIEW_SIGNUP = "https://docs.google.com/spreadsheets/d/1ZxxFzXMv2BS9bDO3fJUpNWEYe-0767W-fslO1bbsv78/edit?usp=drivesdk";

  const html = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[character]));

  const displayDate = (value) => {
    if (!value) return "Not recorded";
    try { return formatDate(value); } catch { return String(value); }
  };

  function daysRemaining(cadet, field) {
    const value = cadet?.[field];
    if (!value) return "-";
    const due = new Date(`${value}T12:00:00`);
    if (Number.isNaN(due.getTime())) return "-";
    return `${Math.max(0, Math.ceil((due - new Date()) / 86400000))}d`;
  }

  function cadetRow(cadet) {
    const ras = Number(cadet.trainingRaCount || 0);
    const progress = Math.min(100, Math.round((ras / 4) * 100));
    return `
      <button class="cadet-stage-row" data-view-sheet-notes="${html(cadet.id)}" type="button">
        <span class="cadet-stage-person"><strong>${html(cadet.name || "Unnamed cadet")}</strong><small>${html(cadet.callsign || "No callsign")}${cadet.employeeNumber ? ` · #${html(cadet.employeeNumber)}` : ""}</small></span>
        <span class="cadet-stage-status">${html(cadet.status || cadet.rank || "Cadet")}</span>
        <span><small>14d</small>${html(daysRemaining(cadet, "day14Due"))}</span>
        <span><small>28d</small>${html(daysRemaining(cadet, "day28Due"))}</span>
        <span><small>Last RA</small>${html(displayDate(cadet.lastRaDate))}</span>
        <span class="cadet-stage-progress"><small>RA progress</small><i><b style="width:${progress}%"></b></i>${ras} / 4</span>
      </button>`;
  }

  function renderStage(container, count, cadets, emptyText) {
    if (count) count.textContent = String(cadets.length);
    if (container) container.innerHTML = cadets.length
      ? cadets.map(cadetRow).join("")
      : `<p class="workspace-empty">${html(emptyText)}</p>`;
  }

  renderCadetTrainingGroups = function renderCadetTrainingGroupsRedesign() {
    const cadets = filteredCadets().slice().sort((a, b) => String(a.name || a.callsign).localeCompare(String(b.name || b.callsign)));
    renderStage(els.needsDay1List, els.needsDay1Count, cadets.filter((cadet) => !cadet.day1 && !cadet.day2), "No cadets are waiting for Day 1 training.");
    renderStage(els.needsDay2List, els.needsDay2Count, cadets.filter((cadet) => cadet.day1 && !cadet.day2), "No cadets are waiting for Day 2 training.");
    renderStage(els.trainingCompleteList, els.trainingCompleteCount, cadets.filter((cadet) => cadet.day2), "No cadets have completed Day 2 training yet.");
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
    const session = event.target.closest("[data-training-session]");
    if (session) { selectedTraining = Number(session.dataset.trainingSession) || 0; renderTrainingWorkspace(); }
  });

  renderResources();
  renderCadetTrainingGroups();
  renderTrainingWorkspace();
  renderInterviewWorkspace();
})();
