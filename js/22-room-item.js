  // =========================================================================
  // INTERAÇÃO DA SALA DE ITENS
  // =========================================================================
  function renderItemRoomInteraction() {
    const effectBox = document.getElementById("room-effect-box");
    const item = ITEMS_DB[exploreRun.pendingItemId];
    if (!item) return;

    const freeSlots = exploreRun.inventory.filter(slot => slot === null).length;

    const rarityBadge = item.rarity ? `${renderRarityBadgeHtml(item.rarity)} ` : "";

    if (!exploreRun.pendingItemSwapMode) {
      effectBox.className = "room-effect-box";
      effectBox.innerHTML = `
        <div class="item-drop-card">
          <strong>🎒 ${rarityBadge}${item.name}</strong>
          <p>${item.description}</p>
        </div>
        <div class="item-choice-actions">
          <button type="button" class="btn btn-primary btn-sm" onclick="acceptFoundItem()">
            Aceitar Item (${freeSlots}/3 slots livres)
          </button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="declineFoundItem()">
            Recusar Item
          </button>
        </div>
      `;
      return;
    }

    const swapButtonsHtml = exploreRun.inventory.map((slotItemId, idx) => {
      const existing = ITEMS_DB[slotItemId];
      return `
        <button type="button" class="btn btn-secondary btn-sm" onclick="replaceInventorySlotWithFoundItem(${idx})">
          Descartar Slot #${idx + 1} (${existing ? existing.name : "Item"}) e guardar ${item.name}
        </button>
      `;
    }).join("");

    effectBox.className = "room-effect-box";
    effectBox.innerHTML = `
      <div class="item-drop-card">
        <strong>⚠️ Inventário Cheio (3 / 3) — ${rarityBadge}${item.name}</strong>
        <p>Seu inventário está lotado. Escolha qual item existente você deseja jogar fora para abrir espaço, ou recuse este item.</p>
      </div>
      <div class="item-swap-list">
        ${swapButtonsHtml}
        <button type="button" class="btn btn-ghost btn-sm" onclick="declineFoundItem()">
          Recusar ${item.name} e manter inventário atual
        </button>
      </div>
    `;
  }

  function acceptFoundItem() {
    const item = ITEMS_DB[exploreRun.pendingItemId];
    if (!item) return;

    const emptyIdx = exploreRun.inventory.findIndex(slot => slot === null);

    if (emptyIdx === -1) {
      exploreRun.pendingItemSwapMode = true;
      renderItemRoomInteraction();
      return;
    }

    exploreRun.inventory[emptyIdx] = item.id;
    exploreRun.pendingItemId = null;
    exploreRun.pendingItemSwapMode = false;
    exploreRun.roomResolved = true;

    const effectBox = document.getElementById("room-effect-box");
    effectBox.className = "room-effect-box";
    effectBox.innerHTML = `<strong>✓ Item Guardado:</strong> <strong>${item.name}</strong> foi adicionado ao Slot #${emptyIdx + 1} do inventário da equipe.`;

    renderRunInventoryHud();
    updateNextRoomButtonState();
  }

  function replaceInventorySlotWithFoundItem(slotIndex) {
    const newItem = ITEMS_DB[exploreRun.pendingItemId];
    if (!newItem) return;

    const discardedItem = ITEMS_DB[exploreRun.inventory[slotIndex]];
    exploreRun.inventory[slotIndex] = newItem.id;
    exploreRun.pendingItemId = null;
    exploreRun.pendingItemSwapMode = false;
    exploreRun.roomResolved = true;

    const effectBox = document.getElementById("room-effect-box");
    effectBox.className = "room-effect-box";
    effectBox.innerHTML = `
      <strong>✓ Item Substituído:</strong> Você descartou <strong>${discardedItem ? discardedItem.name : "o item anterior"}</strong> e guardou <strong>${newItem.name}</strong> no Slot #${slotIndex + 1}.
    `;

    renderRunInventoryHud();
    updateNextRoomButtonState();
  }

  function declineFoundItem() {
    const item = ITEMS_DB[exploreRun.pendingItemId];
    exploreRun.pendingItemId = null;
    exploreRun.pendingItemSwapMode = false;
    exploreRun.roomResolved = true;

    const effectBox = document.getElementById("room-effect-box");
    effectBox.className = "room-effect-box neutral";
    effectBox.innerHTML = `<strong>Item Recusado:</strong> Você deixou <strong>${item ? item.name : "o item"}</strong> para trás e já pode seguir para a próxima sala.`;

    updateNextRoomButtonState();
  }
