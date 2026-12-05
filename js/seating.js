/* ============================================================================
   DAINAM GAMES 2026 — INTERACTIVE SEATING CHART (SƠ ĐỒ CHỖ NGỒI HT1 GD 2)
   Shared across index.html (Referee Editable) & player.html (Read-Only Live Sync)
   ============================================================================ */

let seatingFilterGroup = 'ALL'; // 'ALL' | 'A' | 'B' | 'C' | 'D' | 'E'
let seatingSearchQuery = '';
let seatingEditMode = false;
let seatingSelectedKey = null;
let seatingSwapSourceKey = null;
let seatingIsEditable = false;

const SEATING_GROUP_META = {
  A: { label: 'Bảng A', cls: 'seat-grp-A' },
  B: { label: 'Bảng B', cls: 'seat-grp-B' },
  C: { label: 'Bảng C', cls: 'seat-grp-C' },
  D: { label: 'Bảng D', cls: 'seat-grp-D' },
  E: { label: 'Bảng E', cls: 'seat-grp-E' }
};

function rerenderSeatingHost() {
  if (seatingIsEditable && typeof renderAll === 'function') {
    renderAll();
  } else if (typeof renderPlayerView === 'function') {
    renderPlayerView();
  }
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
  if (!STATE.seating) STATE.seating = createDefaultSeating(STATE.players);
  STATE.seating.venueTitle = (val || '').trim() || 'SƠ ĐỒ CHỖ NGỒI HT1 GD 2';
  saveState();
}

function resetSeatingToDefault() {
  if (!seatingIsEditable) return;
  if (typeof requirePinUnlocked === 'function' && !requirePinUnlocked()) return;
  if (!confirm('Khôi phục toàn bộ sơ đồ chỗ ngồi về bản gốc SƠ ĐỒ CHỖ NGỒI HT1 GD 2 (37 tuyển thủ)?')) return;
  if (typeof pushUndoSnapshot === 'function') pushUndoSnapshot();
  STATE.seating = createDefaultSeating(STATE.players);
  seatingSelectedKey = null;
  seatingSwapSourceKey = null;
  if (typeof addAudit === 'function') addAudit('SEATING', 'Khôi phục sơ đồ chỗ ngồi gốc HT1 GD 2');
  saveState();
  rerenderSeatingHost();
  showToast('Đã khôi phục sơ đồ chỗ ngồi gốc HT1 GD 2.', 'success');
}

function onSeatCellClick(seatKey) {
  const assign = STATE.seating?.assignments || {};
  const pid = assign[seatKey] || null;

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
    // Swap or move player between seatingSwapSourceKey and seatKey
    const srcPid = assign[seatingSwapSourceKey] || null;
    const dstPid = assign[seatKey] || null;
    if (!srcPid && !dstPid) {
      seatingSwapSourceKey = seatKey;
      seatingSelectedKey = seatKey;
      rerenderSeatingHost();
      return;
    }
    if (typeof pushUndoSnapshot === 'function') pushUndoSnapshot();
    if (!STATE.seating) STATE.seating = createDefaultSeating(STATE.players);
    if (dstPid) STATE.seating.assignments[seatingSwapSourceKey] = dstPid;
    else delete STATE.seating.assignments[seatingSwapSourceKey];
    if (srcPid) STATE.seating.assignments[seatKey] = srcPid;
    else delete STATE.seating.assignments[seatKey];

    const srcInfo = parseSeatKey(seatingSwapSourceKey);
    const dstInfo = parseSeatKey(seatKey);
    if (typeof addAudit === 'function') {
      const aName = srcPid ? getPlayerDisplayName(srcPid) : 'Trống';
      const bName = dstPid ? getPlayerDisplayName(dstPid) : 'Trống';
      addAudit('SEATING', `Đổi vị trí: ${srcInfo.shortLabel} (${aName}) <-> ${dstInfo.shortLabel} (${bName})`);
    }
    seatingSwapSourceKey = null;
    seatingSelectedKey = seatKey;
    saveState();
    rerenderSeatingHost();
    showToast(`Đã cập nhật vị trí ${srcInfo.shortLabel} <-> ${dstInfo.shortLabel}.`, 'success');
    return;
  }

  // Normal inspect mode
  seatingSelectedKey = (seatingSelectedKey === seatKey) ? null : seatKey;
  rerenderSeatingHost();
}

function assignPlayerToSeat(seatKey, pid) {
  if (!seatingIsEditable) return;
  if (typeof requirePinUnlocked === 'function' && !requirePinUnlocked()) return;
  if (!STATE.seating) STATE.seating = createDefaultSeating(STATE.players);
  if (typeof pushUndoSnapshot === 'function') pushUndoSnapshot();

  // Remove player from any existing seat first
  if (pid) {
    Object.keys(STATE.seating.assignments).forEach(k => {
      if (STATE.seating.assignments[k] === pid) delete STATE.seating.assignments[k];
    });
    STATE.seating.assignments[seatKey] = pid;
    const info = parseSeatKey(seatKey);
    if (typeof addAudit === 'function') addAudit('SEATING', `Xếp ${getPlayerDisplayName(pid)} vào ${info.label}`);
    showToast(`Đã xếp ${getPlayerDisplayName(pid)} vào ${info.shortLabel}.`, 'success');
  } else {
    const oldPid = STATE.seating.assignments[seatKey];
    delete STATE.seating.assignments[seatKey];
    const info = parseSeatKey(seatKey);
    if (oldPid && typeof addAudit === 'function') addAudit('SEATING', `Bỏ trống ghế ${info.label} (${getPlayerDisplayName(oldPid)})`);
    showToast(`Đã bỏ trống vị trí ${info.shortLabel}.`, 'info');
  }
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
  const seat = getPlayerSeatInfo(pid);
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
  if (!STATE.seating || !STATE.seating.assignments) {
    STATE.seating = createDefaultSeating(STATE.players);
  }

  const venueTitle = STATE.seating.venueTitle || 'SƠ ĐỒ CHỖ NGỒI HT1 GD 2';
  const assignedIds = new Set(Object.values(STATE.seating.assignments));
  const totalPlayers = Object.keys(STATE.players).length;
  const seatedCount = assignedIds.size;

  const headerControls = editable ? `
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
      <button class="btn btn-sm ${seatingEditMode ? 'btn-gold' : ''}" onclick="toggleSeatingEditMode()">
        ${seatingEditMode ? 'Đang bật: Chế độ Sắp xếp / Đổi chỗ' : 'Sắp xếp / Đổi chỗ ngồi'}
      </button>
      <button class="btn btn-sm" onclick="resetSeatingToDefault()">Khôi phục gốc HT1 GD 2</button>
    </div>
  ` : `
    <span class="badge badge-playing">Đồng bộ trực tiếp từ BTC</span>
  `;

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">${escHtml(venueTitle)} (${seatedCount}/${totalPlayers} VĐV)</h2>
        </div>
        ${headerControls}
      </div>
      <div class="card-body">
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
  const assign = STATE.seating?.assignments || {};
  const q = normalizeVN(seatingSearchQuery);

  // Count per group & check if middle cols (2 or 3) have any assigned player
  const grpCounts = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  let middleColsUsed = false;
  Object.entries(assign).forEach(([k, pid]) => {
    const p = STATE.players[pid];
    if (p && grpCounts[p.initialGroup] !== undefined) grpCounts[p.initialGroup]++;
    const info = parseSeatKey(k);
    if (info && (info.col === 2 || info.col === 3)) middleColsUsed = true;
  });

  // Legend / Filter strip (faithful to A-Cyan, B-Green, C-Rose, D-Blue, E-Gold table)
  const legendHtml = `
    <div class="seating-legend-bar">
      <div class="seating-legend-chips">
        <button class="seat-filter-chip ${seatingFilterGroup === 'ALL' ? 'active' : ''}" onclick="setSeatingFilter('ALL')">
          Tất cả (${Object.keys(assign).length})
        </button>
        ${['A', 'B', 'C', 'D', 'E'].map(g => `
          <button class="seat-filter-chip ${seatingFilterGroup === g ? 'active' : ''}" onclick="setSeatingFilter('${g}')">
            <span class="seat-swatch ${SEATING_GROUP_META[g].cls}"></span>
            <span>Bảng ${g} (${grpCounts[g]})</span>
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

  // Edit mode helper banner
  let modeBannerHtml = '';
  if (editable && seatingEditMode) {
    const srcInfo = seatingSwapSourceKey ? parseSeatKey(seatingSwapSourceKey) : null;
    const srcPid = seatingSwapSourceKey ? assign[seatingSwapSourceKey] : null;
    modeBannerHtml = `
      <div class="alert-banner alert-warn" style="margin-bottom:12px;">
        ${srcInfo
          ? `Đang chọn nguồn: <strong>${srcInfo.label}</strong> (${srcPid ? escHtml(getPlayerDisplayName(srcPid)) : 'Ghế trống'}). Bấm vào 1 vị trí khác để đổi chỗ / di chuyển, hoặc bấm lại để hủy.`
          : `<strong>Chế độ Sắp xếp / Đổi chỗ:</strong> Bấm vào vị trí thứ 1 rồi bấm vị trí thứ 2 (ghế có người hoặc ghế trống ở bất kỳ dãy 1–4 nào) để đổi chỗ ngay.`
        }
      </div>
    `;
  }

  // Selected seat detail bar
  let selectedPanelHtml = '';
  if (seatingSelectedKey) {
    const info = parseSeatKey(seatingSelectedKey);
    const pid = assign[seatingSelectedKey];
    const p = pid ? STATE.players[pid] : null;

    if (p) {
      const ck = getCheckinMeta(p.status, p.subName);
      const grpCls = SEATING_GROUP_META[p.initialGroup]?.cls || '';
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
              <span class="badge badge-playing">Bảng ${escHtml(p.initialGroup)}</span>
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
      // Empty seat selected in edit mode -> allow assigning any player
      const allOptions = Object.values(STATE.players)
        .sort((a, b) => a.initialGroup.localeCompare(b.initialGroup) || a.name.localeCompare(b.name, 'vi'))
        .map(pl => {
          const curSeat = getPlayerSeatInfo(pl.id);
          return `<option value="${pl.id}">[Bảng ${pl.initialGroup}] ${escHtml(getPlayerDisplayName(pl.id))}${curSeat ? ' (' + curSeat.shortLabel + ')' : ' (Chưa xếp ghế)'}</option>`;
        }).join('');

      selectedPanelHtml = `
        <div class="seating-detail-bar">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              <strong>Ghế trống:</strong> <span style="color:var(--gold);font-family:var(--font-mono);">${escHtml(info.label)}</span>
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

  // Helper to render one seat cell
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

    const grp = p.initialGroup || 'A';
    const grpCls = SEATING_GROUP_META[grp]?.cls || 'seat-grp-A';
    const seatInfo = parseSeatKey(key);
    const hay = normalizeVN(`${p.name} ${p.originalName} ${p.subName} ${p.ign} ${p.studentId || ''} ${p.className} ${seatInfo.label} ${seatInfo.shortLabel}`);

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
        title="${escHtml(getPlayerDisplayName(p.id))} | Bảng ${grp} | ${seatInfo.label} | ${ckMeta.label}">
        <span class="ck-dot ck-${statusKey}"></span>
        <span class="seat-name">${escHtml(getPlayerDisplayName(p.id))}</span>
      </button>
    `;
  };

  // Build rows 12 down to 1
  const rowsHtml = [];
  for (let row = 12; row >= 1; row--) {
    if (row === 12 || row === 1) {
      rowsHtml.push(`
        <div class="hall-row-num">${row}</div>
        <div class="hall-vacant-band">BỎ TRỐNG</div>
        <div class="hall-aisle-cell">${row === 12 ? '' : ''}</div>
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

  // Bottom column numbers row (Dãy | 1 | 2 | 3 | 4 | aisle | 1 | 2 | 3 | 4 | Dãy)
  const colFooterHtml = `
    <div class="hall-day-label">Dãy</div>
    <div class="hall-col-num">1</div>
    <div class="hall-col-num">2</div>
    <div class="hall-col-num">3</div>
    <div class="hall-col-num">4</div>
    <div class="hall-aisle-cell"></div>
    <div class="hall-col-num">1</div>
    <div class="hall-col-num">2</div>
    <div class="hall-col-num">3</div>
    <div class="hall-col-num">4</div>
    <div class="hall-day-label">Dãy</div>
  `;

  // Entrance & Stage architecture row (faithful to HT1 GD 2 blueprint)
  const frontHallHtml = `
    <div class="hall-front-spacer"></div>
    <div class="hall-door-block">CỬA RA VÀO</div>
    <div class="hall-stage-block">SÂN KHẤU / BỤC GIẢNG / MÀN HÌNH CHÍNH</div>
    <div class="hall-door-block">CỬA RA VÀO</div>
    <div class="hall-front-spacer"></div>
  `;

  // Unseated players list (if any in edit mode)
  const assignedSet = new Set(Object.values(assign));
  const unseated = Object.values(STATE.players).filter(p => !assignedSet.has(p.id));
  const unseatedHtml = unseated.length ? `
    <div class="alert-banner alert-warn" style="margin-top:12px;">
      <strong>Tuyển thủ chưa có vị trí ngồi (${unseated.length}):</strong>
      ${unseated.map(p => `${escHtml(getPlayerDisplayName(p.id))} (Bảng ${p.initialGroup})`).join(', ')}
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
          <div class="hall-wing-tag">KHU TRÁI (DÃY 1 – 4)</div>
          <div class="hall-wing-center">${escHtml(STATE.seating?.venueTitle || 'SƠ ĐỒ CHỖ NGỒI HT1 GD 2')}</div>
          <div class="hall-wing-tag">KHU PHẢI (DÃY 1 – 4)</div>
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
