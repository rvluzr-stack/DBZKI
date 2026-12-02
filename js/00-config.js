  const SAVE_KEY = "db_text_rpg_char_v4";
  const LEVELS_PER_NEW_TECH = 10;
  const MAX_ENEMY_PARTY_SIZE = 4;
  const MAX_PARTY_SIZE = 4;
  const BOSS_ROOM_INTERVAL = 10;

  const DIFFICULTY_ROOMS_CONFIG = {
    "Fácil": 20,
    "Médio": 30,
    "Difícil": 40
  };

  const DIFFICULTY_META = {
    "Fácil": {
      id: "Fácil",
      diffClass: "easy",
      tagline: "20 salas • Chefes nas salas 10 (Tier 1) e 20 (Tier 2)",
      description: "Ideal para começar sua jornada, recrutar aliados, acumular Zeni e evoluir a equipe com mais segurança."
    },
    "Médio": {
      id: "Médio",
      diffClass: "medium",
      tagline: "30 salas • Chefes nas salas 10 (T1), 20 (T2) e 30 (T3)",
      description: "Encontros mais frequentes e ameaças variadas em expedições longas com chefes até o Tier 3."
    },
    "Difícil": {
      id: "Difícil",
      diffClass: "hard",
      tagline: "40 salas • Chefes nas salas 10 (T1), 20 (T2), 30 e 40 (T3)",
      description: "Regiões hostis com poucos pontos de descanso e alta frequência de combates intensos."
    }
  };

  const DIFFICULTY_ORDER = ["Fácil", "Médio", "Difícil"];

  const RARITY_CONFIG = {
    N:  { id: "N",  label: "N",  name: "Normal",     weight: 60, cssClass: "rarity-n"  },
    R:  { id: "R",  label: "R",  name: "Raro",       weight: 30, cssClass: "rarity-r"  },
    SR: { id: "SR", label: "SR", name: "Super Raro", weight: 15, cssClass: "rarity-sr" },
    LR: { id: "LR", label: "LR", name: "Lendário",   weight: 5,  cssClass: "rarity-lr" }
  };
