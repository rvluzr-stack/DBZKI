  // =========================================================================
  // ARQUIVO DE CUSTOMIZAÇÃO FÁCIL (TEMPLATES DO CRIADOR)
  // =========================================================================
  // Use este arquivo para adicionar ou editar facilmente:
  //   1. Raças de NPCs / Inimigos (NPC_RACE_CONFIG)
  //   2. Itens (ITEMS_DB)
  //   3. Mestres (MENTORS_DB)
  //   4. Inimigos (ENEMIES_DB)
  //   5. Aliados recrutáveis (ALLIES_DB)
  //   6. Chefes por Tier (BOSSES_DB)
  //   7. Fases de Exploração (EXPLORE_STAGES)
  //
  // DICA SOBRE "stages":
  //   - stages: ["all"]  -> aparece em TODAS as fases
  //   - stages: ["vast_earth_desert"] -> aparece apenas nas fases listadas
  //
  // DICA SOBRE "rarity":
  //   - "N" (Normal, 60%) | "R" (Raro, 30%) | "SR" (Super Raro, 15%) | "LR" (Lendário, 5%)
  //
  // DICA SOBRE "tier" (apenas para Chefes):
  //   - tier: 1 -> aparece na Sala 10
  //   - tier: 2 -> aparece na Sala 20
  //   - tier: 3 -> aparece na Sala 30 em diante (30, 40...)
  // =========================================================================

  // -------------------------------------------------------------------------
  // 1. RAÇAS EXCLUSIVAS DE NPCs / INIMIGOS (NÃO APARECEM NA CRIAÇÃO DO JOGADOR)
  // -------------------------------------------------------------------------
  // TEMPLATE DE RAÇA NPC:
  // "NomeDaRaca": {
  //   pointsPerLevel: 3
  // },
  const NPC_RACE_CONFIG = {
    "Monstro": {
      pointsPerLevel: 3
    },
    "Animal": {
      pointsPerLevel: 3
    }
  };

  // -------------------------------------------------------------------------
  // 2. ITENS CONSUMÍVEIS (ITEMS_DB)
  // -------------------------------------------------------------------------
  // TEMPLATE DE ITEM:
  // meu_item: {
  //   id: "meu_item",
  //   name: "Nome do Item",
  //   rarity: "N",                         // "N" | "R" | "SR" | "LR"
  //   stages: ["all"],                     // ["all"] ou ["id_da_fase"]
  //   description: "Descrição exibida na sala de itens e no inventário.",
  //   useSummary: "HP +50%",               // Texto curto exibido ao usar
  //   useOnMember(member) {
  //     member.hp = Math.min(member.maxHp, member.hp + Math.round(member.maxHp * 0.5));
  //   }
  // },
  const ITEMS_DB = {
    senzu_bean: {
      id: "senzu_bean",
      name: "Senzu Bean",
      rarity: "SR",
      stages: ["all"],
      description: "Semente dos Deuses: recupera 100% das barras de HP, KI e Stamina de 1 personagem.",
      useSummary: "HP, KI e Stamina 100%",
      useOnMember(member) {
        member.hp = member.maxHp;
        member.ki = member.maxKi;
        member.stamina = member.maxStamina;
      }
    },
    costela_dinossauro: {
      id: "costela_dinossauro",
      name: "Costela de Dinossauro",
      rarity: "N",
      stages: ["vast_earth_desert"],
      description: "Carne nutritiva do deserto: recupera 20% de HP, Barra de Stamina e Barra de KI de 1 personagem.",
      useSummary: "HP, KI e Stamina +20%",
      useOnMember(member) {
        const hpGain = Math.max(1, Math.round(member.maxHp * 0.2));
        const kiGain = Math.max(1, Math.round(member.maxKi * 0.2));
        const stamGain = Math.max(1, Math.round(member.maxStamina * 0.2));
        member.hp = Math.min(member.maxHp, member.hp + hpGain);
        member.ki = Math.min(member.maxKi, member.ki + kiGain);
        member.stamina = Math.min(member.maxStamina, member.stamina + stamGain);
      }
    }
  };

  // -------------------------------------------------------------------------
  // 3. MESTRES (MENTORS_DB)
  // -------------------------------------------------------------------------
  // TEMPLATE DE MESTRE:
  // meu_mestre: {
  //   id: "meu_mestre",
  //   name: "Nome do Mestre",
  //   title: "Título do Mestre",
  //   rarity: "N",                         // "N" | "R" | "SR" | "LR"
  //   stages: ["all"],                     // ["all"] ou ["id_da_fase"]
  //   description: "Breve descrição do mestre.",
  //   techniques: ["kamehameha"],          // IDs de TECHNIQUES_DB
  //   transformations: [],                 // IDs de TRANSFORMATIONS_DB
  //   defaultSkillCost: 20,                // Preço padrão em Zeni
  //   techniqueCosts: { kamehameha: 20 },  // Preços individuais opcionais
  //   transformationCosts: {}
  // },
  const MENTORS_DB = {
    mestre_kame: {
      id: "mestre_kame",
      name: "Mestre Kame",
      title: "O Eremita da Tartaruga",
      rarity: "N",
      stages: ["all"],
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

  // -------------------------------------------------------------------------
  // 4. INIMIGOS COMUNS (ENEMIES_DB)
  // -------------------------------------------------------------------------
  // TEMPLATE DE INIMIGO:
  // meu_inimigo: {
  //   id: "meu_inimigo",
  //   name: "Nome do Inimigo",
  //   rarity: "N",                         // "N" | "R" | "SR" | "LR"
  //   stages: ["all"],                     // ["all"] ou ["id_da_fase"]
  //   race: "Monstro",                     // "Monstro", "Animal", "Saiyajin", etc.
  //   baseLevel: 1,
  //   baseStats: { bp: 5, stamina: 5, ki: 5 },
  //   techniques: [],                      // IDs de TECHNIQUES_DB
  //   transformations: [],                 // IDs de TRANSFORMATIONS_DB
  //   xpReward: 20,
  //   zeniReward: 10,
  //   itemDrops: [                         // Opcional: chance de 0.0 a 1.0 (ex.: 0.30 = 30%)
  //     { itemId: "costela_dinossauro", chance: 0.30 }
  //   ]
  // },
  const ENEMIES_DB = {
    saibaman: {
      id: "saibaman",
      name: "Saibaman",
      rarity: "N",
      stages: ["all"],
      race: "Monstro",
      baseLevel: 1,
      baseStats: { bp: 5, stamina: 5, ki: 5 },
      techniques: ["ki_barrage", "energy_wave", "self_destruct"],
      transformations: [],
      xpReward: 20,
      zeniReward: 10,
      itemDrops: []
    },
    dinossauro_deserto: {
      id: "dinossauro_deserto",
      name: "Dinossauro do Deserto",
      rarity: "N",
      stages: ["vast_earth_desert"],
      race: "Animal",
      baseLevel: 1,
      baseStats: { bp: 6, stamina: 5, ki: 1 },
      techniques: [],
      transformations: [],
      xpReward: 10,
      zeniReward: 0,
      itemDrops: [
        { itemId: "costela_dinossauro", chance: 0.30 }
      ]
    }
  };

  // -------------------------------------------------------------------------
  // 5. ALIADOS RECRUTÁVEIS (ALLIES_DB)
  // -------------------------------------------------------------------------
  // TEMPLATE DE ALIADO:
  // meu_aliado: {
  //   id: "meu_aliado",
  //   name: "Nome do Aliado",
  //   rarity: "N",                         // "N" | "R" | "SR" | "LR"
  //   stages: ["all"],                     // ["all"] ou ["id_da_fase"]
  //   race: "Terráqueo / Humano",          // Use uma raça de RACE_CONFIG
  //   aura: "Azul elétrica",               // Cor de AURA_COLORS
  //   portraitUrl: "",                     // URL opcional da foto do personagem
  //   baseLevel: 1,
  //   baseStats: { bp: 10, stamina: 10, ki: 10 },
  //   techniques: ["kamehameha"],          // IDs de TECHNIQUES_DB
  //   transformations: []                  // IDs de TRANSFORMATIONS_DB
  // },
  const ALLIES_DB = {
    yamcha: {
      id: "yamcha",
      name: "Yamcha",
      rarity: "N",
      stages: ["all"],
      race: "Terráqueo / Humano",
      aura: "Azul elétrica",
      portraitUrl: "",
      baseLevel: 1,
      baseStats: { bp: 11, stamina: 10, ki: 15 },
      techniques: ["kamehameha"],
      transformations: []
    }
  };

  // -------------------------------------------------------------------------
  // 6. CHEFES POR TIER E RARIDADE (BOSSES_DB)
  // -------------------------------------------------------------------------
  // TEMPLATE DE CHEFE:
  // meu_chefe: {
  //   id: "meu_chefe",
  //   name: "Nome do Chefe",
  //   rarity: "N",                         // "N" | "R" | "SR" | "LR"
  //   tier: 1,                             // 1 (Sala 10) | 2 (Sala 20) | 3 (Sala 30+)
  //   stages: ["all"],                     // ["all"] ou ["id_da_fase"]
  //   race: "Saiyajin",
  //   baseLevel: 1,
  //   baseStats: { bp: 20, stamina: 20, ki: 20 },
  //   techniques: ["ki_blast", "energy_wave"],
  //   transformations: ["oozaru"],
  //   xpReward: 100,
  //   zeniReward: 50,
  //   itemDrops: []
  // },
  const BOSSES_DB = {
    raditz: {
      id: "raditz",
      name: "Raditz",
      rarity: "N",
      tier: 1,
      stages: ["all"],
      race: "Saiyajin",
      baseLevel: 1,
      baseStats: { bp: 20, stamina: 20, ki: 20 },
      techniques: ["ki_blast", "energy_wave"],
      transformations: ["oozaru"],
      xpReward: 100,
      zeniReward: 50,
      itemDrops: []
    },
    nappa: {
      id: "nappa",
      name: "Nappa",
      rarity: "N",
      tier: 2,
      stages: ["all"],
      race: "Saiyajin",
      baseLevel: 1,
      baseStats: { bp: 40, stamina: 45, ki: 30 },
      techniques: ["ki_blast", "energy_wave", "seed_plant"],
      transformations: ["oozaru"],
      xpReward: 240,
      zeniReward: 80,
      itemDrops: []
    },
    vegeta: {
      id: "vegeta",
      name: "Vegeta",
      rarity: "N",
      tier: 3,
      stages: ["all"],
      race: "Saiyajin",
      baseLevel: 1,
      baseStats: { bp: 55, stamina: 50, ki: 70 },
      techniques: ["ki_barrage", "power_ball", "galick_gun"],
      transformations: ["oozaru"],
      xpReward: 300,
      zeniReward: 120,
      itemDrops: []
    }
  };

  // -------------------------------------------------------------------------
  // 7. FASES DE EXPLORAÇÃO (EXPLORE_STAGES)
  // -------------------------------------------------------------------------
  // TEMPLATE DE NOVA FASE:
  // {
  //   id: "id_unico_da_fase",
  //   name: "Nome da Nova Fase",
  //   difficulty: "Fácil",                 // "Fácil" (20 salas) | "Médio" (30 salas) | "Difícil" (40 salas)
  //   bossLevel: 5,                        // Informação exibida no painel da fase
  //   description: "Descrição temática da fase.",
  //   rates: {                             // Soma deve totalizar 100
  //     enemies: 30,
  //     allies: 25,
  //     items: 20,
  //     mentors: 10,
  //     checkpoints: 15
  //   }
  // },
  // Obs.: Itens, Inimigos, Aliados, Mestres e Chefes que tenham `stages: ["all"]`
  // ou `stages: ["id_unico_da_fase"]` aparecem automaticamente nesta fase!
  const EXPLORE_STAGES = [
    {
      id: "red_ribbon_ruins",
      name: "Ruínas da Red Ribbon",
      difficulty: "Fácil",
      bossLevel: 5,
      description: "Antigas instalações abandonadas da Red Ribbon, ainda protegidas por patrulhas remanescentes e sistemas de segurança.",
      perchanceItemList: "itens_red_ribbon",
      perchanceMentorList: "mestres_red_ribbon",
      perchanceEnemyList: "inimigos_red_ribbon",
      perchanceAllyList: "aliados_red_ribbon",
      perchanceBossList: "chefes_red_ribbon",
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
      bossLevel: 6,
      description: "Região árida de cânions e tempestades de areia onde guerreiros errantes, dinossauros e ameaças poderosas disputam território.",
      perchanceItemList: "itens_deserto",
      perchanceMentorList: "mestres_deserto",
      perchanceEnemyList: "inimigos_deserto",
      perchanceAllyList: "aliados_deserto",
      perchanceBossList: "chefes_deserto",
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
      bossLevel: 8,
      description: "Planeta inóspito repleto de criaturas brutais e adversários perigosos, com pouquíssimos pontos seguros para descanso.",
      perchanceItemList: "itens_vampa",
      perchanceMentorList: "mestres_vampa",
      perchanceEnemyList: "inimigos_vampa",
      perchanceAllyList: "aliados_vampa",
      perchanceBossList: "chefes_vampa",
      rates: {
        enemies: 47,
        allies: 20,
        items: 15,
        mentors: 8,
        checkpoints: 10
      }
    }
  ];
