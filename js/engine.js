// =========================================================================
// 7. Game Engine — Seeded RNG, Trial Generator, Runner, Input & Modals
// =========================================================================
function seededRandom() {
  let x = rngState += 0x6D2B79F5;
  x = Math.imul(x ^ x >>> 15, x | 1);
  x ^= x + Math.imul(x ^ x >>> 7, x | 61);
  return ((x ^ x >>> 14) >>> 0) / 4294967296;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(seededRandom() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function clearTimers() {
  runToken++;
  clearTimeout(stimulusHideTimer);
  cancelAnimationFrame(rafId);
  clearTimeout(feedbackTimer);
  if (activeTimeoutId) clearTimeout(activeTimeoutId);
  if (isiTimeoutId) clearTimeout(isiTimeoutId);
  activeTimeoutId = null;
  isiTimeoutId = null;
}

function setResponseButtonsDisabled(disabled) {
  ['btnTapSingle', 'btnTapLeft', 'btnTapRight'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.disabled = !!disabled;
  });
}

function buildStageTrials(stage) {
  const mode = practiceMode ? 'quick' : (sessionMeta.mode || 'research');
  gameConfig.mode = mode;
  gameConfig.counts = practiceMode ? { ...MODE_COUNTS.quick } : { ...(MODE_COUNTS[mode] || MODE_COUNTS.research) };
  const n = gameConfig.counts['s' + stage], list = [];
  let classes = stage === 1 ? shuffle(Array.from({ length: n }, (_, i) => i % 2 === 0))
              : stage === 2 ? shuffle(Array.from({ length: n }, (_, i) => i < Math.round(n * .3)))
              : stage === 3 ? shuffle(Array.from({ length: n - 1 }, (_, i) => i < Math.round((n - 1) * .3))) : [];
  const pool = ['itemTeapot', 'itemBun', 'itemSiuMai', 'itemTart'];
  let prev = pool[Math.floor(seededRandom() * 4)];
  for (let i = 0; i < n; i++) {
    let stim = 'steamer', expected = 'single';
    if (stage === 1) { stim = classes[i] ? 'blueCup' : 'orangeHarGow'; expected = classes[i] ? 'left' : 'right'; }
    if (stage === 2) { stim = classes[i] ? 'redNoGo' : 'greenGo'; expected = classes[i] ? 'none' : 'single'; }
    if (stage === 3) {
      if (i === 0) { stim = prev; expected = 'none'; }
      else {
        const others = pool.filter(x => x !== prev);
        stim = classes[i - 1] ? prev : others[Math.floor(seededRandom() * 3)];
        expected = stim === prev ? 'left' : 'right';
        prev = stim;
      }
    }
    const baseIsi = stage === 2
      ? (GNG_REFOCUS_BUFFER.baseIsiMinMs + Math.floor(seededRandom() * GNG_REFOCUS_BUFFER.baseIsiSpanMs))
      : (currentPace().isiMin + Math.floor(seededRandom() * currentPace().isiSpan));
    list.push({
      stage: STAGE_KEYS[stage],
      trialNum: i + 1,
      stimType: stim,
      expectedAction: expected,
      isiMs: baseIsi,
      maxDurMs: stage === 2 ? 1500 : 2000,
      offsetX: 0,
      offsetY: 0,
      isFirstItem: stage === 3 && i === 0
    });
  }
  return list;
}

function populateStageIntroModal(stageIdx) {
  const badge = document.getElementById('modalBadge');
  const title = document.getElementById('modalTitle');
  const iconArea = document.getElementById('modalIconArea');
  const desc = document.getElementById('modalDesc');
  if (!badge || !title || !iconArea || !desc) return;

  title.textContent = t('stage.modalTitle', { num: stageIdx + 1, title: getStageTitle(stageIdx) });
  if (stageIdx === 0) {
    iconArea.innerHTML = SVG_ICONS.steamer;
  } else if (stageIdx === 1) {
    iconArea.innerHTML = `<div class="flex gap-3">${SVG_ICONS.blueCup}${SVG_ICONS.orangeHarGow}</div>`;
  } else if (stageIdx === 2) {
    iconArea.innerHTML = `<div class="flex gap-3">${SVG_ICONS.greenGo}${SVG_ICONS.redNoGo}</div>`;
  } else if (stageIdx === 3) {
    iconArea.innerHTML = `<div class="flex gap-3">${SVG_ICONS.itemTeapot}${SVG_ICONS.itemBun}</div>`;
  }
  desc.innerHTML = t(`stage.intro.${stageIdx}`);

  const introPrefix = singleStageIdx !== null
    ? t('stage.badge.single')
    : stageIdx === 0 ? t('stage.badge.first') : t('stage.badge.next');
  badge.textContent = t('stage.badge.full', {
    practice: practiceMode ? t('stage.badge.practicePrefix') : '',
    prefix: introPrefix,
    num: stageIdx + 1,
    count: stageTrials.length
  });
}

function openStageIntroModal(stageIdx) {
  clearTimers(); trialActive = false; phase = 'intro';
  currentStageIdx = stageIdx;
  lastStage2Outcome = null;
  stageTrials = buildStageTrials(stageIdx);
  currentTrialIdx = 0;
  setResponseButtonsDisabled(false);

  populateStageIntroModal(stageIdx);
  document.getElementById('stageModal').classList.remove('hidden');
  document.getElementById('btnModalStartStage').focus();
}

function configureArenaForStage(stageIdx) {
  const badge = document.getElementById('gameStageBadge');
  const title = document.getElementById('gameStageTitle');
  const instr = document.getElementById('gameInstructionText');
  const singleCtrl = document.getElementById('controlsSingle');
  const dualCtrl = document.getElementById('controlsDual');
  const singleLbl = document.getElementById('singleBtnLabel');
  const leftLbl = document.getElementById('leftBtnLabel');
  const rightLbl = document.getElementById('rightBtnLabel');
  const isTouchUI = (currentDeviceMode === 'phone' || currentDeviceMode === 'ipad');

  badge.textContent = singleStageIdx !== null
    ? t('game.progressSingle', { num: stageIdx + 1 })
    : t('game.progressFull', { num: stageIdx + 1 });
  title.textContent = getStageTitle(stageIdx);

  if (stageIdx === 0) {
    instr.textContent = isTouchUI ? t('game.instr.0.touch') : t('game.instr.0.desk');
    if (singleLbl) singleLbl.textContent = isTouchUI ? t('game.btn.0.touch') : t('game.btn.0.desk');
    singleCtrl.classList.remove('hidden'); dualCtrl.classList.add('hidden');
  } else if (stageIdx === 1) {
    dualCtrl.classList.remove('stage4-dual');
    instr.textContent = isTouchUI ? t('game.instr.1.touch') : t('game.instr.1.desk');
    singleCtrl.classList.add('hidden'); dualCtrl.classList.remove('hidden');
    leftLbl.textContent = isTouchUI ? t('game.btnLeft.1.touch') : t('game.btnLeft.1.desk');
    rightLbl.textContent = isTouchUI ? t('game.btnRight.1.touch') : t('game.btnRight.1.desk');
  } else if (stageIdx === 2) {
    dualCtrl.classList.remove('stage4-dual');
    instr.textContent = t('game.instr.2');
    if (singleLbl) singleLbl.textContent = isTouchUI ? t('game.btn.2.touch') : t('game.btn.2.desk');
    singleCtrl.classList.remove('hidden'); dualCtrl.classList.add('hidden');
  } else if (stageIdx === 3) {
    dualCtrl.classList.add('stage4-dual');
    instr.textContent = isTouchUI ? t('game.instr.3.touch') : t('game.instr.3.desk');
    singleCtrl.classList.add('hidden'); dualCtrl.classList.remove('hidden');
    leftLbl.textContent = isTouchUI ? t('game.btnLeft.3.touch') : t('game.btnLeft.3.desk');
    rightLbl.textContent = isTouchUI ? t('game.btnRight.3.touch') : t('game.btnRight.3.desk');
  }
}

function runNextTrial() {
  clearTimers(); trialActive = false; pendingResponse = null;
  if (currentTrialIdx >= stageTrials.length) {
    setResponseButtonsDisabled(false);
    if (singleStageIdx !== null) { finishAllStagesAndAnalyze(); return; }
    if (currentStageIdx < 3) openStageIntroModal(currentStageIdx + 1); else finishAllStagesAndAnalyze();
    return;
  }
  phase = 'waiting';
  document.getElementById('totalProgress').textContent = singleStageIdx !== null
    ? t('game.progressSingle', { num: currentStageIdx + 1 })
    : t('game.progressFull', { num: currentStageIdx + 1 });
  const tr = stageTrials[currentTrialIdx];
  document.getElementById('gameTrialCounter').textContent = t('game.trialCounter', { cur: currentTrialIdx + 1, total: stageTrials.length });

  if (tr.isFirstItem) {
    setResponseButtonsDisabled(true);
    document.getElementById('gameInstructionText').textContent = t('game.warmupInstr');
  } else {
    setResponseButtonsDisabled(false);
    configureArenaForStage(currentStageIdx);
  }

  const fix = document.getElementById('fixationCross'), box = document.getElementById('stimulusContainer'), refocusEl = document.getElementById('refocusHint');
  box.classList.add('hidden'); document.getElementById('feedbackOverlay').classList.add('hidden'); fix.classList.remove('hidden');

  let extraBufferMs = 0;
  let refocusReason = currentStageIdx === 2 ? 'base_gng' : 'standard';
  if (currentStageIdx === 2 && currentTrialIdx > 0) {
    if (lastStage2Outcome === 'error') {
      extraBufferMs = GNG_REFOCUS_BUFFER.postErrorBonusMs;
      refocusReason = 'post_error';
    } else if (lastStage2Outcome === 'nogo_correct') {
      extraBufferMs = GNG_REFOCUS_BUFFER.postNoGoBonusMs;
      refocusReason = 'post_nogo';
    }
  }
  tr.effectiveIsiMs = tr.isiMs + extraBufferMs;
  tr.refocusBufferMs = extraBufferMs;
  tr.refocusReason = refocusReason;

  if (refocusEl) {
    if (currentStageIdx === 2 && extraBufferMs > 0) {
      refocusEl.textContent = refocusReason === 'post_error' ? t('game.refocusError') : t('game.refocusNoGo');
      refocusEl.classList.remove('hidden');
    } else {
      refocusEl.classList.add('hidden');
    }
  }

  const token = runToken;
  const begin = () => {
    if (token !== runToken || document.hidden) return;
    if (heldKeys.size) { isiTimeoutId = setTimeout(begin, 50); return; }
    rafId = requestAnimationFrame(frameTs => {
      if (token !== runToken || document.hidden) return;
      fix.classList.add('hidden');
      if (refocusEl) refocusEl.classList.add('hidden');
      box.innerHTML = SVG_ICONS[tr.stimType] || SVG_ICONS.steamer; box.style.transform = 'none'; box.classList.remove('hidden');
      stimulusOnsetTime = performance.now(); trialOnsetRaf = frameTs; trialActive = true; phase = 'active';
      if (currentStageIdx >= 2 && !tr.isFirstItem) stimulusHideTimer = setTimeout(() => box.classList.add('hidden'), 500);
      activeTimeoutId = setTimeout(handleTrialTimeout, tr.maxDurMs);
    });
  };
  isiTimeoutId = setTimeout(begin, tr.effectiveIsiMs);
}

function makeTrialRow(tr, response, invalid = false, reason = '') {
  const minRT = currentStageIdx === 3 ? 200 : 150;
  const correct = response ? response.action === tr.expectedAction && response.rt >= minRT : tr.expectedAction === 'none';
  return {
    subject_id: sessionMeta.subject_id,
    age: sessionMeta.age,
    gender: sessionMeta.gender ?? null,
    session_id: sessionMeta.id,
    device: currentDeviceMode,
    mode: gameConfig.mode,
    pace: sessionMeta.pace,
    response_window_policy: sessionMeta.response_window_policy,
    source: practiceMode ? 'practice' : 'measured',
    run_type: sessionMeta.run_type || 'full_sequence',
    stage_label: sessionMeta.stage_label || null,
    version: VERSION,
    sound_enabled: true,
    is_first: !!tr.isFirstItem,
    fps: measuredFPS,
    stage: tr.stage,
    stage_attempt: stageAttempt,
    trial_num: tr.trialNum,
    stimulus: tr.stimType,
    expected: tr.expectedAction,
    actual: response ? response.action : 'timeout',
    rt_ms: response ? +response.rt.toFixed(2) : null,
    correct: invalid ? null : Number(correct),
    error_type: invalid ? reason : tr.isFirstItem ? 'Warmup' : response
      ? (tr.expectedAction === 'none' ? 'Commission_Error' : response.rt < minRT ? 'Anticipatory' : correct ? 'None' : 'Choice_Mismatch')
      : (correct ? 'None_CorrectInhibition' : 'Omission_Timeout'),
    technical_invalid: invalid,
    excluded: false,
    onset_ms: +stimulusOnsetTime.toFixed(2),
    onset_raf_ms: Number.isFinite(trialOnsetRaf) ? +trialOnsetRaf.toFixed(2) : null,
    deadline_ms: +(stimulusOnsetTime + tr.maxDurMs).toFixed(2),
    response_received_ms: response ? +response.received.toFixed(2) : null,
    response_event_ms: response && Number.isFinite(response.event) ? +response.event.toFixed(2) : null,
    event_processing_delay_ms: response && Number.isFinite(response.event) && response.event >= 0 && response.event <= response.received ? +(response.received - response.event).toFixed(2) : null,
    timing_basis: 'performance_now_handler_minus_DOM_update',
    input_type: response ? response.input : null,
    max_duration_ms: tr.maxDurMs,
    isi_ms: tr.effectiveIsiMs ?? tr.isiMs,
    refocus_buffer_ms: tr.refocusBufferMs ?? 0,
    refocus_reason: tr.refocusReason ?? 'standard'
  };
}

function closeTrial() {
  if (!trialActive || phase !== 'active') return;
  const tr = stageTrials[currentTrialIdx], r = makeTrialRow(tr, pendingResponse);
  trialActive = false; clearTimers(); allRecordedTrials.push(r);
  if (currentStageIdx === 2) {
    if (!r.correct) lastStage2Outcome = 'error';
    else if (tr.expectedAction === 'none') lastStage2Outcome = 'nogo_correct';
    else lastStage2Outcome = 'go_correct';
  }
  showBriefFeedback(!!r.correct, r.rt_ms, r.error_type);
}

function handleUserResponse(actionType, eventTimeStamp, inputType = 'unknown') {
  const currentTrial = stageTrials[currentTrialIdx];
  if (currentTrial && currentTrial.isFirstItem) return;
  if (phase === 'waiting') {
    earlyTaps++;
    auditEvents.push({ type: 'early_input', at: performance.now(), stage: currentStageIdx, trial: currentTrialIdx + 1, input: inputType });
    document.getElementById('gameLastRT').textContent = t('game.earlyTap', { count: earlyTaps });
    if (practiceMode || gameConfig.mode !== 'research') showToast(t('game.earlyTapToast'));
    return;
  }
  if (!trialActive || phase !== 'active' || pendingResponse) return;
  const dual = currentStageIdx === 1 || currentStageIdx === 3;
  if (dual ? !['left', 'right'].includes(actionType) : actionType !== 'single') return;
  const tr = stageTrials[currentTrialIdx], now = performance.now();
  if (tr.isFirstItem) return;
  if (now >= stimulusOnsetTime + tr.maxDurMs) { auditEvents.push({ type: 'late_input', at: now }); closeTrial(); return; }
  if (sessionMeta.input_type && sessionMeta.input_type !== inputType) {
    auditEvents.push({ type: 'input_modality_switch', from: sessionMeta.input_type, to: inputType, stage: currentStageIdx, trial: currentTrialIdx + 1, at: now });
  }
  if (!sessionMeta.input_type) sessionMeta.input_type = inputType;
  pendingResponse = { action: actionType, rt: now - stimulusOnsetTime, received: now, event: Number.isFinite(eventTimeStamp) ? eventTimeStamp : null, input: inputType };
  closeTrial();
}

function handleTrialTimeout() { closeTrial(); }

function showBriefFeedback(isCorrect, rtMs, errorType) {
  phase = 'feedback';
  const stimBox = document.getElementById('stimulusContainer');
  const fb = document.getElementById('feedbackOverlay');
  stimBox.classList.add('hidden');
  fb.classList.remove('hidden');

  if (errorType === 'Commission_Error') {
    fb.innerHTML = `<div class="text-rose-400 font-black text-lg">${t('fb.commission')}</div>`;
  } else if (errorType === 'Anticipatory') {
    fb.innerHTML = `<div class="text-amber-400 font-black text-lg">${t('fb.anticipatory', { ms: fmtNumber(rtMs), min: currentStageIdx === 3 ? 200 : 150 })}</div>`;
  } else if (isCorrect) {
    fb.innerHTML = `<div class="text-emerald-400 font-black text-lg">${rtMs ? t('fb.correctRT', { ms: fmtNumber(rtMs) }) : t('fb.correctInhibit')}</div>`;
  } else {
    fb.innerHTML = `<div class="text-rose-400 font-black text-lg">${t('fb.wrong')}</div>`;
  }

  document.getElementById('gameLastRT').textContent = Number.isFinite(rtMs)
    ? t('game.lastRT', { ms: fmtNumber(rtMs) })
    : errorType === 'Warmup' ? t('game.lastRTWarmup')
    : isCorrect ? t('game.lastRTInhibit') : t('game.lastRTTimeout');
  playTone(isCorrect ? 660 : 220, 80);
  if (errorType === 'Warmup') fb.innerHTML = `<div class="text-amber-300 font-bold">${t('fb.warmup')}</div>`;
  currentTrialIdx++;
  document.getElementById('gameProgressBar').style.width = `${currentTrialIdx / stageTrials.length * 100}%`;
  feedbackTimer = setTimeout(runNextTrial, currentPace().feedback);
}

function stopGame() {
  clearTimers(); trialActive = false; phase = 'idle'; heldKeys.clear(); pendingResponse = null;
  feedbackModalOpen = false;
  setResponseButtonsDisabled(false);
  ['stageModal', 'pauseModal', 'confirmModal', 'overwriteModal', 'internalTestModal', 'postGameFeedbackModal', 'stimulusContainer', 'feedbackOverlay', 'refocusHint']
    .forEach(id => document.getElementById(id)?.classList.add('hidden'));
  document.getElementById('fixationCross').classList.remove('hidden');
  confirmYesHandler = null;
}

function showConfirmDialog(title, message, onYes, yesLabel = t('confirm.yesBtn'), noLabel = t('confirm.noBtn')) {
  confirmYesHandler = onYes;
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  document.getElementById('btnConfirmYes').textContent = yesLabel;
  document.getElementById('btnConfirmNo').textContent = noLabel;
  document.getElementById('confirmModal').classList.remove('hidden');
  document.getElementById('btnConfirmNo').focus();
}

function hideConfirmDialog() {
  document.getElementById('confirmModal').classList.add('hidden');
  confirmYesHandler = null;
}

function endSessionAndGoHome() {
  if (resultDecisionPending) resolveSingleStageResult('keep', true);
  flushPendingCloudUploadOnExit();
  const wasRunning = ['intro', 'waiting', 'active', 'feedback', 'paused'].includes(phase);
  if (wasRunning) auditEvents.push({ type: 'session_abandoned', phase, stage: currentStageIdx, trial: currentTrialIdx + 1, at: performance.now() });
  stopGame(); renderHistory(); showView('viewHome');
  document.getElementById('btnStartFullGame').focus();
  if (wasRunning) showToast(t('confirm.endedToast'));
}

function goHome() {
  if (['waiting', 'active', 'feedback'].includes(phase)) pauseGame('manual');
  if (['intro', 'waiting', 'active', 'feedback', 'paused'].includes(phase)) {
    showConfirmDialog(t('confirm.defaultTitle'), t('confirm.endMsg'), endSessionAndGoHome);
    return;
  }
  endSessionAndGoHome();
}

function startSession(practice, stageIdx = null, overrideMode = null) {
  const ageEl = document.getElementById('inputAge');
  const genderEl = document.getElementById('selectGender');
  const nameVal = getOrCreateParticipantId();
  const ageNum = Number(ageEl.value);
  const genderVal = genderEl.value;

  if (ageEl.value.trim() === '' || !ageEl.checkValidity() || !Number.isFinite(ageNum) || ageNum < 1 || ageNum > 120) {
    showView('viewHome');
    showToast(t('profile.toastPlayInvalidAge'));
    ageEl.focus();
    return;
  }
  if (!genderVal) {
    showView('viewHome');
    showToast(t('profile.toastPlayInvalidGender'));
    genderEl.focus();
    return;
  }

  const bad = [...document.querySelectorAll('[data-context]')].find(e => !e.checkValidity());
  if (bad) { showToast(t('profile.toastInvalidContext')); bad.focus(); return; }
  if (resultDecisionPending) resolveSingleStageResult('keep', true);
  flushPendingCloudUploadOnExit();
  clearPendingResult();
  stopGame(); initAudio(); practiceMode = practice; dataSource = 'empty';
  singleStageIdx = (typeof stageIdx === 'number' && stageIdx >= 0 && stageIdx <= 3 && !practice) ? stageIdx : null;
  const chosenMode = practice
    ? 'quick'
    : (overrideMode
        || (singleStageIdx !== null
            ? (document.getElementById('selectStageRounds')?.value || document.getElementById('selectMode').value || 'research')
            : 'research'));
  const stageCount = singleStageIdx !== null ? (MODE_COUNTS[chosenMode] || MODE_COUNTS.research)['s' + singleStageIdx] : null;
  computedMetrics = Object.fromEntries(METRIC_KEYS.map(k => [k, null]));
  computedDistributions = null;
  interruptions = 0; earlyTaps = 0; allRecordedTrials = []; auditEvents = []; stageAttempt = 1;
  lastStage2Outcome = null; sessionCloudUploaded = false; clearBiomarkers();
  sessionMeta = {
    id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
    subject_id: nameVal, gender: genderVal, age: ageNum, mode: chosenMode, stage_trials: stageCount,
    started: new Date().toISOString(),
    run_type: singleStageIdx !== null ? 'single_stage' : 'full_sequence',
    stage_index: singleStageIdx,
    stage_label: singleStageIdx !== null ? STAGE_NAMES_EXPORT_ZH[singleStageIdx] : null,
    stages_included: singleStageIdx !== null ? [singleStageIdx + 1] : [1, 2, 3, 4],
    result_saved: null, result_pending: false, result_decision: null,
    gng_refocus_policy: 'base_850_1250ms_postNoGo_+250ms_postError_+500ms',
    feedback_submitted: false,
    ui_language: getLang()
  };
  resetFeedbackDraft();
  sessionMeta.pace = 'relaxed'; sessionMeta.response_window_policy = 'response_terminated';
  sessionMeta.version = VERSION; sessionMeta.evidence_review_date = '2026-12-22'; sessionMeta.sound_enabled = soundEnabled;
  sessionMeta.screen_width = innerWidth; sessionMeta.screen_height = innerHeight; sessionMeta.device_pixel_ratio = devicePixelRatio;
  sessionMeta.timing_basis = 'performance_now_handler_minus_DOM_update'; sessionMeta.device = currentDeviceMode; sessionMeta.fps = measuredFPS;
  sessionMeta.context = readContext(); sessionMeta.seed = (crypto.getRandomValues(new Uint32Array(1))[0] || 1); rngState = sessionMeta.seed;
  sessionMeta.user_agent = navigator.userAgent; sessionMeta.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  updateSessionLabel();
  document.getElementById('gameLastRT').textContent = t('game.lastRTEmpty');
  document.getElementById('gameProgressBar').style.width = '0%';
  lastViewportWidth = window.innerWidth;
  showView('viewGame'); openStageIntroModal(singleStageIdx !== null ? singleStageIdx : 0);
}

function updateSessionLabel() {
  const el = document.getElementById('sessionLabel');
  if (!el) return;
  const stageCount = sessionMeta.stage_trials;
  el.textContent = practiceMode
    ? t('game.sessionPractice')
    : singleStageIdx !== null
    ? t('game.sessionSingle', { num: singleStageIdx + 1, count: stageCount })
    : t('game.sessionFormal');
}

function pauseGame(reason = 'manual') {
  if (!['waiting', 'active', 'feedback'].includes(phase)) return;
  const why = typeof reason === 'string' ? reason : 'manual';
  auditEvents.push({ type: 'pause', reason: why, phase, stage: currentStageIdx, trial: currentTrialIdx + 1, at: performance.now() });
  if (phase === 'active' && trialActive) allRecordedTrials.push(makeTrialRow(stageTrials[currentTrialIdx], pendingResponse, true, 'Interrupted_' + why));
  clearTimers(); trialActive = false; pendingResponse = null; phase = 'paused'; interruptions++; heldKeys.clear();
  document.getElementById('stimulusContainer').classList.add('hidden');
  document.getElementById('refocusHint')?.classList.add('hidden');
  document.getElementById('pauseMessage').textContent = currentStageIdx === 3 ? t('pause.descMemory') : t('pause.descOther');
  document.getElementById('pauseModal').classList.remove('hidden'); document.getElementById('btnResume').focus();
}

function resumeGame() {
  if (phase !== 'paused' || document.hidden) return;
  document.getElementById('pauseModal').classList.add('hidden');
  if (currentStageIdx === 3) {
    allRecordedTrials.filter(tr => tr.stage === 'Stage3_1Back').forEach(tr => { tr.excluded = true; tr.exclusion_reason = 'memory_block_restart'; });
    stageAttempt++;
    openStageIntroModal(3); return;
  }
  runNextTrial();
  document.getElementById(currentStageIdx === 1 || currentStageIdx === 3 ? 'btnTapLeft' : 'btnTapSingle').focus({ preventScroll: true });
}
