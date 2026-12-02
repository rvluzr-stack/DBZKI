  function confirmCharacter() {
    const name = document.getElementById("char-name").value.trim();
    if (!name) {
      setFeedback("Digite um nome para o personagem antes de confirmar.", "err");
      return;
    }

    const race = document.getElementById("char-race").value;
    const cfg = getRaceConfig(race);
    const oozaruBlocked = isOozaruBlocked(race, state.visuals);

    const validTechs = Array.from({ length: cfg.techniqueSlots }, (_, i) => {
      const id = state.equippedTechniques[i] || "";
      return cfg.availableTechniques.includes(id) ? id : "";
    });

    const validTrans = Array.from({ length: cfg.transformationSlots }, (_, i) => {
      const id = state.equippedTransformations[i] || "";
      if (!cfg.availableTransformations.includes(id)) return "";
      if (id === "oozaru" && oozaruBlocked) return "";
      return id;
    });

    state.equippedTechniques = validTechs;
    state.equippedTransformations = validTrans;

    draftCharacter = {
      name,
      race,
      aura: document.getElementById("char-aura").value,
      bio: document.getElementById("char-bio").value.trim() || "Nenhuma história registrada.",
      visuals: { ...state.visuals },
      oozaruBlocked,
      level: state.level,
      xp: state.xp,
      zeni: state.zeni || 0,
      xpPerLevel: getXpRequiredForLevel(race, state.level),
      pointsPerLevel: cfg.pointsPerLevel,
      pointsLeft: state.pointsLeft,
      techniqueSlots: cfg.techniqueSlots,
      transformationSlots: cfg.transformationSlots,
      equippedTechniques: [...validTechs],
      equippedTransformations: [...validTrans],
      claimedMilestoneUnlocks: state.claimedMilestoneUnlocks,
      stats: { ...state.stats },
      minStats: { ...BASE_MIN_STATS }
    };

    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(draftCharacter));
    } catch (e) {}

    renderLoadoutScreen(draftCharacter);
    showScreen("view-loadout");
  }

  function simulateLevelUpInLoadout() {
    if (!draftCharacter) return;
    const cfg = getRaceConfig(draftCharacter.race);

    draftCharacter.level += 1;
    draftCharacter.xpPerLevel = getXpRequiredForLevel(draftCharacter.race, draftCharacter.level);
    draftCharacter.pointsLeft += cfg.pointsPerLevel;
    state.level = draftCharacter.level;
    state.pointsLeft = draftCharacter.pointsLeft;

    renderLoadoutScreen(draftCharacter);

    const fb = document.getElementById("loadout-feedback");
    if (draftCharacter.level % LEVELS_PER_NEW_TECH === 0) {
      fb.textContent = `Level Up! LV ${draftCharacter.level} alcançado — você desbloqueou 1 nova técnica!`;
    } else {
      fb.textContent = `Level Up! LV ${draftCharacter.level} (+${cfg.pointsPerLevel} pontos disponíveis na edição).`;
    }
    fb.className = "feedback ok";
  }

  function renderLoadoutScreen(char) {
    const cfg = getRaceConfig(char.race);
    const visualItems = cfg.customFields.map(f => ({
      label: f.label,
      value: char.visuals[f.key] || f.options[0]
    }));

    document.getElementById("loadout-lv-badge").textContent = `LV ${char.level}`;
    document.getElementById("sum-name").textContent = char.name;
    document.getElementById("sum-race").textContent = char.race;
    document.getElementById("sum-bio").textContent = char.bio;
    document.getElementById("sum-points-badge").textContent = `${char.pointsLeft} pts livres`;

    document.getElementById("sum-visual-list").innerHTML = [
      { label: "Aura", value: char.aura },
      ...visualItems
    ].map(item => `
      <div class="visual-summary-item">
        <span>${item.label}</span>
        <strong>${item.value}</strong>
      </div>
    `).join("");

    const oozaruEl = document.getElementById("sum-oozaru-status");
    if (cfg.hasTailOption) {
      oozaruEl.classList.remove("hidden");
      if (char.oozaruBlocked) {
        oozaruEl.className = "oozaru-banner locked";
        oozaruEl.textContent = "🔒 Forma Oozaru: BLOQUEADA (personagem criado sem cauda).";
      } else {
        oozaruEl.className = "oozaru-banner unlocked";
        oozaruEl.textContent = `🐒 Forma Oozaru: APTA (Cauda: ${char.visuals.cauda}).`;
      }
    } else {
      oozaruEl.className = "oozaru-banner hidden";
    }

    document.getElementById("sum-base-stats").innerHTML = `
      <div class="ready-stat-box"><span>BP</span><strong>${char.stats.bp}</strong></div>
      <div class="ready-stat-box"><span>STAMINA</span><strong>${char.stats.stamina}</strong></div>
      <div class="ready-stat-box"><span>KI</span><strong>${char.stats.ki}</strong></div>
    `;

    renderMilestoneUnlockBox(char);
    renderLoadoutSlots(char);
    syncLoadoutSimSelect(char);
    renderLoadoutSummaryOnly();
  }

  function renderMilestoneUnlockBox(char) {
    const box = document.getElementById("milestone-unlock-box");
    const pending = getPendingMilestoneUnlocks(char.level, char.claimedMilestoneUnlocks);

    if (pending <= 0) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }

    const cfg = getRaceConfig(char.race);
    const equippedIds = char.equippedTechniques.filter(Boolean);
    const learnableIds = cfg.availableTechniques.filter(id => !equippedIds.includes(id));
    const slotsAreFull = equippedIds.length >= char.techniqueSlots;

    box.classList.remove("hidden");

    if (!learnableIds.length) {
      box.innerHTML = `
        <div class="milestone-title">
          <strong>🎉 Desbloqueio de Técnica (Marco de Nível ${LEVELS_PER_NEW_TECH}x)</strong>
          <span class="pill">${pending} pendente</span>
        </div>
        <p>Você atingiu o marco de nível para aprender uma nova técnica, mas já possui todas as técnicas iniciais da sua raça equipadas!</p>
        <button type="button" class="btn btn-secondary btn-sm" onclick="dismissMilestoneUnlock()">
          Confirmar Marco (Aguardar Técnicas Avançadas)
        </button>
      `;
      return;
    }

    const newTechOptions = learnableIds.map(id => {
      const t = TECHNIQUES_DB[id];
      const costTxt = t.type === "passive" ? "Passiva" : `${t.kiCost} KI`;
      return `<option value="${id}">${t.name} (${costTxt})</option>`;
    }).join("");

    let replaceHtml = "";
    if (slotsAreFull) {
      const slotOptions = char.equippedTechniques.map((id, idx) => {
        const t = TECHNIQUES_DB[id];
        return `<option value="${idx}">Slot #${idx + 1}: ${t ? t.name : "Vazio"}</option>`;
      }).join("");

      replaceHtml = `
        <div>
          <label for="milestone-replace-slot">Remover técnica equipada (Slots Cheios)</label>
          <select id="milestone-replace-slot">${slotOptions}</select>
        </div>
      `;
    }

    box.innerHTML = `
      <div class="milestone-title">
        <strong>🎉 Nova Técnica Desbloqueada (A cada ${LEVELS_PER_NEW_TECH} Níveis)</strong>
        <span class="pill">${pending} pendente</span>
      </div>
      <p>
        ${slotsAreFull
          ? "Seus slots de técnicas estão <strong>cheios</strong>! Escolha a nova técnica e selecione qual técnica atual será removida para substituí-la."
          : "Você possui espaço livre nos slots. Escolha a nova técnica para adicioná-la diretamente à sua ficha."}
      </p>
      <div class="milestone-controls ${slotsAreFull ? "" : "single-col"}">
        <div>
          <label for="milestone-new-tech">Nova Técnica</label>
          <select id="milestone-new-tech">${newTechOptions}</select>
        </div>
        ${replaceHtml}
      </div>
      <button type="button" class="btn btn-primary btn-sm" onclick="claimMilestoneTechnique()">
        ${slotsAreFull ? "Substituir e Aprender Técnica" : "Aprender Técnica no Slot Livre"}
      </button>
    `;
  }

  function claimMilestoneTechnique() {
    if (!draftCharacter) return;
    const newTechEl = document.getElementById("milestone-new-tech");
    if (!newTechEl || !newTechEl.value) return;

    const newTechId = newTechEl.value;
    const emptyIdx = draftCharacter.equippedTechniques.findIndex(id => !id);

    if (emptyIdx !== -1) {
      draftCharacter.equippedTechniques[emptyIdx] = newTechId;
    } else {
      const replaceEl = document.getElementById("milestone-replace-slot");
      const targetSlot = replaceEl ? Number(replaceEl.value) : 0;
      draftCharacter.equippedTechniques[targetSlot] = newTechId;
    }

    draftCharacter.claimedMilestoneUnlocks = (draftCharacter.claimedMilestoneUnlocks || 0) + 1;
    state.equippedTechniques = [...draftCharacter.equippedTechniques];
    state.claimedMilestoneUnlocks = draftCharacter.claimedMilestoneUnlocks;

    renderLoadoutScreen(draftCharacter);

    const fb = document.getElementById("loadout-feedback");
    fb.textContent = `Técnica "${TECHNIQUES_DB[newTechId].name}" adicionada à ficha!`;
    fb.className = "feedback ok";
  }

  function dismissMilestoneUnlock() {
    if (!draftCharacter) return;
    draftCharacter.claimedMilestoneUnlocks = (draftCharacter.claimedMilestoneUnlocks || 0) + 1;
    state.claimedMilestoneUnlocks = draftCharacter.claimedMilestoneUnlocks;
    renderLoadoutScreen(draftCharacter);
  }

  function syncLoadoutSimSelect(char) {
    const simSelect = document.getElementById("loadout-sim-transform");
    const prev = simSelect.value;
    const equippedTrans = char.equippedTransformations
      .filter(Boolean)
      .map(id => TRANSFORMATIONS_DB[id])
      .filter(Boolean);

    const opts = [
      `<option value="base">Forma Base (1x)</option>`,
      ...equippedTrans.map(tf => `<option value="${tf.id}">${tf.name} (${tf.totalMultiplier}x)</option>`)
    ];

    simSelect.innerHTML = opts.join("");
    if (equippedTrans.some(t => t.id === prev)) {
      simSelect.value = prev;
    } else {
      simSelect.value = "base";
    }
  }

  function renderLoadoutSummaryOnly() {
    if (!draftCharacter) return;
    const simTfId = document.getElementById("loadout-sim-transform").value || "base";
    const equippedTechIds = draftCharacter.equippedTechniques.filter(Boolean);
    const derived = calculateDerivedStats(draftCharacter.stats, simTfId, equippedTechIds);

    const passives = equippedTechIds
      .map(id => TECHNIQUES_DB[id])
      .filter(t => t && t.type === "passive");

    document.getElementById("sum-passives-badges").innerHTML = passives.length
      ? passives.map(p => `<span class="passive-badge">✦ Passiva Ativa: ${p.name}</span>`).join("")
      : "";

    document.getElementById("sum-derived-stats").innerHTML = renderDerivedHtml(derived);
  }

  function renderLoadoutSlots(char) {
    const cfg = getRaceConfig(char.race);
    const equippedTechIds = char.equippedTechniques.filter(Boolean);
    const equippedTransIds = char.equippedTransformations.filter(Boolean);
    const hasKiControl = equippedTechIds.includes("ki_control");
    const baseDerived = calculateDerivedStats(char.stats, "base", equippedTechIds);

    document.getElementById("tech-slot-count").textContent = `${equippedTechIds.length} / ${char.techniqueSlots}`;
    document.getElementById("trans-slot-count").textContent = `${equippedTransIds.length} / ${char.transformationSlots}`;

    document.getElementById("tech-slots-container").innerHTML = Array.from({ length: char.techniqueSlots }, (_, idx) => {
      const currentId = char.equippedTechniques[idx] || "";
      const tech = TECHNIQUES_DB[currentId];

      const optionsHtml = cfg.availableTechniques.map(tId => {
        const item = TECHNIQUES_DB[tId];
        const alreadyEquippedElsewhere = equippedTechIds.includes(tId) && currentId !== tId;
        const typeLabel = item.type === "passive" ? "Passiva" : `${item.kiCost} KI`;
        return `
          <option value="${tId}" ${currentId === tId ? "selected" : ""} ${alreadyEquippedElsewhere ? "disabled" : ""}>
            ${item.name} (${typeLabel})${alreadyEquippedElsewhere ? " [Equipada]" : ""}
          </option>
        `;
      }).join("");

      let detailHtml = `<div class="slot-desc-box">Slot vazio. Escolha uma técnica inicial de <strong>${char.race}</strong> acima.</div>`;
      if (tech) {
        const finalKiCost = hasKiControl && tech.kiCost > 0
          ? Math.round(tech.kiCost * 0.9)
          : Math.round(tech.kiCost);

        const tags = [];
        if (tech.type === "passive") {
          tags.push(`<span class="skill-tag passive">Habilidade Passiva</span>`);
        } else {
          tags.push(`<span class="skill-tag ki">Custo: ${finalKiCost} KI${hasKiControl && tech.kiCost > 0 ? " (-10%)" : ""}</span>`);
          tags.push(`<span class="skill-tag">Alvo: ${tech.target}</span>`);
        }

        if (tech.damageMult > 0) {
          const estDmg = Math.max(1, Math.round(baseDerived.damage * tech.damageMult));
          if (tech.hits) {
            tags.push(`<span class="skill-tag dmg">Dano: ${estDmg} × ${tech.hits} esferas (Base)</span>`);
          } else {
            tags.push(`<span class="skill-tag dmg">Dano Estimado: ${estDmg} (Base)</span>`);
          }
        }
        if (tech.unblockable) {
          tags.push(`<span class="skill-tag dmg">Indefensável</span>`);
        }

        detailHtml = `
          <div class="slot-desc-box">
            ${tech.description}
            <div class="slot-tags">${tags.join("")}</div>
          </div>
        `;
      }

      const cardClass = tech
        ? (tech.type === "passive" ? "slot-card passive-filled" : "slot-card filled")
        : "slot-card";

      return `
        <div class="${cardClass}">
          <div class="slot-card-top">
            <strong>Slot de Técnica #${idx + 1}</strong>
            <select class="slot-select" onchange="onSlotChange('tech', ${idx}, this.value)">
              <option value="">-- Selecionar Técnica --</option>
              ${optionsHtml}
            </select>
          </div>
          ${detailHtml}
        </div>
      `;
    }).join("");

    if (!cfg.availableTransformations.length) {
      document.getElementById("trans-slots-container").innerHTML = `
        <div class="human-no-transform">
          <strong>${char.race}</strong> possui ${char.transformationSlots} slot de transformação reservado na ficha, mas humanos iniciam sem nenhuma transformação.
        </div>
      `;
      return;
    }

    document.getElementById("trans-slots-container").innerHTML = Array.from({ length: char.transformationSlots }, (_, idx) => {
      const currentId = char.equippedTransformations[idx] || "";
      const tf = TRANSFORMATIONS_DB[currentId];

      const optionsHtml = cfg.availableTransformations.map(tfId => {
        const item = TRANSFORMATIONS_DB[tfId];
        const alreadyEquippedElsewhere = equippedTransIds.includes(tfId) && currentId !== tfId;
        const tailLocked = item.requiresTail && char.oozaruBlocked;
        const missingReqForm = item.requiresForm && !equippedTransIds.includes(item.requiresForm);

        let suffix = `(${item.totalMultiplier}x)`;
        if (tailLocked) suffix = "[Bloqueada - Sem Cauda]";
        else if (missingReqForm) suffix = `[Requer ${TRANSFORMATIONS_DB[item.requiresForm].name}]`;
        else if (alreadyEquippedElsewhere) suffix = "[Equipada]";

        const disabled = alreadyEquippedElsewhere || tailLocked || missingReqForm;

        return `
          <option value="${tfId}" ${currentId === tfId ? "selected" : ""} ${disabled ? "disabled" : ""}>
            ${item.name} ${suffix}
          </option>
        `;
      }).join("");

      let detailHtml = `<div class="slot-desc-box">Slot vazio. Selecione uma transformação disponível para <strong>${char.race}</strong>.</div>`;
      if (tf) {
        const tags = [
          `<span class="skill-tag dmg">Multiplicador Total: ${tf.totalMultiplier}x</span>`,
          tf.drainsKi
            ? `<span class="skill-tag ki">Consome KI/turno (x × y)</span>`
            : `<span class="skill-tag safe">Sem consumo de KI/turno</span>`
        ];
        if (tf.permanent) {
          tags.push(`<span class="skill-tag passive">Permanente (Não regride)</span>`);
        }

        detailHtml = `
          <div class="slot-desc-box">
            ${tf.description}
            <div class="slot-tags">${tags.join("")}</div>
          </div>
        `;
      }

      return `
        <div class="slot-card ${tf ? "filled" : ""}">
          <div class="slot-card-top">
            <strong>Slot de Transformação #${idx + 1}</strong>
            <select class="slot-select" onchange="onSlotChange('trans', ${idx}, this.value)">
              <option value="">-- Selecionar Transformação --</option>
              ${optionsHtml}
            </select>
          </div>
          ${detailHtml}
        </div>
      `;
    }).join("");
  }

  function onSlotChange(type, index, value) {
    if (!draftCharacter) return;

    if (type === "tech") {
      draftCharacter.equippedTechniques[index] = value;
      state.equippedTechniques = [...draftCharacter.equippedTechniques];
    } else {
      draftCharacter.equippedTransformations[index] = value;

      let changed = true;
      while (changed) {
        changed = false;
        const equipped = draftCharacter.equippedTransformations.filter(Boolean);
        draftCharacter.equippedTransformations = draftCharacter.equippedTransformations.map(tfId => {
          if (!tfId) return "";
          const tf = TRANSFORMATIONS_DB[tfId];
          if (tf && tf.requiresForm && !equipped.includes(tf.requiresForm)) {
            changed = true;
            return "";
          }
          return tfId;
        });
      }

      state.equippedTransformations = [...draftCharacter.equippedTransformations];
    }

    renderMilestoneUnlockBox(draftCharacter);
    renderLoadoutSlots(draftCharacter);
    syncLoadoutSimSelect(draftCharacter);
    renderLoadoutSummaryOnly();
  }

  function saveAndReturnMenu() {
    if (!draftCharacter) return;
    const equippedTechIds = draftCharacter.equippedTechniques.filter(Boolean);
    draftCharacter.derived = calculateDerivedStats(draftCharacter.stats, "base", equippedTechIds);

    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(draftCharacter));
      const fb = document.getElementById("loadout-feedback");
      fb.textContent = "Ficha completa salva com sucesso!";
      fb.className = "feedback ok";
      setTimeout(() => {
        fb.textContent = "";
        goToMenu();
      }, 700);
    } catch (e) {
      goToMenu();
    }
  }

  function continueSavedChar() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const char = JSON.parse(raw);

      state.level = char.level || 1;
      state.xp = char.xp || 0;
      state.zeni = char.zeni || 0;
      state.pointsLeft = char.pointsLeft ?? 0;
      state.stats = { ...char.stats };
      state.minStats = { ...BASE_MIN_STATS };
      state.visuals = { ...(char.visuals || {}) };
      state.equippedTechniques = [...(char.equippedTechniques || [])];
      state.equippedTransformations = [...(char.equippedTransformations || [])];
      state.claimedMilestoneUnlocks = char.claimedMilestoneUnlocks || 0;

      document.getElementById("char-name").value = char.name || "";
      document.getElementById("char-bio").value = char.bio || "";
      if (char.race) document.getElementById("char-race").value = char.race;
      if (char.aura) document.getElementById("char-aura").value = char.aura;

      const race = document.getElementById("char-race").value;
      ensureDefaultVisuals(race, true);
      renderVisualButtons();
      syncCreationTransformSelect();

      draftCharacter = {
        ...char,
        xp: state.xp,
        xpPerLevel: getXpRequiredForLevel(race, state.level),
        zeni: state.zeni,
        visuals: { ...state.visuals },
        oozaruBlocked: isOozaruBlocked(race, state.visuals),
        equippedTechniques: [...state.equippedTechniques],
        equippedTransformations: [...state.equippedTransformations],
        claimedMilestoneUnlocks: state.claimedMilestoneUnlocks,
        minStats: { ...BASE_MIN_STATS }
      };

      renderLoadoutScreen(draftCharacter);
      showScreen("view-loadout");
    } catch (e) {}
  }

  function checkSavedButton() {
    const btn = document.getElementById("btn-continue");
    try {
      btn.disabled = !localStorage.getItem(SAVE_KEY);
    } catch (e) {
      btn.disabled = true;
    }
  }
