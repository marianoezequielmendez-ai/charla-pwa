(() => {
  const STORAGE_KEY = "charla_pwa_v1";
  const { categories, questions } = window.CHARLA_DATA;

  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));
  const questionMap = new Map(questions.map((q) => [q.id, q]));

  const defaultState = () => ({
    selectedCategories: categories.map((c) => c.id),
    seenIds: [],
    history: [],
    historyIndex: -1
  });

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const validCats = Array.isArray(parsed.selectedCategories)
        ? parsed.selectedCategories.filter((id) => categoryMap.has(id))
        : categories.map((c) => c.id);
      const validSeen = Array.isArray(parsed.seenIds)
        ? parsed.seenIds.filter((id) => questionMap.has(id))
        : [];
      const validHistory = Array.isArray(parsed.history)
        ? parsed.history.filter((id) => questionMap.has(id))
        : [];
      const idx =
        typeof parsed.historyIndex === "number" &&
        parsed.historyIndex >= -1 &&
        parsed.historyIndex < validHistory.length
          ? parsed.historyIndex
          : validHistory.length - 1;

      return {
        selectedCategories: validCats,
        seenIds: [...new Set(validSeen)],
        history: validHistory,
        historyIndex: idx
      };
    } catch {
      return defaultState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignorar si el almacenamiento está lleno o bloqueado
    }
  }

  // Elementos del DOM
  const homeView = document.getElementById("home-view");
  const playView = document.getElementById("play-view");
  const topicsGrid = document.getElementById("topics-grid");
  const toggleAllBtn = document.getElementById("toggle-all-btn");
  const selectionSummary = document.getElementById("selection-summary");
  const startBtn = document.getElementById("start-btn");
  const resetProgressBtn = document.getElementById("reset-progress-btn");

  const backHomeBtn = document.getElementById("back-home-btn");
  const resetDeckBtn = document.getElementById("reset-deck-btn");
  const progressPill = document.getElementById("progress-pill");
  const progressFill = document.getElementById("progress-fill");
  const cardStack = document.getElementById("card-stack");
  const questionCard = document.getElementById("question-card");
  const cardCategory = document.getElementById("card-category");
  const cardLevel = document.getElementById("card-level");
  const cardText = document.getElementById("card-text");
  const emptyState = document.getElementById("empty-state");
  const replayDeckBtn = document.getElementById("replay-deck-btn");
  const changeTopicsBtn = document.getElementById("change-topics-btn");
  const playControls = document.getElementById("play-controls");
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");

  const confirmModal = document.getElementById("confirm-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalDesc = document.getElementById("modal-desc");
  const modalCancelBtn = document.getElementById("modal-cancel-btn");
  const modalConfirmBtn = document.getElementById("modal-confirm-btn");

  let pendingConfirmAction = null;
  let isAnimating = false;

  // Helpers de mazo
  function getQuestionsForSelected() {
    const selectedSet = new Set(state.selectedCategories);
    return questions.filter((q) => selectedSet.has(q.category));
  }

  function getUnseenForSelected() {
    const seenSet = new Set(state.seenIds);
    return getQuestionsForSelected().filter((q) => !seenSet.has(q.id));
  }

  function getRemainingByCategory(catId) {
    const seenSet = new Set(state.seenIds);
    const total = questions.filter((q) => q.category === catId);
    const remaining = total.filter((q) => !seenSet.has(q.id));
    return { total: total.length, remaining: remaining.length };
  }

  // Render de pantalla de inicio
  function renderHome() {
    topicsGrid.innerHTML = "";
    const selectedSet = new Set(state.selectedCategories);

    categories.forEach((cat) => {
      const { total, remaining } = getRemainingByCategory(cat.id);
      const isSelected = selectedSet.has(cat.id);

      const card = document.createElement("button");
      card.type = "button";
      card.className = `topic-card${isSelected ? " selected" : ""}`;
      card.style.setProperty("--topic-accent", cat.accent);
      card.style.setProperty("--topic-surface", cat.surface);
      card.setAttribute("aria-pressed", String(isSelected));

      const countLabel =
        remaining === total
          ? `${total} preguntas`
          : remaining === 0
            ? "Completado"
            : `${remaining} de ${total} sin ver`;

      card.innerHTML = `
        <div class="topic-top">
          <span class="topic-emoji" aria-hidden="true">${cat.emoji}</span>
          <span class="topic-check" aria-hidden="true">${isSelected ? "✓" : ""}</span>
        </div>
        <div class="topic-name">${cat.name}</div>
        <div class="topic-desc">${cat.description}</div>
        <div class="topic-count">${countLabel}</div>
      `;

      card.addEventListener("click", () => toggleCategory(cat.id));
      topicsGrid.appendChild(card);
    });

    const allSelected = state.selectedCategories.length === categories.length;
    toggleAllBtn.textContent = allSelected ? "Limpiar selección" : "Seleccionar todos";

    const totalSelected = getQuestionsForSelected().length;
    const unseenSelected = getUnseenForSelected().length;

    if (state.selectedCategories.length === 0) {
      selectionSummary.textContent = "Elegí al menos un tema para empezar";
      startBtn.disabled = true;
      startBtn.textContent = "Jugar";
    } else if (unseenSelected === 0) {
      selectionSummary.textContent = `Ya vieron las ${totalSelected} preguntas de esta selección`;
      startBtn.disabled = false;
      startBtn.textContent = "Volver a mezclar y jugar";
    } else {
      const temaLabel =
        state.selectedCategories.length === 1
          ? categoryMap.get(state.selectedCategories[0]).name
          : `${state.selectedCategories.length} temas mezclados`;
      selectionSummary.textContent = `${unseenSelected} preguntas disponibles · ${temaLabel}`;
      startBtn.disabled = false;
      startBtn.textContent = "Jugar";
    }

    resetProgressBtn.classList.toggle("hidden", state.seenIds.length === 0);
  }

  function toggleCategory(catId) {
    const exists = state.selectedCategories.includes(catId);
    if (exists) {
      state.selectedCategories = state.selectedCategories.filter((id) => id !== catId);
    } else {
      state.selectedCategories = [...state.selectedCategories, catId];
    }
    saveState();
    renderHome();
  }

  toggleAllBtn.addEventListener("click", () => {
    const allSelected = state.selectedCategories.length === categories.length;
    state.selectedCategories = allSelected ? [] : categories.map((c) => c.id);
    saveState();
    renderHome();
  });

  // Navegación entre vistas
  function showView(viewName) {
    if (viewName === "play") {
      homeView.hidden = true;
      playView.hidden = false;
    } else {
      playView.hidden = true;
      homeView.hidden = false;
      renderHome();
    }
  }

  // Lógica de partida
  function drawRandomUnseen() {
    const unseen = getUnseenForSelected();
    if (unseen.length === 0) return null;
    const randomIndex = Math.floor(Math.random() * unseen.length);
    const chosen = unseen[randomIndex];
    state.seenIds.push(chosen.id);
    state.history.push(chosen.id);
    state.historyIndex = state.history.length - 1;
    saveState();
    return chosen;
  }

  function resetSelectedCategoriesDeck() {
    const selectedSet = new Set(state.selectedCategories);
    state.seenIds = state.seenIds.filter((id) => {
      const q = questionMap.get(id);
      return q && !selectedSet.has(q.category);
    });
    state.history = [];
    state.historyIndex = -1;
    saveState();
  }

  function startGame() {
    if (state.selectedCategories.length === 0) return;

    if (getUnseenForSelected().length === 0) {
      resetSelectedCategoriesDeck();
    } else {
      // Nueva sesión de historial para la selección actual
      state.history = [];
      state.historyIndex = -1;
    }

    drawRandomUnseen();
    showView("play");
    renderPlayCard(true);
  }

  function renderPlayCard(animatePop = false) {
    const totalPool = getQuestionsForSelected().length;
    const seenInPool = totalPool - getUnseenForSelected().length;

    const currentId = state.history[state.historyIndex];
    const currentQuestion = currentId ? questionMap.get(currentId) : null;

    if (!currentQuestion) {
      cardStack.classList.add("hidden");
      playControls.classList.add("hidden");
      emptyState.classList.remove("hidden");
      progressPill.textContent = `${totalPool} / ${totalPool}`;
      progressFill.style.width = "100%";
      return;
    }

    cardStack.classList.remove("hidden");
    playControls.classList.remove("hidden");
    emptyState.classList.add("hidden");

    const cat = categoryMap.get(currentQuestion.category);
    document.documentElement.style.setProperty("--accent", cat.accent);
    document.documentElement.style.setProperty("--surface", cat.surface);

    cardCategory.textContent = `${cat.emoji} ${cat.name}`;
    cardLevel.textContent = cat.level;
    cardText.textContent = currentQuestion.text;

    // Mostrar progreso real dentro de la selección actual
    const positionInPool =
      state.historyIndex < state.history.length - 1
        ? Math.max(1, seenInPool - (state.history.length - 1 - state.historyIndex))
        : seenInPool;

    progressPill.textContent = `${positionInPool} / ${totalPool}`;
    const pct = totalPool > 0 ? Math.min(100, Math.round((positionInPool / totalPool) * 100)) : 0;
    progressFill.style.width = `${pct}%`;

    prevBtn.disabled = state.historyIndex <= 0;

    if (animatePop) {
      questionCard.classList.remove("enter-pop");
      void questionCard.offsetWidth;
      questionCard.classList.add("enter-pop");
    }
  }

  function goNext(animateExit = true) {
    if (isAnimating) return;

    const hasForwardHistory = state.historyIndex < state.history.length - 1;
    const hasUnseen = getUnseenForSelected().length > 0;

    const advance = () => {
      if (hasForwardHistory) {
        state.historyIndex += 1;
        saveState();
      } else if (hasUnseen) {
        drawRandomUnseen();
      } else {
        state.historyIndex = state.history.length;
      }
      renderPlayCard(true);
    };

    if (!animateExit) {
      advance();
      return;
    }

    isAnimating = true;
    questionCard.classList.add("exit-left");
    setTimeout(() => {
      questionCard.classList.remove("exit-left");
      questionCard.style.transform = "";
      questionCard.style.opacity = "";
      advance();
      isAnimating = false;
    }, 210);
  }

  function goPrev(animateExit = true) {
    if (isAnimating || state.historyIndex <= 0) return;

    const retreat = () => {
      state.historyIndex -= 1;
      saveState();
      renderPlayCard(true);
    };

    if (!animateExit) {
      retreat();
      return;
    }

    isAnimating = true;
    questionCard.classList.add("exit-right");
    setTimeout(() => {
      questionCard.classList.remove("exit-right");
      questionCard.style.transform = "";
      questionCard.style.opacity = "";
      retreat();
      isAnimating = false;
    }, 210);
  }

  // Gestos táctiles (swipe + tap)
  let pointerStartX = 0;
  let pointerStartY = 0;
  let currentDeltaX = 0;
  let isDragging = false;
  let ignoreSwipe = false;

  questionCard.addEventListener("pointerdown", (e) => {
    if (isAnimating || e.button > 0) return;
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
    currentDeltaX = 0;
    isDragging = true;
    ignoreSwipe = false;
    questionCard.classList.add("is-dragging");
    questionCard.setPointerCapture(e.pointerId);
  });

  questionCard.addEventListener("pointermove", (e) => {
    if (!isDragging || ignoreSwipe) return;
    const dx = e.clientX - pointerStartX;
    const dy = e.clientY - pointerStartY;

    // Si es un desplazamiento vertical claro, no interferir
    if (Math.abs(dy) > 30 && Math.abs(dy) > Math.abs(dx) * 1.4) {
      ignoreSwipe = true;
      questionCard.classList.remove("is-dragging");
      questionCard.style.transform = "";
      return;
    }

    currentDeltaX = dx;
    const rotation = dx * 0.035;
    const opacity = Math.max(0.45, 1 - Math.abs(dx) / 360);
    questionCard.style.transform = `translateX(${dx}px) rotate(${rotation}deg)`;
    questionCard.style.opacity = String(opacity);
  });

  function endDrag() {
    if (!isDragging) return;
    isDragging = false;
    questionCard.classList.remove("is-dragging");

    if (ignoreSwipe) {
      currentDeltaX = 0;
      return;
    }

    const threshold = 75;
    if (currentDeltaX < -threshold) {
      goNext(true);
    } else if (currentDeltaX > threshold && state.historyIndex > 0) {
      goPrev(true);
    } else if (Math.abs(currentDeltaX) < 8) {
      // Toque limpio sobre la tarjeta
      questionCard.style.transform = "";
      questionCard.style.opacity = "";
      goNext(true);
    } else {
      // Volver al centro
      questionCard.style.transform = "";
      questionCard.style.opacity = "";
    }
    currentDeltaX = 0;
  }

  questionCard.addEventListener("pointerup", endDrag);
  questionCard.addEventListener("pointercancel", endDrag);

  // Modal de confirmación
  function openConfirmModal(title, desc, onConfirm) {
    modalTitle.textContent = title;
    modalDesc.textContent = desc;
    pendingConfirmAction = onConfirm;
    confirmModal.classList.remove("hidden");
  }

  function closeConfirmModal() {
    confirmModal.classList.add("hidden");
    pendingConfirmAction = null;
  }

  modalCancelBtn.addEventListener("click", closeConfirmModal);
  confirmModal.addEventListener("click", (e) => {
    if (e.target === confirmModal) closeConfirmModal();
  });
  modalConfirmBtn.addEventListener("click", () => {
    const action = pendingConfirmAction;
    closeConfirmModal();
    if (action) action();
  });

  // Listeners de botones
  startBtn.addEventListener("click", startGame);
  prevBtn.addEventListener("click", () => goPrev(true));
  nextBtn.addEventListener("click", () => goNext(true));
  backHomeBtn.addEventListener("click", () => showView("home"));
  changeTopicsBtn.addEventListener("click", () => showView("home"));

  replayDeckBtn.addEventListener("click", () => {
    resetSelectedCategoriesDeck();
    drawRandomUnseen();
    renderPlayCard(true);
  });

  resetDeckBtn.addEventListener("click", () => {
    openConfirmModal(
      "¿Mezclar de nuevo?",
      "Se reinicia el mazo de los temas elegidos para que vuelvan a salir todas las preguntas.",
      () => {
        resetSelectedCategoriesDeck();
        drawRandomUnseen();
        renderPlayCard(true);
      }
    );
  });

  resetProgressBtn.addEventListener("click", () => {
    openConfirmModal(
      "¿Reiniciar todo el historial?",
      "Se van a olvidar las preguntas ya vistas en todos los temas.",
      () => {
        state.seenIds = [];
        state.history = [];
        state.historyIndex = -1;
        saveState();
        renderHome();
      }
    );
  });

  // Soporte de teclado
  document.addEventListener("keydown", (e) => {
    if (!confirmModal.classList.contains("hidden")) {
      if (e.key === "Escape") closeConfirmModal();
      return;
    }
    if (playView.hidden) return;
    if (e.key === "ArrowRight" || e.key === " ") {
      e.preventDefault();
      goNext(true);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrev(true);
    }
  });

  // Registrar Service Worker para funcionamiento offline
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        // Silenciar si se abre por file:// en lugar de http(s)://
      });
    });
  }

  // Inicializar
  renderHome();
})();
