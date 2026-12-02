  // =========================================================================
  // MENU DE FICHA DA PARTY (EXPLORAÇÃO E BATALHA)
  // =========================================================================
  function escapePartySheetHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getPartyMemberPointsLeft(member) {
    if (!member) return 0;
    if (member.isLeader) {
      const synced = draftCharacter && typeof draftCharacter.pointsLeft === "number"
        ? draftCharacter.pointsLeft
        : (typeof state.pointsLeft === "number" ? state.pointsLeft : (member.pointsLeft || 0));
      member.pointsLeft = Math.max(0, synced);
      return member.pointsLeft;
    }
    return Math.max(0, Number(member.pointsLeft) || 0);
  }

  function getPartyTotalAvailablePoints() {
    return (exploreRun.party || []).reduce(
      (sum, member) => sum + getPartyMemberPointsLeft(member),
      0
    );
  }

  function getSelectedPartySheetMember() {
    if (!exploreRun.party || !exploreRun.party.length) return null;
    const found = exploreRun.party.find(m => m.id === exploreRun.partySheetMemberId);
    if (found) return found;
    const fallback = exploreRun.party[0];
    exploreRun.partySheetMemberId = fallback.id;
    return fallback;
  }

  function openPartySheetModal(memberId = null) {
    if (!exploreRun.party || !exploreRun.party.length) return;

    if (memberId && exploreRun.party.some(m => m.id === memberId)) {
      exploreRun.partySheetMemberId = memberId;
    } else if (!exploreRun.party.some(m => m.id === exploreRun.partySheetMemberId)) {
      const memberWithPts = exploreRun.party.find(m => getPartyMemberPointsLeft(m) > 0);
      exploreRun.partySheetMemberId = (memberWithPts || exploreRun.party[0]).id;
    }

    exploreRun.partySheetOpen = true;
    exploreRun.partySheetSessionAdded = {};
    exploreRun.partySheetFeedback = "";

    const modal = document.getElementById("party-sheet-modal");
    if (modal) {
      modal.classList.remove("hidden");
    }

    renderPartySheetModal();
  }

  function closePartySheetModal() {
    exploreRun.partySheetOpen = false;
    exploreRun.partySheetSessionAdded = {};
    exploreRun.partySheetFeedback = "";

    const modal = document.getElementById("party-sheet-modal");
    if (modal) {
      modal.classList.add("hidden");
    }
  }

  function onPartySheetBackdropClick(event) {
    if (event && event.target && event.target.id === "party-sheet-modal") {
      closePartySheetModal();
    }
  }

  function selectPartySheetMember(memberId) {
    if (!exploreRun.party.some(m => m.id === memberId)) return;
    exploreRun.partySheetMemberId = memberId;
    exploreRun.partySheetFeedback = "";
    renderPartySheetModal();
  }

  function distributePartyMemberPoint(memberId, statKey, delta) {
    if (!["bp", "stamina", "ki"].includes(statKey)) return;
    const member = (exploreRun.party || []).find(m => m.id === memberId);
    if (!member || !member.baseStats) return;

    if (!exploreRun.partySheetSessionAdded[member.id]) {
      exploreRun.partySheetSessionAdded[member.id] = { bp: 0, stamina: 0, ki: 0 };
    }
    const sessionMap = exploreRun.partySheetSessionAdded[member.id];
    const currentPoints = getPartyMemberPointsLeft(member);
    let appliedDelta = 0;

    if (delta > 0) {
      appliedDelta = Math.min(delta, currentPoints);
      if (appliedDelta <= 0) return;
      member.baseStats[statKey] += appliedDelta;
      member.pointsLeft = currentPoints - appliedDelta;
      sessionMap[statKey] += appliedDelta;
    } else if (delta < 0) {
      const undoAmt = Math.min(Math.abs(delta), sessionMap[statKey] || 0);
      if (undoAmt <= 0) return;
      appliedDelta = -undoAmt;
      member.baseStats[statKey] -= undoAmt;
      member.pointsLeft = currentPoints + undoAmt;
      sessionMap[statKey] -= undoAmt;
    } else {
      return;
    }

    member.bp = member.baseStats.bp;

    if (member.isLeader) {
      state.stats[statKey] = member.baseStats[statKey];
      state.pointsLeft = member.pointsLeft;
      if (draftCharacter) {
        draftCharacter.stats[statKey] = member.baseStats[statKey];
        draftCharacter.pointsLeft = member.pointsLeft;
        draftCharacter.derived = calculateDerivedStats(
          draftCharacter.stats,
          "base",
          (draftCharacter.equippedTechniques || []).filter(Boolean)
        );
        try {
          localStorage.setItem(SAVE_KEY, JSON.stringify(draftCharacter));
        } catch (e) {}
      }
    }

    const oldMaxHp = Math.max(1, member.maxHp || 1);
    const oldMaxKi = Math.max(1, member.maxKi || 1);
    const oldMaxStamina = Math.max(1, member.maxStamina || 1);

    const newDerived = calculateDerivedStats(
      member.baseStats,
      member.activeTransform || "base",
      member.techniques || []
    );

    const newMaxHp = Math.round(newDerived.hp);
    const newMaxKi = Math.round(newDerived.kiBar);
    const newMaxStamina = Math.round(newDerived.staminaBar);

    member.maxHp = newMaxHp;
    member.maxKi = newMaxKi;
    member.maxStamina = newMaxStamina;

    if (member.hp > 0) {
      member.hp = Math.max(1, Math.min(newMaxHp, member.hp + (newMaxHp - oldMaxHp)));
    } else {
      member.hp = 0;
    }
    member.ki = Math.max(0, Math.min(newMaxKi, member.ki + (newMaxKi - oldMaxKi)));
    member.stamina = Math.max(0, Math.min(newMaxStamina, member.stamina + (newMaxStamina - oldMaxStamina)));

    const statLabels = { bp: "BP", stamina: "Stamina", ki: "KI" };
    if (appliedDelta > 0) {
      exploreRun.partySheetFeedback =
        `✓ +${appliedDelta} em ${statLabels[statKey]} para ${member.name}! (Dano: ${Math.round(newDerived.damage)} • HP Máx: ${newMaxHp} • KI Máx: ${newMaxKi} • Stam Máx: ${newMaxStamina})`;
    } else {
      exploreRun.partySheetFeedback =
        `↩ ${appliedDelta} em ${statLabels[statKey]} desfeito para ${member.name}.`;
    }

    // Atualiza iniciativa e interface de combate em tempo real caso esteja em batalha
    if (exploreRun.combat && exploreRun.combat.outcome === "ongoing") {
      (exploreRun.combat.turnQueue || []).forEach(entry => {
        if (entry.side === "party" && entry.id === member.id) {
          entry.staminaStat = newDerived.effectiveStamina;
        }
      });
      renderCombatRoom();
    }

    renderRunInventoryHud();
    renderRunPartyHud();
  }

  function renderPartySheetPortraitHtml(member) {
    const auraKey = member.aura || (member.isLeader && draftCharacter ? draftCharacter.aura : "");
    const auraTint = AURA_COLORS[auraKey] || "rgba(56, 189, 248, 0.22)";
    const safeName = escapePartySheetHtml(member.name || "Guerreiro");
    const safeRace = escapePartySheetHtml(member.race || "Desconhecida");
    const activeTf = member.activeTransform && member.activeTransform !== "base"
      ? TRANSFORMATIONS_DB[member.activeTransform]
      : null;

    const initials = (member.name || "G")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part[0] ? part[0].toUpperCase() : "")
      .join("") || "G";

    const imageOrPlaceholderHtml = member.portraitUrl
      ? `<img src="${escapePartySheetHtml(member.portraitUrl)}" alt="${safeName}" />`
      : `
        <div class="party-portrait-placeholder" aria-hidden="true">
          <div class="party-portrait-monogram">${escapePartySheetHtml(initials)}</div>
          <small>Foto do Personagem</small>
        </div>
      `;

    return `
      <div class="portrait-box party-sheet-portrait" aria-label="Retrato de ${safeName}">
        <div class="portrait-layers">
          <div class="party-portrait-aura" style="background: radial-gradient(circle at 50% 42%, ${auraTint}, transparent 72%);"></div>
          ${imageOrPlaceholderHtml}
        </div>
        <div class="portrait-caption">
          <span>${safeName}</span>
          <small>${safeRace}${activeTf ? ` • ${escapePartySheetHtml(activeTf.name)}` : ""}</small>
        </div>
      </div>
    `;
  }

  function renderPartySheetModal() {
    const modal = document.getElementById("party-sheet-modal");
    const tabsEl = document.getElementById("party-sheet-tabs");
    const contentEl = document.getElementById("party-sheet-content");
    const contextBadgeEl = document.getElementById("party-sheet-context-badge");
    if (!modal || !tabsEl || !contentEl) return;

    const member = getSelectedPartySheetMember();
    if (!member) {
      contentEl.innerHTML = `<p class="hint">Nenhum membro na party.</p>`;
      return;
    }

    const inActiveCombat = Boolean(exploreRun.combat && exploreRun.combat.outcome === "ongoing");
    if (contextBadgeEl) {
      if (inActiveCombat) {
        contextBadgeEl.textContent = `⚔️ Em Batalha • Rodada ${exploreRun.combat.round}`;
      } else if (exploreRun.stage) {
        contextBadgeEl.textContent = `🗺️ ${exploreRun.stage.name} • Sala ${exploreRun.currentRoom}/${exploreRun.stage.totalRooms}`;
      } else {
        contextBadgeEl.textContent = "Exploração";
      }
    }

    // Abas dos membros da party
    tabsEl.innerHTML = exploreRun.party.map(m => {
      const isSelected = m.id === member.id;
      const mPts = getPartyMemberPointsLeft(m);
      const rolePrefix = m.isLeader ? "⭐" : (m.rarity ? renderRarityBadgeHtml(m.rarity) : "🤝");
      const ptsTag = mPts > 0 ? `<span class="party-tab-pts">+${mPts}</span>` : "";
      const koTag = m.hp <= 0 ? `<span class="party-tab-ko">KO</span>` : "";
      return `
        <button
          type="button"
          class="party-sheet-tab ${isSelected ? "active" : ""} ${m.hp <= 0 ? "ko" : ""}"
          onclick="selectPartySheetMember('${m.id}')"
        >
          <span class="party-sheet-tab-name">${rolePrefix} ${escapePartySheetHtml(m.name)}</span>
          <span class="party-sheet-tab-meta">LV ${m.level} ${ptsTag}${koTag}</span>
        </button>
      `;
    }).join("");

    const pointsLeft = getPartyMemberPointsLeft(member);
    const sessionMap = exploreRun.partySheetSessionAdded[member.id] || { bp: 0, stamina: 0, ki: 0 };
    const baseStats = member.baseStats || { bp: member.bp || 5, stamina: 5, ki: 5 };
    const activeTfId = member.activeTransform || "base";
    const activeTf = TRANSFORMATIONS_DB[activeTfId] || TRANSFORMATIONS_DB.base;
    const isTransformed = activeTf.id !== "base";
    const derived = calculateDerivedStats(baseStats, activeTf.id, member.techniques || []);

    const hpPct = Math.max(0, Math.min(100, (member.hp / Math.max(1, member.maxHp)) * 100));
    const kiPct = Math.max(0, Math.min(100, (member.ki / Math.max(1, member.maxKi)) * 100));
    const stamPct = Math.max(0, Math.min(100, (member.stamina / Math.max(1, member.maxStamina)) * 100));
    const xpPerLv = Math.max(1, member.xpPerLevel || getXpRequiredForLevel(member.race, member.level));
    const xpVal = member.xp || 0;
    const xpPct = Math.max(0, Math.min(100, (xpVal / xpPerLv) * 100));

    const isExhausted = member.hp > 0 && typeof isUnitExhausted === "function" && isUnitExhausted(member);
    const stateTags = [];
    if (member.isLeader) {
      stateTags.push(`<span class="skill-tag zeni">⭐ Líder da Party</span>`);
    } else if (member.rarity) {
      stateTags.push(`${renderRarityBadgeHtml(member.rarity)}`);
    }
    if (isTransformed) {
      stateTags.push(`<span class="skill-tag passive">⚡ ${escapePartySheetHtml(activeTf.name)} (${activeTf.totalMultiplier}x)</span>`);
    }
    if (member.hp <= 0) {
      stateTags.push(`<span class="skill-tag dmg">💀 Derrotado</span>`);
    } else {
      if (member.isBlocking) stateTags.push(`<span class="skill-tag ki">🛡️ Block (-50% dano)</span>`);
      if (isExhausted) stateTags.push(`<span class="skill-tag dmg">🥵 Exausto (≤10% Stam)</span>`);
    }

    const statDefs = [
      {
        key: "bp",
        label: "BP (Battle Power)",
        desc: `Poder de luta e ataque • Dano atual: ${Math.round(derived.damage)}`,
        baseVal: baseStats.bp,
        effVal: derived.effectiveBp
      },
      {
        key: "stamina",
        label: "Stamina",
        desc: `HP máximo, iniciativa, bloqueio e resistência`,
        baseVal: baseStats.stamina,
        effVal: derived.effectiveStamina
      },
      {
        key: "ki",
        label: "KI",
        desc: `Energia espiritual e capacidade da Barra de KI`,
        baseVal: baseStats.ki,
        effVal: derived.effectiveKi
      }
    ];

    const statRowsHtml = statDefs.map(st => {
      const canUndo = (sessionMap[st.key] || 0) > 0;
      const canAdd1 = pointsLeft >= 1;
      const canAdd5 = pointsLeft >= 5;
      const effSuffix = isTransformed
        ? `<small class="party-stat-eff">(${Math.round(st.effVal)} ativo)</small>`
        : "";

      return `
        <div class="stat-row party-sheet-stat-row">
          <div class="stat-info">
            <strong>${st.label}</strong>
            <small>${st.desc}</small>
          </div>
          <div class="stat-controls">
            <button
              type="button"
              class="step-btn"
              title="Desfazer 1 ponto adicionado agora"
              ${canUndo ? "" : "disabled"}
              onclick="distributePartyMemberPoint('${member.id}', '${st.key}', -1)"
            >-</button>
            <div class="party-stat-val-wrap">
              <span class="stat-val">${st.baseVal}</span>
              ${effSuffix}
            </div>
            <button
              type="button"
              class="step-btn party-step-plus"
              title="Adicionar +1 ponto em ${st.label}"
              ${canAdd1 ? "" : "disabled"}
              onclick="distributePartyMemberPoint('${member.id}', '${st.key}', 1)"
            >+</button>
            ${canAdd5 ? `
              <button
                type="button"
                class="step-btn step-btn-wide party-step-plus"
                title="Adicionar +5 pontos em ${st.label}"
                onclick="distributePartyMemberPoint('${member.id}', '${st.key}', 5)"
              >+5</button>
            ` : ""}
          </div>
        </div>
      `;
    }).join("");

    // Técnicas e transformações equipadas (sem exibir passivas ocultas como esquiva)
    const techChips = (member.techniques || [])
      .map(id => TECHNIQUES_DB[id])
      .filter(Boolean)
      .map(t => {
        const costTxt = t.type === "passive"
          ? "Passiva"
          : `${typeof getEffectiveSkillKiCost === "function" ? getEffectiveSkillKiCost(member, t.kiCost) : t.kiCost} KI`;
        return `<span class="skill-tag ${t.type === "passive" ? "passive" : "ki"}">📘 ${escapePartySheetHtml(t.name)} (${costTxt})</span>`;
      });

    const transChips = (member.transformations || [])
      .map(id => TRANSFORMATIONS_DB[id])
      .filter(Boolean)
      .map(tf => `<span class="skill-tag dmg">⚡ ${escapePartySheetHtml(tf.name)} (${tf.totalMultiplier}x)</span>`);

    const skillsHtml = (techChips.length || transChips.length)
      ? `${techChips.join("")}${transChips.join("")}`
      : `<span class="hint">Nenhuma técnica ou transformação equipada.</span>`;

    const feedbackHtml = exploreRun.partySheetFeedback
      ? `<div class="party-sheet-feedback">${escapePartySheetHtml(exploreRun.partySheetFeedback)}</div>`
      : "";

    contentEl.innerHTML = `
      <div class="party-sheet-grid">
        <div class="party-sheet-left">
          ${renderPartySheetPortraitHtml(member)}
          <div class="party-sheet-lv-card">
            <div class="party-sheet-lv-top">
              <strong>Nível</strong>
              <span class="lv-badge">LV ${member.level}</span>
            </div>
            <div class="party-bar-row">
              <div class="party-bar-labels"><span>XP</span><span>${xpVal} / ${xpPerLv}</span></div>
              <div class="party-bar-track"><div class="party-bar-fill xp" style="width:${xpPct}%"></div></div>
            </div>
          </div>
        </div>

        <div class="party-sheet-right">
          <div class="party-sheet-identity">
            <div>
              <h4>${escapePartySheetHtml(member.name)}</h4>
              <div class="party-sheet-race">${escapePartySheetHtml(member.race)}</div>
              <div class="party-sheet-tags">${stateTags.join("")}</div>
            </div>
            <div class="points-box party-sheet-points-box ${pointsLeft > 0 ? "has-points" : ""}">
              <span>Pontos livres</span>
              <strong>${pointsLeft}</strong>
            </div>
          </div>

          <div class="party-sheet-bars-box">
            <div class="party-sheet-bar-item">
              <div class="party-bar-labels">
                <span><strong>HP</strong></span>
                <span><strong>${member.hp} / ${member.maxHp}</strong></span>
              </div>
              <div class="party-bar-track party-bar-track-lg"><div class="party-bar-fill hp" style="width:${hpPct}%"></div></div>
            </div>

            <div class="party-sheet-bar-item">
              <div class="party-bar-labels">
                <span><strong>Barra de KI</strong></span>
                <span><strong>${member.ki} / ${member.maxKi}</strong></span>
              </div>
              <div class="party-bar-track party-bar-track-lg"><div class="party-bar-fill ki" style="width:${kiPct}%"></div></div>
            </div>

            <div class="party-sheet-bar-item">
              <div class="party-bar-labels">
                <span><strong>Barra de Stamina</strong>${isExhausted ? " (Exausto ≤10%)" : ""}</span>
                <span><strong>${member.stamina} / ${member.maxStamina}</strong></span>
              </div>
              <div class="party-bar-track party-bar-track-lg"><div class="party-bar-fill stam" style="width:${stamPct}%"></div></div>
            </div>
          </div>

          <div class="party-sheet-section">
            <div class="party-sheet-section-header">
              <h5>Atributos & Distribuição de Pontos</h5>
              <small>Dano Base: <strong>${Math.round(derived.damage)}</strong>${isTransformed && derived.drainsKi ? ` • Dreno: ${Math.round(derived.transformKiConsumption)} KI/t` : ""}</small>
            </div>
            <div class="stat-list party-sheet-stat-list">
              ${statRowsHtml}
            </div>
            ${feedbackHtml}
          </div>

          <div class="party-sheet-section">
            <div class="party-sheet-section-header">
              <h5>Técnicas & Transformações</h5>
            </div>
            <div class="party-sheet-skills-list">
              ${skillsHtml}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && exploreRun.partySheetOpen) {
      closePartySheetModal();
    }
  });
