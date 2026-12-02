  // =========================================================================
  // 3. MENU DE EXPLORAÇÃO, INVENTÁRIO UNIVERSAL, SALAS & COMBATE POR TURNOS
  // =========================================================================
  function goToExploreMenu() {
    if (!draftCharacter) return;

    const equippedTechIds = draftCharacter.equippedTechniques.filter(Boolean);
    draftCharacter.derived = calculateDerivedStats(draftCharacter.stats, "base", equippedTechIds);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(draftCharacter)); } catch (e) {}

    const badgeText =
      `${draftCharacter.name} • LV ${draftCharacter.level} (BP ${draftCharacter.stats.bp}) • 🪙 ${draftCharacter.zeni || 0} Zeni`;
    const menuBadge = document.getElementById("explore-menu-char-badge");
    if (menuBadge) menuBadge.textContent = badgeText;
    const stagesBadge = document.getElementById("explore-stages-char-badge");
    if (stagesBadge) stagesBadge.textContent = badgeText;

    renderExploreDifficultyMenu();
    showScreen("view-explore-menu");
  }

  function backToLoadoutFromExploreMenu() {
    if (draftCharacter) {
      renderLoadoutScreen(draftCharacter);
      showScreen("view-loadout");
    } else {
      goToMenu();
    }
  }

  function openDifficultyStages(difficulty) {
    if (!DIFFICULTY_META[difficulty]) return;
    selectedExploreDifficulty = difficulty;

    const stagesInDiff = EXPLORE_STAGES.filter(s => s.difficulty === difficulty);
    if (stagesInDiff.length && !stagesInDiff.some(s => s.id === selectedStageId)) {
      selectedStageId = stagesInDiff[0].id;
    }

    if (draftCharacter) {
      const stagesBadge = document.getElementById("explore-stages-char-badge");
      if (stagesBadge) {
        stagesBadge.textContent =
          `${draftCharacter.name} • LV ${draftCharacter.level} (BP ${draftCharacter.stats.bp}) • 🪙 ${draftCharacter.zeni || 0} Zeni`;
      }
    }

    const titleEl = document.getElementById("explore-stages-title");
    if (titleEl) {
      titleEl.textContent = `Fases — Dificuldade ${difficulty}`;
    }

    renderExploreMenuStages();
    showScreen("view-explore-stages");
  }

  function backToExploreDifficulties() {
    renderExploreDifficultyMenu();
    showScreen("view-explore-menu");
  }

  function renderExploreDifficultyMenu() {
    const container = document.getElementById("difficulty-cards-container");
    if (!container) return;

    container.innerHTML = DIFFICULTY_ORDER.map(diffName => {
      const meta = DIFFICULTY_META[diffName];
      const stages = EXPLORE_STAGES.filter(s => s.difficulty === diffName);
      const totalRooms = getStageTotalRooms(diffName);
      const countText = stages.length === 1
        ? "1 fase disponível"
        : `${stages.length} fases disponíveis`;

      return `
        <button
          type="button"
          class="difficulty-select-card ${meta.diffClass}"
          onclick="openDifficultyStages('${diffName}')"
        >
          <div class="difficulty-card-top">
            <span class="diff-badge ${meta.diffClass}">${diffName}</span>
            <span class="pill">${totalRooms} Salas</span>
          </div>
          <h3>Dificuldade ${diffName}</h3>
          <p class="difficulty-card-desc">${meta.description}</p>
          <div class="difficulty-card-meta">
            <span>${meta.tagline}</span>
          </div>
          <div class="difficulty-card-footer">
            <strong>${countText}</strong>
            <span>Ver fases →</span>
          </div>
        </button>
      `;
    }).join("");
  }

  function selectExploreStage(stageId) {
    selectedStageId = stageId;
    renderExploreMenuStages();
  }

  function renderExploreMenuStages() {
    const listEl = document.getElementById("stages-list-container");
    const detailPanel = document.getElementById("stage-detail-panel");
    if (!listEl || !detailPanel) return;

    const stagesInDiff = EXPLORE_STAGES.filter(s => s.difficulty === selectedExploreDifficulty);
    if (!stagesInDiff.length) {
      listEl.innerHTML = `<p class="hint">Nenhuma fase cadastrada para a dificuldade ${selectedExploreDifficulty} ainda.</p>`;
      return;
    }

    if (!stagesInDiff.some(s => s.id === selectedStageId)) {
      selectedStageId = stagesInDiff[0].id;
    }

    listEl.innerHTML = stagesInDiff.map(stage => {
      const isSelected = stage.id === selectedStageId;
      return `
        <button type="button" class="stage-card ${isSelected ? "active" : ""}" onclick="selectExploreStage('${stage.id}')">
          <div class="stage-card-top">
            <strong>${stage.name}</strong>
            <span class="diff-badge ${stage.diffClass}">${stage.difficulty}</span>
          </div>
          <small>${stage.description}</small>
        </button>
      `;
    }).join("");

    const current = stagesInDiff.find(s => s.id === selectedStageId) || stagesInDiff[0];
    const diffBadge = document.getElementById("stage-detail-diff");
    diffBadge.textContent = current.difficulty;
    diffBadge.className = `diff-badge ${current.diffClass}`;

    document.getElementById("stage-detail-title").textContent = current.name;
    document.getElementById("stage-detail-boss").textContent = `Chefes: LV ${current.bossLevel}`;
    document.getElementById("stage-detail-desc").textContent = current.description;

    document.getElementById("stage-structure-box").innerHTML = `
      <strong>Estrutura de Salas:</strong> ${current.totalRoomsText}. Ao avançar de sala, os 5 tipos de evento competem entre si conforme as chances abaixo.
      <div class="rarity-legend-row">
        <span>Raridades (Inimigos, Chefes, Aliados & Itens):</span>
        ${Object.values(RARITY_CONFIG).map(cfg => `<span class="rarity-badge ${cfg.cssClass}">${cfg.label} ${cfg.weight}%</span>`).join("")}
      </div>
    `;

    const r = current.rates;
    const totalPct = r.enemies + r.allies + r.items + r.mentors + r.checkpoints;
    document.getElementById("stage-rates-sum").textContent = `Soma das chances: ${totalPct}%`;

    const rateEntries = [
      { label: "⚔️ Encontros de Inimigos", pct: r.enemies, barClass: "enemy" },
      { label: "🤝 Encontros de Aliados", pct: r.allies, barClass: "ally" },
      { label: "🎒 Aparições de Itens", pct: r.items, barClass: "item" },
      { label: "🥋 Encontros de Mestres", pct: r.mentors, barClass: "mentor" },
      { label: "⛺ Salas de Checkpoint", pct: r.checkpoints, barClass: "checkpoint", wide: true }
    ];

    document.getElementById("stage-rates-container").innerHTML = rateEntries.map(item => `
      <div class="rate-item ${item.wide ? "wide" : ""}">
        <div class="rate-top">
          <span>${item.label}</span>
          <strong>${item.pct}%</strong>
        </div>
        <div class="rate-bar-track">
          <div class="rate-bar-fill ${item.barClass}" style="width:${item.pct}%"></div>
        </div>
      </div>
    `).join("");

    document.getElementById("btn-enter-stage").textContent = `Entrar na Fase: ${current.name} →`;
  }

  function startStageExploration() {
    if (!draftCharacter) return;
    const stage = EXPLORE_STAGES.find(s => s.id === selectedStageId) || EXPLORE_STAGES[0];
    const equippedTechs = (draftCharacter.equippedTechniques || []).filter(Boolean);
    const equippedTrans = (draftCharacter.equippedTransformations || []).filter(Boolean);
    const derived = calculateDerivedStats(draftCharacter.stats, "base", equippedTechs);

    exploreRun.stage = stage;
    exploreRun.currentRoom = 1;
    exploreRun.zeni = draftCharacter.zeni || 0;
    exploreRun.inventory = [null, null, null];
    exploreRun.activeUseSlot = null;
    exploreRun.pendingItemId = null;
    exploreRun.pendingItemSwapMode = false;
    exploreRun.pendingAlly = null;
    exploreRun.pendingAllySwapMode = false;
    exploreRun.allyLastTestNote = "";
    exploreRun.currentMentorId = null;
    exploreRun.mentorSelectedMemberId = null;
    exploreRun.mentorReplaceTarget = null;
    exploreRun.mentorLastMessage = "";
    exploreRun.partySheetOpen = false;
    exploreRun.partySheetMemberId = "player";
    exploreRun.partySheetSessionAdded = {};
    exploreRun.partySheetFeedback = "";
    exploreRun.combat = null;
    exploreRun.roomResolved = true;

    const leaderRaceCfg = getRaceConfig(draftCharacter.race);
    exploreRun.party = [
      {
        id: "player",
        isLeader: true,
        name: draftCharacter.name,
        race: draftCharacter.race,
        aura: draftCharacter.aura || "Dourada intensa",
        visuals: { ...(draftCharacter.visuals || {}) },
        portraitUrl: draftCharacter.portraitUrl || "",
        level: draftCharacter.level,
        pointsLeft: draftCharacter.pointsLeft || 0,
        xp: draftCharacter.xp || 0,
        xpPerLevel: getXpRequiredForLevel(draftCharacter.race, draftCharacter.level),
        baseStats: { ...draftCharacter.stats },
        bp: draftCharacter.stats.bp,
        activeTransform: "base",
        oozaruBlocked: Boolean(draftCharacter.oozaruBlocked),
        techniques: [...equippedTechs],
        transformations: [...equippedTrans],
        hp: Math.round(derived.hp),
        maxHp: Math.round(derived.hp),
        ki: Math.round(derived.kiBar),
        maxKi: Math.round(derived.kiBar),
        stamina: Math.round(derived.staminaBar),
        maxStamina: Math.round(derived.staminaBar),
        stunTurns: 0
      }
    ];

    document.getElementById("inventory-feedback").textContent = "";
    if (typeof closePartySheetModal === "function") closePartySheetModal();
    showScreen("view-explore-run");
    enterRoom(1);
  }

  function exitRunToExploreMenu() {
    if (typeof closePartySheetModal === "function") closePartySheetModal();
    goToExploreMenu();
  }

  function simulatePartyDrainForTest() {
    exploreRun.party.forEach(member => {
      member.hp = Math.max(1, Math.floor(member.hp * 0.4));
      member.ki = Math.max(0, Math.floor(member.ki * 0.3));
      member.stamina = Math.max(0, Math.floor(member.stamina * 0.35));
    });
    renderRunPartyHud();
  }

  function rollStageItem(stage) {
    const entries = getStagePoolEntries(stage, ITEMS_DB, "itemTable", "itemId");
    const allowedIds = new Set(entries.map(e => e.itemId));

    try {
      const perchanceList = window[stage.perchanceItemList];
      if (perchanceList && perchanceList.selectOne) {
        const pickedRaw = perchanceList.selectOne.toString();
        const resolved = resolveItemByKey(pickedRaw);
        if (resolved && (!allowedIds.size || allowedIds.has(resolved.id))) return resolved;
      }
    } catch (e) {}

    return rollCandidateByRarity(entries, ITEMS_DB, "itemId", ITEMS_DB.senzu_bean);
  }

  function rollStageMentor(stage) {
    const entries = getStagePoolEntries(stage, MENTORS_DB, "mentorTable", "mentorId");
    const allowedIds = new Set(entries.map(e => e.mentorId));

    try {
      const perchanceList = window[stage.perchanceMentorList];
      if (perchanceList && perchanceList.selectOne) {
        const pickedRaw = perchanceList.selectOne.toString();
        const resolved = resolveMentorByKey(pickedRaw);
        if (resolved && (!allowedIds.size || allowedIds.has(resolved.id))) return resolved;
      }
    } catch (e) {}

    return rollCandidateByRarity(entries, MENTORS_DB, "mentorId", MENTORS_DB.mestre_kame);
  }

  function rollStageEnemy(stage) {
    const entries = getStagePoolEntries(stage, ENEMIES_DB, "enemyTable", "enemyId");
    const allowedIds = new Set(entries.map(e => e.enemyId));

    const listName = stage.perchanceEnemyList;
    try {
      const perchanceList = window[listName];
      if (perchanceList && perchanceList.selectOne) {
        const pickedRaw = perchanceList.selectOne.toString();
        const resolved = resolveEnemyByKey(pickedRaw);
        if (resolved && (!allowedIds.size || allowedIds.has(resolved.id))) return resolved;
      }
    } catch (e) {}

    return rollCandidateByRarity(entries, ENEMIES_DB, "enemyId", ENEMIES_DB.saibaman);
  }

  function getPartyAllyTemplateIds() {
    return new Set(
      exploreRun.party
        .filter(m => !m.isLeader && m.templateId)
        .map(m => m.templateId)
    );
  }

  function getAvailableStageAllyEntries(stage) {
    const partyIds = getPartyAllyTemplateIds();
    return getStagePoolEntries(
      stage,
      ALLIES_DB,
      "allyTable",
      "allyId",
      ally => !partyIds.has(ally.id)
    );
  }

  function rollStageAlly(stage) {
    const partyIds = getPartyAllyTemplateIds();
    const availableEntries = getAvailableStageAllyEntries(stage);
    if (!availableEntries.length) return null;
    const allowedIds = new Set(availableEntries.map(e => e.allyId));

    const listName = stage.perchanceAllyList;
    try {
      const perchanceList = window[listName];
      if (perchanceList && perchanceList.selectOne) {
        for (let attempt = 0; attempt < 25; attempt++) {
          const pickedRaw = perchanceList.selectOne.toString();
          const resolved = resolveAllyByKey(pickedRaw);
          if (resolved && !partyIds.has(resolved.id) && allowedIds.has(resolved.id)) return resolved;
        }
      }
    } catch (e) {}

    return rollCandidateByRarity(availableEntries, ALLIES_DB, "allyId", null);
  }

  function rollStageBoss(stage, roomNumber = 10) {
    const targetTier = getBossTierForRoom(roomNumber);
    let entries = getStagePoolEntries(
      stage,
      BOSSES_DB,
      "bossTable",
      "bossId",
      boss => (boss.tier || 1) === targetTier
    );

    if (!entries.length) {
      entries = getStagePoolEntries(
        stage,
        BOSSES_DB,
        "bossTable",
        "bossId",
        boss => (boss.tier || 1) <= targetTier
      );
    }

    if (!entries.length) {
      entries = getStagePoolEntries(stage, BOSSES_DB, "bossTable", "bossId");
    }

    const allowedIds = new Set(entries.map(e => e.bossId));
    try {
      const perchanceList = window[stage.perchanceBossList];
      if (perchanceList && perchanceList.selectOne) {
        const pickedRaw = perchanceList.selectOne.toString();
        const resolved = resolveBossByKey(pickedRaw);
        if (resolved && allowedIds.has(resolved.id)) return resolved;
      }
    } catch (e) {}

    return rollCandidateByRarity(entries, BOSSES_DB, "bossId", BOSSES_DB.raditz);
  }

  function rollRoomEventType(stage, roomNumber) {
    if (
      (stage.bossRooms && stage.bossRooms.includes(roomNumber)) ||
      (roomNumber > 0 && roomNumber % BOSS_ROOM_INTERVAL === 0)
    ) {
      return "boss";
    }

    const r = stage.rates;
    const canRollAllies = getAvailableStageAllyEntries(stage).length > 0;
    const pool = [
      { type: "enemies", weight: r.enemies || 0 },
      ...(canRollAllies ? [{ type: "allies", weight: r.allies || 0 }] : []),
      { type: "items", weight: r.items || 0 },
      { type: "mentors", weight: r.mentors || 0 },
      { type: "checkpoints", weight: r.checkpoints || 0 }
    ];

    const totalWeight = pool.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.random() * totalWeight;

    for (const entry of pool) {
      roll -= entry.weight;
      if (roll < 0) return entry.type;
    }
    return pool[pool.length - 1].type;
  }

  function getRoomDescriptionPlaceholder(stage, roomNumber, eventType, extraData = {}) {
    if (eventType === "checkpoints") {
      return `[Local: ${stage.name} — Sala ${roomNumber}] Você encontra uma área protegida e silenciosa longe das patrulhas. A energia do ambiente permite que sua equipe recupere o fôlego.`;
    }
    if (eventType === "items") {
      return `[Local: ${stage.name} — Sala ${roomNumber}] Entre os destroços do local, você encontra um suprimento intacto: ${extraData.itemName || "Item"}.`;
    }
    if (eventType === "mentors") {
      return `[Local: ${stage.name} — Sala ${roomNumber}] Você encontra ${extraData.mentorName || "um Mestre"} observando o campo. Ele se dispõe a compartilhar seus ensinamentos com você.`;
    }
    if (eventType === "enemies") {
      const count = extraData.enemyCount || 1;
      if (count > 1) {
        return `[Local: ${stage.name} — Sala ${roomNumber}] Uma equipe de ${count} inimigos (${extraData.enemySummary || "adversários"}) bloqueia sua passagem e assume postura de combate!`;
      }
      return `[Local: ${stage.name} — Sala ${roomNumber}] Um ${extraData.enemyName || "inimigo"} bloqueia sua passagem e assume postura de ataque!`;
    }
    if (eventType === "allies") {
      return `[Local: ${stage.name} — Sala ${roomNumber}] Você encontra ${extraData.allyName || "um guerreiro aliado"} observando a área. Ele se dispõe a lutar ao seu lado se houver espaço na equipe.`;
    }
    if (eventType === "boss") {
      return `[Local: ${stage.name} — Sala ${roomNumber}] Uma pressão esmagadora toma conta da sala. O Chefe ${extraData.bossName || "Guardião"} (LV ${extraData.bossLevel || 1}) bloqueia o caminho e assume postura de batalha!`;
    }
    return `[Local: ${stage.name} — Sala ${roomNumber}] Evento sorteado pela porcentagem da fase. (A narrativa dinâmica será gerada pela IA do Perchance na etapa de texto generativo).`;
  }

  function updateNextRoomButtonState() {
    const stage = exploreRun.stage;
    const nextBtn = document.getElementById("btn-next-room");
    if (!stage || !nextBtn) return;

    // Se a party foi derrotada, o botão vira retorno ao menu de exploração
    if (exploreRun.combat && exploreRun.combat.outcome === "defeat") {
      nextBtn.disabled = false;
      nextBtn.textContent = "Equipe Derrotada — Voltar ao Menu de Exploração";
      return;
    }

    nextBtn.disabled = !exploreRun.roomResolved;

    if (!exploreRun.roomResolved) {
      if (exploreRun.combat && exploreRun.combat.outcome === "ongoing") {
        nextBtn.textContent = "Vença o combate antes de avançar";
      } else {
        nextBtn.textContent = "Resolva o evento da sala antes de avançar";
      }
    } else if (exploreRun.currentRoom >= stage.totalRooms) {
      nextBtn.textContent = "Concluir Exploração e Voltar ao Menu →";
    } else {
      nextBtn.textContent = `Seguir para a Sala ${exploreRun.currentRoom + 1} →`;
    }
  }

  function enterRoom(roomNumber) {
    const stage = exploreRun.stage;
    exploreRun.currentRoom = roomNumber;
    exploreRun.activeUseSlot = null;
    exploreRun.pendingItemId = null;
    exploreRun.pendingItemSwapMode = false;
    exploreRun.pendingAlly = null;
    exploreRun.pendingAllySwapMode = false;
    exploreRun.allyLastTestNote = "";
    exploreRun.currentMentorId = null;
    exploreRun.mentorSelectedMemberId = null;
    exploreRun.mentorReplaceTarget = null;
    exploreRun.mentorLastMessage = "";
    exploreRun.combat = null;

    const eventType = rollRoomEventType(stage, roomNumber);
    exploreRun.currentEventType = eventType;

    document.getElementById("run-stage-name").textContent = stage.name;
    document.getElementById("run-stage-diff").textContent = `Dificuldade: ${stage.difficulty}`;
    document.getElementById("run-room-badge").textContent = `SALA ${roomNumber} / ${stage.totalRooms}`;

    const badgeEl = document.getElementById("room-event-badge");
    const titleEl = document.getElementById("room-title");
    const narrativeEl = document.getElementById("room-narrative");
    const effectBox = document.getElementById("room-effect-box");

    if (eventType === "checkpoints") {
      exploreRun.roomResolved = true;
      badgeEl.className = "room-badge checkpoint";
      badgeEl.textContent = "⛺ SALA DE CHECKPOINT";
      titleEl.textContent = "Ponto de Descanso & Recuperação";
      narrativeEl.textContent = getRoomDescriptionPlaceholder(stage, roomNumber, eventType);

      const healLogs = exploreRun.party.map(member => {
        const prevHp = member.hp;
        const prevKi = member.ki;
        const hpGain = Math.round(member.maxHp * 0.5);
        const kiGain = Math.round(member.maxKi * 0.5);

        member.hp = Math.min(member.maxHp, member.hp + hpGain);
        member.ki = Math.min(member.maxKi, member.ki + kiGain);

        return `• <strong>${member.name}</strong>: HP ${prevHp} → <strong>${member.hp}/${member.maxHp}</strong> (+50%) | KI ${prevKi} → <strong>${member.ki}/${member.maxKi}</strong> (+50%)`;
      });

      effectBox.className = "room-effect-box";
      effectBox.innerHTML = `
        <strong>Efeito do Checkpoint Ativado:</strong> Todos os personagens da party regeneraram 50% de HP e 50% de KI.<br>
        <div style="margin-top:6px;">${healLogs.join("<br>")}</div>
      `;
    } else if (eventType === "items") {
      const rolledItem = rollStageItem(stage);
      exploreRun.pendingItemId = rolledItem.id;
      exploreRun.roomResolved = false;

      badgeEl.className = "room-badge item";
      badgeEl.textContent = "🎒 APARIÇÃO DE ITENS";
      titleEl.textContent = `Item Encontrado: ${rolledItem.name}`;
      narrativeEl.textContent = getRoomDescriptionPlaceholder(stage, roomNumber, eventType, { itemName: rolledItem.name });

      renderItemRoomInteraction();
    } else if (eventType === "mentors") {
      const rolledMentor = rollStageMentor(stage);
      exploreRun.currentMentorId = rolledMentor.id;
      exploreRun.roomResolved = true;

      badgeEl.className = "room-badge mentor";
      badgeEl.textContent = "🥋 ENCONTRO DE MESTRE";
      titleEl.textContent = `${rolledMentor.name} — ${rolledMentor.title}`;
      narrativeEl.textContent = getRoomDescriptionPlaceholder(stage, roomNumber, eventType, { mentorName: rolledMentor.name });

      renderMentorRoomInteraction();
    } else if (eventType === "enemies") {
      const enemyParty = generateEnemyParty(stage);
      const enemySummary = enemyParty.map(e => e.name).join(", ");

      exploreRun.roomResolved = false;
      badgeEl.className = "room-badge enemy";
      badgeEl.textContent = `⚔️ ENCONTRO DE INIMIGOS (${enemyParty.length})`;

      titleEl.textContent = enemyParty.length > 1
        ? `Combate em Equipe (${enemyParty.length} Inimigos)`
        : `Combate: ${enemyParty[0].name} (LV ${enemyParty[0].level})`;

      narrativeEl.textContent = getRoomDescriptionPlaceholder(stage, roomNumber, eventType, {
        enemyName: enemyParty[0].name,
        enemyCount: enemyParty.length,
        enemySummary
      });

      startCombatEncounter(enemyParty);
    } else if (eventType === "allies") {
      const allyTemplate = rollStageAlly(stage);
      if (!allyTemplate) {
        exploreRun.roomResolved = true;
        badgeEl.className = "room-badge ally";
        badgeEl.textContent = "🤝 ENCONTRO DE ALIADO";
        titleEl.textContent = "Área Tranquila";
        narrativeEl.textContent = `[Local: ${stage.name} — Sala ${roomNumber}] Nenhum novo aliado disponível foi encontrado nesta área.`;
        effectBox.className = "room-effect-box neutral";
        effectBox.innerHTML = `Todos os aliados disponíveis desta fase já fazem parte da sua equipe. Você já pode seguir para a próxima sala.`;
      } else {
        const allyInstance = buildAllyInstance(allyTemplate.id, allyTemplate.baseLevel || 1);

        exploreRun.pendingAlly = allyInstance;
        exploreRun.pendingAllySwapMode = false;
        exploreRun.roomResolved = false;

        badgeEl.className = "room-badge ally";
        badgeEl.textContent = "🤝 ENCONTRO DE ALIADO";
        titleEl.textContent = `Aliado Encontrado: ${allyInstance.name} (LV ${allyInstance.level})`;
        narrativeEl.textContent = getRoomDescriptionPlaceholder(stage, roomNumber, eventType, {
          allyName: allyInstance.name
        });

        renderAllyRoomInteraction();
      }
    } else if (eventType === "boss") {
      const bossTemplate = rollStageBoss(stage, roomNumber);
      const bossInstance = buildBossInstance(bossTemplate.id, bossTemplate.baseLevel || 1);

      exploreRun.roomResolved = false;
      badgeEl.className = "room-badge boss";
      badgeEl.textContent = `👑 SALA DE CHEFE • TIER ${bossInstance.tier || 1} • SALA ${roomNumber}`;
      titleEl.textContent = `Chefe Tier ${bossInstance.tier || 1}: ${bossInstance.name} (LV ${bossInstance.level})`;
      narrativeEl.textContent = getRoomDescriptionPlaceholder(stage, roomNumber, eventType, {
        bossName: bossInstance.name,
        bossLevel: bossInstance.level
      });

      startCombatEncounter([bossInstance]);
    } else {
      exploreRun.roomResolved = true;
      badgeEl.className = "room-badge wip";
      badgeEl.textContent = "EVENTO";
      titleEl.textContent = "Sala";
      narrativeEl.textContent = getRoomDescriptionPlaceholder(stage, roomNumber, eventType);
      effectBox.className = "room-effect-box neutral";
      effectBox.innerHTML = `<strong>Sala ainda não construída:</strong> Esta sala será implementada nas próximas etapas. Clique abaixo para avançar e continuar testando a exploração.`;
    }

    renderRunPartyHud();
    renderRunInventoryHud();
    updateNextRoomButtonState();
  }
