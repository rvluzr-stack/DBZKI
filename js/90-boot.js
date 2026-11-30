  populateSelects();
  const initialRace = document.getElementById("char-race").value;
  state.pointsLeft = getRaceConfig(initialRace).startPoints;
  ensureDefaultVisuals(initialRace, false);
  renderVisualButtons();
  syncCreationTransformSelect();
  renderStats();
  updatePreview();
  checkSavedButton();
