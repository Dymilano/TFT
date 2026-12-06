/* ============================================================================
   DAINAM GAMES 2026 — DEDICATED STANDALONE LED STAGE CONTROLLER (led.html)
   Live Real-time Sync with index.html via localStorage + BroadcastChannel
   ============================================================================ */

let LED_SCENE = {
  mode: 'poster', // 'poster' | 'overall' | 'group' | 'rooms' | 'finals' | 'celebration'
  roundId: 1,
  groupId: 'R1-A',
  manualOverride: false
};
let ledLastRawState = '';
let ledClockInterval = null;
let ledFwAnimId = null;

function parseLedUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const sc = params.get('scene');
  const rd = params.get('round');
  const gp = params.get('group');
  if (sc) {
    LED_SCENE.mode = sc;
    if (rd) LED_SCENE.roundId = Number(rd) || 1;
    if (gp) LED_SCENE.groupId = gp;
  } else if (STATE?.ledScene) {
    LED_SCENE.mode = STATE.ledScene.mode || 'poster';
    LED_SCENE.roundId = STATE.ledScene.roundId || 1;
    LED_SCENE.groupId = STATE.ledScene.groupId || 'R1-A';
  }
}

function reloadFromStorage(fromRemote = false) {
  const raw = localStorage.getItem(STORAGE_KEY) || '';
  if (fromRemote && raw === ledLastRawState) return;
  ledLastRawState = raw;

  loadState();
  // Always keep dark broadcast look on LED stage
  document.documentElement.setAttribute('data-theme', 'dark');

  if (fromRemote && !LED_SCENE.manualOverride && STATE?.ledScene) {
    LED_SCENE.mode = STATE.ledScene.mode || LED_SCENE.mode;
    LED_SCENE.roundId = STATE.ledScene.roundId || LED_SCENE.roundId;
    LED_SCENE.groupId = STATE.ledScene.groupId || LED_SCENE.groupId;
  }

  renderLedStage();
}

function updateLedClockDisplay() {
  const t = STATE?.timer || { remainingSec: 300, running: false, targetTs: null };
  let sec = t.remainingSec ?? 300;
  if (t.running && t.targetTs) {
    sec = Math.max(0, Math.ceil((t.targetTs - Date.now()) / 1000));
  }
  const el = document.getElementById('ledBigClock');
  if (el) {
    el.textContent = formatTimer(sec);
    el.classList.toggle('urgent', sec <= 30);
  }
  const bigCenter = document.getElementById('ledCenterClock');
  if (bigCenter) {
    bigCenter.textContent = formatTimer(sec);
    bigCenter.classList.toggle('urgent', sec <= 30);
  }
  const btn = document.getElementById('ledDockTimerBtn');
  if (btn) btn.textContent = t.running ? 'Dừng đồng hồ' : 'Chạy đồng hồ';
}

function ledToggleTimer() {
  const t = STATE.timer || { remainingSec: 300, running: false, targetTs: null };
  if (t.running && t.targetTs) {
    const rem = Math.max(0, Math.ceil((t.targetTs - Date.now()) / 1000));
    STATE.timer = { remainingSec: rem, running: false, targetTs: null };
  } else {
    const rem = (t.remainingSec > 0) ? t.remainingSec : 300;
    STATE.timer = { remainingSec: rem, running: true, targetTs: Date.now() + rem * 1000 };
  }
  saveState();
  updateLedClockDisplay();
}

function ledResetTimer(sec = 300) {
  STATE.timer = { remainingSec: sec, running: false, targetTs: null };
  saveState();
  updateLedClockDisplay();
}

function ledToggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

function syncLedDockControls() {
  const sceneSel = document.getElementById('ledDockScene');
  const groupSel = document.getElementById('ledDockGroup');
  if (sceneSel) sceneSel.value = LED_SCENE.mode;

  if (groupSel) {
    let opts = '';
    [1, 2, 3, 4].forEach(rid => {
      STATE.rounds[rid].groups.forEach(g => {
        opts += `<option value="${rid}|${g.id}">V${rid} — ${escHtml(g.name)}</option>`;
      });
    });
    groupSel.innerHTML = opts;
    groupSel.style.display = LED_SCENE.mode === 'group' ? 'inline-block' : 'none';
    const cur = `${LED_SCENE.roundId}|${LED_SCENE.groupId}`;
    if ([...groupSel.options].some(o => o.value === cur)) groupSel.value = cur;
  }
}

function ledSwitchScene(mode) {
  LED_SCENE.mode = mode;
  LED_SCENE.manualOverride = true;
  if (mode === 'round2') { LED_SCENE.roundId = 2; }
  else if (mode === 'round3') { LED_SCENE.roundId = 3; }
  else if (mode === 'finals') { LED_SCENE.roundId = 4; LED_SCENE.groupId = 'R4-F'; }
  renderLedStage();
}

function ledSwitchGroup(val) {
  if (!val) return;
  const [rStr, gid] = val.split('|');
  LED_SCENE.roundId = Number(rStr);
  LED_SCENE.groupId = gid;
  LED_SCENE.manualOverride = true;
  renderLedStage();
}

/* ==================== LED PLAYER IGN HELPER ==================== */
function formatLedIgn(pid, compact = false) {
  const ign = STATE?.players?.[pid]?.ign;
  if (!ign) return '';
  return `<span class="led-ign-tag ${compact ? 'led-ign-compact' : ''}" title="${escHtml(ign)}">${escHtml(ign)}</span>`;
}

/* ==================== STAGE SCENE RENDERERS ==================== */
function renderLedStage() {
  syncLedDockControls();
  updateLedClockDisplay();

  // QR code
  const qrCanvas = document.getElementById('ledStageQrCanvas');
  if (qrCanvas && typeof drawQrToCanvas === 'function') {
    drawQrToCanvas(qrCanvas, buildQrPayload());
  }

  // Stop fireworks unless in celebration mode
  const fwCanvas = document.getElementById('ledFireworksCanvas');
  if (LED_SCENE.mode !== 'celebration') {
    if (fwCanvas) fwCanvas.style.display = 'none';
    if (ledFwAnimId) { cancelAnimationFrame(ledFwAnimId); ledFwAnimId = null; }
  }

  const body = document.getElementById('ledStageBody');
  const sub = document.getElementById('ledStageSubtitle');
  if (!body) return;

  if (LED_SCENE.mode === 'poster') {
    sub.textContent = `DANH SÁCH 5 BẢNG ĐẤU VÒNG 1 (${Object.keys(STATE.players).length} TUYỂN THỦ)`;
    renderLedPoster(body);
  } else if (LED_SCENE.mode === 'overall') {
    sub.textContent = 'BẢNG XẾP HẠNG TỔNG VÒNG 1 — 37 TUYỂN THỦ (CHỌN TOP 32 ĐI TIẾP)';
    renderLedOverall37(body);
  } else if (LED_SCENE.mode === 'round2') {
    sub.textContent = 'VÒNG 2 — 4 BẢNG ĐẤU A–D (32 TUYỂN THỦ • CHỌN TOP 4 MỖI BẢNG ĐI TIẾP)';
    renderLedRound2(body);
  } else if (LED_SCENE.mode === 'round3') {
    sub.textContent = 'VÒNG 3 — BÁN KẾT (2 BẢNG • 16 TUYỂN THỦ • CHỌN TOP 4 MỖI BẢNG VÀO CHUNG KẾT)';
    renderLedRound3(body);
  } else if (LED_SCENE.mode === 'rooms') {
    const rd = STATE.rounds[STATE.activeRound] || STATE.rounds[1];
    sub.textContent = `TẬP TRUNG VÀO PHÒNG THI ĐẤU — ${rd.name.toUpperCase()}`;
    renderLedRoomsCall(body, rd);
  } else if (LED_SCENE.mode === 'finals') {
    sub.textContent = 'CHUNG KẾT TỔNG — TOP 8 TRANH NGÔI VÔ ĐỊCH';
    renderLedFinals(body);
  } else if (LED_SCENE.mode === 'celebration') {
    sub.textContent = 'LỄ VINH DANH & TRAO GIẢI DAINAM GAMES 2026';
    renderLedCelebration(body);
  } else {
    renderLedSingleGroup(body, sub);
  }
}

function renderLedRoomsStrip(rd) {
  if (!rd?.groups?.length) return '';
  return `
    <div class="led-rooms-strip">
      ${rd.groups.map(g => {
        const stCls = g.status === 'locked' ? 'st-locked' : (g.status === 'pending' ? 'st-pending' : '');
        const stTxt = g.status === 'locked' ? 'ĐÃ KHÓA' : (g.status === 'pending' ? 'CHỜ XÁC NHẬN' : 'ĐANG THI ĐẤU');
        return `
          <div class="led-room-tile ${stCls}">
            <div class="rt-name">${escHtml(g.name)} — ${stTxt}</div>
            <div class="rt-id">${escHtml(g.roomId || 'CHƯA CÓ MÃ')}</div>
            <div class="rt-pass">MẬT KHẨU: ${escHtml(g.roomPass || '—')}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderLedPoster(body) {
  const rd = STATE.rounds[1];
  const overall = computeRound1Overall();
  const anyPlayed = overall.some(r => r.played > 0);
  const r1Done = isRound1OverallComplete();
  const ovMap = {};
  overall.forEach(r => { ovMap[r.pid] = r; });

  const colsHtml = rd.groups.map(group => {
    const { rows } = computeGroupStandings(group, 1);
    const list = anyPlayed ? rows : group.playerIds.map(pid => rows.find(r => r.pid === pid)).filter(Boolean);
    return `
      <div class="poster-col" style="background:#0c1528;border-color:#24385e;">
        <div class="poster-col-head" style="background:#11203d;cursor:default;">
          <div class="poster-col-title-row">
            <span class="poster-col-title" style="font-size:18px;color:#facc15;">${escHtml(group.name)}</span>
            <span style="font-size:12px;color:#38bdf8;font-weight:700;">${group.size} VĐV</span>
          </div>
          <div class="poster-col-room" style="font-size:13px;color:#cbd5e1;margin-top:4px;">
            ID: <strong>${escHtml(group.roomId || '—')}</strong> | PW: <strong style="color:#facc15;">${escHtml(group.roomPass || '—')}</strong>
          </div>
        </div>
        <div class="poster-pill-list">
          ${list.map((r, i) => {
            const ov = ovMap[r.pid];
            const cls = r.isDQ ? 'pill-elim' : (r1Done ? (ov && ov.overallRank <= 32 ? 'pill-top' : 'pill-elim') : '');
            return `
              <div class="poster-pill ${cls}" style="padding:10px 12px;font-size:15px;cursor:default;">
                <span class="poster-pill-name led-poster-name-wrap">
                  <span style="color:#64748b;font-family:var(--font-mono);font-size:12px;margin-right:6px;flex-shrink:0;">${anyPlayed ? '#' + r.rank : (i + 1) + '.'}</span>
                  <span class="led-real-name">${escHtml(getPlayerDisplayName(r.pid))}</span>
                  ${formatLedIgn(r.pid, true)}
                </span>
                ${anyPlayed ? `<span class="poster-pill-pts" style="font-size:14px;flex-shrink:0;margin-left:6px;">${r.points}đ</span>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');

  body.innerHTML = `<div class="poster-grid">${colsHtml}</div>`;
}

function renderLedRound2(body) {
  const rd = STATE.rounds[2];
  if (!rd?.groups?.length) {
    body.innerHTML = `<div style="text-align:center;padding:80px 20px;font-size:22px;color:#94a3b8;">Chưa chốt Vòng 1 — Danh sách 4 bảng Vòng 2 chưa được khởi tạo.</div>`;
    return;
  }

  const colsHtml = rd.groups.map(group => {
    const { rows, scoringComplete, gamesCount } = computeGroupStandings(group, 2);
    const anyPlayed = rows.some(r => r.played > 0);
    const list = anyPlayed ? rows : group.playerIds.map(pid => rows.find(r => r.pid === pid)).filter(Boolean);
    const stTxt = group.status === 'locked' ? 'ĐÃ KHÓA' : (group.status === 'pending' ? 'CHỜ XÁC NHẬN' : 'ĐANG ĐẤU');
    const stCol = group.status === 'locked' ? '#10b981' : '#38bdf8';

    return `
      <div class="poster-col" style="background:#0c1528;border-color:#24385e;">
        <div class="poster-col-head" style="background:#11203d;cursor:default;">
          <div class="poster-col-title-row">
            <span class="poster-col-title" style="font-size:20px;color:#facc15;">${escHtml(group.name)}</span>
            <span style="font-size:12px;color:${stCol};font-weight:800;">${stTxt}</span>
          </div>
          <div class="poster-col-room" style="font-size:13px;color:#cbd5e1;margin-top:4px;">
            ID: <strong>${escHtml(group.roomId || '—')}</strong> | PW: <strong style="color:#facc15;">${escHtml(group.roomPass || '—')}</strong>
          </div>
        </div>
        <div class="poster-pill-list">
          ${list.map((r, i) => {
            const pass = !r.isDQ && r.rank <= 4;
            const cls = r.isDQ ? 'pill-elim' : (scoringComplete ? (pass ? 'pill-top' : 'pill-elim') : '');
            const dividerStyle = (i === 3) ? 'margin-bottom:8px;border-bottom:2px dashed #eab308;' : '';
            return `
              <div class="poster-pill ${cls}" style="padding:11px 13px;font-size:16px;cursor:default;${dividerStyle}">
                <span class="poster-pill-name led-poster-name-wrap">
                  <span style="color:${anyPlayed && r.rank <= 4 ? '#10b981' : '#64748b'};font-family:var(--font-mono);font-size:13px;font-weight:800;margin-right:6px;flex-shrink:0;">${anyPlayed ? '#' + r.rank : (i + 1) + '.'}</span>
                  <span class="led-real-name">${escHtml(getPlayerDisplayName(r.pid))}</span>
                  ${formatLedIgn(r.pid, true)}
                </span>
                ${anyPlayed ? `<span class="poster-pill-pts" style="font-size:15px;flex-shrink:0;margin-left:6px;">${r.points}đ</span>` : ''}
              </div>
            `;
          }).join('')}
        </div>
        <div style="padding:8px 12px;border-top:1px solid #1e2f50;font-size:11.5px;color:#94a3b8;display:flex;justify-content:space-between;">
          <span>Chọn Top 4 đi tiếp Bán Kết</span>
          <span>${anyPlayed ? `${Math.max(...rows.map(x => x.played))}/${gamesCount} ván` : `${group.size} VĐV`}</span>
        </div>
      </div>
    `;
  }).join('');

  body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;">${colsHtml}</div>`;
}

function renderLedRound3(body) {
  const rd = STATE.rounds[3];
  if (!rd?.groups?.length) {
    body.innerHTML = `<div style="text-align:center;padding:80px 20px;font-size:22px;color:#94a3b8;">Chưa chốt Vòng 2 — Danh sách 2 bảng Bán Kết chưa được khởi tạo.</div>`;
    return;
  }

  const panelsHtml = rd.groups.map(group => {
    const { rows, scoringComplete, gamesCount } = computeGroupStandings(group, 3);
    const anyPlayed = rows.some(r => r.played > 0);
    const stTxt = group.status === 'locked' ? 'ĐÃ KHÓA' : (group.status === 'pending' ? 'CHỜ XÁC NHẬN' : 'ĐANG THI ĐẤU');
    let gHeads = '';
    for (let i = 0; i < gamesCount; i++) gHeads += `<th>V${i + 1}</th>`;

    const tbody = rows.map((r, idx) => {
      const pass = !r.isDQ && r.rank <= 4;
      const cls = r.isDQ ? 'row-elim' : (scoringComplete ? ((pass ? 'row-pass' : 'row-elim') + (idx === 3 ? ' cutoff-divider' : '')) : (idx === 3 && anyPlayed ? 'cutoff-divider' : ''));
      const stBadge = r.isDQ
        ? '<span class="badge badge-elim">DQ</span>'
        : (scoringComplete
          ? (pass ? '<span class="badge badge-pass">CHUNG KẾT</span>' : '<span class="badge badge-elim">LOẠI</span>')
          : (r.played > 0 ? `<span class="badge badge-playing">${r.played}/${gamesCount}</span>` : '<span class="badge badge-neutral">Chờ KQ</span>'));

      let gCells = '';
      for (let i = 0; i < gamesCount; i++) {
        const v = r.scores[i];
        const n = (v === null || v === undefined || v === '') ? null : Number(v);
        const c = n === 1 ? 'val-1' : (n >= 2 && n <= 4 ? 'val-top4' : (n === 0 ? 'val-0' : ''));
        gCells += `<td><span class="score-chip ${c}">${n === null ? '-' : (n === 0 ? '0' : '#' + n)}</span></td>`;
      }

      return `
        <tr class="${cls}">
          <td class="rank-cell ${anyPlayed && r.rank <= 3 ? 'rank-' + r.rank : ''}">#${r.rank}</td>
          <td class="text-left" style="font-weight:800;font-size:15.5px;">
            <div class="led-name-inline"><span>${escHtml(getPlayerDisplayName(r.pid))}</span>${formatLedIgn(r.pid, true)}</div>
          </td>
          ${gCells}
          <td class="pts-cell" style="font-size:18px;">${r.points}</td>
          <td>${stBadge}</td>
        </tr>
      `;
    }).join('');

    return `
      <div style="background:#0c1528;border:1px solid #24385e;border-top:3px solid #eab308;border-radius:8px;overflow:hidden;">
        <div style="padding:12px 16px;background:#11203d;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <span style="font-size:20px;font-weight:900;color:#facc15;letter-spacing:0.5px;">${escHtml(group.name.toUpperCase())}</span>
            <span style="margin-left:10px;font-size:12px;font-weight:700;color:#38bdf8;">${stTxt}</span>
          </div>
          <div style="font-family:var(--font-mono);font-size:14px;color:#cbd5e1;">
            ID: <strong style="color:#ffffff;">${escHtml(group.roomId || '—')}</strong> &nbsp;|&nbsp; PW: <strong style="color:#facc15;">${escHtml(group.roomPass || '—')}</strong>
          </div>
        </div>
        <div class="table-wrap" style="border:none;border-radius:0;">
          <table class="esports-table">
            <thead>
              <tr><th>Hạng</th><th class="text-left">Tuyển thủ</th>${gHeads}<th>Điểm</th><th>Trạng thái</th></tr>
            </thead>
            <tbody>${tbody}</tbody>
          </table>
        </div>
      </div>
    `;
  }).join('');

  body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:18px;">${panelsHtml}</div>`;
}

function renderLedOverall37(body) {
  const all = computeRound1Overall();
  const r1Done = isRound1OverallComplete();
  const left = all.slice(0, 19);
  const right = all.slice(19);

  const makeTable = rows => `
    <div class="table-wrap" style="background:#0c1528;">
      <table class="esports-table">
        <thead>
          <tr>
            <th>Hạng</th>
            <th class="text-left">Tuyển thủ</th>
            <th>Bảng</th>
            <th>Điểm</th>
            <th>T1 / T2</th>
            <th>Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => {
            const pass = !r.isDQ && r.overallRank <= 32;
            const cls = r.isDQ ? 'row-elim' : (r1Done ? ((pass ? 'row-pass' : 'row-elim') + (r.overallRank === 32 ? ' cutoff-divider' : '')) : '');
            const stHtml = r.isDQ
              ? '<span class="badge badge-elim">BỊ LOẠI (DQ)</span>'
              : (r1Done
                ? (pass ? '<span class="badge badge-pass">ĐI TIẾP</span>' : '<span class="badge badge-elim">LOẠI</span>')
                : (r.played > 0 ? `<span class="badge badge-playing">${r.played}/4 ván</span>` : '<span class="badge badge-neutral">Chờ KQ</span>'));
            return `
              <tr class="${cls}">
                <td class="rank-cell ${r.played > 0 && r.overallRank <= 3 ? 'rank-' + r.overallRank : ''}">#${r.overallRank}</td>
                <td class="text-left" style="font-weight:700;font-size:15px;${r.isDQ ? 'text-decoration:line-through;opacity:0.6;' : ''}">
                  <div class="led-name-inline"><span>${escHtml(getPlayerDisplayName(r.pid))}</span>${formatLedIgn(r.pid, true)}</div>
                </td>
                <td><span class="badge badge-group">${escHtml(r.groupName)}</span></td>
                <td class="pts-cell" style="font-size:17px;">${r.points}</td>
                <td class="tb-cell">${r.top1} / ${r.top2}</td>
                <td>${stHtml}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;

  body.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;">
      ${makeTable(left)}
      ${makeTable(right)}
    </div>
  `;
}

function renderLedRoomsCall(body, rd) {
  const t = STATE?.timer || { remainingSec: 300 };
  const sec = (t.running && t.targetTs) ? Math.max(0, Math.ceil((t.targetTs - Date.now()) / 1000)) : (t.remainingSec ?? 300);
  body.innerHTML = `
    <div style="max-width:1360px;margin:0 auto;">
      <div style="text-align:center;padding:28px 20px;margin-bottom:24px;background:#0c1528;border:1px solid #24385e;border-top:4px solid #eab308;border-radius:10px;">
        <div style="font-size:14px;font-weight:800;letter-spacing:2px;color:#38bdf8;text-transform:uppercase;">TUYỂN THỦ VUI LÒNG VÀO ĐÚNG SẢNH THI ĐẤU TRƯỚC KHI HẾT GIỜ</div>
        <div id="ledCenterClock" style="font-family:var(--font-mono);font-size:112px;font-weight:900;color:#facc15;line-height:1.05;margin:10px 0;">${formatTimer(sec)}</div>
        <div style="font-size:15px;color:#94a3b8;">${escHtml(rd.name.toUpperCase())} — ${escHtml(rd.desc)}</div>
      </div>
      ${renderLedRoomsStrip(rd)}
    </div>
  `;
}

function renderLedSingleGroup(body, sub) {
  const rd = STATE.rounds[LED_SCENE.roundId] || STATE.rounds[1];
  const group = rd.groups.find(g => g.id === LED_SCENE.groupId) || rd.groups[0];
  if (!group) {
    body.innerHTML = `<div style="text-align:center;padding:60px;font-size:20px;color:#94a3b8;">Bảng đấu chưa được khởi tạo.</div>`;
    return;
  }

  sub.textContent = `${rd.name.toUpperCase()} — ${group.name.toUpperCase()} | MÃ PHÒNG: ${group.roomId || '—'} | PASS: ${group.roomPass || '—'}`;
  const { rows, gamesCount, scoringComplete } = computeGroupStandings(group, rd.id);
  const r1Done = rd.id === 1 ? isRound1OverallComplete() : false;
  const ovMap = {};
  if (rd.id === 1) computeRound1Overall().forEach(x => { ovMap[x.pid] = x; });

  let gHeads = '';
  for (let i = 0; i < gamesCount; i++) gHeads += `<th>Ván ${i + 1}</th>`;

  const tbody = rows.map(r => {
    let cls = '';
    let stBadge = '';
    if (r.isDQ) {
      cls = 'row-elim';
      stBadge = '<span class="badge badge-elim">BỊ LOẠI (DQ)</span>';
    } else if (rd.id === 4) {
      if (r.isChampion) { cls = 'row-champion'; stBadge = '<span class="badge badge-champ">VÔ ĐỊCH</span>'; }
      else if (r.inCheckmate) { cls = 'row-checkmate'; stBadge = '<span class="badge badge-checkmate">CHECKMATE</span>'; }
      else if (scoringComplete && r.rank <= 3) { cls = 'row-pass'; stBadge = `<span class="badge badge-pass">TOP ${r.rank}</span>`; }
      else stBadge = r.played > 0 ? `<span class="badge badge-group">HẠNG ${r.rank}</span>` : '<span class="badge badge-neutral">Chờ KQ</span>';
    } else if (rd.id === 1) {
      if (r1Done) {
        const pass = ovMap[r.pid] && ovMap[r.pid].overallRank <= 32;
        cls = pass ? 'row-pass' : 'row-elim';
        stBadge = pass ? '<span class="badge badge-pass">ĐI TIẾP</span>' : '<span class="badge badge-elim">LOẠI</span>';
      } else {
        stBadge = r.played > 0 ? `<span class="badge badge-playing">${r.played}/${gamesCount} ván</span>` : '<span class="badge badge-neutral">Chờ KQ</span>';
      }
    } else {
      if (scoringComplete) {
        const pass = r.rank <= 4;
        cls = pass ? 'row-pass' : 'row-elim';
        stBadge = pass ? '<span class="badge badge-pass">ĐI TIẾP</span>' : '<span class="badge badge-elim">LOẠI</span>';
      } else {
        stBadge = r.played > 0 ? `<span class="badge badge-playing">${r.played}/${gamesCount} ván</span>` : '<span class="badge badge-neutral">Chờ KQ</span>';
      }
    }

    let gCells = '';
    for (let i = 0; i < gamesCount; i++) {
      const v = r.scores[i];
      if (v === null || v === undefined || v === '') gCells += `<td><span class="score-chip">-</span></td>`;
      else {
        const n = Number(v);
        const c = n === 1 ? 'val-1' : (n >= 2 && n <= 4 ? 'val-top4' : (n === 0 ? 'val-0' : ''));
        gCells += `<td><span class="score-chip ${c}" style="font-size:15px;min-width:38px;height:32px;">${n === 0 ? '0' : '#' + n}</span></td>`;
      }
    }
    return `
      <tr class="${cls}">
        <td class="rank-cell ${r.played > 0 && r.rank <= 3 ? 'rank-' + r.rank : ''}">#${r.rank}</td>
        <td class="text-left" style="font-weight:800;">
          <div class="led-name-inline"><span>${escHtml(getPlayerDisplayName(r.pid))}</span>${formatLedIgn(r.pid, false)}</div>
        </td>
        ${gCells}
        <td class="pts-cell">${r.points}</td>
        <td class="tb-cell">${r.top1}</td>
        <td class="tb-cell">${r.top2}</td>
        <td>${stBadge}</td>
      </tr>
    `;
  }).join('');

  body.innerHTML = `
    ${renderLedRoomsStrip({ groups: [group] })}
    <div class="table-wrap" style="background:#0c1528;">
      <table class="esports-table led-stage-table">
        <thead>
          <tr><th>Hạng</th><th class="text-left">Tuyển thủ</th>${gHeads}<th>Tổng điểm</th><th>T1</th><th>T2</th><th>Trạng thái</th></tr>
        </thead>
        <tbody>${tbody}</tbody>
      </table>
    </div>
  `;
}

function renderLedFinals(body) {
  const group = STATE.rounds[4]?.groups?.[0];
  if (!group) {
    body.innerHTML = `<div style="text-align:center;padding:80px;font-size:22px;color:#94a3b8;">Vòng Chung Kết Tổng chưa bắt đầu.</div>`;
    return;
  }
  const { rows, championPid, gamesCount } = computeGroupStandings(group, 4);
  const p1 = rows[0], p2 = rows[1], p3 = rows[2];
  const anyPlayed = rows.some(r => r.played > 0);
  const pod = (r, pos, label) => `
    <div class="podium-card podium-${pos}" style="background:#0c1528;">
      <div class="podium-label">${label}</div>
      <div class="podium-name" style="font-size:${pos === 1 ? '28px' : '22px'};cursor:default;">
        ${anyPlayed && r ? `<span class="led-podium-name-inline"><span>${escHtml(getPlayerDisplayName(r.pid))}</span>${formatLedIgn(r.pid, false)}</span>` : 'Đang tranh tài'}
      </div>
      <div class="podium-pts" style="font-size:${pos === 1 ? '32px' : '24px'};">${r ? r.points : 0} ĐIỂM</div>
      <div class="podium-meta">Top 1: ${r?.top1 || 0} | Top 2: ${r?.top2 || 0}</div>
    </div>
  `;

  let gHeads = '';
  for (let i = 0; i < gamesCount; i++) gHeads += `<th>V${i + 1}</th>`;

  body.innerHTML = `
    <div class="podium-grid" style="margin-bottom:20px;">
      ${pod(p2, 2, 'HẠNG 2 — Á QUÂN')}
      ${pod(p1, 1, championPid ? 'QUÁN QUÂN DAINAM GAMES 2026' : 'HẠNG 1 — DẪN ĐẦU')}
      ${pod(p3, 3, 'HẠNG 3 — QUÝ QUÂN')}
    </div>
    <div class="table-wrap" style="background:#0c1528;">
      <table class="esports-table led-stage-table">
        <thead><tr><th>Hạng</th><th class="text-left">Tuyển thủ</th>${gHeads}<th>Điểm</th><th>Trạng thái</th></tr></thead>
        <tbody>
          ${rows.map(r => {
            let cells = '';
            for (let i = 0; i < gamesCount; i++) {
              const v = r.scores[i];
              const n = (v === null || v === undefined || v === '') ? null : Number(v);
              const c = n === 1 ? 'val-1' : (n >= 2 && n <= 4 ? 'val-top4' : (n === 0 ? 'val-0' : ''));
              cells += `<td><span class="score-chip ${c}">${n === null ? '-' : (n === 0 ? '0' : '#' + n)}</span></td>`;
            }
            const badge = r.isChampion ? '<span class="badge badge-champ">VÔ ĐỊCH</span>'
              : (r.inCheckmate ? '<span class="badge badge-checkmate">CHECKMATE</span>' : `<span class="badge badge-group">HẠNG ${r.rank}</span>`);
            return `
              <tr class="${r.isChampion ? 'row-champion' : (r.inCheckmate ? 'row-checkmate' : '')}">
                <td class="rank-cell ${r.rank <= 3 ? 'rank-' + r.rank : ''}">#${r.rank}</td>
                <td class="text-left" style="font-weight:800;">
          <div class="led-name-inline"><span>${escHtml(getPlayerDisplayName(r.pid))}</span>${formatLedIgn(r.pid, false)}</div>
        </td>
                ${cells}
                <td class="pts-cell">${r.points}</td>
                <td>${badge}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderLedCelebration(body) {
  let top3 = [];
  if (STATE.rounds[4].groups.length) {
    top3 = computeGroupStandings(STATE.rounds[4].groups[0], 4).rows.slice(0, 3);
  } else {
    top3 = computeRound1Overall().slice(0, 3);
  }
  const awards = computeTournamentAwards();
  const p1 = top3[0], p2 = top3[1], p3 = top3[2];

  const card = (r, pos, label, reward) => `
    <div class="podium-card podium-${pos}" style="background:rgba(12,21,40,0.88);position:relative;z-index:10;">
      <div class="podium-label" style="font-size:13px;">${label}</div>
      <div class="podium-name" style="font-size:${pos === 1 ? '34px' : '24px'};cursor:default;margin:10px 0;">
        ${r ? `<span class="led-podium-name-inline"><span>${escHtml(getPlayerDisplayName(r.pid))}</span>${formatLedIgn(r.pid, false)}</span>` : '—'}
      </div>
      <div class="podium-pts" style="font-size:${pos === 1 ? '36px' : '26px'};">${r ? r.points + ' ĐIỂM' : '—'}</div>
      <div style="font-size:14px;color:#facc15;font-weight:700;margin-top:8px;">${escHtml(reward || '')}</div>
    </div>
  `;

  body.innerHTML = `
    <div style="position:relative;z-index:10;max-width:1320px;margin:18px auto 0;text-align:center;">
      <div style="font-size:15px;font-weight:800;letter-spacing:3px;color:#38bdf8;text-transform:uppercase;">CHÚC MỪNG CÁC TUYỂN THỦ XUẤT SẮC NHẤT</div>
      <h1 style="font-size:52px;font-weight:900;color:#facc15;letter-spacing:1.5px;margin:6px 0 28px;">VINH DANH DAINAM GAMES 2026</h1>
      <div class="podium-grid" style="gap:22px;margin-bottom:28px;">
        ${card(p2, 2, 'HẠNG 2 — Á QUÂN', STATE.prizes[1]?.reward)}
        ${card(p1, 1, 'QUÁN QUÂN — NHÀ VÔ ĐỊCH', STATE.prizes[0]?.reward)}
        ${card(p3, 3, 'HẠNG 3 — QUÝ QUÂN', STATE.prizes[2]?.reward)}
      </div>
      ${awards.mostWins ? `
        <div style="display:inline-block;padding:12px 28px;background:rgba(12,21,40,0.9);border:1px solid #eab308;border-radius:6px;font-size:16px;font-weight:700;">
          VUA TOP 1 GIẢI ĐẤU: <span style="color:#facc15;">${escHtml(awards.mostWins.displayName)}</span> ${formatLedIgn(awards.mostWins.pid, false)} (${awards.mostWins.top1All} lần Top 1 | Avg #${awards.mostWins.avgPlace})
        </div>
      ` : ''}
    </div>
  `;

  startLedFireworks();
}

function startLedFireworks() {
  const canvas = document.getElementById('ledFireworksCanvas');
  if (!canvas) return;
  canvas.style.display = 'block';
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ['#facc15', '#38bdf8', '#10b981', '#ffffff', '#f59e0b'];
  const particles = [];
  const burst = (x, y) => {
    const col = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 42; i++) {
      const ang = (Math.PI * 2 * i) / 42 + Math.random() * 0.12;
      const spd = 2 + Math.random() * 4.8;
      particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, alpha: 1, decay: 0.014 + Math.random() * 0.01, size: 2 + Math.random() * 2.2, color: col });
    }
  };
  let frame = 0;
  burst(canvas.width * 0.25, canvas.height * 0.25);
  burst(canvas.width * 0.75, canvas.height * 0.25);

  const loop = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (frame % 42 === 0) burst(canvas.width * (0.15 + Math.random() * 0.7), canvas.height * (0.14 + Math.random() * 0.35));
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.alpha -= p.decay;
      if (p.alpha <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    frame++;
    ledFwAnimId = requestAnimationFrame(loop);
  };
  if (ledFwAnimId) cancelAnimationFrame(ledFwAnimId);
  loop();
}

/* ==================== LIVE SYNC BOOTSTRAP ==================== */
window.addEventListener('DOMContentLoaded', () => {
  loadState();
  document.documentElement.setAttribute('data-theme', 'dark');
  parseLedUrlParams();
  ledLastRawState = localStorage.getItem(STORAGE_KEY) || '';
  renderLedStage();

  // 1. Live sync via BroadcastChannel (same origin / modern browsers)
  if (syncChannel) {
    syncChannel.onmessage = () => reloadFromStorage(true);
  }
  // 2. Live sync via localStorage storage event (cross-tab)
  window.addEventListener('storage', e => {
    if (e.key === STORAGE_KEY) reloadFromStorage(true);
  });
  // 3. Lightweight poll fallback (ensures sync even on file:// tabs + smooth clock ticks)
  ledClockInterval = setInterval(() => {
    updateLedClockDisplay();
    const curRaw = localStorage.getItem(STORAGE_KEY) || '';
    if (curRaw !== ledLastRawState) reloadFromStorage(true);
  }, 500);
  // 4. Optional Firebase Realtime Database cloud sync (when FIREBASE_DB_URL is set)
  if (typeof pullCloudState === 'function' && getFirebaseEndpoint()) {
    const syncEl = document.getElementById('ledSyncStatus');
    if (syncEl) syncEl.textContent = 'SYNC: CLOUD LIVE';
    const applyCloudLed = () => {
      ledLastRawState = localStorage.getItem(STORAGE_KEY) || '';
      if (!LED_SCENE.manualOverride && STATE?.ledScene) {
        LED_SCENE.mode = STATE.ledScene.mode || LED_SCENE.mode;
        LED_SCENE.roundId = STATE.ledScene.roundId || LED_SCENE.roundId;
        LED_SCENE.groupId = STATE.ledScene.groupId || LED_SCENE.groupId;
      }
      renderLedStage();
    };
    pullCloudState(applyCloudLed);
    setInterval(() => pullCloudState(applyCloudLed), 3000);
  }
});
