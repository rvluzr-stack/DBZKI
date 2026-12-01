
  const SAVE_KEY = "db_text_rpg_char_v4";
  const LEVELS_PER_NEW_TECH = 5;
  const MAX_ENEMY_PARTY_SIZE = 4;
  const MAX_PARTY_SIZE = 4;
  const BOSS_ROOM_INTERVAL = 10;

  const DIFFICULTY_ROOMS_CONFIG = {
    "Fácil": 20,
    "Médio": 30,
    "Difícil": 40
  };

  const RARITY_CONFIG = {
    N:  { id: "N",  label: "N",  name: "Normal",     weight: 60, cssClass: "rarity-n"  },
    R:  { id: "R",  label: "R",  name: "Raro",       weight: 30, cssClass: "rarity-r"  },
    SR: { id: "SR", label: "SR", name: "Super Raro", weight: 15, cssClass: "rarity-sr" },
    LR: { id: "LR", label: "LR", name: "Lendário",   weight: 5,  cssClass: "rarity-lr" }
  };

