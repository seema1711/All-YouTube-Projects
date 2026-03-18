/**
 * JobMatch — Frontend Application
 * Handles resume upload, job display, filtering, and applications.
 */

const API_BASE = "";   // Same origin; update if backend runs on a different port
let matchedJobs = [];
let resumeData = null;
let selectedJobId = null;
let loadingTimer = null;

// ─────────────────────────────────────────────────────────────────────────────
// Tab switching
// ─────────────────────────────────────────────────────────────────────────────

function switchTab(tab) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
  document.querySelector(`.tab[onclick="switchTab('${tab}')"]`).classList.add("active");
  document.getElementById(`tab-${tab}`).classList.add("active");
}

// ─────────────────────────────────────────────────────────────────────────────
// File handling
// ─────────────────────────────────────────────────────────────────────────────

let selectedFile = null;

function handleFileSelect(event) {
  const file = event.target.files[0];
  if (file) setFile(file);
}

function handleDragOver(event) {
  event.preventDefault();
  document.getElementById("dropzone").classList.add("dragover");
}

function handleDragLeave(event) {
  document.getElementById("dropzone").classList.remove("dragover");
}

function handleDrop(event) {
  event.preventDefault();
  document.getElementById("dropzone").classList.remove("dragover");
  const file = event.dataTransfer.files[0];
  if (file) setFile(file);
}

function setFile(file) {
  const allowed = [".pdf", ".docx", ".txt"];
  const ext = "." + file.name.split(".").pop().toLowerCase();
  if (!allowed.includes(ext)) {
    showToast("Please upload a PDF, DOCX, or TXT file.", "error");
    return;
  }
  selectedFile = file;

  const icons = { ".pdf": "📄", ".docx": "📝", ".txt": "📃" };
  const sizeKB = (file.size / 1024).toFixed(0);

  const fileSelected = document.getElementById("file-selected");
  fileSelected.innerHTML = `${icons[ext] || "📄"} <strong>${escapeHtml(file.name)}</strong> <span style="opacity:.6;">(${sizeKB} KB)</span>`;
  fileSelected.classList.remove("hidden");

  document.getElementById("upload-btn").disabled = false;
}

// ─────────────────────────────────────────────────────────────────────────────
// Text input
// ─────────────────────────────────────────────────────────────────────────────

function handleTextInput() {
  const text = document.getElementById("resume-text").value;
  document.getElementById("text-char-count").textContent = `${text.length.toLocaleString()} characters`;
  document.getElementById("paste-btn").disabled = text.trim().length < 50;
}

// ─────────────────────────────────────────────────────────────────────────────
// Submit file upload
// ─────────────────────────────────────────────────────────────────────────────

async function submitUpload() {
  if (!selectedFile) return;

  startLoading();

  const formData = new FormData();
  formData.append("file", selectedFile);
  formData.append("min_score", "15");
  formData.append("limit", "20");

  try {
    const response = await fetch(`${API_BASE}/api/match/upload`, {
      method: "POST",
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Failed to process resume.");

    finishLoading();
    displayResults(data);
  } catch (err) {
    finishLoading();
    showToast(`Error: ${err.message}`, "error");
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Submit text paste
// ─────────────────────────────────────────────────────────────────────────────

async function submitText() {
  const text = document.getElementById("resume-text").value.trim();
  if (!text) return;

  startLoading();

  try {
    const response = await fetch(`${API_BASE}/api/match/text`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, min_score: 15, limit: 20 }),
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Failed to process resume.");

    finishLoading();
    displayResults(data);
  } catch (err) {
    finishLoading();
    showToast(`Error: ${err.message}`, "error");
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Loading animation
// ─────────────────────────────────────────────────────────────────────────────

function startLoading() {
  document.getElementById("loading").classList.remove("hidden");
  document.getElementById("results-section").classList.add("hidden");

  const steps = ["step-parse", "step-skills", "step-match"];
  steps.forEach(id => {
    document.getElementById(id).className = "loading-step";
  });

  let stepIndex = 0;
  document.getElementById(steps[0]).classList.add("active");

  loadingTimer = setInterval(() => {
    if (stepIndex < steps.length - 1) {
      document.getElementById(steps[stepIndex]).className = "loading-step done";
      stepIndex++;
      document.getElementById(steps[stepIndex]).classList.add("active");
    }
  }, 700);
}

function finishLoading() {
  clearInterval(loadingTimer);
  document.getElementById("loading").classList.add("hidden");
}

// ─────────────────────────────────────────────────────────────────────────────
// Display results
// ─────────────────────────────────────────────────────────────────────────────

function displayResults(data) {
  resumeData = data.resume;
  matchedJobs = data.jobs;

  // Resume summary
  renderResumeSummary(data.resume);

  // Results header
  document.getElementById("results-title").textContent =
    `${data.total_matches} Job ${data.total_matches === 1 ? "Match" : "Matches"} Found`;
  document.getElementById("results-subtitle").textContent =
    `Based on ${data.resume.skill_count} skills detected in your resume`;

  // Skill recommendations
  renderSkillRecs(data.skill_recommendations);

  // Jobs
  renderJobs(matchedJobs);

  // Show section
  document.getElementById("results-section").classList.remove("hidden");
  setTimeout(() => {
    document.getElementById("results-section").scrollIntoView({ behavior: "smooth", block: "start" });
  }, 100);
}

function renderResumeSummary(resume) {
  const topSkills = resume.skills.slice(0, 8);
  const remaining = resume.skills.length - topSkills.length;

  const skillTags = topSkills
    .map(s => `<span class="skill-tag">${escapeHtml(s)}</span>`)
    .join("");
  const moreBadge = remaining > 0
    ? `<span class="skill-tag more">+${remaining} more</span>`
    : "";

  const expText = resume.experience_years
    ? `· ${resume.experience_years} years experience`
    : "";

  document.getElementById("resume-summary").innerHTML = `
    <div class="resume-summary-left">
      <h3>Resume Analyzed ✓</h3>
      <p>${resume.skill_count} skills detected ${expText}</p>
    </div>
    <div class="resume-skills-preview">
      ${skillTags}${moreBadge}
    </div>
  `;
}

function renderSkillRecs(recommendations) {
  const container = document.getElementById("skill-recommendations");
  if (!recommendations || recommendations.length === 0) {
    container.classList.add("hidden");
    return;
  }
  const tags = recommendations
    .map(s => `<span class="skill-rec-tag">${escapeHtml(s)}</span>`)
    .join("");
  container.innerHTML = `
    <h4>💡 Skills to boost your matches:</h4>
    <div class="skill-recs-tags">${tags}</div>
  `;
  container.classList.remove("hidden");
}

function renderJobs(jobs) {
  const grid = document.getElementById("jobs-grid");
  if (jobs.length === 0) {
    grid.innerHTML = `
      <div style="grid-column:1/-1; text-align:center; padding:60px 20px; color:var(--text-muted);">
        <p style="font-size:48px;margin-bottom:16px;">🔍</p>
        <p style="font-size:18px;font-weight:600;margin-bottom:8px;">No matches found</p>
        <p>Try lowering the minimum match score or add more skills to your resume.</p>
      </div>
    `;
    return;
  }
  grid.innerHTML = jobs.map(job => renderJobCard(job)).join("");
}

function renderJobCard(job) {
  const colorClass = colorFromLabel(job.match_color);
  const initials = job.company.substring(0, 2).toUpperCase();

  // Matched skills (max 5 shown)
  const matchedSkillTags = job.required_matched.slice(0, 4)
    .map(s => `<span class="matched-skill matched">${escapeHtml(s)}</span>`)
    .join("");
  const missingSkillTags = job.missing_required.slice(0, 2)
    .map(s => `<span class="matched-skill missing">${escapeHtml(s)}</span>`)
    .join("");

  const isRemote = job.location.toLowerCase().includes("remote");

  return `
    <div class="job-card ${colorClass}" id="card-${job.id}">
      <div class="job-card-header">
        <div class="job-company-logo">${initials}</div>
        <div class="job-title-group">
          <div class="job-title">${escapeHtml(job.title)}</div>
          <div class="job-company">${escapeHtml(job.company)}</div>
        </div>
        <div class="match-badge ${job.match_color}">
          <div class="score">${job.match_score}%</div>
          <div class="label">match</div>
        </div>
      </div>

      <div class="match-bar-container">
        <div class="match-bar-label">
          <span>${job.match_label}</span>
          <span>${job.required_ratio}% required skills</span>
        </div>
        <div class="match-bar">
          <div class="match-bar-fill ${job.match_color}" style="width:${job.match_score}%"></div>
        </div>
      </div>

      <div class="job-meta">
        <span class="job-tag salary">💰 ${escapeHtml(job.salary)}</span>
        <span class="job-tag">${escapeHtml(job.type)}</span>
        ${isRemote ? '<span class="job-tag remote">🌐 Remote</span>' : `<span class="job-tag">📍 ${escapeHtml(job.location)}</span>`}
      </div>

      <p class="job-description">${escapeHtml(job.description)}</p>

      <div class="matched-skills">
        <div class="matched-skills-label">Your skills match</div>
        <div class="matched-skills-tags">
          ${matchedSkillTags}
          ${missingSkillTags}
          ${job.required_matched.length > 4 ? `<span class="matched-skill matched">+${job.required_matched.length - 4} more</span>` : ""}
        </div>
      </div>

      <div class="job-card-footer">
        <span class="job-footer-meta">
          ${job.posted_days_ago === 0 ? "Today" : job.posted_days_ago === 1 ? "Yesterday" : `${job.posted_days_ago}d ago`}
          · ${job.applicants} applicants
        </span>
        <button class="btn-apply-card" onclick="openApplyModal('${job.id}')">
          Apply Now →
        </button>
      </div>
    </div>
  `;
}

// ─────────────────────────────────────────────────────────────────────────────
// Sort
// ─────────────────────────────────────────────────────────────────────────────

function sortJobs() {
  const sortBy = document.getElementById("sort-select").value;
  const sorted = [...matchedJobs];

  if (sortBy === "score") {
    sorted.sort((a, b) => b.match_score - a.match_score);
  } else if (sortBy === "recent") {
    sorted.sort((a, b) => a.posted_days_ago - b.posted_days_ago);
  } else if (sortBy === "salary") {
    // Extract first number from salary string
    sorted.sort((a, b) => {
      const getSalary = s => parseInt((s.salary || "0").replace(/[^0-9]/g, "")) || 0;
      return getSalary(b) - getSalary(a);
    });
  }

  renderJobs(sorted);
}

// ─────────────────────────────────────────────────────────────────────────────
// Apply modal
// ─────────────────────────────────────────────────────────────────────────────

function openApplyModal(jobId) {
  const job = matchedJobs.find(j => j.id === jobId);
  if (!job) return;

  selectedJobId = jobId;

  document.getElementById("modal-job-title").textContent = job.title;
  document.getElementById("modal-company").textContent = `${job.company} · ${job.location}`;
  document.getElementById("app-job-id").value = jobId;

  const badge = document.getElementById("modal-match-badge");
  badge.className = `modal-match-badge`;
  badge.style.background = colorToBg(job.match_color);
  badge.style.color = colorToFg(job.match_color);
  badge.textContent = `${job.match_emoji} ${job.match_score}% Match — ${job.match_label}`;

  // Pre-fill from contact data
  if (resumeData && resumeData.contact) {
    const contact = resumeData.contact;
    if (contact.email) document.getElementById("app-email").value = contact.email;
    if (contact.phone) document.getElementById("app-phone").value = contact.phone;
    if (contact.linkedin) document.getElementById("app-linkedin").value = contact.linkedin;
  }

  document.getElementById("apply-modal").classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  document.getElementById("apply-modal").classList.add("hidden");
  document.body.style.overflow = "";
}

function closeModalOnBackdrop(event) {
  if (event.target === document.getElementById("apply-modal")) closeModal();
}

// ─────────────────────────────────────────────────────────────────────────────
// Submit application
// ─────────────────────────────────────────────────────────────────────────────

async function submitApplication(event) {
  event.preventDefault();

  const submitBtn = event.target.querySelector('[type="submit"]');
  const originalText = submitBtn.textContent;
  submitBtn.textContent = "Submitting...";
  submitBtn.disabled = true;

  const payload = {
    job_id: document.getElementById("app-job-id").value,
    applicant_name: document.getElementById("app-name").value.trim(),
    applicant_email: document.getElementById("app-email").value.trim(),
    phone: document.getElementById("app-phone").value.trim() || null,
    linkedin: document.getElementById("app-linkedin").value.trim() || null,
    cover_letter: document.getElementById("app-cover").value.trim() || null,
    resume_text: resumeData ? resumeData.text : null,
  };

  try {
    const response = await fetch(`${API_BASE}/api/apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Application failed.");

    closeModal();
    event.target.reset();

    showToast(
      `✓ Application submitted! ID: ${data.application_id}\n${data.next_steps[0]}`,
      "success"
    );

    // Mark card as applied
    const card = document.getElementById(`card-${payload.job_id}`);
    if (card) {
      const applyBtn = card.querySelector(".btn-apply-card");
      if (applyBtn) {
        applyBtn.textContent = "✓ Applied";
        applyBtn.disabled = true;
        applyBtn.style.background = "#10b981";
      }
    }
  } catch (err) {
    showToast(`Error: ${err.message}`, "error");
  } finally {
    submitBtn.textContent = originalText;
    submitBtn.disabled = false;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Reset
// ─────────────────────────────────────────────────────────────────────────────

function resetSearch() {
  matchedJobs = [];
  resumeData = null;
  selectedFile = null;

  document.getElementById("results-section").classList.add("hidden");
  document.getElementById("file-selected").classList.add("hidden");
  document.getElementById("file-input").value = "";
  document.getElementById("resume-text").value = "";
  document.getElementById("text-char-count").textContent = "0 characters";
  document.getElementById("upload-btn").disabled = true;
  document.getElementById("paste-btn").disabled = true;

  switchTab("upload");
  document.getElementById("upload-section").scrollIntoView({ behavior: "smooth" });
}

// ─────────────────────────────────────────────────────────────────────────────
// Toast notification
// ─────────────────────────────────────────────────────────────────────────────

let toastTimer = null;

function showToast(message, type = "info") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.classList.remove("hidden");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 5000);
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = String(text);
  return div.innerHTML;
}

function colorFromLabel(color) {
  const map = { green: "excellent", blue: "strong", yellow: "good", orange: "partial", gray: "" };
  return map[color] || "";
}

function colorToBg(color) {
  const map = {
    green: "#ecfdf5", blue: "#e0e7ff", yellow: "#fffbeb", orange: "#fff7ed", gray: "#f3f4f6",
  };
  return map[color] || "#f3f4f6";
}

function colorToFg(color) {
  const map = {
    green: "#065f46", blue: "#3730a3", yellow: "#92400e", orange: "#9a3412", gray: "#374151",
  };
  return map[color] || "#374151";
}

// Keyboard shortcut: Escape closes modal
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeModal();
});
