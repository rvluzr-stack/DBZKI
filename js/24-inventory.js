  // =========================================================================
  // INVENTÁRIO UNIVERSAL (3 SLOTS)
  // =========================================================================
  function toggleUseInventorySlot(slotIndex) {
    if (!exploreRun.inventory[slotIndex]) return;
    exploreRun.activeUseSlot = exploreRun.activeUseSlot === slotIndex ? null : slotIndex;
    renderRunInventoryHud();
  }

  function useInventoryItemOnMember(slotIndex, memberIndex) {
    const itemId = exploreRun.inventory[slotIndex];
    const item = ITEMS_DB[itemId];
    const member = exploreRun.party[memberIndex];
    if (!item || !member) return;

    item.useOnMember(member);
    exploreRun.inventory[slotIndex] = null;
    exploreRun.activeUseSlot = null;

    const effectSummary = item.useSummary || "Efeito aplicado";
    document.getElementById("inventory-feedback").textContent =
      `✓ ${item.name} usada em ${member.name}! (${effectSummary})`;

    if (exploreRun.currentEventType === "items" && !exploreRun.roomResolved && exploreRun.pendingItemId) {
      exploreRun.pendingItemSwapMode = false;
      renderItemRoomInteraction();
    }

    // Se estiver em combate ativo, consome o turno do personagem ativo
    if (exploreRun.combat && exploreRun.combat.outcome === "ongoing") {
      addCombatLog(`🎒 <strong>${item.name}</strong> usada em <strong>${member.name}</strong> (${effectSummary}).`);
      renderRunPartyHud();
      renderRunInventoryHud();
      finishCurrentPlayerMemberTurn();
      return;
    }

    renderRunPartyHud();
    renderRunInventoryHud();
  }

  function renderRunInventoryHud() {
    const grid = document.getElementById("run-inventory-grid");
    if (!grid) return;

    const combatBlocked =
      exploreRun.combat &&
      exploreRun.combat.outcome === "ongoing" &&
      exploreRun.combat.pendingTargetAction !== null;

    grid.innerHTML = exploreRun.inventory.map((itemId, idx) => {
      if (!itemId || !ITEMS_DB[itemId]) {
        return `<div class="inv-slot-card empty">Slot de Item #${idx + 1} Vazio</div>`;
      }

      const item = ITEMS_DB[itemId];
      const isSelectingTarget = exploreRun.activeUseSlot === idx;

      let targetPickerHtml = "";
      if (isSelectingTarget) {
        const memberBtns = exploreRun.party
          .map((m, mIdx) => ({ m, mIdx }))
          .filter(({ m }) => m.hp > 0)
          .map(({ m, mIdx }) => `
          <button type="button" class="btn btn-primary btn-sm" onclick="useInventoryItemOnMember(${idx}, ${mIdx})">
            ${m.name} (HP ${m.hp}/${m.maxHp})
          </button>
        `).join("");

        targetPickerHtml = `
          <div class="inv-target-box">
            <span class="inv-target-label">Usar em qual personagem?</span>
            ${memberBtns}
          </div>
        `;
      }

      const rarityHtml = item.rarity ? `${renderRarityBadgeHtml(item.rarity)} ` : "";

      return `
        <div class="inv-slot-card filled">
          <div class="inv-slot-top">
            <strong>#${idx + 1} • ${rarityHtml}${item.name}</strong>
            <button type="button" class="btn btn-secondary btn-sm" ${combatBlocked ? "disabled" : ""} onclick="toggleUseInventorySlot(${idx})">
              ${isSelectingTarget ? "Cancelar" : "Usar"}
            </button>
          </div>
          <div class="inv-slot-desc">${item.description}</div>
          ${targetPickerHtml}
        </div>
      `;
    }).join("");
  }

  function advanceToNextRoom() {
    const stage = exploreRun.stage;
    if (!stage) return;

    if (exploreRun.combat && exploreRun.combat.outcome === "defeat") {
      goToExploreMenu();
      return;
    }

    if (!exploreRun.roomResolved) return;

    if (exploreRun.currentRoom >= stage.totalRooms) {
      goToExploreMenu();
      return;
    }

    enterRoom(exploreRun.currentRoom + 1);
  }

  function renderRunZeniHud() {
    const badge = document.getElementById("run-zeni-badge");
    if (badge) {
      badge.textContent = `🪙 ${exploreRun.zeni || 0} Zeni`;
    }
  }

  function renderRunPartyHud() {
    renderRunZeniHud();

    const totalPts = typeof getPartyTotalAvailablePoints === "function"
      ? getPartyTotalAvailablePoints()
      : 0;
    const sheetBtn = document.getElementById("btn-open-party-sheet");
    if (sheetBtn) {
      sheetBtn.textContent = totalPts > 0
        ? `📋 Ficha da Party (+${totalPts} pts)`
        : "📋 Ficha da Party";
      sheetBtn.classList.toggle("has-points", totalPts > 0);
    }

    const grid = document.getElementById("run-party-grid");
    const activeTurnIdx =
      exploreRun.combat && exploreRun.combat.outcome === "ongoing"
        ? exploreRun.combat.activePartyIndex
        : -1;

    grid.innerHTML = Array.from({ length: MAX_PARTY_SIZE }, (_, idx) => {
      const m = exploreRun.party[idx];
      if (!m) {
        return `<div class="party-slot-card empty">Slot de Party #${idx + 1} Vazio</div>`;
      }

      const hpPct = Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100));
      const kiPct = Math.max(0, Math.min(100, (m.ki / m.maxKi) * 100));
      const stamPct = Math.max(0, Math.min(100, (m.stamina / m.maxStamina) * 100));
      const xpPerLv = Math.max(1, m.xpPerLevel || getXpRequiredForLevel(m.race, m.level));
      const xpVal = m.xp || 0;
      const xpPct = Math.max(0, Math.min(100, (xpVal / xpPerLv) * 100));
      const isTurn = idx === activeTurnIdx && m.hp > 0;
      const memberPts = typeof getPartyMemberPointsLeft === "function"
        ? getPartyMemberPointsLeft(m)
        : (m.pointsLeft || 0);

      const lvBadgeHtml = m.isLeader
        ? `<span class="pill">LV ${m.level}</span>`
        : `
          <div class="enemy-lv-controls" onclick="event.stopPropagation()">
            <button type="button" class="enemy-lv-btn" ${m.level <= (m.minLevel || 1) ? "disabled" : ""} onclick="adjustPartyAllyLevelForTest('${m.id}', -1)">-1 LV</button>
            <span class="pill">LV ${m.level}</span>
            <button type="button" class="enemy-lv-btn" onclick="adjustPartyAllyLevelForTest('${m.id}', 1)">+1 LV</button>
          </div>
        `;

      const statsLineHtml = m.baseStats
        ? `<div class="party-stats-mini">BP ${m.baseStats.bp} • STAM ${m.baseStats.stamina} • KI ${m.baseStats.ki}</div>`
        : "";

      const rarityBadgeHtml = !m.isLeader && m.rarity
        ? `${renderRarityBadgeHtml(m.rarity)} `
        : "";

      const statusBadges = [];
      if (memberPts > 0) {
        statusBadges.push(`<span class="party-points-pill">✨ +${memberPts} pts</span>`);
      }
      if (m.hp > 0 && m.isBlocking) {
        statusBadges.push(`<span class="skill-tag ki">🛡️ Block (-50% dano)</span>`);
      }
      if (m.hp > 0 && typeof isUnitExhausted === "function" && isUnitExhausted(m)) {
        statusBadges.push(`<span class="skill-tag dmg">🥵 Exausto (≤10% Stam)</span>`);
      }
      const statusBadgesHtml = statusBadges.length
        ? `<div class="party-status-tags">${statusBadges.join("")}</div>`
        : "";

      return `
        <div
          class="party-slot-card clickable ${m.isLeader ? "leader" : ""} ${isTurn ? "active-turn" : ""} ${m.hp <= 0 ? "ko" : ""}"
          role="button"
          tabindex="0"
          title="Abrir ficha detalhada de ${m.name}"
          onclick="openPartySheetModal('${m.id}')"
          onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openPartySheetModal('${m.id}');}"
        >
          <div class="party-slot-top">
            <strong>${rarityBadgeHtml}${m.name}${m.activeTransform && m.activeTransform !== "base" ? ` (${TRANSFORMATIONS_DB[m.activeTransform].name})` : ""}</strong>
            ${lvBadgeHtml}
          </div>
          ${statsLineHtml}
          ${statusBadgesHtml}

          <div class="party-bar-row">
            <div class="party-bar-labels"><span>HP</span><span>${m.hp} / ${m.maxHp}</span></div>
            <div class="party-bar-track"><div class="party-bar-fill hp" style="width:${hpPct}%"></div></div>
          </div>

          <div class="party-bar-row">
            <div class="party-bar-labels"><span>KI</span><span>${m.ki} / ${m.maxKi}</span></div>
            <div class="party-bar-track"><div class="party-bar-fill ki" style="width:${kiPct}%"></div></div>
          </div>

          <div class="party-bar-row">
            <div class="party-bar-labels"><span>STAM</span><span>${m.stamina} / ${m.maxStamina}</span></div>
            <div class="party-bar-track"><div class="party-bar-fill stam" style="width:${stamPct}%"></div></div>
          </div>

          <div class="party-bar-row">
            <div class="party-bar-labels"><span>XP</span><span>${xpVal} / ${xpPerLv}</span></div>
            <div class="party-bar-track"><div class="party-bar-fill xp" style="width:${xpPct}%"></div></div>
          </div>
        </div>
      `;
    }).join("");

    if (exploreRun.partySheetOpen && typeof renderPartySheetModal === "function") {
      renderPartySheetModal();
    }
  }
