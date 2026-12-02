  // =========================================================================
  // 2. CATÁLOGOS DE TÉCNICAS, TRANSFORMAÇÕES E RAÇAS (FICHA)
  // =========================================================================
  const TECHNIQUES_DB = {
    ki_blast: {
      id: "ki_blast",
      name: "Ki Blast",
      type: "active",
      target: "1 alvo selecionado",
      kiCost: 10,
      damageMult: 1.2,
      description: "Pequena esfera de energia que atinge 1 alvo selecionado."
    },
    ki_barrage: {
      id: "ki_barrage",
      name: "Ki Barrage",
      type: "active",
      target: "Alvos aleatórios (6 disparos)",
      kiCost: 25,
      damageMult: 0.5,
      hits: 6,
      description: "6 pequenas esferas de energia que atingem alvos aleatórios (Damage × 0,5 por esfera)."
    },
    energy_wave: {
      id: "energy_wave",
      name: "Energy Wave",
      type: "active",
      target: "Todos os alvos na mesma linha",
      kiCost: 50,
      damageMult: 1.4,
      description: "Onda de energia que atinge todos os alvos em mesma linha."
    },
    power_ball: {
      id: "power_ball",
      name: "Power Ball",
      type: "utility",
      target: "Campo / Próprio usuário",
      kiCost: 50,
      damageMult: 0,
      description: "Cria uma lua artificial que permite ao usuário se transformar em Oozaru mesmo de dia."
    },
    zenkai: {
      id: "zenkai",
      name: "Zenkai",
      type: "passive",
      kiCost: 0,
      description: "Habilidade passiva (Saiyajins e Meio-Saiyajins): se o personagem finalizar uma batalha vivo com menos de 10% do HP total, recebe +2 pontos para distribuir na ficha."
    },
    taiyoken: {
      id: "taiyoken",
      name: "Taiyoken",
      type: "control",
      target: "1 alvo selecionado",
      kiCost: 20,
      damageMult: 0,
      description: "Seleciona 1 alvo e o cega; este alvo perde seu próximo turno."
    },
    kamehameha: {
      id: "kamehameha",
      name: "Kamehameha",
      type: "active",
      target: "Todos os alvos na mesma linha",
      kiCost: 50,
      damageMult: 1.5,
      description: "Onda de energia concentrada que atinge todos os alvos em mesma linha."
    },
    galick_gun: {
      id: "galick_gun",
      name: "Galick Gun",
      type: "active",
      target: "Todos os alvos na mesma linha",
      kiCost: 50,
      damageMult: 1.6,
      description: "Onda de energia devastadora que atinge todos os alvos na mesma linha (1,6x de dano)."
    },
    seed_plant: {
      id: "seed_plant",
      name: "Seed Plant",
      type: "utility",
      target: "Campo (Invocação)",
      kiCost: 100,
      damageMult: 0,
      description: "Planta de 1 a 2 sementes no campo; após 1 rodada, nascem Saibamens (LV 5) para lutar ao lado do usuário e a ordem de turnos por Stamina é recalculada."
    },
    ki_control: {
      id: "ki_control",
      name: "KI Control",
      type: "passive",
      kiCost: 0,
      description: "Habilidade passiva: todas as técnicas e transformações que gastam KI passam a gastar 10% a menos."
    },
    kienzan: {
      id: "kienzan",
      name: "Kienzan",
      type: "active",
      target: "1 alvo (Indefensável)",
      kiCost: 30,
      damageMult: 1.2,
      unblockable: true,
      description: "Disco de energia afiado que atinge 1 alvo. Indefensável."
    },
    ki_suppression: {
      id: "ki_suppression",
      name: "KI Suppression",
      type: "passive",
      kiCost: 0,
      description: "Habilidade passiva: o usuário perde 20% da Barra de KI final, mas ganha 20% de Barra de Stamina final."
    },
    heal: {
      id: "heal",
      name: "Heal",
      type: "support",
      target: "1 aliado selecionado",
      kiCost: 30,
      healPercent: 10,
      description: "Recupera 10% de HP máximo de 1 aliado selecionado."
    },
    regen: {
      id: "regen",
      name: "Regen",
      type: "passive",
      kiCost: 0,
      regenPercent: 5,
      description: "Habilidade passiva: todo final do seu turno, o usuário recupera 5% de seu HP máximo."
    },
    death_beam: {
      id: "death_beam",
      name: "Death Beam",
      type: "active",
      target: "1 alvo selecionado",
      kiCost: 5,
      damageMult: 1.1,
      description: "Disparo rápido de laser pelos dedos que atinge 1 alvo (1,1x de dano)."
    },
    supernova: {
      id: "supernova",
      name: "Supernova",
      type: "active",
      target: "Todos os alvos",
      kiCost: 100,
      damageMult: 4.2,
      description: "Esfera de energia colossal que atinge todos os alvos."
    },
    paralysis: {
      id: "paralysis",
      name: "Paralysis",
      type: "control",
      target: "1 alvo selecionado",
      kiCost: 10,
      damageMult: 0,
      description: "Paralisa 1 alvo selecionado, fazendo-o perder seu próximo turno."
    },
    mafuba: {
      id: "mafuba",
      name: "Mafuba",
      type: "control",
      target: "1 alvo selecionado",
      kiCost: 100,
      hpCostPercent: 30,
      damageMult: 0,
      exclusiveMentor: true,
      description: "Seleciona 1 alvo e, se a Stamina do alvo for menor que a do usuário, prende o alvo por 3 turnos (se todos os outros inimigos forem derrotados antes dele escapar, é derrotado automaticamente). Custa 100 KI e 30% do HP do usuário."
    },
    self_destruct: {
      id: "self_destruct",
      name: "Self Destruct",
      type: "active",
      target: "1 alvo selecionado",
      kiCost: 100,
      hpTargetDamagePercent: 70,
      killsUser: true,
      description: "Usuário seleciona 1 alvo, se explode e causa dano igual a 70% do HP total do usuário. Usuário morre ao usar esse ataque. Gasta 100 KI."
    }
  };

  const TRANSFORMATIONS_DB = {
    base: {
      id: "base",
      name: "Forma Base",
      stepMultiplier: 1,
      totalMultiplier: 1,
      drainsKi: false,
      permanent: false,
      requiresTail: false,
      requiresForm: null,
      description: "Estado natural de combate sem multiplicadores ativos."
    },
    oozaru: {
      id: "oozaru",
      name: "Oozaru",
      stepMultiplier: 10,
      totalMultiplier: 10,
      drainsKi: true,
      permanent: false,
      requiresTail: true,
      requiresForm: null,
      description: "Multiplicador 10x. Só pode ser ativada sob lua cheia ou Power Ball e exige cauda (se perder a cauda, fica bloqueada)."
    },
    super_saiyan: {
      id: "super_saiyan",
      name: "Super Saiyajin",
      stepMultiplier: 50,
      totalMultiplier: 50,
      drainsKi: true,
      permanent: false,
      requiresTail: false,
      requiresForm: null,
      description: "Multiplicador 50x. Transformação lendária disponível para Saiyajins e Meio-Saiyajins (desbloqueada para testes). Consome KI por turno."
    },
    giant_form: {
      id: "giant_form",
      name: "Giant Form",
      stepMultiplier: 2,
      totalMultiplier: 2,
      drainsKi: true,
      permanent: false,
      requiresTail: false,
      requiresForm: null,
      description: "Multiplicador 2x. Aumenta drasticamente o porte físico e o poder de combate."
    },
    arcosian_f2: {
      id: "arcosian_f2",
      name: "Forma 2",
      stepMultiplier: 2,
      totalMultiplier: 2,
      drainsKi: false,
      permanent: true,
      requiresTail: false,
      requiresForm: null,
      description: "Multiplicador 2x sobre a Base (2x total). Permanente: não pode regredir para a Forma Base e não consome KI."
    },
    arcosian_f3: {
      id: "arcosian_f3",
      name: "Forma 3",
      stepMultiplier: 2,
      totalMultiplier: 4,
      drainsKi: false,
      permanent: true,
      requiresTail: false,
      requiresForm: "arcosian_f2",
      description: "Multiplicador 2x sobre a Forma 2 (4x total). Exige Forma 2. Permanente e não consome KI."
    },
    arcosian_f4: {
      id: "arcosian_f4",
      name: "Forma 4",
      stepMultiplier: 2,
      totalMultiplier: 8,
      drainsKi: false,
      permanent: true,
      requiresTail: false,
      requiresForm: "arcosian_f3",
      description: "Multiplicador 2x sobre a Forma 3 (8x total). Exige Forma 3. Permanente e não consome KI."
    }
  };

  const SAIYAN_TECHS = ["ki_blast", "ki_barrage", "energy_wave", "power_ball", "zenkai"];
  const HUMAN_TECHS = ["ki_blast", "taiyoken", "kamehameha", "ki_control", "kienzan", "ki_suppression"];
  const HALF_SAIYAN_TECHS = Array.from(new Set([...SAIYAN_TECHS, ...HUMAN_TECHS]));

  const HAIR_COLOR_OPTIONS = ["Preto", "Castanho", "Loiro", "Ruivo", "Azul", "Roxo", "Branco", "Prateado"];
  const EYE_COLOR_OPTIONS = ["Preto", "Castanho", "Azul", "Verde", "Cinza", "Âmbar"];

  const RACE_CONFIG = {
    "Saiyajin": {
      startPoints: 12,
      pointsPerLevel: 8,
      xpPerLevel: 50,
      xpGrowthBefore10: 0.10,
      xpGrowthAfter10: 0.20,
      chartColor: "#f59e0b",
      hasTailOption: true,
      techniqueSlots: 3,
      transformationSlots: 2,
      availableTechniques: SAIYAN_TECHS,
      availableTransformations: ["oozaru", "super_saiyan"],
      customFields: [
        { key: "cabelo", label: "Cabelo", options: ["Cabelo 1", "Cabelo 2", "Cabelo 3", "Cabelo 4"] },
        { key: "roupas", label: "Roupas", options: ["Armadura Saiyajin", "Traje de Treino", "Uniforme de Batalha", "Manto Nômade"] },
        { key: "cauda", label: "Cauda", options: ["Solta", "Amarrada na cintura", "Sem cauda"] },
        { key: "detalhes", label: "Detalhes Faciais", options: ["Padrão", "Cicatriz no rosto", "Barba", "Cicatriz no olho"] }
      ]
    },
    "Meio-Saiyajin": {
      startPoints: 10,
      pointsPerLevel: 4,
      xpPerLevel: 40,
      xpGrowthBefore10: 0.08,
      xpGrowthAfter10: 0.14,
      chartColor: "#38bdf8",
      hasTailOption: true,
      techniqueSlots: 4,
      transformationSlots: 2,
      availableTechniques: HALF_SAIYAN_TECHS,
      availableTransformations: ["oozaru", "super_saiyan"],
      customFields: [
        { key: "cabelo", label: "Cabelo", options: ["Cabelo 1", "Cabelo 2", "Cabelo 3", "Cabelo 4", "Cabelo 5", "Cabelo 6"] },
        { key: "corCabelo", label: "Cor do Cabelo", options: HAIR_COLOR_OPTIONS },
        { key: "roupas", label: "Roupas", options: ["Dogi Clássico", "Uniforme Escolar / Casual", "Armadura Leve", "Traje Moderno"] },
        { key: "cauda", label: "Cauda", options: ["Sem cauda", "Solta", "Amarrada na cintura"] },
        { key: "detalhes", label: "Detalhes Faciais", options: ["Padrão", "Cicatriz no rosto", "Óculos / Visor", "Cicatriz dupla"] }
      ]
    },
    "Terráqueo / Humano": {
      startPoints: 8,
      pointsPerLevel: 2,
      xpPerLevel: 30,
      xpGrowthBefore10: 0.05,
      xpGrowthAfter10: 0.08,
      chartColor: "#f87171",
      hasTailOption: false,
      techniqueSlots: 4,
      transformationSlots: 1,
      availableTechniques: HUMAN_TECHS,
      availableTransformations: [],
      customFields: [
        { key: "cabelo", label: "Cabelo", options: ["Cabelo 1", "Cabelo 2", "Cabelo 3", "Cabelo 4", "Cabelo 5"] },
        { key: "corCabelo", label: "Cor do Cabelo", options: HAIR_COLOR_OPTIONS },
        { key: "corOlhos", label: "Cor dos Olhos", options: EYE_COLOR_OPTIONS },
        { key: "roupas", label: "Roupas", options: ["Dogi de Artes Marciais", "Traje Urbano", "Uniforme Militar", "Roupa de Monge"] },
        { key: "detalhes", label: "Detalhes Faciais", options: ["Padrão", "Cicatriz no rosto", "Barba", "Pontos na testa"] }
      ]
    },
    "Namekuseijin": {
      startPoints: 12,
      pointsPerLevel: 10,
      xpPerLevel: 50,
      xpGrowthBefore10: 0.15,
      xpGrowthAfter10: 0.20,
      chartColor: "#4ade80",
      hasTailOption: false,
      techniqueSlots: 4,
      transformationSlots: 1,
      availableTechniques: ["ki_blast", "energy_wave", "ki_control", "heal", "regen"],
      availableTransformations: ["giant_form"],
      customFields: [
        { key: "roupas", label: "Roupas", options: ["Túnica Namekuseijin", "Capa Branca & Turbante", "Traje de Guerreiro", "Veste Anciã"] },
        { key: "corCorpo", label: "Cor do Corpo", options: ["Verde Clássico", "Verde Escuro", "Verde Claro", "Verde Azulado"] },
        { key: "detalhes", label: "Detalhes Faciais", options: ["Padrão", "Marcas sábias", "Cicatriz no olho", "Cicatriz no rosto"] }
      ]
    },
    "Arcosiano": {
      startPoints: 12,
      pointsPerLevel: 12,
      xpPerLevel: 70,
      xpGrowthBefore10: 0.15,
      xpGrowthAfter10: 0.25,
      chartColor: "#c084fc",
      hasTailOption: false,
      techniqueSlots: 2,
      transformationSlots: 4,
      availableTechniques: ["ki_blast", "energy_wave", "death_beam", "supernova", "paralysis"],
      availableTransformations: ["arcosian_f2", "arcosian_f3", "arcosian_f4"],
      customFields: [
        { key: "chifres", label: "Chifres", options: ["Chifre 1", "Chifre 2", "Chifre 3", "Chifre 4"] },
        { key: "cristais", label: "Cor dos Cristais", options: ["Roxo Real", "Azul Glacial", "Carmesim", "Dourado", "Esmeralda"] },
        { key: "tronco", label: "Tronco", options: ["Bio-Armadura Branca", "Carapaça Negra", "Blindagem Prateada", "Placas Douradas"] }
      ]
    }
  };

  function getXpRequiredForLevel(raceName, level = 1) {
    const cfg = RACE_CONFIG[raceName] || RACE_CONFIG[DEFAULT_RACE];
    const baseXp = cfg.xpPerLevel || 50;
    const earlyRate = typeof cfg.xpGrowthBefore10 === "number" ? cfg.xpGrowthBefore10 : 0.10;
    const lateRate = typeof cfg.xpGrowthAfter10 === "number" ? cfg.xpGrowthAfter10 : earlyRate;
    const targetLv = Math.max(1, Math.floor(Number(level) || 1));

    let required = baseXp;
    for (let lv = 2; lv <= targetLv; lv++) {
      const rate = lv > 10 ? lateRate : earlyRate;
      required *= (1 + rate);
    }
    return Math.round(required);
  }

  const AURA_COLORS = {
    "Dourada intensa": "rgba(250, 204, 21, 0.35)",
    "Azul elétrica": "rgba(56, 189, 248, 0.35)",
    "Branca pura": "rgba(248, 250, 252, 0.30)",
    "Roxa sombria": "rgba(192, 132, 252, 0.35)",
    "Vermelha flamejante": "rgba(248, 113, 113, 0.35)",
    "Verde esmeralda": "rgba(74, 222, 128, 0.35)",
    "Rosa maligna": "rgba(209, 48, 102, 0.38)",
    "Verde lendário": "rgba(205, 252, 96, 0.38)"
  };

  const DEFAULT_RACE = "Saiyajin";
  const BASE_MIN_STATS = { bp: 5, stamina: 5, ki: 5 };

  const state = {
    level: 1,
    xp: 0,
    zeni: 0,
    pointsLeft: RACE_CONFIG[DEFAULT_RACE].startPoints,
    stats: { ...BASE_MIN_STATS },
    minStats: { ...BASE_MIN_STATS },
    visuals: {},
    equippedTechniques: [],
    equippedTransformations: [],
    claimedMilestoneUnlocks: 0
  };

  let draftCharacter = null;
