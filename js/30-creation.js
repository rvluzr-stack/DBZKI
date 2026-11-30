  // =========================================================================
  // 4. FUNÇÕES DA CRIAÇÃO DE PERSONAGEM & LOADOUT
  // =========================================================================
  function getRaceConfig(raceName) {
    return RACE_CONFIG[raceName] || RACE_CONFIG[DEFAULT_RACE];
  }

  function isOozaruBlocked(raceName, visuals) {
    const cfg = getRaceConfig(raceName);
    if (!cfg.hasTailOption) return true;
    return visuals.cauda === "Sem cauda";
  }

  function getPendingMilestoneUnlocks(level, claimed) {
    const totalEarned = Math.floor((level || 1) / LEVELS_PER_NEW_TECH);
    return Math.max(0, totalEarned - (claimed || 0));
  }

  function ensureDefaultVisuals(raceName, preserveExisting = true) {
    const cfg = getRaceConfig(raceName);
    const nextVisuals = {};
    cfg.customFields.forEach(field => {
      if (preserveExisting && state.visuals[field.key] && field.options.includes(state.visuals[field.key])) {
        nextVisuals[field.key] = state.visuals[field.key];
      } else {
        nextVisuals[field.key] = field.options[0];
      }
    });
    state.visuals = nextVisuals;
  }

  function selectVisualOption(key, value) {
    state.visuals[key] = value;
    renderVisualButtons();
    syncCreationTransformSelect();
    renderStats();
    updatePreview();
  }

  function renderVisualButtons() {
    const race = document.getElementById("char-race").value;
    const cfg = getRaceConfig(race);
    const container = document.getElementById("visual-custom-container");
    ensureDefaultVisuals(race, true);

    container.innerHTML = cfg.customFields.map(field => {
      const currentVal = state.visuals[field.key];
      const buttonsHtml = field.options.map(opt => {
        const activeClass = opt === currentVal ? "active" : "";
        return `<button type="button" class="opt-btn ${activeClass}" onclick="selectVisualOption('${field.key}', '${opt.replace(/'/g, "\\'")}')">${opt}</button>`;
      }).join("");

      let tailNote = "";
      if (field.key === "cauda") {
        if (currentVal === "Sem cauda") {
          tailNote = `<div class="tail-warning">⚠️ Sem cauda: a transformação <strong>Oozaru</strong> ficará bloqueada.</div>`;
        } else {
          tailNote = `<div class="tail-ok">✓ Cauda presente: linhagem apta para <strong>Oozaru</strong>.</div>`;
        }
      }

      return `
        <div class="custom-group">
          <div class="custom-group-header">
            <span>${field.label}</span>
            <small>${currentVal}</small>
          </div>
          <div class="custom-btn-row">${buttonsHtml}</div>
          ${tailNote}
        </div>
      `;
    }).join("");
  }

  function syncCreationTransformSelect() {
    const race = document.getElementById("char-race").value;
    const cfg = getRaceConfig(race);
    const select = document.getElementById("char-transform");
    const note = document.getElementById("transform-note");
    const previous = select.value;

    const options = [{ id: "base", label: "Forma Base (1x)", disabled: false }];
    cfg.availableTransformations.forEach(tfId => {
      const tf = TRANSFORMATIONS_DB[tfId];
      if (!tf) return;
      const blocked = tf.requiresTail && isOozaruBlocked(race, state.visuals);
      options.push({
        id: tf.id,
        label: blocked ? `${tf.name} (Bloqueada - Sem Cauda)` : `${tf.name} (${tf.totalMultiplier}x)`,
        disabled: blocked
      });
    });

    select.innerHTML = options.map(opt =>
      `<option value="${opt.id}" ${opt.disabled ? "disabled" : ""}>${opt.label}</option>`
    ).join("");

    const stillValid = options.some(o => o.id === previous && !o.disabled);
    select.value = stillValid ? previous : "base";
    select.disabled = options.length === 1;

    if (!cfg.availableTransformations.length) {
      note.textContent = "Terráqueos iniciam sem transformações.";
    } else if (race === "Arcosiano") {
      note.textContent = "Formas Arcosianas multiplicam a forma anterior (2x → 4x → 8x), são permanentes e não consomem KI.";
    } else {
      note.textContent = "Transformações multiplicam BP/Stamina/KI e drenam KI por turno (x × y).";
    }
  }

  function calculateDerivedStats(baseStats, transformId = "base", equippedTechIds = []) {
    const tf = TRANSFORMATIONS_DB[transformId] || TRANSFORMATIONS_DB.base;
    const mult = tf.totalMultiplier;

    const hasKiControl = equippedTechIds.includes("ki_control");
    const hasKiSuppression = equippedTechIds.includes("ki_suppression");

    const effectiveBp = baseStats.bp * mult;
    const effectiveKi = baseStats.ki * mult;
    const effectiveStamina = baseStats.stamina * mult;

    const hp = 100 * (1 + 0.01 * effectiveBp);
    const damage = 5 * (1 + 0.1 * effectiveBp);

    let kiBar = 5 * (1 + effectiveKi);
    let staminaBar = 5 * (1 + effectiveStamina);

    if (hasKiSuppression) {
      kiBar = kiBar * 0.8;
      staminaBar = staminaBar * 1.2;
    }

    const isTransformed = tf.id !== "base";
    const x = (isTransformed && tf.drainsKi) ? mult : 0;
    const y = (isTransformed && tf.drainsKi) ? (0.01 * effectiveBp) : 0;
    let transformKiConsumption = x * y;

    if (hasKiControl && transformKiConsumption > 0) {
      transformKiConsumption = transformKiConsumption * 0.9;
    }

    return {
      transformId: tf.id,
      transformLabel: tf.name,
      multiplier: mult,
      drainsKi: tf.drainsKi,
      effectiveBp,
      effectiveKi,
      effectiveStamina,
      hp,
      damage,
      kiBar,
      staminaBar,
      x,
      y,
      transformKiConsumption,
      hasKiControl,
      hasKiSuppression
    };
  }

  function formatNum(num, decimals = 2) {
    if (Number.isInteger(num)) return String(num);
    return Number(num.toFixed(decimals)).toString();
  }

  function renderDerivedHtml(derived) {
    let kiSub = `Base 5 × (1 + ${formatNum(derived.effectiveKi, 2)})`;
    if (derived.hasKiSuppression) kiSub += ` • KI Suppression (-20%)`;

    let stamSub = `Base 5 × (1 + ${formatNum(derived.effectiveStamina, 2)})`;
    if (derived.hasKiSuppression) stamSub += ` • KI Suppression (+20%)`;

    let drainMain = `${formatNum(derived.transformKiConsumption, 4)} KI/turno`;
    let drainSub = `${derived.x} × ${formatNum(derived.y, 4)} • y = 0.01 × ${formatNum(derived.effectiveBp, 2)}`;

    if (derived.transformId !== "base" && !derived.drainsKi) {
      drainMain = `0 KI/turno (Sem dreno)`;
      drainSub = `Transformação permanente da linhagem Arcosiana`;
    } else if (derived.hasKiControl && derived.transformKiConsumption > 0) {
      drainSub += ` • KI Control (-10%)`;
    }

    return `
      <div class="derived-card">
        <span>HP Máximo</span>
        <strong>${formatNum(derived.hp, 2)}</strong>
        <small>Base 100 × (1 + 0.01 × ${formatNum(derived.effectiveBp, 2)})</small>
      </div>
      <div class="derived-card">
        <span>Dano (Damage)</span>
        <strong>${formatNum(derived.damage, 2)}</strong>
        <small>Base 5 × (1 + 0.1 × ${formatNum(derived.effectiveBp, 2)})</small>
      </div>
      <div class="derived-card">
        <span>Barra de KI</span>
        <strong>${formatNum(derived.kiBar, 2)}</strong>
        <small>${kiSub}</small>
      </div>
      <div class="derived-card">
        <span>Barra de Stamina</span>
        <strong>${formatNum(derived.staminaBar, 2)}</strong>
        <small>${stamSub}</small>
      </div>
      <div class="derived-card wide">
        <span>Consumo de KI da Transformação / Turno</span>
        <strong>${drainMain}</strong>
        <small>${drainSub}</small>
      </div>
    `;
  }

  function readPerchanceList(listName, fallback) {
    try {
      const listObj = window[listName];
      if (!listObj) return fallback;
      const items = [];
      for (let i = 0; i < 60; i++) {
        const val = listObj.selectOne ? listObj.selectOne.toString() : "";
        if (val && !items.includes(val)) items.push(val);
      }
      return items.length ? items : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function populateSelects() {
    const racas = readPerchanceList("racas", Object.keys(RACE_CONFIG));
    const auras = readPerchanceList("aura_cor", Object.keys(AURA_COLORS));

    fillSelect("char-race", racas);
    fillSelect("char-aura", auras);
  }

  function fillSelect(id, options) {
    const el = document.getElementById(id);
    el.innerHTML = "";
    options.forEach(opt => {
      const option = document.createElement("option");
      option.value = opt;
      option.textContent = opt;
      el.appendChild(option);
    });
  }

  function getSpentPoints() {
    return (
      (state.stats.bp - state.minStats.bp) +
      (state.stats.stamina - state.minStats.stamina) +
      (state.stats.ki - state.minStats.ki)
    );
  }

  function onRaceChange() {
    const race = document.getElementById("char-race").value;
    const cfg = getRaceConfig(race);
    const levelBonus = (state.level - 1) * cfg.pointsPerLevel;
    const hadSpentPoints = getSpentPoints() > 0;

    state.stats = { ...BASE_MIN_STATS };
    state.minStats = { ...BASE_MIN_STATS };
    state.pointsLeft = cfg.startPoints + levelBonus;
    state.equippedTechniques = [];
    state.equippedTransformations = [];
    state.claimedMilestoneUnlocks = 0;

    if (hadSpentPoints) {
      setFeedback("Atributos resetados para os pontos disponíveis da nova raça.", "ok");
    } else {
      setFeedback("", "");
    }

    ensureDefaultVisuals(race, false);
    renderVisualButtons();
    syncCreationTransformSelect();
    renderStats();
    updatePreview();
  }

  function showScreen(id) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
  }

  function goToMenu() {
    checkSavedButton();
    showScreen("view-menu");
  }

  function goToCreation() {
    showScreen("view-create");
    renderVisualButtons();
    syncCreationTransformSelect();
    renderStats();
    updatePreview();
  }

  function changeStat(key, delta) {
    const currentVal = state.stats[key];
    const minVal = state.minStats[key];

    if (delta > 0) {
      if (state.pointsLeft <= 0) {
        setFeedback("Sem pontos disponíveis.", "err");
        return;
      }
      state.stats[key] = currentVal + 1;
      state.pointsLeft -= 1;
      setFeedback("", "");
    } else if (delta < 0) {
      if (currentVal <= minVal) {
        setFeedback("Não é possível reduzir abaixo do valor base atual.", "err");
        return;
      }
      state.stats[key] = currentVal - 1;
      state.pointsLeft += 1;
      setFeedback("", "");
    }

    renderStats();
  }

  function testLevelUp() {
    const race = document.getElementById("char-race").value;
    const cfg = getRaceConfig(race);

    state.level += 1;
    state.pointsLeft += cfg.pointsPerLevel;
    renderStats();

    const milestoneNote = state.level % LEVELS_PER_NEW_TECH === 0
      ? ` • 🎉 Marco de LV ${state.level}: +1 nova técnica desbloqueável na ficha!`
      : "";

    setFeedback(
      `Level Up! Agora você é LV ${state.level} (+${cfg.pointsPerLevel} pts; ${cfg.xpPerLevel} XP/lv)${milestoneNote}`,
      "ok"
    );
  }

  function resetCreation() {
    document.getElementById("char-name").value = "";
    document.getElementById("char-bio").value = "";
    populateSelects();

    const race = document.getElementById("char-race").value;
    const cfg = getRaceConfig(race);

    state.level = 1;
    state.xp = 0;
    state.pointsLeft = cfg.startPoints;
    state.stats = { ...BASE_MIN_STATS };
    state.minStats = { ...BASE_MIN_STATS };
    state.visuals = {};
    state.equippedTechniques = [];
    state.equippedTransformations = [];
    state.claimedMilestoneUnlocks = 0;

    ensureDefaultVisuals(race, false);
    renderVisualButtons();
    syncCreationTransformSelect();
    renderStats();
    updatePreview();
    setFeedback("Ficha redefinida.", "ok");
  }

  function renderStats() {
    const race = document.getElementById("char-race").value;
    const cfg = getRaceConfig(race);
    const transformId = document.getElementById("char-transform").value || "base";
    const derived = calculateDerivedStats(state.stats, transformId, []);

    document.getElementById("points-left").textContent = state.pointsLeft;
    document.getElementById("create-lv-badge").textContent = `LV ${state.level}`;
    document.getElementById("val-bp").textContent = state.stats.bp;
    document.getElementById("val-stamina").textContent = state.stats.stamina;
    document.getElementById("val-ki").textContent = state.stats.ki;
    document.getElementById("btn-test-lv").textContent = `+ Simular Level Up (+${cfg.pointsPerLevel} Pontos)`;
    document.getElementById("derived-grid").innerHTML = renderDerivedHtml(derived);
  }

  function getVisualSummaryList(race) {
    const cfg = getRaceConfig(race);
    return cfg.customFields.map(field => ({
      label: field.label,
      value: state.visuals[field.key] || field.options[0]
    }));
  }

  function renderPortrait({ race, aura }) {
    const auraTint = AURA_COLORS[aura] || "rgba(255, 255, 255, 0.12)";
    const layersEl = document.getElementById("portrait-layers");
    const visualItems = getVisualSummaryList(race);

    layersEl.innerHTML = `
      <div style="
        position:absolute;
        inset:0;
        background: radial-gradient(circle at 50% 45%, ${auraTint}, transparent 70%);
      "></div>
    `;

    document.getElementById("portrait-tags").innerHTML = visualItems
      .map(item => `<span class="portrait-chip">${item.label}: <strong>${item.value}</strong></span>`)
      .join("");

    document.getElementById("portrait-race-label").textContent = `${race} • Aura ${aura}`;
    document.getElementById("portrait-style-label").textContent = visualItems
      .map(item => `${item.label}: ${item.value}`)
      .join(" • ");
  }

  function updatePreview() {
    const name = document.getElementById("char-name").value.trim() || "Guerreiro Sem Nome";
    const race = document.getElementById("char-race").value;
    const cfg = getRaceConfig(race);
    const aura = document.getElementById("char-aura").value;
    const bio = document.getElementById("char-bio").value.trim() || "Sem descrição definida ainda.";
    const visualItems = getVisualSummaryList(race);

    document.getElementById("race-rule-box").innerHTML = `
      <strong>${race}:</strong> Inicia com <strong>${cfg.startPoints} pts</strong> •
      Ganha <strong>+${cfg.pointsPerLevel} pts/lv</strong> (${cfg.xpPerLevel} XP/lv)<br>
      Slots: <strong>${cfg.techniqueSlots} Técnicas</strong> •
      <strong>${cfg.transformationSlots} Transformações</strong> •
      <strong>+1 Técnica a cada ${LEVELS_PER_NEW_TECH} LVs</strong>
    `;

    document.getElementById("prev-name").textContent = name;
    document.getElementById("prev-race").textContent = race;
    document.getElementById("prev-meta").textContent =
      `Aura: ${aura} • ` + visualItems.map(v => `${v.label}: ${v.value}`).join(" • ");
    document.getElementById("prev-bio").textContent = bio;

    renderPortrait({ race, aura });
  }

  function setFeedback(msg, type) {
    const el = document.getElementById("feedback-msg");
    el.textContent = msg;
    el.className = "feedback" + (type ? ` ${type}` : "");
  }
