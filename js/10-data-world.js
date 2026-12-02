  // =========================================================================
  // 1. MOTOR DE RESOLUÇÃO, RARIDADES, TIERS, FASES & INSTÂNCIAS DO MUNDO
  // =========================================================================
  // Os catálogos editáveis (ITEMS_DB, MENTORS_DB, ENEMIES_DB, ALLIES_DB,
  // BOSSES_DB, NPC_RACE_CONFIG e EXPLORE_STAGES) ficam em js/05-custom-content.js
  // =========================================================================

  function getStageTotalRooms(difficulty) {
    return DIFFICULTY_ROOMS_CONFIG[difficulty] || 20;
  }

  function buildBossRoomsForDifficulty(difficulty) {
    const total = getStageTotalRooms(difficulty);
    const rooms = [];
    for (let r = BOSS_ROOM_INTERVAL; r <= total; r += BOSS_ROOM_INTERVAL) {
      rooms.push(r);
    }
    return rooms;
  }

  function getBossTierForRoom(roomNumber) {
    const room = Number(roomNumber) || 10;
    if (room <= 10) return 1;
    if (room <= 20) return 2;
    return 3;
  }

  function formatStageRoomsText(difficulty) {
    const total = getStageTotalRooms(difficulty);
    const bosses = buildBossRoomsForDifficulty(difficulty);
    if (!bosses.length) return `${total} salas`;
    const bossLabels = bosses.map(r => `Sala ${r} (Tier ${getBossTierForRoom(r)})`);
    if (bossLabels.length === 1) {
      return `${total} salas (${bossLabels[0]} é Sala de Chefe obrigatória)`;
    }
    const last = bossLabels[bossLabels.length - 1];
    const init = bossLabels.slice(0, -1).join(", ");
    return `${total} salas (${init} e ${last} são Salas de Chefes obrigatórias)`;
  }

  function normalizeExploreStages() {
    (EXPLORE_STAGES || []).forEach(stage => {
      const meta = DIFFICULTY_META[stage.difficulty] || DIFFICULTY_META["Fácil"];
      if (!stage.diffClass) stage.diffClass = meta.diffClass;
      if (!stage.totalRooms) stage.totalRooms = getStageTotalRooms(stage.difficulty);
      if (!stage.bossRooms) stage.bossRooms = buildBossRoomsForDifficulty(stage.difficulty);
      if (!stage.totalRoomsText) stage.totalRoomsText = formatStageRoomsText(stage.difficulty);
    });
  }
  normalizeExploreStages();

  function isEntityAllowedInStage(entity, stageId) {
    if (!entity) return false;
    if (!stageId) return true;
    const stages = entity.stages;
    if (!Array.isArray(stages) || !stages.length) return true;
    return stages.includes("all") || stages.includes(stageId);
  }

  function getStagePoolEntries(stage, db, tableKey, idKey, extraFilter = null) {
    const stageId = stage ? stage.id : null;
    const seen = new Set();
    const entries = [];

    const explicitTable = stage && Array.isArray(stage[tableKey]) ? stage[tableKey] : [];
    explicitTable.forEach(entry => {
      const unitId = typeof entry === "string" ? entry : entry[idKey];
      const unit = db[unitId];
      if (!unit || seen.has(unit.id)) return;
      if (extraFilter && !extraFilter(unit)) return;
      seen.add(unit.id);
      entries.push(typeof entry === "object" ? entry : { [idKey]: unit.id });
    });

    Object.values(db || {}).forEach(unit => {
      if (!unit || seen.has(unit.id)) return;
      if (!isEntityAllowedInStage(unit, stageId)) return;
      if (extraFilter && !extraFilter(unit)) return;
      seen.add(unit.id);
      entries.push({ [idKey]: unit.id, weight: 1 });
    });

    return entries;
  }

  function resolveItemByKey(rawKey) {
    if (!rawKey) return null;
    const clean = String(rawKey).trim();
    if (ITEMS_DB[clean]) return ITEMS_DB[clean];
    const lower = clean.toLowerCase();
    return Object.values(ITEMS_DB).find(item => item.name.toLowerCase() === lower) || null;
  }

  function resolveMentorByKey(rawKey) {
    if (!rawKey) return null;
    const clean = String(rawKey).trim();
    if (MENTORS_DB[clean]) return MENTORS_DB[clean];
    const lower = clean.toLowerCase();
    return Object.values(MENTORS_DB).find(m => m.name.toLowerCase() === lower) || null;
  }

  function resolveEnemyByKey(rawKey) {
    if (!rawKey) return null;
    const clean = String(rawKey).trim();
    if (ENEMIES_DB[clean]) return ENEMIES_DB[clean];
    const lower = clean.toLowerCase();
    return Object.values(ENEMIES_DB).find(e => e.name.toLowerCase() === lower) || null;
  }

  function resolveAllyByKey(rawKey) {
    if (!rawKey) return null;
    const clean = String(rawKey).trim();
    if (ALLIES_DB[clean]) return ALLIES_DB[clean];
    const lower = clean.toLowerCase();
    return Object.values(ALLIES_DB).find(a => a.name.toLowerCase() === lower) || null;
  }

  function resolveBossByKey(rawKey) {
    if (!rawKey) return null;
    const clean = String(rawKey).trim();
    if (BOSSES_DB[clean]) return BOSSES_DB[clean];
    const lower = clean.toLowerCase();
    return Object.values(BOSSES_DB).find(b => b.name.toLowerCase() === lower) || null;
  }

  function getRarityInfo(rarityCode) {
    return RARITY_CONFIG[rarityCode] || RARITY_CONFIG.N;
  }

  function renderRarityBadgeHtml(rarityCode) {
    const info = getRarityInfo(rarityCode);
    return `<span class="rarity-badge ${info.cssClass}" title="Raridade ${info.label} — ${info.name} (${info.weight}%)">${info.label}</span>`;
  }

  function rollCandidateByRarity(entries, db, idKey, fallbackItem) {
    const byRarity = {};
    (entries || []).forEach(entry => {
      const unitId = typeof entry === "string" ? entry : entry[idKey];
      const unit = db[unitId];
      if (!unit) return;
      const rKey = RARITY_CONFIG[unit.rarity] ? unit.rarity : "N";
      if (!byRarity[rKey]) byRarity[rKey] = [];
      byRarity[rKey].push({
        unit,
        weight: (typeof entry === "object" && entry.weight > 0) ? entry.weight : 1
      });
    });

    const availableTiers = Object.keys(byRarity);
    if (!availableTiers.length) return fallbackItem;

    const totalRarityWeight = availableTiers.reduce(
      (sum, rKey) => sum + getRarityInfo(rKey).weight,
      0
    );
    let rarityRoll = Math.random() * totalRarityWeight;
    let chosenTier = availableTiers[availableTiers.length - 1];

    for (const rKey of availableTiers) {
      rarityRoll -= getRarityInfo(rKey).weight;
      if (rarityRoll <= 0) {
        chosenTier = rKey;
        break;
      }
    }

    const pool = byRarity[chosenTier];
    const totalPoolWeight = pool.reduce((sum, item) => sum + item.weight, 0);
    let unitRoll = Math.random() * totalPoolWeight;
    for (const item of pool) {
      unitRoll -= item.weight;
      if (unitRoll <= 0) return item.unit;
    }
    return pool[pool.length - 1].unit;
  }

  // Cria uma instância de inimigo escalando automaticamente com pontos aleatórios por nível
  function buildEnemyInstance(enemyId, level = 1, index = 1) {
    const template = ENEMIES_DB[enemyId] || ENEMIES_DB.saibaman;
    const raceCfg = NPC_RACE_CONFIG[template.race] || RACE_CONFIG[template.race] || { pointsPerLevel: 3 };
    const ptsPerLv = raceCfg.pointsPerLevel || 3;

    const minLv = template.baseLevel || 1;
    const targetLv = Math.max(minLv, level);
    const extraLevels = Math.max(0, targetLv - minLv);

    const stats = { ...template.baseStats };
    const levelAllocations = [];
    const keys = ["bp", "stamina", "ki"];

    for (let lv = 0; lv < extraLevels; lv++) {
      const gainedThisLv = [];
      for (let p = 0; p < ptsPerLv; p++) {
        const chosenStat = keys[Math.floor(Math.random() * keys.length)];
        stats[chosenStat] += 1;
        gainedThisLv.push(chosenStat);
      }
      levelAllocations.push(gainedThisLv);
    }

    const derived = calculateDerivedStats(stats, "base", template.techniques || []);
    const displayName = template.name;

    return {
      uid: `enemy_${template.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${index}`,
      templateId: template.id,
      baseName: displayName,
      name: displayName,
      rarity: template.rarity || "N",
      race: template.race,
      minLevel: minLv,
      level: targetLv,
      minBaseStats: { ...template.baseStats },
      baseStats: stats,
      levelAllocations,
      activeTransform: "base",
      techniques: [...(template.techniques || [])],
      transformations: [...(template.transformations || [])],
      hp: Math.round(derived.hp),
      maxHp: Math.round(derived.hp),
      ki: Math.round(derived.kiBar),
      maxKi: Math.round(derived.kiBar),
      stamina: Math.round(derived.staminaBar),
      maxStamina: Math.round(derived.staminaBar),
      stunTurns: 0,
      mafubaTurns: 0,
      xpReward: template.xpReward || 0,
      zeniReward: template.zeniReward || 0,
      itemDrops: Array.isArray(template.itemDrops) ? template.itemDrops.map(d => ({ ...d })) : []
    };
  }

  // Numera inimigos repetidos na mesma batalha (#1, #2...)
  function normalizeDuplicateEnemyNames(enemyList) {
    const nameCounts = {};
    (enemyList || []).forEach(e => {
      const base = e.baseName || e.name;
      nameCounts[base] = (nameCounts[base] || 0) + 1;
    });

    const nameCursors = {};
    (enemyList || []).forEach(e => {
      const base = e.baseName || e.name;
      if (nameCounts[base] > 1) {
        nameCursors[base] = (nameCursors[base] || 0) + 1;
        e.name = `${base} #${nameCursors[base]}`;
      } else {
        e.name = base;
      }
    });
  }

  // Gera uma party inimiga com quantidade aleatória de 1 até MAX_ENEMY_PARTY_SIZE (4)
  function generateEnemyParty(stage) {
    const partySize = Math.floor(Math.random() * MAX_ENEMY_PARTY_SIZE) + 1;
    const rawParty = [];

    for (let i = 0; i < partySize; i++) {
      const enemyTemplate = rollStageEnemy(stage);
      const instance = buildEnemyInstance(
        enemyTemplate.id,
        enemyTemplate.baseLevel || 1,
        i + 1
      );
      rawParty.push(instance);
    }

    normalizeDuplicateEnemyNames(rawParty);
    return rawParty;
  }

  // Cria uma instância de aliado (pontos de níveis extras ficam disponíveis para distribuição manual)
  function buildAllyInstance(allyId, level = 1) {
    const template = ALLIES_DB[allyId] || ALLIES_DB.yamcha;
    const raceCfg = NPC_RACE_CONFIG[template.race] || RACE_CONFIG[template.race] || { pointsPerLevel: 2 };
    const ptsPerLv = raceCfg.pointsPerLevel || 2;

    const minLv = template.baseLevel || 1;
    const targetLv = Math.max(minLv, level);
    const extraLevels = Math.max(0, targetLv - minLv);

    const stats = { ...template.baseStats };
    const derived = calculateDerivedStats(stats, "base", template.techniques || []);
    const displayName = template.name;

    return {
      id: `ally_${template.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      templateId: template.id,
      isLeader: false,
      isAllyNpc: true,
      baseName: displayName,
      name: displayName,
      rarity: template.rarity || "N",
      race: template.race,
      aura: template.aura || "",
      portraitUrl: template.portraitUrl || "",
      minLevel: minLv,
      level: targetLv,
      pointsLeft: extraLevels * ptsPerLv,
      xp: 0,
      xpPerLevel: getXpRequiredForLevel(template.race, targetLv),
      minBaseStats: { ...template.baseStats },
      baseStats: stats,
      bp: stats.bp,
      levelAllocations: [],
      activeTransform: "base",
      oozaruBlocked: false,
      techniqueSlots: Math.max(raceCfg.techniqueSlots || 4, (template.techniques || []).length),
      transformationSlots: Math.max(raceCfg.transformationSlots || 1, (template.transformations || []).length),
      techniques: [...(template.techniques || [])],
      transformations: [...(template.transformations || [])],
      hp: Math.round(derived.hp),
      maxHp: Math.round(derived.hp),
      ki: Math.round(derived.kiBar),
      maxKi: Math.round(derived.kiBar),
      stamina: Math.round(derived.staminaBar),
      maxStamina: Math.round(derived.staminaBar),
      stunTurns: 0
    };
  }

  // Cria uma instância de chefe escalando automaticamente com pontos aleatórios por nível
  function buildBossInstance(bossId, level = 1) {
    const template = BOSSES_DB[bossId] || BOSSES_DB.raditz;
    const raceCfg = NPC_RACE_CONFIG[template.race] || RACE_CONFIG[template.race] || { pointsPerLevel: 4 };
    const ptsPerLv = raceCfg.pointsPerLevel || 4;

    const minLv = template.baseLevel || 1;
    const targetLv = Math.max(minLv, level);
    const extraLevels = Math.max(0, targetLv - minLv);

    const stats = { ...template.baseStats };
    const levelAllocations = [];
    const keys = ["bp", "stamina", "ki"];

    for (let lv = 0; lv < extraLevels; lv++) {
      const gainedThisLv = [];
      for (let p = 0; p < ptsPerLv; p++) {
        const chosenStat = keys[Math.floor(Math.random() * keys.length)];
        stats[chosenStat] += 1;
        gainedThisLv.push(chosenStat);
      }
      levelAllocations.push(gainedThisLv);
    }

    const derived = calculateDerivedStats(stats, "base", template.techniques || []);

    return {
      uid: `boss_${template.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      templateId: template.id,
      baseName: template.name,
      name: template.name,
      rarity: template.rarity || "N",
      tier: template.tier || 1,
      race: template.race,
      isBoss: true,
      oozaruBlocked: false,
      minLevel: minLv,
      level: targetLv,
      minBaseStats: { ...template.baseStats },
      baseStats: stats,
      levelAllocations,
      activeTransform: "base",
      techniques: [...(template.techniques || [])],
      transformations: [...(template.transformations || [])],
      hp: Math.round(derived.hp),
      maxHp: Math.round(derived.hp),
      ki: Math.round(derived.kiBar),
      maxKi: Math.round(derived.kiBar),
      stamina: Math.round(derived.staminaBar),
      maxStamina: Math.round(derived.staminaBar),
      stunTurns: 0,
      mafubaTurns: 0,
      xpReward: template.xpReward || 0,
      zeniReward: template.zeniReward || 0,
      itemDrops: Array.isArray(template.itemDrops) ? template.itemDrops.map(d => ({ ...d })) : []
    };
  }

  let selectedExploreDifficulty = DIFFICULTY_ORDER[0];
  let selectedStageId = EXPLORE_STAGES[0]?.id || "red_ribbon_ruins";

  // Estado ativo da exploração por salas e combate
  const exploreRun = {
    stage: null,
    currentRoom: 1,
    zeni: 0,
    party: [],
    inventory: [null, null, null], // 3 slots universais
    activeUseSlot: null,           // Slot aberto para escolher alvo na party
    currentEventType: null,
    pendingItemId: null,           // Item sorteado aguardando aceitar/recusar
    pendingItemSwapMode: false,    // True quando o inventário (3/3) está cheio
    pendingAlly: null,             // Aliado sorteado aguardando recrutar/recusar
    pendingAllySwapMode: false,    // True quando a party (4/4) está cheia
    allyLastTestNote: "",          // Feedback de teste de nível do aliado
    currentMentorId: null,         // Mestre sorteado na sala atual
    mentorSelectedMemberId: null,  // Personagem da party selecionado para aprender com o mestre
    mentorReplaceTarget: null,     // { kind: "tech"|"trans", skillId: "..." }
    mentorLastMessage: "",
    partySheetOpen: false,
    partySheetMemberId: null,
    partySheetSessionAdded: {},
    partySheetFeedback: "",
    combat: null,                  // Estado ativo da batalha na sala
    roomResolved: true
  };
