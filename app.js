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
    return APP_DATA.months[0];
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

  function moveUnfinishedToQazo(fromDate, dayCounts, qazoItems) {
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
<<<<<<< HEAD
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
=======
>>>>>>> fc057901fbd9d3e5e31f87710e8208935e621795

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

  function closeQazoItem(qazoId) {
    const target = appState.qazoItems.find((q) => q.qazoId === qazoId);
    if (target) {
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
<<<<<<< HEAD
    card.style.cursor = "pointer";
    card.addEventListener("click", () => {
      if (typeof openReader === "function") {
        openReader(item);
        const container = document.getElementById("screen-container");
        if (container) container.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
=======
>>>>>>> fc057901fbd9d3e5e31f87710e8208935e621795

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

<<<<<<< HEAD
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
=======
    const footer = document.createElement("div");
    footer.className = "item-footer";

    const counter = document.createElement("span");
    counter.className = `counter-text ${isDone ? "done" : ""}`;
    counter.textContent = `${count} / ${item.target}`;

    const btnGroup = document.createElement("div");
    btnGroup.className = "btn-group";

    const plus1 = document.createElement("button");
    plus1.type = "button";
    plus1.className = "btn";
    plus1.textContent = "+1";
    plus1.addEventListener("click", () => incrementItem(item.id, 1));

    const plus10 = document.createElement("button");
    plus10.type = "button";
    plus10.className = "btn";
    plus10.textContent = "+10";
    plus10.addEventListener("click", () => incrementItem(item.id, 10));

    const doneBtn = document.createElement("button");
    doneBtn.type = "button";
    doneBtn.className = "btn primary";
    doneBtn.textContent = isDone ? "Bajarildi" : "Yopish";
    doneBtn.addEventListener("click", () => markItemDone(item.id));

    btnGroup.appendChild(plus1);
    btnGroup.appendChild(plus10);
    btnGroup.appendChild(doneBtn);

    footer.appendChild(counter);
    footer.appendChild(btnGroup);
    card.appendChild(footer);
>>>>>>> fc057901fbd9d3e5e31f87710e8208935e621795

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
<<<<<<< HEAD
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
=======
    const todayIndex = elapsed % APP_DATA.famiBisyauqin.length;
    const todayPart = APP_DATA.famiBisyauqin[todayIndex];
    const isTodayDone = appState.quranDoneDays.includes(todayIndex);

    const todayCard = document.getElementById("quran-today-card");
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

    const list = document.getElementById("quran-schedule-list");
    list.innerHTML = "";

    APP_DATA.famiBisyauqin.forEach((part) => {
      const done = appState.quranDoneDays.includes(part.dayIndex);
      const card = document.createElement("div");
      card.className = "card";

      const row = document.createElement("div");
      row.className = "item-footer";
      row.style.marginTop = "0";

      const left = document.createElement("div");
      const h = document.createElement("div");
      h.className = "item-title";
      h.textContent = `${part.dayIndex + 1}-kun • ${part.letter} (${part.name})`;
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
>>>>>>> fc057901fbd9d3e5e31f87710e8208935e621795
  }

  function renderQazoSection() {
    const list = document.getElementById("qazo-list");
<<<<<<< HEAD
    if (!list) return;
    list.innerHTML = "";

    const openQazo = appState.qazoItems.filter((q) => !q.closed);
=======
    list.innerHTML = "";

    const openQazo = appState.qazoItems.filter((q) => !q.closed);

>>>>>>> fc057901fbd9d3e5e31f87710e8208935e621795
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
<<<<<<< HEAD
      meta.textContent = `Sana: ${formatDisplayDate(q.date)} · Qolgan miqdor: ${q.remaining} ta`;
=======
      meta.textContent = `Sana: ${formatDisplayDate(q.date)} • Qolgan miqdor: ${q.remaining} ta`;
>>>>>>> fc057901fbd9d3e5e31f87710e8208935e621795

      const footer = document.createElement("div");
      footer.className = "item-footer";

      const status = document.createElement("span");
      status.className = "counter-text";
      status.textContent = `Bajarilgan: ${q.completed} / ${q.target}`;

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "btn primary";
      closeBtn.textContent = "Qazoni yopish";
      closeBtn.addEventListener("click", () => closeQazoItem(q.qazoId));

      footer.appendChild(status);
      footer.appendChild(closeBtn);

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

<<<<<<< HEAD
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
=======
    document.getElementById("profile-month-title").textContent = month.title;
    document.getElementById("profile-cycle-details").textContent = `Boshlanish sanasi: ${formatDisplayDate(APP_DATA.startDate)} • Joriy kun: ${cycleDay} / ${APP_DATA.cycleDays}`;

    const statsCard = document.getElementById("profile-stats-card");
    statsCard.innerHTML = `
      <div class="item-title">Sikl va Qazo holati</div>
      <div class="item-meaning">
        • Salovatlar soni: ${month.salovats.length} ta (har biri 100 ta)
        • Zikrlar soni: ${month.zikrs.length} ta (أستغفر الله — 1000 ta, qolganlari 100 ta)
        • Qur'on taqsimoti: Fami bisyauqin (7 kunlik sikl)
        • Ochiq qazolar: ${openQazoCount} ta
        • Yopilgan qazolar: ${closedQazoCount} ta
      </div>
    `;
>>>>>>> fc057901fbd9d3e5e31f87710e8208935e621795
  }

  function renderAll() {
    renderHeader();
<<<<<<< HEAD
    renderReaderPanel();
=======
>>>>>>> fc057901fbd9d3e5e31f87710e8208935e621795
    renderToday();
    renderDhikrSection();
    renderQuranSection();
    renderQazoSection();
    renderProfileSection();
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

<<<<<<< HEAD
  const closeReaderBtn = document.getElementById("reader-close");
  if (closeReaderBtn) closeReaderBtn.addEventListener("click", closeReader);
=======
>>>>>>> fc057901fbd9d3e5e31f87710e8208935e621795
  initNavigation();
  renderAll();
})();
