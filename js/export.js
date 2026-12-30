// =========================================================================
// 4. Per-Trial & Distribution CSV Exports + Google Sheet Cloud Upload
// =========================================================================
function csvCell(value) {
  let s = value == null ? '' : String(value);
  if (typeof value === 'string' && /^[\s\uFEFF\u0000-\u001F]*[=+\-@]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function downloadCSV(filename, csvText) {
  const blob = new Blob(["\uFEFF" + csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const FEATURE_FIELD_LABELS = {
  id:'本次挑戰識別碼', subject_id:'獨立參加者編號', gender:'性別代碼 [male／female／other／空白]', age:'年齡 [歲]',
  mode:'挑戰份量代碼', stage_trials:'單關試次數 [四關模式留空]', started:'開始時間 [ISO 8601]',
  finished:'完成時間 [ISO 8601]', run_type:'遊玩模式 [single_stage／full_sequence]',
  stage_index:'單關關卡索引 [0–3]', stage_label:'單關關卡名稱', stages_included:'本次包含的關卡編號',
  result_saved:'是否已寫入本機成績', result_pending:'是否待決定儲存方式',
  result_decision:'單關結果處理方式', replaces_session_id:'被覆蓋的舊紀錄識別碼', replaces_run_label:'被覆蓋的舊紀錄說明',
  pace:'作答節奏代碼', response_window_policy:'作答窗口規則', gng_refocus_policy:'第3關 Go/No-Go 科學回神緩衝規則', version:'程式版本識別碼',
  sound_enabled:'是否啟用音效', screen_width:'螢幕寬度 [px]', screen_height:'螢幕高度 [px]',
  device_pixel_ratio:'裝置像素比', timing_basis:'計時基準', device:'裝置模式', fps:'螢幕更新率估計 [Hz]',
  seed:'隨機種子', input_type:'本次主要輸入方式', user_agent:'瀏覽器識別字串', timezone:'時區',
  ui_language:'介面語言代碼 [zh／yue／en]',
  quality_status:'整場數據質量總標籤 [PILOT_COMPLETE／INTERRUPTED_REVIEW／INSUFFICIENT_TRIALS]',
  srt_median_ms:'簡單反應 SRT 中位數 [ms]', crt_median_ms:'雙選擇反應 CRT 中位數 [ms]',
  crt_revised_ms:'CRT 減 SRT 差值 [ms]', crt_mean_ms:'CRT 平均數 [ms]', crt_sd_ms:'CRT 標準差 [ms]',
  crt_acc_pct:'選擇關正確率 [%]', gng_median_ms:'Go 反應中位數 [ms]',
  gng_iiv_cv_pct:'Go 反應變異係數 IIV-RT [%]', gng_commission_pct:'No-Go 誤按率 [%]',
  gng_omission_pct:'Go 漏按率 [%]', nback_median_ms:'1-Back 反應中位數 [ms]',
  nback_acc_pct:'1-Back 正確率 [%]', nback_balanced_acc_pct:'1-Back 平衡正確率 BA [%]',
  gng_valid_rt_n:'有效 Go RT 題數', nback_match_n:'1-Back「相同」題數', nback_nonmatch_n:'1-Back「不同」題數',
  technical_invalid_n:'技術無效試次數', excluded_restart_n:'中斷重做而排除的試次數', qc_trim_pct:'搶答／超時率 [%]',
  data_source:'資料來源', interruptions:'暫停次數', early_taps:'提早點按次數',
  feedback_submitted:'是否已填寫遊戲後回饋', feedback_submitted_at:'回饋提交時間 [ISO 8601]',
  feedback_rating:'整體體驗評分 [1–5分]', feedback_difficulty:'整體難度感受',
  feedback_comment:'玩家意見與建議文字',
  srt_trial_rts_ms:'第1關 SRT 每次有效反應時間序列 [JSON ms 陣列]',
  crt_trial_rts_ms:'第2關 CRT 每次有效反應時間序列 [JSON ms 陣列]',
  gng_go_trial_rts_ms:'第3關 Go 每次有效反應時間序列 [JSON ms 陣列]',
  nback_trial_rts_ms:'第4關 1-Back 每次有效反應時間序列 [JSON ms 陣列]',
  rt_percentiles_json:'各關卡分位數與分佈統計 (Min/P10/P25/P50/P75/P90/Max/IQR/CV) [JSON]',
  rt_histogram_50ms_json:'全場有效反應速度 50ms 分佈直方圖計數 [JSON]',
  all_trials_timeseries_json:'全場逐題完整反應明細序列 (含每題毫秒、正誤與錯誤類別) [JSON]'
};

const FEATURE_OMIT_KEYS = new Set(['clinical_status','evidence_review_date','context','context_json','clinical_validation','cortisol_used_in_model','biomarker_source']);

function buildDistributionPayloadExtras() {
  const dist = computedDistributions || computeDistributionsFromTrials(allRecordedTrials);
  return {
    srt_trial_rts_ms: JSON.stringify(dist.series.s0),
    crt_trial_rts_ms: JSON.stringify(dist.series.s1),
    gng_go_trial_rts_ms: JSON.stringify(dist.series.s2),
    nback_trial_rts_ms: JSON.stringify(dist.series.s3),
    rt_percentiles_json: JSON.stringify(dist.stats),
    rt_histogram_50ms_json: JSON.stringify(dist.histogram50ms),
    all_trials_timeseries_json: JSON.stringify(dist.compactTrials)
  };
}

function getSafeSubjectSlug() {
  const rawSubj = (sessionMeta.subject_id || getOrCreateParticipantId() || 'S001').trim();
  return rawSubj.replace(/[\\/:*?"<>|\s]+/g, '_') || 'S001';
}

function formatSessionTimestamp() {
  const tsDate = sessionMeta.finished ? new Date(sessionMeta.finished) : (sessionMeta.started ? new Date(sessionMeta.started) : new Date());
  const pad = n => String(n).padStart(2, '0');
  return `${tsDate.getFullYear()}-${pad(tsDate.getMonth() + 1)}-${pad(tsDate.getDate())}_${pad(tsDate.getHours())}-${pad(tsDate.getMinutes())}-${pad(tsDate.getSeconds())}`;
}

function csvHeaderCell(key, dict) {
  const label = dict[key] || ('其他欄位：' + key);
  return csvCell(`${label} (${key})`);
}
function csvValueCell(value) {
  return csvCell(typeof value === 'object' && value !== null ? JSON.stringify(value) : value);
}

function exportTrialByTrialCSV() {
  if (dataSource === 'empty' || !allRecordedTrials.length) return;
  const headers = [
    '全局題號 (global_trial_no)',
    '參加者編號 (subject_id)',
    '本次挑戰識別碼 (session_id)',
    '年齡 (age)',
    '性別 (gender)',
    '裝置模式 (device)',
    '螢幕更新率 [Hz] (fps)',
    '數據質量標籤 (quality_status)',
    '關卡代碼 (stage)',
    '關卡名稱 (stage_name_zh)',
    '關卡重試次數 (stage_attempt)',
    '關內題號 (trial_num)',
    '是否首題暖身 (is_first_warmup)',
    '點心刺激代碼 (stimulus)',
    '點心刺激名稱 (stimulus_zh)',
    '預期動作 (expected_action)',
    '實際動作 (actual_action)',
    '反應時間 [ms] (rt_ms)',
    '是否計入有效分佈 [1/0] (included_in_valid_dist)',
    '作答正誤 [1/0] (correct)',
    '狀態與錯誤分類 (error_type)',
    '是否技術無效 (technical_invalid)',
    '是否因重啟排除 (excluded)',
    '輸入方式 (input_type)',
    '刺激呈現時間戳 [ms] (onset_ms)',
    '題前凝視間隔 [ms] (isi_ms)',
    '額外回神緩衝 [ms] (refocus_buffer_ms)',
    '回神緩衝類別 (refocus_reason)'
  ];
  const rows = [headers.map(h => csvCell(h)).join(',')];
  allRecordedTrials.forEach((t, idx) => {
    const sIdx = Math.max(0, STAGE_KEYS.indexOf(t.stage));
    const r = [
      idx + 1,
      t.subject_id || sessionMeta.subject_id || '',
      t.session_id || sessionMeta.id || '',
      t.age ?? sessionMeta.age ?? '',
      t.gender ?? sessionMeta.gender ?? '',
      t.device || currentDeviceMode,
      t.fps || measuredFPS,
      computedMetrics.quality_status || '',
      t.stage,
      STAGE_NAMES_EXPORT_ZH[sIdx] || t.stage,
      t.stage_attempt ?? 1,
      t.trial_num,
      t.is_first ? 1 : 0,
      t.stimulus,
      STIM_NAMES_EXPORT_ZH[t.stimulus] || t.stimulus,
      t.expected,
      t.actual,
      Number.isFinite(t.rt_ms) ? t.rt_ms.toFixed(2) : '',
      isValidCleanTrial(t) ? 1 : 0,
      t.correct ?? '',
      t.error_type || '',
      t.technical_invalid ? 1 : 0,
      t.excluded ? 1 : 0,
      t.input_type || '',
      Number.isFinite(t.onset_ms) ? t.onset_ms.toFixed(2) : '',
      Number.isFinite(t.isi_ms) ? t.isi_ms : '',
      Number.isFinite(t.refocus_buffer_ms) ? t.refocus_buffer_ms : 0,
      t.refocus_reason || 'standard'
    ];
    rows.push(r.map(v => csvCell(v)).join(','));
  });
  const tsStr = formatSessionTimestamp();
  const safeSubj = getSafeSubjectSlug();
  const exportFilename = `${safeSubj}_${tsStr}_trials_all_${allRecordedTrials.length}.csv`;
  downloadCSV(exportFilename, rows.join('\n'));
  showToast(t('export.trialsDone', { n: allRecordedTrials.length, file: exportFilename }));
}

function exportFeaturesCSV() {
  if (dataSource === 'empty') return;
  const distExtras = buildDistributionPayloadExtras();
  const row = { ...sessionMeta, ...computedMetrics, data_source: dataSource, interruptions, early_taps: earlyTaps, ...distExtras };
  const keys = Object.keys(row).filter(k => !FEATURE_OMIT_KEYS.has(k));
  const lines = [keys.map(k => csvHeaderCell(k, FEATURE_FIELD_LABELS)).join(','), keys.map(k => csvValueCell(row[k])).join(',')];
  const exportFilename = `${getSafeSubjectSlug()}_${formatSessionTimestamp()}_distribution_summary.csv`;
  downloadCSV(exportFilename, lines.join('\n'));
  showToast(t('export.featuresDone', { file: exportFilename }));
}

// Sheet1 contains only cognitive RT data and distributions (no feedback_* fields)
const SHEET1_EXCLUDE_FEEDBACK_KEYS = new Set(['feedback_submitted','feedback_submitted_at','feedback_rating','feedback_difficulty','feedback_comment','record_type','target_sheet']);

// Fixed Traditional Chinese difficulty labels exported alongside code
const FB_DIFF_LABELS_EXPORT_ZH = { too_easy:'偏簡單', just_right:'剛剛好', a_bit_hard:'稍微困難', too_hard:'太困難' };

function buildCloudSessionPayload() {
  const distExtras = buildDistributionPayloadExtras();
  const payload = {
    ...sessionMeta,
    ...computedMetrics,
    data_source: dataSource,
    interruptions: interruptions,
    early_taps: earlyTaps,
    ...distExtras
  };
  FEATURE_OMIT_KEYS.forEach(k => delete payload[k]);
  SHEET1_EXCLUDE_FEEDBACK_KEYS.forEach(k => delete payload[k]);
  return payload;
}

function uploadResultToGoogleSheet() {
  if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL.includes("貼上你的")) return;

  const payload = buildCloudSessionPayload();
  sessionCloudUploaded = true;

  showToast(t('upload.sending'));
  fetch(GOOGLE_SCRIPT_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  })
  .then(() => showToast(t('upload.done')))
  .catch(err => {
    console.error('Upload error:', err);
    showToast(t('upload.fail'));
  });
}

function uploadFeedbackOnlyToGoogleSheet() {
  if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL.includes("貼上你的")) return;
  const diffCode = sessionMeta.feedback_difficulty ?? '';
  const payload = {
    target_sheet: 'Feedback',
    record_type: 'feedback_only',
    session_id: sessionMeta.id || ('FB-' + Date.now().toString(36)),
    subject_id: sessionMeta.subject_id || getOrCreateParticipantId(),
    age: sessionMeta.age ?? '',
    gender: sessionMeta.gender ?? '',
    mode: sessionMeta.mode || gameConfig.mode || '',
    run_type: sessionMeta.run_type || (practiceMode ? 'practice' : 'full_sequence'),
    data_source: dataSource || 'measured',
    device: currentDeviceMode,
    version: VERSION,
    game_finished_at: sessionMeta.finished || '',
    feedback_submitted_at: sessionMeta.feedback_submitted_at || new Date().toISOString(),
    feedback_rating: sessionMeta.feedback_rating ?? '',
    feedback_difficulty: diffCode,
    feedback_difficulty_zh: FB_DIFF_LABELS_EXPORT_ZH[diffCode] || '',
    feedback_comment: sessionMeta.feedback_comment ?? ''
  };
  showToast(t('upload.fbSending'));
  fetch(GOOGLE_SCRIPT_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  })
  .then(() => showToast(t('upload.fbDone')))
  .catch(err => {
    console.error('Feedback upload error:', err);
    showToast(t('upload.fbFail'));
  });
}

function flushPendingCloudUploadOnExit() {
  if (sessionCloudUploaded || practiceMode || dataSource !== 'measured' || resultDecisionPending || phase !== 'finished') return;
  if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL.includes("貼上你的")) return;
  try {
    const payload = buildCloudSessionPayload();
    sessionCloudUploaded = true;
    if (navigator.sendBeacon) {
      navigator.sendBeacon(GOOGLE_SCRIPT_URL, new Blob([JSON.stringify(payload)], { type: 'text/plain;charset=utf-8' }));
    }
  } catch (e) {}
}

// =========================================================================
// Post-Game Feedback Box State, Sync & Submission (Dedicated "Feedback" Sheet)
// =========================================================================
function resetFeedbackDraft() {
  feedbackDraft = { rating: null, difficulty: '', comment: '' };
  syncFeedbackControlsUI();
}

function syncFeedbackControlsUI() {
  ['modal', 'inline'].forEach(scope => {
    document.querySelectorAll(`[data-fb-scope="${scope}"][data-fb-field]`).forEach(group => {
      const field = group.dataset.fbField;
      const curVal = feedbackDraft[field] == null ? '' : String(feedbackDraft[field]);
      group.querySelectorAll('button[data-val]').forEach(btn => {
        const active = btn.dataset.val === curVal && curVal !== '';
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    });
  });

  const modalTa = document.getElementById('fbModalComment');
  const inlineTa = document.getElementById('fbInlineComment');
  if (modalTa && modalTa.value !== feedbackDraft.comment) modalTa.value = feedbackDraft.comment;
  if (inlineTa && inlineTa.value !== feedbackDraft.comment) inlineTa.value = feedbackDraft.comment;

  const len = (feedbackDraft.comment || '').length;
  const mc = document.getElementById('fbModalCharCount');
  const ic = document.getElementById('fbInlineCharCount');
  if (mc) mc.textContent = `${len} / 1000`;
  if (ic) ic.textContent = `${len} / 1000`;

  const doneBanner = document.getElementById('fbInlineDoneBanner');
  const formWrap = document.getElementById('fbInlineFormWrap');
  const doneSummary = document.getElementById('fbInlineDoneSummary');
  if (doneBanner && formWrap) {
    const isDone = !!sessionMeta.feedback_submitted;
    doneBanner.classList.toggle('hidden', !isDone);
    formWrap.classList.toggle('hidden', isDone);
    if (isDone && doneSummary) {
      const parts = [];
      if (sessionMeta.feedback_rating) parts.push(t('pfb.doneRating', { rating: sessionMeta.feedback_rating }));
      if (sessionMeta.feedback_difficulty) parts.push(t('pfb.doneDiff', { diff: t(`pfb.diff.${sessionMeta.feedback_difficulty}`) }));
      doneSummary.textContent = t('pfb.doneSummary', { parts: parts.length ? ' (' + parts.join(' · ') + ')' : '' });
    }
  }
}

function openPostGameFeedbackModal() {
  feedbackModalOpen = true;
  syncFeedbackControlsUI();
  const modal = document.getElementById('postGameFeedbackModal');
  if (modal) {
    modal.classList.remove('hidden');
    document.getElementById('btnSubmitModalFeedback')?.focus();
  }
}

function closePostGameFeedbackModal() {
  feedbackModalOpen = false;
  document.getElementById('postGameFeedbackModal')?.classList.add('hidden');
}

function hasAnyFeedbackInput() {
  return !!(feedbackDraft.rating || feedbackDraft.difficulty || (feedbackDraft.comment || '').trim());
}

function applyFeedbackToSession(submitted) {
  sessionMeta.feedback_submitted = !!submitted;
  sessionMeta.feedback_submitted_at = submitted ? new Date().toISOString() : '';
  sessionMeta.feedback_rating = submitted ? (feedbackDraft.rating ? Number(feedbackDraft.rating) : '') : '';
  sessionMeta.feedback_difficulty = submitted ? (feedbackDraft.difficulty || '') : '';
  sessionMeta.feedback_comment = submitted ? (feedbackDraft.comment || '').trim() : '';

  const idx = historyEntries.findIndex(e => e && e.meta && e.meta.id === sessionMeta.id);
  if (idx >= 0) {
    historyEntries[idx].meta = { ...historyEntries[idx].meta, ...sessionMeta };
    writeHistory();
  }
}

function submitModalFeedback() {
  if (!hasAnyFeedbackInput()) {
    showToast(t('pfb.toastModalEmpty'));
    return;
  }
  applyFeedbackToSession(true);
  closePostGameFeedbackModal();
  uploadFeedbackOnlyToGoogleSheet();
  renderReportMetrics();
}

function skipModalFeedback() {
  applyFeedbackToSession(false);
  closePostGameFeedbackModal();
  renderReportMetrics();
}

function submitInlineFeedback() {
  if (!hasAnyFeedbackInput()) {
    showToast(t('pfb.toastInlineEmpty'));
    return;
  }
  applyFeedbackToSession(true);
  uploadFeedbackOnlyToGoogleSheet();
  syncFeedbackControlsUI();
}
