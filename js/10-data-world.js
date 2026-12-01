  // =========================================================================
  // 1. CATÁLOGO DE ITENS, MESTRES, INIMIGOS & FASES OFICIAIS
  // =========================================================================
  const ITEMS_DB = {
    senzu_bean: {
      id: "senzu_bean",
      name: "Senzu Bean",
      description: "Semente dos Deuses: recupera 100% das barras de HP, KI e Stamina de 1 personagem.",
      useOnMember(member) {
        member.hp = member.maxHp;
        member.ki = member.maxKi;
        member.stamina = member.maxStamina;
      }
    }
  };

  function resolveItemByKey(rawKey) {
    if (!rawKey) return null;
    const clean = String(rawKey).trim();
    if (ITEMS_DB[clean]) return ITEMS_DB[clean];
    const lower = clean.toLowerCase();
    return Object.values(ITEMS_DB).find(item => item.name.toLowerCase() === lower) || null;
  }

  const MENTORS_DB = {
    mestre_kame: {
      id: "mestre_kame",
      name: "Mestre Kame",
      title: "O Eremita da Tartaruga",
      description: "Criador da Escola Tartaruga. Pode ensinar técnicas clássicas e selamentos avançados para guerreiros dignos.",
      techniques: ["kamehameha", "taiyoken", "mafuba"],
      transformations: [],
      defaultSkillCost: 20,
      techniqueCosts: {
        kamehameha: 20,
        taiyoken: 20,
        mafuba: 20
      },
      transformationCosts: {}
    }
  };

  function resolveMentorByKey(rawKey) {
    if (!rawKey) return null;
    const clean = String(rawKey).trim();
    if (MENTORS_DB[clean]) return MENTORS_DB[clean];
    const lower = clean.toLowerCase();
    return Object.values(MENTORS_DB).find(m => m.name.toLowerCase() === lower) || null;
  }

  // Raças genéricas exclusivas para NPCs/Inimigos (não aparecem na criação do jogador)
  const NPC_RACE_CONFIG = {
    "Monstro": {
      pointsPerLevel: 3
    }
  };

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

  // Catálogo base de inimigos
  const ENEMIES_DB = {
    saibaman: {
      id: "saibaman",
      name: "Saibaman",
      rarity: "N",
      race: "Monstro",
      baseLevel: 1,
      baseStats: { bp: 5, stamina: 5, ki: 5 },
      techniques: ["ki_barrage", "energy_wave", "self_destruct"],
      transformations: [],
      xpReward: 20,
      zeniReward: 10
    }
  };

  function resolveEnemyByKey(rawKey) {
    if (!rawKey) return null;
    const clean = String(rawKey).trim();
    if (ENEMIES_DB[clean]) return ENEMIES_DB[clean];
    const lower = clean.toLowerCase();
    return Object.values(ENEMIES_DB).find(e => e.name.toLowerCase() === lower) || null;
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

    const derived = calculateDerivedStats(stats, "base", template.techniques);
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
      techniques: [...template.techniques],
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
      zeniReward: template.zeniReward || 0
    };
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

    // Conta quantos inimigos têm o mesmo nome base para numerar (#1, #2...) apenas se houver repetidos
    const nameCounts = {};
    rawParty.forEach(e => {
      nameCounts[e.baseName] = (nameCounts[e.baseName] || 0) + 1;
    });

    const nameCursors = {};
    rawParty.forEach(e => {
      if (nameCounts[e.baseName] > 1) {
        nameCursors[e.baseName] = (nameCursors[e.baseName] || 0) + 1;
        e.name = `${e.baseName} #${nameCursors[e.baseName]}`;
      }
    });

    return rawParty;
  }

  // Catálogo base de aliados recrutáveis
  const ALLIES_DB = {
    yamcha: {
      id: "yamcha",
      name: "Yamcha",
      rarity: "N",
      race: "Terráqueo / Humano",
      baseLevel: 1,
      baseStats: { bp: 11, stamina: 10, ki: 15 },
      techniques: ["kamehameha"],
      transformations: []
    }
  };

  function resolveAllyByKey(rawKey) {
    if (!rawKey) return null;
    const clean = String(rawKey).trim();
    if (ALLIES_DB[clean]) return ALLIES_DB[clean];
    const lower = clean.toLowerCase();
    return Object.values(ALLIES_DB).find(a => a.name.toLowerCase() === lower) || null;
  }

  // Cria uma instância de aliado escalando automaticamente com pontos aleatórios por nível
  function buildAllyInstance(allyId, level = 1) {
    const template = ALLIES_DB[allyId] || ALLIES_DB.yamcha;
    const raceCfg = NPC_RACE_CONFIG[template.race] || RACE_CONFIG[template.race] || { pointsPerLevel: 1 };
    const ptsPerLv = raceCfg.pointsPerLevel || 1;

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

    const derived = calculateDerivedStats(stats, "base", template.techniques);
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
      minLevel: minLv,
      level: targetLv,
      xp: 0,
      xpPerLevel: getXpRequiredForLevel(template.race, targetLv),
      minBaseStats: { ...template.baseStats },
      baseStats: stats,
      bp: stats.bp,
      levelAllocations,
      activeTransform: "base",
      oozaruBlocked: false,
      techniqueSlots: Math.max(raceCfg.techniqueSlots || 4, (template.techniques || []).length),
      transformationSlots: Math.max(raceCfg.transformationSlots || 1, (template.transformations || []).length),
      techniques: [...template.techniques],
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

  // Catálogo base de chefes
  const BOSSES_DB = {
    raditz: {
      id: "raditz",
      name: "Raditz",
      race: "Saiyajin",
      baseLevel: 1,
      baseStats: { bp: 20, stamina: 20, ki: 20 },
      techniques: ["ki_blast", "energy_wave"],
      transformations: ["oozaru"],
      xpReward: 100,
      zeniReward: 50
    }
  };

  function resolveBossByKey(rawKey) {
    if (!rawKey) return null;
    const clean = String(rawKey).trim();
    if (BOSSES_DB[clean]) return BOSSES_DB[clean];
    const lower = clean.toLowerCase();
    return Object.values(BOSSES_DB).find(b => b.name.toLowerCase() === lower) || null;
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

    const derived = calculateDerivedStats(stats, "base", template.techniques);

    return {
      uid: `boss_${template.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      templateId: template.id,
      baseName: template.name,
      name: template.name,
      race: template.race,
      isBoss: true,
      oozaruBlocked: false,
      minLevel: minLv,
      level: targetLv,
      minBaseStats: { ...template.baseStats },
      baseStats: stats,
      levelAllocations,
      activeTransform: "base",
      techniques: [...template.techniques],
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
      zeniReward: template.zeniReward || 0
    };
  }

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

  function formatStageRoomsText(difficulty) {
    const total = getStageTotalRooms(difficulty);
    const bosses = buildBossRoomsForDifficulty(difficulty);
    if (!bosses.length) return `${total} salas`;
    if (bosses.length === 1) {
      return `${total} salas (Sala ${bosses[0]} é Sala de Chefe obrigatória)`;
    }
    const last = bosses[bosses.length - 1];
    const init = bosses.slice(0, -1).join(", ");
    return `${total} salas (Salas ${init} e ${last} são Salas de Chefes obrigatórias)`;
  }

  const EXPLORE_STAGES = [
    {
      id: "red_ribbon_ruins",
      name: "Ruínas da Red Ribbon",
      difficulty: "Fácil",
      diffClass: "easy",
      totalRooms: getStageTotalRooms("Fácil"),
      bossRooms: buildBossRoomsForDifficulty("Fácil"),
      bossLevel: 5,
      totalRoomsText: formatStageRoomsText("Fácil"),
      description: "Antigas instalações abandonadas da Red Ribbon, ainda protegidas por patrulhas remanescentes e sistemas de segurança.",
      perchanceItemList: "itens_red_ribbon",
      itemTable: [{ itemId: "senzu_bean", weight: 100 }],
      perchanceMentorList: "mestres_red_ribbon",
      mentorTable: [{ mentorId: "mestre_kame", weight: 100 }],
      perchanceEnemyList: "inimigos_red_ribbon",
      enemyTable: [{ enemyId: "saibaman" }],
      perchanceAllyList: "aliados_red_ribbon",
      allyTable: [{ allyId: "yamcha" }],
      perchanceBossList: "chefes_red_ribbon",
      bossTable: [{ bossId: "raditz", weight: 100 }],
      rates: {
        enemies: 30,
        allies: 25,
        items: 20,
        mentors: 10,
        checkpoints: 15
      }
    },
    {
      id: "vast_earth_desert",
      name: "O Vasto Deserto da Terra",
      difficulty: "Médio",
      diffClass: "medium",
      totalRooms: getStageTotalRooms("Médio"),
      bossRooms: buildBossRoomsForDifficulty("Médio"),
      bossLevel: 6,
      totalRoomsText: formatStageRoomsText("Médio"),
      description: "Região árida de cânions e tempestades de areia onde guerreiros errantes, saqueadores e ameaças poderosas disputam território.",
      perchanceItemList: "itens_deserto",
      itemTable: [{ itemId: "senzu_bean", weight: 100 }],
      perchanceMentorList: "mestres_deserto",
      mentorTable: [{ mentorId: "mestre_kame", weight: 100 }],
      perchanceEnemyList: "inimigos_deserto",
      enemyTable: [{ enemyId: "saibaman" }],
      perchanceAllyList: "aliados_deserto",
      allyTable: [{ allyId: "yamcha" }],
      perchanceBossList: "chefes_deserto",
      bossTable: [{ bossId: "raditz", weight: 100 }],
      rates: {
        enemies: 40,
        allies: 20,
        items: 18,
        mentors: 10,
        checkpoints: 12
      }
    },
    {
      id: "planet_vampa",
      name: "Exploração do Planeta Vampa",
      difficulty: "Difícil",
      diffClass: "hard",
      totalRooms: getStageTotalRooms("Difícil"),
      bossRooms: buildBossRoomsForDifficulty("Difícil"),
      bossLevel: 8,
      totalRoomsText: formatStageRoomsText("Difícil"),
      description: "Planeta inóspito repleto de criaturas brutais e adversários perigosos, com pouquíssimos pontos seguros para descanso.",
      perchanceItemList: "itens_vampa",
      itemTable: [{ itemId: "senzu_bean", weight: 100 }],
      perchanceMentorList: "mestres_vampa",
      mentorTable: [{ mentorId: "mestre_kame", weight: 100 }],
      perchanceEnemyList: "inimigos_vampa",
      enemyTable: [{ enemyId: "saibaman" }],
      perchanceAllyList: "aliados_vampa",
      allyTable: [{ allyId: "yamcha" }],
      perchanceBossList: "chefes_vampa",
      bossTable: [{ bossId: "raditz", weight: 100 }],
      rates: {
        enemies: 47,
        allies: 20,
        items: 15,
        mentors: 8,
        checkpoints: 10
      }
    }
  ];

  let selectedStageId = EXPLORE_STAGES[0].id;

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
    combat: null,                  // Estado ativo da batalha na sala
    roomResolved: true
  };
