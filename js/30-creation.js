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

    const effectiveBp = Math.round(baseStats.bp * mult);
    const effectiveKi = Math.round(baseStats.ki * mult);
    const effectiveStamina = Math.round(baseStats.stamina * mult);

    const hp = Math.round(100 * (1 + 0.02 * effectiveStamina));
    const damage = Math.round(5 * (1 + 0.1 * effectiveBp));

    let kiBar = 5 * (1 + effectiveKi);
    let staminaBar = 5 * (1 + effectiveStamina);

    if (hasKiSuppression) {
      kiBar = kiBar * 0.8;
      staminaBar = staminaBar * 1.2;
    }

    kiBar = Math.round(kiBar);
    staminaBar = Math.round(staminaBar);

    const isTransformed = tf.id !== "base";
    const x = (isTransformed && tf.drainsKi) ? mult : 0;
    const y = (isTransformed && tf.drainsKi) ? (0.01 * effectiveBp) : 0;
    let rawTransformKi = x * y;

    if (hasKiControl && rawTransformKi > 0) {
      rawTransformKi = rawTransformKi * 0.9;
    }

    const transformKiConsumption = rawTransformKi > 0
      ? Math.max(1, Math.round(rawTransformKi))
      : 0;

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

  function formatNum(num, decimals = 0) {
    if (decimals === 0) return String(Math.round(Number(num) || 0));
    if (Number.isInteger(num)) return String(num);
    return Number(num.toFixed(decimals)).toString();
  }

  function renderDerivedHtml(derived) {
    let kiSub = `Base 5 × (1 + ${Math.round(derived.effectiveKi)})`;
    if (derived.hasKiSuppression) kiSub += ` • KI Suppression (-20%)`;

    let stamSub = `Base 5 × (1 + ${Math.round(derived.effectiveStamina)})`;
    if (derived.hasKiSuppression) stamSub += ` • KI Suppression (+20%)`;

    let drainMain = `${Math.round(derived.transformKiConsumption)} KI/turno`;
    let drainSub = `${derived.x} × (0,01 × ${Math.round(derived.effectiveBp)} BP)`;

    if (derived.transformId !== "base" && !derived.drainsKi) {
      drainMain = `0 KI/turno (Sem dreno)`;
      drainSub = `Transformação permanente da linhagem Arcosiana`;
    } else if (derived.hasKiControl && derived.transformKiConsumption > 0) {
      drainSub += ` • KI Control (-10%)`;
    }

    return `
      <div class="derived-card">
        <span>HP Máximo</span>
        <strong>${Math.round(derived.hp)}</strong>
        <small>Base 100 × (1 + 0,02 × ${Math.round(derived.effectiveStamina)} Stamina)</small>
      </div>
      <div class="derived-card">
        <span>Dano (Damage)</span>
        <strong>${Math.round(derived.damage)}</strong>
        <small>Base 5 × (1 + 0,1 × ${Math.round(derived.effectiveBp)})</small>
      </div>
      <div class="derived-card">
        <span>Barra de KI</span>
        <strong>${Math.round(derived.kiBar)}</strong>
        <small>${kiSub}</small>
      </div>
      <div class="derived-card">
        <span>Barra de Stamina</span>
        <strong>${Math.round(derived.staminaBar)}</strong>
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
    if (id !== "view-explore-run" && typeof closePartySheetModal === "function") {
      closePartySheetModal();
    }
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

    const nextXpReq = getXpRequiredForLevel(race, state.level);
    const milestoneNote = state.level % LEVELS_PER_NEW_TECH === 0
      ? ` • 🎉 Marco de LV ${state.level}: +1 nova técnica desbloqueável na ficha!`
      : "";

    setFeedback(
      `Level Up! Agora você é LV ${state.level} (+${cfg.pointsPerLevel} pts; Próx. LV: ${nextXpReq} XP)${milestoneNote}`,
      "ok"
    );
    updatePreview();
  }

  function resetCreation() {
    document.getElementById("char-name").value = "";
    document.getElementById("char-bio").value = "";
    populateSelects();

    const race = document.getElementById("char-race").value;
    const cfg = getRaceConfig(race);

    state.level = 1;
    state.xp = 0;
    state.zeni = 0;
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

  function renderPortrait({ name, race, aura }) {
    const auraTint = AURA_COLORS[aura] || "rgba(255, 255, 255, 0.12)";
    const layersEl = document.getElementById("portrait-layers");

    if (layersEl) {
      layersEl.innerHTML = `
        <div style="
          position:absolute;
          inset:0;
          background: radial-gradient(circle at 50% 45%, ${auraTint}, transparent 70%);
        "></div>
      `;
    }

    const nameEl = document.getElementById("portrait-name-label");
    if (nameEl) nameEl.textContent = name || "Guerreiro Sem Nome";

    const raceEl = document.getElementById("portrait-race-label");
    if (raceEl) raceEl.textContent = race;
  }

  function toggleRaceXpChart() {
    const panel = document.getElementById("race-xp-chart-panel");
    const btn = document.getElementById("btn-toggle-xp-chart");
    if (!panel) return;

    const isOpening = panel.classList.contains("hidden");
    if (isOpening) {
      panel.classList.remove("hidden");
      if (btn) btn.textContent = "📉 Ocultar Gráfico de Progressão de XP";
      renderRaceXpChart();
    } else {
      panel.classList.add("hidden");
      if (btn) btn.textContent = "📈 Ver Gráfico de Progressão de XP por Raça";
    }
  }

  function formatCompactXp(val) {
    const n = Math.round(Number(val) || 0);
    if (n >= 1000000) return `${Math.round(n / 100000) / 10}M`;
    if (n >= 10000) return `${Math.round(n / 1000)}k`;
    if (n >= 1000) return `${Math.round(n / 100) / 10}k`;
    return String(n);
  }

  function renderRaceXpChart() {
    const panel = document.getElementById("race-xp-chart-panel");
    if (!panel || panel.classList.contains("hidden")) return;

    const selectedRace = document.getElementById("char-race")?.value || DEFAULT_RACE;
    const maxLevel = 50;
    const levels = Array.from({ length: maxLevel }, (_, i) => i + 1);
    const raceNames = Object.keys(RACE_CONFIG);

    const series = raceNames.map(raceName => {
      const cfg = RACE_CONFIG[raceName];
      const values = levels.map(lv => getXpRequiredForLevel(raceName, lv));
      return {
        raceName,
        shortName: raceName === "Terráqueo / Humano" ? "Terráqueo" : raceName,
        color: cfg.chartColor || "#38bdf8",
        earlyPct: Math.round((cfg.xpGrowthBefore10 || 0) * 100),
        latePct: Math.round((cfg.xpGrowthAfter10 || 0) * 100),
        values
      };
    });

    const maxXp = Math.max(...series.flatMap(s => s.values), 100);
    // Usa escala logarítmica suave no gráfico para que LV 1..50 fiquem legíveis sem esmagar raças menores
    const logMax = Math.log10(maxXp + 1);

    const svgW = 360;
    const svgH = 190;
    const padL = 44;
    const padR = 12;
    const padT = 14;
    const padB = 26;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;

    const xAt = lv => padL + ((lv - 1) / (maxLevel - 1)) * plotW;
    const yAt = val => {
      const ratio = Math.log10(Math.max(0, val) + 1) / logMax;
      return padT + plotH - ratio * plotH;
    };

    // Linhas de grade horizontais em escala legível até o teto do LV 50
    const yTickRatios = [0, 0.25, 0.5, 0.75, 1];
    const yTicks = yTickRatios.map(ratio => {
      const val = Math.round(Math.pow(10, ratio * logMax) - 1);
      const y = padT + plotH - ratio * plotH;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${svgW - padR}" y2="${y.toFixed(1)}" stroke="rgba(148,163,184,0.16)" stroke-width="1" />
        <text x="${padL - 5}" y="${(y + 3).toFixed(1)}" fill="#94a3b8" font-size="8" text-anchor="end">${formatCompactXp(val)}</text>
      `;
    }).join("");

    // Rótulos do eixo X + linha vertical de transição no LV 10
    const xTickLevels = [1, 10, 20, 30, 40, 50];
    const xTicks = xTickLevels.map(lv => {
      const x = xAt(lv);
      return `<text x="${x.toFixed(1)}" y="${svgH - 8}" fill="${lv === 10 ? "#fbbf24" : "#94a3b8"}" font-size="8.5" font-weight="${lv === 10 ? "700" : "400"}" text-anchor="middle">LV ${lv}</text>`;
    }).join("");

    const xLv10 = xAt(10);
    const lv10Guide = `
      <line x1="${xLv10.toFixed(1)}" y1="${padT}" x2="${xLv10.toFixed(1)}" y2="${padT + plotH}" stroke="rgba(251,191,36,0.55)" stroke-width="1" stroke-dasharray="3,3" />
      <text x="${(xLv10 + 3).toFixed(1)}" y="${padT + 9}" fill="#fbbf24" font-size="8" font-weight="700">&gt; LV 10</text>
    `;

    // Desenha primeiro as raças não selecionadas e a selecionada por último (em destaque por cima)
    const orderedSeries = [
      ...series.filter(s => s.raceName !== selectedRace),
      ...series.filter(s => s.raceName === selectedRace)
    ];

    const linesSvg = orderedSeries.map(s => {
      const isSelected = s.raceName === selectedRace;
      const points = s.values
        .map((val, idx) => `${xAt(idx + 1).toFixed(1)},${yAt(val).toFixed(1)}`)
        .join(" ");
      const strokeW = isSelected ? 2.6 : 1.5;
      const opacity = isSelected ? 1 : 0.72;
      const dots = [1, 10, 25, 50].map(lv => {
        const cx = xAt(lv).toFixed(1);
        const cy = yAt(s.values[lv - 1]).toFixed(1);
        const r = isSelected ? 3 : 2;
        return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${s.color}" opacity="${opacity}"><title>${s.shortName} LV ${lv}: ${s.values[lv - 1]} XP</title></circle>`;
      }).join("");

      return `
        <polyline fill="none" stroke="${s.color}" stroke-width="${strokeW}" stroke-linejoin="round" stroke-linecap="round" opacity="${opacity}" points="${points}" />
        ${dots}
      `;
    }).join("");

    const tableRowsHtml = series.map(s => {
      const isSelected = s.raceName === selectedRace;
      return `
        <tr class="${isSelected ? "active-race" : ""}">
          <td>
            <span class="xp-race-name-cell">
              <span class="xp-chart-dot" style="background:${s.color}"></span>
              ${s.shortName}
            </span>
          </td>
          <td class="num">+${s.earlyPct}%/+${s.latePct}%</td>
          <td class="num">${formatCompactXp(s.values[0])}</td>
          <td class="num">${formatCompactXp(s.values[9])}</td>
          <td class="num">${formatCompactXp(s.values[24])}</td>
          <td class="num">${formatCompactXp(s.values[49])}</td>
        </tr>
      `;
    }).join("");

    panel.innerHTML = `
      <div class="xp-chart-header">
        <strong>📈 Progressão de XP por Raça (LV 1 → LV 50)</strong>
        <button type="button" class="xp-chart-close" title="Fechar gráfico" onclick="toggleRaceXpChart()">✕</button>
      </div>
      <div class="xp-chart-svg-wrap">
        <svg class="xp-chart-svg" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="Gráfico comparativo de XP por raça do nível 1 ao 50">
          ${yTicks}
          ${lv10Guide}
          ${linesSvg}
          ${xTicks}
        </svg>
      </div>
      <div class="xp-chart-note">
        XP necessário para avançar de nível (escala proporcional até o LV 50). A linha pontilhada marca o <strong>LV 10</strong>, onde o percentual de subida por nível aumenta em todas as raças.
      </div>
      <table class="xp-chart-table">
        <thead>
          <tr>
            <th>Raça</th>
            <th class="num">≤10/&gt;10</th>
            <th class="num">LV 1</th>
            <th class="num">LV 10</th>
            <th class="num">LV 25</th>
            <th class="num">LV 50</th>
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>
    `;
  }

  function updatePreview() {
    const name = document.getElementById("char-name").value.trim() || "Guerreiro Sem Nome";
    const race = document.getElementById("char-race").value;
    const cfg = getRaceConfig(race);
    const aura = document.getElementById("char-aura").value;
    const bio = document.getElementById("char-bio").value.trim() || "Sem descrição definida ainda.";
    const visualItems = getVisualSummaryList(race);
    const earlyPct = Math.round((cfg.xpGrowthBefore10 || 0) * 100);
    const latePct = Math.round((cfg.xpGrowthAfter10 || 0) * 100);
    const currentXpReq = getXpRequiredForLevel(race, state.level);

    document.getElementById("race-rule-box").innerHTML = `
      <strong>${race}:</strong> Inicia com <strong>${cfg.startPoints} pts</strong> •
      Ganha <strong>+${cfg.pointsPerLevel} pts/lv</strong> (${currentXpReq} XP no LV ${state.level} • +${earlyPct}%/lv, +${latePct}% após LV 10)<br>
      Slots: <strong>${cfg.techniqueSlots} Técnicas</strong> •
      <strong>${cfg.transformationSlots} Transformações</strong> •
      <strong>+1 Técnica a cada ${LEVELS_PER_NEW_TECH} LVs</strong>
    `;

    document.getElementById("prev-name").textContent = name;
    document.getElementById("prev-race").textContent = race;
    document.getElementById("prev-meta").textContent =
      `Aura: ${aura} • ` + visualItems.map(v => `${v.label}: ${v.value}`).join(" • ");
    document.getElementById("prev-bio").textContent = bio;

    renderPortrait({ name, race, aura });
    renderRaceXpChart();
  }

  function setFeedback(msg, type) {
    const el = document.getElementById("feedback-msg");
    el.textContent = msg;
    el.className = "feedback" + (type ? ` ${type}` : "");
  }
