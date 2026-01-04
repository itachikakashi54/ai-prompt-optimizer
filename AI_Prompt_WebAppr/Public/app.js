// ===== HISTORY (localStorage, full snapshot) =====
const HISTORY_KEY = "prompt_history_v1";
let promptHistory = [];

// ===== BOOKMARKS (localStorage) =====
const BOOKMARKS_KEY = "prompt_bookmarks_v1";
let bookmarks = [];

// ===== APP SETTINGS =====
const SETTINGS_KEY = "prompt_app_settings_v1";
let appSettings = {
  liveAnalysis: true,
  historyLimit: 20,
  bookmarksLimit: 50,
};

function loadSettings() {
  const saved = localStorage.getItem(SETTINGS_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      appSettings = {
        ...appSettings,
        ...parsed,
      };
    } catch {
      // ignore parse error
    }
  }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(appSettings));
}

function loadHistory() {
  const saved = localStorage.getItem(HISTORY_KEY);
  promptHistory = saved ? JSON.parse(saved) : [];
}

function saveHistory() {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(promptHistory));
}

// entry: { raw, optimized, analysis?, models?, bestModelId? }
function addToHistory(entry) {
  const cleanRaw = (entry.raw || "").trim();
  const cleanOpt = (entry.optimized || "").trim();
  if (!cleanRaw || !cleanOpt) return;

  const item = {
    raw: cleanRaw,
    optimized: cleanOpt,
    analysis: entry.analysis || null,
    models: entry.models || [],
    bestModelId: entry.bestModelId || null,
    time: new Date().toISOString(),
  };

  promptHistory.unshift(item);
  const limit = appSettings.historyLimit || 20;
  promptHistory = promptHistory.slice(0, limit);
  saveHistory();
  refreshDashboard();
}

function loadBookmarks() {
  const saved = localStorage.getItem(BOOKMARKS_KEY);
  bookmarks = saved ? JSON.parse(saved) : [];
}

function saveBookmarks() {
  localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
}

function addBookmark(entry) {
  const cleanOpt = (entry.optimized || "").trim();
  if (!cleanOpt) return;

  bookmarks.unshift({
    raw: entry.raw || "",
    optimized: cleanOpt,
    time: new Date().toISOString(),
  });

  const bLimit = appSettings.bookmarksLimit || 50;
  bookmarks = bookmarks.slice(0, bLimit);
  saveBookmarks();
  refreshDashboard();
}

// initial loads
loadSettings();
loadHistory();
loadBookmarks();

// ===== DOM ELEMENTS =====

// Prompt & output
const optimizeBtn = document.getElementById("optimizeBtn");
const rawPromptEl = document.getElementById("rawPrompt");
const optimizedEl = document.getElementById("optimizedPrompt");
const toggleOptimizedView = document.getElementById("toggleOptimizedView");
const statusText = document.getElementById("statusText");

// Analysis
const qualityScoreBadge = document.getElementById("qualityScoreBadge");
const qualityOverallText = document.getElementById("qualityOverallText");
const labelCrystalClear = document.getElementById("labelCrystalClear");
const labelTooVague = document.getElementById("labelTooVague");
const labelMissingContext = document.getElementById("labelMissingContext");
const labelToneDefined = document.getElementById("labelToneDefined");
const labelActionable = document.getElementById("labelActionable");
const whyWorksText = document.getElementById("whyWorksText");
const metricClarity = document.getElementById("metricClarity");
const metricContext = document.getElementById("metricContext");
const metricLength = document.getElementById("metricLength");
const analysisDetails = document.getElementById("analysisDetails");

// metric rows
const rowClarity = document.getElementById("rowClarity");
const rowContext = document.getElementById("rowContext");
const rowLength = document.getElementById("rowLength");

// Models
const modelsList = document.getElementById("modelsList");

// Use‑prompt modal
const usePromptBtn = document.getElementById("usePromptBtn");
const copyStatus = document.getElementById("copyStatus");
const usePromptModal = document.getElementById("usePromptModal");
const openChatGPT = document.getElementById("openChatGPT");
const openGemini = document.getElementById("openGemini");
const closeUseModal = document.getElementById("closeUseModal");

// Top bar / auth
const topLoginBtn = document.getElementById("topLoginBtn");
const userMenu = document.getElementById("userMenu");
const userAvatarBtn = document.getElementById("userAvatarBtn");
const userAvatarLetter = document.getElementById("userAvatarLetter");
const userDropdown = document.getElementById("userDropdown");
const userDropdownName = document.getElementById("userDropdownName");
const userDropdownEmail = document.getElementById("userDropdownEmail");
const historyBtn = document.getElementById("historyBtn");
const logoutBtnTop = document.getElementById("logoutBtn");

// History modal
const historyModal = document.getElementById("historyModal");
const historyList = document.getElementById("historyList");
const closeHistoryModal = document.getElementById("closeHistoryModal");

// Bookmarks modal + buttons
const saveBookmarkBtn = document.getElementById("saveBookmarkBtn");
const bookmarksBtn = document.getElementById("bookmarksBtn");
const bookmarksModal = document.getElementById("bookmarksModal");
const bookmarksList = document.getElementById("bookmarksList");
const closeBookmarksModal = document.getElementById("closeBookmarksModal");

// Views
const fixPromptView = document.getElementById("fixPromptView");
const dashboardView = document.getElementById("dashboardView");
const settingsView = document.getElementById("settingsView");
const helpView = document.getElementById("helpView");

// Dashboard DOM
const dashTotalPrompts = document.getElementById("dashTotalPrompts");
const dashAvgScore = document.getElementById("dashAvgScore");
const dashBookmarksCount = document.getElementById("dashBookmarksCount");
const dashRecentList = document.getElementById("dashRecentList");

// Settings DOM
const setLiveAnalysisToggle = document.getElementById("setLiveAnalysisToggle");
const setHistoryLimit = document.getElementById("setHistoryLimit");
const setBookmarksLimit = document.getElementById("setBookmarksLimit");

// Suggestions
const suggestionsPanel = document.getElementById("suggestionsPanel");
const suggestionsList = document.getElementById("suggestionsList");
const toggleSuggestionsBtn = document.getElementById("toggleSuggestionsBtn");

// New action buttons
const seeDetailsBtn = document.getElementById("seeDetailsBtn");
const refineFurtherBtn = document.getElementById("refineFurtherBtn");
const resetPromptBtn = document.getElementById("resetPromptBtn");

// ===== COPY STATUS (temporary) =====
let copyStatusTimeout = null;

function showCopyStatus(msg) {
  copyStatus.textContent = msg;
  if (copyStatusTimeout) clearTimeout(copyStatusTimeout);
  copyStatusTimeout = setTimeout(() => {
    copyStatus.textContent = "";
  }, 2000);
}

// 🔽 Expand/Collapse optimized prompt 🔽
if (toggleOptimizedView && optimizedEl) {
  let expanded = false;
  optimizedEl.style.maxHeight = "220px";
  optimizedEl.style.overflowY = "auto";

  toggleOptimizedView.addEventListener("click", () => {
    expanded = !expanded;
    optimizedEl.style.maxHeight = expanded ? "none" : "220px";
    optimizedEl.style.overflowY = expanded ? "visible" : "auto";
    toggleOptimizedView.textContent = expanded ? "Collapse" : "Expand";
  });
}

// ===== AUTH STATE =====
let currentToken = localStorage.getItem("token") || null;
let currentUser = localStorage.getItem("user")
  ? JSON.parse(localStorage.getItem("user"))
  : null;

let lastAnalysis = null; // latest live analysis snapshot

// URL se prompt restore (login se wapas)
const params = new URLSearchParams(window.location.search);
const restoredPrompt = params.get("prompt");
if (restoredPrompt) {
  rawPromptEl.value = restoredPrompt;
}

// ===== HEADER UI =====
function refreshUserUI() {
  if (currentUser && currentUser.email && currentToken) {
    const email = currentUser.email;
    userDropdownName.textContent = email.split("@")[0];
    userDropdownEmail.textContent = email;
    userAvatarLetter.textContent = email[0].toUpperCase();
    topLoginBtn.classList.add("hidden");
    userMenu.classList.remove("hidden");
  } else {
    userDropdownName.textContent = "Guest";
    userDropdownEmail.textContent = "Not logged in";
    userAvatarLetter.textContent = "U";
    topLoginBtn.classList.remove("hidden");
    userMenu.classList.add("hidden");
  }
}
refreshUserUI();

// Login button -> login page
topLoginBtn.addEventListener("click", () => {
  const prompt = rawPromptEl.value.trim();
  const encoded = encodeURIComponent(prompt);
  window.location.href = `/login.html?prompt=${encoded}`;
});

// Avatar dropdown toggle
userAvatarBtn.addEventListener("click", () => {
  userDropdown.classList.toggle("hidden");
});

// Click outside dropdown to close
document.addEventListener("click", (e) => {
  if (!userDropdown.contains(e.target) && !userAvatarBtn.contains(e.target)) {
    userDropdown.classList.add("hidden");
  }
});

// Logout
logoutBtnTop.addEventListener("click", () => {
  currentToken = null;
  currentUser = null;
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  refreshUserUI();
  userDropdown.classList.add("hidden");
  showStatus(
    "Logged out successfully. Please login again to use the app.",
    "error"
  );
});

// ===== LIVE ANALYSIS WHILE TYPING =====
let liveAnalysisTimer = null;
const LIVE_ANALYSIS_DELAY = 4000; // 4s

rawPromptEl.addEventListener("input", () => {
  const prompt = rawPromptEl.value.trim();

  if (!prompt) {
    analysisDetails.classList.add("hidden");
    resetAnalysisUI();
    lastAnalysis = null;
    return;
  }

  analysisDetails.classList.remove("hidden");

  if (!currentToken) {
    qualityOverallText.textContent = "Login to see live quality analysis.";
    return;
  }
  if (!appSettings.liveAnalysis) {
    qualityOverallText.textContent =
      "Live analysis is turned off in Settings.";
    return;
  }

  if (liveAnalysisTimer) clearTimeout(liveAnalysisTimer);
  liveAnalysisTimer = setTimeout(() => {
    runLiveAnalysis(prompt);
  }, LIVE_ANALYSIS_DELAY);
});

async function runLiveAnalysis(prompt) {
  try {
    showStatus("Analyzing prompt quality...", "loading");

    if (!currentToken) {
      console.warn("No auth token, skipping live analysis");
      return;
    }

    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${currentToken}`,
      },
      body: JSON.stringify({ prompt }),
    });

    if (!res.ok) {
      console.error("Live analysis failed with status", res.status);
      return;
    }

    const data = await res.json();
    lastAnalysis = data;
    updateAnalysisUI(data);
    showStatus("Prompt quality updated.", "success");
  } catch (err) {
    console.error("Live analysis error", err);
    showStatus("Could not analyze prompt.", "error");
  }
}

// ===== ACTION BUTTONS (details / refine / reset) =====

// 📊 See score details toggle
if (seeDetailsBtn) {
  seeDetailsBtn.addEventListener("click", () => {
    const details = document.getElementById("analysisDetails");
    if (!details) return;

    details.classList.toggle("hidden");
    const isOpen = !details.classList.contains("hidden");
    seeDetailsBtn.textContent = isOpen
      ? "📊 Hide score details"
      : "📊 See score details";
  });
}

// ♻️ Refine further: optimized -> original and re-run optimize
if (refineFurtherBtn) {
  refineFurtherBtn.addEventListener("click", () => {
    const raw = document.getElementById("rawPrompt");
    const optimized = document.getElementById("optimizedPrompt");
    if (!raw || !optimized) return;

    const text = optimized.textContent.trim();
    if (!text || text === "No output yet.") {
      showStatus("No optimized prompt to refine yet.", "error");
      return;
    }

    raw.value = text;
    raw.dispatchEvent(new Event("input"));

    setTimeout(() => {
      if (typeof optimizeBtn?.click === "function") {
        optimizeBtn.click();
      }
    }, 150);
  });
}

// 🧹 Reset prompt
if (resetPromptBtn) {
  resetPromptBtn.addEventListener("click", () => {
    const raw = document.getElementById("rawPrompt");
    if (!raw) return;
    raw.value = "";
    raw.dispatchEvent(new Event("input"));
    showStatus("Prompt cleared.", "success");
  });
}

// ===== OPTIMIZE BUTTON =====
let lastOptimizeTime = 0;
const OPTIMIZE_COOLDOWN_MS = 30000; // 30s;

optimizeBtn.addEventListener("click", async () => {
  const prompt = rawPromptEl.value.trim();

  if (!prompt) {
    showStatus("Please enter a prompt first.", "error");
    return;
  }

  if (!currentToken) {
    const encoded = encodeURIComponent(prompt);
    window.location.href = `/login.html?prompt=${encoded}`;
    return;
  }

  const now = Date.now();
  const elapsed = now - lastOptimizeTime;
  if (elapsed < OPTIMIZE_COOLDOWN_MS) {
    const waitSec = Math.ceil((OPTIMIZE_COOLDOWN_MS - elapsed) / 1000);
    showStatus(
      `Please wait ${waitSec}s before optimizing again (API rate limit).`,
      "error"
    );
    return;
  }
  lastOptimizeTime = now;

  showStatus("Optimizing prompt...", "loading");
  optimizedEl.textContent = "";
  optimizeBtn.disabled = true;

  try {
    const res = await fetch("/api/optimize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${currentToken}`,
      },
      body: JSON.stringify({ prompt }),
    });

    if (res.status === 429) {
      const data = await res.json();
      showStatus(
        data.error || "Rate limit reached. Wait and retry.",
        "error"
      );
      return;
    }

    if (!res.ok) {
      throw new Error("Server error");
    }

    const data = await res.json();

    // ===== OPTIMIZED PROMPT TEXT =====
    const bestPromptText = data.bestPrompt || "No result received.";
    optimizedEl.textContent = bestPromptText;
    // show buttons after first successful optimize
document.querySelectorAll(".hidden-on-start").forEach((el) => {
  el.classList.remove("hidden-on-start");
});


    // 🔽 Yahan se: OPTIMIZED PROMPT ke liye quality score
    try {
      const evalRes = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${currentToken}`,
        },
        body: JSON.stringify({ prompt: bestPromptText }),
      });

      if (evalRes.ok) {
        const evalData = await evalRes.json();
        lastAnalysis = evalData;              // history ke liye optimized ka analysis
        updateAnalysisUI(evalData);           // score + labels optimized prompt ke basis par
        analysisDetails.classList.remove("hidden");
      }
    } catch (e) {
      console.error("optimized prompt analysis error", e);
    }

    // MODELS PANEL
    if (Array.isArray(data.models)) {
      updateModelsUI(data.models, data.bestModelId);
    } else {
      modelsList.innerHTML =
        '<p class="models-empty">Model scores not available.</p>';
    }

    // HISTORY entry (optimized analysis use karega)
    addToHistory({
      raw: prompt,
      optimized: bestPromptText,
      analysis: lastAnalysis,
      models: Array.isArray(data.models) ? data.models : [],
      bestModelId: data.bestModelId || null,
    });

    showStatus("Prompt optimized successfully.", "success");
  } catch (err) {
    console.error(err);
    showStatus("Error: could not optimize prompt.", "error");
    optimizedEl.textContent = "Check server or API key / quota.";
  } finally {
    optimizeBtn.disabled = false;
  }
});


// ===== ANALYSIS UI HELPERS =====
function resetAnalysisUI() {
  qualityScoreBadge.textContent = "–";
  qualityScoreBadge.classList.remove("score-good", "score-medium", "score-bad");
  qualityOverallText.textContent =
    "Enter a prompt to see quality score and insights.";
  whyWorksText.textContent =
    "You will see a brief explanation here describing what is strong or weak in your prompt.";
  metricClarity.textContent = "–";
  metricContext.textContent = "–";
  metricLength.textContent = "–";

  [
    labelCrystalClear,
    labelTooVague,
    labelMissingContext,
    labelToneDefined,
    labelActionable,
  ].forEach((el) => {
    el.className = "chip chip-grey";
  });

  [rowClarity, rowContext, rowLength].forEach((row) => {
    row.classList.remove("metric-row-good", "metric-row-bad");
    row.classList.add("metric-row-pill");
  });

  // suggestions reset
  updateSuggestionsUI([]);
}

function updateAnalysisUI(analysis) {
  const score = Number(analysis.score ?? 0);

  qualityScoreBadge.textContent = `${score}`;
  qualityScoreBadge.classList.remove("score-good", "score-medium", "score-bad");

  if (score >= 80) {
    qualityScoreBadge.classList.add("score-good");
    qualityOverallText.textContent =
      `Optimized prompt score: ${score}/100 – yeh prompt AI ko clear goal, context aur format deta hai.`;
  } else if (score >= 50) {
    qualityScoreBadge.classList.add("score-medium");
    qualityOverallText.textContent =
      `Optimized prompt score: ${score}/100 – theek hai, lekin clarity aur context aur better ho sakte hain.`;
  } else {
    qualityScoreBadge.classList.add("score-bad");
    qualityOverallText.textContent =
      `Optimized prompt score: ${score}/100 – quality low hai, goal, context aur constraints aur add karo.`;
  }

  const rawLabels = analysis.labels || {};

  const labels = {
    crystal_clear: rawLabels.cleargoal ?? false,
    too_vague: rawLabels.toovague ?? false,
    missing_context: rawLabels.missingcontext ?? false,
    tone_defined: rawLabels.tonedefined ?? false,
    actionable: rawLabels.tokenefficient ?? false,
  };

  setChipState(labelCrystalClear, labels.crystal_clear, true);
  setChipState(labelTooVague, labels.too_vague, false);
  setChipState(labelMissingContext, labels.missing_context, false);
  setChipState(labelToneDefined, labels.tone_defined, true);
  setChipState(labelActionable, labels.actionable, true);

  const metrics = analysis.metrics || {};

  const clarityVal =
    typeof metrics.clarity === "number" ? metrics.clarity : null;
  const contextVal =
    typeof metrics.context === "number" ? metrics.context : null;
  const lengthVal =
    typeof metrics.length === "number" ? metrics.length : null;

  metricClarity.textContent = clarityVal != null ? clarityVal : "–";
  metricContext.textContent = contextVal != null ? contextVal : "–";
  metricLength.textContent = lengthVal != null ? lengthVal : "–";

  [rowClarity, rowContext, rowLength].forEach((row) => {
    row.classList.remove("metric-row-good", "metric-row-bad");
    row.classList.add("metric-row-pill");
  });

  if (clarityVal != null) {
    rowClarity.classList.add(
      clarityVal >= 70 ? "metric-row-good" : "metric-row-bad"
    );
  }
  if (contextVal != null) {
    rowContext.classList.add(
      contextVal >= 70 ? "metric-row-good" : "metric-row-bad"
    );
  }
  if (lengthVal != null) {
    rowLength.classList.add(
      lengthVal >= 70 ? "metric-row-good" : "metric-row-bad"
    );
  }

  if (analysis.reason) {
    whyWorksText.textContent = analysis.reason;
  }

  if (analysis.suggestions) {
    updateSuggestionsUI(analysis.suggestions);
  } else {
    updateSuggestionsUI([]);
  }
}

function setChipState(el, flag, positive) {
  el.classList.remove("chip-grey", "chip-positive", "chip-warning");
  if (flag === true) {
    el.classList.add(positive ? "chip-positive" : "chip-warning");
  } else {
    el.classList.add("chip-grey");
  }
}

// ===== SUGGESTIONS HELPERS =====
if (toggleSuggestionsBtn && suggestionsPanel) {
  toggleSuggestionsBtn.addEventListener("click", () => {
    const isHidden = suggestionsPanel.classList.toggle("collapsed");
    if (isHidden) {
      suggestionsList.style.display = "none";
      toggleSuggestionsBtn.textContent = "Show";
    } else {
      suggestionsList.style.display = "flex";
      toggleSuggestionsBtn.textContent = "Hide";
    }
  });
}

function updateSuggestionsUI(suggestions) {
  if (!suggestionsPanel || !suggestionsList) return;

  if (!Array.isArray(suggestions) || suggestions.length === 0) {
    suggestionsPanel.classList.add("hidden");
    suggestionsList.innerHTML = "";
    return;
  }

  suggestionsPanel.classList.remove("hidden");
  suggestionsList.style.display = "flex";

  suggestionsList.innerHTML = "";
  suggestions.slice(0, 3).forEach((text) => {
    if (!text || typeof text !== "string") return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "suggestion-pill";

    btn.innerHTML = `
      <span class="suggestion-text">${text}</span>
      <span class="suggestion-apply">Apply</span>
    `;

    btn.addEventListener("click", () => {
      const current = rawPromptEl.value.trim();
      const prefix = current ? current + "\n\n" : "";
      rawPromptEl.value = `${prefix}Note: ${text}`;
      rawPromptEl.dispatchEvent(new Event("input"));
      showStatus("Suggestion applied to original prompt.", "success");
    });

    suggestionsList.appendChild(btn);
  });
}

// ===== MODELS PANEL =====
function updateModelsUI(models, bestId) {
  if (!models || models.length === 0) {
    modelsList.innerHTML =
      '<p class="models-empty">Model scores not available.</p>';
    return;
  }

  const safeBestId = bestId || models[0].id;
  modelsList.innerHTML = "";

  models.forEach((m) => {
    const row = document.createElement("div");
    row.className = "model-row";

    const main = document.createElement("div");
    main.className = "model-main";

    const nameEl = document.createElement("div");
    nameEl.className = "model-name";
    nameEl.textContent = m.name || m.id;

    const reasonEl = document.createElement("div");
    reasonEl.className = "model-reason";
    reasonEl.textContent = m.reason || "No explanation provided.";

    main.appendChild(nameEl);
    main.appendChild(reasonEl);

    const scoreEl = document.createElement("div");
    scoreEl.className =
      "model-score-pill " +
      (m.id === safeBestId ? "model-score-best" : "model-score-normal");
    const scoreVal =
      typeof m.score === "number" ? Math.round(m.score) : "–";
    scoreEl.textContent = `${scoreVal} / 100`;

    row.appendChild(main);
    row.appendChild(scoreEl);
    modelsList.appendChild(row);
  });
}

// ===== DASHBOARD HELPERS =====
function refreshDashboard() {
  if (!dashTotalPrompts) return;

  dashTotalPrompts.textContent = promptHistory.length.toString();

  let sum = 0;
  let count = 0;
  promptHistory.forEach((item) => {
    if (item.analysis && typeof item.analysis.score === "number") {
      sum += item.analysis.score;
      count++;
    }
  });
  if (count === 0) {
    dashAvgScore.textContent = "–";
  } else {
    dashAvgScore.textContent = Math.round(sum / count).toString();
  }

  dashBookmarksCount.textContent = bookmarks.length.toString();

  dashRecentList.innerHTML = "";
  if (!promptHistory.length) {
    dashRecentList.innerHTML =
      '<p class="dashboard-empty">No prompts yet. Optimize something to see stats here.</p>';
    return;
  }

  promptHistory.slice(0, 5).forEach((item, idx) => {
    const el = document.createElement("div");
    el.className = "dashboard-recent-item";
    el.innerHTML = `<strong>${idx + 1}.</strong> ${item.raw.slice(0, 80)}...`;
    el.addEventListener("click", () => {
      rawPromptEl.value = item.raw;
      optimizedEl.textContent = item.optimized;

      if (item.analysis) {
        updateAnalysisUI(item.analysis);
        analysisDetails.classList.remove("hidden");
        lastAnalysis = item.analysis;
      }
      if (item.models && item.models.length) {
        updateModelsUI(item.models, item.bestModelId);
      }

      showMainView("fix");
    });
    dashRecentList.appendChild(el);
  });
}

// first dashboard render
refreshDashboard();

// ===== SETTINGS UI BINDING =====
function applySettingsToUI() {
  if (setLiveAnalysisToggle) {
    setLiveAnalysisToggle.checked = !!appSettings.liveAnalysis;
  }
  if (setHistoryLimit) {
    setHistoryLimit.value = String(appSettings.historyLimit);
  }
  if (setBookmarksLimit) {
    setBookmarksLimit.value = String(appSettings.bookmarksLimit);
  }
}

applySettingsToUI();

if (setLiveAnalysisToggle) {
  setLiveAnalysisToggle.addEventListener("change", () => {
    appSettings.liveAnalysis = setLiveAnalysisToggle.checked;
    saveSettings();
  });
}

if (setHistoryLimit) {
  setHistoryLimit.addEventListener("change", () => {
    appSettings.historyLimit = Number(setHistoryLimit.value) || 20;
    saveSettings();
    promptHistory = promptHistory.slice(0, appSettings.historyLimit);
    saveHistory();
    refreshDashboard();
  });
}

if (setBookmarksLimit) {
  setBookmarksLimit.addEventListener("change", () => {
    appSettings.bookmarksLimit = Number(setBookmarksLimit.value) || 50;
    saveSettings();
    bookmarks = bookmarks.slice(0, appSettings.bookmarksLimit);
    saveBookmarks();
    refreshDashboard();
  });
}

// ===== VIEW SWITCHING =====
function showMainView(which) {
  if (!fixPromptView || !dashboardView || !settingsView || !helpView) return;

  if (which === "dashboard") {
    fixPromptView.classList.add("hidden");
    settingsView.classList.add("hidden");
    helpView.classList.add("hidden");
    dashboardView.classList.remove("hidden");
    refreshDashboard();
  } else if (which === "settings") {
    fixPromptView.classList.add("hidden");
    dashboardView.classList.add("hidden");
    helpView.classList.add("hidden");
    settingsView.classList.remove("hidden");
  } else if (which === "help") {
    fixPromptView.classList.add("hidden");
    dashboardView.classList.add("hidden");
    settingsView.classList.add("hidden");
    helpView.classList.remove("hidden");
  } else {
    // default: fix prompt
    dashboardView.classList.add("hidden");
    settingsView.classList.add("hidden");
    helpView.classList.add("hidden");
    fixPromptView.classList.remove("hidden");
  }
}

// ===== USE THIS PROMPT MODAL =====
usePromptBtn.addEventListener("click", async () => {
  const text = optimizedEl.textContent.trim();
  if (!text || text === "No output yet.") {
    showCopyStatus("No optimized prompt available.");
    return;
  }

  async function fallbackCopy(str) {
    const ta = document.createElement("textarea");
    ta.value = str;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopy(text);
    }
    showCopyStatus("Prompt copied. Choose a platform.");
  } catch (err) {
    console.error("Clipboard error", err);
    try {
      fallbackCopy(text);
      showCopyStatus("Prompt copied. Choose a platform.");
    } catch {
      showCopyStatus("Could not copy. Select and copy manually.");
    }
  }

  usePromptModal.classList.remove("hidden");
});

openChatGPT.addEventListener("click", () => {
  window.open("https://chat.openai.com", "_blank");
});

openGemini.addEventListener("click", () => {
  window.open("https://gemini.google.com", "_blank");
});

closeUseModal.addEventListener("click", () => {
  usePromptModal.classList.add("hidden");
});

// ===== HISTORY MODAL RENDER / EVENTS =====
function renderHistory() {
  if (!historyList) return;

  if (!promptHistory.length) {
    historyList.innerHTML =
      '<p style="color:#9ca3af;font-size:12px;">No history yet.</p>';
    return;
  }

  historyList.innerHTML = "";
  promptHistory.slice(0, 5).forEach((item, idx) => {
    const el = document.createElement("div");
    el.className = "history-item";
    el.innerHTML = `<strong>${idx + 1}.</strong> ${item.raw.slice(0, 80)}...`;
    el.addEventListener("click", () => {
      rawPromptEl.value = item.raw;
      optimizedEl.textContent = item.optimized;

      if (item.analysis) {
        updateAnalysisUI(item.analysis);
        analysisDetails.classList.remove("hidden");
        lastAnalysis = item.analysis;
      }

      if (item.models && item.models.length) {
        updateModelsUI(item.models, item.bestModelId);
      }

      historyModal.classList.add("hidden");
    });
    historyList.appendChild(el);
  });
}

closeHistoryModal.addEventListener("click", () => {
  historyModal.classList.add("hidden");
});

// ===== BOOKMARKS UI =====
saveBookmarkBtn.addEventListener("click", () => {
  const optimized = optimizedEl.textContent.trim();
  const raw = rawPromptEl.value.trim();

  if (!optimized || optimized === "No output yet.") {
    showCopyStatus("Optimize a prompt before saving.");
    return;
  }

  addBookmark({ raw, optimized });
  showCopyStatus("Saved to bookmarks.");
});

function renderBookmarks() {
  if (!bookmarksList) return;

  if (!bookmarks.length) {
    bookmarksList.innerHTML =
      '<p style="color:#9ca3af;font-size:12px;">No bookmarks yet.</p>';
    return;
  }

  bookmarksList.innerHTML = "";
  bookmarks.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = "history-item";

    row.innerHTML =
      `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
         <div class="bookmark-main" style="flex:1;cursor:pointer;">
           <strong>${idx + 1}.</strong> ${item.optimized.slice(0, 80)}...
         </div>
         <button class="mini-copy-btn">Copy</button>
       </div>`;

    const textArea = row.querySelector(".bookmark-main");
    const copyBtn = row.querySelector(".mini-copy-btn");

    textArea.addEventListener("click", () => {
      rawPromptEl.value = item.raw;
      optimizedEl.textContent = item.optimized;
      bookmarksModal.classList.add("hidden");
    });

    copyBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(item.optimized);
        showCopyStatus("Bookmark copied.");
      } catch {
        showCopyStatus("Could not copy. Copy manually.");
      }
    });

    bookmarksList.appendChild(row);
  });
}

bookmarksBtn.addEventListener("click", () => {
  renderBookmarks();
  bookmarksModal.classList.remove("hidden");
});

closeBookmarksModal.addEventListener("click", () => {
  bookmarksModal.classList.add("hidden");
});

// ===== STATUS TEXT =====
function showStatus(message, type) {
  statusText.textContent = message;
  statusText.className = `status ${type || ""}`;
}

// ===== SIDEBAR ACTIVE STATE =====
const sidebarItems = document.querySelectorAll(".sidebar-item");
sidebarItems.forEach((item) => {
  item.addEventListener("click", () => {
    sidebarItems.forEach((i) => i.classList.remove("active"));
    item.classList.add("active");

    if (item.id === "historyBtn") {
      renderHistory();
      historyModal.classList.remove("hidden");
    } else if (item.id === "bookmarksBtn") {
      renderBookmarks();
      bookmarksModal.classList.remove("hidden");
    } else if (item.textContent.includes("Dashboard")) {
      showMainView("dashboard");
    } else if (item.textContent.includes("Settings")) {
      showMainView("settings");
    } else if (item.textContent.includes("Help & Docs")) {
      showMainView("help");
    } else {
      showMainView("fix");
    }
  });
});
