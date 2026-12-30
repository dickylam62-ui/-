// =========================================================================
// 8. App Bootstrap — Device Mode, Setup Sync, Views, i18n Refresh & Events
// =========================================================================
function showView(viewId) {
  document.body.dataset.view = viewId;
  ['viewHome', 'viewGame', 'viewReport'].forEach(id => {
    const el = document.getElementById(id);
    if (id === viewId) {
      el.classList.remove('hidden');
      el.classList.add('flex');
    } else {
      el.classList.add('hidden');
      el.classList.remove('flex');
    }
  });
  if (viewId === 'viewReport') {
    requestAnimationFrame(drawAllVisualCharts);
  }
}

function refreshSetup() {
  const modeSel = document.getElementById('selectMode');
  const mode = modeSel ? modeSel.value : 'research';
  const c = MODE_COUNTS[mode] || MODE_COUNTS.research;
  const total = c.s0 + c.s1 + c.s2 + c.s3;
  const hint = document.getElementById('modeHint');
  if (hint) hint.textContent = t('mode.hintText', { name: getModeName(mode), total });
  updateStageRoundsHint();
}

function updateStageRoundsHint() {
  const el = document.getElementById('stageRoundsHint');
  if (!el) return;
  const mode = document.getElementById('selectMode').value;
  const c = MODE_COUNTS[mode] || MODE_COUNTS.quick;
  el.textContent = t('mode.roundsHint', { s0: c.s0, s1: c.s1, s2: c.s2, s3: c.s3 });
}

function syncStageRounds(source) {
  const modeSel = document.getElementById('selectMode');
  const roundSel = document.getElementById('selectStageRounds');
  if (!modeSel || !roundSel) return;
  if (source === 'mode') roundSel.value = modeSel.value;
  else modeSel.value = roundSel.value;
  refreshSetup();
}

function applyDeviceMode(devMode, silent = false) {
  if (['intro', 'waiting', 'active', 'feedback', 'paused'].includes(phase)) {
    if (!silent) showToast(t('device.lockedToast'));
    return;
  }
  currentDeviceMode = devMode;
  document.body.setAttribute('data-device', devMode);

  const pairs = [
    ['phone', 'btnDevPhone', 'btnHomePhone'],
    ['ipad', 'btnDevIpad', 'btnHomeIpad'],
    ['desktop', 'btnDevDesktop', 'btnHomeDesktop']
  ];

  pairs.forEach(([key, navId, homeId]) => {
    const navBtn = document.getElementById(navId);
    const homeBtn = document.getElementById(homeId);
    const isActive = (key === devMode);
    navBtn?.setAttribute('aria-pressed', String(isActive));
    homeBtn?.setAttribute('aria-pressed', String(isActive));
    if (navBtn) navBtn.className = isActive ? 'profile-dev-btn active-dev' : 'profile-dev-btn';
  });

  const hint = document.getElementById('deviceModeHint');
  if (hint) {
    if (devMode === 'phone') hint.textContent = t('device.hintPhone');
    else if (devMode === 'ipad') hint.textContent = t('device.hintIpad');
    else hint.textContent = t('device.hintDesktop');
  }

  configureArenaForStage(currentStageIdx);
  if (document.getElementById('metricFPSNote')) {
    const modeLabel = devMode === 'phone' ? t('device.phoneShort') : (devMode === 'ipad' ? t('device.ipadShort') : t('device.desktopShort'));
    document.getElementById('metricFPSNote').textContent = `${modeLabel} | ${measuredFPS} Hz`;
  }
  if (document.body.dataset.view === 'viewReport') {
    requestAnimationFrame(drawAllVisualCharts);
  }
  if (!silent) {
    const label = devMode === 'phone' ? t('device.phoneLabel') : (devMode === 'ipad' ? t('device.ipadLabel') : t('device.desktopLabel'));
    showToast(t('device.switchedToast', { label }));
  }
}

function updateProfileSummaryText() {
  const ageEl = document.getElementById('inputAge');
  const genderEl = document.getElementById('selectGender');
  const summaryEl = document.getElementById('profileSummaryText');
  if (!summaryEl || !ageEl || !genderEl) return;
  if (ageEl.value && genderEl.value) {
    summaryEl.textContent = t('profile.summaryText', {
      pid: getOrCreateParticipantId(),
      age: Number(ageEl.value),
      gender: getGenderLabel(genderEl.value)
    });
  }
}

window.refreshLocalizedUI = function refreshLocalizedUI() {
  updateFPSBadge();
  updateProfileSummaryText();
  refreshSetup();
  configureArenaForStage(currentStageIdx);
  updateSessionLabel();
  if (phase === 'intro' && !document.getElementById('stageModal').classList.contains('hidden')) {
    populateStageIntroModal(currentStageIdx);
  }
  if (phase === 'paused' && !document.getElementById('pauseModal').classList.contains('hidden')) {
    document.getElementById('pauseMessage').textContent = currentStageIdx === 3 ? t('pause.descMemory') : t('pause.descOther');
  }
  if (resultDecisionPending && !document.getElementById('overwriteModal').classList.contains('hidden')) {
    showResultDecision();
  }
  if (document.body.dataset.view === 'viewGame') {
    const tr = stageTrials[currentTrialIdx];
    document.getElementById('totalProgress').textContent = singleStageIdx !== null
      ? t('game.progressSingle', { num: currentStageIdx + 1 })
      : t('game.progressFull', { num: currentStageIdx + 1 });
    if (tr) {
      document.getElementById('gameTrialCounter').textContent = t('game.trialCounter', {
        cur: Math.min(currentTrialIdx + 1, stageTrials.length),
        total: stageTrials.length
      });
      if (tr.isFirstItem) document.getElementById('gameInstructionText').textContent = t('game.warmupInstr');
    }
  }
  renderHistory();
  renderReportMetrics();
};

// =========================================================================
// Event Listeners Binding on DOMContentLoaded
// =========================================================================
window.addEventListener('DOMContentLoaded', () => {
  // Language switcher bindings
  document.querySelectorAll('.lang-btn[data-lang]').forEach(btn => {
    btn.addEventListener('click', () => setLang(btn.dataset.lang));
  });
  applyI18nToDOM();

  bindTrajectoryTooltip();

  document.querySelectorAll('[data-viz-stage]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeVizStageFilter = btn.dataset.vizStage;
      syncVizFilterTabsUI();
      drawAllVisualCharts();
      renderDistributionTablesBelow();
    });
  });

  document.getElementById('btnPreviewDemoCharts')?.addEventListener('click', generateDemoSyntheticSession);
  document.getElementById('btnExportTrialsCSV')?.addEventListener('click', exportTrialByTrialCSV);
  document.getElementById('btnDownloadChartPNG')?.addEventListener('click', downloadPersonalizedChartPNG);

  // Post-game feedback box (modal & inline) event bindings
  document.querySelectorAll('[data-fb-scope][data-fb-field] button[data-val]').forEach(btn => {
    btn.addEventListener('click', () => {
      const group = btn.closest('[data-fb-field]');
      if (!group) return;
      const field = group.dataset.fbField;
      const val = btn.dataset.val;
      feedbackDraft[field] = String(feedbackDraft[field] ?? '') === val ? (field === 'rating' ? null : '') : val;
      syncFeedbackControlsUI();
    });
  });
  ['fbModalComment', 'fbInlineComment'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      feedbackDraft.comment = e.target.value;
      syncFeedbackControlsUI();
    });
  });
  document.getElementById('btnSubmitModalFeedback')?.addEventListener('click', submitModalFeedback);
  document.getElementById('btnSkipModalFeedback')?.addEventListener('click', skipModalFeedback);
  document.getElementById('btnSubmitInlineFeedback')?.addEventListener('click', submitInlineFeedback);
  document.getElementById('btnFbInlineEdit')?.addEventListener('click', () => {
    document.getElementById('fbInlineDoneBanner')?.classList.add('hidden');
    document.getElementById('fbInlineFormWrap')?.classList.remove('hidden');
    document.getElementById('fbInlineComment')?.focus();
  });

  ['pointerdown', 'keydown'].forEach(evt => {
    window.addEventListener(evt, () => initAudio(), { once: true, passive: true });
  });

  // Hidden internal test trigger: tap top-right corner 5 times
  let secretTapCount = 0;
  let secretTapTimer = null;
  function openInternalTestPanel() {
    secretTapCount = 0;
    clearTimeout(secretTapTimer);
    if (['waiting', 'active', 'feedback'].includes(phase)) pauseGame('manual');
    document.getElementById('internalTestModal').classList.remove('hidden');
    document.getElementById('selectMode').focus();
  }
  document.getElementById('secretCornerTrigger')?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    initAudio();
    secretTapCount++;
    clearTimeout(secretTapTimer);
    if (secretTapCount >= 5) {
      openInternalTestPanel();
    } else {
      secretTapTimer = setTimeout(() => { secretTapCount = 0; }, 2500);
    }
  });

  document.getElementById('btnNavHome').addEventListener('click', goHome);
  document.getElementById('btnNavReport').addEventListener('click', () => {
    if (['waiting', 'active', 'feedback'].includes(phase)) { pauseGame(); showToast(t('report.toastPaused')); return; }
    if (['intro', 'paused'].includes(phase)) { showToast(t('report.toastFinishFirst')); return; }
    if (!document.getElementById('overwriteModal').classList.contains('hidden')) hideOverwriteModal();
    renderReportMetrics(); showView('viewReport');
  });

  function checkAndSubmitProfileGate() {
    const ageEl = document.getElementById('inputAge');
    const genderEl = document.getElementById('selectGender');
    const ageNum = Number(ageEl.value);
    const genderVal = genderEl.value;

    if (ageEl.value.trim() === '' || !ageEl.checkValidity() || !Number.isFinite(ageNum) || ageNum < 1 || ageNum > 120) {
      showToast(t('profile.toastInvalidAge'));
      ageEl.focus();
      return false;
    }
    if (!genderVal) {
      showToast(t('profile.toastInvalidGender'));
      genderEl.focus();
      return false;
    }

    initAudio();
    updateProfileSummaryText();
    document.getElementById('profileGateWrap').classList.add('hidden');
    const lobby = document.getElementById('homeLobbyContent');
    lobby.classList.remove('hidden');
    lobby.classList.add('flex');
    const headerNav = document.getElementById('headerNavActions');
    headerNav.classList.remove('hidden');
    headerNav.classList.add('flex');
    showToast(t('profile.toastRegistered'));
    document.getElementById('btnStartFullGame').focus();
    return true;
  }

  document.getElementById('btnProfileNext').addEventListener('click', checkAndSubmitProfileGate);
  ['inputAge', 'selectGender'].forEach(id => {
    document.getElementById(id).addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); checkAndSubmitProfileGate(); }
    });
  });
  document.getElementById('btnEditProfile').addEventListener('click', () => {
    const lobby = document.getElementById('homeLobbyContent');
    lobby.classList.add('hidden');
    lobby.classList.remove('flex');
    document.getElementById('profileGateWrap').classList.remove('hidden');
    document.getElementById('inputAge').focus();
  });

  document.getElementById('btnStartFullGame').addEventListener('click', () => {
    const modeSel = document.getElementById('selectMode');
    const roundSel = document.getElementById('selectStageRounds');
    if (modeSel) modeSel.value = 'research';
    if (roundSel) roundSel.value = 'research';
    refreshSetup();
    startSession(false, null);
  });
  document.getElementById('btnPractice').addEventListener('click', () => startSession(true, null, 'quick'));
  document.getElementById('btnReplayPractice')?.addEventListener('click', () => startSession(true, null, 'quick'));
  document.getElementById('btnPlayAgain').addEventListener('click', () => {
    if (resultDecisionPending) resolveSingleStageResult('keep', true);
    if (dataSource === 'practice') {
      startSession(false, null, 'research');
      return;
    }
    const replayStage = sessionMeta.run_type === 'single_stage' && sessionMeta.stage_index != null && Number.isInteger(Number(sessionMeta.stage_index)) ? Number(sessionMeta.stage_index) : null;
    startSession(false, replayStage, sessionMeta.mode || 'research');
  });
  document.getElementById('btnCloseInternalTest').addEventListener('click', () => {
    document.getElementById('internalTestModal').classList.add('hidden');
  });

  function ensureProfileForInternalTest() {
    const ageEl = document.getElementById('inputAge');
    const genderEl = document.getElementById('selectGender');
    if (!ageEl.value || !Number.isFinite(Number(ageEl.value)) || Number(ageEl.value) < 1) ageEl.value = '23';
    if (!genderEl.value) genderEl.value = 'other';
    updateProfileSummaryText();
    document.getElementById('profileGateWrap').classList.add('hidden');
    const lobby = document.getElementById('homeLobbyContent');
    lobby.classList.remove('hidden'); lobby.classList.add('flex');
    const headerNav = document.getElementById('headerNavActions');
    headerNav.classList.remove('hidden'); headerNav.classList.add('flex');
  }

  document.getElementById('btnStartTestFull').addEventListener('click', () => {
    ensureProfileForInternalTest();
    const chosenTestMode = document.getElementById('selectMode').value || 'research';
    document.getElementById('internalTestModal').classList.add('hidden');
    startSession(false, null, chosenTestMode);
  });
  document.querySelectorAll('[data-stage-choice]').forEach(btn => {
    btn.addEventListener('click', () => {
      ensureProfileForInternalTest();
      const chosenTestMode = document.getElementById('selectStageRounds')?.value || document.getElementById('selectMode').value || 'research';
      document.getElementById('internalTestModal').classList.add('hidden');
      startSession(false, Number(btn.dataset.stageChoice), chosenTestMode);
    });
  });

  document.getElementById('btnResolveResult').addEventListener('click', showResultDecision);
  document.getElementById('btnOverwriteRecent').addEventListener('click', () => resolveSingleStageResult('recent'));
  document.getElementById('btnOverwriteSameStage').addEventListener('click', () => resolveSingleStageResult('same_stage'));
  document.getElementById('btnKeepBoth').addEventListener('click', () => resolveSingleStageResult('keep'));
  document.getElementById('btnDecideLater').addEventListener('click', () => { hideOverwriteModal(); showToast(t('overwrite.laterToast')); });
  document.getElementById('btnDiscardResult').addEventListener('click', () => resolveSingleStageResult('discard'));
  document.getElementById('btnPause').addEventListener('click', () => pauseGame('manual'));
  document.getElementById('btnResume').addEventListener('click', resumeGame);
  document.getElementById('btnPauseHome').addEventListener('click', endSessionAndGoHome);
  document.getElementById('btnModalHome').addEventListener('click', goHome);
  document.getElementById('btnConfirmYes').addEventListener('click', () => {
    const fn = confirmYesHandler; hideConfirmDialog(); if (fn) fn();
  });
  document.getElementById('btnConfirmNo').addEventListener('click', () => {
    hideConfirmDialog();
    if (!document.getElementById('pauseModal').classList.contains('hidden')) document.getElementById('btnResume').focus();
    else if (!document.getElementById('stageModal').classList.contains('hidden')) document.getElementById('btnModalStartStage').focus();
  });

  document.getElementById('btnClearHistory').addEventListener('click', () => {
    if (!historyEntries.length) { showToast(t('history.clearEmptyToast')); return; }
    showConfirmDialog(
      t('history.clearConfirmTitle'),
      t('history.clearConfirmMsg'),
      () => {
        historyEntries = [];
        try { localStorage.removeItem('dimsum_history_v3'); } catch {}
        renderHistory();
        showToast(t('history.clearedToast'));
      },
      t('history.clearConfirmYes'),
      t('history.clearConfirmNo')
    );
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame('hidden'); });
  window.addEventListener('blur', () => pauseGame('window_blur'));
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    if (Math.abs(w - lastViewportWidth) > 80) {
      lastViewportWidth = w;
      pauseGame('resize');
    }
    if (document.body.dataset.view === 'viewReport') {
      requestAnimationFrame(drawAllVisualCharts);
    }
  });
  window.addEventListener('pagehide', () => { pauseGame('pagehide'); flushPendingCloudUploadOnExit(); });
  loadHistory();

  document.getElementById('btnModalStartStage').addEventListener('click', () => {
    initAudio();
    document.getElementById('stageModal').classList.add('hidden');
    configureArenaForStage(currentStageIdx);
    runNextTrial();
  });

  document.getElementById('btnDevPhone').addEventListener('click', () => applyDeviceMode('phone'));
  document.getElementById('btnDevIpad').addEventListener('click', () => applyDeviceMode('ipad'));
  document.getElementById('btnDevDesktop').addEventListener('click', () => applyDeviceMode('desktop'));
  document.getElementById('btnHomePhone').addEventListener('click', () => applyDeviceMode('phone'));
  document.getElementById('btnHomeIpad').addEventListener('click', () => applyDeviceMode('ipad'));
  document.getElementById('btnHomeDesktop').addEventListener('click', () => applyDeviceMode('desktop'));

  const w = window.innerWidth;
  if (w < 600) applyDeviceMode('phone', true);
  else if (w <= 1080 || ('ontouchstart' in window)) applyDeviceMode('ipad', true);
  else applyDeviceMode('desktop', true);

  document.getElementById('stimulusArena').addEventListener('pointerdown', (e) => {
    if (!['waiting', 'active'].includes(phase) || e.button !== 0 || e.isPrimary === false) return;
    if (currentStageIdx === 0 || currentStageIdx === 2) {
      e.preventDefault();
      handleUserResponse('single', e.timeStamp, e.pointerType || 'pointer');
    }
  });

  document.getElementById('btnTapSingle').addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.isPrimary === false) return;
    e.preventDefault();
    handleUserResponse('single', e.timeStamp, e.pointerType || 'pointer');
  });
  document.getElementById('btnTapLeft').addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.isPrimary === false) return;
    e.preventDefault();
    handleUserResponse('left', e.timeStamp, e.pointerType || 'pointer');
  });
  document.getElementById('btnTapRight').addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.isPrimary === false) return;
    e.preventDefault();
    handleUserResponse('right', e.timeStamp, e.pointerType || 'pointer');
  });

  window.addEventListener('keydown', (e) => {
    const confirmOpen = !document.getElementById('confirmModal').classList.contains('hidden');
    const overwriteOpen = !document.getElementById('overwriteModal').classList.contains('hidden');
    const internalOpen = !document.getElementById('internalTestModal').classList.contains('hidden');
    const fbOpen = !document.getElementById('postGameFeedbackModal').classList.contains('hidden');
    if (e.key === 'Escape' && confirmOpen) { e.preventDefault(); document.getElementById('btnConfirmNo').click(); return; }
    if (e.key === 'Escape' && fbOpen) { e.preventDefault(); skipModalFeedback(); return; }
    if (e.key === 'Escape' && overwriteOpen) { e.preventDefault(); hideOverwriteModal(); return; }
    if (e.key === 'Escape' && internalOpen) { e.preventDefault(); document.getElementById('internalTestModal').classList.add('hidden'); return; }
    if (e.repeat || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === 'Escape') { if (phase === 'paused') resumeGame(); else pauseGame('escape'); return; }
    if (!['active', 'waiting'].includes(phase)) return;
    const action = e.code === 'Space' ? 'single' : ['KeyF', 'ArrowLeft'].includes(e.code) ? 'left' : ['KeyJ', 'ArrowRight'].includes(e.code) ? 'right' : null;
    if (action) { e.preventDefault(); heldKeys.add(e.code); handleUserResponse(action, e.timeStamp, 'keyboard'); }
  });
  ['btnTapSingle', 'btnTapLeft', 'btnTapRight'].forEach((id, i) => document.getElementById(id).addEventListener('click', e => {
    if (e.detail === 0 && !heldKeys.size) handleUserResponse(['single', 'left', 'right'][i], e.timeStamp, 'assistive_click');
  }));

  window.addEventListener('keyup', e => heldKeys.delete(e.code));

  document.getElementById('btnUploadCloud')?.addEventListener('click', () => {
    if (dataSource === 'empty' || practiceMode || dataSource === 'demo') return;
    uploadResultToGoogleSheet();
  });

  document.getElementById('btnExportFeaturesCSV').addEventListener('click', exportFeaturesCSV);

  const modeSel = document.getElementById('selectMode'), roundSel = document.getElementById('selectStageRounds');
  if (roundSel) { roundSel.innerHTML = modeSel.innerHTML; roundSel.value = modeSel.value; }
  modeSel.addEventListener('change', () => syncStageRounds('mode'));
  if (roundSel) roundSel.addEventListener('change', () => syncStageRounds('rounds'));
  document.getElementById('selectPace').addEventListener('change', refreshSetup);
  refreshSetup();
  renderReportMetrics(); showView('viewHome'); document.getElementById('inputAge').focus();
});

// Focus trap inside active modals
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const modal = ['postGameFeedbackModal', 'internalTestModal', 'overwriteModal', 'confirmModal', 'pauseModal', 'stageModal']
    .map(id => document.getElementById(id))
    .find(el => el && !el.classList.contains('hidden'));
  if (!modal) return;
  const items = [...modal.querySelectorAll('button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled])')];
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
