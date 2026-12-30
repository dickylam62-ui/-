// =========================================================================
// 3. Per-Trial RT Distribution, Quantiles, Analysis & Demo Generator
// =========================================================================
function calcPercentile(sortedArr, p) {
  if (!sortedArr || !sortedArr.length) return null;
  if (sortedArr.length === 1) return sortedArr[0];
  const pos = (sortedArr.length - 1) * p;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sortedArr[base + 1] !== undefined
    ? sortedArr[base] + rest * (sortedArr[base + 1] - sortedArr[base])
    : sortedArr[base];
}

function calcMedian(arr) {
  if (!arr || !arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return calcPercentile(s, 0.5);
}

function calcMean(arr) {
  if (!arr || !arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function calcSD(arr, meanVal) {
  if (!arr || arr.length < 2) return 0;
  const m = meanVal !== undefined ? meanVal : calcMean(arr);
  const variance = arr.reduce((acc, val) => acc + Math.pow(val - m, 2), 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

function isValidCleanTrial(t) {
  if (!t || t.is_first || t.technical_invalid || t.excluded) return false;
  if (t.stage === 'Stage2_GoNoGo' && t.expected !== 'single') return false;
  if (t.correct !== 1 || !Number.isFinite(t.rt_ms)) return false;
  const minCut = t.stage === 'Stage3_1Back' ? 200 : 150;
  const maxCut = t.stage === 'Stage2_GoNoGo' ? 1500 : (t.max_duration_ms || 2000);
  return t.rt_ms >= minCut && t.rt_ms < maxCut;
}

function cleanCorrectRTs(trials, maxCutoffMs = 2000) {
  return trials
    .filter(t => !t.is_first && !t.technical_invalid && !t.excluded && t.correct === 1 && Number.isFinite(t.rt_ms) && t.rt_ms >= (t.stage === 'Stage3_1Back' ? 200 : 150) && t.rt_ms < Math.min(maxCutoffMs, t.max_duration_ms || maxCutoffMs))
    .map(t => +t.rt_ms.toFixed(1));
}

function summarizeRTDistribution(rts) {
  if (!rts || !rts.length) {
    return { n: 0, min: null, p10: null, p25: null, p50: null, p75: null, p90: null, max: null, mean: null, sd: null, iqr: null, cv_pct: null, lapse_tail_ms: null };
  }
  const s = [...rts].sort((a, b) => a - b);
  const mean = calcMean(s);
  const sd = s.length > 1 ? calcSD(s, mean) : null;
  const p10 = calcPercentile(s, 0.10);
  const p25 = calcPercentile(s, 0.25);
  const p50 = calcPercentile(s, 0.50);
  const p75 = calcPercentile(s, 0.75);
  const p90 = calcPercentile(s, 0.90);
  return {
    n: s.length,
    min: +s[0].toFixed(1),
    p10: +p10.toFixed(1),
    p25: +p25.toFixed(1),
    p50: +p50.toFixed(1),
    p75: +p75.toFixed(1),
    p90: +p90.toFixed(1),
    max: +s[s.length - 1].toFixed(1),
    mean: +mean.toFixed(1),
    sd: sd !== null ? +sd.toFixed(1) : null,
    iqr: +(p75 - p25).toFixed(1),
    cv_pct: (sd !== null && mean > 0) ? +((sd / mean) * 100).toFixed(1) : null,
    lapse_tail_ms: +(p90 - p50).toFixed(1)
  };
}

function buildHistogram50ms(rts) {
  const bins = [];
  for (let b = 150; b < 1500; b += 50) bins.push({ label: `${b}-${b + 50}`, min: b, max: b + 50, count: 0 });
  bins.push({ label: '1500+', min: 1500, max: Infinity, count: 0 });
  (rts || []).forEach(v => {
    if (!Number.isFinite(v) || v < 150) return;
    const idx = v >= 1500 ? bins.length - 1 : Math.floor((v - 150) / 50);
    if (bins[idx]) bins[idx].count++;
  });
  return bins;
}

function computeDistributionsFromTrials(trials) {
  const included = (trials || []).filter(t => !t.technical_invalid && !t.excluded);
  const s0 = included.filter(t => t.stage === 'Stage0_SRT');
  const s1 = included.filter(t => t.stage === 'Stage1_CRT');
  const s2 = included.filter(t => t.stage === 'Stage2_GoNoGo');
  const s3 = included.filter(t => t.stage === 'Stage3_1Back' && !t.is_first);

  const srtRTs = cleanCorrectRTs(s0, 2000);
  const crtRTs = cleanCorrectRTs(s1, 2000);
  const gngGoRTs = cleanCorrectRTs(s2.filter(t => t.expected === 'single'), 1500);
  const nbackRTs = cleanCorrectRTs(s3, 2000);
  const allValidRTs = [...srtRTs, ...crtRTs, ...gngGoRTs, ...nbackRTs];

  const stageMap = { Stage0_SRT: 1, Stage1_CRT: 2, Stage2_GoNoGo: 3, Stage3_1Back: 4 };
  const compactTrials = (trials || []).map((t, idx) => ({
    g: idx + 1,
    s: stageMap[t.stage] || 0,
    n: t.trial_num,
    stim: t.stimulus,
    exp: t.expected,
    act: t.actual,
    rt: Number.isFinite(t.rt_ms) ? +t.rt_ms.toFixed(1) : null,
    ok: t.correct,
    err: t.error_type,
    ex: t.excluded ? 1 : 0
  }));

  const histOverall = Object.fromEntries(buildHistogram50ms(allValidRTs).map(b => [b.label, b.count]));

  return {
    series: { s0: srtRTs, s1: crtRTs, s2: gngGoRTs, s3: nbackRTs, all: allValidRTs },
    totals: { s0: s0.length, s1: s1.length, s2: s2.filter(t => t.expected === 'single').length, s2_all: s2.length, s3: s3.length, all: included.filter(t => !t.is_first).length },
    stats: {
      s0: summarizeRTDistribution(srtRTs),
      s1: summarizeRTDistribution(crtRTs),
      s2: summarizeRTDistribution(gngGoRTs),
      s3: summarizeRTDistribution(nbackRTs),
      all: summarizeRTDistribution(allValidRTs)
    },
    histogram50ms: histOverall,
    compactTrials
  };
}

function finishAllStagesAndAnalyze() {
  const isSingle = singleStageIdx !== null;
  const included = allRecordedTrials.filter(t => !t.technical_invalid && !t.excluded);
  const s0 = included.filter(t => t.stage === 'Stage0_SRT');
  const s1 = included.filter(t => t.stage === 'Stage1_CRT');
  const s2 = included.filter(t => t.stage === 'Stage2_GoNoGo');
  const s3 = included.filter(t => t.stage === 'Stage3_1Back' && !t.is_first);

  const srtClean = cleanCorrectRTs(s0, 2000);
  const crtClean = cleanCorrectRTs(s1, 2000);
  const gngGoTrials = s2.filter(t => t.expected === 'single');
  const gngNoGoTrials = s2.filter(t => t.expected === 'none');
  const gngClean = cleanCorrectRTs(gngGoTrials, 1500);
  const nbackClean = cleanCorrectRTs(s3, 2000);

  const srtMed = srtClean.length ? calcMedian(srtClean) : null;
  const crtMed = crtClean.length ? calcMedian(crtClean) : null;
  const crtMean = crtClean.length ? calcMean(crtClean) : crtMed;
  const crtSD = crtClean.length > 1 ? calcSD(crtClean, crtMean) : null;
  const crtAcc = s1.length ? (s1.filter(t => t.correct === 1).length / s1.length) * 100 : null;

  const gngMed = gngClean.length ? calcMedian(gngClean) : null;
  const gngMean = gngClean.length ? calcMean(gngClean) : null;
  const gngSD = gngClean.length > 1 ? calcSD(gngClean, gngMean) : null;
  const gngIIV = gngClean.length >= 30 && gngMean > 0 ? (gngSD / gngMean) * 100 : null;

  const commissionErrors = gngNoGoTrials.filter(t => t.actual !== 'timeout').length;
  const commissionPct = gngNoGoTrials.length ? (commissionErrors / gngNoGoTrials.length) * 100 : null;
  const omissionErrors = gngGoTrials.filter(t => t.actual === 'timeout').length;
  const omissionPct = gngGoTrials.length ? (omissionErrors / gngGoTrials.length) * 100 : null;

  const nbackMed = nbackClean.length ? calcMedian(nbackClean) : null;
  const nbackAcc = s3.length ? (s3.filter(t => t.correct === 1).length / s3.length) * 100 : null;

  const matches = s3.filter(t => t.expected === 'left'), nonmatches = s3.filter(t => t.expected === 'right');
  const balanced = matches.length && nonmatches.length
    ? 50 * (matches.filter(t => t.correct === 1).length / matches.length + nonmatches.filter(t => t.correct === 1).length / nonmatches.length)
    : null;
  const invalidCount = included.filter(t => t.error_type === 'Anticipatory' || t.error_type === 'Omission_Timeout').length;
  const trimDenom = included.filter(t => !t.is_first).length;
  const trimPct = trimDenom ? invalidCount / trimDenom * 100 : null;

  computedDistributions = computeDistributionsFromTrials(allRecordedTrials);

  computedMetrics = {
    srt_median_ms: srtMed,
    crt_median_ms: crtMed,
    crt_revised_ms: crtMed !== null && srtMed !== null ? (crtMed - srtMed) : null,
    crt_mean_ms: crtMean,
    crt_sd_ms: crtSD,
    crt_acc_pct: crtAcc,
    gng_median_ms: gngMed,
    gng_iiv_cv_pct: gngIIV,
    gng_commission_pct: commissionPct,
    gng_omission_pct: omissionPct,
    nback_median_ms: nbackMed,
    nback_acc_pct: nbackAcc,
    nback_balanced_acc_pct: balanced,
    nback_match_n: matches.length,
    nback_nonmatch_n: nonmatches.length,
    gng_valid_rt_n: gngClean.length,
    technical_invalid_n: allRecordedTrials.filter(t => t.technical_invalid).length,
    excluded_restart_n: allRecordedTrials.filter(t => t.excluded).length,
    quality_status: practiceMode ? 'PRACTICE_ONLY' : isSingle ? `SINGLE_STAGE_${singleStageIdx + 1}` : gameConfig.mode !== 'research' ? 'DEMO_LENGTH' : interruptions ? 'INTERRUPTED_REVIEW' : gngClean.length < 30 || crtClean.length < 30 || matches.length < 20 || nonmatches.length < 45 ? 'INSUFFICIENT_TRIALS' : 'PILOT_COMPLETE',
    clinical_status: 'NOT_CALIBRATED',
    qc_trim_pct: trimPct
  };

  activeVizStageFilter = isSingle ? String(singleStageIdx) : 'all';
  syncVizFilterTabsUI();

  clearTimers(); phase = 'finished'; trialActive = false;
  setResponseButtonsDisabled(false);
  sessionMeta.finished = new Date().toISOString();
  dataSource = practiceMode ? 'practice' : 'measured';
  if (!practiceMode) {
    if (isSingle) {
      sessionMeta.result_saved = null;
      sessionMeta.result_pending = true;
      sessionMeta.result_decision = null;
      resultDecisionPending = true;
    } else {
      saveSession();
      uploadResultToGoogleSheet();
    }
  }
  renderReportMetrics();
  showView('viewReport');
  if (!practiceMode && isSingle) {
    showResultDecision();
    showToast(t('finish.singleToast', { num: singleStageIdx + 1 }));
  } else if (!practiceMode) {
    openPostGameFeedbackModal();
    showToast(t('finish.formalToast'));
  } else {
    showToast(t('finish.practiceToast'));
  }
}

function generateDemoSyntheticSession() {
  clearPendingResult(); singleStageIdx = null;
  stopGame(); dataSource = 'demo'; practiceMode = false;
  sessionMeta = {
    id: 'DEMO-PREVIEW', subject_id: 'DEMO-PREVIEW', age: 23, gender: 'male',
    mode: 'research', version: VERSION, run_type: 'demo',
    started: new Date().toISOString(), finished: new Date().toISOString()
  };
  rngState = 20261222;
  const sampleLogNorm = (base, spread) => {
    const u1 = Math.max(1e-4, seededRandom()), u2 = seededRandom();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return Math.max(165, +(base * Math.exp(spread * z)).toFixed(1));
  };
  const demoTrials = [];
  for (let i = 1; i <= 10; i++) demoTrials.push({ stage: 'Stage0_SRT', trial_num: i, stimulus: 'steamer', expected: 'single', actual: 'single', rt_ms: sampleLogNorm(285, 0.13), correct: 1, error_type: 'None', is_first: false, technical_invalid: false, excluded: false });
  for (let i = 1; i <= 60; i++) {
    const isBlue = i % 2 === 0;
    const ok = seededRandom() > 0.04;
    demoTrials.push({ stage: 'Stage1_CRT', trial_num: i, stimulus: isBlue ? 'blueCup' : 'orangeHarGow', expected: isBlue ? 'left' : 'right', actual: ok ? (isBlue ? 'left' : 'right') : (isBlue ? 'right' : 'left'), rt_ms: sampleLogNorm(398, 0.16), correct: ok ? 1 : 0, error_type: ok ? 'None' : 'Choice_Mismatch', is_first: false, technical_invalid: false, excluded: false });
  }
  for (let i = 1; i <= 100; i++) {
    const isNoGo = (i % 10 === 3 || i % 10 === 7 || i % 10 === 9);
    if (!isNoGo) {
      demoTrials.push({ stage: 'Stage2_GoNoGo', trial_num: i, stimulus: 'greenGo', expected: 'single', actual: 'single', rt_ms: sampleLogNorm(366, 0.18), correct: 1, error_type: 'None', is_first: false, technical_invalid: false, excluded: false });
    } else {
      const comm = seededRandom() < 0.07;
      demoTrials.push({ stage: 'Stage2_GoNoGo', trial_num: i, stimulus: 'redNoGo', expected: 'none', actual: comm ? 'single' : 'timeout', rt_ms: comm ? sampleLogNorm(310, 0.15) : null, correct: comm ? 0 : 1, error_type: comm ? 'Commission_Error' : 'None_CorrectInhibition', is_first: false, technical_invalid: false, excluded: false });
    }
  }
  const pool = ['itemTeapot', 'itemBun', 'itemSiuMai', 'itemTart'];
  for (let i = 1; i <= 81; i++) {
    if (i === 1) {
      demoTrials.push({ stage: 'Stage3_1Back', trial_num: 1, stimulus: 'itemTeapot', expected: 'none', actual: 'timeout', rt_ms: null, correct: 1, error_type: 'Warmup', is_first: true, technical_invalid: false, excluded: false });
    } else {
      const same = i % 3 === 0;
      const ok = seededRandom() > 0.12;
      const exp = same ? 'left' : 'right';
      demoTrials.push({ stage: 'Stage3_1Back', trial_num: i, stimulus: pool[i % 4], expected: exp, actual: ok ? exp : (same ? 'right' : 'left'), rt_ms: sampleLogNorm(515, 0.22), correct: ok ? 1 : 0, error_type: ok ? 'None' : 'Choice_Mismatch', is_first: false, technical_invalid: false, excluded: false });
    }
  }
  allRecordedTrials = demoTrials;
  computedDistributions = computeDistributionsFromTrials(allRecordedTrials);
  const st = computedDistributions.stats;
  computedMetrics = {
    srt_median_ms: st.s0.p50, crt_median_ms: st.s1.p50, crt_revised_ms: st.s1.p50 - st.s0.p50,
    crt_mean_ms: st.s1.mean, crt_sd_ms: st.s1.sd, crt_acc_pct: 96.7,
    gng_median_ms: st.s2.p50, gng_iiv_cv_pct: st.s2.cv_pct, gng_commission_pct: 6.7, gng_omission_pct: 0,
    nback_median_ms: st.s3.p50, nback_acc_pct: 87.5, nback_balanced_acc_pct: 86.8,
    gng_valid_rt_n: st.s2.n, nback_match_n: 26, nback_nonmatch_n: 54,
    technical_invalid_n: 0, excluded_restart_n: 0, qc_trim_pct: 0.0,
    quality_status: 'SYNTHETIC_EXAMPLE', clinical_status: 'NOT_CALIBRATED'
  };
  activeVizStageFilter = 'all';
  syncVizFilterTabsUI();
  renderReportMetrics();
  showView('viewReport');
  showToast(t('demo.loadedToast'));
}
