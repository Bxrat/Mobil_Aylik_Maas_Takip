(() => {
  const pages = ["ana_ekran", "ge_mi_i_lemler", "ge_en_aydan_bor_lar", "para_ayarlamas", "sabit_harcamalar_d_zenle"];
  const navigation = [
    { match: /gecmis islemler/, page: "ge_mi_i_lemler" },
    { match: /harcamalari duzenle|sabit harcamalari duzenle/, page: "sabit_harcamalar_d_zenle" },
    { match: /para ayarlamasi/, page: "para_ayarlamas" },
    { match: /gecen aydan borc/, page: "ge_en_aydan_bor_lar" },
  ];
  const history = [];

  const normalizeText = (value) => value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .toLowerCase();

  const showPage = (id, remember = true) => {
    if (!pages.includes(id)) return;
    const active = document.querySelector(".page-screen.is-active");
    if (remember && active && active.id !== id) history.push(active.id);

    document.querySelectorAll(".page-screen").forEach((page) => {
      const isActive = page.id === id;
      page.classList.toggle("is-active", isActive);
      page.hidden = !isActive;
      page.setAttribute("aria-hidden", String(!isActive));
    });
    closeOverlays();
  };

  const openOverlay = (id) => {
    const overlay = document.getElementById(id);
    if (!overlay) return;
    overlay.hidden = false;
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("has-open-overlay");
  };

  const closeOverlay = (overlay) => {
    if (!overlay) return;
    overlay.classList.remove("is-open");
    overlay.hidden = true;
    overlay.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".overlay-screen.is-open")) {
      document.body.classList.remove("has-open-overlay");
    }
  };

  const closeOverlays = () => {
    document.querySelectorAll(".overlay-screen.is-open").forEach(closeOverlay);
  };

  const goBack = () => {
    if (document.querySelector(".overlay-screen.is-open")) {
      closeOverlays();
      return;
    }
    if (history.length) showPage(history.pop(), false);
  };

  const routeFor = (element) => {
    const label = normalizeText(`${element.textContent} ${element.getAttribute("href") || ""} ${element.getAttribute("aria-label") || ""}`);
    return navigation.find(({ match }) => match.test(label))?.page;
  };

  const setSegmentSelection = (selectedOption) => {
    const group = selectedOption.closest("[data-segment-group]");
    if (!group) return;

    const isCurrency = group.dataset.segmentGroup === "currency";
    const selectedClasses = isCurrency
      ? ["bg-light-primary", "text-light-on-primary", "shadow-sm"]
      : ["bg-light-primary", "text-light-on-primary", "shadow-sm"];
    const unselectedClasses = ["text-light-on-surface-variant", "hover:text-light-on-surface"];

    group.querySelectorAll("[data-segment-option]").forEach((option) => {
      const isSelected = option === selectedOption;
      option.classList.remove(...selectedClasses, ...unselectedClasses);
      if (isCurrency) option.classList.remove("font-semibold", "font-medium");
      option.classList.add(...(isSelected ? selectedClasses : unselectedClasses));
      if (isCurrency) option.classList.add(isSelected ? "font-semibold" : "font-medium");
      option.setAttribute("aria-pressed", String(isSelected));
    });

    if (isCurrency) {
      const symbol = group.closest(".flex.items-center.gap-2")?.querySelector("[data-currency-symbol]");
      if (symbol) symbol.textContent = selectedOption.dataset.segmentOption === "usd" ? "$" : "₺";
    }
  };

  window.HarclikUI = { showPage, openOverlay, closeOverlay, closeOverlays, setSegmentSelection };

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const link = target.closest("a");
    if (link) {
      if (/borcu sil/.test(normalizeText(link.getAttribute("aria-label") || ""))) {
        event.preventDefault();
        openOverlay("debt-options");
        return;
      }
      const page = routeFor(link);
      if (page) {
        event.preventDefault();
        showPage(page);
        return;
      }
      if (link.getAttribute("href")?.startsWith("../")) event.preventDefault();
    }

    const segmentOption = target.closest("[data-segment-option]");
    if (segmentOption) {
      setSegmentSelection(segmentOption);
      return;
    }

    const button = target.closest("button, [role='button']");
    if (button) {
      const label = normalizeText(`${button.textContent} ${button.getAttribute("aria-label") || ""}`);
      const overlay = button.closest(".overlay-screen");

      if (/menuyu ac/.test(label)) {
        openOverlay("drawer");
        return;
      }
      if (/geri don/.test(label)) {
        goBack();
        return;
      }
      if (/kapat/.test(label) || (overlay && /^vazgec$/.test(normalizeText(button.textContent.trim())) && !button.dataset.confirmDeleteItem)) {
        closeOverlay(overlay || document.getElementById("drawer"));
        return;
      }
      if (overlay?.id === "debt-options") {
        closeOverlay(overlay);
        return;
      }
      if (/islemi duzenle/.test(label)) {
        openOverlay("edit-transaction");
        return;
      }
      if (/sabit harcamayi duzenle/.test(label)) {
        openOverlay("edit-transaction");
        return;
      }
      if (/islemi sil/.test(label)) {
        const row = button.closest("li");
        const name = row?.querySelector("[data-design-text-token='title-md']")?.textContent.trim() || "Bu işlem";
        document.getElementById("confirm-delete-title").textContent = "İşlemi Sil";
        document.getElementById("confirm-delete-fixed-expense-name").textContent = name;
        document.getElementById("confirm-delete-description").textContent = "Bu işlemi silmek istediğinize emin misiniz?";
        window.HarclikUI?.openOverlay("confirm-delete-fixed-expense");
        return;
      }
      if (/borcu duzenle/.test(label)) {
        openOverlay("edit-transaction");
        return;
      }
      if (/kalemi sil/.test(label)) {
        const row = button.closest("[data-fixed-expense-edit]");
        const name = row?.dataset.fixedExpenseEdit || "Bu kalem";
        document.getElementById("confirm-delete-title").textContent = "Harcamayı Sil";
        document.getElementById("confirm-delete-fixed-expense-name").textContent = name;
        document.getElementById("confirm-delete-description").textContent = "Bu sabit harcamayı silmek istediğinize emin misiniz?";
        openOverlay("confirm-delete-fixed-expense");
        return;
      }
      if (button.dataset.fixedExpenseName) {
        const name = button.closest("[data-fixed-expense-edit]")?.querySelector(".truncate")?.textContent.trim()
          || button.dataset.fixedExpenseName;
        document.getElementById("confirm-fixed-expense-name").textContent = name;
        openOverlay("confirm-fixed-expense");
        return;
      }
      if (button.dataset.confirmFixedExpense) {
        closeOverlay(button.closest(".overlay-screen"));
        return;
      }
      if (button.dataset.addItem) {
        const isDebt = button.dataset.addItem === "debt";
        document.getElementById("add-item-title").textContent = isDebt ? "Borç Ekle" : "Sabit Harcama Ekle";
        document.getElementById("add-item-description").textContent = isDebt
          ? "Borç adı, tutar ve para birimini girin"
          : "Harcama adı, tutar ve para birimini girin";
        document.getElementById("add-item-name").value = "";
        document.getElementById("add-item-amount").value = "";
        openOverlay("add-item");
        return;
      }
      if (/borcu sil/.test(label)) {
        openOverlay("debt-options");
        return;
      }

      const page = routeFor(button);
      if (page) {
        showPage(page);
        return;
      }

      if (/^(para ekle|harcama|yatirim|islem ekle|borc ekle|ekle)$/.test(label.trim())) {
        const transactionType = button.dataset.transactionType
          || (label.includes("para ekle") ? "income"
            : label.includes("yatirim") ? "investment"
              : "expense");
        const transactionOption = document.querySelector(
          `#new-transaction [data-segment-group="transaction-type"] [data-segment-option="${transactionType}"]`
        );
        if (transactionOption) setSegmentSelection(transactionOption);
        openOverlay("new-transaction");
      }
      return;
    }

    if (target.classList.contains("overlay-screen")) {
      closeOverlay(target);
      return;
    }
    const row = target.closest(".page-screen li, .page-screen tbody tr");
    if (row) {
      const pageId = row.closest(".page-screen")?.id;
      if (pageId === "ge_mi_i_lemler") return;
      if (pageId === "ana_ekran") showPage("sabit_harcamalar_d_zenle");
      else openOverlay(pageId === "ge_en_aydan_bor_lar" ? "debt-options" : "edit-transaction");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.querySelector(".overlay-screen.is-open")) closeOverlays();
    if (event.key === "Escape" && !document.querySelector(".overlay-screen.is-open")) goBack();
    if ((event.key === "Enter" || event.key === " ") && event.target instanceof HTMLElement && event.target.matches("[role='button']")) {
      event.preventDefault();
      event.target.click();
    }
  });

  const renderIcons = (root = document) => {
    root.querySelectorAll(".material-symbols-outlined").forEach((icon) => {
      if (icon.querySelector("svg")) return;
      const name = icon.textContent.trim();
      const paths = {
        menu: "M3 6h18M3 12h18M3 18h18",
        arrow_back: "m15 18-6-6 6-6M9 12h12",
        restaurant: "M3 2v7a4 4 0 0 0 4 4v9m0-20v6m4-6v6a4 4 0 0 1-4 4M19 2v20m0-20c-3 3-4 7-4 11h4",
        receipt_long: "M4 2h16v20l-4-2-4 2-4-2-4 2zM8 7h8M8 11h8M8 15h5",
        edit: "m16 4 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z",
        add_circle: "M12 8v8m-4-4h8M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
        payments: "M3 6h18v13H3zM3 9h18M7 15h4",
        trending_up: "m3 17 6-6 4 4 8-8M15 7h6v6",
        open_in_new: "M14 4h6v6m0-6-9 9M18 13v6H4V5h6",
        account_balance: "M3 9h18L12 3 3 9Zm2 2v6m5-6v6m4-6v6m5-6v6M3 20h18",
        account_balance_wallet: "M4 6h16v14H4zM4 6l12-3v3m4 5h-6v4h6",
        history: "M3 12a9 9 0 1 0 2.6-6.4L3 8m0-5v5h5m4-1v6l4 2",
        tune: "M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M2 14h4m4-6h4m4 8h4",
        credit_card: "M3 5h18v14H3zM3 9h18m-14 6h4",
        close: "m18 6-12 12M6 6l12 12",
        add: "M12 5v14m-7-7h14",
        delete: "M4 7h16m-10 4v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3",
        check: "m5 12 4 4L19 6",
        delete_sweep: "M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14M10 11v6m4-6v6m5-12 2-2",
        check_circle: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-15-1 3 3 7-7",
        cancel: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM15 9l-6 6m0-6 6 6",
        chevron_right: "m9 18 6-6-6-6",
      };
      const svgNS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNS, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "1.8");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(svgNS, "path");
      path.setAttribute("d", paths[name] || paths.add);
      svg.append(path);
      icon.replaceChildren(svg);
    });
  };
  window.HarclikUI.renderIcons = renderIcons;
  renderIcons();

  document.querySelectorAll(".page-screen").forEach((page) => {
    const active = page.id === "ana_ekran";
    page.classList.toggle("is-active", active);
    page.hidden = !active;
    page.setAttribute("aria-hidden", String(!active));
  });
  document.querySelectorAll(".overlay-screen").forEach((overlay) => {
    overlay.hidden = true;
    overlay.setAttribute("aria-hidden", "true");
  });
})();
