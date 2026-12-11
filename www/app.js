(() => {
  const STORAGE_KEY = "harclik.appState.v1";
  const DAY_MS = 24 * 60 * 60 * 1000;
  const capacitor = window.Capacitor;
  const nativePlatform = Boolean(capacitor?.isNativePlatform?.());
  const toast = document.createElement("div");
  toast.id = "app-notice";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  Object.assign(toast.style, {
    position: "fixed",
    zIndex: "200",
    top: "max(16px, env(safe-area-inset-top))",
    left: "50%",
    transform: "translateX(-50%)",
    maxWidth: "calc(100vw - 32px)",
    padding: "10px 16px",
    borderRadius: "12px",
    background: "#181E2C",
    border: "1px solid #39445C",
    color: "#F4F5F7",
    font: '500 13px "Plus Jakarta Sans", sans-serif',
    boxShadow: "0 8px 24px rgb(0 0 0 / .35)",
    display: "none",
  });
  document.body.append(toast);

  let toastTimer;
  let state;
  let selectedDebtId = null;
  let editingItem = null;
  let pendingFixedPaidId = null;
  let pendingHistoryDeleteId = null;
  let pendingFixedDeleteId = null;
  let initialized = false;
  let Preferences = null;
  let AppLauncher = null;

  const showMessage = (message, error = false) => {
    toast.textContent = message;
    toast.style.borderColor = error ? "#FF4D4D" : "#4D6BFE";
    toast.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.style.display = "none";
    }, 4200);
  };

  if (nativePlatform && capacitor?.registerPlugin) {
    if (capacitor.isPluginAvailable?.("Preferences")) {
      Preferences = capacitor.registerPlugin("Preferences");
    } else {
      showMessage("Yerel depolama eklentisi kullanılamıyor; bu oturumda yerel yedek kullanılacak.", true);
    }
  }
  if (nativePlatform) {
    AppLauncher = capacitor?.Plugins?.AppLauncher ?? null;
  }

  const storage = {
    async get(key) {
      if (Preferences) return (await Preferences.get({ key })).value;
      return localStorage.getItem(key);
    },
    async set(key, value) {
      if (Preferences) {
        await Preferences.set({ key, value });
        return;
      }
      localStorage.setItem(key, value);
    },
  };

  const id = (prefix) => `${prefix}-${crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;

  const parseMoney = (value) => {
    let text = String(value ?? "").replace(/[^\d.,-]/g, "");
    if (!text) return 0;
    if (text.includes(",") && text.includes(".")) {
      text = text.lastIndexOf(",") > text.lastIndexOf(".")
        ? text.replace(/\./g, "").replace(",", ".")
        : text.replace(/,/g, "");
    } else if (text.includes(",")) {
      const lastGroup = text.split(",").at(-1);
      text = lastGroup.length <= 2 ? text.replace(",", ".") : text.replace(/,/g, "");
    } else if (text.includes(".")) {
      const lastGroup = text.split(".").at(-1);
      if (lastGroup.length === 3 && text.split(".").length > 1) text = text.replace(/\./g, "");
    }
    const number = Number(text);
    return Number.isFinite(number) ? number : 0;
  };

  const formatMoney = (amount) => `₺${new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0)}`;

  const localDateKey = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const localDateTime = (date = new Date()) => `${localDateKey(date)}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}:${String(date.getSeconds()).padStart(2, "0")}`;

  const formatDate = (dateTime) => {
    const date = new Date(dateTime);
    return new Intl.DateTimeFormat("tr-TR", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  };

  const parseSeedDate = (label) => {
    const months = { oca: 0, şub: 1, mar: 2, nis: 3, may: 4, haz: 5, tem: 6, ağu: 7, eyl: 8, eki: 9, kas: 10, ara: 11 };
    const match = label.toLocaleLowerCase("tr-TR").match(/(\d{1,2})\s+([a-zçğıöşü]+)/);
    const time = label.match(/(\d{1,2}):(\d{2})/);
    if (!match || !time) return localDateTime();
    const month = months[match[2].slice(0, 3)];
    if (month === undefined) return localDateTime();
    let year = new Date().getFullYear();
    const currentMonth = new Date().getMonth();
    if (month > currentMonth) year -= 1;
    const day = Number(match[1]);
    return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}T${String(Number(time[1])).padStart(2, "0")}:${time[2]}`;
  };

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

  const seedState = () => {
    const legacyPaid = (() => {
      try {
        return new Set(JSON.parse(localStorage.getItem("paidFixedExpenses") || "[]"));
      } catch {
        return new Set();
      }
    })();

    const fixedExpenses = [...document.querySelectorAll("#sabit_harcamalar_d_zenle [data-fixed-expense-edit]")].map((row, index) => {
      const name = row.dataset.fixedExpenseEdit;
      return {
        id: `fixed-${index + 1}`,
        name,
        amountTRY: parseMoney(row.querySelector("[data-fixed-expense-amount]")?.textContent),
        currency: "TRY",
        amount: parseMoney(row.querySelector("[data-fixed-expense-amount]")?.textContent),
        exchangeRate: null,
        usdAmount: null,
        paid: legacyPaid.has(name),
      };
    });

    const transactions = [...document.querySelectorAll("#ge_mi_i_lemler li")].map((row, index) => {
      const title = row.querySelector("[data-design-text-token='title-md']")?.textContent.trim() || "İşlem";
      const amountLabel = row.querySelector("[data-design-text-token='title-md'].tabular-nums")?.textContent.trim() || "₺0";
      const normalizedTitle = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toLowerCase();
      const type = amountLabel.startsWith("+")
        ? "income"
        : /yatirim|fon|hisse/.test(normalizedTitle) ? "investment" : "expense";
      const tryAmount = Math.abs(parseMoney(amountLabel));
      const dateLabel = row.querySelector("[data-design-text-token='label-md'].tabular-nums")?.textContent.trim()
        || "";
      return {
        id: `transaction-${index + 1}`,
        title,
        type,
        currency: "TRY",
        amount: tryAmount,
        tryAmount,
        usdAmount: null,
        exchangeRate: null,
        date: parseSeedDate(dateLabel),
        displayDate: dateLabel,
        fixedExpenseId: null,
      };
    });

    for (const expense of fixedExpenses.filter((item) => item.paid)) {
      transactions.push({
        id: `paid-${expense.id}`,
        title: expense.name,
        type: "expense",
        currency: expense.currency,
        amount: expense.amount,
        tryAmount: expense.amountTRY,
        usdAmount: expense.usdAmount,
        exchangeRate: expense.exchangeRate,
        date: localDateTime(),
        displayDate: formatDate(localDateTime()),
        fixedExpenseId: expense.id,
      });
    }

    const debts = [...document.querySelectorAll("#ge_en_aydan_bor_lar ul > li")].map((row, index) => {
      const title = row.querySelector("[data-design-text-token='title-md']")?.textContent.trim() || "Borç";
      const description = row.querySelector("[data-design-text-token='label-md']")?.textContent.trim() || "";
      const amount = parseMoney(row.querySelector(".tabular-nums")?.textContent);
      return { id: `debt-${index + 1}`, title, description, amountTRY: amount, status: "unpaid" };
    });

    return {
      version: 1,
      settings: {
        monthlyStartingMoney: parseMoney(document.getElementById("monthly-starting-money")?.value || "6000"),
        initialSavings: parseMoney(document.getElementById("initial-savings")?.value || "0"),
        periodStartDay: Number(document.getElementById("period-start-day")?.value) || 1,
        balanceCheckpoint: null,
      },
      fixedExpenses,
      debts,
      transactions,
      exchangeRate: null,
    };
  };

  const validateState = (candidate) => {
    if (!candidate || candidate.version !== 1 || !candidate.settings
      || !Array.isArray(candidate.fixedExpenses) || !Array.isArray(candidate.debts)
      || !Array.isArray(candidate.transactions)
      || !Number.isFinite(candidate.settings.monthlyStartingMoney) || candidate.settings.monthlyStartingMoney < 0
      || !Number.isFinite(candidate.settings.initialSavings) || candidate.settings.initialSavings < 0
      || !Number.isInteger(candidate.settings.periodStartDay) || candidate.settings.periodStartDay < 1 || candidate.settings.periodStartDay > 31
      || (candidate.settings.balanceCheckpoint != null && (!Number.isFinite(candidate.settings.balanceCheckpoint.amount)
        || candidate.settings.balanceCheckpoint.amount < 0 || typeof candidate.settings.balanceCheckpoint.recordedAt !== "string"
        || !Number.isFinite(Date.parse(candidate.settings.balanceCheckpoint.recordedAt))))
      || !candidate.fixedExpenses.every((item) => item && typeof item.id === "string" && typeof item.name === "string"
        && Number.isFinite(item.amountTRY) && item.amountTRY >= 0 && typeof item.paid === "boolean")
      || !candidate.debts.every((item) => item && typeof item.id === "string" && typeof item.title === "string"
        && Number.isFinite(item.amountTRY) && item.amountTRY >= 0 && ["unpaid", "paid"].includes(item.status))
      || !candidate.transactions.every((item) => item && typeof item.id === "string" && typeof item.title === "string"
        && ["income", "expense", "investment"].includes(item.type) && Number.isFinite(item.tryAmount)
        && item.tryAmount >= 0 && typeof item.date === "string")) {
      throw new Error("Kaydedilmiş veri biçimi tanınmıyor.");
    }
    return candidate;
  };

  const repairLegacySeedTransactions = (candidate) => {
    if (!Array.isArray(candidate?.transactions)) return candidate;
    const seedRows = [...document.querySelectorAll("#ge_mi_i_lemler li")];
    candidate.transactions.forEach((transaction) => {
      const seedNumber = /^transaction-(\d+)$/.exec(transaction.id)?.[1];
      const row = seedNumber ? seedRows[Number(seedNumber) - 1] : null;
      if (!row) return;
      const title = row.querySelector("[data-design-text-token='title-md']")?.textContent.trim();
      const date = row.querySelector("[data-design-text-token='label-md'].tabular-nums")?.textContent.trim();
      if (transaction.title !== title || transaction.displayDate !== date || transaction.tryAmount !== parseMoney(date)) return;
      const amountLabel = row.querySelector("[data-design-text-token='title-md'].tabular-nums")?.textContent.trim() || "₺0";
      const normalizedTitle = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toLowerCase();
      transaction.tryAmount = Math.abs(parseMoney(amountLabel));
      transaction.amount = transaction.tryAmount;
      transaction.type = amountLabel.startsWith("+")
        ? "income"
        : /yatirim|fon|hisse/.test(normalizedTitle) ? "investment" : "expense";
    });
    return candidate;
  };

  const persist = async () => {
    await storage.set(STORAGE_KEY, JSON.stringify(state));
  };

  const saveState = async (previousState) => {
    try {
      await persist();
    } catch (error) {
      if (previousState) {
        state = previousState;
        render();
      }
      throw error;
    }
  };

  const copyState = () => JSON.parse(JSON.stringify(state));

  const getCurrentPeriodStart = (now = new Date()) => {
    const configuredDay = Math.min(31, Math.max(1, Number(state.settings.periodStartDay) || 1));
    const makeStart = (year, month) => new Date(year, month, Math.min(configuredDay, new Date(year, month + 1, 0).getDate()));
    let start = makeStart(now.getFullYear(), now.getMonth());
    if (now < start) start = makeStart(now.getFullYear(), now.getMonth() - 1);
    let elapsed = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - start) / DAY_MS);
    if (elapsed < 0) elapsed = 0;
    while (elapsed >= 30) {
      start = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 30);
      elapsed -= 30;
    }
    return { start, elapsed };
  };

  const recalculateState = () => {
    const checkpoint = state.settings.balanceCheckpoint;
    const activeTransactions = checkpoint
      ? state.transactions.filter((item) => item.date >= checkpoint.recordedAt)
      : state.transactions;
    const income = activeTransactions.filter((item) => item.type === "income").reduce((sum, item) => sum + item.tryAmount, 0);
    const expenses = activeTransactions.filter((item) => item.type === "expense").reduce((sum, item) => sum + item.tryAmount, 0);
    const investments = activeTransactions.filter((item) => item.type === "investment").reduce((sum, item) => sum + item.tryAmount, 0);
    const totalInvestments = state.transactions.filter((item) => item.type === "investment").reduce((sum, item) => sum + item.tryAmount, 0);
    const unpaidFixed = checkpoint ? 0 : state.fixedExpenses.filter((item) => !item.paid).reduce((sum, item) => sum + item.amountTRY, 0);
    const paidDebts = state.debts
      .filter((item) => item.status === "paid" && (!checkpoint || (item.paidAt && item.paidAt >= checkpoint.recordedAt)))
      .reduce((sum, item) => sum + item.amountTRY, 0);
    const unpaidDebtTotal = state.debts.filter((item) => item.status === "unpaid").reduce((sum, item) => sum + item.amountTRY, 0);
    const balance = (checkpoint ? checkpoint.amount : state.settings.monthlyStartingMoney) + income - unpaidFixed - paidDebts - expenses - investments;
    const today = localDateKey();
    const todayTransactions = activeTransactions.filter((item) => item.date.slice(0, 10) === today);
    const todaySpent = todayTransactions
      .filter((item) => (item.type === "expense" || item.type === "investment") && !item.fixedExpenseId)
      .reduce((sum, item) => sum + item.tryAmount, 0);
    const todayIncome = todayTransactions.filter((item) => item.type === "income").reduce((sum, item) => sum + item.tryAmount, 0);
    const paidFixedExpenses = checkpoint
      ? activeTransactions.filter((item) => item.type === "expense" && item.fixedExpenseId).reduce((sum, item) => sum + item.tryAmount, 0)
      : 0;
    const dayStartBalance = balance + todaySpent - todayIncome + paidFixedExpenses;
    const { elapsed } = getCurrentPeriodStart();
    const daysRemaining = Math.max(1, 30 - elapsed);
    const dailyBaseLimit = dayStartBalance / daysRemaining;

    return {
      balance,
      unpaidDebtTotal,
      totalSavings: totalInvestments,
      daysRemaining,
      dailyBaseLimit,
      todaySpent,
      remainingDailyLimit: dailyBaseLimit - todaySpent,
    };
  };

  const setCurrencySelection = (group, currency) => {
    const option = group?.querySelector(`[data-segment-option="${currency}"]`);
    if (option) window.HarclikUI?.setSegmentSelection(option);
  };

  const transactionRowHtml = (item) => {
    const display = item.type === "income" ? `+${formatMoney(item.tryAmount)}` : `-${formatMoney(item.tryAmount)}`;
    const colorClass = item.type === "income" ? "text-success" : item.type === "investment" ? "text-light-primary" : "text-light-on-surface";
    return `<li data-transaction-id="${escapeHtml(item.id)}" class="flex items-center justify-between gap-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-md">
      <button type="button" aria-label="İşlemi sil" class="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant hover:text-error hover:bg-light-surface-container transition-colors duration-state-change"><span class="material-symbols-outlined text-[20px]">delete</span></button>
      <div class="flex flex-col gap-gutter-xs min-w-0"><span data-design-text-token="title-md" class="font-title text-title-md text-light-on-surface truncate">${escapeHtml(item.title)}</span><span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface-variant tabular-nums">${escapeHtml(item.displayDate || formatDate(item.date))}</span></div>
      <div class="flex items-center gap-gutter-xs flex-shrink-0"><span data-design-text-token="title-md" class="font-title text-title-md ${colorClass} tabular-nums">${display}</span><button type="button" aria-label="İşlemi düzenle" class="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container transition-colors duration-state-change"><span class="material-symbols-outlined text-[20px]">edit</span></button></div>
    </li>`;
  };

  const fixedExpenseEditRowHtml = (item) => `<div data-fixed-expense-edit="${escapeHtml(item.name)}" data-fixed-expense-id="${escapeHtml(item.id)}" class="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
    <div class="flex items-center gap-1 flex-shrink-0"><button type="button" aria-label="Sabit harcamayı düzenle" data-fixed-expense-name="${escapeHtml(item.id)}" class="w-8 h-8 inline-flex items-center justify-center rounded-full text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container transition-colors"><span class="material-symbols-outlined text-[20px]">edit</span></button><button type="button" aria-label="Kalemi sil" class="w-8 h-8 inline-flex items-center justify-center rounded-full text-light-on-surface-variant hover:text-error hover:bg-light-surface-container transition-colors"><span class="material-symbols-outlined text-[20px]">delete</span></button></div>
    <span class="flex-1 min-w-0 text-body-sm text-light-on-surface truncate">${escapeHtml(item.name)}</span><div class="flex items-center gap-1 flex-shrink-0"><span data-fixed-expense-amount class="font-medium tabular-nums text-body-sm text-light-on-surface">${formatMoney(item.amountTRY)}</span><button type="button" aria-label="Harcama ödendi" data-fixed-expense-name="${escapeHtml(item.id)}" class="w-8 h-8 inline-flex items-center justify-center rounded-full ${item.paid ? "bg-success/20" : "bg-success/10"} text-success hover:bg-success/20 transition-colors"><span class="material-symbols-outlined text-[20px]">check</span></button></div>
  </div>`;

  const debtRowHtml = (item) => `<li data-debt-id="${escapeHtml(item.id)}" class="flex items-center justify-between gap-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-md">
    <button type="button" aria-label="Borcu düzenle" class="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container transition-colors duration-state-change"><span class="material-symbols-outlined text-[20px]">edit</span></button>
    <div class="flex flex-col gap-gutter-xs min-w-0"><span data-design-text-token="title-md" class="font-title text-title-md text-light-on-surface truncate">${escapeHtml(item.title)}</span><span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface-variant truncate">${escapeHtml(item.description || "Önceki ay kalan bakiye")}</span></div>
    <div class="flex items-center gap-gutter-xs flex-shrink-0"><span data-design-text-token="title-md" class="font-title text-title-md text-light-primary tabular-nums">${formatMoney(item.amountTRY)}</span><button type="button" aria-label="Borcu sil" class="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant hover:text-error hover:bg-light-surface-container transition-colors duration-state-change"><span class="material-symbols-outlined text-[20px]">delete</span></button></div>
  </li>`;

  const render = () => {
    if (!initialized) return;
    const calculated = recalculateState();
    const home = document.getElementById("ana_ekran");
    home.querySelector("h1").textContent = formatMoney(calculated.balance);

    const valueFor = (label) => {
      const labelElement = [...home.querySelectorAll("span")].find((item) => item.textContent.trim() === label);
      return labelElement?.parentElement?.querySelectorAll("span")[1];
    };
    const debtValue = valueFor("Güncel Ay Borcu");
    if (debtValue) {
      debtValue.textContent = formatMoney(calculated.unpaidDebtTotal);
      debtValue.classList.toggle("text-success", calculated.unpaidDebtTotal === 0);
      debtValue.classList.toggle("text-bright-primary", calculated.unpaidDebtTotal !== 0);
    }
    const dailyBase = valueFor("Kalan Günler Limiti");
    if (dailyBase) dailyBase.innerHTML = `${formatMoney(calculated.dailyBaseLimit)}<span class="text-[10px] text-light-on-surface-variant font-normal">/gün</span>`;
    const savings = valueFor("Toplam Birikim");
    if (savings) savings.textContent = formatMoney(calculated.totalSavings);

    const cards = [...home.querySelectorAll("article")];
    const todayValue = cards[0]?.querySelector("span");
    const limitValue = cards[1]?.querySelector("span");
    if (todayValue) todayValue.textContent = formatMoney(calculated.todaySpent);
    if (limitValue) limitValue.textContent = formatMoney(calculated.remainingDailyLimit);

    const tableBody = home.querySelector("tbody");
    if (tableBody) {
      tableBody.innerHTML = state.fixedExpenses.map((item) => `<tr data-fixed-expense="${escapeHtml(item.id)}" class="${item.paid ? "bg-success/10" : "hover:bg-light-surface-container/30"} transition-colors">
        <td class="py-2 px-3 flex items-center gap-2 ${item.paid ? "text-success" : "text-light-on-surface"}"><span class="w-1.5 h-1.5 rounded-full ${item.paid ? "bg-success" : "bg-light-primary"}"></span><span>${escapeHtml(item.name)}</span></td><td class="py-2 px-3 text-right ${item.paid ? "text-success" : "text-light-on-surface"} font-medium tabular-nums">${formatMoney(item.amountTRY)}</td>
      </tr>`).join("");
    }

    const fixedList = document.querySelector("#sabit_harcamalar_d_zenle main > div.flex.flex-col");
    if (fixedList) fixedList.innerHTML = state.fixedExpenses.map(fixedExpenseEditRowHtml).join("");
    const fixedTotal = document.querySelector("#sabit_harcamalar_d_zenle main > div.mt-2 span.text-light-primary");
    if (fixedTotal) fixedTotal.textContent = formatMoney(state.fixedExpenses.reduce((sum, item) => sum + item.amountTRY, 0));

    const transactionsList = document.querySelector("#ge_mi_i_lemler ul");
    if (transactionsList) {
      transactionsList.innerHTML = [...state.transactions]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map(transactionRowHtml).join("");
    }

    const debtsList = document.querySelector("#ge_en_aydan_bor_lar ul");
    if (debtsList) debtsList.innerHTML = state.debts.filter((item) => item.status === "unpaid").map(debtRowHtml).join("");
    const debtTotal = document.querySelector("#ge_en_aydan_bor_lar footer span.font-display");
    if (debtTotal) debtTotal.textContent = formatMoney(calculated.unpaidDebtTotal);

    document.getElementById("monthly-starting-money").value = formatMoney(state.settings.monthlyStartingMoney);
    document.getElementById("initial-savings").value = formatMoney(state.settings.initialSavings);
    document.getElementById("period-start-day").value = String(state.settings.periodStartDay);
    const checkpointInput = document.getElementById("current-balance-checkpoint");
    if (checkpointInput && document.activeElement !== checkpointInput) {
      checkpointInput.value = formatMoney(calculated.balance);
    }
    const checkpointStatus = document.getElementById("balance-checkpoint-status");
    if (checkpointStatus) {
      checkpointStatus.textContent = state.settings.balanceCheckpoint
        ? `Güncel bakiye başlangıcı etkin: ${formatDate(state.settings.balanceCheckpoint.recordedAt)}. Önceki işlemler geçmişte kalır.`
        : "Kaydettiğiniz tutardan itibaren yapılan işlemler hesaplamaya eklenir.";
    }
    window.HarclikUI?.renderIcons(document);
  };

  const usdToTry = async (amount) => {
    let rate;
    try {
      const response = await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY", { signal: AbortSignal.timeout(7000) });
      if (!response.ok) throw new Error(`Kur servisi ${response.status} döndürdü`);
      const data = await response.json();
      rate = Number(data.rates?.TRY);
      if (!Number.isFinite(rate) || rate <= 0) throw new Error("Kur yanıtı geçersiz");
      state.exchangeRate = { usdTry: rate, fetchedAt: new Date().toISOString() };
    } catch (error) {
      if (!state.exchangeRate?.usdTry) throw new Error(`Döviz kuru alınamadı: ${error.message || error}`);
      rate = state.exchangeRate.usdTry;
      showMessage("İnternet yok; kayıtlı son USD/TRY kuru kullanılıyor.", true);
    }
    return { tryAmount: amount * rate, usdAmount: amount, exchangeRate: rate };
  };

  const amountValues = async (amount, currency) => currency === "usd"
    ? { currency: "USD", amount, ...(await usdToTry(amount)) }
    : { currency: "TRY", amount, tryAmount: amount, usdAmount: null, exchangeRate: null };

  const selectedCurrency = (form) => form.querySelector('[data-segment-group="currency"] [aria-pressed="true"]')?.dataset.segmentOption || "try";

  const submitForm = async (form) => {
    const title = form.querySelector('[name="title"], [name="name"]')?.value.trim();
    const amount = parseMoney(form.querySelector('[name="amount"]')?.value);
    if (!title || !(amount > 0)) {
      showMessage("İsim ve sıfırdan büyük bir tutar girin.", true);
      return;
    }

    const previousState = copyState();
    const previousEditingItem = editingItem;
    if (form.dataset.form === "transaction") {
      const type = document.querySelector('#new-transaction [data-segment-group="transaction-type"] [aria-pressed="true"]')?.dataset.segmentOption || "expense";
      const money = await amountValues(amount, selectedCurrency(form));
      state.transactions.unshift({ id: id("transaction"), title, type, ...money, date: localDateTime(), displayDate: formatDate(localDateTime()), fixedExpenseId: null });
    } else if (form.dataset.form === "add-item") {
      const itemType = document.getElementById("add-item").dataset.itemType;
      const money = await amountValues(amount, selectedCurrency(form));
      if (itemType === "debt") {
        state.debts.unshift({
          id: id("debt"), title, description: "Önceki ay kalan bakiye", amountTRY: money.tryAmount,
          amount: money.amount, currency: money.currency, usdAmount: money.usdAmount,
          exchangeRate: money.exchangeRate, status: "unpaid",
        });
      } else {
        state.fixedExpenses.push({ id: id("fixed"), name: title, amountTRY: money.tryAmount, currency: money.currency, amount: money.amount, usdAmount: money.usdAmount, exchangeRate: money.exchangeRate, paid: false });
      }
    } else if (form.dataset.form === "edit-transaction" && editingItem) {
      const currency = selectedCurrency(form);
      const money = await amountValues(amount, currency);
      if (editingItem.type === "transaction") {
        const transaction = state.transactions.find((item) => item.id === editingItem.id);
        if (transaction) Object.assign(transaction, { title, ...money, date: transaction.date, displayDate: transaction.displayDate });
      } else if (editingItem.type === "fixed") {
        const expense = state.fixedExpenses.find((item) => item.id === editingItem.id);
        if (expense) {
          Object.assign(expense, { name: title, amountTRY: money.tryAmount, ...money });
          if (expense.paid) {
            const paidTransaction = state.transactions.find((item) => item.fixedExpenseId === expense.id);
            if (paidTransaction) Object.assign(paidTransaction, { title, tryAmount: money.tryAmount, amount: money.amount, currency: money.currency, usdAmount: money.usdAmount, exchangeRate: money.exchangeRate });
          }
        }
      } else if (editingItem.type === "debt") {
        const debt = state.debts.find((item) => item.id === editingItem.id);
        if (debt) Object.assign(debt, { title, amountTRY: money.tryAmount, ...money });
      }
      editingItem = null;
    }

    try {
      await saveState(previousState);
    } catch (error) {
      editingItem = previousEditingItem;
      throw error;
    }
    render();
    showMessage("Değişiklik kaydedildi.");
    window.HarclikUI?.closeOverlay(form.closest(".overlay-screen"));
  };

  const setEditForm = (item, type) => {
    editingItem = { id: item.id, type };
    const title = type === "fixed" ? item.name : item.title;
    const amount = type === "fixed" || type === "debt" ? item.amount ?? item.amountTRY : item.amount;
    const currency = item.currency === "USD" ? "usd" : "try";
    document.getElementById("edit-title").value = title || "";
    document.getElementById("edit-amount").value = String(amount ?? item.tryAmount ?? item.amountTRY ?? 0);
    setCurrencySelection(document.querySelector('#edit-transaction [data-segment-group="currency"]'), currency);
    const currencyGroup = document.querySelector('#edit-transaction [data-segment-group="currency"]');
    currencyGroup.hidden = false;
  };

  const saveSettings = async () => {
    const startMoney = parseMoney(document.getElementById("monthly-starting-money").value);
    const savings = parseMoney(document.getElementById("initial-savings").value);
    const periodStart = Number(document.getElementById("period-start-day").value);
    if (startMoney < 0 || savings < 0 || !Number.isInteger(periodStart) || periodStart < 1 || periodStart > 31) {
      showMessage("Tutarları ve dönem başlangıç gününü kontrol edin.", true);
      return;
    }
    const previousState = copyState();
    state.settings = { ...state.settings, monthlyStartingMoney: startMoney, initialSavings: savings, periodStartDay: periodStart };
    await saveState(previousState);
    render();
    showMessage("Para ayarları kaydedildi.");
  };

  const saveBalanceCheckpoint = async () => {
    const input = document.getElementById("current-balance-checkpoint");
    const amount = parseMoney(input.value);
    if (!input.value.trim() || amount < 0) {
      showMessage("Sıfır veya daha büyük bir kalan para tutarı girin.", true);
      return;
    }
    const previousState = copyState();
    state.settings.balanceCheckpoint = { amount, recordedAt: localDateTime() };
    await saveState(previousState);
    render();
    showMessage("Güncel paranız başlangıç bakiyesi olarak kaydedildi.");
  };

  const markFixedExpensePaid = async (expenseId) => {
    const expense = state.fixedExpenses.find((item) => item.id === expenseId);
    if (!expense || expense.paid) return;
    const previousState = copyState();
    expense.paid = true;
    state.transactions.unshift({
      id: id("transaction"),
      title: expense.name,
      type: "expense",
      currency: expense.currency,
      amount: expense.amount,
      tryAmount: expense.amountTRY,
      usdAmount: expense.usdAmount,
      exchangeRate: expense.exchangeRate,
      date: localDateTime(),
      displayDate: formatDate(localDateTime()),
      fixedExpenseId: expense.id,
    });
    await saveState(previousState);
    render();
    showMessage("Sabit harcama ödendi olarak işaretlendi.");
  };

  const handleClick = async (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const debtRow = target.closest("#ge_en_aydan_bor_lar li");
    if (debtRow) {
      selectedDebtId = debtRow.dataset.debtId || state.debts.find((item) => item.title === debtRow.querySelector("[data-design-text-token='title-md']")?.textContent.trim())?.id || null;
      const debt = state.debts.find((item) => item.id === selectedDebtId);
      const summary = document.querySelector("#debt-options h3")?.parentElement?.querySelector("p");
      if (debt && summary) summary.textContent = `${debt.title} • ${formatMoney(debt.amountTRY)}`;
    }
    const button = target.closest("button, [role='button'], a");
    if (!button) return;

    if (button.dataset.launchApp) {
      event.preventDefault();
      if (!AppLauncher) {
        showMessage("Bu banka/yatırım uygulaması yalnızca Android uygulamasından açılabilir.", true);
        return;
      }
      try {
        const result = await AppLauncher.openUrl({ url: button.dataset.launchApp });
        if (!result.completed) showMessage("Uygulama cihazda yüklü olmayabilir.", true);
      } catch {
        showMessage("Uygulama açılamadı; cihazınızda yüklü olmayabilir.", true);
      }
      return;
    }

    if (button.dataset.action === "quick-meal") {
      const previousState = copyState();
      state.transactions.unshift({
        id: id("transaction"), title: "Yemekhane", type: "expense", currency: "TRY",
        amount: 45, tryAmount: 45, usdAmount: null, exchangeRate: null,
        date: localDateTime(), displayDate: formatDate(localDateTime()), fixedExpenseId: null,
      });
      await saveState(previousState);
      render();
      showMessage("Yemekhane harcaması eklendi.");
      return;
    }

    if (button.dataset.action === "save-settings") {
      event.preventDefault();
      await saveSettings();
      return;
    }

    if (button.dataset.action === "save-balance-checkpoint") {
      event.preventDefault();
      await saveBalanceCheckpoint();
      return;
    }

    if (button.dataset.action === "save-fixed-expenses") {
      event.preventDefault();
      await saveState(null);
      showMessage("Sabit harcamalar kaydedildi.");
      return;
    }

    if (button.dataset.fixedExpenseName && button.getAttribute("aria-label") === "Harcama ödendi") {
      const expense = state.fixedExpenses.find((item) => item.id === button.dataset.fixedExpenseName || item.name === button.dataset.fixedExpenseName);
      if (expense && !expense.paid) {
        pendingFixedPaidId = expense.id;
      }
      return;
    }
    if (button.dataset.confirmFixedExpense) {
      const expenseId = pendingFixedPaidId;
      pendingFixedPaidId = null;
      if (button.dataset.confirmFixedExpense === "yes" && expenseId) await markFixedExpensePaid(expenseId);
      window.HarclikUI?.closeOverlay(document.getElementById("confirm-fixed-expense"));
      return;
    }

    if (button.dataset.addItem) {
      document.getElementById("add-item").dataset.itemType = button.dataset.addItem === "debt" ? "debt" : "fixed-expense";
      return;
    }

    if (button.getAttribute("aria-label") === "Sabit harcamayı düzenle") {
      const row = button.closest("[data-fixed-expense-edit]");
      const expense = state.fixedExpenses.find((item) => item.id === row?.dataset.fixedExpenseId || item.name === row?.dataset.fixedExpenseEdit);
      if (expense) setEditForm(expense, "fixed");
      return;
    }

    if (button.getAttribute("aria-label") === "Borcu düzenle") {
      const row = button.closest("[data-debt-id]") || button.closest("li");
      const debt = state.debts.find((item) => item.id === row?.dataset.debtId);
      if (debt) setEditForm(debt, "debt");
      return;
    }

    if (button.getAttribute("aria-label") === "İşlemi düzenle") {
      const row = button.closest("[data-transaction-id]");
      const transaction = state.transactions.find((item) => item.id === row?.dataset.transactionId);
      if (transaction) setEditForm(transaction, "transaction");
      return;
    }

    if (button.getAttribute("aria-label") === "İşlemi sil") {
      const row = button.closest("[data-transaction-id]");
      const transaction = state.transactions.find((item) => item.id === row?.dataset.transactionId);
      if (transaction) {
        pendingHistoryDeleteId = transaction.id;
        const modal = document.getElementById("confirm-delete-fixed-expense");
        modal.querySelector("#confirm-delete-title").textContent = "İşlemi Sil";
        modal.querySelector("#confirm-delete-fixed-expense-name").textContent = transaction.title;
        modal.querySelector("#confirm-delete-description").textContent = "Bu işlemi silmek istediğinize emin misiniz?";
        window.HarclikUI?.openOverlay("confirm-delete-fixed-expense");
      }
      return;
    }

    if (button.getAttribute("aria-label") === "Kalemi sil") {
      const row = button.closest("[data-fixed-expense-id]");
      if (row) pendingFixedDeleteId = row.dataset.fixedExpenseId;
      return;
    }

    if (button.dataset.confirmDeleteItem) {
      if (button.dataset.confirmDeleteItem === "yes") {
        const previousState = copyState();
        const fixedExpense = state.fixedExpenses.find((item) => item.id === pendingFixedDeleteId);
        if (pendingHistoryDeleteId) {
          state.transactions = state.transactions.filter((item) => item.id !== pendingHistoryDeleteId);
        } else if (fixedExpense) {
          state.fixedExpenses = state.fixedExpenses.filter((item) => item.id !== pendingFixedDeleteId);
          if (!fixedExpense.paid) {
            state.transactions = state.transactions.filter((item) => item.fixedExpenseId !== pendingFixedDeleteId);
          }
        }
        await saveState(previousState);
        render();
      }
      pendingHistoryDeleteId = null;
      pendingFixedDeleteId = null;
      window.HarclikUI?.closeOverlay(document.getElementById("confirm-delete-fixed-expense"));
      return;
    }

    if (button.dataset.debtAction) {
      const debt = state.debts.find((item) => item.id === selectedDebtId);
      if (!debt) return;
      const previousState = copyState();
      debt.status = button.dataset.debtAction === "paid" ? "paid" : "dismissed";
      if (debt.status === "paid") debt.paidAt = localDateTime();
      state.debts = state.debts.filter((item) => item.status !== "dismissed");
      await saveState(previousState);
      selectedDebtId = null;
      render();
      if (debt.status === "paid") showMessage("Borç ödendi olarak kaydedildi.");
      else showMessage("Yanlış borç kaydı kaldırıldı.");
      window.HarclikUI?.closeOverlay(document.getElementById("debt-options"));
      return;
    }

  };

  const handleSubmit = async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.dataset.form) return;
    event.preventDefault();
    try {
      await submitForm(form);
    } catch (error) {
      showMessage(error.message || "İşlem kaydedilemedi.", true);
    }
  };

  const scheduleMidnightRefresh = () => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    setTimeout(() => {
      render();
      scheduleMidnightRefresh();
    }, Math.max(1000, next.getTime() - now.getTime() + 100));
  };

  document.addEventListener("click", (event) => {
    if (!initialized) return;
    void handleClick(event).catch((error) => showMessage(error.message || "İşlem tamamlanamadı.", true));
  });
  document.addEventListener("submit", (event) => {
    if (!initialized) return;
    void handleSubmit(event);
  }, true);
  document.addEventListener("visibilitychange", () => {
    if (initialized && !document.hidden) render();
  });
  window.addEventListener("online", () => {
    if (initialized) showMessage("İnternet bağlantısı yeniden kuruldu.");
  });

  const initialize = async () => {
    try {
      const saved = await storage.get(STORAGE_KEY);
      if (saved) {
        state = validateState(repairLegacySeedTransactions(JSON.parse(saved)));
      } else {
        state = seedState();
        await persist();
      }
      initialized = true;
      render();
      scheduleMidnightRefresh();
    } catch (error) {
      showMessage(`Uygulama verileri yüklenemedi: ${error.message || error}`, true);
    }
  };

  window.HarclikApp = { recalculateState, getState: () => state };
  void initialize();
})();
