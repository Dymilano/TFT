    /* ==================== AI OCR / SCAN BẢNG TỔNG KẾT ==================== */
    let ocrImageDataUrl = null;
    let ocrTargetRound = 1;
    let ocrTargetGroupId = 'R1-A';
    let ocrAssigned = []; // array of pid or '' for rank 0..7

    function openOcrModal(rid = STATE.activeRound, gid = STATE.activeSubTab) {
      const selG = document.getElementById('ocrGroupSelect');
      let opts = '';
      let firstKey = '';
      [1, 2, 3, 4].forEach(r => {
        STATE.rounds[r].groups.forEach(g => {
          const key = `${r}|${g.id}`;
          if (!firstKey) firstKey = key;
          opts += `<option value="${key}">Vòng ${r} — ${escHtml(g.name)} (${g.size} VĐV)</option>`;
        });
      });
      selG.innerHTML = opts;
      const desired = `${rid}|${gid}`;
      selG.value = [...selG.options].some(o => o.value === desired) ? desired : firstKey;
      onOcrTargetChange();
      openModal('modalOcr');
    }

    function onOcrTargetChange() {
      const val = document.getElementById('ocrGroupSelect').value;
      if (!val) return;
      const [rStr, gid] = val.split('|');
      ocrTargetRound = Number(rStr);
      ocrTargetGroupId = gid;
      const group = findGroup(ocrTargetRound, ocrTargetGroupId);
      if (!group) return;

      const gCount = getGroupGameCount(ocrTargetRound);
      const selGame = document.getElementById('ocrGameSelect');
      // Auto-select first empty game
      let nextEmpty = 0;
      for (let i = 0; i < gCount; i++) {
        const anyFilled = group.playerIds.some(pid => group.scores[pid]?.[i] !== null && group.scores[pid]?.[i] !== undefined);
        if (!anyFilled) { nextEmpty = i; break; }
      }
      selGame.innerHTML = Array.from({ length: gCount }, (_, i) =>
        `<option value="${i}" ${i === nextEmpty ? 'selected' : ''}>Ván ${i + 1}</option>`
      ).join('');

      ocrAssigned = Array(group.size).fill('');
      renderOcrMappingUI();
    }

    function renderOcrMappingUI() {
      const group = findGroup(ocrTargetRound, ocrTargetGroupId);
      if (!group) return;

      const list = document.getElementById('ocrRankMappingList');
      list.innerHTML = Array.from({ length: group.size }, (_, idx) => {
        const chosenPid = ocrAssigned[idx] || '';
        const opts = `<option value="">— Chọn tuyển thủ Hạng ${idx + 1} —</option>` +
          group.playerIds.map(pid => {
            const usedElsewhere = ocrAssigned.some((p, i) => i !== idx && p === pid);
            return `<option value="${pid}" ${chosenPid === pid ? 'selected' : ''}>${escHtml(getPlayerDisplayName(pid))}${usedElsewhere ? ' (đã chọn)' : ''}</option>`;
          }).join('');
        return `
      <div class="ocr-rank-row">
        <span class="ocr-rank-badge ${idx === 0 ? 'r1' : ''}">#${idx + 1}</span>
        <select class="select-inline" style="flex:1;" onchange="setOcrSlot(${idx}, this.value)">${opts}</select>
        ${chosenPid ? `<button class="btn btn-xs btn-red" onclick="setOcrSlot(${idx}, '')">Xóa</button>` : ''}
      </div>
    `;
      }).join('');

      const remaining = group.playerIds.filter(pid => !ocrAssigned.includes(pid));
      const chips = document.getElementById('ocrQuickPickChips');
      chips.innerHTML = remaining.length
        ? remaining.map(pid => `<button class="btn btn-xs btn-cyan" onclick="quickPickOcrPlayer('${pid}')">+ ${escHtml(getPlayerDisplayName(pid))}</button>`).join('')
        : `<span style="font-size:12px;color:var(--emerald);font-weight:700;">Đã gán đủ ${group.size} tuyển thủ.</span>`;
    }

    function setOcrSlot(idx, pid) {
      if (pid) {
        // Remove pid from any other slot to prevent duplicates
        ocrAssigned = ocrAssigned.map((p, i) => (i !== idx && p === pid) ? '' : p);
      }
      ocrAssigned[idx] = pid;
      renderOcrMappingUI();
    }

    function quickPickOcrPlayer(pid) {
      const emptyIdx = ocrAssigned.findIndex(x => !x);
      if (emptyIdx === -1) return;
      ocrAssigned[emptyIdx] = pid;
      renderOcrMappingUI();
    }

    function clearOcrMapping() {
      ocrAssigned = ocrAssigned.map(() => '');
      renderOcrMappingUI();
    }

    function handleOcrFile(file) {
      if (!file || !file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = e => {
        ocrImageDataUrl = e.target.result;
        const img = document.getElementById('ocrPreviewImg');
        img.src = ocrImageDataUrl;
        img.style.display = 'block';
        document.getElementById('ocrPlaceholder').style.display = 'none';
        document.getElementById('ocrStatusText').textContent = 'Đã nạp ảnh! Bấm "Quét AI OCR" hoặc bấm nhanh tên VĐV ở cột phải.';
      };
      reader.readAsDataURL(file);
    }

    // Fuzzy string matching (Levenshtein + Token Overlap)
    function levenshtein(a, b) {
      const m = a.length, n = b.length;
      const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
      for (let i = 0; i <= m; i++) dp[i][0] = i;
      for (let j = 0; j <= n; j++) dp[0][j] = j;
      for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
        }
      }
      return dp[m][n];
    }

    function nameMatchScore(lineNorm, playerNorm) {
      if (!lineNorm || !playerNorm) return 0;
      if (lineNorm.includes(playerNorm)) return 1.0;
      const pTokens = playerNorm.split(' ').filter(Boolean);
      const lTokens = lineNorm.split(' ').filter(Boolean);
      let tokenHits = 0;
      for (const pt of pTokens) {
        if (pt.length < 2) continue;
        let best = 0;
        for (const lt of lTokens) {
          if (lt === pt) { best = 1; break; }
          if (lt.includes(pt) || pt.includes(lt)) best = Math.max(best, 0.8);
          else {
            const d = levenshtein(lt, pt);
            const sim = 1 - d / Math.max(lt.length, pt.length);
            if (sim >= 0.65) best = Math.max(best, sim);
          }
        }
        tokenHits += best;
      }
      const tokenRatio = tokenHits / Math.max(1, pTokens.length);
      const fullDist = 1 - levenshtein(lineNorm, playerNorm) / Math.max(lineNorm.length, playerNorm.length);
      return Math.max(tokenRatio, fullDist);
    }

    function matchOcrTextToRanks() {
      const raw = document.getElementById('ocrRawText').value;
      const group = findGroup(ocrTargetRound, ocrTargetGroupId);
      if (!group) return;
      const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(l => l.length >= 2);
      if (!lines.length) {
        showToast('Chưa có văn bản để khớp tên!', 'warn');
        return;
      }

      const used = new Set();
      const matchedOrdered = [];

      lines.forEach(line => {
        const lNorm = normalizeVN(line);
        let bestPid = null;
        let bestScore = 0.34;
        group.playerIds.forEach(pid => {
          if (used.has(pid)) return;
          const pNorm = normalizeVN(getPlayerDisplayName(pid));
          const pOrigNorm = normalizeVN(STATE.players[pid].originalName);
          const pIgnNorm = normalizeVN(STATE.players[pid].ign || '');
          const sc = Math.max(
            nameMatchScore(lNorm, pNorm),
            nameMatchScore(lNorm, pOrigNorm),
            pIgnNorm ? nameMatchScore(lNorm, pIgnNorm) : 0
          );
          if (sc > bestScore) {
            bestScore = sc;
            bestPid = pid;
          }
        });
        if (bestPid) {
          used.add(bestPid);
          matchedOrdered.push(bestPid);
        }
      });

      ocrAssigned = Array(group.size).fill('');
      matchedOrdered.slice(0, group.size).forEach((pid, i) => { ocrAssigned[i] = pid; });
      renderOcrMappingUI();
      showToast(`Đã tự động khớp ${matchedOrdered.length}/${group.size} tuyển thủ!`, matchedOrdered.length ? 'success' : 'warn');
    }

    function loadTesseractCdn() {
      return new Promise((resolve, reject) => {
        if (window.Tesseract) return resolve(window.Tesseract);
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
        s.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error('Tesseract unavailable'));
        s.onerror = () => reject(new Error('Không thể tải Tesseract.js (có thể đang Offline)'));
        document.head.appendChild(s);
      });
    }

    async function runOcrScan() {
      if (!ocrImageDataUrl) {
        showToast('Hãy dán ảnh (Ctrl+V) hoặc tải ảnh chụp bảng tổng kết trước!', 'warn');
        return;
      }
      const statusEl = document.getElementById('ocrStatusText');
      const btn = document.getElementById('btnRunTesseract');
      btn.disabled = true;
      statusEl.textContent = 'Đang khởi chạy OCR nhận diện văn bản...';
      try {
        const Tesseract = await loadTesseractCdn();
        statusEl.textContent = 'Đang quét chữ từ ảnh chụp bảng tổng kết...';
        const res = await Tesseract.recognize(ocrImageDataUrl, 'vie+eng', {
          logger: m => {
            if (m.status === 'recognizing text') {
              statusEl.textContent = `Đang nhận diện: ${Math.round((m.progress || 0) * 100)}%`;
            }
          }
        });
        const text = res?.data?.text || '';
        document.getElementById('ocrRawText').value = text.trim();
        statusEl.textContent = 'Quét hoàn tất. Đang tự động khớp tên tuyển thủ...';
        matchOcrTextToRanks();
      } catch (err) {
        statusEl.textContent = 'Chế độ Offline: Không tải được Tesseract CDN. Hãy dán text hoặc bấm chọn nhanh tên VĐV ở cột phải.';
        showToast('Đang Offline — hãy nhìn ảnh và bấm chọn nhanh Top 1 đến Top 8 bên phải.', 'warn');
      } finally {
        btn.disabled = false;
      }
    }

    async function applyOcrToScores() {
      if (!requirePinUnlocked()) return;
      const group = findGroup(ocrTargetRound, ocrTargetGroupId);
      if (!group) return;
      if (group.status === 'locked') {
        showToast('Bảng này đang khóa điểm. Hãy mở khóa trước khi ghi điểm.', 'warn');
        return;
      }
      const gameIdx = Number(document.getElementById('ocrGameSelect').value);
      const filledCount = ocrAssigned.filter(Boolean).length;
      if (!filledCount) {
        showToast('Chưa có thứ hạng nào được gán.', 'warn');
        return;
      }

      pushUndoSnapshot();
      ensureGroupScoreLengths(group, getGroupGameCount(ocrTargetRound));
      ocrAssigned.forEach((pid, rankIdx) => {
        if (pid) group.scores[pid][gameIdx] = rankIdx + 1;
      });
      if (ocrImageDataUrl) {
        try {
          const compressed = await compressImageFile(ocrImageDataUrl, 1280, 0.8);
          if (!group.proofs) group.proofs = {};
          const top1Name = getTop1PlayerForGame(group, gameIdx);
          let finalUrl = compressed, driveUrl = null, fileId = null, storage = 'local';
          if (typeof getDriveScriptUrl === 'function' && getDriveScriptUrl()) {
            const safeTop1 = top1Name ? '_' + normalizeVN(top1Name).replace(/\s+/g, '-') : '';
            const prefix = `V${ocrTargetRound}_${group.id}_Van${gameIdx + 1}`;
            const up = await uploadImageToDrive({
              category: 'proofs',
              fileName: `${prefix}${safeTop1}.jpg`,
              replacePrefix: prefix,
              dataUrl: compressed
            });
            if (up && up.imageUrl) {
              finalUrl = up.imageUrl; driveUrl = up.driveUrl; fileId = up.fileId; storage = 'drive';
            }
          }
          group.proofs[gameIdx] = {
            dataUrl: finalUrl,
            driveUrl,
            fileId,
            storage,
            ts: nowTimeStr(),
            top1Name,
            note: 'Lưu tự động từ ảnh OCR'
          };
        } catch (e) {}
      }
      addAudit('OCR', `Áp dụng OCR cho V${ocrTargetRound} ${group.name} | Ván ${gameIdx + 1} (${filledCount}/${group.size} VĐV)`);
      saveState();
      closeModal('modalOcr');
      STATE.activeView = 'round';
      STATE.activeRound = ocrTargetRound;
      STATE.activeSubTab = ocrTargetGroupId;
      renderAll();
      showToast(`Đã điền điểm & lưu ảnh minh chứng Ván ${gameIdx + 1} (${group.name}).`, 'success');
    }

    /* ==================== TACTICAL WHITEBOARD ==================== */
    function openTacticalModal() {
      openModal('modalTactical');
      setTimeout(initTacticalCanvas, 40);
    }

    function initTacticalCanvas() {
      const canvas = document.getElementById('tacticalCanvas');
      if (!canvas) return;
      const wrap = canvas.parentElement;
      const rect = wrap.getBoundingClientRect();
      canvas.width = Math.max(600, Math.floor(rect.width));
      canvas.height = Math.max(420, Math.floor(rect.height));

      redrawTacticalBg();
      if (STATE.tacticalBoard) {
        const img = new Image();
        img.onload = () => {
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        };
        img.src = STATE.tacticalBoard;
      }

      const ctx = canvas.getContext('2d');
      let curStroke = null;
      const getPos = e => {
        const r = canvas.getBoundingClientRect();
        return {
          x: (e.clientX - r.left) * (canvas.width / r.width),
          y: (e.clientY - r.top) * (canvas.height / r.height)
        };
      };

      canvas.onpointerdown = e => {
        boardDrawing = true;
        canvas.setPointerCapture(e.pointerId);
        const pt = getPos(e);
        const size = Number(document.getElementById('boardSize').value) || 4;
        curStroke = { color: boardEraser ? '#040915' : boardColor, size: boardEraser ? size * 3 : size, pts: [pt] };
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = curStroke.color;
        ctx.lineWidth = curStroke.size;
      };
      canvas.onpointermove = e => {
        if (!boardDrawing || !curStroke) return;
        const pt = getPos(e);
        curStroke.pts.push(pt);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
      };
      canvas.onpointerup = () => {
        if (boardDrawing && curStroke) {
          boardStrokes.push(curStroke);
          curStroke = null;
        }
        boardDrawing = false;
      };
    }

    function redrawTacticalBg() {
      const canvas = document.getElementById('tacticalCanvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#040915';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (document.getElementById('chkBoardHex')?.checked) {
        // Draw 4x7 TFT Hex Grid!
        const rows = 4, cols = 7;
        const hexR = Math.min(canvas.width / 17.5, canvas.height / 10.5);
        const dx = hexR * Math.sqrt(3);
        const dy = hexR * 1.5;
        const startX = (canvas.width - (cols - 0.5) * dx) / 2;
        const startY = (canvas.height - (rows - 1) * dy) / 2;

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 1.4;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cx = startX + c * dx + (r % 2 === 1 ? dx / 2 : 0);
            const cy = startY + r * dy;
            ctx.beginPath();
            for (let k = 0; k < 6; k++) {
              const ang = (Math.PI / 180) * (60 * k - 30);
              const px = cx + hexR * Math.cos(ang);
              const py = cy + hexR * Math.sin(ang);
              if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
          }
        }
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
        ctx.font = 'bold 12px Segoe UI, sans-serif';
        ctx.fillText('BÀN CỜ TFT (4×7) — DAINAM GAMES 2026', 16, 24);
      }

      // Re-replay current session strokes
      boardStrokes.forEach(s => {
        ctx.beginPath();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size;
        s.pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
        ctx.stroke();
      });
    }

    function setBoardColor(col, btn) {
      boardColor = col;
      boardEraser = false;
      document.querySelectorAll('.color-swatch').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('btnBoardEraser').classList.remove('btn-cyan');
    }

    function toggleBoardEraser() {
      boardEraser = !boardEraser;
      document.getElementById('btnBoardEraser').classList.toggle('btn-cyan', boardEraser);
    }

    function undoTacticalStroke() {
      boardStrokes.pop();
      redrawTacticalBg();
    }

    function clearTacticalBoard() {
      boardStrokes = [];
      STATE.tacticalBoard = null;
      redrawTacticalBg();
      saveState();
    }

    function saveTacticalBoard() {
      const canvas = document.getElementById('tacticalCanvas');
      if (!canvas) return;
      STATE.tacticalBoard = canvas.toDataURL('image/png');
      saveState();
      showToast('Đã lưu bảng vẽ chiến thuật!', 'success');
    }

    function downloadTacticalPng() {
      const canvas = document.getElementById('tacticalCanvas');
      if (!canvas) return;
      const a = document.createElement('a');
      a.download = `BangChienThuat_TFT_DAINAM2026.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    }


    /* ==================== AUDIT LOG MODAL ==================== */
    function openAuditModal() {
      renderAuditModal();
      openModal('modalAudit');
    }

    function renderAuditModal() {
      const q = normalizeVN(document.getElementById('auditFilterInput')?.value || '');
      const list = document.getElementById('auditLogList');
      const filtered = STATE.auditLog.filter(item => {
        if (!q) return true;
        return normalizeVN(item.summary + ' ' + item.type + ' ' + item.ts).includes(q);
      });
      if (!filtered.length) {
        list.innerHTML = `<div style="padding:20px;text-align:center;color:var(--text-muted);">Không có bản ghi nào phù hợp.</div>`;
        return;
      }
      list.innerHTML = filtered.map(item => `
    <div class="audit-row">
      <span class="audit-ts">${escHtml(item.ts)}</span>
      <span class="badge badge-group" style="justify-content:center;">${escHtml(item.type)}</span>
      <span style="color:var(--text);">${escHtml(item.summary)}</span>
    </div>
  `).join('');
    }

    function exportAuditCsv() {
      const rows = [['Thời gian', 'Loại', 'Nội dung chi tiết']];
      STATE.auditLog.forEach(a => rows.push([a.ts, a.type, a.summary]));
      const csv = '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `AuditLog_DAINAM_GAMES_2026.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    }

    /* ==================== SETTINGS & DEMO / RESET ==================== */
    function openSettingsModal() {
      document.getElementById('setScale7').value = STATE.settings.scale7 || '8-2';
      const pinEl = document.getElementById('setPinCode');
      if (pinEl) pinEl.value = STATE.settings.pinCode || 'dnutft2026';
      const drvEl = document.getElementById('setDriveScriptUrl');
      if (drvEl) drvEl.value = STATE.settings.driveScriptUrl || DEFAULT_DRIVE_SCRIPT_URL || '';
      openModal('modalSettings');
    }

    function updateDriveScriptUrl(val) {
      if (!requirePinUnlocked()) { openSettingsModal(); return; }
      STATE.settings.driveScriptUrl = (val || '').trim();
      addAudit('CONFIG', STATE.settings.driveScriptUrl ? 'Cấu hình liên kết lưu trữ Google Drive.' : 'Gỡ liên kết Google Drive.');
      saveState();
      renderAll();
      showToast(STATE.settings.driveScriptUrl ? 'Đã lưu URL Google Apps Script. Hãy bấm "Kiểm tra kết nối".' : 'Đã xóa URL Google Drive.', 'success');
    }

    function changeScale7(val) {
      pushUndoSnapshot();
      STATE.settings.scale7 = val;
      addAudit('CONFIG', `Đổi thang điểm bảng 7 người → ${val === '8-2' ? '8-7-6-5-4-3-2' : '7-6-5-4-3-2-1'}`);
      saveState();
      renderAll();
      showToast('Đã cập nhật thang điểm bảng 7 người.', 'success');
    }

    function loadSampleScores(gamesToFill) {
      if (!requirePinUnlocked()) return;
      pushUndoSnapshot();
      STATE.rounds[1].groups.forEach(group => {
        group.status = gamesToFill === 4 ? 'pending' : 'playing';
        ensureGroupScoreLengths(group, 4);
        for (let g = 0; g < 4; g++) {
          if (g < gamesToFill) {
            const ranks = Array.from({ length: group.size }, (_, i) => i + 1);
            // Fisher-Yates shuffle
            for (let i = ranks.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
            }
            group.playerIds.forEach((pid, idx) => { group.scores[pid][g] = ranks[idx]; });
          } else {
            group.playerIds.forEach(pid => { group.scores[pid][g] = null; });
          }
        }
      });
      STATE.activeView = 'round';
      STATE.activeRound = 1;
      STATE.activeSubTab = 'overall';
      addAudit('DEMO', `Nạp dữ liệu điểm mẫu hợp lệ cho ${gamesToFill}/4 ván Vòng 1.`);
      saveState();
      closeModal('modalSettings');
      renderAll();
      showToast(`Đã nạp điểm mẫu ${gamesToFill}/4 ván Vòng 1!`, 'success');
    }

    function resetFullTournament() {
      if (!requirePinUnlocked()) return;
      if (!confirm('CẢNH BÁO: Thao tác này sẽ xóa toàn bộ điểm số, vòng 2-3-4, chữ ký và nạp lại danh sách gốc 37 VĐV. Bạn có chắc chắn?')) return;
      pushUndoSnapshot();
      STATE = createInitialState();
      saveState();
      closeModal('modalSettings');
      renderAll();
      showToast('Đã khôi phục giải đấu về trạng thái ban đầu (37 VĐV)!', 'warn');
    }

