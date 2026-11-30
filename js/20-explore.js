  // =========================================================================
  // 3. MENU DE EXPLORAÇÃO, INVENTÁRIO UNIVERSAL, SALAS & COMBATE POR TURNOS
  // =========================================================================
  function goToExploreMenu() {
    if (!draftCharacter) return;

    const equippedTechIds = draftCharacter.equippedTechniques.filter(Boolean);
    draftCharacter.derived = calculateDerivedStats(draftCharacter.stats, "base", equippedTechIds);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(draftCharacter)); } catch (e) {}

    document.getElementById("explore-menu-char-badge").textContent =
      `${draftCharacter.name} • LV ${draftCharacter.level} (BP ${draftCharacter.stats.bp})`;

    renderExploreMenuStages();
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

  function selectExploreStage(stageId) {
    selectedStageId = stageId;
    renderExploreMenuStages();
  }

  function renderExploreMenuStages() {
    const listEl = document.getElementById("stages-list-container");
    listEl.innerHTML = EXPLORE_STAGES.map(stage => {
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

    const current = EXPLORE_STAGES.find(s => s.id === selectedStageId) || EXPLORE_STAGES[0];
    const diffBadge = document.getElementById("stage-detail-diff");
    diffBadge.textContent = current.difficulty;
    diffBadge.className = `diff-badge ${current.diffClass}`;

    document.getElementById("stage-detail-title").textContent = current.name;
    document.getElementById("stage-detail-boss").textContent = `Chefes: LV ${current.bossLevel}`;
    document.getElementById("stage-detail-desc").textContent = current.description;

    document.getElementById("stage-structure-box").innerHTML = `
      <strong>Estrutura de Salas:</strong> ${current.totalRoomsText}. Ao avançar de sala, os 7 tipos de evento competem entre si conforme as chances abaixo.
    `;

    const r = current.rates;
    const totalPct = r.enemies + r.eliteEnemies + r.allies + r.eliteAllies + r.items + r.mentors + r.checkpoints;
    document.getElementById("stage-rates-sum").textContent = `Soma das chances: ${totalPct}%`;

    const rateEntries = [
      { label: "⚔️ Encontros de Inimigos", pct: r.enemies, barClass: "enemy" },
      { label: "💀 Encontros de Inimigos de Elite", pct: r.eliteEnemies, barClass: "elite-enemy" },
      { label: "🤝 Encontro de Aliados", pct: r.allies, barClass: "ally" },
      { label: "🌟 Encontro de Aliados de Elite", pct: r.eliteAllies, barClass: "elite-ally" },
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
    exploreRun.inventory = [null, null, null];
    exploreRun.activeUseSlot = null;
    exploreRun.pendingItemId = null;
    exploreRun.pendingItemSwapMode = false;
    exploreRun.pendingAlly = null;
    exploreRun.pendingAllySwapMode = false;
    exploreRun.allyLastTestNote = "";
    exploreRun.currentMentorId = null;
    exploreRun.mentorReplaceTarget = null;
    exploreRun.mentorLastMessage = "";
    exploreRun.combat = null;
    exploreRun.roomResolved = true;

    exploreRun.party = [
      {
        id: "player",
        isLeader: true,
        name: draftCharacter.name,
        race: draftCharacter.race,
        level: draftCharacter.level,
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
    showScreen("view-explore-run");
    enterRoom(1);
  }

  function exitRunToExploreMenu() {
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
    try {
      const perchanceList = window[stage.perchanceItemList];
      if (perchanceList && perchanceList.selectOne) {
        const pickedRaw = perchanceList.selectOne.toString();
        const resolved = resolveItemByKey(pickedRaw);
        if (resolved) return resolved;
      }
    } catch (e) {}

    const table = stage.itemTable || [{ itemId: "senzu_bean", weight: 100 }];
    const totalWeight = table.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.random() * totalWeight;

    for (const entry of table) {
      roll -= entry.weight;
      if (roll <= 0) {
        return ITEMS_DB[entry.itemId] || ITEMS_DB.senzu_bean;
      }
    }
    return ITEMS_DB.senzu_bean;
  }

  function rollStageMentor(stage) {
    try {
      const perchanceList = window[stage.perchanceMentorList];
      if (perchanceList && perchanceList.selectOne) {
        const pickedRaw = perchanceList.selectOne.toString();
        const resolved = resolveMentorByKey(pickedRaw);
        if (resolved) return resolved;
      }
    } catch (e) {}

    const table = stage.mentorTable || [{ mentorId: "mestre_kame", weight: 100 }];
    const totalWeight = table.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.random() * totalWeight;

    for (const entry of table) {
      roll -= entry.weight;
      if (roll <= 0) {
        return MENTORS_DB[entry.mentorId] || MENTORS_DB.mestre_kame;
      }
    }
    return MENTORS_DB.mestre_kame;
  }

  function rollStageEnemy(stage, isElite = false) {
    const listName = isElite ? stage.perchanceEliteEnemyList : stage.perchanceEnemyList;
    try {
      const perchanceList = window[listName];
      if (perchanceList && perchanceList.selectOne) {
        const pickedRaw = perchanceList.selectOne.toString();
        const resolved = resolveEnemyByKey(pickedRaw);
        if (resolved) return resolved;
      }
    } catch (e) {}

    const table = (isElite ? stage.eliteEnemyTable : stage.enemyTable) || [{ enemyId: "saibaman", weight: 100 }];
    const totalWeight = table.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.random() * totalWeight;

    for (const entry of table) {
      roll -= entry.weight;
      if (roll <= 0) {
        return ENEMIES_DB[entry.enemyId] || ENEMIES_DB.saibaman;
      }
    }
    return ENEMIES_DB.saibaman;
  }

  function rollStageAlly(stage, isElite = false) {
    const listName = isElite ? stage.perchanceEliteAllyList : stage.perchanceAllyList;
    try {
      const perchanceList = window[listName];
      if (perchanceList && perchanceList.selectOne) {
        const pickedRaw = perchanceList.selectOne.toString();
        const resolved = resolveAllyByKey(pickedRaw);
        if (resolved) return resolved;
      }
    } catch (e) {}

    const table = (isElite ? stage.eliteAllyTable : stage.allyTable) || [{ allyId: "yamcha", weight: 100 }];
    const totalWeight = table.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.random() * totalWeight;

    for (const entry of table) {
      roll -= entry.weight;
      if (roll <= 0) {
        return ALLIES_DB[entry.allyId] || ALLIES_DB.yamcha;
      }
    }
    return ALLIES_DB.yamcha;
  }

  function rollRoomEventType(stage, roomNumber) {
    if (stage.bossRooms && stage.bossRooms.includes(roomNumber)) {
      return "boss";
    }

    const r = stage.rates;
    const roll = Math.random() * 100;
    let acc = 0;

    acc += r.enemies;
    if (roll < acc) return "enemies";

    acc += r.eliteEnemies;
    if (roll < acc) return "eliteEnemies";

    acc += r.allies;
    if (roll < acc) return "allies";

    acc += r.eliteAllies;
    if (roll < acc) return "eliteAllies";

    acc += r.items;
    if (roll < acc) return "items";

    acc += r.mentors;
    if (roll < acc) return "mentors";

    return "checkpoints";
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
    if (eventType === "enemies" || eventType === "eliteEnemies") {
      const count = extraData.enemyCount || 1;
      if (count > 1) {
        return `[Local: ${stage.name} — Sala ${roomNumber}] Uma equipe de ${count} inimigos (${extraData.enemySummary || "adversários"}) bloqueia sua passagem e assume postura de combate!`;
      }
      return `[Local: ${stage.name} — Sala ${roomNumber}] Um ${extraData.enemyName || "inimigo"} bloqueia sua passagem e assume postura de ataque!`;
    }
    if (eventType === "allies" || eventType === "eliteAllies") {
      return `[Local: ${stage.name} — Sala ${roomNumber}] Você encontra ${extraData.allyName || "um guerreiro aliado"} observando a área. Ele se dispõe a lutar ao seu lado se houver espaço na equipe.`;
    }
    if (eventType === "boss") {
      return `[Local: ${stage.name} — Sala ${roomNumber}] Uma pressão esmagadora toma conta da sala. O Chefe (LV ${stage.bossLevel}) aguarda neste ponto!`;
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
    } else if (eventType === "enemies" || eventType === "eliteEnemies") {
      const isElite = eventType === "eliteEnemies";
      const enemyParty = generateEnemyParty(stage, isElite);
      const enemySummary = enemyParty.map(e => e.name).join(", ");

      exploreRun.roomResolved = false;
      badgeEl.className = "room-badge enemy";
      badgeEl.textContent = isElite
        ? `💀 INIMIGOS DE ELITE (${enemyParty.length})`
        : `⚔️ ENCONTRO DE INIMIGOS (${enemyParty.length})`;

      titleEl.textContent = enemyParty.length > 1
        ? `Combate em Equipe (${enemyParty.length} Inimigos)`
        : `Combate: ${enemyParty[0].name} (LV ${enemyParty[0].level})`;

      narrativeEl.textContent = getRoomDescriptionPlaceholder(stage, roomNumber, eventType, {
        enemyName: enemyParty[0].name,
        enemyCount: enemyParty.length,
        enemySummary
      });

      startCombatEncounter(enemyParty);
    } else if (eventType === "allies" || eventType === "eliteAllies") {
      const isElite = eventType === "eliteAllies";
      const allyTemplate = rollStageAlly(stage, isElite);
      const allyInstance = buildAllyInstance(allyTemplate.id, allyTemplate.baseLevel || 1, isElite);

      exploreRun.pendingAlly = allyInstance;
      exploreRun.pendingAllySwapMode = false;
      exploreRun.roomResolved = false;

      badgeEl.className = "room-badge ally";
      badgeEl.textContent = isElite ? "🌟 ALIADO DE ELITE" : "🤝 ENCONTRO DE ALIADO";
      titleEl.textContent = `Aliado Encontrado: ${allyInstance.name} (LV ${allyInstance.level})`;
      narrativeEl.textContent = getRoomDescriptionPlaceholder(stage, roomNumber, eventType, {
        allyName: allyInstance.name
      });

      renderAllyRoomInteraction();
    } else if (eventType === "boss") {
      exploreRun.roomResolved = true;
      badgeEl.className = "room-badge boss";
      badgeEl.textContent = `👑 SALA DE CHEFE (LV ${stage.bossLevel})`;
      titleEl.textContent = `Guardião da Sala ${roomNumber}`;
      narrativeEl.textContent = getRoomDescriptionPlaceholder(stage, roomNumber, eventType);
      effectBox.className = "room-effect-box neutral";
      effectBox.innerHTML = `<strong>Sala de Chefe Obrigatória:</strong> Os chefes oficiais da fase (LV ${stage.bossLevel}) serão conectados aqui na próxima etapa.`;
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
