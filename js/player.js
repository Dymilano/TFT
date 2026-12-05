/* ============================================================================
   DAINAM GAMES 2026 — STANDALONE PLAYER PORTAL (player.html)
   Read-Only Live View: Groups & Standings (No Room ID/Pass) | Full Official Rules | Penalties
   ============================================================================ */

let PLAYER_TAB = 'standings'; // 'standings' | 'seating' | 'rules' | 'penalties'
let PLAYER_SUB = 'groups';    // 'groups' | 'r1_overall' | 'r2' | 'r3' | 'r4' | 'schedule'
let PLAYER_QUERY = '';
let playerLastRaw = '';

function playerToggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  const next = cur === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  const btn = document.getElementById('btnThemeToggle');
  if (btn) btn.textContent = next === 'light' ? 'Giao diện: Sáng' : 'Giao diện: Tối';
}

function updatePlayerClock() {
  const t = STATE?.timer || { remainingSec: 300, running: false, targetTs: null };
  let sec = t.remainingSec ?? 300;
  if (t.running && t.targetTs) {
    sec = Math.max(0, Math.ceil((t.targetTs - Date.now()) / 1000));
  }
  const el = document.getElementById('playerTimerDisplay');
  if (el) {
    el.textContent = formatTimer(sec);
    el.classList.toggle('urgent', sec <= 30);
  }
}

function switchPlayerTab(tab) {
  PLAYER_TAB = tab;
  document.querySelectorAll('#playerMainTabs .player-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  renderPlayerView();
}

function switchPlayerSub(sub) {
  PLAYER_SUB = sub;
  renderPlayerView();
}

function onPlayerLookup(val) {
  PLAYER_QUERY = val || '';
  renderPlayerLookup();
}

function clearPlayerLookup() {
  PLAYER_QUERY = '';
  const inp = document.getElementById('playerLookupInput');
  if (inp) inp.value = '';
  renderPlayerLookup();
}

function findPlayerCurrentLobby(pid) {
  for (let rid = 4; rid >= 1; rid--) {
    const rd = STATE.rounds[rid];
    for (const g of rd.groups) {
      if (g.playerIds.includes(pid)) {
        const { rows, scoringComplete, gamesCount } = computeGroupStandings(g, rid);
        const row = rows.find(x => x.pid === pid);
        return { rid, roundName: rd.name, group: g, row, scoringComplete, gamesCount };
      }
    }
  }
  return null;
}

function renderPlayerLookup() {
  const box = document.getElementById('playerLookupResult');
  if (!box) return;
  const q = normalizeVN(PLAYER_QUERY);
  if (q.length < 2) {
    box.innerHTML = '';
    return;
  }

  const matches = Object.values(STATE.players).filter(p => {
    const hay = normalizeVN(`${p.name} ${p.originalName} ${p.subName} ${p.ign} ${p.studentId || ''} ${p.className}`);
    return hay.includes(q);
  }).slice(0, 4);

  if (!matches.length) {
    box.innerHTML = `<div style="margin-top:10px;font-size:12.5px;color:var(--text-muted);">Không tìm thấy tuyển thủ khớp với "${escHtml(PLAYER_QUERY)}".</div>`;
    return;
  }

  box.innerHTML = matches.map(p => {
    const ck = getCheckinMeta(p.status, p.subName);
    const cur = findPlayerCurrentLobby(p.id);
    const vSum = getPlayerViolationSummary(p.id);
    const seat = getPlayerSeatInfo(p.id);
    const gStr = cur?.row
      ? cur.row.scores.slice(0, cur.gamesCount).map(v => (v === null || v === undefined || v === '') ? '-' : (Number(v) === 0 ? '0' : '#' + v)).join(' | ')
      : '-';
    const lobbyStatus = cur?.group?.status === 'locked'
      ? 'Đã khóa điểm'
      : (cur?.group?.status === 'pending' ? 'Chờ xác nhận' : 'Đang thi đấu');

    return `
      <div style="margin-top:12px;padding:12px 14px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <div>
            <strong style="font-size:15px;">${escHtml(getPlayerDisplayName(p.id))}</strong>
            ${p.ign ? `<span class="player-ign-tag" style="margin-left:6px;">${escHtml(p.ign)}</span>` : ''}
            ${p.studentId ? `<span style="font-size:11.5px;color:var(--text-muted);margin-left:6px;font-family:var(--font-mono);">MSV: ${escHtml(p.studentId)}</span>` : ''}
            ${p.className ? `<span style="font-size:11.5px;color:var(--text-muted);margin-left:6px;">| ${escHtml(p.className)}</span>` : ''}
          </div>
          <span class="badge ${ck.badgeCls}">${escHtml(ck.label)}</span>
        </div>
        <div class="player-me-result">
          <div style="padding:8px 10px;background:var(--bg-card);border:1px solid var(--border);border-radius:5px;">
            <div style="font-size:10.5px;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Bảng đấu hiện tại</div>
            <div style="font-weight:800;margin-top:2px;">${cur ? `${escHtml(cur.roundName)} — ${escHtml(cur.group.name)}` : 'Bảng ' + escHtml(p.initialGroup)}</div>
            <div style="font-size:11.5px;color:var(--accent);margin-top:2px;">
              Trạng thái: ${lobbyStatus}${cur?.group?.refereeName ? ' | Trọng tài: ' + escHtml(cur.group.refereeName) : ''}
            </div>
          </div>
          <div style="padding:8px 10px;background:var(--bg-card);border:1px solid var(--border);border-radius:5px;">
            <div style="font-size:10.5px;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Vị trí chỗ ngồi (HT1 GD 2)</div>
            <div style="font-weight:800;color:var(--accent);margin-top:2px;">${seat ? escHtml(seat.label) : 'Chưa xếp chỗ'}</div>
            <div style="margin-top:4px;">
              ${seat ? `<button class="btn btn-xs btn-cyan" onclick="focusPlayerSeatInPortal('${p.id}')">Xem trên sơ đồ</button>` : ''}
            </div>
          </div>
          <div style="padding:8px 10px;background:var(--bg-card);border:1px solid var(--border);border-radius:5px;">
            <div style="font-size:10.5px;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Điểm &amp; Kết quả ván</div>
            <div style="font-family:var(--font-mono);font-weight:800;color:var(--gold);margin-top:2px;">
              ${cur?.row ? `${cur.row.points} điểm (Hạng #${cur.row.rank} bảng)` : '0 điểm'}
            </div>
            <div style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);margin-top:2px;">Các ván: ${gStr}</div>
          </div>
          <div style="padding:8px 10px;background:var(--bg-card);border:1px solid var(--border);border-radius:5px;">
            <div style="font-size:10.5px;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Vi phạm &amp; Tiền cọc</div>
            <div style="font-family:var(--font-mono);font-weight:800;color:${vSum.totalFine ? 'var(--red)' : 'var(--emerald)'};margin-top:2px;">
              Cọc còn lại: ${formatVnd(vSum.depositRemaining)}
            </div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">
              Số vi phạm: ${vSum.count} ${vSum.totalFine ? `| Đã trừ: -${formatVnd(vSum.totalFine)}` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

/* ==================== MAIN PORTAL RENDERER ==================== */
function renderPlayerView() {
  const root = document.getElementById('playerViewRoot');
  if (!root) return;
  renderPlayerLookup();

  if (PLAYER_TAB === 'seating') {
    renderSeatingChartView(root, false);
  } else if (PLAYER_TAB === 'rules') {
    renderPlayerRulesTab(root);
  } else if (PLAYER_TAB === 'penalties') {
    renderPlayerPenaltiesTab(root);
  } else {
    renderPlayerStandingsTab(root);
  }
}

/* ==================== TAB 1: GROUPS, STANDINGS & SCHEDULE (NO ROOM ID/PASS) ==================== */
function renderPlayerStandingsTab(root) {
  const subBar = `
    <div class="pacing-bar">
      <div class="pacing-chips">
        <button class="subtab-chip ${PLAYER_SUB === 'groups' ? 'active' : ''}" onclick="switchPlayerSub('groups')">5 Bảng Vòng 1</button>
        <button class="subtab-chip ${PLAYER_SUB === 'r1_overall' ? 'active' : ''}" onclick="switchPlayerSub('r1_overall')">BXH Tổng 37 VĐV</button>
        <button class="subtab-chip ${PLAYER_SUB === 'r2' ? 'active' : ''}" onclick="switchPlayerSub('r2')">Vòng 2 (32 → 16)</button>
        <button class="subtab-chip ${PLAYER_SUB === 'r3' ? 'active' : ''}" onclick="switchPlayerSub('r3')">Bán Kết (16 → 8)</button>
        <button class="subtab-chip ${PLAYER_SUB === 'r4' ? 'active' : ''}" onclick="switchPlayerSub('r4')">Chung Kết Tổng</button>
        <button class="subtab-chip ${PLAYER_SUB === 'schedule' ? 'active' : ''}" onclick="switchPlayerSub('schedule')">Lịch thi đấu</button>
      </div>
    </div>
  `;

  let content = '';
  if (PLAYER_SUB === 'groups') content = buildPlayer5GroupsHtml();
  else if (PLAYER_SUB === 'r1_overall') content = buildPlayerR1OverallHtml();
  else if (PLAYER_SUB === 'r2') content = buildPlayerRoundGroupsHtml(2);
  else if (PLAYER_SUB === 'r3') content = buildPlayerRoundGroupsHtml(3);
  else if (PLAYER_SUB === 'r4') content = buildPlayerFinalsHtml();
  else content = buildPlayerScheduleHtml();

  root.innerHTML = subBar + content;
}

function buildPlayer5GroupsHtml() {
  const overall = computeRound1Overall();
  const anyPlayed = overall.some(r => r.played > 0);
  const r1Done = isRound1OverallComplete();
  const ovMap = {};
  overall.forEach(r => { ovMap[r.pid] = r; });

  const cols = STATE.rounds[1].groups.map(group => {
    const { rows } = computeGroupStandings(group, 1);
    const list = anyPlayed ? rows : group.playerIds.map(pid => rows.find(r => r.pid === pid)).filter(Boolean);
    const stTxt = group.status === 'locked' ? 'Đã khóa điểm' : (group.status === 'pending' ? 'Chờ xác nhận' : 'Đang thi đấu');
    return `
      <div class="poster-col">
        <div class="poster-col-head" style="cursor:default;">
          <div class="poster-col-title-row">
            <span class="poster-col-title">${escHtml(group.name)}</span>
            <span style="font-size:11px;color:var(--text-muted);">${group.size} VĐV</span>
          </div>
          <div style="font-size:11px;color:var(--accent);margin-top:3px;">${stTxt}</div>
        </div>
        <div class="poster-pill-list">
          ${list.map((r, i) => {
            const p = STATE.players[r.pid];
            const ck = getCheckinMeta(p.status, p.subName);
            const ov = ovMap[r.pid];
            const cls = r.isDQ ? 'pill-elim' : (r1Done ? (ov && ov.overallRank <= 32 ? 'pill-top' : 'pill-elim') : '');
            return `
              <div class="poster-pill ${cls}" style="cursor:default;flex-direction:column;align-items:stretch;gap:2px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <span class="poster-pill-name ${p.status === 'dq' || p.status === 'absent' ? 'player-absent' : ''}">
                    <span style="color:var(--text-dim);font-family:var(--font-mono);font-size:11px;margin-right:5px;">${anyPlayed ? '#' + r.rank : (i + 1) + '.'}</span>${escHtml(getPlayerDisplayName(r.pid))}
                  </span>
                  ${anyPlayed ? `<span class="poster-pill-pts">${r.points}đ</span>` : `<span class="badge ${ck.badgeCls}" style="font-size:9px;padding:1px 5px;">${escHtml(ck.label)}</span>`}
                </div>
                ${p.ign ? `<div style="font-size:10.5px;color:var(--text-muted);font-family:var(--font-mono);padding-left:20px;">${escHtml(p.ign)}</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');

  return `<div class="poster-grid">${cols}</div>`;
}

function buildPlayerR1OverallHtml() {
  const all = computeRound1Overall();
  const r1Done = isRound1OverallComplete();

  const rowsHtml = all.map(r => {
    const p = STATE.players[r.pid];
    const pass = !r.isDQ && r.overallRank <= 32;
    const trCls = r.isDQ ? 'row-elim' : (r1Done ? ((pass ? 'row-pass' : 'row-elim') + (r.overallRank === 32 ? ' cutoff-divider' : '')) : '');
    const stBadge = r.isDQ
      ? '<span class="badge badge-elim">BỊ LOẠI (DQ)</span>'
      : (r1Done
        ? (pass ? '<span class="badge badge-pass">ĐI TIẾP</span>' : '<span class="badge badge-elim">BỊ LOẠI</span>')
        : (r.played > 0 ? `<span class="badge badge-playing">Đang đấu (${r.played}/4)</span>` : '<span class="badge badge-neutral">Chờ kết quả</span>'));
    const gChips = [0, 1, 2, 3].map(g => {
      const v = r.scores[g];
      if (v === null || v === undefined || v === '') return '<span class="score-chip">-</span>';
      const n = Number(v);
      const c = n === 1 ? 'val-1' : (n >= 2 && n <= 4 ? 'val-top4' : (n === 0 ? 'val-0' : ''));
      return `<span class="score-chip ${c}">${n === 0 ? '0' : '#' + n}</span>`;
    }).join(' ');

    return `
      <tr class="${trCls}">
        <td class="rank-cell ${r.played > 0 && r.overallRank <= 3 ? 'rank-' + r.overallRank : ''}">#${r.overallRank}</td>
        <td class="text-left">
          <div style="font-weight:700;" class="${p.status === 'dq' || p.status === 'absent' ? 'player-absent' : ''}">${escHtml(getPlayerDisplayName(r.pid))}</div>
          ${p.ign ? `<div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);">${escHtml(p.ign)}</div>` : ''}
        </td>
        <td><span class="badge badge-group">${escHtml(r.groupName)}</span></td>
        <td>${gChips}</td>
        <td class="pts-cell">${r.points}</td>
        <td class="tb-cell">${r.top1} / ${r.top2}</td>
        <td>${stBadge}</td>
      </tr>
    `;
  }).join('');

  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">BẢNG XẾP HẠNG TỔNG VÒNG 1 (${all.length} TUYỂN THỦ — CHỌN TOP 32)</h2>
        <span class="badge ${r1Done ? 'badge-pass' : 'badge-neutral'}">${r1Done ? 'Đã có kết quả chính thức' : 'Chưa hoàn tất toàn bộ ván'}</span>
      </div>
      <div class="card-body">
        <div class="table-wrap">
          <table class="esports-table">
            <thead>
              <tr><th>Hạng</th><th class="text-left">Tuyển thủ</th><th>Bảng</th><th>Ván 1 – 4</th><th>Điểm</th><th>T1/T2</th><th>Trạng thái</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function buildPlayerRoundGroupsHtml(rid) {
  const rd = STATE.rounds[rid];
  if (!rd.groups.length) {
    return `<div class="card"><div class="card-body" style="text-align:center;padding:36px;color:var(--text-muted);">${escHtml(rd.name)} chưa bắt đầu. Bảng đấu sẽ tự động cập nhật sau khi chốt vòng trước.</div></div>`;
  }

  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(440px,1fr));gap:14px;">
    ${rd.groups.map(group => {
      const { rows, scoringComplete, gamesCount } = computeGroupStandings(group, rid);
      const stTxt = group.status === 'locked' ? 'Đã khóa' : (group.status === 'pending' ? 'Chờ xác nhận' : 'Đang đấu');
      return `
        <div class="card" style="margin-bottom:0;">
          <div class="card-header">
            <h3 class="card-title">${escHtml(rd.name)} — ${escHtml(group.name)}</h3>
            <span class="badge badge-playing">${stTxt}</span>
          </div>
          <div class="card-body" style="padding:8px;">
            <div class="table-wrap">
              <table class="esports-table">
                <thead><tr><th>#</th><th class="text-left">Tuyển thủ</th><th>Điểm</th><th>T1/T2</th><th>Trạng thái</th></tr></thead>
                <tbody>
                  ${rows.map(r => {
                    const pass = !r.isDQ && r.rank <= 4;
                    const trCls = r.isDQ ? 'row-elim' : (scoringComplete ? ((pass ? 'row-pass' : 'row-elim') + (r.rank === 4 ? ' cutoff-divider' : '')) : '');
                    const st = r.isDQ ? '<span class="badge badge-elim">DQ</span>'
                      : (scoringComplete ? (pass ? '<span class="badge badge-pass">ĐI TIẾP</span>' : '<span class="badge badge-elim">LOẠI</span>')
                        : (r.played > 0 ? `<span class="badge badge-playing">${r.played}/${gamesCount}</span>` : '<span class="badge badge-neutral">Chờ KQ</span>'));
                    return `
                      <tr class="${trCls}">
                        <td class="rank-cell">#${r.rank}</td>
                        <td class="text-left" style="font-weight:700;">${escHtml(getPlayerDisplayName(r.pid))}</td>
                        <td class="pts-cell">${r.points}</td>
                        <td class="tb-cell">${r.top1}/${r.top2}</td>
                        <td>${st}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }).join('')}
  </div>`;
}

function buildPlayerFinalsHtml() {
  const group = STATE.rounds[4]?.groups?.[0];
  if (!group) {
    return `<div class="card"><div class="card-body" style="text-align:center;padding:36px;color:var(--text-muted);">Chung Kết Tổng chưa bắt đầu. Danh sách 8 tuyển thủ xuất sắc nhất sẽ xuất hiện sau khi kết thúc Bán Kết.</div></div>`;
  }
  const { rows, championPid, gamesCount, scoringComplete } = computeGroupStandings(group, 4);
  const p1 = rows[0], p2 = rows[1], p3 = rows[2];
  const anyPlayed = rows.some(r => r.played > 0);
  const pod = (r, pos, label) => `
    <div class="podium-card podium-${pos}">
      <div class="podium-label">${label}</div>
      <div class="podium-name" style="cursor:default;">${anyPlayed && r ? escHtml(getPlayerDisplayName(r.pid)) : 'Đang tranh tài'}</div>
      <div class="podium-pts">${r ? r.points : 0} ĐIỂM</div>
      <div class="podium-meta">Top 1: ${r?.top1 || 0} | Top 2: ${r?.top2 || 0}</div>
    </div>
  `;

  let gHeads = '';
  for (let i = 0; i < gamesCount; i++) gHeads += `<th>V${i + 1}</th>`;

  return `
    <div class="podium-grid">
      ${pod(p2, 2, 'HẠNG 2 — Á QUÂN')}
      ${pod(p1, 1, championPid ? 'VÔ ĐỊCH DAINAM GAMES 2026' : 'HẠNG 1 — TẠM DẪN ĐẦU')}
      ${pod(p3, 3, 'HẠNG 3 — QUÝ QUÂN')}
    </div>
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">BẢNG ĐIỂM CHUNG KẾT TỔNG (TOP 8)</h2>
        <span class="badge badge-checkmate">${STATE.settings.finalsFormat === 'checkmate' ? `Checkmate ${STATE.settings.checkmateThreshold} điểm` : `Cố định ${gamesCount} ván`}</span>
      </div>
      <div class="card-body">
        <div class="table-wrap">
          <table class="esports-table">
            <thead><tr><th>#</th><th class="text-left">Tuyển thủ</th>${gHeads}<th>Tổng điểm</th><th>Trạng thái</th></tr></thead>
            <tbody>
              ${rows.map(r => {
                let cells = '';
                for (let i = 0; i < gamesCount; i++) {
                  const v = r.scores[i];
                  const n = (v === null || v === undefined || v === '') ? null : Number(v);
                  const c = n === 1 ? 'val-1' : (n >= 2 && n <= 4 ? 'val-top4' : (n === 0 ? 'val-0' : ''));
                  cells += `<td><span class="score-chip ${c}">${n === null ? '-' : (n === 0 ? '0' : '#' + n)}</span></td>`;
                }
                const st = r.isDQ ? '<span class="badge badge-elim">DQ</span>'
                  : (r.isChampion ? '<span class="badge badge-champ">VÔ ĐỊCH</span>'
                    : (r.inCheckmate ? '<span class="badge badge-checkmate">CHECKMATE</span>'
                      : (scoringComplete && r.rank <= 3 ? `<span class="badge badge-pass">TOP ${r.rank}</span>`
                        : (r.played > 0 ? `<span class="badge badge-group">Hạng ${r.rank}</span>` : '<span class="badge badge-neutral">Chờ KQ</span>'))));
                return `
                  <tr class="${r.isChampion ? 'row-champion' : (r.inCheckmate ? 'row-checkmate' : '')}">
                    <td class="rank-cell">#${r.rank}</td>
                    <td class="text-left" style="font-weight:700;">${escHtml(getPlayerDisplayName(r.pid))}</td>
                    ${cells}
                    <td class="pts-cell">${r.points}</td>
                    <td>${st}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function buildPlayerScheduleHtml() {
  const rows = (STATE.schedule || []).map(s => {
    const stBadge = s.status === 'done'
      ? '<span class="badge badge-locked">Hoàn thành</span>'
      : (s.status === 'live' ? '<span class="badge badge-checkmate">Đang diễn ra</span>' : '<span class="badge badge-playing">Sắp diễn ra</span>');
    return `
      <tr>
        <td style="font-family:var(--font-mono);font-weight:700;color:var(--accent);">${escHtml(s.time)}</td>
        <td class="text-left" style="font-weight:600;">${escHtml(s.title)}</td>
        <td>${stBadge}</td>
      </tr>
    `;
  }).join('');

  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">LỊCH TRÌNH THI ĐẤU CHÍNH THỨC — DAINAM GAMES 2026</h2>
        <span class="badge badge-playing">${escHtml(EVENT_INFO.date)}</span>
      </div>
      <div class="card-body">
        <div class="alert-banner alert-info" style="margin-bottom:12px;">
          <strong>Địa điểm:</strong> ${escHtml(EVENT_INFO.venue)} &nbsp;|&nbsp;
          <strong>Check-in:</strong> ${escHtml(EVENT_INFO.checkinTime)} &nbsp;|&nbsp;
          <strong>Bắt đầu thi đấu:</strong> ${escHtml(EVENT_INFO.startTime)} &nbsp;|&nbsp;
          <strong>Nghỉ giải lao:</strong> ${escHtml(EVENT_INFO.breakPer2Games)} &bull; ${escHtml(EVENT_INFO.breakPerRound)}
        </div>
        <div class="table-wrap">
          <table class="esports-table">
            <thead><tr><th>Khung giờ</th><th class="text-left">Nội dung</th><th>Trạng thái</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* ==================== TAB 2: COMPLETE OFFICIAL TOURNAMENT RULES & PRIZE POOL ==================== */
function renderPlayerRulesTab(root) {
  const scoreTableRows = [
    [1, 8], [2, 7], [3, 6], [4, 5], [5, 4], [6, 3], [7, 2], [8, 1]
  ].map(([rk, pt]) => `
    <tr>
      <td class="rank-cell ${rk <= 3 ? 'rank-' + rk : ''}">Hạng ${rk}</td>
      <td class="pts-cell">${pt} điểm</td>
    </tr>
  `).join('');

  const prizeRows = (STATE.prizes || DEFAULT_PRIZES).map((pr, idx) => `
    <tr>
      <td class="rank-cell">${idx + 1}</td>
      <td class="text-left" style="font-weight:700;color:var(--gold);">${escHtml(pr.rankLabel)}</td>
      <td class="tb-cell" style="font-weight:700;">${escHtml(pr.qty ?? 1)}</td>
      <td class="text-left" style="font-weight:700;">${escHtml(pr.reward)}</td>
    </tr>
  `).join('');

  root.innerHTML = `
    <div class="rule-block">
      <h3>Thông tin thời gian, địa điểm &amp; lịch nghỉ</h3>
      <ul class="rule-list">
        <li><strong>Thời gian:</strong> ${escHtml(EVENT_INFO.date)}.</li>
        <li><strong>Địa điểm:</strong> ${escHtml(EVENT_INFO.venue)}.</li>
        <li><strong>Điểm danh (Check-in):</strong> Từ <strong>${escHtml(EVENT_INFO.checkinTime)}</strong>.</li>
        <li><strong>Bắt đầu thi đấu:</strong> Đúng <strong>${escHtml(EVENT_INFO.startTime)}</strong>.</li>
        <li><strong>Thời gian nghỉ giữa trận:</strong> ${escHtml(EVENT_INFO.breakPer2Games)}; ${escHtml(EVENT_INFO.breakPerRound)}.</li>
      </ul>
    </div>

    <div class="rule-block">
      <h3>6.1. Thể thức thi đấu</h3>
      <ul class="rule-list">
        <li><strong>OFFLINE</strong>, thi đấu cá nhân (chế độ Solo, 8 VĐV mỗi ván).</li>
        <li>Thi đấu tính điểm tích lũy theo thứ hạng cuối mỗi ván.</li>
        <li>Lộ trình 4 vòng đấu: <strong>Vòng 1 (37 → 32 VĐV)</strong> → <strong>Vòng 2 (32 → 16 VĐV, Snake Seeding)</strong> → <strong>Vòng 3 - Bán Kết (16 → 8 VĐV)</strong> → <strong>Vòng 4 - Chung Kết Tổng (Top 8)</strong>.</li>
      </ul>
    </div>

    <div class="rule-block">
      <h3>6.2. Quy định thi đấu &amp; Cách thức tính điểm</h3>
      <ul class="rule-list" style="margin-bottom:14px;">
        <li>BTC tạo phòng tùy chỉnh và phân vị trí ngồi. VĐV không được rời vị trí thi đấu khi chưa có sự cho phép của Trọng tài.</li>
        <li>Phiên bản và mùa (Set) TFT dùng để thi đấu là phiên bản hiện hành trên máy chủ Việt Nam tại thời điểm thi đấu. BTC sẽ thông báo trước khi giải bắt đầu.</li>
        <li>Mỗi ván có 8 VĐV. Thứ hạng của VĐV là thứ tự bị loại khỏi ván, người sống sót cuối cùng xếp hạng 1.</li>
        <li>Sau mỗi ván, BTC ghi nhận hạng của từng VĐV và quy ra điểm theo bảng dưới đây:</li>
      </ul>
      <div class="table-wrap" style="max-width:360px;">
        <table class="esports-table">
          <thead><tr><th>THỨ HẠNG</th><th>ĐIỂM TRẬN ĐẤU</th></tr></thead>
          <tbody>${scoreTableRows}</tbody>
        </table>
      </div>
      <div style="font-size:12px;color:var(--text-muted);margin-top:8px;">
        Phân định bằng điểm (Tiebreaker Riot Games): 1. Tổng điểm tích lũy cao hơn -> 2. Số lần Top 1 -> 3. Số lần Top 2 -> 4. Thứ hạng ván đấu cuối cùng.
      </div>
    </div>

    <div class="rule-block">
      <h3>6.3. Luật thi đấu và các quy định khác</h3>
      <ul class="rule-list">
        <li>Áp dụng luật thi đấu của nhà phát hành TFT và các quy định riêng trong Điều lệ này. Khi có xung đột, quy định của BTC được ưu tiên.</li>
        <li>Không có cơ chế tạm dừng ván. Mọi thao tác trong ván phải do chính VĐV thực hiện.</li>
        <li>VĐV không được đầu hàng trước khi đủ điều kiện do trò chơi cho phép, và không được cố ý thua để làm lợi cho VĐV khác.</li>
        <li>VĐV mất kết nối phải kết nối lại ngay và báo cho Trọng tài. Nếu không quay lại được, VĐV bị tính hạng theo thời điểm bị loại khỏi ván.</li>
        <li>Lỗi hệ thống hoặc lỗi máy chủ xảy ra trước khi kết thúc giai đoạn 1 (vòng 1-x) thì BTC có thể cho tạo lại ván. Sau thời điểm này kết quả được giữ nguyên, trừ khi Trọng tài quyết định khác.</li>
      </ul>
    </div>

    <div class="rule-block">
      <h3>7. Quy định về Thiết bị thi đấu</h3>
      <ul class="rule-list">
        <li>VĐV tự chuẩn bị thiết bị thi đấu là <strong>điện thoại di động (Android hoặc iOS)</strong> đã cài TFT bản Việt Nam, và tự trang bị kết nối Internet bằng dữ liệu di động (4G/5G) hoặc phương thức khác theo quy định của BTC.</li>
        <li>VĐV được dùng tai nghe và cáp sạc khi cần thiết. Không được dùng phụ kiện hỗ trợ điều khiển hoặc tạo lợi thế không công bằng.</li>
        <li>Không được dùng máy tính bảng, máy tính để bàn, laptop, máy chơi game hoặc bất kỳ thiết bị nào khác ngoài điện thoại di động.</li>
        <li><strong>Nghiêm cấm</strong> dùng phần mềm giả lập trên PC hoặc thiết bị khác.</li>
        <li>VĐV phải tắt các tính năng hỗ trợ có thể tạo lợi thế không công bằng, theo yêu cầu của BTC.</li>
        <li>BTC có quyền kiểm tra thiết bị thi đấu và xử lý vi phạm theo quy định của giải.</li>
      </ul>
    </div>

    <div class="rule-block">
      <h3>8. Quy định về Tài khoản</h3>
      <ul class="rule-list">
        <li>VĐV tự chuẩn bị tài khoản TFT trên phiên bản do Garena phát hành tại Việt Nam và cập nhật trò chơi lên phiên bản mới nhất theo yêu cầu của BTC.</li>
        <li>VĐV cung cấp đầy đủ thông tin tài khoản (tên triệu hồi sư, Riot ID) theo yêu cầu của BTC để phục vụ kiểm tra, xác minh và mời vào phòng tùy chỉnh.</li>
        <li>Tài khoản thi đấu phải đúng tên hiển thị trong game đã đăng ký với BTC. VĐV không được tự ý dùng tài khoản khác khi chưa được BTC chấp thuận.</li>
        <li>BTC có thể kiểm tra tên và thông tin tài khoản trước khi thi đấu hoặc trước mỗi ván đấu.</li>
        <li>Nghiêm cấm dùng tài khoản có hành vi gian lận, dùng phần mềm trái phép hoặc vi phạm quy định của nhà phát hành.</li>
      </ul>
    </div>

    <div class="rule-block">
      <h3>9. Quy định về Định danh cá nhân thi đấu</h3>
      <p style="font-size:13px;color:var(--text-secondary);margin-bottom:6px;">Tên hiển thị trong game của VĐV <strong>không được</strong>:</p>
      <ul class="rule-list" style="margin-bottom:10px;">
        <li>Vi phạm thuần phong mỹ tục và pháp luật Việt Nam.</li>
        <li>Vi phạm quy định đặt tên, tiêu chuẩn cộng đồng hoặc điều khoản sử dụng của TFT.</li>
        <li>Gây nhầm lẫn với BTC, trọng tài, đội ngũ điều hành giải hoặc tổ chức khác nhằm trục lợi.</li>
        <li>Dùng tên danh nhân, nhân vật chính trị hoặc nội dung nhạy cảm khi chưa được BTC cho phép.</li>
        <li>Chứa ngôn từ xúc phạm, đe dọa, phân biệt đối xử, tấn công hoặc gây tổn thương cho người khác.</li>
      </ul>
      <div class="alert-banner alert-info" style="margin-bottom:0;">
        <strong>Quy chuẩn đặt tên hiển thị:</strong> <code>[Tên khoa] Tên VĐV</code>. Khoa có nhiều VĐV thì thêm số thứ tự sau tên khoa.
      </div>
    </div>

    <div class="rule-block">
      <h3>10. Quy định về Đội hình thi đấu</h3>
      <ul class="rule-list">
        <li><strong>Nghiêm cấm</strong> thi đấu hộ, mượn tài khoản hoặc nhờ người khác thi đấu thay dưới mọi hình thức.</li>
        <li>VĐV gặp sự cố thiết bị, mất kết nối hoặc lý do bất khả kháng phải báo ngay cho Trọng tài để được xem xét.</li>
        <li>BTC có quyền xử lý vi phạm, gồm cảnh cáo, trừ điểm, xử thua ván hoặc loại khỏi giải, tùy mức độ vi phạm.</li>
      </ul>
    </div>

    <div class="rule-block">
      <h3>11. Quy định về Điểm danh khi thi đấu</h3>
      <ul class="rule-list">
        <li>VĐV mang <strong>thẻ sinh viên</strong> để chứng minh là sinh viên trường Đại học Đại Nam.</li>
        <li>Sinh viên khóa mới chưa có thẻ sinh viên phải có <strong>giấy xác nhận sinh viên kèm bản photo CCCD</strong>.</li>
        <li>VĐV điểm danh trước giờ thi đấu mỗi bảng <strong>ít nhất 10 phút</strong>.</li>
        <li>BTC có thể yêu cầu VĐV xác định danh tính trước mỗi ván, và yêu cầu điểm danh lại nếu nghi vấn thiếu minh bạch.</li>
      </ul>
    </div>

    <div class="rule-block">
      <h3>12. Quy định về Phần mềm thi đấu</h3>
      <ul class="rule-list">
        <li>Trong khi thi đấu, VĐV <strong>không được dùng bất kỳ phần mềm nào khác ngoài TFT</strong>.</li>
        <li>Trọng tài có thể yêu cầu VĐV <strong>quay lại màn hình thiết bị</strong> trong lúc thi đấu khi cần thiết.</li>
      </ul>
    </div>

    <div class="card">
      <div class="card-header"><h2 class="card-title">CƠ CẤU GIẢI THƯỞNG — DAINAM GAMES 2026</h2></div>
      <div class="card-body">
        <div class="table-wrap">
          <table class="esports-table">
            <thead><tr><th>TT</th><th class="text-left">Giải</th><th>Số lượng</th><th class="text-left">Phần thưởng</th></tr></thead>
            <tbody>${prizeRows}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* ==================== TAB 3: PENALTY REGULATIONS & PUBLIC LOG ==================== */
function renderPlayerPenaltiesTab(root) {
  const rulesRows = PENALTY_RULES.map(r => `
    <tr>
      <td class="rank-cell">${r.stt}</td>
      <td class="text-left" style="font-weight:700;min-width:210px;">${escHtml(r.title)}</td>
      <td class="text-left" style="color:var(--text-secondary);">${escHtml(r.summary)}</td>
    </tr>
  `).join('');

  const violations = STATE.violations || [];
  const violRows = violations.map(v => `
    <tr class="${v.disqualified ? 'row-elim' : ''}">
      <td class="audit-ts">${escHtml(v.ts)}</td>
      <td class="text-left" style="font-weight:700;">${escHtml(getPlayerDisplayName(v.pid))}</td>
      <td class="text-left">#${v.ruleStt}. ${escHtml(v.ruleTitle)} (Lần ${v.offenseCount})</td>
      <td class="text-left" style="font-weight:600;color:${v.disqualified ? 'var(--red)' : 'var(--gold)'};">${escHtml(v.actionSummary)}</td>
      <td style="font-family:var(--font-mono);font-weight:700;color:${v.fineAmount ? 'var(--red)' : 'var(--text-muted)'};">
        ${v.fineAmount ? '-' + formatVnd(v.fineAmount) : '0đ'}
      </td>
    </tr>
  `).join('');

  root.innerHTML = `
    <div class="alert-banner alert-info" style="margin-bottom:14px;">
      <strong>Quy định tiền cọc thi đấu:</strong> Mức tiền cọc mặc định là <strong>${formatVnd(STATE.settings.defaultDeposit ?? 100000)} / tuyển thủ</strong>. Tiền cọc còn lại sau khi trừ các khoản xử phạt (nếu có) sẽ được BTC hoàn trả đầy đủ sau khi kết thúc giải đấu.
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">BẢNG QUY ĐỊNH XỬ PHẠT DAINAM GAMES — BỘ MÔN TFT MOBILE</h2>
      </div>
      <div class="card-body">
        <div class="table-wrap">
          <table class="esports-table">
            <thead><tr><th>STT</th><th class="text-left">Lỗi vi phạm</th><th class="text-left">Hình thức xử phạt chính thức</th></tr></thead>
            <tbody>${rulesRows}</tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">THÔNG BÁO XỬ PHẠT ĐÃ BAN HÀNH (${violations.length})</h2>
        <span style="font-size:12px;color:var(--text-muted);">Công khai minh bạch theo thời gian thực</span>
      </div>
      <div class="card-body">
        <div class="table-wrap">
          <table class="esports-table">
            <thead><tr><th>Thời gian</th><th class="text-left">Tuyển thủ</th><th class="text-left">Lỗi vi phạm</th><th class="text-left">Quyết định xử phạt</th><th>Trừ cọc</th></tr></thead>
            <tbody>
              ${violRows || '<tr><td colspan="5" style="padding:22px;color:var(--text-muted);">Hiện chưa có quyết định xử phạt nào được ban hành.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* ==================== ANTI-DEVTOOLS / F12 GUARD (PLAYER PORTAL ONLY) ==================== */
(function initPlayerDevToolsGuard() {
  // 1. Block right-click context menu outside text inputs
  document.addEventListener('contextmenu', e => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    e.preventDefault();
  });

  // 2. Block F12, Ctrl+Shift+I/J/C/K, Cmd+Option+I/J/C/U, Ctrl+U, Ctrl+S
  document.addEventListener('keydown', e => {
    const k = (e.key || '').toUpperCase();
    const ctrlOrCmd = e.ctrlKey || e.metaKey;
    const isF12 = k === 'F12' || e.keyCode === 123;
    const isDevCombo = ctrlOrCmd && e.shiftKey && (k === 'I' || k === 'J' || k === 'C' || k === 'K');
    const isMacDevCombo = e.metaKey && e.altKey && (k === 'I' || k === 'J' || k === 'C' || k === 'U');
    const isViewSourceOrSave = ctrlOrCmd && !e.shiftKey && (k === 'U' || k === 'S');

    if (isF12 || isDevCombo || isMacDevCombo || isViewSourceOrSave) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof showToast === 'function') {
        showToast('Chức năng nhà phát triển bị hạn chế trên Cổng Tuyển thủ.', 'warn');
      }
      return false;
    }
  }, true);

  // 3. Detect docked & undocked DevTools -> wipe rendered DOM + freeze inspection + prevent overlay deletion
  let guardOverlay = null;
  let isBlockedNow = false;

  function ensureGuardOverlay() {
    if (!guardOverlay || !document.body.contains(guardOverlay)) {
      guardOverlay = document.createElement('div');
      guardOverlay.id = 'playerDevtoolsGuard';
      guardOverlay.style.cssText = [
        'position:fixed;inset:0;z-index:99999;background:rgba(7,12,24,0.98);',
        'display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;'
      ].join('');
      guardOverlay.innerHTML = `
        <div style="max-width:460px;background:#0e172a;border:1px solid #ef4444;border-top:4px solid #ef4444;border-radius:8px;padding:24px 22px;color:#f1f5f9;">
          <div style="font-size:12px;font-weight:800;letter-spacing:1.2px;color:#ef4444;text-transform:uppercase;">CẢNH BÁO BẢO MẬT CỔNG TUYỂN THỦ</div>
          <h2 style="font-size:18px;font-weight:800;margin:8px 0 10px;">Chế độ nhà phát triển (DevTools) đang mở</h2>
          <p style="font-size:13px;color:#94a3b8;line-height:1.55;">
            Nội dung trang đã được tạm khóa. Vui lòng đóng hoàn toàn cửa sổ DevTools (F12 / Inspect) rồi tải lại trang để tiếp tục xem Bảng đấu và Sơ đồ chỗ ngồi.
          </p>
        </div>
      `;
      document.body.appendChild(guardOverlay);
    }
    guardOverlay.style.display = 'flex';
  }

  function setDevToolsBlocked(blocked) {
    const shell = document.querySelector('.player-shell');
    const viewRoot = document.getElementById('playerViewRoot');
    const lookupRes = document.getElementById('playerLookupResult');
    if (blocked) {
      isBlockedNow = true;
      ensureGuardOverlay();
      if (shell) shell.style.display = 'none';
      if (viewRoot) viewRoot.innerHTML = '';
      if (lookupRes) lookupRes.innerHTML = '';
      try { console.clear(); } catch (e) {}
    } else if (isBlockedNow) {
      isBlockedNow = false;
      if (guardOverlay) guardOverlay.style.display = 'none';
      if (shell) shell.style.display = '';
      if (typeof renderPlayerView === 'function') renderPlayerView();
    }
  }

  // Re-attach guard immediately if someone tries to remove it in Elements tab
  if (typeof MutationObserver !== 'undefined') {
    const obs = new MutationObserver(() => {
      if (isBlockedNow) ensureGuardOverlay();
    });
    window.addEventListener('DOMContentLoaded', () => {
      obs.observe(document.body, { childList: true, attributes: true, subtree: false });
    });
  }

  function detectDevTools() {
    // 1. Desktop docked-panel size delta check
    let opened = false;
    if (!window.screen || window.screen.width >= 900) {
      const widthDiff = Math.abs((window.outerWidth || 0) - (window.innerWidth || 0));
      const heightDiff = Math.abs((window.outerHeight || 0) - (window.innerHeight || 0));
      if (widthDiff > 170 || heightDiff > 170) opened = true;
    }

    // 2. Debugger timing trap (catches undocked DevTools windows & pauses DevTools console/sources)
    if (!window.screen || window.screen.width >= 900) {
      const t0 = performance.now();
      (function () {}).constructor('debugger')();
      if (performance.now() - t0 > 80) opened = true;
    }

    setDevToolsBlocked(opened);
  }

  window.addEventListener('resize', detectDevTools);
  setInterval(detectDevTools, 800);
})();

/* ==================== LIVE SYNC BOOTSTRAP ==================== */
function reloadPlayerPortal(fromRemote = false) {
  const raw = localStorage.getItem(STORAGE_KEY) || '';
  if (fromRemote && raw === playerLastRaw) return;
  playerLastRaw = raw;
  loadState();
  updatePlayerClock();
  renderPlayerView();
}

window.addEventListener('DOMContentLoaded', () => {
  reloadPlayerPortal(false);
  const onCloudApplied = () => {
    updatePlayerClock();
    renderPlayerView();
  };
  if (typeof pullCloudState === 'function') {
    pullCloudState(onCloudApplied, { publicOnly: true });
  }
  if (syncChannel) syncChannel.onmessage = () => reloadPlayerPortal(true);
  window.addEventListener('storage', e => {
    if (e.key === STORAGE_KEY) reloadPlayerPortal(true);
  });
  setInterval(() => {
    updatePlayerClock();
    const curRaw = localStorage.getItem(STORAGE_KEY) || '';
    if (curRaw !== playerLastRaw) reloadPlayerPortal(true);
  }, 600);
  if (typeof getFirebaseEndpoint === 'function' && getFirebaseEndpoint(true)) {
    setInterval(() => {
      pullCloudState(onCloudApplied, { publicOnly: true });
    }, 3000);
  }
});
