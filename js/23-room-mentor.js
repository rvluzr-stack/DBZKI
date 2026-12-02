  // =========================================================================
  // INTERAÇÃO DA SALA DE MESTRES (LOJA DE TÉCNICAS & TRANSFORMAÇÕES)
  // =========================================================================
  function getSelectedMentorMember() {
    if (!exploreRun.party.length) return null;
    const found = exploreRun.party.find(m => m.id === exploreRun.mentorSelectedMemberId);
    if (found) return found;
    const fallback = exploreRun.party[0];
    exploreRun.mentorSelectedMemberId = fallback.id;
    return fallback;
  }

  function getMemberSkillLimits(member) {
    if (member.isLeader && draftCharacter) {
      return {
        techSlots: draftCharacter.techniqueSlots,
        transSlots: draftCharacter.transformationSlots
      };
    }
    const raceCfg = RACE_CONFIG[member.race] || {};
    return {
      techSlots: member.techniqueSlots || Math.max(raceCfg.techniqueSlots || 4, (member.techniques || []).length),
      transSlots: member.transformationSlots || Math.max(raceCfg.transformationSlots || 1, (member.transformations || []).length)
    };
  }

  function getMemberEquippedList(member, kind) {
    if (member.isLeader && draftCharacter) {
      return kind === "tech"
        ? (draftCharacter.equippedTechniques || [])
        : (draftCharacter.equippedTransformations || []);
    }
    return kind === "tech"
      ? (member.techniques || [])
      : (member.transformations || []);
  }

  function selectMentorTargetMember(memberId) {
    if (!exploreRun.party.some(m => m.id === memberId)) return;
    exploreRun.mentorSelectedMemberId = memberId;
    exploreRun.mentorReplaceTarget = null;
    exploreRun.mentorLastMessage = "";
    renderMentorRoomInteraction();
  }

  function getMentorSkillCost(mentor, kind, skillId) {
    if (!mentor) return 0;
    const costMap = kind === "tech" ? mentor.techniqueCosts : mentor.transformationCosts;
    if (costMap && typeof costMap[skillId] === "number") {
      return costMap[skillId];
    }
    return typeof mentor.defaultSkillCost === "number" ? mentor.defaultSkillCost : 20;
  }

  function spendPartyZeni(amount) {
    const cost = Math.max(0, Number(amount) || 0);
    const current = exploreRun.zeni || 0;
    if (current < cost) return false;

    exploreRun.zeni = current - cost;
    state.zeni = exploreRun.zeni;
    if (draftCharacter) {
      draftCharacter.zeni = exploreRun.zeni;
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(draftCharacter)); } catch (e) {}
    }
    renderRunZeniHud();
    return true;
  }

  function renderMentorRoomInteraction() {
    const effectBox = document.getElementById("room-effect-box");
    const mentor = MENTORS_DB[exploreRun.currentMentorId];
    const targetMember = getSelectedMentorMember();
    if (!effectBox || !mentor || !targetMember) return;

    const partyZeni = exploreRun.zeni || 0;
    const limits = getMemberSkillLimits(targetMember);
    const equippedTechs = getMemberEquippedList(targetMember, "tech");
    const equippedTrans = getMemberEquippedList(targetMember, "trans");
    const activeTechIds = equippedTechs.filter(Boolean);
    const activeTransIds = equippedTrans.filter(Boolean);
    const hasKiControl = activeTechIds.includes("ki_control");

    const usedTechSlots = activeTechIds.length;
    const totalTechSlots = limits.techSlots;
    const usedTransSlots = activeTransIds.length;
    const totalTransSlots = limits.transSlots;

    const memberPickerHtml = exploreRun.party.map(m => {
      const isSelected = m.id === targetMember.id;
      const mLimits = getMemberSkillLimits(m);
      const mTechCount = getMemberEquippedList(m, "tech").filter(Boolean).length;
      const icon = m.isLeader ? "⭐" : "🤝";
      return `
        <button
          type="button"
          class="mentor-member-btn ${isSelected ? "active" : ""}"
          onclick="selectMentorTargetMember('${m.id}')"
        >
          <span>${icon} ${m.name}</span>
          <small>LV ${m.level} • ${mTechCount}/${mLimits.techSlots} téc.</small>
        </button>
      `;
    }).join("");

    const currentSkillsSummary = activeTechIds.length
      ? activeTechIds.map(id => TECHNIQUES_DB[id]?.name || id).join(", ")
      : "Nenhuma técnica equipada";

    const techOffersHtml = (mentor.techniques || []).map(techId => {
      const tech = TECHNIQUES_DB[techId];
      if (!tech) return "";

      const cost = getMentorSkillCost(mentor, "tech", techId);
      const canAfford = partyZeni >= cost;
      const alreadyKnown = activeTechIds.includes(techId);
      const isReplacingThis =
        exploreRun.mentorReplaceTarget &&
        exploreRun.mentorReplaceTarget.kind === "tech" &&
        exploreRun.mentorReplaceTarget.skillId === techId;

      const finalKiCost = hasKiControl && tech.kiCost > 0
        ? Math.round(tech.kiCost * 0.9)
        : Math.round(tech.kiCost);

      const tags = [
        `<span class="skill-tag zeni">🪙 Custo: ${cost} Zeni</span>`
      ];
      if (tech.type === "passive") {
        tags.push(`<span class="skill-tag passive">Passiva</span>`);
      } else {
        tags.push(`<span class="skill-tag ki">Custo em Combate: ${finalKiCost} KI</span>`);
        if (tech.hpCostPercent) {
          tags.push(`<span class="skill-tag dmg">Consome ${tech.hpCostPercent}% HP</span>`);
        }
        tags.push(`<span class="skill-tag">Alvo: ${tech.target}</span>`);
      }

      if (tech.damageMult > 0) {
        tags.push(`<span class="skill-tag dmg">Multiplicador: ${tech.damageMult}x</span>`);
      }
      if (tech.unblockable) {
        tags.push(`<span class="skill-tag dmg">Indefensável</span>`);
      }

      let actionBtnHtml = `<button type="button" class="btn btn-primary btn-sm" onclick="attemptLearnMentorSkill('tech', '${techId}')">Ensinar a ${targetMember.name} (🪙 ${cost} Zeni)</button>`;
      if (alreadyKnown) {
        actionBtnHtml = `<button type="button" class="btn btn-secondary btn-sm" disabled>✓ ${targetMember.name} já conhece</button>`;
      } else if (!canAfford) {
        actionBtnHtml = `<button type="button" class="btn btn-secondary btn-sm" disabled>🪙 ${cost} Zeni (Zeni insuficiente)</button>`;
      }

      let replacePromptHtml = "";
      if (isReplacingThis) {
        const slotBtns = equippedTechs.map((eqId, idx) => {
          const eqTech = TECHNIQUES_DB[eqId];
          return `
            <button type="button" class="btn btn-secondary btn-sm" onclick="confirmMentorReplaceSkill('tech', '${techId}', ${idx})">
              Substituir Slot #${idx + 1} (${eqTech ? eqTech.name : "Vazio"}) — 🪙 ${cost} Zeni
            </button>
          `;
        }).join("");

        replacePromptHtml = `
          <div class="mentor-replace-box">
            <small>⚠️ Os slots de técnicas de ${targetMember.name} (${usedTechSlots}/${totalTechSlots}) estão cheios! Escolha qual técnica substituir (custo: ${cost} Zeni):</small>
            ${slotBtns}
            <button type="button" class="btn btn-ghost btn-sm" onclick="cancelMentorReplaceSkill()">Cancelar</button>
          </div>
        `;
      }

      return `
        <div class="mentor-offer-card">
          <div class="mentor-offer-top">
            <strong>📘 Técnica: ${tech.name}</strong>
            ${actionBtnHtml}
          </div>
          <div class="mentor-offer-desc">${tech.description}</div>
          <div class="slot-tags">${tags.join("")}</div>
          ${replacePromptHtml}
        </div>
      `;
    }).join("");

    const transOffersHtml = (mentor.transformations || []).map(tfId => {
      const tf = TRANSFORMATIONS_DB[tfId];
      if (!tf) return "";

      const cost = getMentorSkillCost(mentor, "trans", tfId);
      const canAfford = partyZeni >= cost;
      const alreadyKnown = activeTransIds.includes(tfId);
      const tailBlocked = tf.requiresTail && targetMember.oozaruBlocked;
      const isReplacingThis =
        exploreRun.mentorReplaceTarget &&
        exploreRun.mentorReplaceTarget.kind === "trans" &&
        exploreRun.mentorReplaceTarget.skillId === tfId;

      let actionBtnHtml = `<button type="button" class="btn btn-primary btn-sm" onclick="attemptLearnMentorSkill('trans', '${tfId}')">Ensinar a ${targetMember.name} (🪙 ${cost} Zeni)</button>`;
      if (alreadyKnown) {
        actionBtnHtml = `<button type="button" class="btn btn-secondary btn-sm" disabled>✓ ${targetMember.name} já conhece</button>`;
      } else if (tailBlocked) {
        actionBtnHtml = `<button type="button" class="btn btn-secondary btn-sm" disabled>🔒 Bloqueada (Sem Cauda)</button>`;
      } else if (!canAfford) {
        actionBtnHtml = `<button type="button" class="btn btn-secondary btn-sm" disabled>🪙 ${cost} Zeni (Zeni insuficiente)</button>`;
      }

      let replacePromptHtml = "";
      if (isReplacingThis) {
        const slotBtns = equippedTrans.map((eqId, idx) => {
          const eqTf = TRANSFORMATIONS_DB[eqId];
          return `
            <button type="button" class="btn btn-secondary btn-sm" onclick="confirmMentorReplaceSkill('trans', '${tfId}', ${idx})">
              Substituir Slot #${idx + 1} (${eqTf ? eqTf.name : "Vazio"}) — 🪙 ${cost} Zeni
            </button>
          `;
        }).join("");

        replacePromptHtml = `
          <div class="mentor-replace-box">
            <small>⚠️ Os slots de transformações de ${targetMember.name} (${usedTransSlots}/${totalTransSlots}) estão cheios! Escolha qual substituir (custo: ${cost} Zeni):</small>
            ${slotBtns}
            <button type="button" class="btn btn-ghost btn-sm" onclick="cancelMentorReplaceSkill()">Cancelar</button>
          </div>
        `;
      }

      return `
        <div class="mentor-offer-card">
          <div class="mentor-offer-top">
            <strong>⚡ Transformação: ${tf.name} (${tf.totalMultiplier}x)</strong>
            ${actionBtnHtml}
          </div>
          <div class="mentor-offer-desc">${tf.description}</div>
          <div class="slot-tags"><span class="skill-tag zeni">🪙 Custo: ${cost} Zeni</span></div>
          ${replacePromptHtml}
        </div>
      `;
    }).join("");

    const isErrFeedback = exploreRun.mentorLastMessage && exploreRun.mentorLastMessage.startsWith("⚠️");
    const feedbackHtml = exploreRun.mentorLastMessage
      ? `<div class="mentor-feedback-banner ${isErrFeedback ? "err" : ""}">${exploreRun.mentorLastMessage}</div>`
      : "";

    effectBox.className = "room-effect-box";
    effectBox.innerHTML = `
      <div class="mentor-header-card">
        <div class="mentor-header-top">
          <strong>🥋 ${mentor.name}</strong>
          <div class="mentor-header-badges">
            <span class="zeni-badge">🪙 ${partyZeni} Zeni</span>
            <span class="pill">${targetMember.name} • Técnicas: ${usedTechSlots}/${totalTechSlots} • Transf.: ${usedTransSlots}/${totalTransSlots}</span>
          </div>
        </div>
        <p>${mentor.description}</p>
        <div class="mentor-member-picker-wrap">
          <span class="mentor-picker-label">Treinar qual personagem da equipe?</span>
          <div class="mentor-member-picker">${memberPickerHtml}</div>
          <div class="mentor-current-skills">
            <strong>Técnicas de ${targetMember.name}:</strong> ${currentSkillsSummary}
          </div>
        </div>
      </div>
      <div class="mentor-offers-list">
        ${techOffersHtml}
        ${transOffersHtml}
      </div>
      ${feedbackHtml}
    `;
  }

  function syncLearnedSkillsForMember(member) {
    if (!member) return;

    if (member.isLeader && draftCharacter) {
      state.equippedTechniques = [...draftCharacter.equippedTechniques];
      state.equippedTransformations = [...draftCharacter.equippedTransformations];

      const equippedTechIds = draftCharacter.equippedTechniques.filter(Boolean);
      const equippedTransIds = draftCharacter.equippedTransformations.filter(Boolean);
      draftCharacter.derived = calculateDerivedStats(draftCharacter.stats, "base", equippedTechIds);

      member.techniques = [...equippedTechIds];
      member.transformations = [...equippedTransIds];

      const derived = calculateDerivedStats(
        member.baseStats,
        member.activeTransform || "base",
        equippedTechIds
      );
      const prevMaxHp = member.maxHp;
      const prevMaxKi = member.maxKi;
      const prevMaxStam = member.maxStamina;

      member.maxHp = Math.round(derived.hp);
      member.maxKi = Math.round(derived.kiBar);
      member.maxStamina = Math.round(derived.staminaBar);

      member.hp = Math.min(member.maxHp, member.hp + Math.max(0, member.maxHp - prevMaxHp));
      member.ki = Math.min(member.maxKi, member.ki + Math.max(0, member.maxKi - prevMaxKi));
      member.stamina = Math.min(member.maxStamina, member.stamina + Math.max(0, member.maxStamina - prevMaxStam));

      try { localStorage.setItem(SAVE_KEY, JSON.stringify(draftCharacter)); } catch (e) {}
    } else {
      const derived = calculateDerivedStats(
        member.baseStats,
        member.activeTransform || "base",
        member.techniques || []
      );
      const prevMaxHp = member.maxHp;
      const prevMaxKi = member.maxKi;
      const prevMaxStam = member.maxStamina;

      member.maxHp = Math.round(derived.hp);
      member.maxKi = Math.round(derived.kiBar);
      member.maxStamina = Math.round(derived.staminaBar);

      member.hp = Math.min(member.maxHp, member.hp + Math.max(0, member.maxHp - prevMaxHp));
      member.ki = Math.min(member.maxKi, member.ki + Math.max(0, member.maxKi - prevMaxKi));
      member.stamina = Math.min(member.maxStamina, member.stamina + Math.max(0, member.maxStamina - prevMaxStam));
    }

    renderRunPartyHud();
  }

  function attemptLearnMentorSkill(kind, skillId) {
    const mentor = MENTORS_DB[exploreRun.currentMentorId];
    const member = getSelectedMentorMember();
    if (!mentor || !member) return;

    const cost = getMentorSkillCost(mentor, kind, skillId);
    const limits = getMemberSkillLimits(member);

    if (kind === "tech") {
      const list = getMemberEquippedList(member, "tech");
      if (list.filter(Boolean).includes(skillId)) return;

      if ((exploreRun.zeni || 0) < cost) {
        exploreRun.mentorLastMessage = `⚠️ Zeni insuficiente! É necessário ${cost} Zeni para aprender "${TECHNIQUES_DB[skillId].name}" (Saldo: ${exploreRun.zeni || 0} Zeni).`;
        renderMentorRoomInteraction();
        return;
      }

      if (member.isLeader && draftCharacter) {
        const emptyIdx = draftCharacter.equippedTechniques.findIndex(id => !id);
        if (emptyIdx === -1) {
          exploreRun.mentorReplaceTarget = { kind: "tech", skillId };
          renderMentorRoomInteraction();
          return;
        }
        if (!spendPartyZeni(cost)) return;
        draftCharacter.equippedTechniques[emptyIdx] = skillId;
        exploreRun.mentorReplaceTarget = null;
        exploreRun.mentorLastMessage = `✓ ${member.name} aprendeu "${TECHNIQUES_DB[skillId].name}" no Slot #${emptyIdx + 1}! (-🪙 ${cost} Zeni)`;
      } else {
        member.techniques = member.techniques || [];
        if (member.techniques.length >= limits.techSlots) {
          exploreRun.mentorReplaceTarget = { kind: "tech", skillId };
          renderMentorRoomInteraction();
          return;
        }
        if (!spendPartyZeni(cost)) return;
        member.techniques.push(skillId);
        exploreRun.mentorReplaceTarget = null;
        exploreRun.mentorLastMessage = `✓ ${member.name} aprendeu "${TECHNIQUES_DB[skillId].name}" no Slot #${member.techniques.length}! (-🪙 ${cost} Zeni)`;
      }

      syncLearnedSkillsForMember(member);
      renderMentorRoomInteraction();
    } else if (kind === "trans") {
      const tf = TRANSFORMATIONS_DB[skillId];
      if (!tf) return;
      if (tf.requiresTail && member.oozaruBlocked) return;

      const list = getMemberEquippedList(member, "trans");
      if (list.filter(Boolean).includes(skillId)) return;

      if ((exploreRun.zeni || 0) < cost) {
        exploreRun.mentorLastMessage = `⚠️ Zeni insuficiente! É necessário ${cost} Zeni para aprender "${tf.name}" (Saldo: ${exploreRun.zeni || 0} Zeni).`;
        renderMentorRoomInteraction();
        return;
      }

      if (member.isLeader && draftCharacter) {
        const emptyIdx = draftCharacter.equippedTransformations.findIndex(id => !id);
        if (emptyIdx === -1) {
          exploreRun.mentorReplaceTarget = { kind: "trans", skillId };
          renderMentorRoomInteraction();
          return;
        }
        if (!spendPartyZeni(cost)) return;
        draftCharacter.equippedTransformations[emptyIdx] = skillId;
        exploreRun.mentorReplaceTarget = null;
        exploreRun.mentorLastMessage = `✓ ${member.name} aprendeu "${tf.name}" no Slot #${emptyIdx + 1}! (-🪙 ${cost} Zeni)`;
      } else {
        member.transformations = member.transformations || [];
        if (member.transformations.length >= limits.transSlots) {
          exploreRun.mentorReplaceTarget = { kind: "trans", skillId };
          renderMentorRoomInteraction();
          return;
        }
        if (!spendPartyZeni(cost)) return;
        member.transformations.push(skillId);
        exploreRun.mentorReplaceTarget = null;
        exploreRun.mentorLastMessage = `✓ ${member.name} aprendeu "${tf.name}" no Slot #${member.transformations.length}! (-🪙 ${cost} Zeni)`;
      }

      syncLearnedSkillsForMember(member);
      renderMentorRoomInteraction();
    }
  }

  function confirmMentorReplaceSkill(kind, skillId, slotIndex) {
    const mentor = MENTORS_DB[exploreRun.currentMentorId];
    const member = getSelectedMentorMember();
    if (!mentor || !member) return;

    const cost = getMentorSkillCost(mentor, kind, skillId);
    if (!spendPartyZeni(cost)) {
      exploreRun.mentorLastMessage = `⚠️ Zeni insuficiente! É necessário ${cost} Zeni para concluir a substituição.`;
      exploreRun.mentorReplaceTarget = null;
      renderMentorRoomInteraction();
      return;
    }

    if (kind === "tech") {
      if (member.isLeader && draftCharacter) {
        const oldTech = TECHNIQUES_DB[draftCharacter.equippedTechniques[slotIndex]];
        draftCharacter.equippedTechniques[slotIndex] = skillId;
        exploreRun.mentorLastMessage =
          `✓ ${member.name} substituiu "${oldTech ? oldTech.name : "Slot"}" por "${TECHNIQUES_DB[skillId].name}"! (-🪙 ${cost} Zeni)`;
      } else {
        member.techniques = member.techniques || [];
        const oldTech = TECHNIQUES_DB[member.techniques[slotIndex]];
        member.techniques[slotIndex] = skillId;
        exploreRun.mentorLastMessage =
          `✓ ${member.name} substituiu "${oldTech ? oldTech.name : "Slot"}" por "${TECHNIQUES_DB[skillId].name}"! (-🪙 ${cost} Zeni)`;
      }
      exploreRun.mentorReplaceTarget = null;
    } else if (kind === "trans") {
      if (member.isLeader && draftCharacter) {
        const oldTf = TRANSFORMATIONS_DB[draftCharacter.equippedTransformations[slotIndex]];
        draftCharacter.equippedTransformations[slotIndex] = skillId;
        exploreRun.mentorLastMessage =
          `✓ ${member.name} substituiu "${oldTf ? oldTf.name : "Slot"}" por "${TRANSFORMATIONS_DB[skillId].name}"! (-🪙 ${cost} Zeni)`;
      } else {
        member.transformations = member.transformations || [];
        const oldTf = TRANSFORMATIONS_DB[member.transformations[slotIndex]];
        member.transformations[slotIndex] = skillId;
        exploreRun.mentorLastMessage =
          `✓ ${member.name} substituiu "${oldTf ? oldTf.name : "Slot"}" por "${TRANSFORMATIONS_DB[skillId].name}"! (-🪙 ${cost} Zeni)`;
      }
      exploreRun.mentorReplaceTarget = null;
    }

    syncLearnedSkillsForMember(member);
    renderMentorRoomInteraction();
  }

  function cancelMentorReplaceSkill() {
    exploreRun.mentorReplaceTarget = null;
    renderMentorRoomInteraction();
  }
