/* ============================================================================
   DAINAM GAMES 2026 — TOURNAMENT OPERATIONS MODULE (ZERO-EMOJI PRO UI)
   LED Link Launcher | Quick Entry | Copy Zalo | Roster & Penalty |
   Bracket & Schedule | Prizes & MVP | PIN Lock | Dispute Tickets
   ============================================================================ */

/* ==================== 0. DEDICATED LED PAGE LINK LAUNCHER ==================== */
function buildLedPageUrl(mode = null, roundId = null, groupId = null) {
  const m = mode || STATE.ledScene?.mode || 'poster';
  const r = roundId || STATE.ledScene?.roundId || STATE.activeRound || 1;
  const g = groupId || STATE.ledScene?.groupId || STATE.activeSubTab || 'R1-A';
  const params = new URLSearchParams();
  params.set('scene', m);
  params.set('round', String(r));
  if (m === 'group' && g) params.set('group', g);
  return getPageUrl('led', params.toString());
}

function openLedDirect(mode, roundId = STATE.activeRound, groupId = STATE.activeSubTab) {
  STATE.ledScene = { mode, roundId, groupId };
  saveState();
  const url = buildLedPageUrl(mode, roundId, groupId);
  window.open(url, 'DAINAM_GAMES_2026_LED_STAGE');
  showToast('Đã gửi tín hiệu và mở trang Màn hình LED riêng biệt.', 'success');
}

function openPlayerPortal() {
  window.open(getPageUrl('player'), 'DAINAM_GAMES_2026_PLAYER_PORTAL');
}

function resyncProfilesFromData() {
  if (!requirePinUnlocked()) return;
  pushUndoSnapshot();
  let updated = 0;
  Object.values(STATE.players).forEach(p => {
    const prof = INITIAL_PLAYER_PROFILES[p.originalName] || INITIAL_PLAYER_PROFILES[p.name];
    if (prof) {
      p.ign = prof.ign || '';
      p.studentId = prof.studentId || '';
      p.className = prof.className || '';
      p.phone = prof.phone || '';
      updated++;
    }
  });
  addAudit('ROSTER', `Đồng bộ lại hồ sơ ${updated} tuyển thủ từ Data/data.xlsx.`);
  saveState();
  renderAll();
  showToast(`Đã cập nhật thông tin ${updated}/37 tuyển thủ từ data.xlsx.`, 'success');
}

function resetAllCheckinsToPending() {
  if (!requirePinUnlocked()) return;
  if (!confirm('Đặt lại trạng thái Check-in của tất cả tuyển thủ (trừ người bị loại DQ) về "Chưa check-in"?')) return;
  pushUndoSnapshot();
  Object.values(STATE.players).forEach(p => {
    if (p.status !== 'dq') { p.status = 'pending'; p.subName = ''; }
  });
  addAudit('CHECKIN', 'Đặt lại trạng thái toàn bộ tuyển thủ về Chưa check-in.');
  saveState();
  renderAll();
  showToast('Đã đặt lại toàn bộ về Chưa check-in.', 'info');
}

function openLedModal() {
  renderLedLinkModal();
  openModal('modalLedLink');
}

function renderLedLinkModal() {
  const curMode = STATE.ledScene?.mode || 'poster';
  const curRound = STATE.ledScene?.roundId || STATE.activeRound || 1;
  const curGroup = STATE.ledScene?.groupId || STATE.activeSubTab || 'R1-A';
  const fullUrl = buildLedPageUrl(curMode, curRound, curGroup);

  let groupOpts = '';
  [1, 2, 3, 4].forEach(rid => {
    STATE.rounds[rid].groups.forEach(g => {
      const val = `${rid}|${g.id}`;
      const sel = (curRound === rid && curGroup === g.id) ? 'selected' : '';
      groupOpts += `<option value="${val}" ${sel}>Vòng ${rid} — ${escHtml(g.name)}</option>`;
    });
  });

  document.getElementById('ledLinkBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div class="alert-banner alert-info" style="margin-bottom:0;">
        Trang <strong>/led</strong> hoạt động tách biệt hoàn toàn để kéo sang màn hình LED / máy chiếu sân khấu. Mọi thay đổi điểm số, mã phòng và đồng hồ đếm ngược ở trang trọng tài sẽ tự động cập nhật theo thời gian thực sang trang LED.
      </div>

      <div>
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:5px;">Chọn nội dung hiển thị trên màn hình LED</label>
        <select id="ledSceneSelect" class="select-inline" style="width:100%;" onchange="onLedSceneConfigChange()">
          <option value="poster" ${curMode === 'poster' ? 'selected' : ''}>Vòng 1: Tổng quan 5 Bảng A–E (Khai mạc / Chia bảng)</option>
          <option value="overall" ${curMode === 'overall' ? 'selected' : ''}>Vòng 1: BXH Tổng 37 VĐV (Chọn Top 32)</option>
          <option value="round2" ${curMode === 'round2' ? 'selected' : ''}>Vòng 2: Tổng quan 4 Bảng A–D (32 VĐV — Chọn Top 4/Bảng)</option>
          <option value="round3" ${curMode === 'round3' ? 'selected' : ''}>Vòng 3 — Bán Kết: 2 Bảng BK1 &amp; BK2 (16 VĐV — Chọn Top 4/Bảng)</option>
          <option value="group" ${curMode === 'group' ? 'selected' : ''}>Bảng điểm chi tiết của 1 sảnh cụ thể</option>
          <option value="rooms" ${curMode === 'rooms' ? 'selected' : ''}>Màn hình Mã phòng Custom &amp; Đồng hồ tập trung</option>
          <option value="finals" ${curMode === 'finals' ? 'selected' : ''}>Chung Kết Tổng &amp; Podium Top 1–2–3</option>
          <option value="celebration" ${curMode === 'celebration' ? 'selected' : ''}>Vinh Danh Nhà Vô Địch &amp; Pháo Hoa Trao Giải</option>
        </select>
      </div>

      <div id="ledGroupPickerWrap" style="display:${curMode === 'group' ? 'block' : 'none'};">
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:5px;">Chọn sảnh trình chiếu</label>
        <select id="ledGroupSelect" class="select-inline" style="width:100%;" onchange="onLedSceneConfigChange()">
          ${groupOpts}
        </select>
      </div>

      <div>
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:5px;">Đường dẫn trực tiếp trang Màn hình LED</label>
        <div style="display:flex;gap:8px;">
          <input type="text" id="ledDirectUrlInput" class="input-inline" style="flex:1;font-size:12px;" value="${escHtml(fullUrl)}" readonly onclick="this.select()">
          <button class="btn btn-sm btn-cyan" onclick="copyLedUrl()">Sao chép link</button>
        </div>
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:6px;padding-top:4px;">
        <button class="btn btn-xs" onclick="pushLedSceneLive()">Đồng bộ ngay tới tab LED đang mở</button>
      </div>
    </div>
  `;
}

function onLedSceneConfigChange() {
  const mode = document.getElementById('ledSceneSelect').value;
  const gWrap = document.getElementById('ledGroupPickerWrap');
  if (gWrap) gWrap.style.display = mode === 'group' ? 'block' : 'none';

  let roundId = STATE.activeRound || 1;
  let groupId = STATE.activeSubTab || 'R1-A';
  const gSel = document.getElementById('ledGroupSelect');
  if (mode === 'group' && gSel && gSel.value) {
    const [rStr, gid] = gSel.value.split('|');
    roundId = Number(rStr);
    groupId = gid;
  } else if (mode === 'round2') {
    roundId = 2;
    groupId = STATE.rounds[2]?.groups?.[0]?.id || 'R2-A';
  } else if (mode === 'round3') {
    roundId = 3;
    groupId = STATE.rounds[3]?.groups?.[0]?.id || 'R3-1';
  } else if (mode === 'finals') {
    roundId = 4;
    groupId = 'R4-F';
  }

  STATE.ledScene = { mode, roundId, groupId };
  saveState();
  const inp = document.getElementById('ledDirectUrlInput');
  if (inp) inp.value = buildLedPageUrl(mode, roundId, groupId);
}

function pushLedSceneLive() {
  onLedSceneConfigChange();
  showToast('Đã đồng bộ giao diện hiển thị sang màn hình LED.', 'success');
}

function copyLedUrl() {
  const url = document.getElementById('ledDirectUrlInput')?.value || buildLedPageUrl();
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(() => showToast('Đã sao chép đường dẫn trang LED.', 'success'));
  } else {
    fallbackCopyText(url, 'link LED');
  }
}

function launchLedPage() {
  onLedSceneConfigChange();
  const url = document.getElementById('ledDirectUrlInput')?.value || buildLedPageUrl();
  window.open(url, 'DAINAM_GAMES_2026_LED_STAGE');
  closeModal('modalLedLink');
}

/* ==================== 1. QUICK SCORE ENTRY (1-CLICK 1->8) ==================== */
let qeRoundId = 1;
let qeGroupId = '';
let qeGameIdx = 0;
let qeOrder = [];

function openQuickEntryModal(rid, gid, gameIdx) {
  if (!requirePinUnlocked()) return;
  const group = findGroup(rid, gid);
  if (!group) return;
  if (group.status === 'locked') {
    showToast('Bảng này đang khóa điểm. Hãy mở khóa trước khi nhập.', 'warn');
    return;
  }
  qeRoundId = rid;
  qeGroupId = gid;
  qeGameIdx = gameIdx;

  const existing = [];
  group.playerIds.forEach(pid => {
    const v = group.scores[pid]?.[gameIdx];
    if (v !== null && v !== undefined && Number(v) >= 1) existing.push({ pid, rank: Number(v) });
  });
  existing.sort((a, b) => a.rank - b.rank);
  qeOrder = existing.map(x => x.pid);

  document.getElementById('quickEntryTitle').textContent = `NHẬP ĐIỂM NHANH — ${group.name.toUpperCase()} | VÁN ${gameIdx + 1}`;
  renderQuickEntryBody();
  openModal('modalQuickEntry');
}

function renderQuickEntryBody() {
  const group = findGroup(qeRoundId, qeGroupId);
  if (!group) return;
  const nextRank = qeOrder.length + 1;

  const cardsHtml = group.playerIds.map(pid => {
    const pos = qeOrder.indexOf(pid);
    const picked = pos !== -1;
    const p = STATE.players[pid];
    return `
      <div class="qe-card ${picked ? 'qe-picked' : ''}" onclick="toggleQuickEntryPick('${pid}')">
        <div style="min-width:0;">
          <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(getPlayerDisplayName(pid))}</div>
          <div style="font-size:11px;color:var(--text-muted);">${p.ign ? escHtml(p.ign) : escHtml(p.originalName)}</div>
        </div>
        <div class="qe-rank-circle">${picked ? '#' + (pos + 1) : '+'}</div>
      </div>
    `;
  }).join('');

  document.getElementById('quickEntryBody').innerHTML = `
    <div class="alert-banner alert-info" style="margin-bottom:8px;">
      ${nextRank <= group.size
      ? `Chọn tuyển thủ đạt <strong>Hạng #${nextRank}</strong> (bấm lại ô đã chọn để bỏ chọn).`
      : `Đã chọn đủ <strong>${group.size}/${group.size}</strong> vị trí. Nhấn Lưu kết quả ván đấu.`
    }
    </div>
    <div class="qe-grid">${cardsHtml}</div>
  `;
}

function toggleQuickEntryPick(pid) {
  const idx = qeOrder.indexOf(pid);
  if (idx !== -1) qeOrder.splice(idx, 1);
  else qeOrder.push(pid);
  renderQuickEntryBody();
}

function clearQuickEntry() {
  qeOrder = [];
  renderQuickEntryBody();
}

function applyQuickEntry() {
  const group = findGroup(qeRoundId, qeGroupId);
  if (!group) return;
  pushUndoSnapshot();
  ensureGroupScoreLengths(group, getGroupGameCount(qeRoundId));
  group.playerIds.forEach(pid => {
    const pos = qeOrder.indexOf(pid);
    group.scores[pid][qeGameIdx] = pos !== -1 ? (pos + 1) : null;
  });
  addAudit('QUICK', `Nhập nhanh V${qeRoundId} ${group.name} | Ván ${qeGameIdx + 1} (${qeOrder.length}/${group.size} VĐV)`);
  saveState();
  closeModal('modalQuickEntry');
  renderAll();
  showToast(`Đã lưu kết quả Ván ${qeGameIdx + 1} (${group.name}).`, 'success');
}

/* ==================== 2. COPY ZALO / DISCORD ROOM ANNOUNCEMENT ==================== */
function copyRoomAnnouncement(rid, gid) {
  const group = findGroup(rid, gid);
  if (!group) return;
  const rd = STATE.rounds[rid];
  const playersText = group.playerIds.map((pid, i) => {
    const p = STATE.players[pid];
    const ignStr = p.ign ? ` [${p.ign}]` : '';
    return `  ${i + 1}. ${getPlayerDisplayName(pid)}${ignStr}`;
  }).join('\n');

  const msg = [
    `[DAINAM GAMES 2026 — TFT MOBILE | DNU ESPORTS CLUB]`,
    `THÔNG BÁO VÀO PHÒNG: ${rd.name.toUpperCase()} — ${group.name.toUpperCase()}`,
    `Mã phòng (Room ID): ${group.roomId || 'Đang cập nhật'}`,
    `Mật khẩu: ${group.roomPass || 'Không có'}`,
    `Thời gian tập trung: ${formatTimer(timerRemaining)}`,
    group.refereeName ? `Trọng tài: ${group.refereeName}` : '',
    `Danh sách tuyển thủ (${group.size} người):`,
    playersText,
    `Lưu ý: Tuyển thủ đạt Top 1 vui lòng chụp ảnh màn hình tổng kết gửi trọng tài đối soát.`
  ].filter(Boolean).join('\n');

  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(msg).then(() => {
      showToast(`Đã sao chép thông báo phòng ${group.name}.`, 'success');
    }).catch(() => fallbackCopyText(msg, group.name));
  } else {
    fallbackCopyText(msg, group.name);
  }
}

function fallbackCopyText(text, label) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
  showToast(`Đã sao chép ${label}.`, 'success');
}

/* ==================== 3. ROSTER MANAGER ==================== */
let rosterSearchQuery = '';
let rosterFilterGroup = 'ALL';

function renderPlayersManagerView(root) {
  const allP = Object.values(STATE.players);
  const q = normalizeVN(rosterSearchQuery);
  const filtered = allP.filter(p => {
    if (rosterFilterGroup !== 'ALL' && p.initialGroup !== rosterFilterGroup) return false;
    if (!q) return true;
    const hay = normalizeVN(`${p.name} ${p.originalName} ${p.subName} ${p.ign} ${p.studentId || ''} ${p.className} ${p.phone}`);
    return hay.includes(q);
  });

  const rowsHtml = filtered.map((p, idx) => {
    const pen = getPlayerPenalty(p.id, STATE.activeRound);
    const ck = getCheckinMeta(p.status, p.subName);
    return `
      <tr class="${p.status === 'dq' ? 'row-elim' : ''}">
        <td class="tb-cell">${idx + 1}</td>
        <td class="text-left">
          <button class="player-name-btn ${p.status === 'dq' || p.status === 'absent' ? 'player-absent' : ''}" onclick="openSpotlight('${p.id}')">${escHtml(p.name)}</button>
          ${p.note ? `<div style="font-size:11px;color:var(--text-muted);">${escHtml(p.note)}</div>` : ''}
        </td>
        <td><span class="badge badge-group">Bảng ${escHtml(p.initialGroup)}</span></td>
        <td style="font-family:var(--font-mono);font-size:12px;color:var(--accent);">${escHtml(p.ign || '-')}</td>
        <td style="font-family:var(--font-mono);font-size:12px;">${escHtml(p.studentId || '-')}</td>
        <td style="font-size:12px;">${escHtml(p.className || '-')}</td>
        <td style="font-family:var(--font-mono);font-size:12px;">${escHtml(p.phone || '-')}</td>
        <td>
          <select class="checkin-select ${ck.selectCls}" ${STATE.settings.pinLocked ? 'disabled' : ''} onchange="quickCheckinChange('${p.id}',this.value)">
            <option value="pending" ${p.status === 'pending' ? 'selected' : ''}>Chưa check-in</option>
            <option value="checked_in" ${p.status === 'checked_in' ? 'selected' : ''}>Đã check-in</option>
            <option value="late" ${p.status === 'late' ? 'selected' : ''}>Đến muộn</option>
            <option value="absent" ${p.status === 'absent' ? 'selected' : ''}>Vắng</option>
            <option value="sub" ${p.status === 'sub' ? 'selected' : ''}>Dự bị</option>
            ${p.status === 'dq' ? '<option value="dq" selected>Bị loại (DQ)</option>' : ''}
          </select>
        </td>
        <td style="font-family:var(--font-mono);font-weight:700;color:${pen < 0 ? 'var(--red)' : (pen > 0 ? 'var(--emerald)' : 'var(--text-muted)')};">
          ${pen === 0 ? '0' : (pen > 0 ? '+' + pen : pen)}đ
        </td>
        <td>
          <div style="display:inline-flex;gap:5px;">
            <button class="btn btn-xs btn-red" onclick="openViolationModal('${p.id}')">Xử phạt</button>
            <button class="btn btn-xs btn-cyan" onclick="openPlayerEditModal('${p.id}')">Sửa</button>
            <button class="btn btn-xs" onclick="deletePlayer('${p.id}')">Xóa</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">DANH SÁCH TUYỂN THỦ (${allP.length} VĐV)</h2>
          <span class="badge badge-group">Hiển thị: ${filtered.length}</span>
        </div>
        <button class="btn btn-sm btn-gold" onclick="openPlayerEditModal(null)">Thêm tuyển thủ</button>
      </div>
      <div class="card-body">
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
          <input type="text" class="input-inline" style="flex:1;min-width:220px;font-family:inherit;" value="${escHtml(rosterSearchQuery)}"
            placeholder="Tìm theo Họ tên, Riot ID (IGN), Mã SV, Lớp/Khoa, SĐT..." oninput="rosterSearchQuery=this.value;renderView();">
          <select class="select-inline" onchange="rosterFilterGroup=this.value;renderView();">
            <option value="ALL" ${rosterFilterGroup === 'ALL' ? 'selected' : ''}>Tất cả 5 bảng</option>
            ${['A', 'B', 'C', 'D', 'E'].map(g => `<option value="${g}" ${rosterFilterGroup === g ? 'selected' : ''}>Bảng ${g}</option>`).join('')}
          </select>
        </div>

        <div class="table-wrap">
          <table class="esports-table">
            <thead>
              <tr>
                <th>STT</th>
                <th class="text-left">Họ và tên</th>
                <th>Bảng V1</th>
                <th>Riot ID (IGN)</th>
                <th>Mã SV</th>
                <th>Lớp / Khoa</th>
                <th>SĐT</th>
                <th>Check-in</th>
                <th>Phạt (V${STATE.activeRound})</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="10" style="padding:20px;color:var(--text-muted);">Không tìm thấy tuyển thủ phù hợp.</td></tr>'}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function openPlayerEditModal(pid) {
  if (!requirePinUnlocked()) return;
  currentPlayerEditPid = pid;
  const isNew = !pid;
  const p = isNew ? {
    name: '', ign: '', studentId: '', className: '', phone: '', note: '',
    initialGroup: 'A', status: 'pending', subName: '',
    penalties: { 1: 0, 2: 0, 3: 0, 4: 0 },
    penaltyNotes: { 1: '', 2: '', 3: '', 4: '' }
  } : STATE.players[pid];

  const rid = STATE.activeRound;
  document.getElementById('playerEditTitle').textContent = isNew ? 'THÊM TUYỂN THỦ MỚI' : `HỒ SƠ & PHẠT ĐIỂM — ${p.name}`;
  document.getElementById('playerEditBody').innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div style="grid-column:1/-1;">
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Họ và tên tuyển thủ *</label>
        <input type="text" id="peName" class="input-inline" style="width:100%;font-family:inherit;" value="${escHtml(p.name)}" placeholder="VD: Nguyễn Văn A">
      </div>
      <div>
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Riot ID / IGN</label>
        <input type="text" id="peIgn" class="input-inline" style="width:100%;" value="${escHtml(p.ign || '')}" placeholder="VD: DNUPlayer#VN2">
      </div>
      <div>
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Bảng đấu Vòng 1</label>
        <select id="peGroup" class="select-inline" style="width:100%;">
          ${['A', 'B', 'C', 'D', 'E'].map(g => `<option value="${g}" ${p.initialGroup === g ? 'selected' : ''}>Bảng ${g}</option>`).join('')}
        </select>
      </div>
      <div>
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Mã sinh viên (MSV)</label>
        <input type="text" id="peStudentId" class="input-inline" style="width:100%;" value="${escHtml(p.studentId || '')}" placeholder="VD: 1871020352">
      </div>
      <div>
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Số điện thoại / Zalo</label>
        <input type="text" id="pePhone" class="input-inline" style="width:100%;" value="${escHtml(p.phone || '')}" placeholder="09xx...">
      </div>
      <div style="grid-column:1/-1;">
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Lớp / Khoa</label>
        <input type="text" id="peClass" class="input-inline" style="width:100%;font-family:inherit;" value="${escHtml(p.className || '')}" placeholder="VD: CNTT 18-04">
      </div>
      <div style="grid-column:1/-1;">
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Ghi chú trọng tài</label>
        <input type="text" id="peNote" class="input-inline" style="width:100%;font-family:inherit;" value="${escHtml(p.note || '')}" placeholder="Ghi chú thêm...">
      </div>
      ${!isNew ? `
        <div style="grid-column:1/-1;margin-top:4px;padding:12px;border-radius:6px;background:var(--red-soft);border:1px solid rgba(239,68,68,0.35);">
          <div style="font-size:11px;font-weight:800;color:var(--red);text-transform:uppercase;margin-bottom:8px;">Điều chỉnh / Phạt điểm vi phạm (Vòng ${rid})</div>
          <div style="display:grid;grid-template-columns:120px 1fr;gap:10px;">
            <div>
              <label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:3px;">Điểm (±)</label>
              <input type="number" id="pePenalty" class="input-inline" style="width:100%;" value="${Number(p.penalties?.[rid] || 0)}" step="1">
            </div>
            <div>
              <label style="display:block;font-size:11px;color:var(--text-muted);margin-bottom:3px;">Lý do</label>
              <input type="text" id="pePenaltyNote" class="input-inline" style="width:100%;font-family:inherit;" value="${escHtml(p.penaltyNotes?.[rid] || '')}" placeholder="VD: Trễ giờ vào phòng (-2đ)">
            </div>
          </div>
        </div>
      ` : ''}
    </div>
  `;
  openModal('modalPlayerEdit');
}

function savePlayerEditModal() {
  if (!requirePinUnlocked()) return;
  const name = document.getElementById('peName').value.trim();
  const ign = document.getElementById('peIgn').value.trim();
  const studentId = (document.getElementById('peStudentId')?.value || '').trim();
  const groupLetter = document.getElementById('peGroup').value;
  const className = document.getElementById('peClass').value.trim();
  const phone = document.getElementById('pePhone').value.trim();
  const note = document.getElementById('peNote').value.trim();

  if (!name) { showToast('Vui lòng nhập họ tên tuyển thủ.', 'warn'); return; }
  pushUndoSnapshot();

  if (!currentPlayerEditPid) {
    const newId = 'P' + Date.now().toString().slice(-4);
    STATE.players[newId] = {
      id: newId, originalName: name, name, ign, studentId, className, phone, note,
      status: 'pending', subName: '', initialGroup: groupLetter, deposit: null,
      penalties: { 1: 0, 2: 0, 3: 0, 4: 0 },
      penaltyNotes: { 1: '', 2: '', 3: '', 4: '' },
      seedR1: null, seedR2: null, seedR3: null
    };
    const targetGroup = findGroup(1, 'R1-' + groupLetter);
    if (targetGroup) {
      targetGroup.playerIds.push(newId);
      targetGroup.scores[newId] = [null, null, null, null];
      targetGroup.size = targetGroup.playerIds.length;
    }
    addAudit('ROSTER', `Thêm tuyển thủ: ${name} vào Bảng ${groupLetter}`);
    showToast(`Đã thêm ${name} vào Bảng ${groupLetter}.`, 'success');
  } else {
    const p = STATE.players[currentPlayerEditPid];
    const oldGroup = p.initialGroup;
    p.name = name; p.ign = ign; p.studentId = studentId; p.className = className; p.phone = phone; p.note = note;

    if (oldGroup !== groupLetter) {
      const srcG = findGroup(1, 'R1-' + oldGroup);
      const dstG = findGroup(1, 'R1-' + groupLetter);
      if (srcG && dstG) {
        srcG.playerIds = srcG.playerIds.filter(id => id !== p.id);
        const savedSc = srcG.scores[p.id] || [null, null, null, null];
        delete srcG.scores[p.id];
        srcG.size = srcG.playerIds.length;
        dstG.playerIds.push(p.id);
        dstG.scores[p.id] = savedSc;
        dstG.size = dstG.playerIds.length;
        p.initialGroup = groupLetter;
        addAudit('ROSTER', `Chuyển ${p.name}: Bảng ${oldGroup} -> Bảng ${groupLetter}`);
      }
    }

    const rid = STATE.activeRound;
    const penEl = document.getElementById('pePenalty');
    const penNoteEl = document.getElementById('pePenaltyNote');
    if (penEl) {
      const oldPen = Number(p.penalties?.[rid] || 0);
      const newPen = Number(penEl.value || 0);
      p.penalties[rid] = newPen;
      p.penaltyNotes[rid] = (penNoteEl?.value || '').trim();
      if (oldPen !== newPen) {
        addAudit('PENALTY', `Điều chỉnh điểm V${rid} của ${p.name}: ${oldPen}đ -> ${newPen}đ (${p.penaltyNotes[rid] || 'Không ghi lý do'})`);
      }
    }
    addAudit('ROSTER', `Cập nhật hồ sơ: ${p.name}`);
    showToast(`Đã cập nhật thông tin ${p.name}.`, 'success');
  }

  saveState();
  closeModal('modalPlayerEdit');
  renderAll();
}

function deletePlayer(pid) {
  if (!requirePinUnlocked()) return;
  const p = STATE.players[pid];
  if (!p) return;
  if (!confirm(`Xác nhận xóa tuyển thủ "${p.name}" khỏi giải đấu?`)) return;
  pushUndoSnapshot();
  [1, 2, 3, 4].forEach(rid => {
    STATE.rounds[rid].groups.forEach(g => {
      g.playerIds = g.playerIds.filter(id => id !== pid);
      delete g.scores[pid];
      g.size = g.playerIds.length;
    });
  });
  delete STATE.players[pid];
  addAudit('ROSTER', `Xóa tuyển thủ ${p.name}`);
  saveState();
  renderAll();
  showToast(`Đã xóa tuyển thủ ${p.name}.`, 'warn');
}

function editCurrentSpotlightPlayer() {
  if (!currentSpotlightPid) return;
  closeModal('modalSpotlight');
  openPlayerEditModal(currentSpotlightPid);
}

/* ==================== 4. BRACKET ROADMAP & SCHEDULE ==================== */
function renderBracketScheduleView(root) {
  const stages = [1, 2, 3, 4].map(rid => {
    const rd = STATE.rounds[rid];
    const nodesHtml = rd.groups.length
      ? rd.groups.map(g => {
        const { rows } = computeGroupStandings(g, rid);
        const top2 = rows.slice(0, 2);
        const dotCls = g.status === 'locked' ? 'dot-locked' : (g.status === 'pending' ? 'dot-pending' : 'dot-playing');
        return `
            <div class="bracket-node" onclick="navigateView('round',${rid},'${g.id}')">
              <div class="bracket-node-top">
                <span style="display:inline-flex;align-items:center;gap:6px;"><span class="dot ${dotCls}"></span>${escHtml(g.name)}</span>
                <span class="badge badge-group">${g.size} VĐV</span>
              </div>
              ${top2.map((r, i) => `
                <div class="bracket-leader">
                  <span>#${i + 1} ${escHtml(getPlayerDisplayName(r.pid))}</span>
                  <strong style="color:var(--gold);font-family:var(--font-mono);">${r.points}đ</strong>
                </div>
              `).join('')}
            </div>
          `;
      }).join('')
      : `<div style="text-align:center;padding:22px 10px;color:var(--text-muted);font-size:12px;border:1px dashed var(--border);border-radius:6px;">Chưa mở vòng đấu</div>`;

    return `
      <div class="bracket-stage">
        <div class="bracket-stage-head">
          <h3>${escHtml(rd.name)}</h3>
          <p>${escHtml(rd.desc)}</p>
        </div>
        ${nodesHtml}
      </div>
    `;
  }).join('');

  const schedRows = (STATE.schedule || []).map((s, idx) => {
    const stBadge = s.status === 'done'
      ? '<span class="badge badge-locked">Hoàn thành</span>'
      : (s.status === 'live' ? '<span class="badge badge-checkmate">Đang diễn ra</span>' : '<span class="badge badge-playing">Sắp diễn ra</span>');
    return `
      <tr>
        <td><input type="text" class="input-inline" style="width:128px;text-align:center;" value="${escHtml(s.time)}" onchange="updateScheduleItem(${idx},'time',this.value)"></td>
        <td class="text-left"><input type="text" class="input-inline" style="width:100%;font-family:inherit;" value="${escHtml(s.title)}" onchange="updateScheduleItem(${idx},'title',this.value)"></td>
        <td>
          <select class="select-inline" onchange="updateScheduleItem(${idx},'status',this.value)">
            <option value="upcoming" ${s.status === 'upcoming' ? 'selected' : ''}>Sắp diễn ra</option>
            <option value="live" ${s.status === 'live' ? 'selected' : ''}>Đang diễn ra</option>
            <option value="done" ${s.status === 'done' ? 'selected' : ''}>Hoàn thành</option>
          </select>
        </td>
        <td>${stBadge}</td>
        <td><button class="btn btn-xs btn-red" onclick="deleteScheduleItem(${idx})">Xóa</button></td>
      </tr>
    `;
  }).join('');

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">SƠ ĐỒ LỘ TRÌNH 4 VÒNG ĐẤU (37 → 32 → 16 → 8 → VÔ ĐỊCH)</h2>
        <span style="font-size:12px;color:var(--text-muted);">Bấm vào từng bảng để mở bảng nhập điểm</span>
      </div>
      <div class="card-body"><div class="bracket-flow">${stages}</div></div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">LỊCH TRÌNH THI ĐẤU DAINAM GAMES 2026</h2>
        <button class="btn btn-sm btn-gold" onclick="addScheduleItem()">Thêm mốc lịch</button>
      </div>
      <div class="card-body">
        <div class="alert-banner alert-info" style="margin-bottom:12px;">
          <strong>Thời gian:</strong> ${escHtml(EVENT_INFO.date)} &nbsp;|&nbsp;
          <strong>Địa điểm:</strong> ${escHtml(EVENT_INFO.venue)} &nbsp;|&nbsp;
          <strong>Check-in:</strong> ${escHtml(EVENT_INFO.checkinTime)} &nbsp;|&nbsp;
          <strong>Thi đấu:</strong> ${escHtml(EVENT_INFO.startTime)} &nbsp;|&nbsp;
          <strong>Giải lao:</strong> ${escHtml(EVENT_INFO.breakPer2Games)} &bull; ${escHtml(EVENT_INFO.breakPerRound)}
        </div>
        <div class="table-wrap">
          <table class="esports-table">
            <thead>
              <tr><th>Khung giờ</th><th class="text-left">Nội dung thi đấu</th><th>Cập nhật</th><th>Trạng thái</th><th>Xóa</th></tr>
            </thead>
            <tbody>${schedRows}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function updateScheduleItem(idx, field, val) {
  if (!requirePinUnlocked()) { renderView(); return; }
  STATE.schedule[idx][field] = val;
  saveState();
  renderView();
}
function addScheduleItem() {
  if (!requirePinUnlocked()) return;
  STATE.schedule.push({ id: 'S' + Date.now(), time: '19:00 - 19:30', title: 'Mốc lịch trình mới', stage: 'Khác', status: 'upcoming' });
  saveState();
  renderView();
}
function deleteScheduleItem(idx) {
  if (!requirePinUnlocked()) return;
  STATE.schedule.splice(idx, 1);
  saveState();
  renderView();
}

/* ==================== 5. PRIZE POOL & MVP AWARDS ==================== */
function renderAwardsView(root) {
  const awards = computeTournamentAwards();
  const makeCard = (title, statObj, valText) => statObj ? `
    <div class="award-card" onclick="openSpotlight('${statObj.pid}')">
      <div class="award-title">${title}</div>
      <div class="award-player">${escHtml(statObj.displayName)}</div>
      <div class="award-stat">${valText}</div>
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Tổng ${statObj.totalPointsAll}đ | ${statObj.totalGames} ván</div>
    </div>
  ` : `
    <div class="award-card">
      <div class="award-title">${title}</div>
      <div class="award-player" style="color:var(--text-muted);">Chưa có dữ liệu</div>
      <div class="award-stat">-</div>
    </div>
  `;

  const prizeRows = (STATE.prizes || []).map((pr, idx) => `
    <tr>
      <td class="rank-cell">${idx + 1}</td>
      <td class="text-left"><input type="text" class="input-inline" style="width:100%;font-family:inherit;color:var(--gold);font-weight:700;" value="${escHtml(pr.rankLabel)}" onchange="updatePrizeItem(${idx},'rankLabel',this.value)"></td>
      <td><input type="number" min="1" class="input-inline" style="width:68px;text-align:center;" value="${pr.qty != null ? pr.qty : 1}" onchange="updatePrizeItem(${idx},'qty',Number(this.value)||1)"></td>
      <td class="text-left"><input type="text" class="input-inline" style="width:100%;font-family:inherit;" value="${escHtml(pr.reward)}" onchange="updatePrizeItem(${idx},'reward',this.value)"></td>
      <td class="text-left"><input type="text" class="input-inline" style="width:100%;font-family:inherit;color:var(--text-muted);" value="${escHtml(pr.note || '')}" onchange="updatePrizeItem(${idx},'note',this.value)"></td>
      <td><button class="btn btn-xs btn-red" onclick="deletePrizeItem(${idx})">Xóa</button></td>
    </tr>
  `).join('');

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">THỐNG KÊ DANH HIỆU CÁ NHÂN &amp; MVP TOÀN GIẢI</h2>
        <button class="btn btn-sm btn-gold" onclick="openLedDirect('celebration')">Mở màn hình LED Vinh Danh &amp; Pháo Hoa</button>
      </div>
      <div class="card-body">
        <div class="awards-grid">
          ${makeCard('Vua Top 1 (Most Wins)', awards.mostWins, awards.mostWins ? `${awards.mostWins.top1All} lần Top 1` : '')}
          ${makeCard('Vua Điểm Số Toàn Giải', awards.highestPoints, awards.highestPoints ? `${awards.highestPoints.totalPointsAll} điểm` : '')}
          ${makeCard('Thứ Hạng Trung Bình Tốt Nhất', awards.bestAvg, awards.bestAvg ? `Avg #${awards.bestAvg.avgPlace}` : '')}
          ${makeCard('Tỷ Lệ Top 4 Cao Nhất', awards.bestTop4Rate, awards.bestTop4Rate ? `${awards.bestTop4Rate.top4Rate}% Top 4` : '')}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">CƠ CẤU GIẢI THƯỞNG (PRIZE POOL — DAINAM GAMES 2026)</h2>
        <button class="btn btn-sm btn-gold" onclick="addPrizeItem()">Thêm hạng mục</button>
      </div>
      <div class="card-body">
        <div class="table-wrap">
          <table class="esports-table">
            <thead>
              <tr><th style="width:46px;">TT</th><th class="text-left">Giải</th><th style="width:90px;">Số lượng</th><th class="text-left">Phần thưởng</th><th class="text-left">Ghi chú</th><th>Xóa</th></tr>
            </thead>
            <tbody>${prizeRows}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function updatePrizeItem(idx, field, val) {
  if (!requirePinUnlocked()) { renderView(); return; }
  STATE.prizes[idx][field] = val;
  saveState();
}
function addPrizeItem() {
  if (!requirePinUnlocked()) return;
  STATE.prizes.push({ id: 'PR' + Date.now(), rankLabel: 'Giải phụ mới', qty: 1, reward: '500.000đ', note: '' });
  saveState();
  renderView();
}
function deletePrizeItem(idx) {
  if (!requirePinUnlocked()) return;
  STATE.prizes.splice(idx, 1);
  saveState();
  renderView();
}

/* ==================== 6. ADMIN LOGIN GATE & REFEREE PIN LOCK ==================== */
const ADMIN_AUTH_STORAGE_KEY = 'DAINAM_GAMES_2026_ADMIN_SESSION_V1';
const ADMIN_ALLOWED_EMAIL = 'dnuesportsclub@gmail.com';
let adminLoginAttempts = 0;
let adminLoginBlockedUntil = 0;
let adminAppBootstrapped = false;

function isAdminAuthenticated() {
  try {
    const raw = sessionStorage.getItem(ADMIN_AUTH_STORAGE_KEY) || localStorage.getItem(ADMIN_AUTH_STORAGE_KEY);
    if (!raw) return false;
    const obj = JSON.parse(raw);
    return !!(obj && obj.email === ADMIN_ALLOWED_EMAIL && obj.ok === true);
  } catch (e) {
    return false;
  }
}

function showAdminLoginGate() {
  const gate = document.getElementById('adminLoginGate');
  const shell = document.getElementById('adminAppShell');
  const viewRoot = document.getElementById('viewRoot');
  if (shell) shell.style.display = 'none';
  if (viewRoot) viewRoot.innerHTML = '';
  if (gate) gate.style.display = 'flex';
  const passEl = document.getElementById('loginPassInput');
  if (passEl) passEl.value = '';
  setTimeout(() => document.getElementById('loginEmailInput')?.focus(), 50);
}

function bootstrapAdminApp() {
  const gate = document.getElementById('adminLoginGate');
  const shell = document.getElementById('adminAppShell');
  if (gate) gate.style.display = 'none';
  if (shell) shell.style.display = '';

  syncTimerFromState();
  renderAll();

  if (!adminAppBootstrapped) {
    adminAppBootstrapped = true;
    if (typeof pullCloudState === 'function' && getFirebaseEndpoint()) {
      pullCloudState(() => {
        applyThemeUI();
        syncTimerFromState();
        renderAll();
      }, { seedIfEmpty: true });
    }
  }
}

function submitAdminLogin() {
  const errEl = document.getElementById('loginErrorMsg');
  const now = Date.now();
  if (adminLoginBlockedUntil > now) {
    const sec = Math.ceil((adminLoginBlockedUntil - now) / 1000);
    if (errEl) errEl.textContent = `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ${sec} giây.`;
    return;
  }

  const email = (document.getElementById('loginEmailInput')?.value || '').trim().toLowerCase();
  const pass = (document.getElementById('loginPassInput')?.value || '').trim();
  const remember = !!document.getElementById('loginRememberChk')?.checked;
  const expectedPin = String(STATE?.settings?.pinCode || 'dnutft2026');

  if (email === ADMIN_ALLOWED_EMAIL && pass === expectedPin) {
    adminLoginAttempts = 0;
    adminLoginBlockedUntil = 0;
    if (errEl) errEl.textContent = '';

    const sessionPayload = JSON.stringify({ email: ADMIN_ALLOWED_EMAIL, ok: true, ts: now });
    try {
      sessionStorage.setItem(ADMIN_AUTH_STORAGE_KEY, sessionPayload);
      if (remember) localStorage.setItem(ADMIN_AUTH_STORAGE_KEY, sessionPayload);
      else localStorage.removeItem(ADMIN_AUTH_STORAGE_KEY);
    } catch (e) {}

    addAudit('SECURITY', `Đăng nhập quản trị hệ thống (${ADMIN_ALLOWED_EMAIL}).`);
    saveState();
    bootstrapAdminApp();
    showToast('Đăng nhập quản trị thành công.', 'success');
  } else {
    adminLoginAttempts++;
    if (adminLoginAttempts >= 5) {
      adminLoginBlockedUntil = now + 10000;
      adminLoginAttempts = 0;
      if (errEl) errEl.textContent = 'Nhập sai quá 5 lần. Tạm khóa đăng nhập 10 giây.';
    } else {
      if (errEl) errEl.textContent = 'Gmail quản trị hoặc mật khẩu không chính xác.';
    }
  }
}

function logoutAdmin() {
  if (!confirm('Đăng xuất khỏi trang quản trị Trọng tài?')) return;
  try {
    sessionStorage.removeItem(ADMIN_AUTH_STORAGE_KEY);
    localStorage.removeItem(ADMIN_AUTH_STORAGE_KEY);
  } catch (e) {}
  showAdminLoginGate();
  showToast('Đã đăng xuất khỏi hệ thống quản trị.', 'info');
}

function updatePinButtonUI() {
  const btn = document.getElementById('btnPinToggle');
  if (!btn) return;
  if (STATE.settings.pinLocked) {
    btn.textContent = 'Đang khóa PIN';
    btn.classList.add('btn-red');
  } else {
    btn.textContent = 'Khóa PIN';
    btn.classList.remove('btn-red');
  }
}

function togglePinLock() {
  if (STATE.settings.pinLocked) {
    openPinModal();
  } else {
    STATE.settings.pinLocked = true;
    addAudit('SECURITY', 'Bật khóa PIN chế độ Trọng tài.');
    saveState();
    renderAll();
    showToast('Đã khóa thao tác chỉnh sửa bằng mã PIN.', 'warn');
  }
}

function openPinModal() {
  document.getElementById('pinUnlockInput').value = '';
  document.getElementById('pinErrorMsg').textContent = '';
  openModal('modalPin');
  setTimeout(() => document.getElementById('pinUnlockInput')?.focus(), 50);
}

function confirmPinUnlock() {
  const val = (document.getElementById('pinUnlockInput')?.value || '').trim();
  const expected = String(STATE.settings.pinCode || 'dnutft2026');
  if (val === expected) {
    STATE.settings.pinLocked = false;
    addAudit('SECURITY', 'Mở khóa quyền Trọng tài bằng mã PIN.');
    saveState();
    closeModal('modalPin');
    renderAll();
    showToast('Đã mở khóa quyền chỉnh sửa.', 'success');
  } else {
    document.getElementById('pinErrorMsg').textContent = 'Mã PIN không chính xác.';
  }
}

function updatePinCode(newPin) {
  if (!requirePinUnlocked()) return;
  const clean = (newPin || '').trim();
  if (clean.length < 4) { showToast('Mã PIN cần tối thiểu 4 ký tự.', 'warn'); return; }
  STATE.settings.pinCode = clean;
  addAudit('SECURITY', 'Cập nhật mã PIN bảo vệ Trọng tài.');
  saveState();
  showToast('Đã cập nhật mã PIN mới.', 'success');
}

/* ==================== 7. DISPUTE & INCIDENT TICKET LOG ==================== */
function renderDisputesView(root) {
  const list = STATE.disputes || [];
  const rowsHtml = list.map(d => {
    const sevCls = d.severity === 'high' ? 'badge-elim' : (d.severity === 'medium' ? 'badge-pending' : 'badge-playing');
    const sevTxt = d.severity === 'high' ? 'Khẩn cấp' : (d.severity === 'medium' ? 'Trung bình' : 'Thấp');
    const stBadge = d.status === 'resolved'
      ? '<span class="badge badge-locked">Đã giải quyết</span>'
      : '<span class="badge badge-checkmate">Đang xử lý</span>';

    return `
      <tr>
        <td class="audit-ts">${escHtml(d.ts)}</td>
        <td><span class="badge badge-group">${escHtml(d.lobby)}</span></td>
        <td style="font-weight:700;">${escHtml(d.player)}</td>
        <td class="text-left">
          <div style="font-weight:600;">${escHtml(d.issue)}</div>
          <input type="text" class="input-inline" style="width:100%;margin-top:4px;font-size:12px;font-family:inherit;"
            value="${escHtml(d.resolution || '')}" placeholder="Nhập phán quyết của trọng tài..."
            onchange="updateDisputeResolution('${d.id}',this.value)">
        </td>
        <td><span class="badge ${sevCls}">${sevTxt}</span></td>
        <td>${stBadge}</td>
        <td>
          <div style="display:inline-flex;gap:5px;">
            <button class="btn btn-xs ${d.status === 'resolved' ? '' : 'btn-emerald'}" onclick="toggleDisputeStatus('${d.id}')">
              ${d.status === 'resolved' ? 'Mở lại' : 'Chốt xong'}
            </button>
            <button class="btn btn-xs btn-red" onclick="deleteDispute('${d.id}')">Xóa</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">PHIẾU GHI NHẬN KHIẾU NẠI &amp; SỰ CỐ TRỌNG TÀI</h2>
        <button class="btn btn-sm btn-emerald" onclick="exportDisputesCsv()">Xuất biên bản (.CSV)</button>
      </div>
      <div class="card-body">
        <div style="display:grid;grid-template-columns:150px 200px 1fr 140px auto;gap:8px;align-items:end;margin-bottom:14px;" class="qr-export-grid">
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Bảng / Ván</label>
            <input type="text" id="dispLobby" class="input-inline" style="width:100%;" placeholder="VD: Bảng A - V2">
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Tuyển thủ</label>
            <input type="text" id="dispPlayer" class="input-inline" style="width:100%;font-family:inherit;" placeholder="Họ tên VĐV...">
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Nội dung sự cố / Khiếu nại</label>
            <input type="text" id="dispIssue" class="input-inline" style="width:100%;font-family:inherit;" placeholder="VD: Mất kết nối giữa ván / Khiếu nại sai thứ hạng...">
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Mức độ</label>
            <select id="dispSeverity" class="select-inline" style="width:100%;">
              <option value="low">Thấp</option>
              <option value="medium" selected>Trung bình</option>
              <option value="high">Khẩn cấp</option>
            </select>
          </div>
          <button class="btn btn-gold" onclick="addDisputeTicket()">Ghi nhận</button>
        </div>

        <div class="table-wrap">
          <table class="esports-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Sảnh / Ván</th>
                <th>Tuyển thủ</th>
                <th class="text-left">Sự cố &amp; Phán quyết Trọng tài</th>
                <th>Mức độ</th>
                <th>Trạng thái</th>
                <th>Xử lý</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="7" style="padding:24px;color:var(--text-muted);">Chưa có khiếu nại hoặc sự cố nào được ghi nhận.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function addDisputeTicket() {
  if (!requirePinUnlocked()) return;
  const lobby = (document.getElementById('dispLobby')?.value || '').trim() || `Vòng ${STATE.activeRound}`;
  const player = (document.getElementById('dispPlayer')?.value || '').trim() || 'Chưa rõ';
  const issue = (document.getElementById('dispIssue')?.value || '').trim();
  const severity = document.getElementById('dispSeverity')?.value || 'medium';
  if (!issue) { showToast('Vui lòng nhập nội dung sự cố.', 'warn'); return; }

  pushUndoSnapshot();
  STATE.disputes.unshift({
    id: 'D' + Date.now(), ts: nowTimeStr(), lobby, player, issue, severity, status: 'open', resolution: ''
  });
  addAudit('DISPUTE', `Ghi nhận sự cố [${lobby}] - ${player}: ${issue}`);
  saveState();
  renderAll();
  showToast('Đã lập phiếu ghi nhận sự cố.', 'warn');
}

function updateDisputeResolution(id, val) {
  if (!requirePinUnlocked()) return;
  const d = STATE.disputes.find(x => x.id === id);
  if (!d) return;
  d.resolution = val;
  saveState();
}

function toggleDisputeStatus(id) {
  if (!requirePinUnlocked()) return;
  const d = STATE.disputes.find(x => x.id === id);
  if (!d) return;
  pushUndoSnapshot();
  d.status = d.status === 'resolved' ? 'open' : 'resolved';
  addAudit('DISPUTE', `Phiếu [${d.lobby} - ${d.player}] -> ${d.status === 'resolved' ? 'Đã giải quyết' : 'Mở lại'}`);
  saveState();
  renderAll();
}

function deleteDispute(id) {
  if (!requirePinUnlocked()) return;
  pushUndoSnapshot();
  STATE.disputes = STATE.disputes.filter(x => x.id !== id);
  saveState();
  renderAll();
}

function exportDisputesCsv() {
  const rows = [['Thời gian', 'Sảnh/Ván', 'Tuyển thủ', 'Nội dung sự cố', 'Mức độ', 'Trạng thái', 'Phán quyết trọng tài']];
  (STATE.disputes || []).forEach(d => rows.push([d.ts, d.lobby, d.player, d.issue, d.severity, d.status, d.resolution]));
  const csv = '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `BienBan_SuCo_DAINAM_GAMES_2026.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ==================== 8. PENALTY REGULATIONS, DEPOSIT & VIOLATIONS ==================== */
let violEvidenceDataUrl = null;
let penaltyFilterMode = 'ALL'; // 'ALL' | 'VIOLATED' | 'DQ'
let penaltySearchQuery = '';

function openViolationFromSpotlight() {
  if (!currentSpotlightPid) return;
  closeModal('modalSpotlight');
  openViolationModal(currentSpotlightPid);
}

function openViolationModal(pid = null, preRuleCode = 'LATE') {
  if (!requirePinUnlocked()) return;
  violEvidenceDataUrl = null;

  const allP = Object.values(STATE.players);
  const selectedPid = pid || allP[0]?.id || '';

  const playerOpts = allP.map(p =>
    `<option value="${p.id}" ${p.id === selectedPid ? 'selected' : ''}>${escHtml(getPlayerDisplayName(p.id))} (Bảng ${escHtml(p.initialGroup)})${p.status === 'dq' ? ' [ĐÃ BỊ LOẠI DQ]' : ''}</option>`
  ).join('');

  const ruleOpts = PENALTY_RULES.map(r =>
    `<option value="${r.code}" ${r.code === preRuleCode ? 'selected' : ''}>${r.stt}. ${escHtml(r.title)}</option>`
  ).join('');

  document.getElementById('violationModalBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Tuyển thủ vi phạm</label>
          <select id="violPidSelect" class="select-inline" style="width:100%;" onchange="refreshViolationPreview()">
            ${playerOpts}
          </select>
        </div>
        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Lỗi vi phạm (Quy định Dainam Games)</label>
          <select id="violRuleSelect" class="select-inline" style="width:100%;" onchange="refreshViolationPreview()">
            ${ruleOpts}
          </select>
        </div>
      </div>

      <!-- Options for game-linked rules (Rule 1 Late, Rule 10 Early FF, Rule 11 Bug Abuse) -->
      <div id="violGameOptions" style="display:none;padding:10px 12px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;">
        <div style="display:grid;grid-template-columns:1.2fr 0.8fr 0.8fr;gap:10px;">
          <div id="violLateTypeWrap">
            <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Mức độ đi muộn</label>
            <select id="violLateType" class="select-inline" style="width:100%;" onchange="refreshViolationPreview()">
              <option value="under30">Đi muộn dưới 30p (Huỷ ván + trừ 50k cọc)</option>
              <option value="over30">Đi muộn sau 30p (Loại khỏi giải)</option>
            </select>
          </div>
          <div id="violFineRangeWrap" style="display:none;">
            <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Mức trừ cọc (30k – 50k)</label>
            <select id="violCustomFineSelect" class="select-inline" style="width:100%;" onchange="refreshViolationPreview()">
              <option value="30000">Trừ 30.000đ tiền cọc</option>
              <option value="40000">Trừ 40.000đ tiền cọc</option>
              <option value="50000">Trừ 50.000đ tiền cọc</option>
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Vòng áp dụng</label>
            <select id="violRoundSelect" class="select-inline" style="width:100%;" onchange="refreshViolationPreview()">
              <option value="1" ${STATE.activeRound === 1 ? 'selected' : ''}>Vòng 1</option>
              <option value="2" ${STATE.activeRound === 2 ? 'selected' : ''}>Vòng 2</option>
              <option value="3" ${STATE.activeRound === 3 ? 'selected' : ''}>Bán Kết</option>
              <option value="4" ${STATE.activeRound === 4 ? 'selected' : ''}>Chung Kết</option>
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Ván vi phạm</label>
            <select id="violGameSelect" class="select-inline" style="width:100%;" onchange="refreshViolationPreview()">
              <option value="0">Ván 1</option>
              <option value="1">Ván 2</option>
              <option value="2">Ván 3</option>
              <option value="3">Ván 4</option>
              <option value="4">Ván 5</option>
              <option value="5">Ván 6</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Live Auto-Escalation Outcome Preview -->
      <div id="violOutcomePreview"></div>

      <div style="display:grid;grid-template-columns:1fr 180px;gap:10px;">
        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Ghi chú / Mô tả chi tiết vi phạm</label>
          <input type="text" id="violNoteInput" class="input-inline" style="width:100%;font-family:inherit;" placeholder="VD: Đến sảnh trễ 12 phút ở ván 2, trọng tài xác nhận...">
        </div>
        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Trọng tài lập biên bản</label>
          <input type="text" id="violRefInput" class="input-inline" style="width:100%;font-family:inherit;" placeholder="Tên trọng tài...">
        </div>
      </div>

      <!-- Optional Violation Evidence Photo -->
      <div style="padding:10px 12px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">Ảnh bằng chứng vi phạm (tuỳ chọn — chọn tệp hoặc nhấn Ctrl+V để dán)</span>
          <div style="display:flex;gap:6px;">
            <input type="file" id="violEvidenceFile" accept="image/*" style="display:none" onchange="handleViolationEvidenceFile(this.files[0]); this.value='';">
            <button class="btn btn-xs btn-cyan" onclick="document.getElementById('violEvidenceFile').click()">Tải ảnh bằng chứng</button>
            <button class="btn btn-xs btn-red" id="btnClearViolImg" style="display:none;" onclick="clearViolationEvidence()">Xóa ảnh</button>
          </div>
        </div>
        <img id="violEvidencePreview" alt="Bằng chứng vi phạm" style="display:none;max-width:100%;max-height:160px;margin-top:8px;border-radius:4px;border:1px solid var(--border);">
      </div>

      <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;">
        <input type="checkbox" id="chkViolAutoApplyScore" checked>
        Tự động áp dụng lên bảng điểm (Huỷ ván đi muộn về 0 điểm / Chuyển trạng thái Bị loại DQ &amp; không cho đi tiếp)
      </label>
    </div>
  `;

  refreshViolationPreview();
  openModal('modalViolation');
}

function refreshViolationPreview() {
  const pid = document.getElementById('violPidSelect')?.value;
  const ruleCode = document.getElementById('violRuleSelect')?.value;
  const rule = PENALTY_RULES.find(r => r.code === ruleCode);

  const gameBox = document.getElementById('violGameOptions');
  const lateWrap = document.getElementById('violLateTypeWrap');
  const fineWrap = document.getElementById('violFineRangeWrap');
  if (gameBox) gameBox.style.display = (rule && rule.needsGame) ? 'block' : 'none';
  if (lateWrap) lateWrap.style.display = ruleCode === 'LATE' ? 'block' : 'none';
  if (fineWrap) fineWrap.style.display = ruleCode === 'EARLY_FF' ? 'block' : 'none';

  const lateOver30 = document.getElementById('violLateType')?.value === 'over30';
  const gameIdx = Number(document.getElementById('violGameSelect')?.value || 0);
  const customFine = Number(document.getElementById('violCustomFineSelect')?.value || 30000);
  const out = evaluateViolationOutcome(pid, ruleCode, { lateOver30, gameIdx, customFine });
  const sum = getPlayerViolationSummary(pid);
  const nextRemaining = out.finePercent === 100
    ? 0
    : Math.max(0, sum.depositRemaining - out.fineAmount);

  const alertCls = out.severity === 'dq' ? 'alert-danger' : (out.severity === 'fine' ? 'alert-gold' : 'alert-info');
  const box = document.getElementById('violOutcomePreview');
  if (box) {
    box.innerHTML = `
      <div class="alert-banner ${alertCls}" style="margin-bottom:0;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">
          KHUNG XỬ PHẠT TỰ ĐỘNG — LỖI #${out.rule.stt} (VI PHẠM LẦN THỨ ${out.offenseCount})
        </div>
        <div style="font-size:14px;font-weight:800;margin-bottom:4px;">${escHtml(out.actionSummary)}</div>
        <div style="font-size:12px;opacity:0.9;">
          Quy định gốc: ${escHtml(out.rule.summary)}
        </div>
        <div style="font-size:12px;margin-top:6px;font-family:var(--font-mono);">
          Tiền cọc hiện còn: <strong>${formatVnd(sum.depositRemaining)}</strong> -> Sau xử phạt: <strong>${formatVnd(nextRemaining)}</strong>
        </div>
      </div>
    `;
  }
}

async function handleViolationEvidenceFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  try {
    violEvidenceDataUrl = await compressImageFile(file, 1024, 0.76);
    const img = document.getElementById('violEvidencePreview');
    if (img) { img.src = violEvidenceDataUrl; img.style.display = 'block'; }
    const btn = document.getElementById('btnClearViolImg');
    if (btn) btn.style.display = 'inline-flex';
    showToast('Đã đính kèm ảnh bằng chứng vi phạm.', 'success');
  } catch (e) {
    showToast('Không thể đọc ảnh bằng chứng.', 'error');
  }
}

function clearViolationEvidence() {
  violEvidenceDataUrl = null;
  const img = document.getElementById('violEvidencePreview');
  if (img) { img.src = ''; img.style.display = 'none'; }
  const btn = document.getElementById('btnClearViolImg');
  if (btn) btn.style.display = 'none';
}

async function confirmApplyViolation() {
  if (!requirePinUnlocked()) return;
  const pid = document.getElementById('violPidSelect')?.value;
  const ruleCode = document.getElementById('violRuleSelect')?.value;
  if (!pid || !STATE.players[pid]) return;

  const lateOver30 = ruleCode === 'LATE' && document.getElementById('violLateType')?.value === 'over30';
  const roundId = Number(document.getElementById('violRoundSelect')?.value || STATE.activeRound || 1);
  const gameIdx = Number(document.getElementById('violGameSelect')?.value || 0);
  const customFine = Number(document.getElementById('violCustomFineSelect')?.value || 30000);
  const note = (document.getElementById('violNoteInput')?.value || '').trim();
  const referee = (document.getElementById('violRefInput')?.value || '').trim();
  const autoApply = document.getElementById('chkViolAutoApplyScore')?.checked;

  const out = evaluateViolationOutcome(pid, ruleCode, { lateOver30, gameIdx, customFine });
  if (out.disqualify) {
    if (!confirm(`XÁC NHẬN LOẠI KHỎI GIẢI (DQ):\nTuyển thủ: ${getPlayerDisplayName(pid)}\nHình thức: ${out.actionSummary}\n\nTiếp tục áp dụng?`)) return;
  }

  pushUndoSnapshot();

  const violId = 'V' + Date.now();
  let finalEvUrl = violEvidenceDataUrl;
  let evDriveUrl = null;
  let evFileId = null;

  if (violEvidenceDataUrl && typeof getDriveScriptUrl === 'function' && getDriveScriptUrl()) {
    showToast('Đang tải ảnh bằng chứng vi phạm lên Google Drive...', 'info');
    const safePl = normalizeVN(getPlayerDisplayName(pid)).replace(/\s+/g, '-');
    const up = await uploadImageToDrive({
      category: 'evidence',
      fileName: `XuPhat_${violId}_${safePl}.jpg`,
      dataUrl: violEvidenceDataUrl
    });
    if (up && up.imageUrl) {
      finalEvUrl = up.imageUrl;
      evDriveUrl = up.driveUrl;
      evFileId = up.fileId;
    }
  }

  const rec = {
    id: violId,
    ts: nowTimeStr(),
    pid,
    ruleCode,
    ruleStt: out.rule.stt,
    ruleTitle: out.rule.title,
    offenseCount: out.offenseCount,
    lateOver30,
    roundId,
    gameIdx: out.voidGame ? gameIdx : null,
    fineAmount: out.fineAmount,
    finePercent: out.finePercent,
    actionSummary: out.actionSummary,
    voidedGame: out.voidGame,
    disqualified: out.disqualify,
    note,
    referee,
    evidenceUrl: finalEvUrl,
    evidenceDriveUrl: evDriveUrl,
    evidenceFileId: evFileId
  };
  STATE.violations.unshift(rec);

  if (autoApply) {
    // 1. Void specific late game -> 0 pts, OR set last place (rank 8 / group.size) for Early FF / Bug Abuse
    if (out.voidGame || out.setLastPlace) {
      const rd = STATE.rounds[roundId];
      const gCount = getGroupGameCount(roundId);
      rd?.groups.forEach(g => {
        if (g.playerIds.includes(pid)) {
          ensureGroupScoreLengths(g, gCount);
          if (gameIdx < gCount) g.scores[pid][gameIdx] = out.setLastPlace ? g.size : 0;
        }
      });
    }
    // 2. Disqualify player (DQ)
    if (out.disqualify) {
      STATE.players[pid].status = 'dq';
      const rd = STATE.rounds[STATE.activeRound];
      const gCount = getGroupGameCount(STATE.activeRound);
      rd?.groups.forEach(g => {
        if (g.playerIds.includes(pid)) {
          ensureGroupScoreLengths(g, gCount);
          for (let i = 0; i < gCount; i++) {
            if (g.scores[pid][i] === null || g.scores[pid][i] === '') g.scores[pid][i] = 0;
          }
        }
      });
    }
  }

  addAudit('PENALTY', `Xử phạt ${getPlayerDisplayName(pid)} | Lỗi #${out.rule.stt} (${out.rule.title}) -> ${out.actionSummary}${note ? ' | ' + note : ''}`);
  saveState();
  closeModal('modalViolation');
  renderAll();
  showToast(`Đã áp dụng xử phạt cho ${getPlayerDisplayName(pid)}: ${out.actionSummary}`, out.disqualify ? 'error' : 'warn');
}

function revokeViolation(vid) {
  if (!requirePinUnlocked()) return;
  const idx = (STATE.violations || []).findIndex(v => v.id === vid);
  if (idx === -1) return;
  const v = STATE.violations[idx];
  if (!confirm(`Huỷ biên bản xử phạt của ${getPlayerDisplayName(v.pid)} (${v.actionSummary}) và hoàn lại tiền cọc?`)) return;

  pushUndoSnapshot();
  STATE.violations.splice(idx, 1);
  if (v.evidenceFileId && typeof deleteDriveFile === 'function') deleteDriveFile(v.evidenceFileId);

  // If player no longer has any DQ violation, restore status from 'dq' back to 'present'
  const stillDQ = STATE.violations.some(x => x.pid === v.pid && x.disqualified);
  if (!stillDQ && STATE.players[v.pid]?.status === 'dq') {
    STATE.players[v.pid].status = 'checked_in';
  }
  addAudit('PENALTY', `Huỷ biên bản xử phạt của ${getPlayerDisplayName(v.pid)} (${v.ruleTitle})`);
  saveState();
  renderAll();
  showToast('Đã huỷ biên bản xử phạt và cập nhật lại tiền cọc.', 'info');
}

function openViolationEvidenceLightbox(vid) {
  const v = (STATE.violations || []).find(x => x.id === vid);
  if (!v || !v.evidenceUrl) return;
  document.getElementById('proofLightboxTitle').textContent =
    `BẰNG CHỨNG XỬ PHẠT — ${getPlayerDisplayName(v.pid).toUpperCase()} (LỖI #${v.ruleStt})`;
  document.getElementById('proofLightboxBody').innerHTML = `
    <div style="padding:10px 12px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;margin-bottom:12px;font-size:12.5px;">
      <div><strong>Lỗi:</strong> ${escHtml(v.ruleTitle)} (Lần ${v.offenseCount})</div>
      <div><strong>Hình thức xử phạt:</strong> <span style="color:var(--red);font-weight:700;">${escHtml(v.actionSummary)}</span></div>
      <div><strong>Thời gian:</strong> ${escHtml(v.ts)} ${v.referee ? '| <strong>Trọng tài:</strong> ' + escHtml(v.referee) : ''}</div>
      ${v.note ? `<div><strong>Ghi chú:</strong> ${escHtml(v.note)}</div>` : ''}
    </div>
    <div style="text-align:center;background:#050912;border:1px solid var(--border);border-radius:6px;padding:8px;">
      <img src="${v.evidenceUrl}" alt="Bằng chứng vi phạm" style="max-width:100%;max-height:62vh;border-radius:4px;display:block;margin:0 auto;">
    </div>
  `;
  document.getElementById('proofLightboxFooter').innerHTML = `
    ${v.evidenceDriveUrl ? `<a class="btn btn-sm btn-cyan" href="${escHtml(v.evidenceDriveUrl)}" target="_blank" rel="noopener">Mở trên Google Drive</a>` : ''}
    <a class="btn btn-sm btn-gold" href="${v.evidenceFileId ? 'https://drive.google.com/uc?export=download&id=' + v.evidenceFileId : v.evidenceUrl}" download="BangChung_XuPhat_${v.id}.jpg" target="_blank" rel="noopener">Tải ảnh về (.JPG)</a>
    <button class="btn btn-sm" onclick="closeModal('modalProofLightbox')">Đóng</button>
  `;
  openModal('modalProofLightbox');
}

function updateDefaultDeposit(val) {
  if (!requirePinUnlocked()) { renderView(); return; }
  const num = Math.max(0, Number(val) || 0);
  pushUndoSnapshot();
  STATE.settings.defaultDeposit = num;
  addAudit('CONFIG', `Đặt mức tiền cọc mặc định -> ${formatVnd(num)}`);
  saveState();
  renderAll();
  showToast(`Đã cập nhật mức tiền cọc mặc định: ${formatVnd(num)}`, 'success');
}

function updatePlayerCustomDeposit(pid, val) {
  if (!requirePinUnlocked()) { renderView(); return; }
  const p = STATE.players[pid];
  if (!p) return;
  p.deposit = (val === '' || val === null) ? null : Math.max(0, Number(val) || 0);
  saveState();
  renderAll();
}

function renderPenaltiesView(root) {
  const allP = Object.values(STATE.players);
  const violations = STATE.violations || [];
  let sumDepositBase = 0;
  let sumFine = 0;
  let dqCount = 0;
  allP.forEach(p => {
    const s = getPlayerViolationSummary(p.id);
    sumDepositBase += s.depositBase;
    sumFine += s.totalFine;
    if (s.isDQ) dqCount++;
  });
  const sumRefund = Math.max(0, sumDepositBase - sumFine);

  // 1. Official 12-rule Regulation Table (verbatim from Dainam Games TFT Mobile sheet)
  const rulesRows = PENALTY_RULES.map(r => `
    <tr>
      <td class="rank-cell" style="vertical-align:top;">${r.stt}</td>
      <td class="text-left" style="min-width:240px;vertical-align:top;line-height:1.45;">${formatPenaltyRuleTitleHtml(r)}</td>
      <td class="text-left" style="color:var(--text-secondary);vertical-align:top;line-height:1.45;">${formatPenaltyRuleLinesHtml(r)}</td>
      <td style="vertical-align:top;"><button class="btn btn-xs btn-red" onclick="openViolationModal(null,'${r.code}')">Áp dụng lỗi này</button></td>
    </tr>
  `).join('');

  // 2. Deposit & Settlement Table for all 37 players
  const q = normalizeVN(penaltySearchQuery);
  const filteredP = allP.filter(p => {
    const s = getPlayerViolationSummary(p.id);
    if (penaltyFilterMode === 'VIOLATED' && s.count === 0) return false;
    if (penaltyFilterMode === 'DQ' && !s.isDQ) return false;
    if (!q) return true;
    return normalizeVN(`${p.name} ${p.ign} Bảng ${p.initialGroup}`).includes(q);
  });

  const depositRows = filteredP.map((p, idx) => {
    const s = getPlayerViolationSummary(p.id);
    const stBadge = s.isDQ
      ? '<span class="badge badge-elim">BỊ LOẠI (DQ)</span>'
      : (s.totalFine > 0 ? '<span class="badge badge-checkmate">ĐÃ TRỪ CỌC</span>'
        : (s.count > 0 ? '<span class="badge badge-pending">CẢNH CÁO</span>' : '<span class="badge badge-pass">BÌNH THƯỜNG</span>'));
    return `
      <tr class="${s.isDQ ? 'row-elim' : (s.totalFine > 0 ? 'row-checkmate' : '')}">
        <td class="tb-cell">${idx + 1}</td>
        <td class="text-left">
          <button class="player-name-btn ${s.isDQ ? 'player-absent' : ''}" onclick="openSpotlight('${p.id}')">${escHtml(getPlayerDisplayName(p.id))}</button>
        </td>
        <td><span class="badge badge-group">Bảng ${escHtml(p.initialGroup)}</span></td>
        <td>
          <input type="number" class="input-inline" style="width:105px;text-align:right;" step="10000" min="0"
            value="${s.depositBase}" onchange="updatePlayerCustomDeposit('${p.id}',this.value)" title="Chỉnh tiền cọc riêng cho VĐV này">
        </td>
        <td class="tb-cell" style="font-weight:700;color:${s.count ? 'var(--gold)' : 'var(--text-muted)'};">${s.count}</td>
        <td style="font-family:var(--font-mono);font-weight:700;color:${s.totalFine ? 'var(--red)' : 'var(--text-muted)'};">
          ${s.totalFine ? '-' + formatVnd(s.totalFine) : '0đ'}
        </td>
        <td style="font-family:var(--font-mono);font-weight:800;color:var(--emerald);">${formatVnd(s.depositRemaining)}</td>
        <td>${stBadge}</td>
        <td>
          <button class="btn btn-xs btn-red" onclick="openViolationModal('${p.id}')">Xử phạt</button>
        </td>
      </tr>
    `;
  }).join('');

  // 3. Violation History Log
  const historyRows = violations.map(v => {
    const dispFine = (v.disqualified && !v.fineAmount) ? getPlayerDepositBase(v.pid) : Number(v.fineAmount || 0);
    return `
    <tr class="${v.disqualified ? 'row-elim' : ''}">
      <td class="audit-ts">${escHtml(v.ts)}</td>
      <td class="text-left" style="font-weight:700;">
        <button class="player-name-btn" onclick="openSpotlight('${v.pid}')">${escHtml(getPlayerDisplayName(v.pid))}</button>
      </td>
      <td class="text-left">
        <div><strong>#${v.ruleStt}. ${escHtml(v.ruleTitle)}</strong> (Lần ${v.offenseCount})</div>
        ${v.note ? `<div style="font-size:11.5px;color:var(--text-muted);">${escHtml(v.note)}</div>` : ''}
      </td>
      <td class="text-left" style="font-weight:600;color:${v.disqualified ? 'var(--red)' : 'var(--gold)'};">${escHtml(v.actionSummary)}</td>
      <td style="font-family:var(--font-mono);font-weight:700;color:${dispFine ? 'var(--red)' : 'var(--text-muted)'};">
        ${dispFine ? '-' + formatVnd(dispFine) : '0đ'}
      </td>
      <td>
        ${v.evidenceUrl
      ? `<button class="btn btn-xs btn-cyan" onclick="openViolationEvidenceLightbox('${v.id}')">Xem ảnh</button>`
      : '<span style="font-size:11px;color:var(--text-dim);">Không có</span>'}
      </td>
      <td>
        <button class="btn btn-xs" onclick="revokeViolation('${v.id}')">Huỷ biên bản</button>
      </td>
    </tr>
  `;
  }).join('');

  root.innerHTML = `
    <!-- Deposit Summary Strip -->
    <div class="kpi-strip" style="margin-bottom:16px;">
      <div class="kpi-card kpi-cyan">
        <div class="kpi-label">Tổng tiền cọc thu (${allP.length} VĐV)</div>
        <div class="kpi-value">${formatVnd(sumDepositBase)}</div>
        <div class="kpi-sub">Mặc định: ${formatVnd(STATE.settings.defaultDeposit ?? 100000)} / VĐV</div>
      </div>
      <div class="kpi-card kpi-red">
        <div class="kpi-label">Tổng tiền phạt đã trừ</div>
        <div class="kpi-value" style="color:var(--red);">${formatVnd(sumFine)}</div>
        <div class="kpi-sub">Số biên bản vi phạm: ${violations.length}</div>
      </div>
      <div class="kpi-card kpi-emerald">
        <div class="kpi-label">Tổng tiền cọc hoàn trả</div>
        <div class="kpi-value" style="color:var(--emerald);">${formatVnd(sumRefund)}</div>
        <div class="kpi-sub">Tự động quyết toán sau xử phạt</div>
      </div>
      <div class="kpi-card ${dqCount ? 'kpi-red' : 'kpi-gold'}">
        <div class="kpi-label">Tuyển thủ bị loại (DQ)</div>
        <div class="kpi-value" style="color:${dqCount ? 'var(--red)' : 'var(--text)'};">${dqCount} VĐV</div>
        <div class="kpi-sub">Tự động chặn đi tiếp các vòng sau</div>
      </div>
    </div>

    <!-- Official 8-Rule Table -->
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">BẢNG QUY ĐỊNH XỬ PHẠT DAINAM GAMES — BỘ MÔN TFT MOBILE</h2>
        </div>
        <button class="btn btn-sm btn-red" onclick="openViolationModal()">Lập biên bản xử phạt mới</button>
      </div>
      <div class="card-body">
        <div class="table-wrap">
          <table class="esports-table">
            <thead>
              <tr><th>STT</th><th class="text-left">Lỗi vi phạm</th><th class="text-left">Hình thức xử phạt chính thức</th><th>Thao tác</th></tr>
            </thead>
            <tbody>${rulesRows}</tbody>
          </table>
        </div>
        <div class="alert-banner alert-gold" style="margin-top:12px;margin-bottom:0;font-style:italic;line-height:1.55;">
          ${escHtml(PENALTY_FOOTNOTE)}
        </div>
      </div>
    </div>

    <!-- Violation History Log -->
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">LỊCH SỬ BIÊN BẢN XỬ PHẠT (${violations.length})</h2>
        </div>
        <button class="btn btn-sm btn-emerald" onclick="exportViolationsCsv()">Xuất biên bản phạt (.CSV)</button>
      </div>
      <div class="card-body">
        <div class="table-wrap">
          <table class="esports-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th class="text-left">Tuyển thủ</th>
                <th class="text-left">Lỗi &amp; Lần vi phạm</th>
                <th class="text-left">Hình thức áp dụng</th>
                <th>Trừ cọc</th>
                <th>Bằng chứng</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              ${historyRows || '<tr><td colspan="7" style="padding:22px;color:var(--text-muted);">Chưa có tuyển thủ nào bị lập biên bản xử phạt.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Deposit Settlement Table -->
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">QUYẾT TOÁN TIỀN CỌC TUYỂN THỦ</h2>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <label style="font-size:11.5px;color:var(--text-muted);font-weight:700;">Cọc mặc định (VNĐ):</label>
          <input type="number" class="input-inline" style="width:115px;text-align:right;" step="10000" min="0"
            value="${Number(STATE.settings.defaultDeposit ?? 100000)}" onchange="updateDefaultDeposit(this.value)">
          <button class="btn btn-sm btn-emerald" onclick="exportDepositsCsv()">Xuất quyết toán cọc (.CSV)</button>
        </div>
      </div>
      <div class="card-body">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <input type="text" class="input-inline" style="flex:1;min-width:200px;font-family:inherit;" value="${escHtml(penaltySearchQuery)}"
            placeholder="Tìm tuyển thủ theo tên, IGN, bảng..." oninput="penaltySearchQuery=this.value;renderView();">
          <select class="select-inline" onchange="penaltyFilterMode=this.value;renderView();">
            <option value="ALL" ${penaltyFilterMode === 'ALL' ? 'selected' : ''}>Tất cả tuyển thủ</option>
            <option value="VIOLATED" ${penaltyFilterMode === 'VIOLATED' ? 'selected' : ''}>Chỉ VĐV có vi phạm</option>
            <option value="DQ" ${penaltyFilterMode === 'DQ' ? 'selected' : ''}>Chỉ VĐV bị loại (DQ)</option>
          </select>
        </div>
        <div class="table-wrap">
          <table class="esports-table">
            <thead>
              <tr>
                <th>STT</th>
                <th class="text-left">Tuyển thủ</th>
                <th>Bảng</th>
                <th>Cọc ban đầu</th>
                <th>Số vi phạm</th>
                <th>Tổng tiền phạt</th>
                <th>Cọc hoàn trả</th>
                <th>Trạng thái</th>
                <th>Xử phạt</th>
              </tr>
            </thead>
            <tbody>${depositRows}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function exportViolationsCsv() {
  const rows = [['Thời gian', 'Tuyển thủ', 'STT Lỗi', 'Lỗi vi phạm', 'Lần thứ', 'Hình thức xử phạt', 'Tiền phạt (VNĐ)', 'Loại khỏi giải', 'Trọng tài', 'Ghi chú']];
  (STATE.violations || []).forEach(v => {
    const dispFine = (v.disqualified && !v.fineAmount) ? getPlayerDepositBase(v.pid) : Number(v.fineAmount || 0);
    rows.push([
      v.ts, getPlayerDisplayName(v.pid), v.ruleStt, v.ruleTitle, v.offenseCount, v.actionSummary, dispFine, v.disqualified ? 'CÓ (DQ)' : 'KHÔNG', v.referee || '', v.note || ''
    ]);
  });
  const csv = '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `BienBan_XuPhat_DAINAM_GAMES_2026.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportDepositsCsv() {
  const rows = [['STT', 'Tuyển thủ', 'Bảng', 'Cọc ban đầu (VNĐ)', 'Số lần vi phạm', 'Tổng tiền phạt (VNĐ)', 'Cọc hoàn trả (VNĐ)', 'Trạng thái']];
  Object.values(STATE.players).forEach((p, i) => {
    const s = getPlayerViolationSummary(p.id);
    rows.push([
      i + 1, getPlayerDisplayName(p.id), 'Bảng ' + p.initialGroup, s.depositBase, s.count, s.totalFine, s.depositRemaining, s.isDQ ? 'BỊ LOẠI (DQ)' : (s.count ? 'CÓ VI PHẠM' : 'BÌNH THƯỜNG')
    ]);
  });
  const csv = '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `QuyetToan_TienCoc_DAINAM_GAMES_2026.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
