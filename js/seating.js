/* ============================================================================
   DAINAM GAMES 2026 — INTERACTIVE SEATING CHART (VÒNG 1 & VÒNG 2)
   Shared across index.html (Referee Editable) & player/index.html (Read-Only Live Sync)
   Round 2 Auto-Seating:
     Bên Trái: Bảng A = Dãy 1 (Hàng 2..10) | Bảng B = Dãy 4 (Hàng 2..10)
     Bên Phải: Bảng C = Dãy 1 (Hàng 2..10) | Bảng D = Dãy 4 (Hàng 2..10)
   ============================================================================ */

let seatingViewRound = null;    // null = auto follow STATE.seating.activeRound (1 or 2)
let seatingFilterGroup = 'ALL'; // 'ALL' | 'A' | 'B' | 'C' | 'D' | 'E'
let seatingSearchQuery = '';
let seatingEditMode = false;
let seatingSelectedKey = null;
let seatingSwapSourceKey = null;
let seatingIsEditable = false;

const SEATING_GROUP_META = {
  A: { label: 'Bảng A', cls: 'seat-grp-A', r2Hint: 'Trái D1' },
  B: { label: 'Bảng B', cls: 'seat-grp-B', r2Hint: 'Trái D4' },
  C: { label: 'Bảng C', cls: 'seat-grp-C', r2Hint: 'Phải D1' },
  D: { label: 'Bảng D', cls: 'seat-grp-D', r2Hint: 'Phải D4' },
  E: { label: 'Bảng E', cls: 'seat-grp-E', r2Hint: '' }
};

function ensureSeatingStructure() {
  if (!STATE.seating || !STATE.seating.assignments) {
    STATE.seating = createDefaultSeating(STATE.players);
  }
  if (!STATE.seating.byRound) {
    STATE.seating.byRound = {
      1: deepClone(STATE.seating.assignments || {}),
      2: (STATE.rounds?.[2]?.groups?.length ? buildRound2SeatingAssignments(STATE.rounds[2].groups) : {})
    };
  }
  if (!STATE.seating.activeRound) {
    STATE.seating.activeRound = (STATE.rounds?.[2]?.groups?.length && Object.keys(STATE.seating.byRound[2] || {}).length) ? 2 : 1;
  }
}

function getEffectiveSeatingRound() {
  ensureSeatingStructure();
  const hasR2 = !!(STATE.rounds?.[2]?.groups?.length);
  if (seatingViewRound === 2 && hasR2) return 2;
  if (seatingViewRound === 1) return 1;
  return (STATE.seating.activeRound === 2 && hasR2) ? 2 : 1;
}

function getCurrentSeatingMap() {
  ensureSeatingStructure();
  const r = getEffectiveSeatingRound();
  if (r === 2 && (!STATE.seating.byRound[2] || !Object.keys(STATE.seating.byRound[2]).length) && STATE.rounds?.[2]?.groups?.length) {
    STATE.seating.byRound[2] = buildRound2SeatingAssignments(STATE.rounds[2].groups);
  }
  return STATE.seating.byRound[r] || {};
}

function syncActiveSeatingMirror() {
  const r = STATE.seating.activeRound || 1;
  STATE.seating.assignments = deepClone(STATE.seating.byRound[r] || {});
}

function rerenderSeatingHost() {
  if (seatingIsEditable && typeof renderAll === 'function') {
    renderAll();
  } else if (typeof renderPlayerView === 'function') {
    renderPlayerView();
  }
}

function switchSeatingRound(roundNum) {
  seatingViewRound = Number(roundNum) === 2 ? 2 : 1;
  seatingFilterGroup = 'ALL';
  seatingSelectedKey = null;
  seatingSwapSourceKey = null;
  if (seatingIsEditable && STATE.seating) {
    STATE.seating.activeRound = seatingViewRound;
    syncActiveSeatingMirror();
    saveState();
  }
  rerenderSeatingHost();
}

function setSeatingFilter(grp) {
  seatingFilterGroup = grp || 'ALL';
  rerenderSeatingHost();
}

function onSeatingSearchInput(val) {
  seatingSearchQuery = val || '';
  const root = document.getElementById('seatingMapContainer');
  if (root) {
    root.innerHTML = buildSeatingInnerHtml(seatingIsEditable);
  } else {
    rerenderSeatingHost();
  }
}

function clearSeatingSearch() {
  seatingSearchQuery = '';
  const inp = document.getElementById('seatingSearchInput');
  if (inp) inp.value = '';
  rerenderSeatingHost();
}

function toggleSeatingEditMode() {
  if (!seatingIsEditable) return;
  if (typeof requirePinUnlocked === 'function' && !requirePinUnlocked()) return;
  seatingEditMode = !seatingEditMode;
  seatingSwapSourceKey = null;
  if (!seatingEditMode) seatingSelectedKey = null;
  rerenderSeatingHost();
}

function updateSeatingVenueTitle(val) {
  if (!seatingIsEditable) return;
  if (typeof requirePinUnlocked === 'function' && !requirePinUnlocked()) { rerenderSeatingHost(); return; }
  ensureSeatingStructure();
  STATE.seating.venueTitle = (val || '').trim() || 'SƠ ĐỒ CHỖ NGỒI HT1 GD 1';
  saveState();
}

function resetSeatingToDefault() {
  if (!seatingIsEditable) return;
  if (typeof requirePinUnlocked === 'function' && !requirePinUnlocked()) return;
  ensureSeatingStructure();
  const r = getEffectiveSeatingRound();

  if (r === 2) {
    if (!STATE.rounds?.[2]?.groups?.length) {
      showToast('Chưa có bảng đấu Vòng 2. Hãy chốt Vòng 1 trước.', 'warn');
      return;
    }
    if (!confirm('Tự động xếp lại sơ đồ chỗ ngồi Vòng 2 theo 4 dãy dọc (Trái: A=D1, B=D4 | Phải: C=D1, D=D4, Hàng 2–10)?')) return;
    if (typeof pushUndoSnapshot === 'function') pushUndoSnapshot();
    STATE.seating.byRound[2] = buildRound2SeatingAssignments(STATE.rounds[2].groups);
    STATE.seating.activeRound = 2;
    syncActiveSeatingMirror();
    seatingSelectedKey = null;
    seatingSwapSourceKey = null;
    if (typeof addAudit === 'function') addAudit('SEATING', 'Tự động xếp lại sơ đồ chỗ ngồi Vòng 2 (Bảng A–D, Dãy 1 & 4, Hàng 2–10)');
    saveState();
    rerenderSeatingHost();
    showToast('Đã tự động xếp lại sơ đồ chỗ ngồi Vòng 2 (Bảng A–D).', 'success');
    return;
  }

  if (!confirm('Khôi phục toàn bộ sơ đồ chỗ ngồi Vòng 1 về bản gốc 37 tuyển thủ?')) return;
  if (typeof pushUndoSnapshot === 'function') pushUndoSnapshot();
  const def = createDefaultSeating(STATE.players);
  STATE.seating.byRound[1] = def.byRound[1];
  STATE.seating.activeRound = 1;
  syncActiveSeatingMirror();
  seatingSelectedKey = null;
  seatingSwapSourceKey = null;
  if (typeof addAudit === 'function') addAudit('SEATING', 'Khôi phục sơ đồ chỗ ngồi gốc Vòng 1 (37 tuyển thủ)');
  saveState();
  rerenderSeatingHost();
  showToast('Đã khôi phục sơ đồ chỗ ngồi gốc Vòng 1.', 'success');
}

function onSeatCellClick(seatKey) {
  const assign = getCurrentSeatingMap();
  const r = getEffectiveSeatingRound();

  if (seatingIsEditable && seatingEditMode) {
    if (typeof requirePinUnlocked === 'function' && !requirePinUnlocked()) return;
    if (!seatingSwapSourceKey) {
      seatingSwapSourceKey = seatKey;
      seatingSelectedKey = seatKey;
      rerenderSeatingHost();
      return;
    }
    if (seatingSwapSourceKey === seatKey) {
      seatingSwapSourceKey = null;
      rerenderSeatingHost();
      return;
    }
    const srcPid = assign[seatingSwapSourceKey] || null;
    const dstPid = assign[seatKey] || null;
    if (!srcPid && !dstPid) {
      seatingSwapSourceKey = seatKey;
      seatingSelectedKey = seatKey;
      rerenderSeatingHost();
      return;
    }
    if (typeof pushUndoSnapshot === 'function') pushUndoSnapshot();
    ensureSeatingStructure();
    const targetMap = STATE.seating.byRound[r];
    if (dstPid) targetMap[seatingSwapSourceKey] = dstPid;
    else delete targetMap[seatingSwapSourceKey];
    if (srcPid) targetMap[seatKey] = srcPid;
    else delete targetMap[seatKey];
    syncActiveSeatingMirror();

    const srcInfo = parseSeatKey(seatingSwapSourceKey);
    const dstInfo = parseSeatKey(seatKey);
    if (typeof addAudit === 'function') {
      const aName = srcPid ? getPlayerDisplayName(srcPid) : 'Trống';
      const bName = dstPid ? getPlayerDisplayName(dstPid) : 'Trống';
      addAudit('SEATING', `Vòng ${r} — Đổi vị trí: ${srcInfo.shortLabel} (${aName}) <-> ${dstInfo.shortLabel} (${bName})`);
    }
    seatingSwapSourceKey = null;
    seatingSelectedKey = seatKey;
    saveState();
    rerenderSeatingHost();
    showToast(`Đã cập nhật vị trí Vòng ${r}: ${srcInfo.shortLabel} <-> ${dstInfo.shortLabel}.`, 'success');
    return;
  }

  seatingSelectedKey = (seatingSelectedKey === seatKey) ? null : seatKey;
  rerenderSeatingHost();
}

function assignPlayerToSeat(seatKey, pid) {
  if (!seatingIsEditable) return;
  if (typeof requirePinUnlocked === 'function' && !requirePinUnlocked()) return;
  ensureSeatingStructure();
  const r = getEffectiveSeatingRound();
  const targetMap = STATE.seating.byRound[r];
  if (typeof pushUndoSnapshot === 'function') pushUndoSnapshot();

  if (pid) {
    Object.keys(targetMap).forEach(k => {
      if (targetMap[k] === pid) delete targetMap[k];
    });
    targetMap[seatKey] = pid;
    const info = parseSeatKey(seatKey);
    if (typeof addAudit === 'function') addAudit('SEATING', `Vòng ${r} — Xếp ${getPlayerDisplayName(pid)} vào ${info.label}`);
    showToast(`Đã xếp ${getPlayerDisplayName(pid)} vào ${info.shortLabel} (Vòng ${r}).`, 'success');
  } else {
    const oldPid = targetMap[seatKey];
    delete targetMap[seatKey];
    const info = parseSeatKey(seatKey);
    if (oldPid && typeof addAudit === 'function') addAudit('SEATING', `Vòng ${r} — Bỏ trống ghế ${info.label} (${getPlayerDisplayName(oldPid)})`);
    showToast(`Đã bỏ trống vị trí ${info.shortLabel}.`, 'info');
  }
  syncActiveSeatingMirror();
  seatingSwapSourceKey = null;
  saveState();
  rerenderSeatingHost();
}

function seatingQuickCheckin(pid, newStatus) {
  if (!seatingIsEditable) return;
  if (typeof updatePlayerStatus === 'function') {
    updatePlayerStatus(pid, newStatus);
  }
}

function focusPlayerSeatInPortal(pid) {
  ensureSeatingStructure();
  const activeR = STATE.seating.activeRound || 1;
  seatingViewRound = activeR;
  const seat = getPlayerSeatInfo(pid, activeR);
  seatingFilterGroup = 'ALL';
  seatingSearchQuery = STATE.players[pid]?.name || '';
  seatingSelectedKey = seat ? seat.key : null;
  if (typeof switchPlayerTab === 'function') {
    switchPlayerTab('seating');
  } else {
    rerenderSeatingHost();
  }
  setTimeout(() => {
    const el = seat ? document.querySelector(`.seat-box[data-seat="${seat.key}"]`) : null;
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
  }, 60);
}

function renderSeatingChartView(root, editable = false) {
  seatingIsEditable = !!editable;
  ensureSeatingStructure();

  const viewRound = getEffectiveSeatingRound();
  const hasR2 = !!(STATE.rounds?.[2]?.groups?.length);
  const assign = getCurrentSeatingMap();
  const venueTitle = STATE.seating.venueTitle || 'SƠ ĐỒ CHỖ NGỒI HT1 GD 1';
  const seatedCount = Object.keys(assign).length;
  const expectedTotal = viewRound === 2
    ? STATE.rounds[2].groups.reduce((acc, g) => acc + g.playerIds.length, 0)
    : Object.keys(STATE.players).length;

  const roundSwitchHtml = `
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
      <button class="subtab-chip ${viewRound === 1 ? 'active' : ''}" onclick="switchSeatingRound(1)">
        Sơ đồ Vòng 1 (37 VĐV — Bảng A–E)
      </button>
      <button class="subtab-chip ${viewRound === 2 ? 'active' : ''}" ${hasR2 ? '' : 'disabled style="opacity:0.45;cursor:not-allowed;"'}
        onclick="${hasR2 ? 'switchSeatingRound(2)' : ''}"
        title="${hasR2 ? 'Xem sơ đồ chỗ ngồi 32 VĐV Vòng 2' : 'Sẽ tự động mở sau khi chốt Vòng 1 & chia bảng Vòng 2'}">
        Sơ đồ Vòng 2 (32 VĐV — Bảng A–D)${hasR2 ? '' : ' — Chưa chốt V1'}
      </button>
    </div>
  `;

  const headerControls = editable ? `
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
      <button class="btn btn-sm ${seatingEditMode ? 'btn-gold' : ''}" onclick="toggleSeatingEditMode()">
        ${seatingEditMode ? 'Đang bật: Chế độ Sắp xếp / Đổi chỗ' : 'Sắp xếp / Đổi chỗ ngồi'}
      </button>
      <button class="btn btn-sm" onclick="resetSeatingToDefault()">
        ${viewRound === 2 ? 'Tự xếp lại theo bảng Vòng 2' : 'Khôi phục gốc Vòng 1'}
      </button>
    </div>
  ` : `
    <span class="badge badge-playing">Đồng bộ trực tiếp — Vòng ${viewRound}</span>
  `;

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">${escHtml(venueTitle)} — VÒNG ${viewRound} (${seatedCount}/${expectedTotal} VĐV)</h2>
        </div>
        ${headerControls}
      </div>
      <div class="card-body">
        ${roundSwitchHtml}

        ${viewRound === 2 ? `
          <div class="alert-banner alert-info" style="margin-bottom:12px;">
            <strong>Quy chuẩn chỗ ngồi Vòng 2 (Hàng 2 – Hàng 10):</strong>
            Bên Trái: <strong>Bảng A (Dãy 1)</strong> &bull; <strong>Bảng B (Dãy 4)</strong> &nbsp;|&nbsp;
            Bên Phải: <strong>Bảng C (Dãy 1)</strong> &bull; <strong>Bảng D (Dãy 4)</strong>.
          </div>
        ` : ''}

        <div class="seating-toolbar">
          <input type="text" id="seatingSearchInput" class="input-inline" style="min-width:240px;flex:1;font-family:inherit;"
            placeholder="Tìm nhanh theo Họ tên, Riot ID (IGN), MSV hoặc vị trí (VD: Trái D1-H2)..."
            value="${escHtml(seatingSearchQuery)}" oninput="onSeatingSearchInput(this.value)">
          ${seatingSearchQuery ? `<button class="btn btn-xs" onclick="clearSeatingSearch()">Xóa tìm</button>` : ''}
          ${editable ? `
            <input type="text" class="input-inline" style="width:220px;font-family:inherit;"
              value="${escHtml(venueTitle)}" title="Đổi tiêu đề phòng / hội trường"
              onchange="updateSeatingVenueTitle(this.value)">
          ` : ''}
        </div>

        <div id="seatingMapContainer">
          ${buildSeatingInnerHtml(editable)}
        </div>
      </div>
    </div>
  `;
}

function buildSeatingInnerHtml(editable) {
  const viewRound = getEffectiveSeatingRound();
  const assign = getCurrentSeatingMap();
  const q = normalizeVN(seatingSearchQuery);
  const activeLetters = viewRound === 2 ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C', 'D', 'E'];

  const grpCounts = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  let middleColsUsed = false;
  Object.entries(assign).forEach(([k, pid]) => {
    const p = STATE.players[pid];
    if (p) {
      const grp = getPlayerRoundGroupLetter(pid, viewRound);
      if (grpCounts[grp] !== undefined) grpCounts[grp]++;
    }
    const info = parseSeatKey(k);
    if (info && (info.col === 2 || info.col === 3)) middleColsUsed = true;
  });

  const legendHtml = `
    <div class="seating-legend-bar">
      <div class="seating-legend-chips">
        <button class="seat-filter-chip ${seatingFilterGroup === 'ALL' ? 'active' : ''}" onclick="setSeatingFilter('ALL')">
          Tất cả (${Object.keys(assign).length})
        </button>
        ${activeLetters.map(g => `
          <button class="seat-filter-chip ${seatingFilterGroup === g ? 'active' : ''}" onclick="setSeatingFilter('${g}')">
            <span class="seat-swatch ${SEATING_GROUP_META[g].cls}"></span>
            <span>Bảng ${g}${viewRound === 2 && SEATING_GROUP_META[g].r2Hint ? ' · ' + SEATING_GROUP_META[g].r2Hint : ''} (${grpCounts[g]})</span>
          </button>
        `).join('')}
      </div>
      <div class="seating-status-legend">
        <span><i class="ck-dot ck-checked_in"></i>Đã check-in</span>
        <span><i class="ck-dot ck-late"></i>Đến muộn</span>
        <span><i class="ck-dot ck-absent"></i>Vắng / DQ</span>
        <span><i class="ck-dot ck-pending"></i>Chưa check-in</span>
      </div>
    </div>
  `;

  let modeBannerHtml = '';
  if (editable && seatingEditMode) {
    const srcInfo = seatingSwapSourceKey ? parseSeatKey(seatingSwapSourceKey) : null;
    const srcPid = seatingSwapSourceKey ? assign[seatingSwapSourceKey] : null;
    modeBannerHtml = `
      <div class="alert-banner alert-warn" style="margin-bottom:12px;">
        ${srcInfo
          ? `Đang chọn nguồn (Vòng ${viewRound}): <strong>${srcInfo.label}</strong> (${srcPid ? escHtml(getPlayerDisplayName(srcPid)) : 'Ghế trống'}). Bấm vào 1 vị trí khác để đổi chỗ / di chuyển, hoặc bấm lại để hủy.`
          : `<strong>Chế độ Sắp xếp / Đổi chỗ (Vòng ${viewRound}):</strong> Bấm vào vị trí thứ 1 rồi bấm vị trí thứ 2 (ghế có người hoặc ghế trống ở bất kỳ dãy 1–4 nào) để đổi chỗ ngay.`
        }
      </div>
    `;
  }

  let selectedPanelHtml = '';
  if (seatingSelectedKey) {
    const info = parseSeatKey(seatingSelectedKey);
    const pid = assign[seatingSelectedKey];
    const p = pid ? STATE.players[pid] : null;

    if (p) {
      const grp = getPlayerRoundGroupLetter(p.id, viewRound);
      const ck = getCheckinMeta(p.status, p.subName);
      const grpCls = SEATING_GROUP_META[grp]?.cls || '';
      const actionsHtml = editable ? `
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
          <button class="btn btn-xs ${p.status === 'checked_in' ? 'btn-emerald' : ''}" onclick="seatingQuickCheckin('${p.id}','checked_in')">Đã check-in</button>
          <button class="btn btn-xs ${p.status === 'late' ? 'btn-gold' : ''}" onclick="seatingQuickCheckin('${p.id}','late')">Đến muộn</button>
          <button class="btn btn-xs ${p.status === 'absent' ? 'btn-red' : ''}" onclick="seatingQuickCheckin('${p.id}','absent')">Vắng</button>
          <button class="btn btn-xs ${(!p.status || p.status === 'pending') ? 'btn-cyan' : ''}" onclick="seatingQuickCheckin('${p.id}','pending')">Chưa check-in</button>
          <button class="btn btn-xs btn-cyan" onclick="openSpotlight('${p.id}')">Phong độ</button>
          ${seatingEditMode ? `<button class="btn btn-xs btn-red" onclick="assignPlayerToSeat('${seatingSelectedKey}','')">Bỏ trống ghế này</button>` : ''}
        </div>
      ` : '';

      selectedPanelHtml = `
        <div class="seating-detail-bar">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
              <span class="seat-swatch ${grpCls}" style="width:14px;height:14px;"></span>
              <strong style="font-size:14.5px;">${escHtml(getPlayerDisplayName(p.id))}</strong>
              ${p.ign ? `<span class="player-ign-tag">${escHtml(p.ign)}</span>` : ''}
              <span class="badge badge-playing">Vòng ${viewRound} — Bảng ${escHtml(grp)}</span>
              <span class="badge ${ck.badgeCls}">${escHtml(ck.label)}</span>
            </div>
            <div style="font-family:var(--font-mono);font-size:12.5px;font-weight:800;color:var(--gold);">
              ${escHtml(info.label)}
            </div>
          </div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">
            ${p.studentId ? `MSV: ${escHtml(p.studentId)}` : ''}${p.className ? ` | Lớp: ${escHtml(p.className)}` : ''}
          </div>
          ${actionsHtml}
        </div>
      `;
    } else if (editable && seatingEditMode) {
      const roundPoolIds = viewRound === 2
        ? STATE.rounds[2].groups.flatMap(g => g.playerIds)
        : Object.keys(STATE.players);
      const allOptions = roundPoolIds
        .map(id => STATE.players[id])
        .filter(Boolean)
        .sort((a, b) => getPlayerRoundGroupLetter(a.id, viewRound).localeCompare(getPlayerRoundGroupLetter(b.id, viewRound)) || a.name.localeCompare(b.name, 'vi'))
        .map(pl => {
          const curSeat = getPlayerSeatInfo(pl.id, viewRound);
          const gL = getPlayerRoundGroupLetter(pl.id, viewRound);
          return `<option value="${pl.id}">[Bảng ${gL}] ${escHtml(getPlayerDisplayName(pl.id))}${curSeat ? ' (' + curSeat.shortLabel + ')' : ' (Chưa xếp ghế)'}</option>`;
        }).join('');

      selectedPanelHtml = `
        <div class="seating-detail-bar">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              <strong>Ghế trống (Vòng ${viewRound}):</strong> <span style="color:var(--gold);font-family:var(--font-mono);">${escHtml(info.label)}</span>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <select id="seatAssignSelect" class="select-inline" style="min-width:260px;">
                <option value="">-- Chọn tuyển thủ để xếp vào ghế này --</option>
                ${allOptions}
              </select>
              <button class="btn btn-xs btn-gold" onclick="const s=document.getElementById('seatAssignSelect');if(s&&s.value)assignPlayerToSeat('${seatingSelectedKey}',s.value);">Xếp vào ghế</button>
            </div>
          </div>
        </div>
      `;
    }
  }

  const renderSeatCell = (wing, col, row) => {
    const key = `${wing}-${col}-${row}`;
    const pid = assign[key];
    const p = pid ? STATE.players[pid] : null;
    const isSelected = seatingSelectedKey === key;
    const isSwapSrc = seatingSwapSourceKey === key;

    if (!p) {
      const clickable = editable && seatingEditMode;
      return `
        <div class="seat-box seat-empty ${clickable ? 'seat-editable-empty' : ''} ${isSelected ? 'seat-selected' : ''} ${isSwapSrc ? 'seat-swap-src' : ''}"
          data-seat="${key}" ${clickable ? `onclick="onSeatCellClick('${key}')"` : ''}
          title="${wing === 'L' ? 'Khu Trái' : 'Khu Phải'} — Dãy ${col}, Hàng ${row} (Trống)">
          ${clickable ? `<span class="seat-empty-coord">D${col}-H${row}</span>` : ''}
        </div>
      `;
    }

    const grp = getPlayerRoundGroupLetter(p.id, viewRound);
    const grpCls = SEATING_GROUP_META[grp]?.cls || 'seat-grp-A';
    const seatInfo = parseSeatKey(key);
    const hay = normalizeVN(`${p.name} ${p.originalName} ${p.subName} ${p.ign} ${p.studentId || ''} ${p.className} ${seatInfo.label} ${seatInfo.shortLabel} Bang ${grp}`);

    const matchGroup = seatingFilterGroup === 'ALL' || seatingFilterGroup === grp;
    const matchSearch = !q || hay.includes(q);
    const isHighlight = (q && matchSearch) || isSelected;
    const isDimmed = (!matchGroup) || (q && !matchSearch);

    const statusKey = (p.status === 'checked_in' || p.status === 'sub')
      ? 'checked_in'
      : (p.status === 'late' ? 'late' : ((p.status === 'absent' || p.status === 'dq') ? 'absent' : 'pending'));
    const ckMeta = getCheckinMeta(p.status, p.subName);

    return `
      <button type="button" class="seat-box seat-occupied ${grpCls} ${isHighlight ? 'seat-highlight' : ''} ${isDimmed ? 'seat-dimmed' : ''} ${isSelected ? 'seat-selected' : ''} ${isSwapSrc ? 'seat-swap-src' : ''}"
        data-seat="${key}" onclick="onSeatCellClick('${key}')"
        title="${escHtml(getPlayerDisplayName(p.id))} | Vòng ${viewRound} - Bảng ${grp} | ${seatInfo.label} | ${ckMeta.label}">
        <span class="ck-dot ck-${statusKey}"></span>
        <span class="seat-name">${escHtml(getPlayerDisplayName(p.id))}</span>
      </button>
    `;
  };

  const rowsHtml = [];
  for (let row = 12; row >= 1; row--) {
    if (row === 12 || row === 1) {
      rowsHtml.push(`
        <div class="hall-row-num">${row}</div>
        <div class="hall-vacant-band">BỎ TRỐNG</div>
        <div class="hall-aisle-cell"></div>
        <div class="hall-vacant-band">BỎ TRỐNG</div>
        <div class="hall-row-num">${row}</div>
      `);
    } else {
      rowsHtml.push(`
        <div class="hall-row-num">${row}</div>
        ${renderSeatCell('L', 1, row)}
        ${renderSeatCell('L', 2, row)}
        ${renderSeatCell('L', 3, row)}
        ${renderSeatCell('L', 4, row)}
        <div class="hall-aisle-cell">${row === 6 ? '<span class="aisle-label">LỐI ĐI</span>' : ''}</div>
        ${renderSeatCell('R', 1, row)}
        ${renderSeatCell('R', 2, row)}
        ${renderSeatCell('R', 3, row)}
        ${renderSeatCell('R', 4, row)}
        <div class="hall-row-num">${row}</div>
      `);
    }
  }

  const colFooterHtml = `
    <div class="hall-day-label">Dãy</div>
    <div class="hall-col-num">${viewRound === 2 ? '1 (A)' : '1'}</div>
    <div class="hall-col-num">2</div>
    <div class="hall-col-num">3</div>
    <div class="hall-col-num">${viewRound === 2 ? '4 (B)' : '4'}</div>
    <div class="hall-aisle-cell"></div>
    <div class="hall-col-num">${viewRound === 2 ? '1 (C)' : '1'}</div>
    <div class="hall-col-num">2</div>
    <div class="hall-col-num">3</div>
    <div class="hall-col-num">${viewRound === 2 ? '4 (D)' : '4'}</div>
    <div class="hall-day-label">Dãy</div>
  `;

  const frontHallHtml = `
    <div class="hall-front-spacer"></div>
    <div class="hall-door-block">CỬA RA VÀO</div>
    <div class="hall-stage-block">SÂN KHẤU / BỤC GIẢNG / MÀN HÌNH CHÍNH</div>
    <div class="hall-door-block">CỬA RA VÀO</div>
    <div class="hall-front-spacer"></div>
  `;

  const assignedSet = new Set(Object.values(assign));
  const poolPids = viewRound === 2
    ? STATE.rounds[2].groups.flatMap(g => g.playerIds)
    : Object.keys(STATE.players);
  const unseated = poolPids.filter(id => !assignedSet.has(id)).map(id => STATE.players[id]).filter(Boolean);
  const unseatedHtml = unseated.length ? `
    <div class="alert-banner alert-warn" style="margin-top:12px;">
      <strong>Tuyển thủ Vòng ${viewRound} chưa có vị trí ngồi (${unseated.length}):</strong>
      ${unseated.map(p => `${escHtml(getPlayerDisplayName(p.id))} (Bảng ${getPlayerRoundGroupLetter(p.id, viewRound)})`).join(', ')}
    </div>
  ` : '';

  const gridClass = (editable && seatingEditMode) || middleColsUsed ? 'hall-grid hall-grid-wide' : 'hall-grid';

  return `
    ${legendHtml}
    ${modeBannerHtml}
    ${selectedPanelHtml}

    <div class="hall-scroll-wrap">
      <div class="hall-blueprint">
        <div class="hall-wing-headers">
          <div class="hall-wing-tag">${viewRound === 2 ? 'KHU TRÁI (DÃY 1: BẢNG A · DÃY 4: BẢNG B)' : 'KHU TRÁI (DÃY 1 – 4)'}</div>
          <div class="hall-wing-center">${escHtml(STATE.seating?.venueTitle || 'SƠ ĐỒ CHỖ NGỒI HT1 GD 1')} — VÒNG ${viewRound}</div>
          <div class="hall-wing-tag">${viewRound === 2 ? 'KHU PHẢI (DÃY 1: BẢNG C · DÃY 4: BẢNG D)' : 'KHU PHẢI (DÃY 1 – 4)'}</div>
        </div>
        <div class="${gridClass}">
          ${rowsHtml.join('')}
          ${colFooterHtml}
          ${frontHallHtml}
        </div>
      </div>
    </div>

    ${unseatedHtml}
  `;
}
