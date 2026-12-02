  // =========================================================================
  // MOTOR DE COMBATE POR TURNOS
  // =========================================================================
  function getCombatantDerived(unit) {
    const baseStats = unit.baseStats || { bp: unit.bp || 5, stamina: 5, ki: 5 };
    const tfId = unit.activeTransform || "base";
    const techs = unit.techniques || [];
    return calculateDerivedStats(baseStats, tfId, techs);
  }

  function isEnemyOutOfAction(enemy) {
    return enemy.hp <= 0 || (enemy.mafubaTurns || 0) > 0;
  }

  const HIDDEN_DODGE_CHANCE = 0.05;

  function isUnitExhausted(unit) {
    return Boolean(unit && (unit.maxStamina || 0) > 0 && (unit.stamina || 0) <= unit.maxStamina * 0.10);
  }

  function getBlockStaminaCost(unit) {
    return Math.max(1, Math.round((unit?.maxStamina || 0) * 0.05));
  }

  function getDodgeStaminaCost(unit) {
    return Math.max(1, Math.round((unit?.maxStamina || 0) * 0.05));
  }

  function getEffectiveSkillKiCost(unit, baseKiCost) {
    if (!baseKiCost || baseKiCost <= 0) return 0;
    let cost = baseKiCost;
    if (unit && (unit.techniques || []).includes("ki_control")) {
      cost *= 0.9;
    }
    if (isUnitExhausted(unit)) {
      cost *= 1.1;
    }
    return Math.ceil(Number(cost.toFixed(6)));
  }

  function applyAttackDamage(target, rawDamage, options = {}) {
    const canDodge = options.canDodge !== false;
    const unblockable = Boolean(options.unblockable);

    // Habilidade passiva oculta: 5% de chance de esquivar de ataques físicos ou de KI (0 dano, -5% Stamina máx.)
    if (canDodge && target && target.hp > 0 && (target.mafubaTurns || 0) <= 0) {
      const dodgeCost = getDodgeStaminaCost(target);
      if ((target.stamina || 0) >= dodgeCost && Math.random() < HIDDEN_DODGE_CHANCE) {
        target.stamina = Math.max(0, target.stamina - dodgeCost);
        return {
          dodged: true,
          damage: 0,
          blocked: false,
          exhaustedBonus: false,
          dodgeCost
        };
      }
    }

    let dmg = Math.max(1, Number(rawDamage) || 1);
    let blocked = false;
    let exhaustedBonus = false;

    if (target && target.isBlocking && !unblockable) {
      dmg *= 0.5;
      blocked = true;
    }

    if (isUnitExhausted(target)) {
      dmg *= 1.1;
      exhaustedBonus = true;
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    if (target) {
      target.hp = Math.max(0, target.hp - finalDmg);
    }

    return {
      dodged: false,
      damage: finalDmg,
      blocked,
      exhaustedBonus,
      dodgeCost: 0
    };
  }

  function formatDamageModifiersNote(res) {
    const notes = [];
    if (res.blocked) notes.push("🛡️ Block -50%");
    if (res.exhaustedBonus) notes.push("🥵 Exausto +10%");
    return notes.length ? ` (${notes.join(" • ")})` : "";
  }

  function resolveQueueUnit(entry, combat) {
    if (!entry || !combat) return null;
    if (entry.side === "party") {
      return exploreRun.party.find(m => m.id === entry.id) || null;
    }
    return combat.enemies.find(e => e.uid === entry.uid) || null;
  }

  function buildRoundTurnQueue(combat) {
    const entries = [];

    exploreRun.party.forEach(m => {
      if (m && m.hp > 0) {
        entries.push({
          side: "party",
          id: m.id,
          name: m.name,
          staminaStat: getCombatantDerived(m).effectiveStamina,
          tieRoll: Math.random()
        });
      }
    });

    (combat.enemies || []).forEach(e => {
      if (e && e.hp > 0) {
        entries.push({
          side: "enemy",
          uid: e.uid,
          name: e.name,
          staminaStat: getCombatantDerived(e).effectiveStamina,
          tieRoll: Math.random()
        });
      }
    });

    entries.sort((a, b) => (b.staminaStat - a.staminaStat) || (b.tieRoll - a.tieRoll));
    return entries;
  }

  function startCombatEncounter(enemiesList) {
    exploreRun.party.forEach(m => {
      m.stunTurns = 0;
      m.isBlocking = false;
    });
    enemiesList.forEach(e => {
      e.isBlocking = false;
    });

    exploreRun.combat = {
      round: 1,
      activePartyIndex: -1,
      activeQueueIndex: -1,
      turnQueue: [],
      turnCursor: 0,
      artificialMoon: false,
      pendingSummons: [],
      pendingTargetAction: null, // { type: "basic" | "tech" | "heal", techId?: string }
      enemies: enemiesList,
      outcome: "ongoing", // "ongoing" | "victory" | "defeat"
      logs: [`⚔️ Combate iniciado contra <strong>${enemiesList.map(e => `${e.name} (LV ${e.level})`).join(", ")}</strong>!`]
    };

    exploreRun.combat.turnQueue = buildRoundTurnQueue(exploreRun.combat);
    const orderSummary = exploreRun.combat.turnQueue
      .map(entry => `${entry.name} (${Math.round(entry.staminaStat)})`)
      .join(" → ");
    addCombatLog(`⚡ <strong>Ordem de Iniciativa (Stamina):</strong> ${orderSummary}`);

    processNextTurnInQueue();
    renderCombatRoom();
  }

  function addCombatLog(htmlMsg) {
    if (!exploreRun.combat) return;
    exploreRun.combat.logs.unshift(htmlMsg);
    if (exploreRun.combat.logs.length > 40) {
      exploreRun.combat.logs.length = 40;
    }
  }

  function grantCombatVictoryRewards(combat) {
    if (!combat || !combat.enemies) return;

    let totalXp = 0;
    let totalZeni = 0;

    combat.enemies.forEach(enemy => {
      const tpl = enemy.isBoss
        ? BOSSES_DB[enemy.templateId]
        : ENEMIES_DB[enemy.templateId];
      const xpDrop = typeof enemy.xpReward === "number" ? enemy.xpReward : (tpl?.xpReward || 0);
      const zeniDrop = typeof enemy.zeniReward === "number" ? enemy.zeniReward : (tpl?.zeniReward || 0);
      totalXp += xpDrop;
      totalZeni += zeniDrop;
    });

    if (totalZeni > 0) {
      exploreRun.zeni = (exploreRun.zeni || 0) + totalZeni;
      state.zeni = exploreRun.zeni;
      if (draftCharacter) {
        draftCharacter.zeni = exploreRun.zeni;
      }
    }

    if (totalXp > 0 || totalZeni > 0) {
      addCombatLog(
        `💰 <strong>Recompensas da Batalha:</strong> <strong>+${totalXp} XP</strong> para cada membro da party e <strong>+${totalZeni} Zeni</strong> para a equipe (Saldo: 🪙 ${exploreRun.zeni || 0} Zeni).`
      );
    }

    if (totalXp > 0) {
      exploreRun.party.forEach(member => {
        const raceCfg = getRaceConfig(member.race);
        member.xpPerLevel = getXpRequiredForLevel(member.race, member.level);
        member.xp = (member.xp || 0) + totalXp;

        while (member.xp >= member.xpPerLevel) {
          member.xp -= member.xpPerLevel;
          if (member.isLeader) {
            member.level += 1;
            member.xpPerLevel = getXpRequiredForLevel(member.race, member.level);
            member.pointsLeft = (member.pointsLeft || 0) + raceCfg.pointsPerLevel;
            state.level = member.level;
            state.pointsLeft = member.pointsLeft;
            if (draftCharacter) {
              draftCharacter.level = member.level;
              draftCharacter.xpPerLevel = member.xpPerLevel;
              draftCharacter.pointsLeft = member.pointsLeft;
            }
            const milestoneNote = member.level % LEVELS_PER_NEW_TECH === 0
              ? ` • Marco de LV ${member.level}: +1 técnica desbloqueável na ficha!`
              : "";
            addCombatLog(
              `🎉 <strong>${member.name}</strong> subiu para <strong>LV ${member.level}</strong>! (+${raceCfg.pointsPerLevel} pts disponíveis na Ficha da Party${milestoneNote})`
            );
          } else {
            member.level += 1;
            const ptsGain = raceCfg.pointsPerLevel || 2;
            member.pointsLeft = (member.pointsLeft || 0) + ptsGain;
            member.xpPerLevel = getXpRequiredForLevel(member.race, member.level);
            addCombatLog(
              `🎉 <strong>${member.name}</strong> subiu para <strong>LV ${member.level}</strong>! (+${ptsGain} pts disponíveis na Ficha da Party)`
            );
          }
        }

        if (member.isLeader) {
          state.xp = member.xp;
          if (draftCharacter) {
            draftCharacter.xp = member.xp;
            draftCharacter.xpPerLevel = member.xpPerLevel;
          }
        }
      });
    }

    // Drops de itens dos inimigos derrotados
    let inventoryUpdated = false;
    combat.enemies.forEach(enemy => {
      const tpl = enemy.isBoss
        ? BOSSES_DB[enemy.templateId]
        : ENEMIES_DB[enemy.templateId];
      const drops = Array.isArray(enemy.itemDrops) && enemy.itemDrops.length
        ? enemy.itemDrops
        : (tpl?.itemDrops || []);

      drops.forEach(drop => {
        if (!drop || !drop.itemId) return;
        const item = ITEMS_DB[drop.itemId];
        const chance = Number(drop.chance) || 0;
        if (!item || chance <= 0) return;

        if (Math.random() < chance) {
          const emptyIdx = exploreRun.inventory.findIndex(slot => slot === null);
          if (emptyIdx !== -1) {
            exploreRun.inventory[emptyIdx] = item.id;
            inventoryUpdated = true;
            addCombatLog(
              `🍖 <strong>Drop de Batalha:</strong> <strong>${enemy.name}</strong> deixou <strong>${item.name}</strong>! Guardado no Slot #${emptyIdx + 1} do inventário.`
            );
          } else {
            addCombatLog(
              `🍖 <strong>Drop de Batalha:</strong> <strong>${enemy.name}</strong> deixou <strong>${item.name}</strong>, mas o inventário (3/3) está cheio!`
            );
          }
        }
      });
    });

    if (inventoryUpdated && typeof renderRunInventoryHud === "function") {
      renderRunInventoryHud();
    }

    if (draftCharacter) {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(draftCharacter)); } catch (e) {}
    }
  }

  function checkCombatEndConditions() {
    const combat = exploreRun.combat;
    if (!combat || combat.outcome !== "ongoing") return true;

    const livingParty = exploreRun.party.filter(m => m.hp > 0);
    if (livingParty.length === 0) {
      combat.outcome = "defeat";
      combat.activePartyIndex = -1;
      exploreRun.roomResolved = true;
      exploreRun.party.forEach(m => { m.isBlocking = false; });
      addCombatLog(`💀 <strong>Toda a sua equipe foi derrotada!</strong>`);
      renderRunPartyHud();
      renderCombatRoom();
      updateNextRoomButtonState();
      return true;
    }

    const activeUnsealedEnemies = combat.enemies.filter(e => e.hp > 0 && (e.mafubaTurns || 0) <= 0);
    if (activeUnsealedEnemies.length === 0) {
      // Regra do Mafuba: se todos os outros inimigos forem derrotados antes de escapar, o alvo preso é derrotado automaticamente
      combat.enemies.forEach(e => {
        if (e.hp > 0 && (e.mafubaTurns || 0) > 0) {
          e.hp = 0;
          e.mafubaTurns = 0;
          addCombatLog(`🏺 Como não restaram aliados em campo, <strong>${e.name}</strong> foi derrotado definitivamente pelo <strong>Mafuba</strong>!`);
        }
      });

      combat.outcome = "victory";
      combat.activePartyIndex = -1;
      exploreRun.roomResolved = true;

      // Passiva Zenkai (Saiyajins e Meio-Saiyajins): vencer vivo com HP < 10% do HP total concede +2 pontos livres
      exploreRun.party.forEach(m => {
        if ((m.techniques || []).includes("zenkai") && m.hp > 0 && m.hp < m.maxHp * 0.10) {
          m.pointsLeft = (m.pointsLeft || 0) + 2;
          if (m.isLeader) {
            state.pointsLeft = m.pointsLeft;
            if (draftCharacter) {
              draftCharacter.pointsLeft = m.pointsLeft;
            }
          }
          addCombatLog(
            `🔥 <strong>Zenkai</strong> de <strong>${m.name}</strong> ativado! Por finalizar a batalha abaixo de 10% de HP, ganhou <strong>+2 pontos</strong> para distribuir na Ficha da Party!`
          );
        }
      });

      // Encerra Block, encerra transformações temporárias e recupera +20% da Barra de Stamina de toda a party
      exploreRun.party.forEach(m => {
        m.isBlocking = false;
        const tf = TRANSFORMATIONS_DB[m.activeTransform || "base"];
        if (tf && tf.id !== "base" && !tf.permanent) {
          m.activeTransform = "base";
          const d = getCombatantDerived(m);
          m.maxHp = Math.round(d.hp);
          m.maxKi = Math.round(d.kiBar);
          m.maxStamina = Math.round(d.staminaBar);
          m.hp = Math.min(m.hp, m.maxHp);
          m.ki = Math.min(m.ki, m.maxKi);
          m.stamina = Math.min(m.stamina, m.maxStamina);
        }

        const stamGain = Math.max(1, Math.round(m.maxStamina * 0.2));
        m.stamina = Math.min(m.maxStamina, (m.stamina || 0) + stamGain);
      });

      addCombatLog(`🏆 <strong>Vitória!</strong> Todos os inimigos da sala foram derrotados.`);
      addCombatLog(`💨 <strong>Fim de Batalha:</strong> Todos os membros da party recuperaram <strong>+20% da Barra de Stamina</strong>.`);
      grantCombatVictoryRewards(combat);
      renderRunPartyHud();
      renderCombatRoom();
      updateNextRoomButtonState();
      return true;
    }

    return false;
  }

  function applyEndOfTurnEffectsForPartyMember(member) {
    if (!member || member.hp <= 0) return;
    const derived = getCombatantDerived(member);

    // Passiva Regen: +5% HP máximo ao final do turno
    if ((member.techniques || []).includes("regen") && member.hp < member.maxHp) {
      const healAmt = Math.max(1, Math.round(member.maxHp * 0.05));
      member.hp = Math.min(member.maxHp, member.hp + healAmt);
      addCombatLog(`💚 <strong>Regen</strong> de ${member.name}: recuperou <strong>+${healAmt} HP</strong>.`);
    }

    // Dreno de KI de transformação ativa (exceto formas permanentes dos Arcosianos)
    if (derived.transformId !== "base" && derived.drainsKi && derived.transformKiConsumption > 0) {
      const drain = Math.max(1, Math.round(derived.transformKiConsumption));
      member.ki = Math.max(0, member.ki - drain);
      addCombatLog(`⚡ <strong>${derived.transformLabel}</strong> drenou <strong>${drain} KI</strong> de ${member.name}.`);

      if (member.ki <= 0) {
        member.activeTransform = "base";
        const baseD = getCombatantDerived(member);
        member.maxHp = Math.round(baseD.hp);
        member.maxKi = Math.round(baseD.kiBar);
        member.maxStamina = Math.round(baseD.staminaBar);
        member.hp = Math.min(member.hp, member.maxHp);
        member.stamina = Math.min(member.stamina, member.maxStamina);
        addCombatLog(`⚠️ O KI de <strong>${member.name}</strong> se esgotou e a transformação foi desfeita!`);
      }
    }
  }

  function processPendingSummons(combat) {
    if (!combat || !Array.isArray(combat.pendingSummons) || !combat.pendingSummons.length) {
      return false;
    }

    const ready = [];
    const remaining = [];
    combat.pendingSummons.forEach(item => {
      if (item.hatchRound <= combat.round) ready.push(item);
      else remaining.push(item);
    });
    combat.pendingSummons = remaining;

    if (!ready.length) return false;

    let spawnedAny = false;
    ready.forEach(summon => {
      const spawned = [];
      for (let i = 0; i < (summon.count || 1); i++) {
        const inst = buildEnemyInstance(
          summon.enemyId || "saibaman",
          summon.level || 5,
          combat.enemies.length + i + 1
        );
        inst.isBlocking = false;
        combat.enemies.push(inst);
        spawned.push(inst);
      }
      normalizeDuplicateEnemyNames(combat.enemies);
      if (spawned.length) {
        spawnedAny = true;
        const namesList = spawned.map(s => `${s.name} (LV ${s.level})`).join(", ");
        addCombatLog(
          `🌱💥 As sementes de <strong>${summon.casterName}</strong> germinaram! <strong>${namesList}</strong> entraram em combate!`
        );
      }
    });

    return spawnedAny;
  }

  function processNextTurnInQueue() {
    const combat = exploreRun.combat;
    if (!combat || checkCombatEndConditions()) return;

    let guardSteps = 0;
    while (combat.outcome === "ongoing" && guardSteps < 200) {
      guardSteps++;

      if (!combat.turnQueue || combat.turnCursor >= combat.turnQueue.length) {
        combat.round += 1;
        const summonsHatched = processPendingSummons(combat);
        combat.turnQueue = buildRoundTurnQueue(combat);
        combat.turnCursor = 0;
        combat.activeQueueIndex = -1;
        if (summonsHatched && combat.turnQueue.length) {
          const newOrder = combat.turnQueue
            .map(entry => `${entry.name} (${Math.round(entry.staminaStat)})`)
            .join(" → ");
          addCombatLog(`⚡ <strong>Iniciativa Recalculada (Stamina):</strong> ${newOrder}`);
        }
        if (!combat.turnQueue.length) {
          checkCombatEndConditions();
          return;
        }
      }

      const qIdx = combat.turnCursor;
      const entry = combat.turnQueue[qIdx];
      combat.turnCursor += 1;

      const unit = resolveQueueUnit(entry, combat);
      if (!unit || unit.hp <= 0) continue;

      // Block permanece ativo até o início do próximo turno do próprio personagem
      unit.isBlocking = false;
      combat.activeQueueIndex = qIdx;

      if (entry.side === "party") {
        const partyIdx = exploreRun.party.findIndex(m => m.id === unit.id);
        if (partyIdx === -1) continue;

        if ((unit.stunTurns || 0) > 0) {
          unit.stunTurns -= 1;
          addCombatLog(`💫 <strong>${unit.name}</strong> está atordoado/cego e perdeu este turno!`);
          applyEndOfTurnEffectsForPartyMember(unit);
          if (checkCombatEndConditions()) return;
          continue;
        }

        combat.activePartyIndex = partyIdx;
        combat.pendingTargetAction = null;
        renderRunPartyHud();
        renderCombatRoom();
        return;
      }

      // Turno de um inimigo / chefe
      combat.activePartyIndex = -1;
      executeSingleEnemyTurn(unit, combat);
      if (checkCombatEndConditions()) return;
    }
  }

  function finishCurrentPlayerMemberTurn() {
    const combat = exploreRun.combat;
    if (!combat || combat.outcome !== "ongoing") return;

    const currentMember = exploreRun.party[combat.activePartyIndex];
    applyEndOfTurnEffectsForPartyMember(currentMember);

    if (checkCombatEndConditions()) return;
    processNextTurnInQueue();
  }

  function executeSingleEnemyTurn(enemy, combat) {
    if (!enemy || enemy.hp <= 0 || !combat) return;

    // Verifica selamento por Mafuba
    if ((enemy.mafubaTurns || 0) > 0) {
      enemy.mafubaTurns -= 1;
      if (enemy.mafubaTurns > 0) {
        addCombatLog(`🏺 <strong>${enemy.name}</strong> continua selado pelo Mafuba (${enemy.mafubaTurns} turno(s) restante(s)).`);
        return;
      } else {
        addCombatLog(`💥 <strong>${enemy.name}</strong> conseguiu escapar do Mafuba e voltou ao combate!`);
      }
    }

    // Verifica atordoamento (Taiyoken / Paralysis)
    if ((enemy.stunTurns || 0) > 0) {
      enemy.stunTurns -= 1;
      addCombatLog(`💫 <strong>${enemy.name}</strong> está cego/paralisado e perdeu o turno!`);
      applyEndOfTurnEffectsForEnemy(enemy);
      return;
    }

    const livingTargets = exploreRun.party.filter(m => m.hp > 0);
    if (!livingTargets.length) return;

    // Verifica se o inimigo/chefe pode ativar alguma transformação equipada (ex.: Oozaru sob Lua Artificial)
    tryActivateEnemyTransformation(enemy, combat);

    // IA do inimigo/chefe pode optar por Block se não estiver exausto (<= 10% Stamina)
    const blockCost = getBlockStaminaCost(enemy);
    const canBlock = !isUnitExhausted(enemy) && (enemy.stamina || 0) >= blockCost;
    const blockChance = enemy.hp < enemy.maxHp * 0.5 ? 0.25 : 0.15;
    if (canBlock && Math.random() < blockChance) {
      enemy.stamina = Math.max(0, enemy.stamina - blockCost);
      enemy.isBlocking = true;
      addCombatLog(`🛡️ <strong>${enemy.name}</strong> usou <strong>Block</strong> (-${blockCost} Stam • dano reduzido pela metade até o próximo turno)!`);
      applyEndOfTurnEffectsForEnemy(enemy);
      return;
    }

    const enemyDerived = getCombatantDerived(enemy);
    const livingEnemyCount = (combat.enemies || []).filter(e => e.hp > 0).length;
    const hasPendingSummons = (combat.pendingSummons || []).length > 0;

    const usableTechs = (enemy.techniques || [])
      .map(id => TECHNIQUES_DB[id])
      .filter(t => {
        if (!t || t.type === "passive") return false;
        if (enemy.ki < getEffectiveSkillKiCost(enemy, t.kiCost)) return false;
        if (t.id === "power_ball" && combat.artificialMoon) return false;
        if (t.id === "seed_plant" && (hasPendingSummons || livingEnemyCount >= MAX_ENEMY_PARTY_SIZE)) return false;
        return true;
      });

    // IA do inimigo: 65% de chance de usar técnica se tiver KI suficiente, senão Ataque Básico
    const chosenTech = usableTechs.length > 0 && Math.random() < 0.65
      ? usableTechs[Math.floor(Math.random() * usableTechs.length)]
      : null;

    if (!chosenTech) {
      const target = livingTargets[Math.floor(Math.random() * livingTargets.length)];
      const res = applyAttackDamage(target, enemyDerived.damage, { attackKind: "physical" });
      if (res.dodged) {
        addCombatLog(`💨 <strong>${target.name}</strong> se esquivou do ataque de <strong>${enemy.name}</strong>! (0 dano • -${res.dodgeCost} Stam)`);
      } else {
        addCombatLog(`👊 <strong>${enemy.name}</strong> atacou <strong>${target.name}</strong> causando <strong>${res.damage} de dano</strong>${formatDamageModifiersNote(res)}!`);
      }
    } else if (chosenTech.id === "power_ball") {
      const kiCost = getEffectiveSkillKiCost(enemy, chosenTech.kiCost);
      enemy.ki = Math.max(0, enemy.ki - kiCost);
      combat.artificialMoon = true;
      addCombatLog(`🌕 <strong>${enemy.name}</strong> criou uma <strong>Power Ball</strong>! A lua artificial iluminou o campo e liberou Oozaru!`);
    } else if (chosenTech.id === "seed_plant") {
      const kiCost = getEffectiveSkillKiCost(enemy, chosenTech.kiCost);
      enemy.ki = Math.max(0, enemy.ki - kiCost);
      const seedCount = Math.random() < 0.5 ? 1 : 2;
      combat.pendingSummons = combat.pendingSummons || [];
      combat.pendingSummons.push({
        count: seedCount,
        hatchRound: combat.round + 1,
        enemyId: "saibaman",
        level: 5,
        casterName: enemy.name
      });
      addCombatLog(
        `🌱 <strong>${enemy.name}</strong> usou <strong>Seed Plant</strong> e plantou <strong>${seedCount} semente(s)</strong> no campo! Os Saibamens (LV 5) nascerão na próxima rodada!`
      );
    } else if (chosenTech.id === "self_destruct") {
      const target = livingTargets[Math.floor(Math.random() * livingTargets.length)];
      const kiCost = getEffectiveSkillKiCost(enemy, chosenTech.kiCost);
      const rawDmg = Math.max(1, Math.round(enemy.maxHp * 0.7));
      enemy.ki = Math.max(0, enemy.ki - kiCost);
      enemy.hp = 0;
      const res = applyAttackDamage(target, rawDmg, { attackKind: "ki" });
      if (res.dodged) {
        addCombatLog(`💨 <strong>${enemy.name}</strong> se autodestruiu com <strong>Self Destruct</strong>, mas <strong>${target.name}</strong> se esquivou! (0 dano • -${res.dodgeCost} Stam)`);
      } else {
        addCombatLog(`💥 <strong>${enemy.name}</strong> usou <strong>Self Destruct</strong> em <strong>${target.name}</strong>, causando <strong>${res.damage} de dano</strong>${formatDamageModifiersNote(res)} e se autodestruindo!`);
      }
    } else if (chosenTech.id === "ki_barrage") {
      const kiCost = getEffectiveSkillKiCost(enemy, chosenTech.kiCost);
      enemy.ki = Math.max(0, enemy.ki - kiCost);
      const hitDmg = Math.max(1, Math.round(enemyDerived.damage * 0.5));
      let totalDmg = 0;
      let dodgedCount = 0;
      for (let h = 0; h < (chosenTech.hits || 6); h++) {
        const aliveNow = exploreRun.party.filter(m => m.hp > 0);
        if (!aliveNow.length) break;
        const rndTarget = aliveNow[Math.floor(Math.random() * aliveNow.length)];
        const res = applyAttackDamage(rndTarget, hitDmg, { attackKind: "ki" });
        if (res.dodged) dodgedCount++;
        else totalDmg += res.damage;
      }
      const dodgeNote = dodgedCount > 0 ? ` (${dodgedCount} esquiva(s))` : "";
      addCombatLog(`🔥 <strong>${enemy.name}</strong> disparou <strong>Ki Barrage</strong> (6 esferas) causando <strong>${totalDmg} de dano total</strong> na equipe${dodgeNote}!`);
    } else if (
      chosenTech.id === "energy_wave" ||
      chosenTech.id === "kamehameha" ||
      chosenTech.id === "galick_gun" ||
      chosenTech.id === "supernova"
    ) {
      const kiCost = getEffectiveSkillKiCost(enemy, chosenTech.kiCost);
      enemy.ki = Math.max(0, enemy.ki - kiCost);
      const waveDmg = Math.max(1, Math.round(enemyDerived.damage * chosenTech.damageMult));
      const hitSummaries = livingTargets.map(t => {
        const res = applyAttackDamage(t, waveDmg, { attackKind: "ki" });
        if (res.dodged) return `${t.name}: 💨 esquivou (-${res.dodgeCost} Stam)`;
        return `${t.name}: ${res.damage} dano${formatDamageModifiersNote(res)}`;
      });
      addCombatLog(`🌊 <strong>${enemy.name}</strong> lançou <strong>${chosenTech.name}</strong>! (${hitSummaries.join(" | ")})`);
    } else {
      const target = livingTargets[Math.floor(Math.random() * livingTargets.length)];
      const kiCost = getEffectiveSkillKiCost(enemy, chosenTech.kiCost);
      enemy.ki = Math.max(0, enemy.ki - kiCost);
      const rawDmg = Math.max(1, Math.round(enemyDerived.damage * (chosenTech.damageMult || 1)));
      const res = applyAttackDamage(target, rawDmg, {
        attackKind: "ki",
        unblockable: Boolean(chosenTech.unblockable)
      });
      if (res.dodged) {
        addCombatLog(`💨 <strong>${target.name}</strong> se esquivou de <strong>${chosenTech.name}</strong> de <strong>${enemy.name}</strong>! (0 dano • -${res.dodgeCost} Stam)`);
      } else {
        addCombatLog(`⚡ <strong>${enemy.name}</strong> usou <strong>${chosenTech.name}</strong> em <strong>${target.name}</strong> causando <strong>${res.damage} de dano</strong>${formatDamageModifiersNote(res)}!`);
      }
    }

    applyEndOfTurnEffectsForEnemy(enemy);
  }

  function isPermanentFormSuperseded(currentTfId, targetTfId) {
    const currentTf = TRANSFORMATIONS_DB[currentTfId || "base"];
    const targetTf = TRANSFORMATIONS_DB[targetTfId];
    if (!currentTf || !currentTf.permanent) return false;
    if (!targetTf || targetTf.id === "base") return true;
    if (targetTf.id === currentTf.id) return false;

    // Caminha na cadeia de pré-requisitos da forma permanente atual (ex.: F4 -> F3 -> F2)
    let cursor = currentTf.requiresForm;
    const visited = new Set();
    while (cursor && !visited.has(cursor)) {
      if (cursor === targetTf.id) return true;
      visited.add(cursor);
      cursor = TRANSFORMATIONS_DB[cursor]?.requiresForm || null;
    }

    // Impede regredir de uma forma permanente para outra forma permanente de multiplicador igual ou menor
    if (targetTf.permanent && targetTf.totalMultiplier <= currentTf.totalMultiplier) {
      return true;
    }

    return false;
  }

  function tryActivateEnemyTransformation(enemy, combat) {
    if (!enemy || enemy.hp <= 0 || !(enemy.transformations || []).length) return;
    const currentTf = enemy.activeTransform || "base";

    for (const tfId of enemy.transformations) {
      const tf = TRANSFORMATIONS_DB[tfId];
      if (!tf || tf.id === currentTf) continue;
      if (isPermanentFormSuperseded(currentTf, tf.id)) continue;
      if (tf.requiresTail && enemy.oozaruBlocked) continue;
      if (tf.id === "oozaru" && !combat.artificialMoon) continue;
      if (tf.requiresForm && currentTf !== tf.requiresForm) continue;
      if (tf.drainsKi && enemy.ki <= 0) continue;

      const oldDerived = getCombatantDerived(enemy);
      enemy.activeTransform = tf.id;
      const newDerived = getCombatantDerived(enemy);

      const ratio = newDerived.multiplier / oldDerived.multiplier;
      enemy.maxHp = Math.round(newDerived.hp);
      enemy.maxKi = Math.round(newDerived.kiBar);
      enemy.maxStamina = Math.round(newDerived.staminaBar);

      enemy.hp = Math.min(enemy.maxHp, Math.max(1, Math.round(enemy.hp * ratio)));
      enemy.ki = Math.min(enemy.maxKi, Math.round(enemy.ki * ratio));
      enemy.stamina = Math.min(enemy.maxStamina, Math.round(enemy.stamina * ratio));

      if (tf.id === "oozaru") {
        addCombatLog(`🌕🔥 <strong>${enemy.name}</strong> olhou para a Lua Artificial e se transformou em <strong>${tf.name} (${tf.totalMultiplier}x)</strong>!`);
      } else {
        addCombatLog(`🔥 <strong>${enemy.name}</strong> transformou-se em <strong>${tf.name} (${tf.totalMultiplier}x)</strong>!`);
      }
      return;
    }
  }

  function applyEndOfTurnEffectsForEnemy(enemy) {
    if (!enemy || enemy.hp <= 0) return;
    const derived = getCombatantDerived(enemy);

    if ((enemy.techniques || []).includes("regen") && enemy.hp < enemy.maxHp) {
      const healAmt = Math.max(1, Math.round(enemy.maxHp * 0.05));
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + healAmt);
      addCombatLog(`💚 <strong>Regen</strong> de ${enemy.name}: recuperou <strong>+${healAmt} HP</strong>.`);
    }

    if (derived.transformId !== "base" && derived.drainsKi && derived.transformKiConsumption > 0) {
      const drain = Math.max(1, Math.round(derived.transformKiConsumption));
      enemy.ki = Math.max(0, enemy.ki - drain);
      addCombatLog(`⚡ <strong>${derived.transformLabel}</strong> drenou <strong>${drain} KI</strong> de ${enemy.name}.`);

      if (enemy.ki <= 0) {
        enemy.activeTransform = "base";
        const baseD = getCombatantDerived(enemy);
        enemy.maxHp = Math.round(baseD.hp);
        enemy.maxKi = Math.round(baseD.kiBar);
        enemy.maxStamina = Math.round(baseD.staminaBar);
        enemy.hp = Math.min(enemy.hp, enemy.maxHp);
        enemy.stamina = Math.min(enemy.stamina, enemy.maxStamina);
        addCombatLog(`⚠️ O KI de <strong>${enemy.name}</strong> se esgotou e a transformação foi desfeita!`);
      }
    }
  }

  // Ações disparadas pelos botões do jogador
  function selectPlayerCombatAction(actionType, techId = null) {
    const combat = exploreRun.combat;
    if (!combat || combat.outcome !== "ongoing") return;
    const actor = exploreRun.party[combat.activePartyIndex];
    if (!actor || actor.hp <= 0) return;

    const derived = getCombatantDerived(actor);

    if (actionType === "block") {
      const blockCost = getBlockStaminaCost(actor);
      if (isUnitExhausted(actor) || (actor.stamina || 0) < blockCost) {
        addCombatLog(`⚠️ <strong>${actor.name}</strong> está exausto (≤10% Stamina) e não pode usar <strong>Block</strong>!`);
        renderCombatRoom();
        return;
      }
      actor.stamina = Math.max(0, actor.stamina - blockCost);
      actor.isBlocking = true;
      addCombatLog(`🛡️ <strong>${actor.name}</strong> assumiu postura de <strong>Block</strong> (-${blockCost} Stam • dano reduzido pela metade até o próximo turno)!`);
      finishCurrentPlayerMemberTurn();
      return;
    }

    if (actionType === "charge") {
      const kiGain = Math.max(1, Math.round(actor.maxKi * 0.2));
      const stamGain = Math.max(1, Math.round(actor.maxStamina * 0.2));
      actor.ki = Math.min(actor.maxKi, actor.ki + kiGain);
      actor.stamina = Math.min(actor.maxStamina, actor.stamina + stamGain);
      addCombatLog(`✨ <strong>${actor.name}</strong> concentrou energia (+${kiGain} KI, +${stamGain} Stamina).`);
      finishCurrentPlayerMemberTurn();
      return;
    }

    if (actionType === "basic") {
      const validEnemies = combat.enemies.filter(e => !isEnemyOutOfAction(e));
      if (validEnemies.length === 1) {
        executeTargetedSkillOnEnemy("basic", null, validEnemies[0].uid);
      } else {
        combat.pendingTargetAction = { type: "basic" };
        renderCombatRoom();
      }
      return;
    }

    if (actionType === "tech" && techId) {
      const tech = TECHNIQUES_DB[techId];
      if (!tech || tech.type === "passive") return;

      const finalKiCost = getEffectiveSkillKiCost(actor, tech.kiCost);

      if (actor.ki < finalKiCost) {
        addCombatLog(`⚠️ <strong>${actor.name}</strong> não tem KI suficiente para ${tech.name} (${finalKiCost} KI).`);
        renderCombatRoom();
        return;
      }

      // Técnicas sem seleção de alvo único (AoE / aleatório / campo)
      if (tech.id === "power_ball") {
        actor.ki -= finalKiCost;
        combat.artificialMoon = true;
        addCombatLog(`🌕 <strong>${actor.name}</strong> criou uma <strong>Power Ball</strong>! A lua artificial agora permite a forma Oozaru.`);
        finishCurrentPlayerMemberTurn();
        return;
      }

      if (tech.id === "ki_barrage") {
        actor.ki -= finalKiCost;
        const hitDmg = Math.max(1, Math.round(derived.damage * 0.5));
        let totalDmg = 0;
        let dodgedCount = 0;
        for (let i = 0; i < (tech.hits || 6); i++) {
          const targets = combat.enemies.filter(e => !isEnemyOutOfAction(e));
          if (!targets.length) break;
          const t = targets[Math.floor(Math.random() * targets.length)];
          const res = applyAttackDamage(t, hitDmg, { attackKind: "ki" });
          if (res.dodged) dodgedCount++;
          else totalDmg += res.damage;
        }
        const dodgeNote = dodgedCount > 0 ? ` (${dodgedCount} esquiva(s))` : "";
        addCombatLog(`🔥 <strong>${actor.name}</strong> disparou <strong>Ki Barrage</strong> (6 esferas) causando <strong>${totalDmg} de dano total</strong>${dodgeNote}!`);
        finishCurrentPlayerMemberTurn();
        return;
      }

      if (
        tech.id === "energy_wave" ||
        tech.id === "kamehameha" ||
        tech.id === "galick_gun" ||
        tech.id === "supernova"
      ) {
        actor.ki -= finalKiCost;
        const dmg = Math.max(1, Math.round(derived.damage * tech.damageMult));
        const targets = combat.enemies.filter(e => !isEnemyOutOfAction(e));
        const hitSummaries = targets.map(t => {
          const res = applyAttackDamage(t, dmg, { attackKind: "ki" });
          if (res.dodged) return `${t.name}: 💨 esquivou (-${res.dodgeCost} Stam)`;
          return `${t.name}: ${res.damage} dano${formatDamageModifiersNote(res)}`;
        });
        addCombatLog(`🌊 <strong>${actor.name}</strong> lançou <strong>${tech.name}</strong>! (${hitSummaries.join(" | ")})`);
        finishCurrentPlayerMemberTurn();
        return;
      }

      if (tech.id === "heal") {
        const livingAllies = exploreRun.party.filter(m => m.hp > 0);
        if (livingAllies.length === 1) {
          executeHealOnAlly(tech.id, livingAllies[0].id);
        } else {
          combat.pendingTargetAction = { type: "heal", techId: tech.id };
          renderCombatRoom();
        }
        return;
      }

      // Técnicas de 1 alvo inimigo (Ki Blast, Kienzan, Death Beam, Taiyoken, Paralysis, Mafuba, Self Destruct)
      const validEnemies = combat.enemies.filter(e => !isEnemyOutOfAction(e));
      if (validEnemies.length === 1) {
        executeTargetedSkillOnEnemy("tech", tech.id, validEnemies[0].uid);
      } else {
        combat.pendingTargetAction = { type: "tech", techId: tech.id };
        renderCombatRoom();
      }
    }
  }

  function cancelPendingCombatTarget() {
    if (!exploreRun.combat) return;
    exploreRun.combat.pendingTargetAction = null;
    renderCombatRoom();
  }

  function executeHealOnAlly(techId, allyId) {
    const combat = exploreRun.combat;
    if (!combat) return;
    const actor = exploreRun.party[combat.activePartyIndex];
    const target = exploreRun.party.find(m => m.id === allyId);
    const tech = TECHNIQUES_DB[techId];
    if (!actor || !target || !tech) return;

    const finalKiCost = getEffectiveSkillKiCost(actor, tech.kiCost);
    if (actor.ki < finalKiCost) return;

    actor.ki -= finalKiCost;
    const healAmt = Math.max(1, Math.round(target.maxHp * 0.1));
    target.hp = Math.min(target.maxHp, target.hp + healAmt);
    combat.pendingTargetAction = null;

    addCombatLog(`💚 <strong>${actor.name}</strong> usou <strong>Heal</strong> em <strong>${target.name}</strong> (+${healAmt} HP).`);
    finishCurrentPlayerMemberTurn();
  }

  function executeTargetedSkillOnEnemy(actionType, techId, enemyUid) {
    const combat = exploreRun.combat;
    if (!combat) return;
    const actor = exploreRun.party[combat.activePartyIndex];
    const target = combat.enemies.find(e => e.uid === enemyUid);
    if (!actor || !target || isEnemyOutOfAction(target)) return;

    const derived = getCombatantDerived(actor);
    combat.pendingTargetAction = null;

    if (actionType === "basic") {
      const res = applyAttackDamage(target, derived.damage, { attackKind: "physical" });
      if (res.dodged) {
        addCombatLog(`💨 <strong>${target.name}</strong> se esquivou do ataque de <strong>${actor.name}</strong>! (0 dano • -${res.dodgeCost} Stam)`);
      } else {
        addCombatLog(`👊 <strong>${actor.name}</strong> atacou <strong>${target.name}</strong> causando <strong>${res.damage} de dano</strong>${formatDamageModifiersNote(res)}.`);
      }
      finishCurrentPlayerMemberTurn();
      return;
    }

    const tech = TECHNIQUES_DB[techId];
    if (!tech) return;

    const finalKiCost = getEffectiveSkillKiCost(actor, tech.kiCost);
    if (actor.ki < finalKiCost) return;

    actor.ki -= finalKiCost;

    if (tech.id === "taiyoken" || tech.id === "paralysis") {
      target.stunTurns = (target.stunTurns || 0) + 1;
      addCombatLog(`✨ <strong>${actor.name}</strong> usou <strong>${tech.name}</strong> em <strong>${target.name}</strong>! O alvo perderá o próximo turno.`);
    } else if (tech.id === "mafuba") {
      const hpCost = Math.max(1, Math.round(actor.maxHp * 0.3));
      actor.hp = Math.max(0, actor.hp - hpCost);

      if (target.stamina < actor.stamina) {
        target.mafubaTurns = 3;
        addCombatLog(`🏺 <strong>${actor.name}</strong> executou <strong>Mafuba</strong> (perdeu ${hpCost} HP) e prendeu <strong>${target.name}</strong> por 3 turnos!`);
      } else {
        addCombatLog(`⚠️ <strong>${actor.name}</strong> usou <strong>Mafuba</strong> (perdeu ${hpCost} HP), mas a Stamina de <strong>${target.name}</strong> (${target.stamina}) resistiu ao selamento!`);
      }
    } else if (tech.id === "self_destruct") {
      const rawDmg = Math.max(1, Math.round(actor.maxHp * 0.7));
      actor.hp = 0;
      const res = applyAttackDamage(target, rawDmg, { attackKind: "ki" });
      if (res.dodged) {
        addCombatLog(`💨 <strong>${actor.name}</strong> usou <strong>Self Destruct</strong> e caiu em combate, mas <strong>${target.name}</strong> se esquivou! (0 dano • -${res.dodgeCost} Stam)`);
      } else {
        addCombatLog(`💥 <strong>${actor.name}</strong> usou <strong>Self Destruct</strong> em <strong>${target.name}</strong> causando <strong>${res.damage} de dano</strong>${formatDamageModifiersNote(res)} e caiu em combate!`);
      }
    } else {
      const rawDmg = Math.max(1, Math.round(derived.damage * (tech.damageMult || 1)));
      const res = applyAttackDamage(target, rawDmg, {
        attackKind: "ki",
        unblockable: Boolean(tech.unblockable)
      });
      const extraNote = tech.unblockable ? " (Indefensável)" : "";
      if (res.dodged) {
        addCombatLog(`💨 <strong>${target.name}</strong> se esquivou de <strong>${tech.name}</strong> de <strong>${actor.name}</strong>! (0 dano • -${res.dodgeCost} Stam)`);
      } else {
        addCombatLog(`⚡ <strong>${actor.name}</strong> acertou <strong>${tech.name}</strong>${extraNote} em <strong>${target.name}</strong> causando <strong>${res.damage} de dano</strong>${formatDamageModifiersNote(res)}!`);
      }
    }

    finishCurrentPlayerMemberTurn();
  }

  function activateCombatTransformation(tfId) {
    const combat = exploreRun.combat;
    if (!combat || combat.outcome !== "ongoing") return;
    const actor = exploreRun.party[combat.activePartyIndex];
    const tf = TRANSFORMATIONS_DB[tfId];
    if (!actor || !tf) return;

    const currentTfId = actor.activeTransform || "base";
    if (currentTfId === tf.id) return;

    if (isPermanentFormSuperseded(currentTfId, tf.id)) {
      addCombatLog(`⚠️ <strong>${actor.name}</strong> já superou a <strong>${tf.name}</strong> e não pode regredir de uma forma permanente!`);
      renderCombatRoom();
      return;
    }

    if (tf.id === "oozaru") {
      if (actor.oozaruBlocked) return;
      if (!combat.artificialMoon) {
        addCombatLog(`⚠️ <strong>Oozaru</strong> exige Lua Cheia ou <strong>Power Ball</strong> ativa em campo!`);
        renderCombatRoom();
        return;
      }
    }

    if (tf.requiresForm && currentTfId !== tf.requiresForm) {
      addCombatLog(`⚠️ <strong>${tf.name}</strong> exige estar na <strong>${TRANSFORMATIONS_DB[tf.requiresForm].name}</strong>!`);
      renderCombatRoom();
      return;
    }

    const oldDerived = getCombatantDerived(actor);
    actor.activeTransform = tf.id;
    const newDerived = getCombatantDerived(actor);

    const ratio = newDerived.multiplier / oldDerived.multiplier;
    actor.maxHp = Math.round(newDerived.hp);
    actor.maxKi = Math.round(newDerived.kiBar);
    actor.maxStamina = Math.round(newDerived.staminaBar);

    actor.hp = Math.min(actor.maxHp, Math.round(actor.hp * ratio));
    actor.ki = Math.min(actor.maxKi, Math.round(actor.ki * ratio));
    actor.stamina = Math.min(actor.maxStamina, Math.round(actor.stamina * ratio));

    addCombatLog(`🔥 <strong>${actor.name}</strong> transformou-se em <strong>${tf.name} (${tf.totalMultiplier}x)</strong>!`);
    renderRunPartyHud();
    renderCombatRoom();
  }

  // Aumenta ou diminui artificialmente o nível do inimigo em combate (distribuição aleatória de pontos)
  function adjustEnemyLevelForTest(enemyUid, delta) {
    const combat = exploreRun.combat;
    if (!combat || combat.outcome !== "ongoing") return;

    const enemy = combat.enemies.find(e => e.uid === enemyUid);
    if (!enemy || enemy.hp <= 0) return;

    const raceCfg = NPC_RACE_CONFIG[enemy.race] || RACE_CONFIG[enemy.race] || { pointsPerLevel: 3 };
    const ptsPerLv = raceCfg.pointsPerLevel || 3;
    const minLv = enemy.minLevel || 1;
    const keys = ["bp", "stamina", "ki"];

    const oldMaxHp = enemy.maxHp;
    const oldMaxKi = enemy.maxKi;
    const oldMaxStam = enemy.maxStamina;

    if (delta > 0) {
      enemy.level += 1;
      const gainedThisLv = [];
      for (let p = 0; p < ptsPerLv; p++) {
        const chosenStat = keys[Math.floor(Math.random() * keys.length)];
        enemy.baseStats[chosenStat] += 1;
        gainedThisLv.push(chosenStat);
      }
      enemy.levelAllocations = enemy.levelAllocations || [];
      enemy.levelAllocations.push(gainedThisLv);

      const summary = gainedThisLv.map(s => s.toUpperCase()).join(", ");
      addCombatLog(`🧪 [Teste] <strong>${enemy.name}</strong> subiu para <strong>LV ${enemy.level}</strong> (+${ptsPerLv} pts aleatórios: ${summary}).`);
    } else if (delta < 0) {
      if (enemy.level <= minLv) return;
      enemy.level -= 1;

      const lastAlloc = (enemy.levelAllocations && enemy.levelAllocations.pop()) || [];
      if (lastAlloc.length > 0) {
        lastAlloc.forEach(statKey => {
          enemy.baseStats[statKey] = Math.max(enemy.minBaseStats?.[statKey] || 1, enemy.baseStats[statKey] - 1);
        });
      } else {
        for (let p = 0; p < ptsPerLv; p++) {
          const fallbackStat = keys[p % 3];
          enemy.baseStats[fallbackStat] = Math.max(enemy.minBaseStats?.[fallbackStat] || 1, enemy.baseStats[fallbackStat] - 1);
        }
      }

      addCombatLog(`🧪 [Teste] <strong>${enemy.name}</strong> reduziu para <strong>LV ${enemy.level}</strong>.`);
    }

    const newDerived = getCombatantDerived(enemy);
    enemy.maxHp = Math.round(newDerived.hp);
    enemy.maxKi = Math.round(newDerived.kiBar);
    enemy.maxStamina = Math.round(newDerived.staminaBar);

    // Mantém a proporção das barras atuais ao alterar o nível
    enemy.hp = Math.max(1, Math.min(enemy.maxHp, Math.round((enemy.hp / oldMaxHp) * enemy.maxHp)));
    enemy.ki = Math.max(0, Math.min(enemy.maxKi, Math.round((enemy.ki / Math.max(1, oldMaxKi)) * enemy.maxKi)));
    enemy.stamina = Math.max(0, Math.min(enemy.maxStamina, Math.round((enemy.stamina / Math.max(1, oldMaxStam)) * enemy.maxStamina)));

    if (enemy.isBoss && exploreRun.currentEventType === "boss") {
      const titleEl = document.getElementById("room-title");
      if (titleEl) {
        titleEl.textContent = `Chefe: ${enemy.name} (LV ${enemy.level})`;
      }
    }

    renderCombatRoom();
  }

  function renderCombatRoom() {
    const combat = exploreRun.combat;
    const effectBox = document.getElementById("room-effect-box");
    if (!combat || !effectBox) return;

    const actor = combat.activePartyIndex >= 0 ? exploreRun.party[combat.activePartyIndex] : null;
    const actorDerived = actor ? getCombatantDerived(actor) : null;

    const enemiesHtml = combat.enemies.map(enemy => {
      const hpPct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
      const kiPct = Math.max(0, Math.min(100, (enemy.ki / enemy.maxKi) * 100));
      const stamPct = Math.max(0, Math.min(100, (enemy.stamina / enemy.maxStamina) * 100));
      const isSealed = (enemy.mafubaTurns || 0) > 0 && enemy.hp > 0;
      const enemyDerived = getCombatantDerived(enemy);
      const activeTf = enemy.activeTransform && enemy.activeTransform !== "base"
        ? TRANSFORMATIONS_DB[enemy.activeTransform]
        : null;

      const statusTags = [];
      if (enemy.isBoss) statusTags.push(`<span class="skill-tag dmg">👑 CHEFE • TIER ${enemy.tier || 1}</span>`);
      if (activeTf) statusTags.push(`<span class="skill-tag passive">🔥 ${activeTf.name} (${activeTf.totalMultiplier}x)</span>`);
      if (enemy.hp <= 0) statusTags.push(`<span class="skill-tag dmg">Derrotado</span>`);
      if (enemy.hp > 0 && enemy.isBlocking) statusTags.push(`<span class="skill-tag ki">🛡️ Block (-50% dano)</span>`);
      if (enemy.hp > 0 && isUnitExhausted(enemy)) statusTags.push(`<span class="skill-tag dmg">🥵 Exausto (≤10% Stam)</span>`);
      if (isSealed) statusTags.push(`<span class="skill-tag passive">Selado (Mafuba: ${enemy.mafubaTurns}t)</span>`);
      if ((enemy.stunTurns || 0) > 0 && enemy.hp > 0) statusTags.push(`<span class="skill-tag ki">Atordoado (${enemy.stunTurns}t)</span>`);

      let bossKitHtml = "";
      if (enemy.isBoss) {
        const techNames = (enemy.techniques || [])
          .map(id => TECHNIQUES_DB[id]?.name)
          .filter(Boolean);
        const transNames = (enemy.transformations || [])
          .map(id => {
            const tf = TRANSFORMATIONS_DB[id];
            return tf ? `${tf.name} (${tf.totalMultiplier}x)` : null;
          })
          .filter(Boolean);

        const kitTags = [
          ...techNames.map(n => `<span class="skill-tag ki">📘 ${n}</span>`),
          ...transNames.map(n => `<span class="skill-tag dmg">⚡ ${n}</span>`)
        ];
        if (kitTags.length) {
          bossKitHtml = `<div class="enemy-skills-mini">${kitTags.join("")}</div>`;
        }
      }

      const rarityBadgeHtml = enemy.rarity
        ? `${renderRarityBadgeHtml(enemy.rarity)} `
        : "";

      return `
        <div class="enemy-card ${enemy.isBoss ? "boss" : ""} ${enemy.hp <= 0 ? "defeated" : ""} ${isSealed ? "sealed" : ""}">
          <div class="enemy-card-top">
            <strong>${enemy.isBoss ? "👑 " : ""}${rarityBadgeHtml}${enemy.name}${activeTf ? ` (${activeTf.name})` : ""}</strong>
            <div class="enemy-lv-controls">
              <button type="button" class="enemy-lv-btn" ${enemy.hp <= 0 || enemy.level <= (enemy.minLevel || 1) ? "disabled" : ""} onclick="adjustEnemyLevelForTest('${enemy.uid}', -1)">-1 LV</button>
              <span class="pill">LV ${enemy.level}</span>
              <button type="button" class="enemy-lv-btn" ${enemy.hp <= 0 ? "disabled" : ""} onclick="adjustEnemyLevelForTest('${enemy.uid}', 1)">+1 LV</button>
            </div>
          </div>
          <div class="enemy-stats-mini">
            Raça: ${enemy.race} • BP ${enemy.baseStats.bp} • STAM ${enemy.baseStats.stamina} • KI ${enemy.baseStats.ki} • Dano: ${Math.round(enemyDerived.damage)}
          </div>
          ${statusTags.length ? `<div class="enemy-status-tags">${statusTags.join("")}</div>` : ""}
          ${bossKitHtml}
          <div class="party-bar-row">
            <div class="party-bar-labels"><span>HP</span><span>${enemy.hp} / ${enemy.maxHp}</span></div>
            <div class="party-bar-track"><div class="party-bar-fill hp" style="width:${hpPct}%"></div></div>
          </div>
          <div class="party-bar-row">
            <div class="party-bar-labels"><span>KI</span><span>${enemy.ki} / ${enemy.maxKi}</span></div>
            <div class="party-bar-track"><div class="party-bar-fill ki" style="width:${kiPct}%"></div></div>
          </div>
          <div class="party-bar-row">
            <div class="party-bar-labels"><span>STAM</span><span>${enemy.stamina} / ${enemy.maxStamina}</span></div>
            <div class="party-bar-track"><div class="party-bar-fill stam" style="width:${stamPct}%"></div></div>
          </div>
        </div>
      `;
    }).join("");

    let controlsHtml = "";
    if (combat.outcome === "ongoing" && actor) {
      if (combat.pendingTargetAction) {
        if (combat.pendingTargetAction.type === "heal") {
          const allyBtns = exploreRun.party.filter(m => m.hp > 0).map(m => `
            <button type="button" class="btn btn-primary btn-sm" onclick="executeHealOnAlly('${combat.pendingTargetAction.techId}', '${m.id}')">
              Curar ${m.name} (${m.hp}/${m.maxHp} HP)
            </button>
          `).join("");

          controlsHtml = `
            <div class="combat-controls-box">
              <div class="target-select-banner">
                <p>Selecione o aliado alvo para <strong>Heal</strong>:</p>
                <div class="combat-btn-row">
                  ${allyBtns}
                  <button type="button" class="btn btn-ghost btn-sm" onclick="cancelPendingCombatTarget()">Cancelar</button>
                </div>
              </div>
            </div>
          `;
        } else {
          const skillName = combat.pendingTargetAction.type === "basic"
            ? "Ataque Básico"
            : (TECHNIQUES_DB[combat.pendingTargetAction.techId]?.name || "Técnica");

          const targetBtns = combat.enemies.filter(e => !isEnemyOutOfAction(e)).map(e => `
            <button type="button" class="btn btn-danger btn-sm" onclick="executeTargetedSkillOnEnemy('${combat.pendingTargetAction.type}', '${combat.pendingTargetAction.techId || ""}', '${e.uid}')">
              Alvo: ${e.name} (HP ${e.hp}/${e.maxHp})
            </button>
          `).join("");

          controlsHtml = `
            <div class="combat-controls-box">
              <div class="target-select-banner">
                <p>Selecione o inimigo alvo para <strong>${skillName}</strong>:</p>
                <div class="combat-btn-row">
                  ${targetBtns}
                  <button type="button" class="btn btn-ghost btn-sm" onclick="cancelPendingCombatTarget()">Cancelar</button>
                </div>
              </div>
            </div>
          `;
        }
      } else {
        const actorExhausted = isUnitExhausted(actor);
        const blockCost = getBlockStaminaCost(actor);
        const blockDisabled = actorExhausted || (actor.stamina || 0) < blockCost;

        const activeTechs = (actor.techniques || [])
          .map(id => TECHNIQUES_DB[id])
          .filter(t => t && t.type !== "passive");

        const techBtnsHtml = activeTechs.length
          ? activeTechs.map(t => {
              const cost = getEffectiveSkillKiCost(actor, t.kiCost);
              const disabled = actor.ki < cost;
              return `
                <button type="button" class="btn btn-secondary btn-sm" ${disabled ? "disabled" : ""} onclick="selectPlayerCombatAction('tech', '${t.id}')">
                  ${t.name} (${cost} KI)
                </button>
              `;
            }).join("")
          : `<small class="hint">Nenhuma técnica ativa equipada.</small>`;

        const equippedTrans = (actor.transformations || [])
          .map(id => TRANSFORMATIONS_DB[id])
          .filter(Boolean);

        let transSectionHtml = "";
        if (equippedTrans.length) {
          const transBtns = equippedTrans.map(tf => {
            const currentTfId = actor.activeTransform || "base";
            const isActive = currentTfId === tf.id;
            const superseded = isPermanentFormSuperseded(currentTfId, tf.id);
            const tailLocked = tf.requiresTail && actor.oozaruBlocked;
            const moonLocked = tf.id === "oozaru" && !combat.artificialMoon;
            const formLocked = !superseded && tf.requiresForm && currentTfId !== tf.requiresForm;
            const disabled = isActive || superseded || tailLocked || moonLocked || formLocked;

            let label = `${tf.name} (${tf.totalMultiplier}x)`;
            if (isActive) label = `✓ ${tf.name} Ativa`;
            else if (superseded) label = `${tf.name} [Superada]`;
            else if (tailLocked) label = `${tf.name} [Sem Cauda]`;
            else if (moonLocked) label = `${tf.name} [Requer Power Ball]`;
            else if (formLocked) label = `${tf.name} [Requer ${TRANSFORMATIONS_DB[tf.requiresForm].name}]`;

            return `
              <button type="button" class="btn btn-secondary btn-sm" ${disabled ? "disabled" : ""} onclick="activateCombatTransformation('${tf.id}')">
                ${label}
              </button>
            `;
          }).join("");

          transSectionHtml = `
            <div class="combat-action-group">
              <span class="combat-group-label">Transformações</span>
              <div class="combat-btn-row">${transBtns}</div>
            </div>
          `;
        }

        const exhaustedWarnHtml = actorExhausted
          ? `<div class="combat-exhausted-warn">🥵 <strong>Exausto (≤10% Stamina):</strong> Block indisponível, +10% de dano recebido e habilidades custam +10% de KI.</div>`
          : "";

        controlsHtml = `
          <div class="combat-controls-box">
            <div class="combat-controls-title">
              <span>Turno de: <strong>${actor.name}</strong> (${TRANSFORMATIONS_DB[actor.activeTransform || "base"].name})</span>
              <small class="hint">Dano Base: ${Math.round(actorDerived.damage)}</small>
            </div>
            ${exhaustedWarnHtml}

            <div class="combat-action-group">
              <span class="combat-group-label">Ações Básicas</span>
              <div class="combat-btn-row">
                <button type="button" class="btn btn-primary btn-sm" onclick="selectPlayerCombatAction('basic')">
                  👊 Ataque Básico (${Math.round(actorDerived.damage)} Dano • 0 KI)
                </button>
                <button type="button" class="btn btn-secondary btn-sm" ${blockDisabled ? "disabled" : ""} onclick="selectPlayerCombatAction('block')">
                  ${blockDisabled ? "🛡️ Block (Exausto ≤10% Stam)" : `🛡️ Block (-${blockCost} Stam • -50% dano)`}
                </button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="selectPlayerCombatAction('charge')">
                  ✨ Concentrar KI (+20% KI & +20% Stam)
                </button>
              </div>
            </div>

            <div class="combat-action-group">
              <span class="combat-group-label">Técnicas Equipadas</span>
              <div class="combat-btn-row">${techBtnsHtml}</div>
            </div>

            ${transSectionHtml}
          </div>
        `;
      }
    }

    let initiativeBarHtml = "";
    if (combat.outcome === "ongoing" && (combat.turnQueue || []).length) {
      const chips = combat.turnQueue.map((entry, idx) => {
        const unit = resolveQueueUnit(entry, combat);
        if (!unit || unit.hp <= 0) return "";
        const isCurrent = idx === combat.activeQueueIndex;
        const acted = combat.activeQueueIndex >= 0 && idx < combat.activeQueueIndex;
        return `<span class="init-chip ${entry.side} ${isCurrent ? "active" : ""} ${acted ? "acted" : ""}">${entry.name} (${Math.round(entry.staminaStat)})</span>`;
      }).filter(Boolean).join(" › ");

      if (chips) {
        initiativeBarHtml = `
          <div class="combat-initiative-bar">
            <span class="combat-initiative-label">Ordem (Stamina):</span>
            ${chips}
          </div>
        `;
      }
    }

    const pendingSeedsTotal = (combat.pendingSummons || []).reduce((sum, s) => sum + (s.count || 0), 0);
    const pendingSeedsNote = pendingSeedsTotal > 0
      ? ` • 🌱 ${pendingSeedsTotal} semente(s) germinando`
      : "";

    const logsHtml = combat.logs.map(entry => `<div class="combat-log-entry">${entry}</div>`).join("");

    effectBox.className = "room-effect-box combat-mode";
    effectBox.innerHTML = `
      <div class="combat-header-bar">
        <span class="combat-turn-pill">RODADA ${combat.round}</span>
        <span>${combat.artificialMoon ? "🌕 Lua Artificial Ativa (Oozaru liberado)" : "☀️ Céu Diurno"}${pendingSeedsNote}</span>
      </div>
      ${initiativeBarHtml}
      <div class="enemies-grid">${enemiesHtml}</div>
      ${controlsHtml}
      <div class="combat-log-box">${logsHtml}</div>
    `;
  }
