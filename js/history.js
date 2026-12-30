// =========================================================================
// 6. Local Session History & Single-Stage Overwrite Modal Logic
// =========================================================================
function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem('dimsum_history_v3') || '[]');
    historyEntries = Array.isArray(saved) ? saved.filter(x => x && x.meta && x.metrics && Array.isArray(x.trials)).slice(0, MAX_LOCAL_SESSIONS) : [];
  } catch { historyEntries = []; }
  renderHistory();
}

function makeHistoryEntry() {
  const dist = computedDistributions || computeDistributionsFromTrials(allRecordedTrials);
  return {
    meta: { ...sessionMeta, finished: new Date().toISOString(), device: currentDeviceMode, fps: measuredFPS, interruptions, earlyTaps },
    metrics: { ...computedMetrics },
    distributions: dist,
    biomarkers: biomarkerData(),
    audit: auditEvents.map(x => ({ ...x })),
    trials: allRecordedTrials.map(tr => ({ ...tr }))
  };
}

function writeHistory() {
  try {
    localStorage.setItem('dimsum_history_v3', JSON.stringify(historyEntries));
  } catch {
    try {
      historyEntries = historyEntries.slice(0, 12);
      localStorage.setItem('dimsum_history_v3', JSON.stringify(historyEntries));
    } catch {
      showToast(t('history.storageFullToast'));
    }
  }
  renderHistory();
}

function saveSession() {
  sessionMeta.result_saved = true; sessionMeta.result_pending = false; sessionMeta.result_decision = 'full_sequence';
  historyEntries.unshift(makeHistoryEntry());
  historyEntries = historyEntries.slice(0, MAX_LOCAL_SESSIONS);
  writeHistory();
}

function historyEntryLabel(entry) {
  const m = entry.meta || {};
  const isSingle = m.run_type === 'single_stage';
  const scope = isSingle ? t('history.scopeSingle', { num: Number(m.stage_index) + 1 }).replace(/^ · /, '') : t('history.scopeFull').replace(/^ · /, '');
  const when = m.finished ? new Date(m.finished).toLocaleString(getDateLocale()) : t('history.unknownTime');
  return `${m.subject_id || 'S001'} · ${scope} · ${getModeName(m.mode || '—')} · ${when}`;
}

function hideOverwriteModal() { document.getElementById('overwriteModal').classList.add('hidden'); }
function clearPendingResult() {
  resultDecisionPending = false;
  if (sessionMeta && typeof sessionMeta === 'object') sessionMeta.result_pending = false;
  hideOverwriteModal();
  const btn = document.getElementById('btnResolveResult'); if (btn) btn.classList.add('hidden');
}

function showResultDecision() {
  if (!resultDecisionPending) return;
  const stageIdx = Number(sessionMeta.stage_index);
  const stageNo = stageIdx + 1;
  const stageName = getStageName(stageIdx);
  const recentIndex = historyEntries.length ? 0 : -1;
  const sameStageIndex = historyEntries.findIndex(e => e.meta && e.meta.run_type === 'single_stage' && Number(e.meta.stage_index) === stageIdx);
  const recentText = recentIndex >= 0 ? historyEntryLabel(historyEntries[recentIndex]) : t('overwrite.noRecent');
  const sameText = sameStageIndex >= 0 ? historyEntryLabel(historyEntries[sameStageIndex]) : t('overwrite.noSame');
  document.getElementById('overwriteMessage').textContent = t('overwrite.msg', {
    num: stageNo, name: stageName, count: allRecordedTrials.length, recent: recentText, same: sameText
  });
  document.getElementById('btnOverwriteRecent').disabled = recentIndex < 0;
  document.getElementById('btnOverwriteSameStage').disabled = sameStageIndex < 0;
  document.getElementById('btnOverwriteSameStage').textContent = t('overwrite.btnSame', { num: stageNo });
  document.getElementById('overwriteModal').classList.remove('hidden');
  document.getElementById('btnKeepBoth').focus();
}

function resolveSingleStageResult(action, silent = false) {
  if (!resultDecisionPending) return;
  const stageIdx = Number(sessionMeta.stage_index);
  const recentIndex = historyEntries.length ? 0 : -1;
  const sameStageIndex = historyEntries.findIndex(e => e.meta && e.meta.run_type === 'single_stage' && Number(e.meta.stage_index) === stageIdx);
  if (action === 'discard') {
    sessionMeta.result_saved = false; sessionMeta.result_decision = 'discarded';
    clearPendingResult(); renderReportMetrics();
    if (!silent) showToast(t('overwrite.discardToast'));
    return;
  }
  let target = -1, mode = 'new';
  if (action === 'recent') { if (recentIndex < 0) return; target = recentIndex; mode = 'overwrite'; }
  else if (action === 'same_stage') { if (sameStageIndex < 0) return; target = sameStageIndex; mode = 'overwrite'; }
  else if (action !== 'keep') return;
  if (mode === 'overwrite') {
    const old = historyEntries[target];
    sessionMeta.replaces_session_id = old?.meta?.id || null;
    sessionMeta.replaces_run_label = old ? historyEntryLabel(old) : null;
    sessionMeta.result_decision = action === 'recent' ? 'overwrite_recent' : 'overwrite_same_stage';
  } else sessionMeta.result_decision = 'keep_as_new';
  sessionMeta.result_saved = true; sessionMeta.result_pending = false;
  const entry = makeHistoryEntry();
  if (mode === 'overwrite') { historyEntries.splice(target, 1); historyEntries.unshift(entry); }
  else historyEntries.unshift(entry);
  historyEntries = historyEntries.slice(0, MAX_LOCAL_SESSIONS);
  writeHistory();
  clearPendingResult();
  renderReportMetrics();
  uploadResultToGoogleSheet();
  if (!silent) {
    openPostGameFeedbackModal();
    showToast(mode === 'overwrite' ? t('overwrite.overwrittenToast') : t('overwrite.keptToast'));
  }
}

function renderHistory() {
  const list = document.getElementById('historyList');
  if (!list) return;
  list.replaceChildren();
  if (!historyEntries.length) {
    const p = document.createElement('p'); p.className = 'empty-history';
    p.textContent = t('history.empty');
    list.append(p); return;
  }
  historyEntries.forEach((entry, index) => {
    const row = document.createElement('div'); row.className = 'history-row';
    const info = document.createElement('div');
    const name = document.createElement('strong'); name.textContent = entry.meta.subject_id || 'S001';
    const isSingle = entry.meta.run_type === 'single_stage';
    const stageNo = isSingle ? Number(entry.meta.stage_index) + 1 : null;
    const scope = isSingle ? t('history.scopeSingle', { num: stageNo }) : t('history.scopeFull');
    const trialCnt = Array.isArray(entry.trials) ? t('history.trialCount', { count: entry.trials.length }) : '';
    const note = document.createElement('small');
    note.textContent = new Date(entry.meta.finished).toLocaleString(getDateLocale()) + ' · ' + getModeName(entry.meta.mode) + scope + trialCnt;
    info.append(name, note);

    let metricLabel = t('history.metric.default'), metricVal = entry.metrics.crt_median_ms;
    if (isSingle) {
      const keys = ['srt_median_ms','crt_median_ms','gng_median_ms','nback_median_ms'];
      const idx = Number(entry.meta.stage_index) || 0;
      metricLabel = t(`history.metric.${idx}`) || t('history.metric.default');
      metricVal = entry.metrics[keys[idx]];
    }
    const stat = document.createElement('span');
    stat.textContent = metricLabel + ' ' + (Number.isFinite(metricVal) ? fmtNumber(metricVal) + ' ms' : t('history.insufficient'));

    const button = document.createElement('button');
    button.type = 'button'; button.className = 'secondary'; button.textContent = t('history.viewBtn');
    button.setAttribute('aria-label', t('history.viewBtnAria', { name: name.textContent, idx: index + 1 }));
    button.addEventListener('click', () => {
      clearPendingResult();
      singleStageIdx = isSingle ? Number(entry.meta.stage_index) : null;
      stopGame(); practiceMode = false; dataSource = 'measured';
      sessionMeta = { ...entry.meta };
      sessionCloudUploaded = true;
      feedbackDraft = {
        rating: entry.meta.feedback_rating || null,
        difficulty: entry.meta.feedback_difficulty || '',
        comment: entry.meta.feedback_comment || ''
      };
      auditEvents = entry.audit || [];
      computedMetrics = { ...entry.metrics };
      allRecordedTrials = entry.trials.map(tr => ({ ...tr }));
      computedDistributions = computeDistributionsFromTrials(allRecordedTrials);
      gameConfig.mode = entry.meta.mode;
      interruptions = entry.meta.interruptions || 0;
      earlyTaps = entry.meta.earlyTaps || 0;
      measuredFPS = entry.meta.fps || measuredFPS;
      currentDeviceMode = entry.meta.device || currentDeviceMode;
      activeVizStageFilter = isSingle ? String(singleStageIdx) : 'all';
      syncVizFilterTabsUI();
      renderReportMetrics();
      showView('viewReport');
    });
    row.append(info, stat, button); list.append(row);
  });
}
