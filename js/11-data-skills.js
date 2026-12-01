  // =========================================================================
  // 2. CATÁLOGOS DE TÉCNICAS, TRANSFORMAÇÕES E RAÇAS (FICHA)
  // =========================================================================
  const TECHNIQUES_DB = {
    ki_blast: {
      id: "ki_blast",
      name: "Ki Blast",
      type: "active",
      target: "1 alvo selecionado",
      kiCost: 20,
      damageMult: 1.2,
      description: "Pequena esfera de energia que atinge 1 alvo selecionado."
    },
    ki_barrage: {
      id: "ki_barrage",
      name: "Ki Barrage",
      type: "active",
      target: "Alvos aleatórios (6 disparos)",
      kiCost: 50,
      damageMult: 0.5,
      hits: 6,
      description: "6 pequenas esferas de energia que atingem alvos aleatórios (Damage × 0,5 por esfera)."
    },
    energy_wave: {
      id: "energy_wave",
      name: "Energy Wave",
      type: "active",
      target: "Todos os alvos na mesma linha",
      kiCost: 100,
      damageMult: 1.4,
      description: "Onda de energia que atinge todos os alvos em mesma linha."
    },
    power_ball: {
      id: "power_ball",
      name: "Power Ball",
      type: "utility",
      target: "Campo / Próprio usuário",
      kiCost: 100,
      damageMult: 0,
      description: "Cria uma lua artificial que permite ao usuário se transformar em Oozaru mesmo de dia."
    },
    taiyoken: {
      id: "taiyoken",
      name: "Taiyoken",
      type: "control",
      target: "1 alvo selecionado",
      kiCost: 40,
      damageMult: 0,
      description: "Seleciona 1 alvo e o cega; este alvo perde seu próximo turno."
    },
    kamehameha: {
      id: "kamehameha",
      name: "Kamehameha",
      type: "active",
      target: "Todos os alvos na mesma linha",
      kiCost: 100,
      damageMult: 1.5,
      description: "Onda de energia concentrada que atinge todos os alvos em mesma linha."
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
      kiCost: 60,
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
      kiCost: 60,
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
      kiCost: 10,
      damageMult: 1.0,
      description: "Disparo rápido de laser pelos dedos que atinge 1 alvo."
    },
    supernova: {
      id: "supernova",
      name: "Supernova",
      type: "active",
      target: "Todos os alvos",
      kiCost: 200,
      damageMult: 4.2,
      description: "Esfera de energia colossal que atinge todos os alvos."
    },
    paralysis: {
      id: "paralysis",
      name: "Paralysis",
      type: "control",
      target: "1 alvo selecionado",
      kiCost: 20,
      damageMult: 0,
      description: "Paralisa 1 alvo selecionado, fazendo-o perder seu próximo turno."
    },
    mafuba: {
      id: "mafuba",
      name: "Mafuba",
      type: "control",
      target: "1 alvo selecionado",
      kiCost: 200,
      hpCostPercent: 30,
      damageMult: 0,
      exclusiveMentor: true,
      description: "Seleciona 1 alvo e, se a Stamina do alvo for menor que a do usuário, prende o alvo por 3 turnos (se todos os outros inimigos forem derrotados antes dele escapar, é derrotado automaticamente). Custa 200 KI e 30% do HP do usuário."
    },
    self_destruct: {
      id: "self_destruct",
      name: "Self Destruct",
      type: "active",
      target: "1 alvo selecionado",
      kiCost: 200,
      hpTargetDamagePercent: 70,
      killsUser: true,
      description: "Usuário seleciona 1 alvo, usuário se explode e causa dano no alvo (Dano igual a 70% do HP do usuário. Usuário morre ao usar esse ataque. Gasta 200 KI)."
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

  const SAIYAN_TECHS = ["ki_blast", "ki_barrage", "energy_wave", "power_ball"];
  const HUMAN_TECHS = ["ki_blast", "taiyoken", "kamehameha", "ki_control", "kienzan", "ki_suppression"];
  const HALF_SAIYAN_TECHS = Array.from(new Set([...SAIYAN_TECHS, ...HUMAN_TECHS]));

  const RACE_CONFIG = {
    "Saiyajin": {
      startPoints: 10,
      pointsPerLevel: 4,
      xpPerLevel: 100,
      xpGrowthBefore10: 0.10,
      xpGrowthAfter10: 0.20,
      chartColor: "#f59e0b",
      hasTailOption: true,
      techniqueSlots: 3,
      transformationSlots: 2,
      availableTechniques: SAIYAN_TECHS,
      availableTransformations: ["oozaru"],
      customFields: [
        { key: "cabelo", label: "Cabelo", options: ["Cabelo 1", "Cabelo 2", "Cabelo 3", "Cabelo 4", "Cabelo 5", "Cabelo 6"] },
        { key: "roupas", label: "Roupas", options: ["Armadura Saiyajin", "Traje de Treino", "Uniforme de Batalha", "Manto Nômade"] },
        { key: "cauda", label: "Cauda", options: ["Solta", "Amarrada na cintura", "Sem cauda"] },
        { key: "detalhes", label: "Detalhes Faciais", options: ["Padrão", "Cicatriz no rosto", "Olhar severo", "Marcas de batalha"] }
      ]
    },
    "Meio-Saiyajin": {
      startPoints: 8,
      pointsPerLevel: 2,
      xpPerLevel: 80,
      xpGrowthBefore10: 0.08,
      xpGrowthAfter10: 0.14,
      chartColor: "#38bdf8",
      hasTailOption: true,
      techniqueSlots: 4,
      transformationSlots: 2,
      availableTechniques: HALF_SAIYAN_TECHS,
      availableTransformations: ["oozaru"],
      customFields: [
        { key: "cabelo", label: "Cabelo", options: ["Cabelo 1", "Cabelo 2", "Cabelo 3", "Cabelo 4", "Cabelo 5", "Cabelo 6"] },
        { key: "roupas", label: "Roupas", options: ["Dogi Clássico", "Uniforme Escolar / Casual", "Armadura Leve", "Traje Moderno"] },
        { key: "cauda", label: "Cauda", options: ["Sem cauda", "Solta", "Amarrada na cintura"] },
        { key: "detalhes", label: "Detalhes Faciais", options: ["Padrão", "Cicatriz leve", "Expressão determinada", "Óculos / Visor"] }
      ]
    },
    "Terráqueo / Humano": {
      startPoints: 6,
      pointsPerLevel: 1,
      xpPerLevel: 60,
      xpGrowthBefore10: 0.05,
      xpGrowthAfter10: 0.08,
      chartColor: "#f87171",
      hasTailOption: false,
      techniqueSlots: 4,
      transformationSlots: 1,
      availableTechniques: HUMAN_TECHS,
      availableTransformations: [],
      customFields: [
        { key: "cabelo", label: "Cabelo", options: ["Cabelo 1", "Cabelo 2", "Cabelo 3", "Cabelo 4", "Cabelo 5", "Cabelo 6"] },
        { key: "roupas", label: "Roupas", options: ["Dogi de Artes Marciais", "Traje Urbano", "Uniforme Militar", "Roupa de Monge"] },
        { key: "detalhes", label: "Detalhes Faciais", options: ["Padrão", "Cicatriz", "Barba / Bigode", "Bandana / Faixa"] }
      ]
    },
    "Namekuseijin": {
      startPoints: 10,
      pointsPerLevel: 8,
      xpPerLevel: 100,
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
        { key: "detalhes", label: "Detalhes Faciais", options: ["Padrão", "Marcas Sábias", "Cicatriz de Guerra", "Olhar Místico"] }
      ]
    },
    "Arcosiano": {
      startPoints: 10,
      pointsPerLevel: 10,
      xpPerLevel: 140,
      xpGrowthBefore10: 0.15,
      xpGrowthAfter10: 0.25,
      chartColor: "#c084fc",
      hasTailOption: false,
      techniqueSlots: 2,
      transformationSlots: 4,
      availableTechniques: ["ki_blast", "energy_wave", "death_beam", "supernova", "paralysis"],
      availableTransformations: ["arcosian_f2", "arcosian_f3", "arcosian_f4"],
      customFields: [
        { key: "chifres", label: "Chifres", options: ["Chifre 1", "Chifre 2", "Chifre 3", "Chifre 4", "Chifre 5"] },
        { key: "cristais", label: "Cor dos Cristais", options: ["Roxo Real", "Azul Glacial", "Carmesim", "Dourado", "Esmeralda"] },
        { key: "tronco", label: "Tronco", options: ["Bio-Armadura Branca", "Carapaça Negra", "Blindagem Prateada", "Placas Douradas"] }
      ]
    }
  };

  function getXpRequiredForLevel(raceName, level = 1) {
    const cfg = RACE_CONFIG[raceName] || RACE_CONFIG[DEFAULT_RACE];
    const baseXp = cfg.xpPerLevel || 100;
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
    "Verde esmeralda": "rgba(74, 222, 128, 0.35)"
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
