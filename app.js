(function () {
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  if (tg) {
    tg.ready();
    tg.expand();
  }

  const STORAGE_KEY = "zikr_mini_app_state_v1";

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatDisplayDate(iso) {
    const [y, m, d] = iso.split("-");
    return `${d}.${m}.${y}`;
  }

  function daysBetween(startISO, endISO) {
    const s = new Date(startISO + "T00:00:00");
    const e = new Date(endISO + "T00:00:00");
    return Math.max(0, Math.floor((e - s) / 86400000));
  }

function getMonthData() {
  if (typeof APP_DATA !== "undefined" && APP_DATA && Array.isArray(APP_DATA.months) && APP_DATA.months[0]) {
    return APP_DATA.months[0];
  }
  return { salovats: [], zikrs: [] };
}

  function getAllDailyItems() {
    const month = getMonthData();
    const salovats = month.salovats.map((item) => ({ ...item, category: "salovat" }));
    const zikrs = month.zikrs.map((item) => ({ ...item, category: "zikr" }));
    return [...salovats, ...zikrs];
  }

  function createFreshDayCounts() {
    const counts = {};
    getAllDailyItems().forEach((item) => {
      counts[item.id] = 0;
    });
    return counts;
  }

  function loadState() {
    const today = getTodayISO();
    const fallbackCounts = createFreshDayCounts();
    let state = {
      activeDate: today,
      dayCounts: fallbackCounts,
      qazoItems: [],
      quranDoneDays: []
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = {
          activeDate: parsed.activeDate || today,
          dayCounts: { ...fallbackCounts, ...(parsed.dayCounts || {}) },
          qazoItems: Array.isArray(parsed.qazoItems) ? parsed.qazoItems : [],
          quranDoneDays: Array.isArray(parsed.quranDoneDays) ? parsed.quranDoneDays : []
        };
      }
    } catch (e) {
      // Xotira o'qishda xatolik bo'lsa standart holat ishlatiladi
    }

    if (state.activeDate !== today) {
      moveUnfinishedToQazo(state.activeDate, state.dayCounts, state.qazoItems);
      state.activeDate = today;
      state.dayCounts = createFreshDayCounts();
      saveState(state);
    }

    return state;
  }

  function getQuranScheduleList() {
  if (typeof APP_DATA === "undefined" || !APP_DATA) return [];
  const candidates = [
    APP_DATA.fanibisyaugin,
    APP_DATA.quranSchedule,
    APP_DATA.quranDays,
    APP_DATA.quran
  ];
  if (Array.isArray(APP_DATA.months)) {
    for (const m of APP_DATA.months) {
      if (m && typeof m === "object") {
        candidates.push(m.fanibisyaugin, m.quranSchedule, m.quranDays, m.quran);
      }
    }
  }
  for (const c of candidates) {
    if (Array.isArray(c) && c.length) return c;
  }
  return [];
}

function getCurrentCycleDayIndex(activeDate) {
  const days = getQuranScheduleList();
  if (!days.length || typeof APP_DATA === "undefined" || !APP_DATA.startDate) return 0;
  const totalDays = Number(APP_DATA.cycleDays) || days.length;
  const elapsed = Math.max(0, daysBetween(APP_DATA.startDate, activeDate));
  return elapsed % totalDays;
}

function syncMissedQuranToGazo(activeDate, qazoItems, quranDoneDays) {
  const days = getQuranScheduleList();
  if (!days.length) return;
  const curIdx = getCurrentCycleDayIndex(activeDate);
  const doneSet = new Set(Array.isArray(quranDoneDays) ? quranDoneDays : []);
  for (let i = 0; i < curIdx; i++) {
    if (doneSet.has(i)) continue;
    const qDay = days.find((d) => Number(d.dayIndex) === i) || days[i] || {};
    const qIdx = typeof qDay.dayIndex === "number" ? qDay.dayIndex : i;
    const exists = qazoItems.some(
      (q) => !q.closed && q.type === "quran" && q.quranDayIndex === qIdx
    );
    if (!exists) {
      const dayLabel = `${qIdx + 1}-kun`;
      const letterLabel = [qDay.letter, qDay.name].filter(Boolean).join(" ");
      const rangeLabel = qDay.range ? ` (${qDay.range})` : "";
      const fullTitle = [dayLabel, letterLabel].filter(Boolean).join(" · ") + rangeLabel;
      qazoItems.push({
        qazoId: `quran-${qIdx}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sourceId: `quran-day-${qIdx}`,
        type: "quran",
        quranDayIndex: qIdx,
        title: fullTitle || `${qIdx + 1}-kun Qur'on`,
        arabic: qDay.arabic || "",
        category: "quran",
        date: activeDate,
        target: 1,
        completed: 0,
        remaining: 1,
        closed: false
      });
    }
  }
}

function moveUnfinishedToGazo(fromDate, dayCounts, qazoItems) {
  const items = getAllDailyItems();
  items.forEach((item) => {
    const done = Number(dayCounts[item.id] || 0);
    const remaining = item.target - done;
    if (remaining > 0) {
      const existing = qazoItems.find(
        (q) => q.sourceId === item.id && q.date === fromDate && !q.closed
      );
      if (existing) {
        existing.remaining = remaining;
      } else {
        qazoItems.push({
          qazoId: `${fromDate}-${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sourceId: item.id,
          type: "dhikr",
          title: item.title,
          arabic: item.arabic || "",
          category: item.category,
          date: fromDate,
          target: item.target,
          completed: done,
          remaining,
          closed: false
        });
      }
    }
  });
}

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Xotira yozishda xatolik bo'lsa o'tkazib yuboriladi
    }
  }

  let appState = loadState();
  let currentDhikrTab = "salovats";
  let selectedReaderItem = null;
  function openReader(item) { selectedReaderItem = item; renderReaderPanel(); }
  function closeReader() { selectedReaderItem = null; renderReaderPanel(); }
  function renderReaderPanel() {
    const panel = document.getElementById("reader-panel");
    if (!panel) return;
    if (!selectedReaderItem) { panel.style.display = "none"; return; }
    panel.style.display = "block";
    document.getElementById("reader-title").textContent = selectedReaderItem.title || "";
    document.getElementById("reader-arabic").textContent = selectedReaderItem.arabic || "";
    document.getElementById("reader-meaning").textContent = selectedReaderItem.meaning || "";
  }

  function incrementItem(itemId, delta) {
    const item = getAllDailyItems().find((x) => x.id === itemId);
    if (!item) return;
    const current = Number(appState.dayCounts[itemId] || 0);
    appState.dayCounts[itemId] = Math.max(0, current + delta);
    saveState(appState);
    renderAll();
  }

  function markItemDone(itemId) {
    const item = getAllDailyItems().find((x) => x.id === itemId);
    if (!item) return;
    const current = Number(appState.dayCounts[itemId] || 0);
    if (current < item.target) {
      appState.dayCounts[itemId] = item.target;
      saveState(appState);
      renderAll();
    }
  }

  function incrementQazoItem(qazoId, delta = 1) {
  const target = appState.qazoItems.find((q) => q.qazoId === qazoId && !q.closed);
  if (!target) return;
  const maxTarget = Number(target.target || 1);
  const nextCompleted = Math.min(maxTarget, Math.max(0, Number(target.completed || 0) + delta));
  target.completed = nextCompleted;
  target.remaining = Math.max(0, maxTarget - nextCompleted);
  if (target.remaining === 0) {
    target.closed = true;
  }
  saveState(appState);
  renderAll();
}

function closeQazoItem(qazoId) {
  const target = appState.qazoItems.find((q) => q.qazoId === qazoId);
  if (target) {
    if (target.type === "quran" && typeof target.quranDayIndex === "number") {
      if (!Array.isArray(appState.quranDoneDays)) appState.quranDoneDays = [];
      if (!appState.quranDoneDays.includes(target.quranDayIndex)) {
        appState.quranDoneDays.push(target.quranDayIndex);
      }
    }
    target.completed = target.target || 1;
    target.closed = true;
    target.remaining = 0;
    saveState(appState);
    renderAll();
  }
}

  function toggleQuranDay(dayIndex) {
    const idx = appState.quranDoneDays.indexOf(dayIndex);
    if (idx === -1) {
      appState.quranDoneDays.push(dayIndex);
    } else {
      appState.quranDoneDays.splice(idx, 1);
    }
    saveState(appState);
    renderAll();
  }

  function createCounterCard(item) {
    const count = Number(appState.dayCounts[item.id] || 0);
    const isDone = count >= item.target;

    const card = document.createElement("div");
    card.className = "card";
    card.style.cursor = "pointer";
    card.addEventListener("click", () => {
      if (typeof openReader === "function") {
        openReader(item);
        const container = document.getElementById("screen-container");
        if (container) container.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    const titleEl = document.createElement("div");
    titleEl.className = "item-title";
    titleEl.textContent = item.title;
    card.appendChild(titleEl);

    if (item.arabic && item.arabic.trim() !== "") {
      const arabicEl = document.createElement("div");
      arabicEl.className = "item-arabic";
      arabicEl.textContent = item.arabic;
      card.appendChild(arabicEl);
    }

    if (item.meaning && item.meaning.trim() !== "") {
      const meaningEl = document.createElement("div");
      meaningEl.className = "item-meaning";
      meaningEl.textContent = item.meaning;
      card.appendChild(meaningEl);
    }

    if (item.note) {
      const noteEl = document.createElement("div");
      noteEl.className = "item-note";
      noteEl.textContent = item.note;
      card.appendChild(noteEl);
    }

    const zone = document.createElement("div");
    zone.className = "counter-zone";

    const circleBtn = document.createElement("button");
    circleBtn.type = "button";
    circleBtn.className = "circle-counter-btn";
    circleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      incrementItem(item.id, 1);
    });

    const numEl = document.createElement("span");
    numEl.className = "circle-num";
    numEl.textContent = String(count);

    const targetEl = document.createElement("span");
    targetEl.className = "circle-target";
    targetEl.textContent = `/ ${item.target}`;

    circleBtn.appendChild(numEl);
    circleBtn.appendChild(targetEl);

    const hintEl = document.createElement("span");
    hintEl.className = `circle-hint ${isDone ? "done" : ""}`;
    hintEl.textContent = isDone ? "Aytdim · Bajarildi ✓" : "Aytdim (bittalik sanash)";

    const actions = document.createElement("div");
    actions.className = "secondary-actions";

    const sayBtn = document.createElement("button");
    sayBtn.type = "button";
    sayBtn.className = "btn say-btn";
    sayBtn.textContent = "Aytdim";
    sayBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      incrementItem(item.id, 1);
    });

    const plus10 = document.createElement("button");
    plus10.type = "button";
    plus10.className = "btn plus10-btn";
    plus10.textContent = "+10";
    plus10.addEventListener("click", (e) => {
      e.stopPropagation();
      incrementItem(item.id, 10);
    });

    actions.appendChild(sayBtn);
    actions.appendChild(plus10);

    zone.appendChild(circleBtn);
    zone.appendChild(hintEl);
    zone.appendChild(actions);
    card.appendChild(zone);

    return card;
  }

  function renderHeader() {
    const month = getMonthData();
    const elapsed = daysBetween(APP_DATA.startDate, appState.activeDate);
    const cycleDay = (elapsed % APP_DATA.cycleDays) + 1;

    document.getElementById("cycle-info").textContent = `${month.title} • ${cycleDay}-kun (${APP_DATA.cycleDays} kunlik sikl)`;
    document.getElementById("today-date").textContent = formatDisplayDate(appState.activeDate);
  }

  function renderToday() {
    const month = getMonthData();
    const items = getAllDailyItems();

    let totalTarget = 0;
    let totalDoneCapped = 0;

    items.forEach((item) => {
      const c = Number(appState.dayCounts[item.id] || 0);
      totalTarget += item.target;
      totalDoneCapped += Math.min(c, item.target);
    });

    const percent = totalTarget > 0 ? Math.min(100, Math.round((totalDoneCapped / totalTarget) * 100)) : 0;
    document.getElementById("today-percent").textContent = `${percent}%`;
    document.getElementById("today-progress-bar").style.width = `${percent}%`;
    document.getElementById("today-summary-text").textContent = `Bajarilgan birliklar: ${totalDoneCapped} / ${totalTarget}`;

    const salContainer = document.getElementById("today-salovats");
    salContainer.innerHTML = "";
    month.salovats.forEach((s) => salContainer.appendChild(createCounterCard(s)));

    const zikrContainer = document.getElementById("today-zikrs");
    zikrContainer.innerHTML = "";
    month.zikrs.forEach((z) => zikrContainer.appendChild(createCounterCard(z)));
  }

  function renderDhikrSection() {
    const month = getMonthData();
    const list = document.getElementById("dhikr-list");
    list.innerHTML = "";

    const source = currentDhikrTab === "salovats" ? month.salovats : month.zikrs;
    source.forEach((item) => list.appendChild(createCounterCard(item)));
  }

  function renderQuranSection() {
    const elapsed = daysBetween(APP_DATA.startDate, appState.activeDate);
    const schedule = APP_DATA.fanibisyaugin || [];
    const todayIndex = schedule.length > 0 ? elapsed % schedule.length : 0;
    const todayPart = schedule[todayIndex];
    const isTodayDone = appState.quranDoneDays.includes(todayIndex);

    const todayCard = document.getElementById("quran-today-card");
    if (todayCard && todayPart) {
      todayCard.innerHTML = "";

      const title = document.createElement("div");
      title.className = "item-title";
      title.textContent = `Bugungi bo'lim: ${todayPart.letter} (${todayPart.name})`;

      const range = document.createElement("div");
      range.className = "item-meaning";
      range.textContent = todayPart.range;

      const footer = document.createElement("div");
      footer.className = "item-footer";

      const status = document.createElement("span");
      status.className = `counter-text ${isTodayDone ? "done" : ""}`;
      status.textContent = isTodayDone ? "Bugungi qism bajarildi" : "Bugungi qism kutilmoqda";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn primary";
      btn.textContent = isTodayDone ? "Bekor qilish" : "Bajarildi";
      btn.addEventListener("click", () => toggleQuranDay(todayIndex));

      footer.appendChild(status);
      footer.appendChild(btn);

      todayCard.appendChild(title);
      todayCard.appendChild(range);
      todayCard.appendChild(footer);
    }

    const list = document.getElementById("quran-schedule-list");
    if (list) {
      list.innerHTML = "";
      schedule.forEach((part) => {
        const done = appState.quranDoneDays.includes(part.dayIndex);
        const card = document.createElement("div");
        card.className = "card";

        const row = document.createElement("div");
        row.className = "item-footer";
        row.style.marginTop = "0";

        const left = document.createElement("div");
        const h = document.createElement("div");
        h.className = "item-title";
        h.textContent = `${part.dayIndex + 1}-kun · ${part.letter} (${part.name})`;
        const p = document.createElement("div");
        p.className = "item-meaning";
        p.textContent = part.range;
        left.appendChild(h);
        left.appendChild(p);

        const badge = document.createElement("span");
        badge.className = `counter-text ${done ? "done" : ""}`;
        badge.textContent = done ? "✓ Bajarilgan" : "Rejada";

        row.appendChild(left);
        row.appendChild(badge);
        card.appendChild(row);
        list.appendChild(card);
      });
    }
  }

  function toggleQuranDay(dayIndex) {
    const idx = appState.quranDoneDays.indexOf(dayIndex);
    if (idx === -1) {
      appState.quranDoneDays.push(dayIndex);
    } else {
      appState.quranDoneDays.splice(idx, 1);
    }
    saveState(appState);
    renderAll();
  }

  function closeQazoItem(qazoId) {
    const target = appState.qazoItems.find((q) => q.qazoId === qazoId);
    if (target) {
      target.closed = true;
      target.remaining = 0;
      saveState(appState);
      renderAll();
    }
  }

  function renderQazoSection() {
  if (typeof syncMissedQuranToGazo === "function") { syncMissedQuranToGazo(appState.activeDate, appState.qazoItems, appState.quranDoneDays); }
    const list = document.getElementById("qazo-list");
    if (!list) return;
    list.innerHTML = "";

    const openQazo = appState.qazoItems.filter((q) => !q.closed);
    if (openQazo.length === 0) {
      const empty = document.createElement("div");
      empty.className = "card";
      empty.innerHTML = `<div class="item-title">Ochiq qazo yo'q</div><div class="item-meaning">Bajarilmay qolgan maqsadlar shu yerda ko'rinadi.</div>`;
      list.appendChild(empty);
      return;
    }

    openQazo.forEach((q) => {
      const card = document.createElement("div");
      card.className = "card";

      const title = document.createElement("div");
      title.className = "item-title";
      title.textContent = q.title;

      const meta = document.createElement("div");
      meta.className = "item-meaning";
      meta.textContent = `Sana: ${formatDisplayDate(q.date)} · Qolgan miqdor: ${q.remaining} ta`;

      const footer = document.createElement("div");
      footer.className = "item-footer";

      const status = document.createElement("span");
      status.className = "counter-text";
      status.textContent = `Bajarilgan: ${q.completed} / ${q.target}`;

          const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.gap = "8px";

    if (q.type !== "quran") {
      const plusBtn = document.createElement("button");
      plusBtn.type = "button";
      plusBtn.className = "btn";
      plusBtn.textContent = "+1";
      plusBtn.addEventListener("click", () => incrementQazoItem(q.qazoId, 1));
      actions.appendChild(plusBtn);
    }

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "btn primary";
    closeBtn.textContent = q.type === "quran" ? "Qazoni ado qilish" : "Qazoni yopish";
    closeBtn.addEventListener("click", () => closeQazoItem(q.qazoId));
    actions.appendChild(closeBtn);

    footer.appendChild(status);
    footer.appendChild(actions);

      card.appendChild(title);
      card.appendChild(meta);
      card.appendChild(footer);
      list.appendChild(card);
    });
  }

  function renderProfileSection() {
    const month = getMonthData();
    const elapsed = daysBetween(APP_DATA.startDate, appState.activeDate);
    const cycleDay = (elapsed % APP_DATA.cycleDays) + 1;
    const openQazoCount = appState.qazoItems.filter((q) => !q.closed).length;
    const closedQazoCount = appState.qazoItems.filter((q) => q.closed).length;

    const mTitle = document.getElementById("profile-month-title");
    if (mTitle) mTitle.textContent = month.title;

    const cDetails = document.getElementById("profile-cycle-details");
    if (cDetails) {
      cDetails.textContent = `Boshlanish sanasi: ${formatDisplayDate(APP_DATA.startDate)} · Joriy kun: ${cycleDay} / ${APP_DATA.cycleDays}`;
    }

    const statsCard = document.getElementById("profile-stats-card");
    if (statsCard) {
      statsCard.innerHTML = `
        <div class="item-title">Sikl va Qazo holati</div>
        <div class="item-meaning">
          · Salovatlar soni: ${month.salovats.length} ta (har biri 100 ta)<br>
          · Zikrlar soni: ${month.zikrs.length} ta (Istig'for 1000 ta, qolganlari 100 ta)<br>
          · Qur'on taqsimoti: Fani bisyaugin (7 kunlik sikl)<br>
          · Ochiq qazolar: ${openQazoCount} ta<br>
          · Yopilgan qazolar: ${closedQazoCount} ta
        </div>
      `;
    }
  }

  function renderAll() {
  try {
    if (typeof syncMissedQuranToGazo === "function" && typeof appState !== "undefined" && appState) {
      syncMissedQuranToGazo(appState.activeDate, appState.qazoItems, appState.quranDoneDays);
    }
    if (typeof syncMissedNamozToGazo === "function" && typeof appState !== "undefined" && appState) {
      syncMissedNamozToGazo(appState.activeDate, appState.qazoItems);
    }
  } catch (e) { console.error("Sync error:", e); }

  if (typeof renderHeader === "function") renderHeader();
  if (typeof renderReaderPanel === "function") renderReaderPanel();
  if (typeof renderToday === "function") renderToday();
  if (typeof renderDhikrSection === "function") renderDhikrSection();
  if (typeof renderQuranSection === "function") renderQuranSection();
  if (typeof renderQazoSection === "function") renderQazoSection();
  if (typeof renderProfileSection === "function") renderProfileSection();

  try {
    if (typeof renderNamozSection === "function") renderNamozSection();
    if (typeof renderTahajjudSection === "function") renderTahajjudSection();
    if (typeof renderRozaSection === "function") renderRozaSection();
  } catch (e) { console.error("Prayers module error:", e); }
}

function initNavigation() {
    const navButtons = document.querySelectorAll(".nav-btn");
    const views = document.querySelectorAll(".view");
    const titleMap = {
      "view-today": "Bugun",
      "view-dhikr": "Zikr va Salovat",
      "view-quran": "Qur'on",
      "view-qazo": "Qazo",
      "view-profile": "Sikl"
    };

    navButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.target;
        navButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");

        views.forEach((v) => v.classList.remove("active"));
        const targetView = document.getElementById(targetId);
        if (targetView) targetView.classList.add("active");

        document.getElementById("screen-title").textContent = titleMap[targetId] || "Ilova";
      });
    });

    const tabButtons = document.querySelectorAll(".tab-btn");
    tabButtons.forEach((tab) => {
      tab.addEventListener("click", () => {
        tabButtons.forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        currentDhikrTab = tab.dataset.dhikrTab;
        renderDhikrSection();
      });
    });
  }

  const closeReaderBtn = document.getElementById("reader-close");
  if (closeReaderBtn) closeReaderBtn.addEventListener("click", closeReader);
  initNavigation();
  renderAll();
})();

const NAMOZ_PRAYERS = [
  { id: "bomdod", title: "Bomdod", time: "Tonggi vaqt" },
  { id: "peshin", title: "Peshin", time: "Tush payti" },
  { id: "asr", title: "Asr", time: "Ikkinchi vaqt" },
  { id: "shom", title: "Shom", time: "Shom payti" },
  { id: "xufton", title: "Xufton", time: "Kechki vaqt" }
];

let tahajjudAlarmFiredKey = "";

function ensurePrayersState() {
  if (typeof appState === "undefined" || !appState) return {};
  if (!appState.namozDoneByDate || typeof appState.namozDoneByDate !== "object") {
    appState.namozDoneByDate = {};
  }
  if (!appState.tahajjudDoneByDate || typeof appState.tahajjudDoneByDate !== "object") {
    appState.tahajjudDoneByDate = {};
  }
  if (typeof appState.tahajjudAlarmTime !== "string" || !appState.tahajjudAlarmTime.trim()) {
    appState.tahajjudAlarmTime = "02:30";
  }
  if (!appState.rozaDoneByDate || typeof appState.rozaDoneByDate !== "object") {
    appState.rozaDoneByDate = {};
  }
  return appState;
}

function getPastDatesBefore(activeDateStr) {
  const res = [];
  const startStr = (typeof APP_DATA !== "undefined" && APP_DATA && APP_DATA.startDate) ? String(APP_DATA.startDate).slice(0, 10) : "";
  const endStr = activeDateStr ? String(activeDateStr).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const startDt = startStr && /^\d{4}-\d{2}-\d{2}$/.test(startStr) ? new Date(startStr + "T00:00:00") : null;
  const endDt = /^\d{4}-\d{2}-\d{2}$/.test(endStr) ? new Date(endStr + "T00:00:00") : new Date();

  if (startDt && !isNaN(startDt) && !isNaN(endDt) && startDt <= endDt) {
    const cur = new Date(startDt);
    let guard = 0;
    while (cur < endDt && guard < 365) {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, "0");
      const d = String(cur.getDate()).padStart(2, "0");
      res.push(`${y}-${m}-${d}`);
      cur.setDate(cur.getDate() + 1);
      guard++;
    }
  }
  return res;
}

function formatDateDot(isoDate) {
  const parts = String(isoDate || "").split("-");
  if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`;
  return isoDate || "";
}

  if (!Array.isArray(qazoItems)) return;
  const st = ensurePrayersState();
  const pastDates = getPastDatesBefore(activeDate);
  for (const dateKey of pastDates) {
    const doneList = Array.isArray(st.namozDoneByDate[dateKey]) ? st.namozDoneByDate[dateKey] : [];
    const doneSet = new Set(doneList);
    for (const p of NAMOZ_PRAYERS) {
      if (doneSet.has(p.id)) continue;
      const qId = `namoz-${dateKey}-${p.id}`;
      const exists = qazoItems.some((q) => !q.closed && q.id === qId);
      if (!exists) {
        qazoItems.push({
          id: qId,
          type: "namoz",
          namozId: p.id,
          namozDate: dateKey,
          title: `${p.title} namozi`,
          meta: `Sana: ${formatDateDot(dateKey)} · ${p.time}`,
          closed: false
        });
      }
    }
  }
}

function markNamozDone(prayerId, dateKey) {
  const st = ensurePrayersState();
  const key = dateKey || st.activeDate || new Date().toISOString().slice(0, 10);
  const arr = Array.isArray(st.namozDoneByDate[key]) ? st.namozDoneByDate[key] : [];
  if (!arr.includes(prayerId)) arr.push(prayerId);
  st.namozDoneByDate[key] = arr;
  if (Array.isArray(st.qazoItems)) {
    for (const q of st.qazoItems) {
      if (q.type === "namoz" && q.namozDate === key && q.namozId === prayerId) {
        q.closed = true;
      }
    }
  }
  if (typeof saveState === "function") saveState();
  if (typeof renderAll === "function") renderAll();
}

function cancelNamozDone(prayerId, dateKey) {
  const st = ensurePrayersState();
  const key = dateKey || st.activeDate || new Date().toISOString().slice(0, 10);
  const arr = Array.isArray(st.namozDoneByDate[key]) ? st.namozDoneByDate[key] : [];
  st.namozDoneByDate[key] = arr.filter((x) => x !== prayerId);
  if (typeof saveState === "function") saveState();
  if (typeof renderAll === "function") renderAll();
}

  const box = document.getElementById("namoz-list");
  if (!box) return;
  const st = ensurePrayersState();
  const activeKey = st.activeDate || new Date().toISOString().slice(0, 10);
  const doneSet = new Set(Array.isArray(st.namozDoneByDate[activeKey]) ? st.namozDoneByDate[activeKey] : []);

  box.innerHTML = NAMOZ_PRAYERS.map((p) => {
    const isDone = doneSet.has(p.id);
    return `
      <div class="card">
        <div>
          <div><strong>${p.title}</strong></div>
          <small>${p.time} · ${isDone ? "Oʻqildi" : "Kutilmoqda"}</small>
        </div>
        <div>
          <button type="button" onclick="markNamozDone('${p.id}', '${activeKey}')">Oʻqildi</button>
          <button type="button" onclick="cancelNamozDone('${p.id}', '${activeKey}')">Bekor qilish</button>
        </div>
      </div>
    `;
  }).join("");
}

function setTahajjudAlarmTime(val) {
  const st = ensurePrayersState();
  if (/^\d{2}:\d{2}$/.test(val || "")) {
    st.tahajjudAlarmTime = val;
    tahajjudAlarmFiredKey = "";
    if (typeof saveState === "function") saveState();
  }
}

function enableTahajjudReminder() {
  if (typeof Notification !== "undefined" && Notification.permission === "default") {
    Notification.requestPermission().then((perm) => {
      alert(perm === "granted" ? "Bildirishnoma yoqildi." : "Bildirishnoma ruxsati berilmadi, ilova ochiq turganda ogohlantirish chiqadi.");
    });
  } else {
    alert("Tahajjud eslatma vaqti saqlandi.");
  }
}

function markTahajjudDone(dateKey) {
  const st = ensurePrayersState();
  const key = dateKey || st.activeDate || new Date().toISOString().slice(0, 10);
  st.tahajjudDoneByDate[key] = true;
  if (typeof saveState === "function") saveState();
  if (typeof renderAll === "function") renderAll();
}

function cancelTahajjudDone(dateKey) {
  const st = ensurePrayersState();
  const key = dateKey || st.activeDate || new Date().toISOString().slice(0, 10);
  st.tahajjudDoneByDate[key] = false;
  if (typeof saveState === "function") saveState();
  if (typeof renderAll === "function") renderAll();
}

  const box = document.getElementById("tahajjud-box");
  const inp = document.getElementById("tahajjud-alarm-time");
  if (!box) return;
  const st = ensurePrayersState();
  if (inp && inp.value !== st.tahajjudAlarmTime) {
    inp.value = (st.tahajjudAlarmTime && st.tahajjudAlarmTime.trim()) ? st.tahajjudAlarmTime : "02:30";
  }
  const activeKey = st.activeDate || new Date().toISOString().slice(0, 10);
  const isDone = Boolean(st.tahajjudDoneByDate[activeKey]);

  box.innerHTML = `
    <div class="card">
      <div>
        <div><strong>Tahajjud</strong> <small>(Vijdonga havola · qazoga tushmaydi)</small></div>
        <small>Eslatma: ${st.tahajjudAlarmTime || "02:30"} · ${isDone ? "Oʻqildi" : "Belgilanmagan"}</small>
      </div>
      <div>
        <button type="button" onclick="markTahajjudDone('${activeKey}')">Oʻqildi</button>
        <button type="button" onclick="cancelTahajjudDone('${activeKey}')">Bekor qilish</button>
      </div>
    </div>
  `;
}

function checkTahajjudAlarmTick() {
  const st = ensurePrayersState();
  const target = st.tahajjudAlarmTime || "02:30";
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const curHm = `${hh}:${mm}`;
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const fireKey = `${todayStr}-${curHm}`;

  if (curHm === target && tahajjudAlarmFiredKey !== fireKey) {
    tahajjudAlarmFiredKey = fireKey;
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification("Tahajjud eslatmasi", { body: `Tahajjud vaqti (${target}) boʻldi.` });
    } else {
      alert(`Tahajjud eslatmasi: ${target} boʻldi.`);
    }
  }
}

setInterval(checkTahajjudAlarmTick, 20000);

function markRozaDone(dateKey) {
  const st = ensurePrayersState();
  const key = dateKey || st.activeDate || new Date().toISOString().slice(0, 10);
  st.rozaDoneByDate[key] = true;
  if (typeof saveState === "function") saveState();
  if (typeof renderAll === "function") renderAll();
}

function cancelRozaDone(dateKey) {
  const st = ensurePrayersState();
  const key = dateKey || st.activeDate || new Date().toISOString().slice(0, 10);
  st.rozaDoneByDate[key] = false;
  if (typeof saveState === "function") saveState();
  if (typeof renderAll === "function") renderAll();
}

function getMonthRozaCount(activeDateStr) {
  const st = ensurePrayersState();
  const base = activeDateStr || new Date().toISOString().slice(0, 10);
  const ym = String(base).slice(0, 7);
  let cnt = 0;
  for (const [k, v] of Object.entries(st.rozaDoneByDate || {})) {
    if (v && String(k).startsWith(ym + "-")) cnt++;
  }
  return cnt;
}

  const statsBox = document.getElementById("roza-stats");
  const box = document.getElementById("roza-box");
  if (!box) return;
  const st = ensurePrayersState();
  const activeKey = st.activeDate || new Date().toISOString().slice(0, 10);
  const ym = String(activeKey).slice(0, 7);
  const monthCount = getMonthRozaCount(activeKey);
  const isDone = Boolean(st.rozaDoneByDate[activeKey]);

  if (statsBox) {
    statsBox.innerHTML = `<strong>${ym}</strong> oyi davomida tutilgan nafl roʻzalar: <strong>${monthCount} ta</strong>`;
  }

  box.innerHTML = `
    <div class="card">
      <div>
        <div><strong>Nafl roʻza</strong> <small>(${formatDateDot(activeKey)})</small></div>
        <small>Holat: ${isDone ? "Tutildi" : "Belgilanmagan"} · Qazoga tushmaydi</small>
      </div>
      <div>
        <button type="button" onclick="markRozaDone('${activeKey}')">Tutildi</button>
        <button type="button" onclick="cancelRozaDone('${activeKey}')">Bekor qilish</button>
      </div>
    </div>
  `;
}
