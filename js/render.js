/* ============================================================================
   DAINAM GAMES 2026 — UI RENDERING ENGINE & PER-GAME PROOF SCREENSHOT GALLERY
   Clean Pro Esports UI — Zero Emojis — No Signature Pad — Match Proof Archive
   ============================================================================ */

function navigateView(view, roundId = null, subTab = null) {
  STATE.activeView = view;
  if (roundId !== null) STATE.activeRound = roundId;
  if (subTab !== null) {
    STATE.activeSubTab = subTab;
  } else if (view === 'round') {
    const rd = STATE.rounds[STATE.activeRound];
    if (rd.groups.length && !findGroup(STATE.activeRound, STATE.activeSubTab) && STATE.activeSubTab !== 'overall') {
      STATE.activeSubTab = rd.groups[0].id;
    }
  }
  closeMobileSidebar();
  saveState();
  renderAll();
}

function selectRound(roundId) {
  const rd = STATE.rounds[roundId];
  const sub = rd.groups.length ? rd.groups[0].id : 'empty';
  navigateView('round', roundId, sub);
}

function selectSubTab(tabId) {
  STATE.activeView = 'round';
  STATE.activeSubTab = tabId;
  saveState();
  renderAll();
}

/* ==================== SCORE & GROUP INTERACTIONS ==================== */
function onScoreChange(roundId, groupId, pid, gameIdx, valStr) {
  if (!requirePinUnlocked()) { renderView(); return; }
  const group = findGroup(roundId, groupId);
  if (!group) return;
  if (group.status === 'locked') {
    showToast('Bảng này đã khóa điểm. Hãy mở khóa trước khi chỉnh sửa.', 'warn');
    renderView();
    return;
  }
  pushUndoSnapshot();
  const oldVal = group.scores[pid][gameIdx];
  const newVal = (valStr === '' || valStr === 'null') ? null : Number(valStr);
  group.scores[pid][gameIdx] = newVal;

  const fmtVal = v => (v === null ? 'Trống' : (v === 0 ? '0 (Vắng)' : `Top ${v}`));
  addAudit('SCORE', `V${roundId} ${group.name} | Ván ${gameIdx + 1} | ${getPlayerDisplayName(pid)}: ${fmtVal(oldVal)} -> ${fmtVal(newVal)}`);
  saveState();
  renderAll();
}

function onScoreKeyDown(e, roundId, groupId, pid, gameIdx, maxRank) {
  if (e.key >= '0' && e.key <= String(maxRank)) {
    e.preventDefault();
    onScoreChange(roundId, groupId, pid, gameIdx, e.key);
    setTimeout(() => {
      const selects = [...document.querySelectorAll(`select.score-select[data-game="${gameIdx}"]`)];
      const idx = selects.findIndex(s => s.dataset.pid === pid);
      if (idx >= 0 && selects[idx + 1]) selects[idx + 1].focus();
    }, 15);
  } else if (e.key === 'Backspace' || e.key === 'Delete') {
    e.preventDefault();
    onScoreChange(roundId, groupId, pid, gameIdx, '');
  }
}

function setGroupStatus(roundId, groupId, newStatus) {
  if (!requirePinUnlocked()) { renderView(); return; }
  const group = findGroup(roundId, groupId);
  if (!group) return;
  if (newStatus === 'locked') {
    const { dupWarnings } = detectGroupDuplicates(group, getGroupGameCount(roundId));
    if (dupWarnings.length) {
      if (!confirm(`Cảnh báo có lỗi trùng hạng trong ${group.name}:\n- ${dupWarnings.join('\n- ')}\n\nVẫn khóa điểm bảng này?`)) {
        renderView();
        return;
      }
    }
  }
  pushUndoSnapshot();
  const labels = { playing: 'Đang thi đấu', pending: 'Chờ xác nhận', locked: 'Đã khóa điểm' };
  group.status = newStatus;
  addAudit('STATUS', `V${roundId} ${group.name} -> ${labels[newStatus]}`);
  saveState();
  renderAll();
  showToast(`${group.name}: ${labels[newStatus]}`, newStatus === 'locked' ? 'success' : 'info');
}

function updateRoomField(roundId, groupId, field, value) {
  if (!requirePinUnlocked()) return;
  const group = findGroup(roundId, groupId);
  if (!group) return;
  group[field] = value;
  saveState();
}

function changeFinalsFormat(fmt) {
  if (!requirePinUnlocked()) { renderAll(); return; }
  pushUndoSnapshot();
  STATE.settings.finalsFormat = fmt;
  STATE.settings.finalsGames = (fmt === 'checkmate') ? 8 : 5;
  STATE.rounds[4].gamesCount = STATE.settings.finalsGames;
  if (STATE.rounds[4].groups[0]) {
    ensureGroupScoreLengths(STATE.rounds[4].groups[0], STATE.settings.finalsGames);
  }
  addAudit('CONFIG', `Thể thức Chung kết -> ${fmt === 'checkmate' ? 'Checkmate 20 điểm' : 'Cộng điểm cố định'}`);
  saveState();
  renderAll();
}

function changeFinalsGames(count) {
  if (!requirePinUnlocked()) { renderAll(); return; }
  pushUndoSnapshot();
  STATE.settings.finalsGames = Number(count);
  STATE.rounds[4].gamesCount = Number(count);
  if (STATE.rounds[4].groups[0]) {
    ensureGroupScoreLengths(STATE.rounds[4].groups[0], Number(count));
  }
  addAudit('CONFIG', `Số ván Chung kết -> ${count} ván`);
  saveState();
  renderAll();
}

/* ==================== CHECK-IN & SUBSTITUTE MANAGEMENT ==================== */
function openSubModal(pid) {
  if (!requirePinUnlocked()) return;
  currentSubEditPid = pid;
  const p = STATE.players[pid];
  if (!p) return;
  document.getElementById('subModalBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div style="padding:10px 12px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;">
        <div style="font-size:11px;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Tuyển thủ gốc (Bảng ${escHtml(p.initialGroup)})</div>
        <div style="font-size:15px;font-weight:800;margin-top:2px;">${escHtml(p.originalName)}</div>
      </div>

      <div>
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:5px;">Trạng thái Check-in</label>
        <select id="subStatusSelect" class="select-inline" style="width:100%;" onchange="toggleSubNameField()">
          <option value="pending" ${p.status === 'pending' ? 'selected' : ''}>Chưa check-in</option>
          <option value="checked_in" ${p.status === 'checked_in' ? 'selected' : ''}>Đã check-in</option>
          <option value="late" ${p.status === 'late' ? 'selected' : ''}>Đến muộn</option>
          <option value="absent" ${p.status === 'absent' ? 'selected' : ''}>Vắng</option>
          <option value="sub" ${p.status === 'sub' ? 'selected' : ''}>Thay người dự bị (Sub)</option>
        </select>
      </div>

      <div id="subNameWrap" style="display:${p.status === 'sub' ? 'block' : 'none'};">
        <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:5px;">Họ tên tuyển thủ dự bị thay thế</label>
        <input type="text" id="subNameInput" class="input-inline" style="width:100%;font-family:inherit;" value="${escHtml(p.subName || '')}" placeholder="Nhập họ tên người dự bị...">
      </div>

      <div id="absentAutoZeroWrap" style="display:${p.status === 'absent' ? 'block' : 'none'};">
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--red);cursor:pointer;padding:9px;background:var(--red-soft);border:1px solid rgba(239,68,68,0.35);border-radius:6px;">
          <input type="checkbox" id="chkAutoZeroAbsent" checked>
          Tự động điền điểm 0 (DNS) cho các ván chưa đấu ở Vòng hiện tại
        </label>
      </div>
    </div>
  `;
  openModal('modalSub');
}

function toggleSubNameField() {
  const st = document.getElementById('subStatusSelect').value;
  document.getElementById('subNameWrap').style.display = st === 'sub' ? 'block' : 'none';
  document.getElementById('absentAutoZeroWrap').style.display = st === 'absent' ? 'block' : 'none';
}

function saveSubModal() {
  if (!requirePinUnlocked()) return;
  const pid = currentSubEditPid;
  const p = STATE.players[pid];
  if (!p) return;
  const st = document.getElementById('subStatusSelect').value;
  const subName = (document.getElementById('subNameInput')?.value || '').trim();
  const autoZero = document.getElementById('chkAutoZeroAbsent')?.checked;

  if (st === 'sub' && !subName) {
    showToast('Vui lòng nhập họ tên người dự bị.', 'warn');
    return;
  }

  pushUndoSnapshot();
  p.status = st;
  p.subName = (st === 'sub') ? subName : '';

  if (st === 'absent' && autoZero) {
    const rd = STATE.rounds[STATE.activeRound];
    const gCount = getGroupGameCount(STATE.activeRound);
    rd.groups.forEach(g => {
      if (g.playerIds.includes(pid) && g.status !== 'locked') {
        ensureGroupScoreLengths(g, gCount);
        for (let i = 0; i < gCount; i++) {
          if (g.scores[pid][i] === null || g.scores[pid][i] === '') g.scores[pid][i] = 0;
        }
      }
    });
  }

  const ckMeta = getCheckinMeta(st, subName);
  addAudit('CHECKIN', `${p.originalName} -> ${ckMeta.label}`);
  saveState();
  closeModal('modalSub');
  renderAll();
  showToast(`Đã cập nhật trạng thái: ${p.originalName} (${ckMeta.label})`, 'success');
}

function quickCheckinChange(pid, newStatus) {
  if (!requirePinUnlocked()) { renderView(); return; }
  if (newStatus === 'sub' || newStatus === 'absent') {
    openSubModal(pid);
    setTimeout(() => {
      const sel = document.getElementById('subStatusSelect');
      if (sel) { sel.value = newStatus; toggleSubNameField(); }
    }, 10);
    return;
  }
  pushUndoSnapshot();
  STATE.players[pid].status = newStatus;
  if (newStatus !== 'sub') STATE.players[pid].subName = '';
  const ckMeta = getCheckinMeta(newStatus);
  addAudit('CHECKIN', `${STATE.players[pid].originalName} -> ${ckMeta.label}`);
  saveState();
  renderAll();
}

/* ==================== PER-GAME MATCH PROOF SCREENSHOTS (TOP 1 / SUMMARY) ==================== */
function getTop1PlayerForGame(group, gameIdx) {
  for (const pid of group.playerIds) {
    if (Number(group.scores[pid]?.[gameIdx]) === 1) {
      return getPlayerDisplayName(pid);
    }
  }
  return '';
}

function countAllProofs() {
  let count = 0;
  [1, 2, 3, 4].forEach(rid => {
    STATE.rounds[rid].groups.forEach(g => {
      count += Object.keys(g.proofs || {}).length;
    });
  });
  return count;
}

function setProofPasteTarget(rid, gid, gameIdx) {
  activeProofPasteTarget = { rid, gid, gameIdx };
  document.querySelectorAll('.proof-card').forEach(el => el.classList.remove('proof-active-paste'));
  const card = document.getElementById(`proofCard-${rid}-${gid}-${gameIdx}`);
  if (card) card.classList.add('proof-active-paste');
  showToast(`Đã chọn Ván ${gameIdx + 1} — nhấn Ctrl+V ngay để dán ảnh chụp màn hình Top 1.`, 'info');
}

async function uploadMatchProof(rid, gid, gameIdx, fileOrDataUrl) {
  if (!requirePinUnlocked()) return;
  if (!fileOrDataUrl) return;
  const group = findGroup(rid, gid);
  if (!group) return;
  try {
    const compressed = await compressImageFile(fileOrDataUrl, 1280, 0.8);
    if (!group.proofs) group.proofs = {};
    const top1Name = getTop1PlayerForGame(group, gameIdx);
    const oldFileId = group.proofs[gameIdx]?.fileId || null;

    let finalUrl = compressed;
    let driveUrl = null;
    let fileId = null;
    let storage = 'local';

    if (typeof getDriveScriptUrl === 'function' && getDriveScriptUrl()) {
      showToast(`Đang tải ảnh Ván ${gameIdx + 1} (${group.name}) lên Google Drive...`, 'info');
      const safeTop1 = top1Name ? '_' + normalizeVN(top1Name).replace(/\s+/g, '-') : '';
      const prefix = `V${rid}_${gid}_Van${gameIdx + 1}`;
      const uploaded = await uploadImageToDrive({
        category: 'proofs',
        fileName: `${prefix}${safeTop1}.jpg`,
        replacePrefix: prefix,
        dataUrl: compressed
      });
      if (uploaded && uploaded.imageUrl) {
        finalUrl = uploaded.imageUrl;
        driveUrl = uploaded.driveUrl;
        fileId = uploaded.fileId;
        storage = 'drive';
        if (oldFileId && oldFileId !== fileId) deleteDriveFile(oldFileId);
      } else {
        showToast('Không đẩy được lên Google Drive — tạm lưu cục bộ trên máy.', 'warn');
      }
    }

    group.proofs[gameIdx] = {
      dataUrl: finalUrl,
      driveUrl,
      fileId,
      storage,
      ts: nowTimeStr(),
      top1Name,
      note: group.proofs[gameIdx]?.note || ''
    };
    addAudit('PROOF', `Tải ảnh minh chứng V${rid} ${group.name} | Ván ${gameIdx + 1}${top1Name ? ' (Top 1: ' + top1Name + ')' : ''}${storage === 'drive' ? ' [Google Drive]' : ''}`);
    saveState();
    renderAll();
    showToast(`Đã lưu ảnh minh chứng ${group.name} — Ván ${gameIdx + 1}${storage === 'drive' ? ' lên Google Drive' : ''}.`, 'success');
  } catch (err) {
    showToast('Không thể lưu ảnh: ' + err.message, 'error');
  }
}

function triggerProofFilePicker(rid, gid, gameIdx) {
  if (!requirePinUnlocked()) return;
  const inp = document.getElementById(`proofInput-${rid}-${gid}-${gameIdx}`);
  if (inp) inp.click();
}

function handleProofDrop(e, rid, gid, gameIdx) {
  e.preventDefault();
  const file = e.dataTransfer?.files?.[0];
  if (file && file.type.startsWith('image/')) {
    uploadMatchProof(rid, gid, gameIdx, file);
  }
}

function deleteMatchProof(rid, gid, gameIdx) {
  if (!requirePinUnlocked()) return;
  const group = findGroup(rid, gid);
  if (!group || !group.proofs?.[gameIdx]) return;
  if (!confirm(`Xóa ảnh minh chứng ${group.name} — Ván ${gameIdx + 1}?`)) return;
  const oldFileId = group.proofs[gameIdx]?.fileId;
  delete group.proofs[gameIdx];
  if (oldFileId && typeof deleteDriveFile === 'function') deleteDriveFile(oldFileId);
  addAudit('PROOF', `Xóa ảnh minh chứng V${rid} ${group.name} | Ván ${gameIdx + 1}`);
  saveState();
  renderAll();
  showToast('Đã xóa ảnh minh chứng.', 'warn');
}

function updateProofNote(rid, gid, gameIdx, val) {
  if (!requirePinUnlocked()) return;
  const group = findGroup(rid, gid);
  if (!group || !group.proofs?.[gameIdx]) return;
  group.proofs[gameIdx].note = val;
  saveState();
}

function downloadMatchProof(rid, gid, gameIdx) {
  const group = findGroup(rid, gid);
  const pr = group?.proofs?.[gameIdx];
  if (!pr) return;
  if (pr.fileId) {
    window.open(`https://drive.google.com/uc?export=download&id=${pr.fileId}`, '_blank');
    return;
  }
  if (!pr.dataUrl) {
    showToast('Ảnh này được lưu cục bộ trên thiết bị khác.', 'warn');
    return;
  }
  const a = document.createElement('a');
  a.download = `MinhChung_V${rid}_${gid}_Van${gameIdx + 1}.jpg`;
  a.href = pr.dataUrl;
  a.click();
}

function openProofLightbox(rid, gid, gameIdx) {
  const group = findGroup(rid, gid);
  const pr = group?.proofs?.[gameIdx];
  if (!pr) return;
  const top1 = getTop1PlayerForGame(group, gameIdx) || pr.top1Name || 'Chưa nhập điểm Top 1';

  document.getElementById('proofLightboxTitle').textContent =
    `ẢNH MINH CHỨNG — VÒNG ${rid} | ${group.name.toUpperCase()} | VÁN ${gameIdx + 1}`;

  document.getElementById('proofLightboxBody').innerHTML = `
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;margin-bottom:12px;padding:10px 12px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;font-size:12.5px;">
      <div><strong>Player Top 1:</strong> <span style="color:var(--gold);font-weight:700;">${escHtml(top1)}</span></div>
      <div><strong>Thời điểm tải lên:</strong> <span style="font-family:var(--font-mono);color:var(--accent);">${escHtml(pr.ts)}</span></div>
    </div>
    <div style="text-align:center;background:#050912;border:1px solid var(--border);border-radius:6px;padding:8px;">
      <img src="${pr.dataUrl}" alt="Ảnh minh chứng ván đấu" style="max-width:100%;max-height:62vh;border-radius:4px;display:block;margin:0 auto;">
    </div>
    <div style="margin-top:12px;">
      <label style="display:block;font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:4px;">Ghi chú truy xuất của trọng tài</label>
      <input type="text" class="input-inline" style="width:100%;font-family:inherit;" value="${escHtml(pr.note || '')}"
        placeholder="VD: Ảnh màn hình Top 1 xác nhận từ máy Nguyễn Văn Tuấn Anh..."
        onchange="updateProofNote(${rid},'${gid}',${gameIdx},this.value)">
    </div>
  `;

  document.getElementById('proofLightboxFooter').innerHTML = `
    <button class="btn btn-sm btn-red" onclick="closeModal('modalProofLightbox');deleteMatchProof(${rid},'${gid}',${gameIdx});">Xóa ảnh</button>
    ${pr.driveUrl ? `<a class="btn btn-sm btn-cyan" href="${escHtml(pr.driveUrl)}" target="_blank" rel="noopener">Mở trên Google Drive</a>` : ''}
    <button class="btn btn-sm btn-gold" onclick="downloadMatchProof(${rid},'${gid}',${gameIdx})">Tải ảnh về (.JPG)</button>
    <button class="btn btn-sm" onclick="closeModal('modalProofLightbox')">Đóng</button>
  `;
  openModal('modalProofLightbox');
}

function renderProofArchiveView(root) {
  const items = [];
  [1, 2, 3, 4].forEach(rid => {
    STATE.rounds[rid].groups.forEach(g => {
      const gCount = getGroupGameCount(rid);
      for (let i = 0; i < gCount; i++) {
        const pr = g.proofs?.[i];
        if (pr) {
          items.push({ rid, group: g, gameIdx: i, proof: pr, top1: getTop1PlayerForGame(g, i) || pr.top1Name });
        }
      }
    });
  });

  const gridHtml = items.length
    ? `<div class="proof-grid">
        ${items.map(it => `
          <div class="proof-card">
            <div class="proof-card-head">
              <span>V${it.rid} — ${escHtml(it.group.name)} | Ván ${it.gameIdx + 1}</span>
              <span class="badge badge-pass">${it.proof.storage === 'drive' ? 'Google Drive' : 'Đã lưu'}</span>
            </div>
            <div class="proof-thumb-area" onclick="openProofLightbox(${it.rid},'${it.group.id}',${it.gameIdx})">
              <img src="${it.proof.dataUrl}" alt="Minh chứng Ván ${it.gameIdx + 1}">
            </div>
            <div class="proof-meta">
              <div><strong>Top 1:</strong> ${escHtml(it.top1 || 'Chưa xác định')}</div>
              <div style="font-family:var(--font-mono);">${escHtml(it.proof.ts)}</div>
              <div class="proof-actions">
                <button class="btn btn-xs btn-cyan" onclick="openProofLightbox(${it.rid},'${it.group.id}',${it.gameIdx})">Phóng to</button>
                <button class="btn btn-xs" onclick="navigateView('round',${it.rid},'${it.group.id}')">Mở bảng</button>
                <button class="btn btn-xs" onclick="downloadMatchProof(${it.rid},'${it.group.id}',${it.gameIdx})">Tải về</button>
              </div>
            </div>
          </div>
        `).join('')}
      </div>`
    : `<div style="padding:36px 16px;text-align:center;color:var(--text-muted);">Chưa có ảnh chụp màn hình Top 1 nào được tải lên. Hãy vào từng bảng đấu để tải ảnh minh chứng cho mỗi ván.</div>`;

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">KHO ẢNH MINH CHỨNG TOÀN GIẢI (${items.length} ẢNH)</h2>
          <span class="badge ${getDriveScriptUrl() ? 'badge-pass' : 'badge-pending'}">${getDriveScriptUrl() ? 'Đã nối Google Drive' : 'Chưa dán URL Drive'}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <a class="btn btn-sm btn-cyan" href="${DRIVE_FOLDER_URL}" target="_blank" rel="noopener">Mở thư mục Google Drive</a>
          <button class="btn btn-sm btn-gold" onclick="backupStateToDrive(true)">Sao lưu Data lên Drive</button>
          <button class="btn btn-sm" onclick="openSettingsModal()">Cấu hình Drive</button>
        </div>
      </div>
      <div class="card-body">${gridHtml}</div>
    </div>
  `;
}

/* ==================== MASTER RENDER PIPELINE ==================== */
function renderAll() {
  renderSidebar();
  renderTopbarTitle();
  if (typeof updatePinButtonUI === 'function') updatePinButtonUI();
  renderKpiStrip();
  renderPacingBar();
  renderView();
  updateHistoryButtons();
}

function renderSidebar() {
  const nav = document.getElementById('sidebarNav');
  if (!nav) return;
  const av = STATE.activeView;
  const ar = STATE.activeRound;
  const totalP = Object.keys(STATE.players).length;
  const openDisputes = (STATE.disputes || []).filter(d => d.status !== 'resolved').length;
  const violCount = (STATE.violations || []).length;
  const proofCount = countAllProofs();

  const isActive = (v, r = null) => (av === v && (r === null || ar === r)) ? 'active' : '';

  nav.innerHTML = `
    <div class="nav-section-label">Điều hành giải đấu</div>
    <button class="nav-item ${isActive('poster')}" onclick="navigateView('poster')">
      <span class="nav-label">Tổng quan 5 Bảng A–E</span>
      <span class="nav-badge">${totalP}</span>
    </button>
    <button class="nav-item ${isActive('round', 1)}" onclick="selectRound(1)">
      <span class="nav-label">Vòng 1 (37 → 32)</span>
      <span class="nav-badge ${STATE.rounds[1].locked ? 'badge-done' : ''}">${STATE.rounds[1].locked ? 'Xong' : '5 Bảng'}</span>
    </button>
    <button class="nav-item ${isActive('round', 2)}" onclick="selectRound(2)">
      <span class="nav-label">Vòng 2 (32 → 16)</span>
      <span class="nav-badge ${STATE.rounds[2].locked ? 'badge-done' : ''}">${STATE.rounds[2].locked ? 'Xong' : '4 Bảng'}</span>
    </button>
    <button class="nav-item ${isActive('round', 3)}" onclick="selectRound(3)">
      <span class="nav-label">Bán Kết (16 → 8)</span>
      <span class="nav-badge ${STATE.rounds[3].locked ? 'badge-done' : ''}">${STATE.rounds[3].locked ? 'Xong' : '2 Bảng'}</span>
    </button>
    <button class="nav-item ${isActive('round', 4)}" onclick="selectRound(4)">
      <span class="nav-label">Chung Kết Tổng</span>
      <span class="nav-badge">TOP 8</span>
    </button>

    <div class="nav-section-label">Quản lý &amp; Trọng tài</div>
    <button class="nav-item ${isActive('players')}" onclick="navigateView('players')">
      <span class="nav-label">Danh sách Tuyển thủ</span>
      <span class="nav-badge">${totalP}</span>
    </button>
    <button class="nav-item ${isActive('seating')}" onclick="navigateView('seating')">
      <span class="nav-label">Sơ đồ chỗ ngồi</span>
      <span class="nav-badge">HT1 GD2</span>
    </button>
    <button class="nav-item ${isActive('proofs')}" onclick="navigateView('proofs')">
      <span class="nav-label">Kho ảnh minh chứng</span>
      <span class="nav-badge">${proofCount}</span>
    </button>
    <button class="nav-item ${isActive('penalties')}" onclick="navigateView('penalties')">
      <span class="nav-label">Xử phạt &amp; Tiền cọc</span>
      ${violCount ? `<span class="nav-badge badge-alert">${violCount}</span>` : ''}
    </button>
    <button class="nav-item ${isActive('bracket')}" onclick="navigateView('bracket')">
      <span class="nav-label">Sơ đồ &amp; Lịch thi đấu</span>
    </button>
    <button class="nav-item ${isActive('awards')}" onclick="navigateView('awards')">
      <span class="nav-label">Giải thưởng &amp; MVP</span>
    </button>
    <button class="nav-item ${isActive('disputes')}" onclick="navigateView('disputes')">
      <span class="nav-label">Khiếu nại &amp; Sự cố</span>
      ${openDisputes ? `<span class="nav-badge badge-alert">${openDisputes}</span>` : ''}
    </button>

    <div class="nav-section-label">Trình chiếu &amp; Công cụ</div>
    <button class="nav-item" onclick="openLedModal()">
      <span class="nav-label">Trang Màn hình LED</span>
      <span class="nav-badge">LINK</span>
    </button>
    <button class="nav-item" onclick="openPlayerPortal()">
      <span class="nav-label">Trang dành cho Player</span>
      <span class="nav-badge">LINK</span>
    </button>
    <button class="nav-item" onclick="openCasterModal()">
      <span class="nav-label">Bảng MC / Caster</span>
    </button>
    <button class="nav-item" onclick="openOcrModal()">
      <span class="nav-label">Quét ảnh điểm (OCR)</span>
    </button>
    <button class="nav-item" onclick="openTacticalModal()">
      <span class="nav-label">Bảng vẽ chiến thuật</span>
    </button>
    <button class="nav-item" onclick="openQrExportModal()">
      <span class="nav-label">Mã QR &amp; Xuất dữ liệu</span>
    </button>
    <button class="nav-item" onclick="openAuditModal()">
      <span class="nav-label">Nhật ký chỉnh sửa</span>
    </button>
    <button class="nav-item" onclick="openSettingsModal()">
      <span class="nav-label">Cài đặt hệ thống</span>
    </button>
  `;
}

function renderTopbarTitle() {
  const el = document.getElementById('topbarViewTitle');
  if (!el) return;
  const map = {
    poster: 'TỔNG QUAN 5 BẢNG ĐẤU — DAINAM GAMES 2026',
    players: 'QUẢN LÝ TUYỂN THỦ, RIOT ID & ĐIỂM PHẠT',
    seating: 'SƠ ĐỒ CHỖ NGỒI THI ĐẤU — HT1 GD 2',
    proofs: 'KHO ẢNH CHỤP MÀN HÌNH MINH CHỨNG TOP 1',
    penalties: 'XỬ PHẠT VI PHẠM & QUYẾT TOÁN TIỀN CỌC',
    bracket: 'SƠ ĐỒ LỘ TRÌNH GIẢI ĐẤU & LỊCH THI ĐẤU',
    awards: 'CƠ CẤU GIẢI THƯỞNG & THỐNG KÊ MVP',
    disputes: 'BIÊN BẢN KHIẾU NẠI & SỰ CỐ TRỌNG TÀI'
  };
  if (STATE.activeView === 'round') {
    const rd = STATE.rounds[STATE.activeRound];
    el.textContent = `${rd.name.toUpperCase()} — ${rd.desc}`;
  } else {
    el.textContent = map[STATE.activeView] || 'DAINAM GAMES 2026';
  }
}

function renderKpiStrip() {
  const strip = document.getElementById('kpiStrip');
  if (!strip) return;
  const players = Object.values(STATE.players);
  const checkedIn = players.filter(p => p.status === 'checked_in' || p.status === 'sub').length;
  const pendingCk = players.filter(p => !p.status || p.status === 'pending').length;
  const lateCk = players.filter(p => p.status === 'late').length;
  const absentCk = players.filter(p => p.status === 'absent' || p.status === 'dq').length;

  const rid = STATE.activeRound;
  const rd = STATE.rounds[rid];
  const totalGroups = rd.groups.length;
  const lockedGroups = rd.groups.filter(g => g.status === 'locked').length;
  const dupCount = checkDuplicatesInRound(rid).length;
  const openDisputes = (STATE.disputes || []).filter(d => d.status !== 'resolved').length;
  const violCount = (STATE.violations || []).length;
  const proofCount = countAllProofs();

  let cutVal = 'TOP 32';
  let cutSub = 'Chọn 32/37 VĐV vào Vòng 2';
  if (rid === 1) {
    const ov = computeRound1Overall();
    if (ov.some(r => r.played > 0) && ov[31]) {
      cutVal = `>= ${ov[31].points} điểm`;
      cutSub = `Hạng 32: ${getPlayerDisplayName(ov[31].pid)}`;
    }
  } else if ((rid === 2 || rid === 3) && rd.groups.length) {
    cutVal = 'TOP 4 / Bảng';
    cutSub = `${rd.name}: ${rd.desc}`;
  } else if (rid === 4 && rd.groups.length) {
    const fin = computeGroupStandings(rd.groups[0], 4);
    const cms = fin.rows.filter(r => r.inCheckmate).length;
    cutVal = fin.championPid ? 'ĐÃ CÓ VÔ ĐỊCH' : (STATE.settings.finalsFormat === 'checkmate' ? `${cms} Checkmate` : 'Cộng điểm');
    cutSub = fin.championPid ? getPlayerDisplayName(fin.championPid) : `Mốc Checkmate: ${STATE.settings.checkmateThreshold} điểm`;
  }

  const alertTotal = dupCount + openDisputes + violCount;

  strip.innerHTML = `
    <div class="kpi-card kpi-emerald" onclick="navigateView('players')">
      <div class="kpi-label">Check-in Tuyển thủ</div>
      <div class="kpi-value">${checkedIn} / ${players.length}</div>
      <div class="kpi-sub">Chưa: ${pendingCk} | Muộn: ${lateCk} | Vắng: ${absentCk}</div>
    </div>
    <div class="kpi-card kpi-cyan" onclick="navigateView('proofs')">
      <div class="kpi-label">Tiến độ ${escHtml(rd.name)} &amp; Minh chứng</div>
      <div class="kpi-value">${lockedGroups}/${totalGroups || 0} Bảng khóa</div>
      <div class="kpi-sub">Ảnh Top 1 đã lưu: ${proofCount} ván</div>
    </div>
    <div class="kpi-card kpi-gold" onclick="openCasterModal()">
      <div class="kpi-label">Mốc Điểm Cắt (Cut-off)</div>
      <div class="kpi-value" style="color:var(--gold);">${escHtml(cutVal)}</div>
      <div class="kpi-sub">${escHtml(cutSub)}</div>
    </div>
    <div class="kpi-card ${alertTotal ? 'kpi-red' : 'kpi-emerald'}" onclick="navigateView('penalties')">
      <div class="kpi-label">Xử phạt &amp; Sai sót</div>
      <div class="kpi-value" style="color:${alertTotal ? 'var(--red)' : 'var(--emerald)'};">${violCount ? `${violCount} Vi phạm` : (alertTotal ? `${alertTotal} Cảnh báo` : 'Bình thường')}</div>
      <div class="kpi-sub">Trùng hạng: ${dupCount} | Khiếu nại: ${openDisputes}</div>
    </div>
  `;
}

function renderPacingBar() {
  const bar = document.getElementById('pacingBar');
  if (!bar) return;
  if (STATE.activeView !== 'round') {
    bar.style.display = 'none';
    return;
  }
  bar.style.display = 'flex';

  const rid = STATE.activeRound;
  const rd = STATE.rounds[rid];

  if (!rd.groups.length) {
    bar.innerHTML = `<div style="font-size:13px;color:var(--text-muted);">Chưa có danh sách bảng đấu cho ${escHtml(rd.name)}. Hãy chốt vòng trước đó.</div>`;
    return;
  }

  let chipsHtml = '';
  if (rid === 1) {
    chipsHtml += `<button class="subtab-chip ${STATE.activeSubTab === 'overall' ? 'active' : ''}" onclick="selectSubTab('overall')">BXH Tổng ${Object.keys(STATE.players).length} VĐV</button>`;
  } else if (rid === 2 || rid === 3) {
    chipsHtml += `<button class="subtab-chip ${STATE.activeSubTab === 'overall' ? 'active' : ''}" onclick="selectSubTab('overall')">Tổng quan ${escHtml(rd.name)}</button>`;
  }

  const gCount = getGroupGameCount(rid);
  rd.groups.forEach(g => {
    const isAct = STATE.activeSubTab === g.id;
    const dotCls = g.status === 'locked' ? 'dot-locked' : (g.status === 'pending' ? 'dot-pending' : 'dot-playing');
    const { dupWarnings } = detectGroupDuplicates(g, gCount);
    const dupBadge = dupWarnings.length ? `<span style="color:var(--red);font-weight:800;">(!)</span>` : '';
    let maxG = 0;
    for (let i = 0; i < gCount; i++) {
      if (g.playerIds.some(pid => g.scores[pid]?.[i] !== null && g.scores[pid]?.[i] !== undefined)) maxG = i + 1;
    }
    chipsHtml += `
      <button class="subtab-chip ${isAct ? 'active' : ''}" onclick="selectSubTab('${g.id}')">
        <span class="dot ${dotCls}"></span>
        <span>${escHtml(g.name)}</span>
        <span style="font-size:11px;opacity:0.75;">(${maxG}/${gCount})</span>
        ${dupBadge}
      </button>
    `;
  });

  let rightAction = '';
  if (rid === 1) {
    rightAction = `<button class="btn btn-sm btn-gold" onclick="advanceRound1To2()">Chốt Vòng 1 &amp; Chia Bảng Vòng 2</button>`;
  } else if (rid === 2) {
    rightAction = `<button class="btn btn-sm btn-gold" onclick="advanceRound2To3()">Chốt Vòng 2 &amp; Chia Bảng Vòng 3</button>`;
  } else if (rid === 3) {
    rightAction = `<button class="btn btn-sm btn-gold" onclick="advanceRound3To4()">Chốt Vòng 3 &amp; Vào Chung Kết</button>`;
  } else if (rid === 4) {
    const fmt = STATE.settings.finalsFormat;
    const gCnt = getGroupGameCount(4);
    rightAction = `
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <select class="select-inline" onchange="changeFinalsFormat(this.value)">
          <option value="checkmate" ${fmt === 'checkmate' ? 'selected' : ''}>Thể thức Checkmate 20 điểm</option>
          <option value="fixed" ${fmt === 'fixed' ? 'selected' : ''}>Thể thức Cộng điểm cố định</option>
        </select>
        <select class="select-inline" onchange="changeFinalsGames(this.value)">
          ${fmt === 'checkmate'
            ? [6, 7, 8].map(n => `<option value="${n}" ${gCnt === n ? 'selected' : ''}>Tối đa ${n} ván</option>`).join('')
            : [4, 5].map(n => `<option value="${n}" ${gCnt === n ? 'selected' : ''}>Cố định ${n} ván</option>`).join('')
          }
        </select>
        <button class="btn btn-sm btn-gold" onclick="openLedDirect('celebration')">Mở LED Vinh Danh</button>
      </div>
    `;
  }

  bar.innerHTML = `<div class="pacing-chips">${chipsHtml}</div><div style="display:flex;gap:6px;flex-wrap:wrap;">${rightAction}</div>`;
}

function renderView() {
  const root = document.getElementById('viewRoot');
  if (!root) return;

  if (STATE.activeView === 'poster') { renderPosterView(root); return; }
  if (STATE.activeView === 'players') { renderPlayersManagerView(root); return; }
  if (STATE.activeView === 'seating') { renderSeatingChartView(root, true); return; }
  if (STATE.activeView === 'proofs') { renderProofArchiveView(root); return; }
  if (STATE.activeView === 'penalties') { renderPenaltiesView(root); return; }
  if (STATE.activeView === 'bracket') { renderBracketScheduleView(root); return; }
  if (STATE.activeView === 'awards') { renderAwardsView(root); return; }
  if (STATE.activeView === 'disputes') { renderDisputesView(root); return; }

  const rid = STATE.activeRound;
  const rd = STATE.rounds[rid];

  if (!rd.groups.length) {
    const prevName = rid === 2 ? 'Vòng 1' : (rid === 3 ? 'Vòng 2' : 'Vòng 3 - Bán Kết');
    root.innerHTML = `
      <div class="card">
        <div class="card-body" style="text-align:center;padding:42px 20px;">
          <h2 style="font-size:16px;color:var(--gold);margin-bottom:8px;text-transform:uppercase;">${escHtml(rd.name)} — ${escHtml(rd.desc)}</h2>
          <p style="color:var(--text-muted);max-width:500px;margin:0 auto 16px;">
            Chưa có danh sách bảng đấu. Hoàn tất nhập điểm ở <strong>${prevName}</strong> và nhấn nút Chốt vòng để hệ thống tự động chia bảng.
          </p>
          <button class="btn btn-cyan" onclick="selectRound(${rid - 1})">Quay lại ${prevName}</button>
        </div>
      </div>
    `;
    return;
  }

  if (STATE.activeSubTab === 'overall') {
    if (rid === 1) renderRound1OverallView(root);
    else renderRoundOverviewGrid(root, rid);
    return;
  }

  const group = findGroup(rid, STATE.activeSubTab) || rd.groups[0];
  STATE.activeSubTab = group.id;
  renderGroupView(root, rid, group);
}

/* ==================== RENDER: 5-COLUMN GROUPS OVERVIEW ==================== */
function renderPosterView(root) {
  const r1Groups = STATE.rounds[1].groups;
  const overall = computeRound1Overall();
  const anyPlayed = overall.some(r => r.played > 0);
  const r1Done = isRound1OverallComplete();
  const ovMap = {};
  overall.forEach(r => { ovMap[r.pid] = r; });

  const colsHtml = r1Groups.map(group => {
    const { rows } = computeGroupStandings(group, 1);
    const displayOrder = anyPlayed ? rows : group.playerIds.map(pid => rows.find(r => r.pid === pid)).filter(Boolean);

    const pillsHtml = displayOrder.map((r, i) => {
      const ov = ovMap[r.pid];
      const p = STATE.players[r.pid];
      const pillCls = p.status === 'dq' ? 'pill-elim' : (r1Done ? (ov && ov.overallRank <= 32 ? 'pill-top' : 'pill-elim') : '');
      return `
        <div class="poster-pill ${pillCls}" onclick="openSpotlight('${r.pid}')">
          <span class="poster-pill-name ${p.status === 'absent' || p.status === 'dq' ? 'player-absent' : ''}">
            <span style="color:var(--text-dim);font-family:var(--font-mono);font-size:11px;margin-right:6px;">${anyPlayed ? '#' + r.rank : (i + 1) + '.'}</span>${escHtml(getPlayerDisplayName(r.pid))}
          </span>
          ${p.status === 'dq' ? '<span class="badge badge-elim" style="font-size:9px;padding:1px 4px;">DQ</span>' : (anyPlayed ? `<span class="poster-pill-pts">${r.points}đ</span>` : '')}
        </div>
      `;
    }).join('');

    const dotCls = group.status === 'locked' ? 'dot-locked' : (group.status === 'pending' ? 'dot-pending' : 'dot-playing');
    const proofCnt = Object.keys(group.proofs || {}).length;

    return `
      <div class="poster-col">
        <div class="poster-col-head" onclick="navigateView('round', 1, '${group.id}')">
          <div class="poster-col-title-row">
            <span class="poster-col-title">${escHtml(group.name)}</span>
            <span style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:var(--text-muted);">
              <span class="dot ${dotCls}"></span>${group.size} VĐV
            </span>
          </div>
          <div class="poster-col-room">ID: ${escHtml(group.roomId || '—')} | Pass: ${escHtml(group.roomPass || '—')} | Ảnh: ${proofCnt}/4</div>
        </div>
        <div class="poster-pill-list">${pillsHtml}</div>
        <div class="poster-col-actions">
          <button class="btn btn-xs btn-cyan" style="flex:1;" onclick="navigateView('round', 1, '${group.id}')">Nhập điểm</button>
          <button class="btn btn-xs" onclick="copyRoomAnnouncement(1,'${group.id}')">Copy Zalo</button>
        </div>
      </div>
    `;
  }).join('');

  root.innerHTML = `
    <div class="groups-overview-header">
      <div>
        <h2>DAINAM GAMES 2026 — DANH SÁCH CHIA 5 BẢNG VÒNG 1</h2>
        <p>Tổng cộng ${Object.keys(STATE.players).length} tuyển thủ chia 5 bảng (A–E). Bấm vào tên để xem thống kê cá nhân hoặc bấm vào bảng để nhập điểm và tải ảnh Top 1.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-sm" onclick="navigateView('round', 1, 'overall')">Xem BXH Tổng 37 VĐV</button>
        <button class="btn btn-sm btn-gold" onclick="openLedDirect('poster')">Chiếu 5 bảng lên trang LED</button>
      </div>
    </div>
    <div class="poster-grid">${colsHtml}</div>
  `;
}

/* ==================== RENDER: ROUND 1 OVERALL (37 PLAYERS) ==================== */
function renderRound1OverallView(root) {
  const all = computeRound1Overall();
  const r1Done = isRound1OverallComplete();
  const lockedCount = STATE.rounds[1].groups.filter(g => g.status === 'locked').length;
  const scaleLabel = STATE.settings.scale7 === '8-2' ? 'Bảng 7 người: 8-7-6-5-4-3-2' : 'Bảng 7 người: 7-6-5-4-3-2-1';

  const rowsHtml = all.map(r => {
    const rank = r.overallRank;
    const pass = !r.isDQ && rank <= 32;
    const p = STATE.players[r.pid];
    const vSum = getPlayerViolationSummary(r.pid);
    const rowCls = r.isDQ
      ? 'row-elim'
      : (r1Done ? ((pass ? 'row-pass' : 'row-elim') + (rank === 32 ? ' cutoff-divider' : '')) : '');
    const rankCls = r.played > 0 ? (rank === 1 ? 'rank-1' : (rank === 2 ? 'rank-2' : (rank === 3 ? 'rank-3' : ''))) : '';
    const scenHtml = STATE.settings.showScenarios && r.scenario && r.played > 0
      ? `<span class="scenario-hint scen-${r.scenario.level}">${escHtml(r.scenario.text)}</span>` : '';
    const ignTag = p.ign ? `<span class="player-ign-tag">${escHtml(p.ign)}</span>` : '';
    const violTag = vSum.totalFine > 0
      ? `<span class="penalty-pill" onclick="navigateView('penalties')" title="Đã trừ tiền cọc">-${Math.round(vSum.totalFine / 1000)}k cọc</span>` : '';
    const subTag = p.status === 'dq'
      ? `<span class="badge badge-elim">BỊ LOẠI (DQ)</span>`
      : (p.status === 'sub' ? `<span class="player-sub-note">(Dự bị thay ${escHtml(p.originalName)})</span>`
        : (p.status === 'absent' ? `<span class="badge badge-elim">VẮNG</span>`
          : (p.status === 'late' ? `<span class="badge badge-pending">ĐẾN MUỘN</span>` : '')));
    const penTag = r.penalty !== 0
      ? `<span class="penalty-pill" onclick="openPlayerEditModal('${r.pid}')">${r.penalty > 0 ? '+' : ''}${r.penalty}đ</span>` : '';

    const gameChips = [0, 1, 2, 3].map(g => {
      const v = r.scores[g];
      if (v === null || v === undefined || v === '') return `<span class="score-chip">-</span>`;
      const n = Number(v);
      const cls = n === 1 ? 'val-1' : (n >= 2 && n <= 4 ? 'val-top4' : (n === 0 ? 'val-0' : ''));
      return `<span class="score-chip ${cls}">${n === 0 ? '0' : '#' + n}</span>`;
    }).join(' ');

    let statusBadge = '';
    if (r.isDQ) {
      statusBadge = '<span class="badge badge-elim">BỊ LOẠI (DQ)</span>';
    } else if (r1Done) {
      statusBadge = pass ? '<span class="badge badge-pass">ĐI TIẾP</span>' : '<span class="badge badge-elim">BỊ LOẠI</span>';
    } else if (r.played > 0) {
      statusBadge = `<span class="badge badge-playing">Đang đấu (${r.played}/4)</span>`;
    } else {
      statusBadge = '<span class="badge badge-neutral">Chờ kết quả</span>';
    }

    return `
      <tr class="${rowCls}">
        <td class="rank-cell ${rankCls}">#${rank}</td>
        <td class="text-left">
          <div class="player-cell">
            <div class="player-name-row">
              <button class="player-name-btn ${p.status === 'absent' || p.status === 'dq' ? 'player-absent' : ''}" onclick="openSpotlight('${r.pid}')">${escHtml(getPlayerDisplayName(r.pid))}</button>
              ${ignTag}
              ${subTag}
              ${violTag}
            </div>
            ${scenHtml}
          </div>
        </td>
        <td><span class="badge badge-group">${escHtml(r.groupName)}</span></td>
        <td>${gameChips}</td>
        <td class="pts-cell">${r.points}${penTag}</td>
        <td class="tb-cell">${r.top1}</td>
        <td class="tb-cell">${r.top2}</td>
        <td class="tb-cell">${r.lastPlace <= 8 ? '#' + r.lastPlace : (r.lastPlace === 98 ? '0' : '-')}</td>
        <td>${statusBadge}</td>
      </tr>
    `;
  }).join('');

  root.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">BXH TỔNG VÒNG 1 — ${all.length} TUYỂN THỦ (CHỌN TOP 32)</h2>
          <span class="badge badge-playing">${lockedCount}/5 Bảng khóa</span>
          <span class="badge badge-group">${scaleLabel}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-sm" onclick="openLedDirect('overall')">Chiếu lên LED</button>
          <button class="btn btn-sm btn-cyan" onclick="exportRound1OverallPng()">Xuất PNG</button>
          <button class="btn btn-sm btn-gold" onclick="advanceRound1To2()">Chốt Vòng 1 &amp; Chia Bảng Vòng 2</button>
        </div>
      </div>
      <div class="card-body">
        <div class="alert-banner alert-info">
          Quy tắc phân định bằng điểm chuẩn Riot Games: 1. Tổng điểm -> 2. Số lần Top 1 -> 3. Số lần Top 2 -> 4. Thứ hạng ván cuối. Đường nét đứt đánh dấu ranh giới Top 32.
        </div>
        <div class="table-wrap">
          <table class="esports-table">
            <thead>
              <tr>
                <th>Hạng</th>
                <th class="text-left">Tuyển thủ</th>
                <th>Bảng</th>
                <th>Ván 1 – Ván 4</th>
                <th>Tổng điểm</th>
                <th>Top 1</th>
                <th>Top 2</th>
                <th>Ván cuối</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/* ==================== RENDER: ROUND 2 / 3 OVERVIEW GRID ==================== */
function renderRoundOverviewGrid(root, rid) {
  const rd = STATE.rounds[rid];
  const cardsHtml = rd.groups.map(group => {
    const { rows, scoringComplete } = computeGroupStandings(group, rid);
    const stBadge = group.status === 'locked'
      ? '<span class="badge badge-locked">Đã khóa</span>'
      : (group.status === 'pending' ? '<span class="badge badge-pending">Chờ xác nhận</span>' : '<span class="badge badge-playing">Đang đấu</span>');

    const bodyRows = rows.map(r => {
      const pass = !r.isDQ && r.rank <= 4;
      const trCls = r.isDQ ? 'row-elim' : (scoringComplete ? ((pass ? 'row-pass' : 'row-elim') + (r.rank === 4 ? ' cutoff-divider' : '')) : '');
      const kqBadge = r.isDQ
        ? '<span class="badge badge-elim">DQ</span>'
        : (scoringComplete
          ? (pass ? '<span class="badge badge-pass">ĐI TIẾP</span>' : '<span class="badge badge-elim">LOẠI</span>')
          : '<span class="badge badge-neutral">Chờ KQ</span>');
      return `
        <tr class="${trCls}">
          <td class="rank-cell">#${r.rank}</td>
          <td class="text-left"><button class="player-name-btn" onclick="openSpotlight('${r.pid}')">${escHtml(getPlayerDisplayName(r.pid))}</button></td>
          <td class="pts-cell">${r.points}</td>
          <td class="tb-cell">${r.top1}/${r.top2}</td>
          <td>${kqBadge}</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="card" style="margin-bottom:0;">
        <div class="card-header">
          <div class="card-title-group">
            <h3 class="card-title">${escHtml(group.name)}</h3>
            ${stBadge}
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-xs" onclick="copyRoomAnnouncement(${rid},'${group.id}')">Copy Zalo</button>
            <button class="btn btn-xs btn-cyan" onclick="selectSubTab('${group.id}')">Nhập điểm</button>
          </div>
        </div>
        <div class="card-body" style="padding:8px;">
          <div class="table-wrap">
            <table class="esports-table">
              <thead><tr><th>Hạng</th><th class="text-left">Tuyển thủ</th><th>Điểm</th><th>T1/T2</th><th>KQ</th></tr></thead>
              <tbody>${bodyRows}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }).join('');

  root.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:14px;">${cardsHtml}</div>`;
}

/* ==================== RENDER: INDIVIDUAL GROUP / FINALS VIEW ==================== */
function renderGroupView(root, rid, group) {
  const { rows, championPid, gamesCount, scoringComplete } = computeGroupStandings(group, rid);
  const { cellDupSet, dupWarnings } = detectGroupDuplicates(group, gamesCount);
  const r1Done = (rid === 1) ? isRound1OverallComplete() : false;

  let r1Map = null;
  if (rid === 1) {
    r1Map = {};
    computeRound1Overall().forEach(x => { r1Map[x.pid] = x; });
  }

  const isLocked = group.status === 'locked' || STATE.settings.pinLocked;
  const isFinals = rid === 4;
  const isCheckmate = isFinals && STATE.settings.finalsFormat === 'checkmate';

  let podiumHtml = '';
  if (isFinals && rows.length >= 3) {
    const anyPlayed = rows.some(r => r.played > 0);
    const p1 = rows[0], p2 = rows[1], p3 = rows[2];
    const renderPod = (r, pos, label) => `
      <div class="podium-card podium-${pos}">
        <div class="podium-label">${label}</div>
        <div class="podium-name" onclick="openSpotlight('${r.pid}')">${anyPlayed ? escHtml(getPlayerDisplayName(r.pid)) : 'Đang tranh tài'}</div>
        <div class="podium-pts">${r.points} ĐIỂM</div>
        <div class="podium-meta">Top 1: ${r.top1} | Top 2: ${r.top2} | Avg: ${r.played ? r.avgPlace.toFixed(2) : '-'}</div>
        ${r.isChampion ? `<div style="margin-top:8px;"><span class="badge badge-champ">CHECKMATE CHAMPION — VÁN ${r.championGameIdx + 1}</span></div>` : ''}
        ${!r.isChampion && r.inCheckmate ? `<div style="margin-top:8px;"><span class="badge badge-checkmate">ĐANG CHECKMATE</span></div>` : ''}
      </div>
    `;
    podiumHtml = `
      <div class="podium-grid">
        ${renderPod(p2, 2, 'HẠNG 2 — Á QUÂN')}
        ${renderPod(p1, 1, championPid ? 'VÔ ĐỊCH DAINAM GAMES 2026' : 'HẠNG 1 — TẠM DẪN ĐẦU')}
        ${renderPod(p3, 3, 'HẠNG 3 — QUÝ QUÂN')}
      </div>
    `;
  }

  const stBadgeCls = group.status === 'locked' ? 'badge-locked' : (group.status === 'pending' ? 'badge-pending' : 'badge-playing');
  const stLabel = group.status === 'locked' ? 'Đã khóa điểm' : (group.status === 'pending' ? 'Chờ xác nhận' : 'Đang thi đấu');

  let gameHeaders = '';
  for (let g = 0; g < gamesCount; g++) {
    gameHeaders += `
      <th>
        <div>Ván ${g + 1}</div>
        <button class="btn btn-xs btn-cyan" style="margin-top:4px;padding:1px 6px;font-size:10px;" onclick="openQuickEntryModal(${rid},'${group.id}',${g})">Nhập nhanh</button>
      </th>
    `;
  }

  const tbodyHtml = rows.map(r => {
    const p = STATE.players[r.pid];
    const ovEntry = r1Map ? r1Map[r.pid] : null;
    const scenario = ovEntry ? ovEntry.scenario : r.scenario;
    const seedBadge = rid === 2 && p.seedR1 ? `<span class="badge badge-group">S#${p.seedR1}</span>`
      : (rid === 3 && p.seedR2 ? `<span class="badge badge-group">S#${p.seedR2}</span>` : '');
    const ignTag = p.ign ? `<span class="player-ign-tag">${escHtml(p.ign)}</span>` : '';
    const penTag = r.penalty !== 0
      ? `<span class="penalty-pill" onclick="openPlayerEditModal('${r.pid}')">${r.penalty > 0 ? '+' : ''}${r.penalty}đ</span>` : '';

    let rowCls = '';
    let statusCell = '';
    const vSum = getPlayerViolationSummary(r.pid);
    const violTag = vSum.totalFine > 0
      ? `<span class="penalty-pill" onclick="navigateView('penalties')" title="Tiền cọc còn lại: ${formatVnd(vSum.depositRemaining)}">-${Math.round(vSum.totalFine / 1000)}k cọc</span>` : '';

    if (r.isDQ) {
      rowCls = 'row-elim';
      statusCell = '<span class="badge badge-elim">BỊ LOẠI (DQ)</span>';
    } else if (rid === 1) {
      if (r1Done) {
        const pass = ovEntry ? (!ovEntry.isDQ && ovEntry.overallRank <= 32) : true;
        rowCls = pass ? 'row-pass' : 'row-elim';
        statusCell = pass
          ? `<span class="badge badge-pass">TOP ${ovEntry.overallRank} | ĐI TIẾP</span>`
          : `<span class="badge badge-elim">#${ovEntry.overallRank} | LOẠI</span>`;
      } else {
        statusCell = r.played > 0
          ? `<span class="badge badge-playing">Đang đấu (${r.played}/${gamesCount})</span>`
          : '<span class="badge badge-neutral">Chờ kết quả</span>';
      }
    } else if (rid === 2 || rid === 3) {
      if (scoringComplete) {
        const pass = r.rank <= 4;
        rowCls = (pass ? 'row-pass' : 'row-elim') + (r.rank === 4 ? ' cutoff-divider' : '');
        statusCell = pass ? '<span class="badge badge-pass">ĐI TIẾP</span>' : '<span class="badge badge-elim">BỊ LOẠI</span>';
      } else {
        statusCell = r.played > 0
          ? `<span class="badge badge-playing">Đang đấu (${r.played}/${gamesCount})</span>`
          : '<span class="badge badge-neutral">Chờ kết quả</span>';
      }
    } else {
      if (r.isChampion) { rowCls = 'row-champion'; statusCell = '<span class="badge badge-champ">VÔ ĐỊCH</span>'; }
      else if (r.inCheckmate) { rowCls = 'row-checkmate'; statusCell = '<span class="badge badge-checkmate">CHECKMATE</span>'; }
      else if (scoringComplete && r.rank <= 3) { rowCls = 'row-pass'; statusCell = `<span class="badge badge-pass">TOP ${r.rank}</span>`; }
      else if (r.played > 0) { statusCell = `<span class="badge badge-group">Hạng ${r.rank}</span>`; }
      else { statusCell = '<span class="badge badge-neutral">Chờ kết quả</span>'; }
    }

    const rankCls = r.played > 0 ? (r.rank === 1 ? 'rank-1' : (r.rank === 2 ? 'rank-2' : (r.rank === 3 ? 'rank-3' : ''))) : '';
    const scenHtml = STATE.settings.showScenarios && scenario && r.played > 0
      ? `<span class="scenario-hint scen-${scenario.level}">${escHtml(scenario.text)}</span>` : '';
    const subNote = p.status === 'sub' ? `<span class="player-sub-note">Dự bị (thay ${escHtml(p.originalName)})</span>` : '';

    let gameCells = '';
    for (let g = 0; g < gamesCount; g++) {
      const val = r.scores[g];
      const isDup = cellDupSet.has(`${r.pid}:${g}`);
      const numVal = (val === null || val === undefined || val === '') ? null : Number(val);
      const selCls = isDup ? 'val-dup' : (numVal === 1 ? 'val-1' : (numVal >= 2 && numVal <= 4 ? 'val-top4' : (numVal === 0 ? 'val-0' : '')));

      let opts = `<option value="">-</option>`;
      for (let k = 1; k <= group.size; k++) opts += `<option value="${k}" ${numVal === k ? 'selected' : ''}>#${k}</option>`;
      opts += `<option value="0" ${numVal === 0 ? 'selected' : ''}>0 (DNS)</option>`;

      gameCells += `
        <td>
          <select class="score-select ${selCls}" data-game="${g}" data-pid="${r.pid}" ${isLocked ? 'disabled' : ''}
            onchange="onScoreChange(${rid},'${group.id}','${r.pid}',${g},this.value)"
            onkeydown="onScoreKeyDown(event,${rid},'${group.id}','${r.pid}',${g},${group.size})"
            title="Gõ phím số 1-${group.size} để nhập nhanh và tự nhảy dòng">
            ${opts}
          </select>
        </td>
      `;
    }

    const ckMeta = getCheckinMeta(p.status, p.subName);

    return `
      <tr class="${rowCls}">
        <td class="rank-cell ${rankCls}">#${r.rank}</td>
        <td class="text-left">
          <div class="player-cell">
            <div class="player-name-row">
              ${seedBadge}
              <button class="player-name-btn ${p.status === 'absent' || p.status === 'dq' ? 'player-absent' : ''}" onclick="openSpotlight('${r.pid}')">${escHtml(getPlayerDisplayName(r.pid))}</button>
              ${ignTag}
              ${violTag}
            </div>
            ${subNote}
            ${scenHtml}
          </div>
        </td>
        <td>
          <div style="display:inline-flex;align-items:center;gap:4px;">
            <select class="checkin-select ${ckMeta.selectCls}" ${STATE.settings.pinLocked ? 'disabled' : ''} onchange="quickCheckinChange('${r.pid}',this.value)">
              <option value="pending" ${p.status === 'pending' ? 'selected' : ''}>Chưa check-in</option>
              <option value="checked_in" ${p.status === 'checked_in' ? 'selected' : ''}>Đã check-in</option>
              <option value="late" ${p.status === 'late' ? 'selected' : ''}>Đến muộn</option>
              <option value="absent" ${p.status === 'absent' ? 'selected' : ''}>Vắng</option>
              <option value="sub" ${p.status === 'sub' ? 'selected' : ''}>Dự bị</option>
              ${p.status === 'dq' ? '<option value="dq" selected>Bị loại (DQ)</option>' : ''}
            </select>
            <button class="btn btn-xs btn-red" onclick="openViolationModal('${r.pid}')" title="Lập biên bản xử phạt / Trừ cọc">Phạt</button>
            <button class="btn btn-xs" onclick="openPlayerEditModal('${r.pid}')">Sửa</button>
          </div>
        </td>
        ${gameCells}
        <td class="pts-cell">${r.points}${penTag}</td>
        <td class="tb-cell">${r.top1}</td>
        <td class="tb-cell">${r.top2}</td>
        <td class="tb-cell">${r.lastPlace <= 8 ? '#' + r.lastPlace : (r.lastPlace === 98 ? '0' : '-')}</td>
        <td>${statusCell}</td>
      </tr>
    `;
  }).join('');

  // Per-game Match Proof Screenshots (Top 1 / End-game summary per game)
  let proofCardsHtml = '';
  for (let g = 0; g < gamesCount; g++) {
    const pr = group.proofs?.[g];
    const top1Name = getTop1PlayerForGame(group, g) || pr?.top1Name || '';
    const isPasteAct = activeProofPasteTarget &&
      activeProofPasteTarget.rid === rid &&
      activeProofPasteTarget.gid === group.id &&
      activeProofPasteTarget.gameIdx === g;

    proofCardsHtml += `
      <div class="proof-card ${isPasteAct ? 'proof-active-paste' : ''}" id="proofCard-${rid}-${group.id}-${g}"
        ondragover="event.preventDefault()" ondrop="handleProofDrop(event,${rid},'${group.id}',${g})">
        <div class="proof-card-head">
          <span>Ván ${g + 1}</span>
          ${pr ? `<span class="badge badge-pass">${pr.storage === 'drive' ? 'Google Drive' : 'Đã lưu ảnh'}</span>` : '<span class="badge badge-pending">Chưa có ảnh</span>'}
        </div>
        <div class="proof-thumb-area" onclick="${pr ? `openProofLightbox(${rid},'${group.id}',${g})` : `triggerProofFilePicker(${rid},'${group.id}',${g})`}">
          ${pr
            ? `<img src="${pr.dataUrl}" alt="Ảnh Top 1 Ván ${g + 1}">`
            : `<div class="proof-empty-text"><strong>Tải ảnh chụp màn hình Top 1</strong><br>Bấm chọn tệp, kéo thả ảnh vào đây<br>hoặc bấm "Dán Ctrl+V" bên dưới</div>`
          }
        </div>
        <div class="proof-meta">
          <div>Top 1: <strong style="color:var(--text);">${escHtml(top1Name || 'Chưa ghi nhận')}</strong></div>
          <div>${pr ? `Lưu lúc: <span style="font-family:var(--font-mono);">${escHtml(pr.ts)}</span>` : 'Chưa tải ảnh minh chứng'}</div>
          <div class="proof-actions">
            <input type="file" id="proofInput-${rid}-${group.id}-${g}" accept="image/*" style="display:none"
              onchange="if(this.files[0]) uploadMatchProof(${rid},'${group.id}',${g},this.files[0]); this.value='';">
            <button class="btn btn-xs btn-cyan" onclick="triggerProofFilePicker(${rid},'${group.id}',${g})">${pr ? 'Đổi ảnh' : 'Tải ảnh'}</button>
            <button class="btn btn-xs" onclick="setProofPasteTarget(${rid},'${group.id}',${g})">Dán Ctrl+V</button>
            ${pr ? `<button class="btn btn-xs btn-gold" onclick="openProofLightbox(${rid},'${group.id}',${g})">Xem</button>` : ''}
            ${pr ? `<button class="btn btn-xs btn-red" onclick="deleteMatchProof(${rid},'${group.id}',${g})">Xóa</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  const dupBannerHtml = dupWarnings.length ? `
    <div class="alert-banner alert-danger">
      <strong>PHÁT HIỆN TRÙNG THỨ HẠNG:</strong> ${dupWarnings.map(w => escHtml(w)).join(' | ')}
    </div>
  ` : '';

  const finalsNoteHtml = isFinals ? `
    <div class="alert-banner alert-gold">
      ${isCheckmate
        ? `<strong>Luật Checkmate ${STATE.settings.checkmateThreshold} điểm:</strong> Đạt từ ${STATE.settings.checkmateThreshold} điểm trở lên kích hoạt trạng thái CHECKMATE, sau đó giành thêm 1 Top 1 ở ván kế tiếp để VÔ ĐỊCH ngay lập tức.`
        : `<strong>Thể thức Cộng điểm cố định (${gamesCount} ván):</strong> Tuyển thủ có tổng điểm cao nhất sau ${gamesCount} ván (phân định bằng Tiebreaker Riot) sẽ VÔ ĐỊCH.`
      }
    </div>
  ` : '';

  root.innerHTML = `
    ${podiumHtml}
    <div class="card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">${escHtml(STATE.rounds[rid].name)} — ${escHtml(group.name)} (${group.size} VĐV)</h2>
          <span class="badge ${stBadgeCls}">${stLabel}</span>
          ${group.size === 7 ? `<span class="badge badge-group">Thang 7 người: ${STATE.settings.scale7 === '8-2' ? '8-2' : '7-1'}</span>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <select class="select-inline" ${STATE.settings.pinLocked ? 'disabled' : ''} onchange="setGroupStatus(${rid},'${group.id}',this.value)">
            <option value="playing" ${group.status === 'playing' ? 'selected' : ''}>Đang thi đấu</option>
            <option value="pending" ${group.status === 'pending' ? 'selected' : ''}>Chờ xác nhận</option>
            <option value="locked" ${group.status === 'locked' ? 'selected' : ''}>Đã khóa điểm</option>
          </select>
          <button class="btn btn-sm" onclick="openLedDirect('group',${rid},'${group.id}')">Chiếu bảng lên LED</button>
          <button class="btn btn-sm btn-emerald" onclick="openOcrModal('${rid}','${group.id}')">Quét OCR</button>
          <button class="btn btn-sm btn-cyan" onclick="exportCurrentLeaderboardPng()">Xuất PNG</button>
        </div>
      </div>

      <div class="card-body">
        <div class="room-bar">
          <div class="room-field">
            <label>Mã phòng</label>
            <input type="text" class="input-inline" style="width:155px;" value="${escHtml(group.roomId || '')}" oninput="updateRoomField(${rid},'${group.id}','roomId',this.value)">
          </div>
          <div class="room-field">
            <label>Mật khẩu</label>
            <input type="text" class="input-inline" style="width:100px;" value="${escHtml(group.roomPass || '')}" oninput="updateRoomField(${rid},'${group.id}','roomPass',this.value)">
          </div>
          <button class="btn btn-sm btn-gold" onclick="copyRoomAnnouncement(${rid},'${group.id}')">Copy tin nhắn Zalo/Discord</button>
          <div class="room-field" style="margin-left:auto;">
            <label>Trọng tài</label>
            <input type="text" class="input-inline" style="width:155px;font-family:inherit;" value="${escHtml(group.refereeName || '')}" placeholder="Họ tên trọng tài..." oninput="updateRoomField(${rid},'${group.id}','refereeName',this.value)">
          </div>
        </div>

        ${dupBannerHtml}
        ${finalsNoteHtml}

        <div class="table-wrap">
          <table class="esports-table">
            <thead>
              <tr>
                <th>Hạng</th>
                <th class="text-left">Tuyển thủ</th>
                <th>Check-in</th>
                ${gameHeaders}
                <th>Điểm</th>
                <th>T1</th>
                <th>T2</th>
                <th>Cuối</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>${tbodyHtml}</tbody>
          </table>
        </div>

        <!-- Per-Game Match Proof Screenshots (Replaces Signature Pad) -->
        <div class="proof-section">
          <div class="proof-header">
            <h3>ẢNH CHỤP MÀN HÌNH MINH CHỨNG TỪNG VÁN (ẢNH MÀN HÌNH PLAYER TOP 1 / TỔNG KẾT)</h3>
            <span style="font-size:11.5px;color:var(--text-muted);">Lưu riêng theo từng ván để truy xuất nhanh khi đối soát kết quả</span>
          </div>
          <div class="proof-grid">${proofCardsHtml}</div>
        </div>
      </div>
    </div>
  `;
}
