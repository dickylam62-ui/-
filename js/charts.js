// =========================================================================
// 5. Personalized Interactive Chart Renderer (High-DPI Canvas, Zero CDN)
// =========================================================================
function syncVizFilterTabsUI() {
  document.querySelectorAll('[data-viz-stage]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.vizStage === activeVizStageFilter);
  });
}

function setupHiDPICanvas(canvas, cssHeight) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const rect = canvas.parentElement.getBoundingClientRect();
  const cssWidth = Math.max(280, Math.floor(rect.width || 640));
  canvas.style.height = cssHeight + 'px';
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: cssWidth, h: cssHeight };
}

function getFilteredTrialsForViz() {
  const included = (allRecordedTrials || []).filter(t => !t.technical_invalid && !t.excluded);
  if (activeVizStageFilter === 'all') return included;
  const targetStage = STAGE_KEYS[Number(activeVizStageFilter)];
  return included.filter(t => t.stage === targetStage);
}

function updatePersonalizedInsightBadges() {
  const filtered = getFilteredTrialsForViz();
  const validTrials = filtered.filter(isValidCleanTrial);
  const rts = validTrials.map(t => t.rt_ms);
  const st = summarizeRTDistribution(rts);

  const fastestEl = document.getElementById('insFastestVal');
  const fastestSub = document.getElementById('insFastestSub');
  const coreVal = document.getElementById('insCoreIQRVal');
  const coreSub = document.getElementById('insCoreIQRSub');
  const trendVal = document.getElementById('insTrendVal');
  const trendSub = document.getElementById('insTrendSub');
  const tailVal = document.getElementById('insTailVal');
  const tailSub = document.getElementById('insTailSub');

  if (!validTrials.length) {
    fastestEl.textContent = '-- ms'; fastestSub.textContent = t('viz.insFastestEmpty');
    coreVal.textContent = '-- ms'; coreSub.textContent = t('viz.insCoreEmpty');
    trendVal.textContent = t('viz.insTrendNoData'); trendSub.textContent = t('viz.insTrendNeedMore');
    tailVal.textContent = '-- ms'; tailSub.textContent = t('viz.insTailEmpty');
    return;
  }

  let bestT = validTrials[0];
  validTrials.forEach(t => { if (t.rt_ms < bestT.rt_ms) bestT = t; });
  const sIdx = STAGE_KEYS.indexOf(bestT.stage);
  fastestEl.textContent = `${fmtNumber(bestT.rt_ms)} ms`;
  fastestSub.textContent = t('viz.insFastestSub', { stage: sIdx + 1, num: bestT.trial_num, stim: getStimName(bestT.stimulus) });

  coreVal.textContent = `${fmtNumber(st.p25, 0)}–${fmtNumber(st.p75, 0)} ms`;
  coreSub.textContent = t('viz.insCoreSub', { p50: fmtNumber(st.p50), iqr: fmtNumber(st.iqr) });

  if (rts.length >= 6) {
    const half = Math.floor(rts.length / 2);
    const firstMed = calcMedian(rts.slice(0, half));
    const secondMed = calcMedian(rts.slice(half));
    const diff = secondMed - firstMed;
    const pct = (diff / firstMed) * 100;
    if (Math.abs(pct) <= 5) {
      trendVal.textContent = t('viz.insTrendSteady');
      trendVal.style.color = '#63d6ab';
    } else if (diff < 0) {
      trendVal.textContent = t('viz.insTrendFaster', { pct: Math.abs(pct).toFixed(1) });
      trendVal.style.color = '#f8dda9';
    } else {
      trendVal.textContent = t('viz.insTrendSlower', { pct: pct.toFixed(1) });
      trendVal.style.color = '#7cc6ee';
    }
    trendSub.textContent = t('viz.insTrendSub', { first: fmtNumber(firstMed, 0), second: fmtNumber(secondMed, 0) });
  } else {
    trendVal.textContent = t('viz.insTrendFew');
    trendVal.style.color = '#f8dda9';
    trendSub.textContent = t('viz.insTrendFewSub', { n: rts.length });
  }

  tailVal.textContent = `+${fmtNumber(st.lapse_tail_ms)} ms`;
  tailSub.textContent = t('viz.insTailSub', { p90: fmtNumber(st.p90, 0), p50: fmtNumber(st.p50, 0) });
}

// CHART 1: Trial-by-Trial Reaction Speed Trajectory
function drawTrajectoryChart() {
  const canvas = document.getElementById('canvasTrajectory');
  if (!canvas) return;
  const { ctx, w, h } = setupHiDPICanvas(canvas, window.innerWidth < 520 ? 225 : 255);
  ctx.clearRect(0, 0, w, h);
  trajectoryHitPoints = [];

  const trials = getFilteredTrialsForViz();
  if (!trials.length) {
    ctx.fillStyle = '#7e9788';
    ctx.font = '13px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t('viz.canvasEmpty1'), w / 2, h / 2);
    return;
  }

  const pad = { l: 48, r: 18, t: 22, b: 40 };
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;

  const validRTs = trials.filter(isValidCleanTrial).map(t => t.rt_ms);
  const rawRTs = trials.filter(t => Number.isFinite(t.rt_ms) && !t.is_first).map(t => t.rt_ms);
  const poolRTs = validRTs.length ? validRTs : (rawRTs.length ? rawRTs : [300, 700]);
  const minY = Math.max(100, Math.floor((Math.min(...poolRTs) - 40) / 50) * 50);
  const maxY = Math.min(2050, Math.max(minY + 250, Math.ceil((Math.max(...poolRTs) + 60) / 100) * 100));

  const xOf = (i) => pad.l + (trials.length === 1 ? plotW / 2 : (i / (trials.length - 1)) * plotW);
  const yOf = (rt) => {
    const clamped = Math.max(minY, Math.min(maxY, rt));
    return pad.t + plotH - ((clamped - minY) / (maxY - minY)) * plotH;
  };

  if (activeVizStageFilter === 'all') {
    let segStart = 0;
    for (let i = 0; i <= trials.length; i++) {
      if (i === trials.length || trials[i].stage !== trials[segStart].stage) {
        const sIdx = STAGE_KEYS.indexOf(trials[segStart].stage);
        const x1 = i === 1 ? pad.l : xOf(segStart);
        const x2 = xOf(i - 1);
        ctx.fillStyle = ['rgba(233,192,126,0.045)', 'rgba(124,198,238,0.045)', 'rgba(99,214,171,0.045)', 'rgba(195,164,245,0.045)'][sIdx] || 'transparent';
        ctx.fillRect(x1, pad.t, Math.max(4, x2 - x1), plotH);
        if (segStart > 0) {
          ctx.strokeStyle = 'rgba(233,192,126,0.20)';
          ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(x1, pad.t); ctx.lineTo(x1, pad.t + plotH); ctx.stroke();
          ctx.setLineDash([]);
        }
        if (x2 - x1 > 44) {
          ctx.fillStyle = STAGE_COLORS[sIdx] || '#a9c0b1';
          ctx.font = 'bold 10.5px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`S${sIdx + 1} ${getStageName(sIdx)}`, x1 + 5, pad.t + 12);
        }
        segStart = i;
      }
    }
  }

  const stepY = (maxY - minY) <= 500 ? 100 : (maxY - minY) <= 1000 ? 200 : 300;
  ctx.font = '10.5px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'right';
  for (let yv = Math.ceil(minY / stepY) * stepY; yv <= maxY; yv += stepY) {
    const py = yOf(yv);
    ctx.strokeStyle = 'rgba(196,226,196,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pad.l, py); ctx.lineTo(pad.l + plotW, py); ctx.stroke();
    ctx.fillStyle = '#7e9788';
    ctx.fillText(`${yv}`, pad.l - 7, py + 3.5);
  }

  if (validRTs.length >= 3) {
    const st = summarizeRTDistribution(validRTs);
    const yP75 = yOf(st.p75), yP25 = yOf(st.p25), yP50 = yOf(st.p50);
    ctx.fillStyle = 'rgba(99, 214, 171, 0.08)';
    ctx.fillRect(pad.l, yP75, plotW, Math.max(2, yP25 - yP75));
    ctx.strokeStyle = 'rgba(99, 214, 171, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(pad.l, yP50); ctx.lineTo(pad.l + plotW, yP50); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#63d6ab';
    ctx.font = 'bold 10px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(t('viz.canvasMedianLabel', { ms: fmtNumber(st.p50, 0) }), pad.l + plotW - 4, yP50 - 5);
  }

  ctx.strokeStyle = 'rgba(240, 246, 238, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  let startedLine = false;
  trials.forEach((tr, i) => {
    if (!isValidCleanTrial(tr)) return;
    const px = xOf(i), py = yOf(tr.rt_ms);
    if (!startedLine) { ctx.moveTo(px, py); startedLine = true; }
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  const validPts = [];
  trials.forEach((tr, i) => { if (isValidCleanTrial(tr)) validPts.push({ i, x: xOf(i), rt: tr.rt_ms }); });
  if (validPts.length >= 4) {
    ctx.strokeStyle = '#f8dda9';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    validPts.forEach((pt, idx) => {
      const winStart = Math.max(0, idx - 3);
      const winEnd = Math.min(validPts.length, idx + 4);
      const med = calcMedian(validPts.slice(winStart, winEnd).map(p => p.rt));
      const py = yOf(med);
      pt.rollMed = med;
      if (idx === 0) ctx.moveTo(pt.x, py);
      else ctx.lineTo(pt.x, py);
    });
    ctx.stroke();
  }
  const rollLookup = new Map(validPts.map(p => [p.i, p.rollMed]));

  const radius = trials.length > 160 ? 2.8 : trials.length > 80 ? 3.5 : 4.4;
  trials.forEach((tr, i) => {
    const px = xOf(i);
    const sIdx = Math.max(0, STAGE_KEYS.indexOf(tr.stage));
    const col = STAGE_COLORS[sIdx];

    if (tr.is_first) return;

    if (isValidCleanTrial(tr)) {
      const py = yOf(tr.rt_ms);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
      trajectoryHitPoints.push({ x: px, y: py, idx: i + 1, trial: tr, stageIdx: sIdx, status: t('viz.statusValid'), rollMed: rollLookup.get(i) });
    } else if (tr.error_type === 'None_CorrectInhibition') {
      const py = pad.t + plotH - 5;
      ctx.fillStyle = 'rgba(99, 214, 171, 0.65)';
      ctx.beginPath();
      ctx.arc(px, py, 2.3, 0, Math.PI * 2);
      ctx.fill();
      trajectoryHitPoints.push({ x: px, y: py, idx: i + 1, trial: tr, stageIdx: sIdx, status: t('viz.statusInhibit') });
    } else {
      const hasRT = Number.isFinite(tr.rt_ms);
      const py = hasRT ? yOf(tr.rt_ms) : (pad.t + 7);
      ctx.strokeStyle = tr.error_type === 'Anticipatory' ? '#fbbf24' : '#f2899c';
      ctx.lineWidth = 1.6;
      const sz = 3.4;
      ctx.beginPath();
      ctx.moveTo(px - sz, py - sz); ctx.lineTo(px + sz, py + sz);
      ctx.moveTo(px + sz, py - sz); ctx.lineTo(px - sz, py + sz);
      ctx.stroke();
      const errMap = {
        Commission_Error: t('viz.err.commission'),
        Choice_Mismatch: t('viz.err.mismatch'),
        Anticipatory: t('viz.err.anticipatory'),
        Omission_Timeout: t('viz.err.timeout')
      };
      trajectoryHitPoints.push({ x: px, y: py, idx: i + 1, trial: tr, stageIdx: sIdx, status: errMap[tr.error_type] || tr.error_type });
    }
  });

  ctx.strokeStyle = 'rgba(196,226,196,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(pad.l, pad.t + plotH); ctx.lineTo(pad.l + plotW, pad.t + plotH); ctx.stroke();

  ctx.fillStyle = '#a9c0b1';
  ctx.font = '10.5px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  const tickCount = Math.min(trials.length, 8);
  for (let k = 0; k < tickCount; k++) {
    const idx = tickCount === 1 ? 0 : Math.round((k / (tickCount - 1)) * (trials.length - 1));
    const px = xOf(idx);
    ctx.fillText(`#${idx + 1}`, px, pad.t + plotH + 16);
  }
  ctx.fillStyle = '#7e9788';
  ctx.fillText(t('viz.canvasAxisTrial'), pad.l + plotW / 2, h - 5);

  ctx.save();
  ctx.translate(13, pad.t + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.fillText(t('viz.canvasAxisRT'), 0, 0);
  ctx.restore();
}

// CHART 2: Personal Reaction Speed Distribution Histogram + Smooth KDE Curve
function drawHistogramChart() {
  const canvas = document.getElementById('canvasHistogram');
  if (!canvas) return;
  const { ctx, w, h } = setupHiDPICanvas(canvas, 235);
  ctx.clearRect(0, 0, w, h);

  const trials = getFilteredTrialsForViz().filter(isValidCleanTrial);
  if (!trials.length) {
    ctx.fillStyle = '#7e9788';
    ctx.font = '13px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t('viz.canvasEmpty2'), w / 2, h / 2);
    return;
  }

  const rts = trials.map(tr => tr.rt_ms);
  const st = summarizeRTDistribution(rts);
  const minBin = Math.max(150, Math.floor((st.min - 25) / 50) * 50);
  const maxBin = Math.min(1800, Math.max(minBin + 350, Math.ceil((st.max + 50) / 50) * 50));
  const binWidth = 50;
  const numBins = Math.max(6, Math.round((maxBin - minBin) / binWidth));

  const bins = Array.from({ length: numBins }, (_, i) => ({
    lo: minBin + i * binWidth,
    hi: minBin + (i + 1) * binWidth,
    byStage: [0, 0, 0, 0],
    total: 0
  }));

  trials.forEach(tr => {
    const sIdx = Math.max(0, STAGE_KEYS.indexOf(tr.stage));
    let bIdx = Math.floor((tr.rt_ms - minBin) / binWidth);
    if (bIdx < 0) bIdx = 0;
    if (bIdx >= numBins) bIdx = numBins - 1;
    bins[bIdx].byStage[sIdx]++;
    bins[bIdx].total++;
  });

  const rawMaxCount = Math.max(1, ...bins.map(b => b.total));
  const maxCount = rawMaxCount >= 3 ? Math.ceil(rawMaxCount * 1.22) : rawMaxCount;
  const pad = { l: 38, r: 16, t: 26, b: 38 };
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;

  const yTicks = Math.min(maxCount, 4);
  ctx.font = '10px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'right';
  for (let k = 0; k <= yTicks; k++) {
    const val = Math.round((k / yTicks) * maxCount);
    const py = pad.t + plotH - (val / maxCount) * plotH;
    ctx.strokeStyle = 'rgba(196,226,196,0.08)';
    ctx.beginPath(); ctx.moveTo(pad.l, py); ctx.lineTo(pad.l + plotW, py); ctx.stroke();
    ctx.fillStyle = '#7e9788';
    ctx.fillText(`${val}`, pad.l - 6, py + 3);
  }

  const bw = plotW / numBins;
  bins.forEach((b, i) => {
    const bx = pad.l + i * bw + 1.5;
    const barW = Math.max(2, bw - 3);
    let curY = pad.t + plotH;
    for (let s = 0; s < 4; s++) {
      const cnt = b.byStage[s];
      if (!cnt) continue;
      const bh = (cnt / maxCount) * plotH;
      curY -= bh;
      ctx.fillStyle = STAGE_COLORS[s] + 'cc';
      ctx.fillRect(bx, curY, barW, bh);
    }
  });

  if (rts.length >= 3) {
    const bwKDE = Math.max(28, 1.06 * (st.sd || 45) * Math.pow(rts.length, -0.2));
    const xToPx = (ms) => pad.l + ((ms - minBin) / (numBins * binWidth)) * plotW;
    ctx.strokeStyle = '#f8dda9';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const steps = 90;
    for (let k = 0; k <= steps; k++) {
      const xMs = minBin + (k / steps) * (numBins * binWidth);
      let sum = 0;
      for (let j = 0; j < rts.length; j++) {
        const u = (xMs - rts[j]) / bwKDE;
        sum += Math.exp(-0.5 * u * u) / (2.506628 * bwKDE);
      }
      const expectedCount = sum * binWidth;
      const py = pad.t + plotH - Math.min(1.02, expectedCount / maxCount) * plotH;
      const px = xToPx(xMs);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    const drawVLine = (ms, color, label, yOff) => {
      if (!Number.isFinite(ms) || ms < minBin || ms > minBin + numBins * binWidth) return;
      const px = xToPx(ms);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(px, pad.t); ctx.lineTo(px, pad.t + plotH); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 10px "Noto Sans TC", sans-serif';
      const tw = ctx.measureText(label).width;
      const alignRight = px > w - 85;
      const tx = alignRight ? (px - 5 - tw) : (px + 5);
      ctx.fillStyle = 'rgba(11, 24, 19, 0.86)';
      ctx.fillRect(tx - 3, pad.t + yOff - 10, tw + 6, 13);
      ctx.fillStyle = color;
      ctx.textAlign = 'left';
      ctx.fillText(label, tx, pad.t + yOff);
    };
    drawVLine(st.p50, '#63d6ab', `P50 ${fmtNumber(st.p50, 0)}ms`, 10);
    drawVLine(st.p90, '#f2899c', `P90 ${fmtNumber(st.p90, 0)}ms`, 24);
  }

  ctx.strokeStyle = 'rgba(196,226,196,0.18)';
  ctx.beginPath(); ctx.moveTo(pad.l, pad.t + plotH); ctx.lineTo(pad.l + plotW, pad.t + plotH); ctx.stroke();
  ctx.fillStyle = '#a9c0b1';
  ctx.font = '10px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'center';
  const labelStep = Math.max(1, Math.ceil(numBins / 6));
  for (let i = 0; i <= numBins; i += labelStep) {
    const ms = minBin + i * binWidth;
    const px = pad.l + (i / numBins) * plotW;
    ctx.fillText(`${ms}`, px, pad.t + plotH + 14);
  }
  ctx.fillStyle = '#7e9788';
  ctx.font = '10.5px "Noto Sans TC", sans-serif';
  ctx.fillText(t('viz.canvasAxisBin'), pad.l + plotW / 2, h - 5);
}

// CHART 3: 4-Stage Horizontal Box-Plot + Individual Trial Jitter Strip
function drawBoxJitterChart() {
  const canvas = document.getElementById('canvasBoxJitter');
  if (!canvas) return;
  const { ctx, w, h } = setupHiDPICanvas(canvas, 235);
  ctx.clearRect(0, 0, w, h);

  const dist = computedDistributions || computeDistributionsFromTrials(allRecordedTrials);
  const allRTs = dist.series.all;
  if (!allRTs.length) {
    ctx.fillStyle = '#7e9788';
    ctx.font = '13px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t('viz.canvasEmpty3'), w / 2, h / 2);
    return;
  }

  const pad = { l: 92, r: 18, t: 16, b: 38 };
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;

  const minX = Math.max(120, Math.floor((Math.min(...allRTs) - 30) / 50) * 50);
  const maxX = Math.min(2000, Math.max(minX + 300, Math.ceil((Math.max(...allRTs) + 50) / 100) * 100));
  const xOf = (ms) => pad.l + ((Math.max(minX, Math.min(maxX, ms)) - minX) / (maxX - minX)) * plotW;

  const stepX = (maxX - minX) <= 500 ? 100 : (maxX - minX) <= 1000 ? 200 : 300;
  ctx.font = '10px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'center';
  for (let xv = Math.ceil(minX / stepX) * stepX; xv <= maxX; xv += stepX) {
    const px = xOf(xv);
    ctx.strokeStyle = 'rgba(196,226,196,0.08)';
    ctx.beginPath(); ctx.moveTo(px, pad.t); ctx.lineTo(px, pad.t + plotH); ctx.stroke();
    ctx.fillStyle = '#7e9788';
    ctx.fillText(`${xv}`, px, pad.t + plotH + 14);
  }

  const laneH = plotH / 4;
  const seriesKeys = ['s0', 's1', 's2', 's3'];

  seriesKeys.forEach((sk, sIdx) => {
    const cy = pad.t + laneH * (sIdx + 0.5);
    const isDimmed = activeVizStageFilter !== 'all' && Number(activeVizStageFilter) !== sIdx;
    const alpha = isDimmed ? 0.30 : 1.0;
    const col = STAGE_COLORS[sIdx];
    const rts = dist.series[sk];
    const st = dist.stats[sk];

    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.fillStyle = col;
    ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(getStageShort(sIdx), pad.l - 10, cy + 4);

    ctx.strokeStyle = 'rgba(196,226,196,0.07)';
    ctx.beginPath(); ctx.moveTo(pad.l, cy); ctx.lineTo(pad.l + plotW, cy); ctx.stroke();

    if (!rts.length) {
      ctx.fillStyle = '#7e9788';
      ctx.font = '11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(t('viz.canvasNotPlayed'), pad.l + 10, cy + 4);
      ctx.restore();
      return;
    }

    rts.forEach((rt, idx) => {
      const jitter = (((idx * 73 + sIdx * 19) % 17) - 8) * (laneH * 0.024);
      const px = xOf(rt);
      ctx.fillStyle = col + '77';
      ctx.beginPath();
      ctx.arc(px, cy + jitter, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    const x10 = xOf(st.p10), x25 = xOf(st.p25), x50 = xOf(st.p50), x75 = xOf(st.p75), x90 = xOf(st.p90), xMean = xOf(st.mean);
    const boxH = Math.min(20, laneH * 0.44);

    ctx.strokeStyle = col;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x10, cy); ctx.lineTo(x25, cy);
    ctx.moveTo(x75, cy); ctx.lineTo(x90, cy);
    ctx.moveTo(x10, cy - boxH * 0.28); ctx.lineTo(x10, cy + boxH * 0.28);
    ctx.moveTo(x90, cy - boxH * 0.28); ctx.lineTo(x90, cy + boxH * 0.28);
    ctx.stroke();

    ctx.fillStyle = col + '30';
    ctx.fillRect(x25, cy - boxH / 2, Math.max(2, x75 - x25), boxH);
    ctx.strokeRect(x25, cy - boxH / 2, Math.max(2, x75 - x25), boxH);

    ctx.strokeStyle = '#fff8e7';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x50, cy - boxH / 2 - 1); ctx.lineTo(x50, cy + boxH / 2 + 1); ctx.stroke();

    ctx.fillStyle = '#f8dda9';
    ctx.beginPath();
    ctx.moveTo(xMean, cy - 4); ctx.lineTo(xMean + 4, cy); ctx.lineTo(xMean, cy + 4); ctx.lineTo(xMean - 4, cy);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  });

  ctx.strokeStyle = 'rgba(196,226,196,0.18)';
  ctx.beginPath(); ctx.moveTo(pad.l, pad.t + plotH); ctx.lineTo(pad.l + plotW, pad.t + plotH); ctx.stroke();
  ctx.fillStyle = '#7e9788';
  ctx.font = '10.5px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(t('viz.canvasAxisBox'), pad.l + plotW / 2, h - 5);
}

function drawAllVisualCharts() {
  const emptyEl = document.getElementById('vizEmptyState');
  const contentEl = document.getElementById('vizChartsContent');
  if (dataSource === 'empty' || !allRecordedTrials.length) {
    emptyEl?.classList.remove('hidden');
    contentEl?.classList.add('hidden');
    contentEl?.classList.remove('flex');
    return;
  }
  emptyEl?.classList.add('hidden');
  contentEl?.classList.remove('hidden');
  contentEl?.classList.add('flex');

  computedDistributions = computeDistributionsFromTrials(allRecordedTrials);
  updatePersonalizedInsightBadges();
  drawTrajectoryChart();
  drawHistogramChart();
  drawBoxJitterChart();
}

function bindTrajectoryTooltip() {
  const canvas = document.getElementById('canvasTrajectory');
  const tip = document.getElementById('chartTooltip');
  if (!canvas || !tip) return;

  const onPointer = (clientX, clientY) => {
    if (!trajectoryHitPoints.length) { tip.classList.add('hidden'); return; }
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best = null, bestDist = 9999;
    for (const pt of trajectoryHitPoints) {
      const dx = pt.x - mx;
      const dy = (pt.y - my) * 0.45;
      const d = Math.hypot(dx, dy);
      if (d < bestDist) { bestDist = d; best = pt; }
    }
    if (!best || Math.abs(best.x - mx) > 28) {
      tip.classList.add('hidden');
      return;
    }
    const tr = best.trial;
    const rtTxt = Number.isFinite(tr.rt_ms) ? `<strong>${fmtNumber(tr.rt_ms)} ms</strong>` : t('viz.tipNoPress');
    const rollTxt = Number.isFinite(best.rollMed) ? `<div style="color:#a9c0b1;font-size:11px">${t('viz.tipRollMed', { ms: fmtNumber(best.rollMed) })}</div>` : '';
    tip.innerHTML = `
      <div style="color:${STAGE_COLORS[best.stageIdx]};font-weight:800">${t('viz.tipTitle', { stage: best.stageIdx + 1, name: getStageName(best.stageIdx), num: tr.trial_num })}</div>
      <div>${t('viz.tipDetail', { stim: getStimName(tr.stimulus), rt: rtTxt })}</div>
      <div style="color:${tr.correct === 1 ? '#63d6ab' : '#f2899c'}">${best.status}</div>
      ${rollTxt}
    `;
    tip.classList.remove('hidden');
    const tipW = 240;
    const leftPx = Math.min(Math.max(8, best.x - tipW / 2), Math.max(8, rect.width - tipW - 8));
    const topPx = Math.max(8, best.y - 88);
    tip.style.left = leftPx + 'px';
    tip.style.top = topPx + 'px';
  };

  canvas.addEventListener('pointermove', (e) => onPointer(e.clientX, e.clientY));
  canvas.addEventListener('pointerdown', (e) => onPointer(e.clientX, e.clientY));
  canvas.addEventListener('pointerleave', () => tip.classList.add('hidden'));
}

function downloadPersonalizedChartPNG() {
  if (dataSource === 'empty' || !allRecordedTrials.length) {
    showToast(t('viz.pngNoDataToast'));
    return;
  }
  drawAllVisualCharts();
  const c1 = document.getElementById('canvasTrajectory');
  const c2 = document.getElementById('canvasHistogram');
  const c3 = document.getElementById('canvasBoxJitter');
  if (!c1 || !c2 || !c3) return;

  const out = document.createElement('canvas');
  const W = 1200, H = 820;
  out.width = W; out.height = H;
  const ctx = out.getContext('2d');

  ctx.fillStyle = '#0c1a15';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(233,192,126,0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, W - 24, H - 24);

  ctx.fillStyle = '#f8dda9';
  ctx.font = 'bold 24px "Noto Sans TC", sans-serif';
  ctx.fillText(t('viz.pngTitle'), 36, 52);

  ctx.fillStyle = '#a9c0b1';
  ctx.font = '14px "Noto Sans TC", sans-serif';
  const subj = sessionMeta.subject_id || 'DEMO';
  const when = sessionMeta.finished ? new Date(sessionMeta.finished).toLocaleString(getDateLocale()) : new Date().toLocaleString(getDateLocale());
  ctx.fillText(t('viz.pngMeta', { subj, age: sessionMeta.age ?? '—', gender: getGenderLabel(sessionMeta.gender), when }), 36, 78);

  ctx.fillStyle = '#e9c07e';
  ctx.font = 'bold 15px "Noto Sans TC", sans-serif';
  ctx.fillText(t('viz.chart1Title'), 36, 112);
  ctx.drawImage(c1, 32, 122, W - 64, 310);

  ctx.fillText(t('viz.chart2Title'), 36, 462);
  ctx.drawImage(c2, 32, 472, 556, 310);

  ctx.fillText(t('viz.chart3Title'), 612, 462);
  ctx.drawImage(c3, 612, 472, 556, 310);

  const url = out.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(subj || 'DimSum').replace(/[^\w\-]/g, '_')}_RT_Profile_Charts.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast(t('viz.pngDoneToast'));
}

// =========================================================================
// Statistical Tables & KPI Cards Underneath the Charts
// =========================================================================
function renderDistributionTablesBelow() {
  const tbody = document.getElementById('distStatsTableBody');
  const logBody = document.getElementById('trialLogTableBody');
  const countLbl = document.getElementById('trialLogCountLabel');
  if (!tbody || !logBody) return;

  if (dataSource === 'empty' || !allRecordedTrials.length) {
    tbody.innerHTML = `<tr><td colspan="11" style="text-align:center;color:#7e9788;padding:18px">${t('table.empty')}</td></tr>`;
    logBody.innerHTML = '';
    if (countLbl) countLbl.textContent = t('table.logCount', { n: 0 });
    return;
  }

  const dist = computedDistributions || computeDistributionsFromTrials(allRecordedTrials);
  const m = computedMetrics;
  const f = (v, u = ' ms') => Number.isFinite(v) ? `${fmtNumber(v)}${u}` : '—';

  const rowsSpec = [
    { name: t('table.row.0'), color: STAGE_COLORS[0], st: dist.stats.s0, tot: dist.totals.s0, acc: dist.totals.s0 ? `${((dist.stats.s0.n / dist.totals.s0) * 100).toFixed(1)}%` : '—' },
    { name: t('table.row.1'), color: STAGE_COLORS[1], st: dist.stats.s1, tot: dist.totals.s1, acc: Number.isFinite(m.crt_acc_pct) ? `${m.crt_acc_pct.toFixed(1)}%` : '—' },
    { name: t('table.row.2'), color: STAGE_COLORS[2], st: dist.stats.s2, tot: dist.totals.s2, acc: Number.isFinite(m.gng_commission_pct) ? t('table.row.comm', { pct: m.gng_commission_pct.toFixed(1) }) : '—' },
    { name: t('table.row.3'), color: STAGE_COLORS[3], st: dist.stats.s3, tot: dist.totals.s3, acc: Number.isFinite(m.nback_balanced_acc_pct) ? `${m.nback_balanced_acc_pct.toFixed(1)}% BA` : '—' },
    { name: t('table.row.all'), color: '#f8dda9', st: dist.stats.all, tot: dist.totals.all, acc: Number.isFinite(m.qc_trim_pct) ? t('table.row.trim', { pct: m.qc_trim_pct.toFixed(1) }) : '—', overall: true }
  ];

  tbody.innerHTML = rowsSpec.map(r => {
    const s = r.st;
    const meanSd = Number.isFinite(s.mean) ? `${fmtNumber(s.mean)} ± ${Number.isFinite(s.sd) ? fmtNumber(s.sd) : '0.0'}` : '—';
    return `<tr class="${r.overall ? 'row-overall' : ''}">
      <td style="color:${r.color};font-weight:700">${r.name}</td>
      <td>${s.n} / ${r.tot}</td>
      <td>${f(s.min)}</td>
      <td>${f(s.p25)}</td>
      <td style="font-weight:800;color:#fff">${f(s.p50)}</td>
      <td>${meanSd}</td>
      <td>${f(s.p75)}</td>
      <td>${f(s.p90)}</td>
      <td>${f(s.iqr)}</td>
      <td>${f(s.cv_pct, '%')}</td>
      <td>${r.acc}</td>
    </tr>`;
  }).join('');

  const filtered = getFilteredTrialsForViz();
  if (countLbl) countLbl.textContent = t('table.logCount', { n: filtered.length });
  logBody.innerHTML = filtered.map((tr, i) => {
    const sIdx = Math.max(0, STAGE_KEYS.indexOf(tr.stage));
    const valid = isValidCleanTrial(tr);
    const statusTxt = tr.is_first ? t('table.log.warmup')
      : valid ? `<span style="color:#63d6ab">${t('table.log.valid')}</span>`
      : tr.error_type === 'None_CorrectInhibition' ? `<span style="color:#63d6ab">${t('table.log.inhibit')}</span>`
      : `<span style="color:#f2899c">✗ ${tr.error_type}</span>`;
    return `<tr>
      <td>#${i + 1}</td>
      <td style="color:${STAGE_COLORS[sIdx]}">${t('table.log.stageNum', { num: sIdx + 1 })}</td>
      <td>#${tr.trial_num}</td>
      <td>${getStimName(tr.stimulus)}</td>
      <td>${getActionLabel(tr.expected)}</td>
      <td>${getActionLabel(tr.actual)}</td>
      <td style="font-weight:700">${Number.isFinite(tr.rt_ms) ? fmtNumber(tr.rt_ms) + ' ms' : '—'}</td>
      <td>${statusTxt}</td>
    </tr>`;
  }).join('');
}

function renderReportMetrics() {
  const m = computedMetrics;
  const isSingle = sessionMeta.run_type === 'single_stage';
  const activeStage = isSingle ? Number(sessionMeta.stage_index) : null;
  const hasStage = (idx) => dataSource === 'empty' ? false : (!isSingle || activeStage === idx);
  const fmtStage = (v, unit = '', stageIdx = null) => {
    if (dataSource === 'empty') return '--' + unit;
    if (stageIdx !== null && !hasStage(stageIdx)) return t('kpi.notPlayed');
    return Number.isFinite(v) ? `${fmtNumber(v)}${unit}` : t('history.insufficient');
  };

  document.getElementById('metricSRT').textContent = fmtStage(m.srt_median_ms, ' ms', 0);
  document.getElementById('metricFPSNote').textContent = t('kpi.fpsNote', { fps: measuredFPS });
  document.getElementById('metricCRTMedian').textContent = fmtStage(m.crt_median_ms, ' ms', 1);
  document.getElementById('metricCRTSub').textContent = hasStage(1)
    ? t('kpi.s1SubAcc', { acc: fmtStage(m.crt_acc_pct, '%', 1) })
    : (dataSource === 'empty' ? t('kpi.s1SubEmpty') : t('kpi.s1SubMissing'));
  document.getElementById('metricCRTRevised').textContent = (hasStage(0) && hasStage(1))
    ? fmtStage(m.crt_revised_ms, ' ms')
    : (dataSource === 'empty' ? '-- ms' : t('kpi.diffNeedBoth'));
  document.getElementById('metricGNGIIV').textContent = hasStage(2)
    ? (Number.isFinite(m.gng_iiv_cv_pct) ? `${fmtNumber(m.gng_iiv_cv_pct)}%` : t('kpi.gngNeed30'))
    : (dataSource === 'empty' ? '-- %' : t('kpi.notPlayed'));
  document.getElementById('metricGNGDetail').textContent = hasStage(2)
    ? t('kpi.gngDetailVal', { med: fmtStage(m.gng_median_ms, ' ms', 2), comm: fmtStage(m.gng_commission_pct, '%', 2) })
    : (dataSource === 'empty' ? '-- ms / --%' : t('kpi.notPlayed'));
  document.getElementById('metricNBack').textContent = hasStage(3)
    ? `${fmtStage(m.nback_balanced_acc_pct, '% BA', 3)} / ${fmtStage(m.nback_median_ms, ' ms', 3)}`
    : (dataSource === 'empty' ? '--% (-- ms)' : t('kpi.notPlayed'));
  document.getElementById('metricQCTrim').textContent = dataSource === 'empty'
    ? t('kpi.qcTrimEmpty')
    : t('kpi.qcTrimVal', { pct: Number.isFinite(m.qc_trim_pct) ? fmtNumber(m.qc_trim_pct) : '0.0' });

  const cardMap = [
    ['cardMetricS0', hasStage(0)],
    ['cardMetricS1', hasStage(1)],
    ['cardMetricDiff', hasStage(0) && hasStage(1)],
    ['cardMetricS2IIV', hasStage(2)],
    ['cardMetricS2Detail', hasStage(2)],
    ['cardMetricS3', hasStage(3)]
  ];
  cardMap.forEach(([cardId, active]) => {
    const el = document.getElementById(cardId);
    if (el) el.classList.toggle('metric-inactive', dataSource !== 'empty' && isSingle && !active);
  });

  const singleNo = isSingle ? Number(sessionMeta.stage_index) + 1 : null;
  const scope = isSingle
    ? t('report.scopeSingle', { num: singleNo, name: getStageName(Number(sessionMeta.stage_index)) })
    : t('report.scopeFull');
  let saveNote = '';
  if (isSingle) {
    if (sessionMeta.result_saved === false) saveNote = t('report.save.notSaved');
    else if (sessionMeta.result_decision === 'keep_as_new') saveNote = t('report.save.kept');
    else if (sessionMeta.result_decision === 'overwrite_recent' || sessionMeta.result_decision === 'overwrite_same_stage') saveNote = t('report.save.overwritten');
    else if (resultDecisionPending) saveNote = t('report.save.pending');
  }
  document.getElementById('reportTitle').textContent = dataSource === 'measured' && isSingle
    ? t('report.title.single', { num: singleNo })
    : t(`report.title.${dataSource}`);
  document.getElementById('reportContext').textContent = dataSource === 'empty'
    ? t('report.ctx.empty')
    : dataSource === 'demo'
    ? t('report.ctx.demo')
    : t('report.ctx.summary', {
        subj: sessionMeta.subject_id,
        scope,
        mode: practiceMode ? t('report.practiceLabel') : getModeName(gameConfig.mode),
        trials: allRecordedTrials.length,
        int: interruptions,
        early: earlyTaps,
        gender: getGenderLabel(sessionMeta.gender),
        qc: m.quality_status || '—',
        save: saveNote
      });

  const disableExports = dataSource === 'empty';
  document.getElementById('btnExportFeaturesCSV').disabled = disableExports;
  document.getElementById('btnExportTrialsCSV').disabled = disableExports;
  document.getElementById('btnDownloadChartPNG').disabled = disableExports;
  const uploadBtn = document.getElementById('btnUploadCloud');
  if (uploadBtn) uploadBtn.disabled = disableExports || practiceMode || dataSource === 'demo';

  document.getElementById('metricGNGSub').textContent = hasStage(2)
    ? t('kpi.gngValidCount', { n: m.gng_valid_rt_n ?? 0 })
    : t('kpi.gngSubMissing');
  const resolveBtn = document.getElementById('btnResolveResult');
  if (resolveBtn) resolveBtn.classList.toggle('hidden', !resultDecisionPending);
  const replayPracticeBtn = document.getElementById('btnReplayPractice');
  if (replayPracticeBtn) replayPracticeBtn.classList.toggle('hidden', dataSource !== 'practice');
  const playAgainBtn = document.getElementById('btnPlayAgain');
  if (playAgainBtn) {
    playAgainBtn.textContent = dataSource === 'practice'
      ? t('report.btnStartFormalFromPractice')
      : (isSingle ? t('report.btnPlayStageAgain') : t('report.btnPlayAgain'));
  }

  drawAllVisualCharts();
  renderDistributionTablesBelow();

  const fbCard = document.getElementById('reportFeedbackCard');
  if (fbCard) {
    fbCard.classList.toggle('hidden', dataSource === 'empty' || dataSource === 'demo');
  }
  if (typeof syncFeedbackControlsUI === 'function') syncFeedbackControlsUI();
}
