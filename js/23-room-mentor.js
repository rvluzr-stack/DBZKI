  // =========================================================================
  // INTERAÇÃO DA SALA DE MESTRES (LOJA DE TÉCNICAS & TRANSFORMAÇÕES)
  // =========================================================================
  function renderMentorRoomInteraction() {
    const effectBox = document.getElementById("room-effect-box");
    const mentor = MENTORS_DB[exploreRun.currentMentorId];
    if (!mentor || !draftCharacter) return;

    const equippedTechs = draftCharacter.equippedTechniques || [];
    const equippedTrans = draftCharacter.equippedTransformations || [];
    const hasKiControl = equippedTechs.includes("ki_control");

    const usedTechSlots = equippedTechs.filter(Boolean).length;
    const totalTechSlots = draftCharacter.techniqueSlots;

    const techOffersHtml = (mentor.techniques || []).map(techId => {
      const tech = TECHNIQUES_DB[techId];
      if (!tech) return "";

      const alreadyKnown = equippedTechs.includes(techId);
      const isReplacingThis =
        exploreRun.mentorReplaceTarget &&
        exploreRun.mentorReplaceTarget.kind === "tech" &&
        exploreRun.mentorReplaceTarget.skillId === techId;

      const finalKiCost = hasKiControl && tech.kiCost > 0
        ? formatNum(tech.kiCost * 0.9, 1)
        : tech.kiCost;

      const tags = [];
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

      let actionBtnHtml = alreadyKnown
        ? `<button type="button" class="btn btn-secondary btn-sm" disabled>✓ Já Aprendida</button>`
        : `<button type="button" class="btn btn-primary btn-sm" onclick="attemptLearnMentorSkill('tech', '${techId}')">Aprender (Grátis • Zeni em breve)</button>`;

      let replacePromptHtml = "";
      if (isReplacingThis) {
        const slotBtns = equippedTechs.map((eqId, idx) => {
          const eqTech = TECHNIQUES_DB[eqId];
          return `
            <button type="button" class="btn btn-secondary btn-sm" onclick="confirmMentorReplaceSkill('tech', '${techId}', ${idx})">
              Substituir Slot #${idx + 1} (${eqTech ? eqTech.name : "Vazio"})
            </button>
          `;
        }).join("");

        replacePromptHtml = `
          <div class="mentor-replace-box">
            <small>⚠️ Seus slots de técnicas (${usedTechSlots}/${totalTechSlots}) estão cheios! Escolha qual técnica substituir:</small>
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

    const usedTransSlots = equippedTrans.filter(Boolean).length;
    const totalTransSlots = draftCharacter.transformationSlots;

    const transOffersHtml = (mentor.transformations || []).map(tfId => {
      const tf = TRANSFORMATIONS_DB[tfId];
      if (!tf) return "";

      const alreadyKnown = equippedTrans.includes(tfId);
      const isReplacingThis =
        exploreRun.mentorReplaceTarget &&
        exploreRun.mentorReplaceTarget.kind === "trans" &&
        exploreRun.mentorReplaceTarget.skillId === tfId;

      let actionBtnHtml = alreadyKnown
        ? `<button type="button" class="btn btn-secondary btn-sm" disabled>✓ Já Aprendida</button>`
        : `<button type="button" class="btn btn-primary btn-sm" onclick="attemptLearnMentorSkill('trans', '${tfId}')">Aprender (Grátis • Zeni em breve)</button>`;

      let replacePromptHtml = "";
      if (isReplacingThis) {
        const slotBtns = equippedTrans.map((eqId, idx) => {
          const eqTf = TRANSFORMATIONS_DB[eqId];
          return `
            <button type="button" class="btn btn-secondary btn-sm" onclick="confirmMentorReplaceSkill('trans', '${tfId}', ${idx})">
              Substituir Slot #${idx + 1} (${eqTf ? eqTf.name : "Vazio"})
            </button>
          `;
        }).join("");

        replacePromptHtml = `
          <div class="mentor-replace-box">
            <small>⚠️ Seus slots de transformações (${usedTransSlots}/${totalTransSlots}) estão cheios! Escolha qual substituir:</small>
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
          ${replacePromptHtml}
        </div>
      `;
    }).join("");

    const feedbackHtml = exploreRun.mentorLastMessage
      ? `<div class="mentor-feedback-banner">${exploreRun.mentorLastMessage}</div>`
      : "";

    effectBox.className = "room-effect-box";
    effectBox.innerHTML = `
      <div class="mentor-header-card">
        <div class="mentor-header-top">
          <strong>🥋 ${mentor.name}</strong>
          <span class="pill">Slots de Técnicas: ${usedTechSlots} / ${totalTechSlots}</span>
        </div>
        <p>${mentor.description}</p>
      </div>
      <div class="mentor-offers-list">
        ${techOffersHtml}
        ${transOffersHtml}
      </div>
      ${feedbackHtml}
    `;
  }

  function syncLearnedSkillsToCharacter() {
    if (!draftCharacter) return;
    state.equippedTechniques = [...draftCharacter.equippedTechniques];
    state.equippedTransformations = [...draftCharacter.equippedTransformations];

    const equippedTechIds = draftCharacter.equippedTechniques.filter(Boolean);
    const equippedTransIds = draftCharacter.equippedTransformations.filter(Boolean);
    draftCharacter.derived = calculateDerivedStats(draftCharacter.stats, "base", equippedTechIds);

    const leader = exploreRun.party.find(m => m.isLeader);
    if (leader) {
      leader.techniques = [...equippedTechIds];
      leader.transformations = [...equippedTransIds];

      const prevMaxHp = leader.maxHp;
      const prevMaxKi = leader.maxKi;
      const prevMaxStam = leader.maxStamina;

      leader.maxHp = Math.round(draftCharacter.derived.hp);
      leader.maxKi = Math.round(draftCharacter.derived.kiBar);
      leader.maxStamina = Math.round(draftCharacter.derived.staminaBar);

      leader.hp = Math.min(leader.maxHp, leader.hp + Math.max(0, leader.maxHp - prevMaxHp));
      leader.ki = Math.min(leader.maxKi, leader.ki + Math.max(0, leader.maxKi - prevMaxKi));
      leader.stamina = Math.min(leader.maxStamina, leader.stamina + Math.max(0, leader.maxStamina - prevMaxStam));
    }

    try { localStorage.setItem(SAVE_KEY, JSON.stringify(draftCharacter)); } catch (e) {}
    renderRunPartyHud();
  }

  function attemptLearnMentorSkill(kind, skillId) {
    if (!draftCharacter) return;

    if (kind === "tech") {
      if (draftCharacter.equippedTechniques.includes(skillId)) return;
      const emptyIdx = draftCharacter.equippedTechniques.findIndex(id => !id);

      if (emptyIdx === -1) {
        exploreRun.mentorReplaceTarget = { kind: "tech", skillId };
        renderMentorRoomInteraction();
        return;
      }

      draftCharacter.equippedTechniques[emptyIdx] = skillId;
      exploreRun.mentorReplaceTarget = null;
      exploreRun.mentorLastMessage = `✓ Você aprendeu "${TECHNIQUES_DB[skillId].name}" no Slot #${emptyIdx + 1}!`;
      syncLearnedSkillsToCharacter();
      renderMentorRoomInteraction();
    } else if (kind === "trans") {
      if (draftCharacter.equippedTransformations.includes(skillId)) return;
      const emptyIdx = draftCharacter.equippedTransformations.findIndex(id => !id);

      if (emptyIdx === -1) {
        exploreRun.mentorReplaceTarget = { kind: "trans", skillId };
        renderMentorRoomInteraction();
        return;
      }

      draftCharacter.equippedTransformations[emptyIdx] = skillId;
      exploreRun.mentorReplaceTarget = null;
      exploreRun.mentorLastMessage = `✓ Você aprendeu "${TRANSFORMATIONS_DB[skillId].name}" no Slot #${emptyIdx + 1}!`;
      syncLearnedSkillsToCharacter();
      renderMentorRoomInteraction();
    }
  }

  function confirmMentorReplaceSkill(kind, skillId, slotIndex) {
    if (!draftCharacter) return;

    if (kind === "tech") {
      const oldTech = TECHNIQUES_DB[draftCharacter.equippedTechniques[slotIndex]];
      draftCharacter.equippedTechniques[slotIndex] = skillId;
      exploreRun.mentorReplaceTarget = null;
      exploreRun.mentorLastMessage =
        `✓ Você substituiu "${oldTech ? oldTech.name : "Slot"}" por "${TECHNIQUES_DB[skillId].name}"!`;
    } else if (kind === "trans") {
      const oldTf = TRANSFORMATIONS_DB[draftCharacter.equippedTransformations[slotIndex]];
      draftCharacter.equippedTransformations[slotIndex] = skillId;
      exploreRun.mentorReplaceTarget = null;
      exploreRun.mentorLastMessage =
        `✓ Você substituiu "${oldTf ? oldTf.name : "Slot"}" por "${TRANSFORMATIONS_DB[skillId].name}"!`;
    }

    syncLearnedSkillsToCharacter();
    renderMentorRoomInteraction();
  }

  function cancelMentorReplaceSkill() {
    exploreRun.mentorReplaceTarget = null;
    renderMentorRoomInteraction();
  }
