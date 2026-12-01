  // =========================================================================
  // INTERAÇÃO DA SALA DE ALIADOS & TESTE DE NÍVEL DE ALIADOS
  // =========================================================================
  function scaleAllyUnitLevel(unit, delta, keepFullBars = false) {
    if (!unit) return null;

    const raceCfg = NPC_RACE_CONFIG[unit.race] || RACE_CONFIG[unit.race] || { pointsPerLevel: 1 };
    const ptsPerLv = raceCfg.pointsPerLevel || 1;
    const minLv = unit.minLevel || 1;
    const keys = ["bp", "stamina", "ki"];

    const oldMaxHp = Math.max(1, unit.maxHp);
    const oldMaxKi = Math.max(1, unit.maxKi);
    const oldMaxStam = Math.max(1, unit.maxStamina);

    let gainedThisLv = [];

    if (delta > 0) {
      unit.level += 1;
      for (let p = 0; p < ptsPerLv; p++) {
        const chosenStat = keys[Math.floor(Math.random() * keys.length)];
        unit.baseStats[chosenStat] += 1;
        gainedThisLv.push(chosenStat);
      }
      unit.levelAllocations = unit.levelAllocations || [];
      unit.levelAllocations.push(gainedThisLv);
    } else if (delta < 0) {
      if (unit.level <= minLv) return null;
      unit.level -= 1;

      const lastAlloc = (unit.levelAllocations && unit.levelAllocations.pop()) || [];
      if (lastAlloc.length > 0) {
        lastAlloc.forEach(statKey => {
          unit.baseStats[statKey] = Math.max(unit.minBaseStats?.[statKey] || 1, unit.baseStats[statKey] - 1);
        });
      } else {
        for (let p = 0; p < ptsPerLv; p++) {
          const fallbackStat = keys[p % 3];
          unit.baseStats[fallbackStat] = Math.max(unit.minBaseStats?.[fallbackStat] || 1, unit.baseStats[fallbackStat] - 1);
        }
      }
    } else {
      return null;
    }

    unit.bp = unit.baseStats.bp;
    unit.xpPerLevel = getXpRequiredForLevel(unit.race, unit.level);

    const newDerived = calculateDerivedStats(
      unit.baseStats,
      unit.activeTransform || "base",
      unit.techniques || []
    );
    unit.maxHp = Math.round(newDerived.hp);
    unit.maxKi = Math.round(newDerived.kiBar);
    unit.maxStamina = Math.round(newDerived.staminaBar);

    if (keepFullBars) {
      unit.hp = unit.maxHp;
      unit.ki = unit.maxKi;
      unit.stamina = unit.maxStamina;
    } else {
      unit.hp = unit.hp > 0
        ? Math.max(1, Math.min(unit.maxHp, Math.round((unit.hp / oldMaxHp) * unit.maxHp)))
        : 0;
      unit.ki = Math.max(0, Math.min(unit.maxKi, Math.round((unit.ki / oldMaxKi) * unit.maxKi)));
      unit.stamina = Math.max(0, Math.min(unit.maxStamina, Math.round((unit.stamina / oldMaxStam) * unit.maxStamina)));
    }

    return {
      ptsPerLv,
      gainedThisLv
    };
  }

  function adjustPendingAllyLevelForTest(delta) {
    const ally = exploreRun.pendingAlly;
    if (!ally) return;

    const result = scaleAllyUnitLevel(ally, delta, true);
    if (!result) return;

    if (delta > 0) {
      const summary = result.gainedThisLv.map(s => s.toUpperCase()).join(", ");
      exploreRun.allyLastTestNote = `🧪 [Teste] ${ally.name} subiu para LV ${ally.level} (+${result.ptsPerLv} pt(s) aleatório(s): ${summary}).`;
    } else {
      exploreRun.allyLastTestNote = `🧪 [Teste] ${ally.name} reduziu para LV ${ally.level}.`;
    }

    const titleEl = document.getElementById("room-title");
    if (titleEl) {
      titleEl.textContent = `Aliado Encontrado: ${ally.name} (LV ${ally.level})`;
    }

    renderAllyRoomInteraction();
  }

  function adjustPartyAllyLevelForTest(memberId, delta) {
    const member = exploreRun.party.find(m => m.id === memberId && !m.isLeader);
    if (!member) return;

    const result = scaleAllyUnitLevel(member, delta, false);
    if (!result) return;

    if (exploreRun.combat && exploreRun.combat.outcome === "ongoing") {
      if (delta > 0) {
        const summary = result.gainedThisLv.map(s => s.toUpperCase()).join(", ");
        addCombatLog(`🧪 [Teste] <strong>${member.name}</strong> subiu para <strong>LV ${member.level}</strong> (+${result.ptsPerLv} pt(s) aleatório(s): ${summary}).`);
      } else {
        addCombatLog(`🧪 [Teste] <strong>${member.name}</strong> reduziu para <strong>LV ${member.level}</strong>.`);
      }
      renderCombatRoom();
    }

    renderRunPartyHud();
    if (exploreRun.pendingAlly && exploreRun.pendingAllySwapMode) {
      renderAllyRoomInteraction();
    }
  }

  function renderAllyPreviewCardHtml(ally) {
    const derived = calculateDerivedStats(ally.baseStats, ally.activeTransform || "base", ally.techniques || []);
    const hpPct = Math.max(0, Math.min(100, (ally.hp / ally.maxHp) * 100));
    const kiPct = Math.max(0, Math.min(100, (ally.ki / ally.maxKi) * 100));
    const stamPct = Math.max(0, Math.min(100, (ally.stamina / ally.maxStamina) * 100));

    const techTags = (ally.techniques || []).length
      ? ally.techniques.map(id => {
          const t = TECHNIQUES_DB[id];
          if (!t) return "";
          const costLabel = t.type === "passive" ? "Passiva" : `${t.kiCost} KI`;
          return `<span class="skill-tag ki">📘 ${t.name} (${costLabel})</span>`;
        }).join("")
      : `<span class="skill-tag">Nenhuma técnica</span>`;

    const transTags = (ally.transformations || []).length
      ? ally.transformations.map(id => {
          const tf = TRANSFORMATIONS_DB[id];
          if (!tf) return "";
          return `<span class="skill-tag dmg">⚡ ${tf.name} (${tf.totalMultiplier}x)</span>`;
        }).join("")
      : `<span class="skill-tag">Sem transformações</span>`;

    const testNoteHtml = exploreRun.allyLastTestNote
      ? `<div class="ally-test-note">${exploreRun.allyLastTestNote}</div>`
      : "";

    return `
      <div class="ally-recruit-card">
        <div class="enemy-card-top">
          <strong>🤝 ${renderRarityBadgeHtml(ally.rarity)} ${ally.name}</strong>
          <div class="enemy-lv-controls">
            <button type="button" class="enemy-lv-btn" ${ally.level <= (ally.minLevel || 1) ? "disabled" : ""} onclick="adjustPendingAllyLevelForTest(-1)">-1 LV</button>
            <span class="pill">LV ${ally.level}</span>
            <button type="button" class="enemy-lv-btn" onclick="adjustPendingAllyLevelForTest(1)">+1 LV</button>
          </div>
        </div>
        <div class="enemy-stats-mini">
          Raça: ${ally.race} • BP ${ally.baseStats.bp} • STAM ${ally.baseStats.stamina} • KI ${ally.baseStats.ki} • Dano Base: ${formatNum(derived.damage, 1)}
        </div>
        <div class="party-bar-row">
          <div class="party-bar-labels"><span>HP</span><span>${ally.hp} / ${ally.maxHp}</span></div>
          <div class="party-bar-track"><div class="party-bar-fill hp" style="width:${hpPct}%"></div></div>
        </div>
        <div class="party-bar-row">
          <div class="party-bar-labels"><span>KI</span><span>${ally.ki} / ${ally.maxKi}</span></div>
          <div class="party-bar-track"><div class="party-bar-fill ki" style="width:${kiPct}%"></div></div>
        </div>
        <div class="party-bar-row">
          <div class="party-bar-labels"><span>STAM</span><span>${ally.stamina} / ${ally.maxStamina}</span></div>
          <div class="party-bar-track"><div class="party-bar-fill stam" style="width:${stamPct}%"></div></div>
        </div>
        <div class="ally-skills-row">
          ${techTags}
          ${transTags}
        </div>
        ${testNoteHtml}
      </div>
    `;
  }

  function renderAllyRoomInteraction() {
    const effectBox = document.getElementById("room-effect-box");
    const ally = exploreRun.pendingAlly;
    if (!effectBox || !ally) return;

    const freeSlots = Math.max(0, MAX_PARTY_SIZE - exploreRun.party.length);
    const previewHtml = renderAllyPreviewCardHtml(ally);

    if (!exploreRun.pendingAllySwapMode) {
      const acceptLabel = freeSlots > 0
        ? `Adicionar à Party (${freeSlots}/${MAX_PARTY_SIZE} vagas livres)`
        : `Adicionar à Party (Party Cheia ${MAX_PARTY_SIZE}/${MAX_PARTY_SIZE} — Substituir)`;

      effectBox.className = "room-effect-box";
      effectBox.innerHTML = `
        ${previewHtml}
        <div class="item-choice-actions">
          <button type="button" class="btn btn-primary btn-sm" onclick="acceptFoundAlly()">
            ${acceptLabel}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="declineFoundAlly()">
            Recusar Aliado
          </button>
        </div>
      `;
      return;
    }

    const swapButtonsHtml = exploreRun.party
      .map((member, idx) => ({ member, idx }))
      .filter(({ member }) => !member.isLeader)
      .map(({ member, idx }) => `
        <button type="button" class="btn btn-secondary btn-sm" onclick="replacePartyMemberWithFoundAlly(${idx})">
          Remover Slot #${idx + 1} (${member.name} • LV ${member.level} • HP ${member.hp}/${member.maxHp}) e adicionar ${ally.name}
        </button>
      `).join("");

    effectBox.className = "room-effect-box";
    effectBox.innerHTML = `
      ${previewHtml}
      <div class="ally-swap-banner">
        <strong>⚠️ Party Cheia (${MAX_PARTY_SIZE} / ${MAX_PARTY_SIZE}) — ${ally.name}</strong>
        <p>Sua equipe atingiu o limite máximo de ${MAX_PARTY_SIZE} personagens (incluindo seu guerreiro principal). Escolha qual aliado remover para abrir vaga, ou recuse.</p>
      </div>
      <div class="item-swap-list">
        ${swapButtonsHtml}
        <button type="button" class="btn btn-ghost btn-sm" onclick="declineFoundAlly()">
          Recusar ${ally.name} e manter equipe atual
        </button>
      </div>
    `;
  }

  function acceptFoundAlly() {
    const ally = exploreRun.pendingAlly;
    if (!ally) return;

    const alreadyInParty = exploreRun.party.some(
      m => !m.isLeader && m.templateId && m.templateId === ally.templateId
    );
    if (alreadyInParty) {
      exploreRun.pendingAlly = null;
      exploreRun.pendingAllySwapMode = false;
      exploreRun.allyLastTestNote = "";
      exploreRun.roomResolved = true;

      const effectBox = document.getElementById("room-effect-box");
      effectBox.className = "room-effect-box neutral";
      effectBox.innerHTML = `<strong>Aliado já está na equipe:</strong> <strong>${ally.name}</strong> já faz parte da sua party e não pode ser duplicado.`;
      updateNextRoomButtonState();
      return;
    }

    if (exploreRun.party.length >= MAX_PARTY_SIZE) {
      exploreRun.pendingAllySwapMode = true;
      renderAllyRoomInteraction();
      return;
    }

    exploreRun.party.push(ally);
    const slotNumber = exploreRun.party.length;
    exploreRun.pendingAlly = null;
    exploreRun.pendingAllySwapMode = false;
    exploreRun.allyLastTestNote = "";
    exploreRun.roomResolved = true;

    const effectBox = document.getElementById("room-effect-box");
    effectBox.className = "room-effect-box";
    effectBox.innerHTML = `<strong>✓ Aliado Recrutado:</strong> <strong>${ally.name} (LV ${ally.level})</strong> entrou no Slot #${slotNumber} da sua equipe!`;

    renderRunPartyHud();
    updateNextRoomButtonState();
  }

  function replacePartyMemberWithFoundAlly(memberIndex) {
    const newAlly = exploreRun.pendingAlly;
    const oldMember = exploreRun.party[memberIndex];
    if (!newAlly || !oldMember || oldMember.isLeader) return;

    const duplicateElsewhere = exploreRun.party.some(
      (m, idx) => idx !== memberIndex && !m.isLeader && m.templateId && m.templateId === newAlly.templateId
    );
    if (duplicateElsewhere) return;

    exploreRun.party[memberIndex] = newAlly;
    exploreRun.pendingAlly = null;
    exploreRun.pendingAllySwapMode = false;
    exploreRun.allyLastTestNote = "";
    exploreRun.roomResolved = true;

    const effectBox = document.getElementById("room-effect-box");
    effectBox.className = "room-effect-box";
    effectBox.innerHTML = `
      <strong>✓ Equipe Atualizada:</strong> Você dispensou <strong>${oldMember.name} (LV ${oldMember.level})</strong> e adicionou <strong>${newAlly.name} (LV ${newAlly.level})</strong> no Slot #${memberIndex + 1}.
    `;

    renderRunPartyHud();
    updateNextRoomButtonState();
  }

  function declineFoundAlly() {
    const ally = exploreRun.pendingAlly;
    exploreRun.pendingAlly = null;
    exploreRun.pendingAllySwapMode = false;
    exploreRun.allyLastTestNote = "";
    exploreRun.roomResolved = true;

    const effectBox = document.getElementById("room-effect-box");
    effectBox.className = "room-effect-box neutral";
    effectBox.innerHTML = `<strong>Aliado Recusado:</strong> Você seguiu caminho sem recrutar <strong>${ally ? ally.name : "o aliado"}</strong> e já pode avançar para a próxima sala.`;

    updateNextRoomButtonState();
  }
