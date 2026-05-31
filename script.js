(function () {
  "use strict";

  // Central storage key for all application data.
  const STORAGE_KEY = "purchasex-state-v1";
  const WINDOW_NAME_KEY = "PURCHASEx_STATE:";

  // Shared runtime state for the whole dashboard.
  const state = {
    categories: [],
    items: [],
    activeCategoryId: null,
    searchQuery: "",
    statusFilter: "all",
    categoryFilter: "all",
  };

  // Cached DOM references keep render cycles predictable.
  const dom = {};
  const charts = {};
  const modalState = {
    resolver: null,
  };

  const currencyFormatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });

  document.addEventListener("DOMContentLoaded", initializeApp);

  function initializeApp() {
    cacheDom();
    loadState();
    bindEvents();

    if (!state.activeCategoryId && state.categories.length) {
      state.activeCategoryId = state.categories[0].id;
    }

    saveState();
    renderAll();
  }

  function cacheDom() {
    dom.categoryForm = document.getElementById("categoryForm");
    dom.itemForm = document.getElementById("itemForm");
    dom.searchInput = document.getElementById("searchInput");
    dom.statusFilter = document.getElementById("statusFilter");
    dom.categoryFilter = document.getElementById("categoryFilter");
    dom.statsGrid = document.getElementById("statsGrid");
    dom.categoryList = document.getElementById("categoryList");
    dom.categoryCount = document.getElementById("categoryCount");
    dom.itemList = document.getElementById("itemList");
    dom.itemCount = document.getElementById("itemCount");
    dom.activeCategoryTitle = document.getElementById("activeCategoryTitle");
    dom.activeCategoryMeta = document.getElementById("activeCategoryMeta");
    dom.editCategoryBtn = document.getElementById("editCategoryBtn");
    dom.categoryAnalyticsList = document.getElementById("categoryAnalyticsList");
    dom.purchasedItemsList = document.getElementById("purchasedItemsList");
    dom.upcomingItemsList = document.getElementById("upcomingItemsList");
    dom.exportJsonBtn = document.getElementById("exportJsonBtn");
    dom.exportCsvBtn = document.getElementById("exportCsvBtn");
    dom.exportPdfBtn = document.getElementById("exportPdfBtn");
    dom.categoryProgressChart = document.getElementById("categoryProgressChart");
    dom.savingsDistributionChart = document.getElementById("savingsDistributionChart");
    dom.completionStatisticsChart = document.getElementById("completionStatisticsChart");
    dom.monthlySavingsTrendChart = document.getElementById("monthlySavingsTrendChart");
    dom.modalOverlay = document.getElementById("modalOverlay");
    dom.modalTitle = document.getElementById("modalTitle");
    dom.modalMessage = document.getElementById("modalMessage");
    dom.modalInputWrap = document.getElementById("modalInputWrap");
    dom.modalInputLabel = document.getElementById("modalInputLabel");
    dom.modalInput = document.getElementById("modalInput");
    dom.modalCloseBtn = document.getElementById("modalCloseBtn");
    dom.modalCancelBtn = document.getElementById("modalCancelBtn");
    dom.modalConfirmBtn = document.getElementById("modalConfirmBtn");
  }

  function bindEvents() {
    dom.categoryForm.addEventListener("submit", handleCategorySubmit);
    dom.itemForm.addEventListener("submit", handleItemSubmit);
    dom.searchInput.addEventListener("input", handleSearch);
    dom.statusFilter.addEventListener("change", handleStatusFilter);
    dom.categoryFilter.addEventListener("change", handleCategoryFilter);
    dom.editCategoryBtn.addEventListener("click", handleEditActiveCategory);
    dom.exportJsonBtn.addEventListener("click", exportJson);
    dom.exportCsvBtn.addEventListener("click", exportCsv);
    dom.exportPdfBtn.addEventListener("click", exportPdf);
    dom.modalCloseBtn.addEventListener("click", () => closeModal(false));
    dom.modalCancelBtn.addEventListener("click", () => closeModal(false));
    dom.modalConfirmBtn.addEventListener("click", handleModalConfirm);
    dom.modalOverlay.addEventListener("click", (event) => {
      if (event.target === dom.modalOverlay) {
        closeModal(false);
      }
    });
    dom.modalInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        handleModalConfirm();
      }
      if (event.key === "Escape") {
        closeModal(false);
      }
    });
  }

  function loadState() {
    const rawState = localStorage.getItem(STORAGE_KEY);
    const backupState = readWindowNameState();

    if (!rawState && !backupState) {
      seedStarterData();
      return;
    }

    try {
      const parsed = JSON.parse(rawState || backupState || "{}");
      state.categories = Array.isArray(parsed.categories) ? parsed.categories : [];
      state.items = Array.isArray(parsed.items) ? parsed.items : [];
      state.activeCategoryId = parsed.activeCategoryId || null;
    } catch (error) {
      console.warn("PurchaseX storage recovery failed, loading starter data.", error);
      seedStarterData();
    }
  }

  function seedStarterData() {
    const roomCategoryId = createId("cat");
    const travelCategoryId = createId("cat");
    const now = new Date().toISOString();

    state.categories = [
      {
        id: roomCategoryId,
        name: "Room Renovation",
        description: "Plan upgrades and furnishings for the room refresh.",
        icon: "🏠",
        createdAt: now,
      },
      {
        id: travelCategoryId,
        name: "Travel Plan",
        description: "Track savings for the next premium trip.",
        icon: "✈️",
        createdAt: now,
      },
    ];

    state.items = [
      {
        id: createId("item"),
        categoryId: roomCategoryId,
        name: "Bed",
        targetAmount: 50000,
        savedAmount: 20000,
        purchased: false,
        purchaseDate: "",
        notes: "King-size wooden frame with storage.",
        createdAt: now,
        updatedAt: now,
        savingsHistory: [{ date: now, amount: 20000 }],
      },
      {
        id: createId("item"),
        categoryId: travelCategoryId,
        name: "Flight Tickets",
        targetAmount: 30000,
        savedAmount: 12000,
        purchased: false,
        purchaseDate: "",
        notes: "International holiday savings target.",
        createdAt: now,
        updatedAt: now,
        savingsHistory: [{ date: now, amount: 12000 }],
      },
    ];

    state.activeCategoryId = roomCategoryId;
  }

  function saveState() {
    const serializedState = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, serializedState);
    window.name = `${WINDOW_NAME_KEY}${serializedState}`;
  }

  function renderAll() {
    updateFilters();
    renderDashboardStats();
    renderCategories();
    renderActiveCategory();
    renderCategoryAnalytics();
    renderPurchasedItems();
    renderUpcomingItems();
    renderCharts();
  }

  function updateFilters() {
    dom.categoryFilter.innerHTML = '<option value="all">All Categories</option>';

    state.categories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category.id;
      option.textContent = category.name;
      if (option.value === state.categoryFilter) {
        option.selected = true;
      }
      dom.categoryFilter.appendChild(option);
    });

    dom.statusFilter.value = state.statusFilter;
  }

  function renderDashboardStats() {
    const metrics = computeGlobalMetrics();

    const cards = [
      { label: "Total Categories", value: metrics.totalCategories },
      { label: "Total Items", value: metrics.totalItems },
      { label: "Completed Items", value: metrics.completedItems },
      { label: "Pending Items", value: metrics.pendingItems },
      { label: "Total Planned Cost", value: formatCurrency(metrics.totalPlannedCost) },
      { label: "Total Saved", value: formatCurrency(metrics.totalSaved) },
      { label: "Overall Completion %", value: `${metrics.overallCompletion.toFixed(0)}%` },
    ];

    dom.statsGrid.innerHTML = cards
      .map(
        (card) => `
          <article class="stat-card">
            <p>${card.label}</p>
            <strong>${card.value}</strong>
          </article>
        `,
      )
      .join("");
  }

  function renderCategories() {
    dom.categoryCount.textContent = `${state.categories.length} total`;

    if (!state.categories.length) {
      dom.categoryList.innerHTML = emptyState("No categories yet. Create the first category to start planning.");
      return;
    }

    dom.categoryList.innerHTML = state.categories
      .map((category) => {
        const metrics = computeCategoryMetrics(category.id);
        const activeClass = category.id === state.activeCategoryId ? "active" : "";
        return `
          <article class="category-card ${activeClass}" data-category-id="${category.id}">
            <div class="category-card-head">
              <div>
                <h4>${escapeHtml(category.icon || "•")} ${escapeHtml(category.name)}</h4>
                <p class="mini-copy">${escapeHtml(category.description || "No description added.")}</p>
              </div>
              <span class="badge gold">${metrics.completion.toFixed(0)}%</span>
            </div>
            <div class="pill-row">
              <span class="pill">Items: ${metrics.totalItems}</span>
              <span class="pill">Saved: ${formatCurrency(metrics.totalSaved)}</span>
              <span class="pill">Remaining: ${formatCurrency(metrics.remainingAmount)}</span>
            </div>
            <div class="progress-shell"><div class="progress-bar" style="width:${metrics.completion}%"></div></div>
            <div class="progress-copy">
              <span>Created ${formatDate(category.createdAt)}</span>
              <span>${metrics.completedItems} completed</span>
            </div>
            <div class="action-pills">
              <button class="btn btn-ghost" type="button" data-action="select-category" data-id="${category.id}">Open</button>
              <button class="btn btn-ghost" type="button" data-action="edit-category" data-id="${category.id}">Edit</button>
              <button class="btn btn-ghost" type="button" data-action="delete-category" data-id="${category.id}">Delete</button>
            </div>
          </article>
        `;
      })
      .join("");

    dom.categoryList.querySelectorAll("[data-action]").forEach((button) => {
      button.addEventListener("click", handleCategoryAction);
    });
  }

  function renderActiveCategory() {
    const activeCategory = getActiveCategory();

    if (!activeCategory) {
      dom.activeCategoryTitle.textContent = "Select a category";
      dom.activeCategoryMeta.innerHTML = "";
      dom.itemCount.textContent = "0 items";
      dom.itemList.innerHTML = emptyState("Choose a category on the left to manage items.");
      return;
    }

    dom.activeCategoryTitle.textContent = `${activeCategory.icon || "•"} ${activeCategory.name}`;

    const metrics = computeCategoryMetrics(activeCategory.id);
    dom.activeCategoryMeta.innerHTML = `
      <span class="pill">${escapeHtml(activeCategory.description || "No description yet.")}</span>
      <span class="pill">Created ${formatDate(activeCategory.createdAt)}</span>
      <span class="pill">Planned ${formatCurrency(metrics.totalPlannedCost)}</span>
      <span class="pill">Saved ${formatCurrency(metrics.totalSaved)}</span>
      <span class="pill">Completion ${metrics.completion.toFixed(0)}%</span>
    `;

    const items = getFilteredItems().filter((item) => item.categoryId === activeCategory.id);
    dom.itemCount.textContent = `${items.length} items`;

    if (!items.length) {
      dom.itemList.innerHTML = emptyState("No items in this category yet. Add one using the form above.");
      return;
    }

    dom.itemList.innerHTML = items
      .map((item) => {
        const itemProgress = getItemProgress(item);
        const remaining = Math.max(item.targetAmount - item.savedAmount, 0);
        return `
          <article class="item-card" data-item-id="${item.id}">
            <div class="item-card-head">
              <div>
                <h4>${escapeHtml(item.name)}</h4>
                <p class="item-meta">${escapeHtml(item.notes || "No notes added.")}</p>
              </div>
              <span class="badge ${item.purchased ? "good" : itemProgress >= 100 ? "gold" : "bad"}">${item.purchased ? "Purchased" : itemProgress >= 100 ? "Ready" : "In progress"}</span>
            </div>
            <div class="pill-row">
              <span class="pill">Target ${formatCurrency(item.targetAmount)}</span>
              <span class="pill">Saved ${formatCurrency(item.savedAmount)}</span>
              <span class="pill">Remaining ${formatCurrency(remaining)}</span>
              <span class="pill">${itemProgress.toFixed(0)}%</span>
            </div>
            <div class="progress-shell"><div class="progress-bar" style="width:${Math.min(itemProgress, 100)}%"></div></div>
            <div class="progress-copy">
              <span>Status: ${item.purchased ? "Purchased" : "Not purchased"}</span>
              <span>${item.purchaseDate ? `Purchase ${formatDate(item.purchaseDate)}` : `Updated ${formatDate(item.updatedAt)}`}</span>
            </div>
            <div class="action-pills">
              <button class="btn btn-ghost" type="button" data-action="toggle-purchased" data-id="${item.id}">${item.purchased ? "Unmark Purchased" : "Mark Purchased"}</button>
              <button class="btn btn-ghost" type="button" data-action="add-savings" data-id="${item.id}">Add Savings</button>
              <button class="btn btn-ghost" type="button" data-action="edit-savings" data-id="${item.id}">Edit Savings</button>
              <button class="btn btn-ghost" type="button" data-action="remove-savings" data-id="${item.id}">Remove Savings</button>
              <button class="btn btn-ghost" type="button" data-action="reset-progress" data-id="${item.id}">Reset Progress</button>
              <button class="btn btn-ghost" type="button" data-action="edit-item" data-id="${item.id}">Edit</button>
              <button class="btn btn-ghost" type="button" data-action="delete-item" data-id="${item.id}">Delete</button>
            </div>
          </article>
        `;
      })
      .join("");

    dom.itemList.querySelectorAll("[data-action]").forEach((button) => {
      button.addEventListener("click", handleItemAction);
    });
  }

  function renderCategoryAnalytics() {
    if (!state.categories.length) {
      dom.categoryAnalyticsList.innerHTML = emptyState("Category analytics will appear once categories are added.");
      return;
    }

    dom.categoryAnalyticsList.innerHTML = state.categories
      .map((category) => {
        const metrics = computeCategoryMetrics(category.id);
        return `
          <article class="analytics-card">
            <div class="analytics-card-head">
              <div>
                <h4>${escapeHtml(category.name)}</h4>
                <p class="analytics-copy">${escapeHtml(category.description || "No description added.")}</p>
              </div>
              <span class="badge gold">${metrics.completion.toFixed(0)}%</span>
            </div>
            <div class="pill-row">
              <span class="pill">Planned ${formatCurrency(metrics.totalPlannedCost)}</span>
              <span class="pill">Saved ${formatCurrency(metrics.totalSaved)}</span>
              <span class="pill">Remaining ${formatCurrency(metrics.remainingAmount)}</span>
            </div>
            <div class="progress-shell"><div class="progress-bar" style="width:${metrics.completion}%"></div></div>
            <div class="progress-copy">
              <span>${metrics.completedItems} completed</span>
              <span>${metrics.pendingItems} remaining</span>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderPurchasedItems() {
    const purchasedItems = getFilteredItems().filter((item) => item.purchased);

    if (!purchasedItems.length) {
      dom.purchasedItemsList.innerHTML = emptyState("No purchased items yet.");
      return;
    }

    dom.purchasedItemsList.innerHTML = purchasedItems
      .map((item) => {
        const category = getCategoryById(item.categoryId);
        return `
          <article class="report-tile">
            <div class="report-tile-head">
              <div>
                <h4>${escapeHtml(item.name)}</h4>
                <p class="report-copy">${escapeHtml(category ? category.name : "Unassigned")}</p>
              </div>
              <span class="badge good">Purchased</span>
            </div>
            <div class="pill-row">
              <span class="pill">Amount ${formatCurrency(item.savedAmount)}</span>
              <span class="pill">Purchase Date ${item.purchaseDate ? formatDate(item.purchaseDate) : "N/A"}</span>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderUpcomingItems() {
    const upcomingItems = getFilteredItems()
      .filter((item) => !item.purchased)
      .sort((left, right) => getItemProgress(right) - getItemProgress(left))
      .slice(0, 6);

    if (!upcomingItems.length) {
      dom.upcomingItemsList.innerHTML = emptyState("Upcoming items will appear here as savings progress is tracked.");
      return;
    }

    dom.upcomingItemsList.innerHTML = upcomingItems
      .map((item) => {
        const category = getCategoryById(item.categoryId);
        const remaining = Math.max(item.targetAmount - item.savedAmount, 0);
        return `
          <article class="report-tile">
            <div class="report-tile-head">
              <div>
                <h4>${escapeHtml(item.name)}</h4>
                <p class="report-copy">${escapeHtml(category ? category.name : "Unassigned")}</p>
              </div>
              <span class="badge gold">${getItemProgress(item).toFixed(0)}%</span>
            </div>
            <div class="pill-row">
              <span class="pill">Remaining ${formatCurrency(remaining)}</span>
              <span class="pill">Target ${formatCurrency(item.targetAmount)}</span>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderCharts() {
    if (typeof Chart === "undefined") {
      return;
    }

    const categoryLabels = state.categories.map((category) => category.name);
    const categoryCompletion = state.categories.map((category) => computeCategoryMetrics(category.id).completion);
    const metrics = computeGlobalMetrics();
    const savingsTrend = buildSavingsTrend();

    destroyChart("categoryProgressChart");
    destroyChart("savingsDistributionChart");
    destroyChart("completionStatisticsChart");
    destroyChart("monthlySavingsTrendChart");

    charts.categoryProgressChart = new Chart(dom.categoryProgressChart, {
      type: "bar",
      data: {
        labels: categoryLabels.length ? categoryLabels : ["No data"],
        datasets: [
          {
            label: "Completion %",
            data: categoryLabels.length ? categoryCompletion : [0],
            backgroundColor: "rgba(215, 181, 109, 0.8)",
            borderColor: "rgba(243, 205, 130, 1)",
            borderWidth: 1,
            borderRadius: 12,
          },
        ],
      },
      options: buildChartOptions({
        scales: {
          y: { beginAtZero: true, max: 100, ticks: { color: "#b1b6c4" } },
          x: { ticks: { color: "#b1b6c4" } },
        },
      }),
    });

    charts.savingsDistributionChart = new Chart(dom.savingsDistributionChart, {
      type: "doughnut",
      data: {
        labels: ["Saved", "Remaining"],
        datasets: [
          {
            data: [metrics.totalSaved, metrics.remainingAmount],
            backgroundColor: ["rgba(110, 211, 163, 0.8)", "rgba(215, 181, 109, 0.8)"],
            borderWidth: 0,
          },
        ],
      },
      options: buildChartOptions({
        cutout: "68%",
      }),
    });

    charts.completionStatisticsChart = new Chart(dom.completionStatisticsChart, {
      type: "bar",
      data: {
        labels: ["Completed Categories", "Completed Items", "Pending Items", "Purchased Items"],
        datasets: [
          {
            label: "Count",
            data: [metrics.completedCategories, metrics.completedItems, metrics.pendingItems, metrics.purchasedItems],
            backgroundColor: ["rgba(215, 181, 109, 0.75)", "rgba(110, 211, 163, 0.75)", "rgba(255, 143, 143, 0.75)", "rgba(243, 205, 130, 0.75)"],
            borderRadius: 12,
          },
        ],
      },
      options: buildChartOptions({
        scales: {
          y: { beginAtZero: true, ticks: { color: "#b1b6c4" } },
          x: { ticks: { color: "#b1b6c4" } },
        },
      }),
    });

    charts.monthlySavingsTrendChart = new Chart(dom.monthlySavingsTrendChart, {
      type: "line",
      data: {
        labels: savingsTrend.labels.length ? savingsTrend.labels : ["No data"],
        datasets: [
          {
            label: "Savings Activity",
            data: savingsTrend.values.length ? savingsTrend.values : [0],
            fill: true,
            borderColor: "rgba(243, 205, 130, 1)",
            backgroundColor: "rgba(215, 181, 109, 0.14)",
            tension: 0.35,
          },
        ],
      },
      options: buildChartOptions({
        scales: {
          y: { beginAtZero: true, ticks: { color: "#b1b6c4" } },
          x: { ticks: { color: "#b1b6c4" } },
        },
      }),
    });
  }

  function buildChartOptions(overrides = {}) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: "#f5f2ea" },
        },
      },
      ...overrides,
    };
  }

  function destroyChart(chartKey) {
    if (charts[chartKey]) {
      charts[chartKey].destroy();
      charts[chartKey] = null;
    }
  }

  function getFilteredItems() {
    let items = [...state.items];

    if (state.searchQuery) {
      const query = state.searchQuery.toLowerCase();
      items = items.filter((item) => {
        const category = getCategoryById(item.categoryId);
        return [item.name, item.notes, category ? category.name : "", category ? category.description : ""].some((field) => field && field.toLowerCase().includes(query));
      });
    }

    if (state.statusFilter !== "all") {
      items = items.filter((item) => {
        if (state.statusFilter === "completed") {
          return getItemProgress(item) >= 100;
        }
        if (state.statusFilter === "pending") {
          return getItemProgress(item) < 100;
        }
        if (state.statusFilter === "purchased") {
          return item.purchased;
        }
        if (state.statusFilter === "not-purchased") {
          return !item.purchased;
        }
        return true;
      });
    }

    if (state.categoryFilter !== "all") {
      items = items.filter((item) => item.categoryId === state.categoryFilter);
    }

    return items;
  }

  function computeGlobalMetrics() {
    const totalCategories = state.categories.length;
    const totalItems = state.items.length;
    const totalPlannedCost = state.items.reduce((sum, item) => sum + Number(item.targetAmount || 0), 0);
    const totalSaved = state.items.reduce((sum, item) => sum + Number(item.savedAmount || 0), 0);
    const remainingAmount = Math.max(totalPlannedCost - totalSaved, 0);
    const completedItems = state.items.filter((item) => getItemProgress(item) >= 100).length;
    const purchasedItems = state.items.filter((item) => item.purchased).length;
    const pendingItems = Math.max(totalItems - completedItems, 0);
    const completedCategories = state.categories.filter((category) => computeCategoryMetrics(category.id).completion >= 100).length;
    const overallCompletion = totalPlannedCost > 0 ? (totalSaved / totalPlannedCost) * 100 : 0;

    return {
      totalCategories,
      totalItems,
      completedItems,
      pendingItems,
      purchasedItems,
      totalPlannedCost,
      totalSaved,
      remainingAmount,
      completedCategories,
      overallCompletion,
    };
  }

  function computeCategoryMetrics(categoryId) {
    const categoryItems = state.items.filter((item) => item.categoryId === categoryId);
    const totalItems = categoryItems.length;
    const totalPlannedCost = categoryItems.reduce((sum, item) => sum + Number(item.targetAmount || 0), 0);
    const totalSaved = categoryItems.reduce((sum, item) => sum + Number(item.savedAmount || 0), 0);
    const remainingAmount = Math.max(totalPlannedCost - totalSaved, 0);
    const completedItems = categoryItems.filter((item) => getItemProgress(item) >= 100).length;
    const pendingItems = Math.max(totalItems - completedItems, 0);
    const completion = totalPlannedCost > 0 ? (totalSaved / totalPlannedCost) * 100 : 0;

    return {
      totalItems,
      totalPlannedCost,
      totalSaved,
      remainingAmount,
      completedItems,
      pendingItems,
      completion,
    };
  }

  function buildSavingsTrend() {
    const byMonth = new Map();

    state.items.forEach((item) => {
      (item.savingsHistory || []).forEach((entry) => {
        const label = monthLabel(entry.date);
        byMonth.set(label, (byMonth.get(label) || 0) + Number(entry.amount || 0));
      });
    });

    const sortedEntries = [...byMonth.entries()].sort((left, right) => monthSortValue(left[0]) - monthSortValue(right[0]));

    return {
      labels: sortedEntries.map(([label]) => label),
      values: sortedEntries.map(([, value]) => value),
    };
  }

  function handleCategorySubmit(event) {
    event.preventDefault();
    const formData = new FormData(dom.categoryForm);
    const name = String(formData.get("name") || "").trim();
    const description = String(formData.get("description") || "").trim();
    const icon = String(formData.get("icon") || "").trim();

    if (!name) {
      return;
    }

    const category = {
      id: createId("cat"),
      name,
      description,
      icon,
      createdAt: new Date().toISOString(),
    };

    state.categories.unshift(category);
    state.activeCategoryId = category.id;
    dom.categoryForm.reset();
    saveState();
    renderAll();
  }

  function handleItemSubmit(event) {
    event.preventDefault();

    const activeCategory = getActiveCategory();
    if (!activeCategory) {
      alert("Create or select a category before adding items.");
      return;
    }

    const formData = new FormData(dom.itemForm);
    const name = String(formData.get("name") || "").trim();
    const targetAmount = Number(formData.get("targetAmount") || 0);
    const savedAmount = Math.max(0, Number(formData.get("savedAmount") || 0));
    const notes = String(formData.get("notes") || "").trim();

    if (!name || targetAmount <= 0) {
      return;
    }

    const now = new Date().toISOString();
    const purchased = savedAmount >= targetAmount;

    state.items.unshift({
      id: createId("item"),
      categoryId: activeCategory.id,
      name,
      targetAmount,
      savedAmount: purchased ? targetAmount : savedAmount,
      purchased,
      purchaseDate: purchased ? now : "",
      notes,
      createdAt: now,
      updatedAt: now,
      savingsHistory: savedAmount > 0 ? [{ date: now, amount: savedAmount }] : [],
    });

    dom.itemForm.reset();
    saveState();
    renderAll();
  }

  function handleSearch(event) {
    state.searchQuery = event.target.value.trim();
    renderActiveCategory();
    renderPurchasedItems();
    renderUpcomingItems();
  }

  function handleStatusFilter(event) {
    state.statusFilter = event.target.value;
    renderActiveCategory();
    renderPurchasedItems();
    renderUpcomingItems();
    renderDashboardStats();
    renderCharts();
    saveState();
  }

  function handleCategoryFilter(event) {
    state.categoryFilter = event.target.value;
    renderActiveCategory();
    renderPurchasedItems();
    renderUpcomingItems();
    renderCharts();
    saveState();
  }

  async function handleCategoryAction(event) {
    const action = event.currentTarget.dataset.action;
    const categoryId = event.currentTarget.dataset.id;

    if (action === "select-category") {
      state.activeCategoryId = categoryId;
      saveState();
      renderAll();
      return;
    }

    if (action === "edit-category") {
      await editCategory(categoryId);
      return;
    }

    if (action === "delete-category") {
      await deleteCategory(categoryId);
    }
  }

  async function handleItemAction(event) {
    const action = event.currentTarget.dataset.action;
    const itemId = event.currentTarget.dataset.id;

    if (action === "toggle-purchased") {
      togglePurchased(itemId);
      return;
    }
    if (action === "add-savings") {
      await adjustSavings(itemId, "add");
      return;
    }
    if (action === "edit-savings") {
      await adjustSavings(itemId, "edit");
      return;
    }
    if (action === "remove-savings") {
      await adjustSavings(itemId, "remove");
      return;
    }
    if (action === "reset-progress") {
      await resetProgress(itemId);
      return;
    }
    if (action === "edit-item") {
      await editItem(itemId);
      return;
    }
    if (action === "delete-item") {
      await deleteItem(itemId);
    }
  }

  function handleEditActiveCategory() {
    const activeCategory = getActiveCategory();
    if (!activeCategory) {
      alert("Select a category first.");
      return;
    }
    editCategory(activeCategory.id);
  }

  async function editCategory(categoryId) {
    const category = getCategoryById(categoryId);
    if (!category) {
      return;
    }

    const nextName = await promptModal({
      title: "Edit Category",
      message: "Update the category details below.",
      inputLabel: "Category name",
      defaultValue: category.name,
      confirmText: "Save Changes",
    });
    if (nextName === null) {
      return;
    }

    const nextDescription = await promptModal({
      title: "Edit Category",
      message: "Update the category description.",
      inputLabel: "Category description",
      defaultValue: category.description || "",
      confirmText: "Save Changes",
    });
    if (nextDescription === null) {
      return;
    }

    const nextIcon = await promptModal({
      title: "Edit Category",
      message: "Update the optional category icon.",
      inputLabel: "Category icon",
      defaultValue: category.icon || "",
      confirmText: "Save Changes",
    });
    if (nextIcon === null) {
      return;
    }

    category.name = nextName.trim() || category.name;
    category.description = String(nextDescription || "").trim();
    category.icon = String(nextIcon || "").trim();

    saveState();
    renderAll();
  }

  async function deleteCategory(categoryId) {
    const category = getCategoryById(categoryId);
    if (!category) {
      return;
    }

    const confirmed = await openConfirmModal({
      title: "Delete Category",
      message: `Delete category "${category.name}" and all of its items? This cannot be undone.`,
      confirmText: "Delete Category",
    });

    if (!confirmed) {
      return;
    }

    state.categories = state.categories.filter((entry) => entry.id !== categoryId);
    state.items = state.items.filter((item) => item.categoryId !== categoryId);

    if (state.activeCategoryId === categoryId) {
      state.activeCategoryId = state.categories[0] ? state.categories[0].id : null;
    }

    saveState();
    renderAll();
  }

  async function editItem(itemId) {
    const item = getItemById(itemId);
    if (!item) {
      return;
    }

    const nextName = await promptModal({
      title: "Edit Item",
      message: "Update the item name.",
      inputLabel: "Item name",
      defaultValue: item.name,
      confirmText: "Save Changes",
    });
    if (nextName === null) {
      return;
    }

    const nextTarget = await promptModal({
      title: "Edit Item",
      message: "Update the target amount.",
      inputLabel: "Target amount",
      inputType: "number",
      defaultValue: String(item.targetAmount),
      confirmText: "Save Changes",
    });
    if (nextTarget === null) {
      return;
    }

    const nextNotes = await promptModal({
      title: "Edit Item",
      message: "Update the notes for this item.",
      inputLabel: "Notes",
      defaultValue: item.notes || "",
      confirmText: "Save Changes",
    });
    if (nextNotes === null) {
      return;
    }

    item.name = nextName.trim() || item.name;
    item.targetAmount = Math.max(1, Number(nextTarget) || item.targetAmount);
    item.notes = String(nextNotes || "").trim();
    item.updatedAt = new Date().toISOString();

    if (item.savedAmount >= item.targetAmount) {
      item.purchased = true;
      item.purchaseDate = item.purchaseDate || item.updatedAt;
      item.savedAmount = item.targetAmount;
    }

    saveState();
    renderAll();
  }

  async function deleteItem(itemId) {
    const item = getItemById(itemId);
    if (!item) {
      return;
    }

    const confirmed = await openConfirmModal({
      title: "Delete Item",
      message: `Delete item "${item.name}"? This cannot be undone.`,
      confirmText: "Delete Item",
    });

    if (!confirmed) {
      return;
    }

    state.items = state.items.filter((entry) => entry.id !== itemId);
    saveState();
    renderAll();
  }

  async function togglePurchased(itemId) {
    const item = getItemById(itemId);
    if (!item) {
      return;
    }

    item.purchased = !item.purchased;
    item.updatedAt = new Date().toISOString();

    if (item.purchased) {
      item.savedAmount = item.targetAmount;
      item.purchaseDate = item.purchaseDate || item.updatedAt;
    } else {
      item.purchaseDate = "";
    }

    saveState();
    renderAll();
  }

  async function adjustSavings(itemId, mode) {
    const item = getItemById(itemId);
    if (!item) {
      return;
    }

    let nextSavedAmount = item.savedAmount;

    if (mode === "add") {
      const additionValue = await promptModal({
        title: "Add Savings",
        message: `Add savings to ${item.name}.`,
        inputLabel: "Amount to add",
        inputType: "number",
        defaultValue: "0",
        confirmText: "Add Amount",
      });
      if (additionValue === null) {
        return;
      }
      const addition = Number(additionValue || 0);
      if (addition <= 0) {
        return;
      }
      nextSavedAmount = item.savedAmount + addition;
      addSavingsHistory(item, addition);
    }

    if (mode === "edit") {
      const editedValueText = await promptModal({
        title: "Edit Savings",
        message: `Set the saved amount for ${item.name}.`,
        inputLabel: "Saved amount",
        inputType: "number",
        defaultValue: String(item.savedAmount),
        confirmText: "Save Amount",
      });
      if (editedValueText === null) {
        return;
      }
      const editedValue = Number(editedValueText || item.savedAmount);
      if (editedValue < 0) {
        return;
      }
      const difference = editedValue - item.savedAmount;
      if (difference !== 0) {
        addSavingsHistory(item, difference);
      }
      nextSavedAmount = editedValue;
    }

    if (mode === "remove") {
      const removalValue = await promptModal({
        title: "Remove Savings",
        message: `Remove savings from ${item.name}.`,
        inputLabel: "Amount to remove",
        inputType: "number",
        defaultValue: "0",
        confirmText: "Remove Amount",
      });
      if (removalValue === null) {
        return;
      }
      const removal = Number(removalValue || 0);
      if (removal <= 0) {
        return;
      }
      nextSavedAmount = Math.max(0, item.savedAmount - removal);
      addSavingsHistory(item, -removal);
    }

    item.savedAmount = nextSavedAmount;
    item.purchased = item.savedAmount >= item.targetAmount;
    item.purchaseDate = item.purchased ? item.purchaseDate || new Date().toISOString() : "";
    item.updatedAt = new Date().toISOString();

    saveState();
    renderAll();
  }

  async function resetProgress(itemId) {
    const item = getItemById(itemId);
    if (!item) {
      return;
    }

    const confirmed = await openConfirmModal({
      title: "Reset Progress",
      message: `Reset all savings for "${item.name}" back to zero?`,
      confirmText: "Reset Progress",
    });

    if (!confirmed) {
      return;
    }

    addSavingsHistory(item, -item.savedAmount);
    item.savedAmount = 0;
    item.purchased = false;
    item.purchaseDate = "";
    item.updatedAt = new Date().toISOString();

    saveState();
    renderAll();
  }

  function addSavingsHistory(item, amount) {
    if (!Array.isArray(item.savingsHistory)) {
      item.savingsHistory = [];
    }

    item.savingsHistory.push({
      date: new Date().toISOString(),
      amount,
    });
  }

  function exportJson() {
    const payload = JSON.stringify(state, null, 2);
    downloadFile(`PurchaseX-${timestamp()}.json`, payload, "application/json");
  }

  function exportCsv() {
    const rows = [
      ["Category", "Item", "Target Amount", "Saved Amount", "Remaining Amount", "Purchased", "Purchase Date", "Notes"],
      ...state.items.map((item) => {
        const category = getCategoryById(item.categoryId);
        return [
          csvCell(category ? category.name : ""),
          csvCell(item.name),
          item.targetAmount,
          item.savedAmount,
          Math.max(item.targetAmount - item.savedAmount, 0),
          item.purchased ? "Yes" : "No",
          csvCell(item.purchaseDate ? formatDate(item.purchaseDate) : ""),
          csvCell(item.notes || ""),
        ].join(",");
      }),
    ];

    downloadFile(`PurchaseX-${timestamp()}.csv`, rows.join("\n"), "text/csv");
  }

  function exportPdf() {
    window.print();
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  }

  function getActiveCategory() {
    return getCategoryById(state.activeCategoryId) || null;
  }

  function getCategoryById(categoryId) {
    return state.categories.find((category) => category.id === categoryId) || null;
  }

  function getItemById(itemId) {
    return state.items.find((item) => item.id === itemId) || null;
  }

  function getItemProgress(item) {
    const targetAmount = Number(item.targetAmount || 0);
    if (targetAmount <= 0) {
      return 0;
    }

    return Math.min((Number(item.savedAmount || 0) / targetAmount) * 100, 100);
  }

  function formatCurrency(amount) {
    return currencyFormatter.format(Number(amount || 0));
  }

  function formatDate(value) {
    if (!value) {
      return "N/A";
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "N/A";
    }

    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function monthLabel(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "Unknown";
    }

    return date.toLocaleDateString("en-GB", {
      month: "short",
      year: "numeric",
    });
  }

  function monthSortValue(label) {
    const [monthName, yearText] = label.split(" ");
    const monthIndex = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].indexOf(monthName);
    return Number(yearText || 0) * 12 + Math.max(monthIndex, 0);
  }

  function timestamp() {
    return new Date().toISOString().replace(/[:.]/g, "-");
  }

  function csvCell(value) {
    const text = String(value ?? "");
    return `"${text.replace(/"/g, '""')}"`;
  }

  function createId(prefix) {
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
  }

  function readWindowNameState() {
    if (typeof window.name !== "string" || !window.name.startsWith(WINDOW_NAME_KEY)) {
      return "";
    }

    return window.name.slice(WINDOW_NAME_KEY.length);
  }

  function promptModal({ title, message, inputLabel, inputType = "text", defaultValue = "", confirmText = "Confirm" }) {
    return new Promise((resolve) => {
      modalState.resolver = resolve;
      dom.modalTitle.textContent = title;
      dom.modalMessage.textContent = message;
      dom.modalInputLabel.textContent = inputLabel;
      dom.modalInput.type = inputType;
      dom.modalInput.value = defaultValue;
      dom.modalConfirmBtn.textContent = confirmText;
      dom.modalInputWrap.classList.remove("hidden");
      dom.modalOverlay.classList.remove("hidden");
      dom.modalOverlay.setAttribute("aria-hidden", "false");
      window.setTimeout(() => dom.modalInput.focus(), 0);
    });
  }

  function openConfirmModal({ title, message, confirmText = "Confirm" }) {
    return new Promise((resolve) => {
      modalState.resolver = resolve;
      dom.modalTitle.textContent = title;
      dom.modalMessage.textContent = message;
      dom.modalInputWrap.classList.add("hidden");
      dom.modalConfirmBtn.textContent = confirmText;
      dom.modalOverlay.classList.remove("hidden");
      dom.modalOverlay.setAttribute("aria-hidden", "false");
      window.setTimeout(() => dom.modalCloseBtn.focus(), 0);
    });
  }

  function handleModalConfirm() {
    if (modalState.resolver) {
      const value = dom.modalInputWrap.classList.contains("hidden") ? true : dom.modalInput.value;
      modalState.resolver(value);
      modalState.resolver = null;
    }
    closeModal();
  }

  function closeModal(result = null) {
    if (modalState.resolver) {
      modalState.resolver(result);
      modalState.resolver = null;
    }
    dom.modalOverlay.classList.add("hidden");
    dom.modalOverlay.setAttribute("aria-hidden", "true");
  }

  function emptyState(message) {
    return `<div class="empty-state">${escapeHtml(message)}</div>`;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
})();