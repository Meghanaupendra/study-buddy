(() => {
  "use strict";

  const STORAGE_KEYS = {
    TASKS: "studybuddy_tasks_v1",
    INIT: "studybuddy_initialized_v1",
    NAME: "studybuddy_student_name_v1",
    THEME: "studybuddy_theme_v1"
  };

  const RING_CIRCUMFERENCE = 2 * Math.PI * 56; // r = 56 -> 351.858

  const SUBJECT_STYLES = {
    "Mathematics": { bg: "rgba(79, 70, 229, 0.13)", fg: "#4f46e5" },
    "Computer Science": { bg: "rgba(13, 148, 136, 0.14)", fg: "#0d9488" },
    "Physics": { bg: "rgba(124, 58, 237, 0.13)", fg: "#7c3aed" },
    "Biology": { bg: "rgba(16, 185, 129, 0.14)", fg: "#059669" },
    "Chemistry": { bg: "rgba(245, 158, 11, 0.15)", fg: "#d97706" },
    "Literature": { bg: "rgba(225, 29, 72, 0.12)", fg: "#e11d48" },
    "History": { bg: "rgba(180, 83, 9, 0.14)", fg: "#b45309" },
    "Languages": { bg: "rgba(14, 165, 233, 0.14)", fg: "#0284c7" },
    "General": { bg: "rgba(100, 116, 139, 0.15)", fg: "#475569" }
  };

  const QUOTES = [
    {
      text: "Success is the sum of small efforts, repeated day in and day out.",
      author: "Robert Collier"
    },
    {
      text: "The secret of getting ahead is getting started.",
      author: "Mark Twain"
    },
    {
      text: "Education is the passport to the future, for tomorrow belongs to those who prepare for it today.",
      author: "Malcolm X"
    },
    {
      text: "Focus on being productive instead of busy.",
      author: "Tim Ferriss"
    },
    {
      text: "It does not matter how slowly you go as long as you do not stop.",
      author: "Confucius"
    },
    {
      text: "The expert in anything was once a beginner.",
      author: "Helen Hayes"
    },
    {
      text: "Discipline is choosing between what you want now and what you want most.",
      author: "Abraham Lincoln"
    },
    {
      text: "Live as if you were to die tomorrow. Learn as if you were to live forever.",
      author: "Mahatma Gandhi"
    },
    {
      text: "Small daily improvements over time lead to stunning results.",
      author: "Robin Sharma"
    },
    {
      text: "Believe you can and you're halfway there.",
      author: "Theodore Roosevelt"
    }
  ];

  const DEFAULT_TASKS = [
    {
      id: "seed-1",
      title: "Review Calculus Derivatives & Chain Rule",
      subject: "Mathematics",
      time: "09:30",
      duration: 45,
      priority: "high",
      completed: true,
      createdAt: Date.now() - 3600000 * 3
    },
    {
      id: "seed-2",
      title: "Build Binary Search Tree Practice Problems",
      subject: "Computer Science",
      time: "14:00",
      duration: 60,
      priority: "high",
      completed: false,
      createdAt: Date.now() - 3600000 * 2
    },
    {
      id: "seed-3",
      title: "Read Chapter 4: Thermodynamics & Entropy",
      subject: "Physics",
      time: "17:30",
      duration: 35,
      priority: "medium",
      completed: false,
      createdAt: Date.now() - 3600000
    }
  ];

  const state = {
    tasks: [],
    filter: "all",
    search: "",
    studentName: "Scholar",
    quoteIndex: 0,
    backendConnected: false
  };

  // DOM Elements
  const el = {
    syncBadge: document.getElementById("syncBadge"),
    syncText: document.getElementById("syncText"),
    themeToggle: document.getElementById("themeToggle"),
    currentDate: document.getElementById("currentDate"),
    currentClock: document.getElementById("currentClock"),
    greetingText: document.getElementById("greetingText"),
    studentName: document.getElementById("studentName"),
    studentNameBtn: document.getElementById("studentNameBtn"),
    heroSubtitle: document.getElementById("heroSubtitle"),
    progressSummaryLabel: document.getElementById("progressSummaryLabel"),
    linearProgressBar: document.getElementById("linearProgressBar"),
    linearProgressFill: document.getElementById("linearProgressFill"),
    progressRingCircle: document.getElementById("progressRingCircle"),
    progressPercent: document.getElementById("progressPercent"),
    statTotal: document.getElementById("statTotal"),
    statCompleted: document.getElementById("statCompleted"),
    statRemaining: document.getElementById("statRemaining"),
    statMinutes: document.getElementById("statMinutes"),
    taskForm: document.getElementById("taskForm"),
    taskTitle: document.getElementById("taskTitle"),
    taskSubject: document.getElementById("taskSubject"),
    taskTime: document.getElementById("taskTime"),
    taskDuration: document.getElementById("taskDuration"),
    taskPriority: document.getElementById("taskPriority"),
    formError: document.getElementById("formError"),
    quoteContainer: document.getElementById("quoteContainer"),
    quoteText: document.getElementById("quoteText"),
    quoteAuthor: document.getElementById("quoteAuthor"),
    newQuoteBtn: document.getElementById("newQuoteBtn"),
    clearCompletedBtn: document.getElementById("clearCompletedBtn"),
    filterTabs: document.querySelectorAll(".filter-tab"),
    searchInput: document.getElementById("searchInput"),
    taskList: document.getElementById("taskList"),
    emptyState: document.getElementById("emptyState"),
    emptyTitle: document.getElementById("emptyTitle"),
    emptyDesc: document.getElementById("emptyDesc"),
    nameModal: document.getElementById("nameModal"),
    nameForm: document.getElementById("nameForm"),
    nameInput: document.getElementById("nameInput"),
    cancelNameBtn: document.getElementById("cancelNameBtn"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;

  // ---------- Storage Helpers ----------
  function saveTasksLocal() {
    try {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(state.tasks));
      localStorage.setItem(STORAGE_KEYS.INIT, "true");
    } catch (err) {
      console.warn("Unable to persist tasks to localStorage:", err);
    }
  }

  function loadTasksLocal() {
    try {
      const initialized = localStorage.getItem(STORAGE_KEYS.INIT);
      const raw = localStorage.getItem(STORAGE_KEYS.TASKS);

      if (!initialized && raw === null) {
        state.tasks = DEFAULT_TASKS.map((t) => ({ ...t }));
        saveTasksLocal();
        return;
      }

      const parsed = raw ? JSON.parse(raw) : [];
      state.tasks = Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.warn("Unable to parse localStorage tasks:", err);
      state.tasks = [];
    }
  }

  function loadPreferencesLocal() {
    try {
      const savedName = localStorage.getItem(STORAGE_KEYS.NAME);
      if (savedName && savedName.trim()) {
        state.studentName = savedName.trim();
      }
      const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
      if (savedTheme === "dark" || savedTheme === "light") {
        document.documentElement.setAttribute("data-theme", savedTheme);
      }
    } catch (err) {
      console.warn("Unable to read preferences:", err);
    }
  }

  // ---------- Backend API Sync (Optional when served via server.py) ----------
  async function apiRequest(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    try {
      const response = await fetch(path, {
        ...options,
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {})
        }
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  async function initBackendSync() {
    // When opened directly via file://, stay in pure LocalStorage mode with zero network errors
    if (window.location.protocol === "file:") {
      updateSyncBadge(false);
      return;
    }

    try {
      const health = await apiRequest("/api/health");
      if (!health || health.status !== "ok") return;

      state.backendConnected = true;
      updateSyncBadge(true);

      // Load profile & tasks from backend
      const [tasksRes, profileRes] = await Promise.all([
        apiRequest("/api/tasks"),
        apiRequest("/api/profile")
      ]);

      if (profileRes && profileRes.studentName) {
        state.studentName = profileRes.studentName;
        localStorage.setItem(STORAGE_KEYS.NAME, state.studentName);
      }

      if (tasksRes && Array.isArray(tasksRes.tasks)) {
        state.tasks = tasksRes.tasks;
        saveTasksLocal();
      }

      renderAll();
    } catch (_err) {
      state.backendConnected = false;
      updateSyncBadge(false);
    }
  }

  function updateSyncBadge(connected) {
    if (connected) {
      el.syncBadge.classList.add("is-backend");
      el.syncText.textContent = "Backend Synced";
      el.syncBadge.title = "Connected to StudyBuddy backend database + localStorage cache";
    } else {
      el.syncBadge.classList.remove("is-backend");
      el.syncText.textContent = "LocalStorage Mode";
      el.syncBadge.title = "Saved automatically in your browser localStorage";
    }
  }

  // ---------- Formatting & Utilities ----------
  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `task-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  }

  function formatTime12h(time24) {
    if (!time24 || !time24.includes(":")) return time24 || "Anytime";
    const [hStr, mStr] = time24.split(":");
    const hours = parseInt(hStr, 10);
    const minutes = parseInt(mStr, 10);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return time24;
    const suffix = hours >= 12 ? "PM" : "AM";
    const hour12 = hours % 12 === 0 ? 12 : hours % 12;
    return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`;
  }

  function formatDuration(mins) {
    const num = Number(mins) || 0;
    if (num < 60) return `${num}m`;
    const h = Math.floor(num / 60);
    const m = num % 60;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("show");
    }, 2600);
  }

  // ---------- Greeting & Clock ----------
  function updateDateTimeGreeting() {
    const now = new Date();
    const hour = now.getHours();

    let greeting = "Good evening";
    if (hour < 12) greeting = "Good morning";
    else if (hour < 17) greeting = "Good afternoon";

    el.greetingText.textContent = greeting;
    el.studentName.textContent = state.studentName;

    el.currentDate.textContent = now.toLocaleDateString(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric"
    });

    el.currentClock.textContent = now.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  // ---------- Motivational Quotes ----------
  function displayQuote(quote) {
    el.quoteContainer.classList.add("is-fading");
    setTimeout(() => {
      el.quoteText.textContent = `"${quote.text}"`;
      el.quoteAuthor.textContent = `— ${quote.author}`;
      el.quoteContainer.classList.remove("is-fading");
    }, 180);
  }

  async function showNextQuote() {
    if (state.backendConnected) {
      try {
        const quote = await apiRequest("/api/quotes/random");
        if (quote && quote.text) {
          displayQuote(quote);
          return;
        }
      } catch (_err) {
        // Fallback to local quotes smoothly
      }
    }

    let nextIndex = Math.floor(Math.random() * QUOTES.length);
    if (QUOTES.length > 1 && nextIndex === state.quoteIndex) {
      nextIndex = (nextIndex + 1) % QUOTES.length;
    }
    state.quoteIndex = nextIndex;
    displayQuote(QUOTES[nextIndex]);
  }

  // ---------- Progress & Stats ----------
  function renderStatsAndProgress() {
    const total = state.tasks.length;
    const completed = state.tasks.filter((t) => t.completed).length;
    const remaining = total - completed;
    const totalMinutes = state.tasks.reduce((sum, t) => sum + (Number(t.duration) || 0), 0);
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

    el.statTotal.textContent = String(total);
    el.statCompleted.textContent = String(completed);
    el.statRemaining.textContent = String(remaining);
    el.statMinutes.textContent = formatDuration(totalMinutes);

    el.progressPercent.textContent = `${percent}%`;
    el.progressSummaryLabel.textContent = `${completed} of ${total} ${total === 1 ? "task" : "tasks"} completed`;
    el.linearProgressFill.style.width = `${percent}%`;
    el.linearProgressBar.setAttribute("aria-valuenow", String(percent));

    const offset = RING_CIRCUMFERENCE - (percent / 100) * RING_CIRCUMFERENCE;
    el.progressRingCircle.style.strokeDashoffset = offset.toFixed(2);

    if (total === 0) {
      el.heroSubtitle.textContent = "Add your first study block below to kick off a focused session today.";
    } else if (percent === 100) {
      el.heroSubtitle.textContent = "Amazing work! You completed 100% of your study goals for today.";
    } else if (percent >= 50) {
      el.heroSubtitle.textContent = `Great momentum—you're ${percent}% through today's study plan. Keep going!`;
    } else {
      el.heroSubtitle.textContent = "Organize your subjects, stay on schedule, and turn every study block into real momentum.";
    }

    el.clearCompletedBtn.disabled = completed === 0;
    el.clearCompletedBtn.style.opacity = completed === 0 ? "0.45" : "1";
    el.clearCompletedBtn.style.pointerEvents = completed === 0 ? "none" : "auto";
  }

  // ---------- Task List Rendering ----------
  function getFilteredTasks() {
    const query = state.search.trim().toLowerCase();

    return [...state.tasks]
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return (a.time || "").localeCompare(b.time || "");
      })
      .filter((task) => {
        if (state.filter === "pending" && task.completed) return false;
        if (state.filter === "completed" && !task.completed) return false;
        if (query) {
          const matchesTitle = task.title.toLowerCase().includes(query);
          const matchesSubject = task.subject.toLowerCase().includes(query);
          return matchesTitle || matchesSubject;
        }
        return true;
      });
  }

  function createTaskElement(task) {
    const li = document.createElement("li");
    li.className = `task-item${task.completed ? " is-completed" : ""}`;
    li.dataset.id = task.id;

    const subjectStyle = SUBJECT_STYLES[task.subject] || SUBJECT_STYLES["General"];

    // Left container
    const left = document.createElement("div");
    left.className = "task-left";

    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = "task-check";
    checkBtn.setAttribute("aria-label", task.completed ? `Mark "${task.title}" as pending` : `Mark "${task.title}" as completed`);
    checkBtn.setAttribute("aria-pressed", String(Boolean(task.completed)));
    checkBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;
    checkBtn.addEventListener("click", () => toggleTask(task.id));

    const info = document.createElement("div");
    info.className = "task-info";

    const title = document.createElement("p");
    title.className = "task-title";
    title.textContent = task.title;

    const meta = document.createElement("div");
    meta.className = "task-meta";

    const subjectTag = document.createElement("span");
    subjectTag.className = "subject-tag";
    subjectTag.style.setProperty("--subject-bg", subjectStyle.bg);
    subjectTag.style.setProperty("--subject-fg", subjectStyle.fg);
    subjectTag.textContent = task.subject;

    const timeChip = document.createElement("span");
    timeChip.className = "meta-chip";
    timeChip.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10"></circle>
        <polyline points="12 6 12 12 16 14"></polyline>
      </svg>
    `;
    const timeText = document.createTextNode(`${formatTime12h(task.time)} · ${formatDuration(task.duration)}`);
    timeChip.appendChild(timeText);

    const priorityChip = document.createElement("span");
    priorityChip.className = "meta-chip";
    const priorityDot = document.createElement("span");
    const priorityValue = ["high", "medium", "low"].includes(task.priority) ? task.priority : "medium";
    priorityDot.className = `priority-dot priority-${priorityValue}`;
    const priorityLabel = priorityValue === "high" ? "High focus" : priorityValue === "low" ? "Light review" : "Medium";
    priorityChip.appendChild(priorityDot);
    priorityChip.appendChild(document.createTextNode(priorityLabel));

    meta.append(subjectTag, timeChip, priorityChip);
    info.append(title, meta);
    left.append(checkBtn, info);

    // Delete button
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "task-delete-btn";
    deleteBtn.setAttribute("aria-label", `Delete "${task.title}"`);
    deleteBtn.title = "Delete task";
    deleteBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="3 6 5 6 21 6"></polyline>
        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
        <path d="M10 11v6"></path>
        <path d="M14 11v6"></path>
        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
      </svg>
    `;
    deleteBtn.addEventListener("click", () => deleteTask(task.id, li));

    li.append(left, deleteBtn);
    return li;
  }

  function renderTasks() {
    const filtered = getFilteredTasks();
    el.taskList.innerHTML = "";

    if (filtered.length === 0) {
      el.emptyState.hidden = false;
      if (state.tasks.length === 0) {
        el.emptyTitle.textContent = "No study tasks here yet";
        el.emptyDesc.textContent = "Add a subject and study time on the left to build your daily plan.";
      } else {
        el.emptyTitle.textContent = "No matching tasks found";
        el.emptyDesc.textContent = "Try switching the filter tab or clearing your search text.";
      }
      return;
    }

    el.emptyState.hidden = true;
    const fragment = document.createDocumentFragment();
    filtered.forEach((task) => {
      fragment.appendChild(createTaskElement(task));
    });
    el.taskList.appendChild(fragment);
  }

  function renderAll() {
    updateDateTimeGreeting();
    renderStatsAndProgress();
    renderTasks();
  }

  // ---------- CRUD Actions ----------
  async function addTask(event) {
    event.preventDefault();
    el.formError.textContent = "";

    const title = el.taskTitle.value.trim();
    const subject = el.taskSubject.value;
    const time = el.taskTime.value;
    const duration = parseInt(el.taskDuration.value, 10);
    const priority = el.taskPriority.value;

    if (!title) {
      el.formError.textContent = "Please enter a study topic or task name.";
      el.taskTitle.focus();
      return;
    }

    if (!time) {
      el.formError.textContent = "Please choose a scheduled study time.";
      el.taskTime.focus();
      return;
    }

    if (Number.isNaN(duration) || duration < 5 || duration > 480) {
      el.formError.textContent = "Duration must be between 5 and 480 minutes.";
      el.taskDuration.focus();
      return;
    }

    let newTask = {
      id: generateId(),
      title,
      subject,
      time,
      duration,
      priority,
      completed: false,
      createdAt: Date.now()
    };

    if (state.backendConnected) {
      try {
        const res = await apiRequest("/api/tasks", {
          method: "POST",
          body: JSON.stringify(newTask)
        });
        if (res && res.task) {
          newTask = res.task;
        }
      } catch (_err) {
        showToast("Saved locally (backend unavailable)");
      }
    }

    state.tasks.unshift(newTask);
    saveTasksLocal();
    renderAll();

    el.taskTitle.value = "";
    el.taskTitle.focus();
    showToast(`Added "${title}" to your study plan!`);
  }

  async function toggleTask(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;

    task.completed = !task.completed;
    saveTasksLocal();
    renderAll();

    if (state.backendConnected) {
      try {
        await apiRequest(`/api/tasks/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify({ completed: task.completed })
        });
      } catch (_err) {
        // Already updated locally
      }
    }

    showToast(task.completed ? "Great job! Task completed." : "Task moved back to pending.");
  }

  async function deleteTask(id, listItemEl) {
    if (listItemEl) {
      listItemEl.classList.add("is-removing");
      await new Promise((resolve) => setTimeout(resolve, 210));
    }

    state.tasks = state.tasks.filter((t) => t.id !== id);
    saveTasksLocal();
    renderAll();

    if (state.backendConnected) {
      try {
        await apiRequest(`/api/tasks/${encodeURIComponent(id)}`, {
          method: "DELETE"
        });
      } catch (_err) {
        // Already removed locally
      }
    }

    showToast("Study task deleted.");
  }

  async function clearCompletedTasks() {
    const hasCompleted = state.tasks.some((t) => t.completed);
    if (!hasCompleted) return;

    state.tasks = state.tasks.filter((t) => !t.completed);
    saveTasksLocal();
    renderAll();

    if (state.backendConnected) {
      try {
        await apiRequest("/api/tasks?completed=true", {
          method: "DELETE"
        });
      } catch (_err) {
        // Already cleared locally
      }
    }

    showToast("Cleared completed study tasks.");
  }

  // ---------- Theme & Profile Modal ----------
  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, next);
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function openNameModal() {
    el.nameInput.value = state.studentName;
    el.nameModal.hidden = false;
    setTimeout(() => el.nameInput.focus(), 40);
  }

  function closeNameModal() {
    el.nameModal.hidden = true;
  }

  async function saveStudentName(event) {
    event.preventDefault();
    const cleaned = el.nameInput.value.trim();
    if (!cleaned) return;

    state.studentName = cleaned;
    try {
      localStorage.setItem(STORAGE_KEYS.NAME, cleaned);
    } catch (_err) {
      // Ignore storage errors
    }

    if (state.backendConnected) {
      try {
        await apiRequest("/api/profile", {
          method: "PUT",
          body: JSON.stringify({ studentName: cleaned })
        });
      } catch (_err) {
        // Ignore transient backend error
      }
    }

    closeNameModal();
    updateDateTimeGreeting();
    showToast(`Welcome, ${cleaned}!`);
  }

  // ---------- Event Wiring ----------
  function bindEvents() {
    el.taskForm.addEventListener("submit", addTask);
    el.newQuoteBtn.addEventListener("click", showNextQuote);
    el.clearCompletedBtn.addEventListener("click", clearCompletedTasks);
    el.themeToggle.addEventListener("click", toggleTheme);

    el.filterTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        el.filterTabs.forEach((btn) => {
          btn.classList.remove("active");
          btn.setAttribute("aria-selected", "false");
        });
        tab.classList.add("active");
        tab.setAttribute("aria-selected", "true");
        state.filter = tab.dataset.filter || "all";
        renderTasks();
      });
    });

    el.searchInput.addEventListener("input", (event) => {
      state.search = event.target.value;
      renderTasks();
    });

    el.studentNameBtn.addEventListener("click", openNameModal);
    el.cancelNameBtn.addEventListener("click", closeNameModal);
    el.nameForm.addEventListener("submit", saveStudentName);
    el.nameModal.addEventListener("click", (event) => {
      if (event.target === el.nameModal) {
        closeNameModal();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !el.nameModal.hidden) {
        closeNameModal();
      }
    });
  }

  // ---------- Bootstrap ----------
  function init() {
    loadPreferencesLocal();
    loadTasksLocal();
    bindEvents();

    // Pick an initial quote based on day of month
    state.quoteIndex = new Date().getDate() % QUOTES.length;
    el.quoteText.textContent = `"${QUOTES[state.quoteIndex].text}"`;
    el.quoteAuthor.textContent = `— ${QUOTES[state.quoteIndex].author}`;

    renderAll();
    setInterval(updateDateTimeGreeting, 30000);
    initBackendSync();
  }

  init();
})();
