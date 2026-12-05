    /* ==================== PURE-JS ISO/IEC 18004 QR CODE ENGINE ==================== */
    /* Genuine scannable QR Code generator (Byte mode, ECC Level L, Versions 1..10) */
    const QREngine = (() => {
      const EXP = new Uint8Array(512);
      const LOG = new Uint8Array(256);
      let x = 1;
      for (let i = 0; i < 255; i++) {
        EXP[i] = x;
        LOG[x] = i;
        x <<= 1;
        if (x & 0x100) x ^= 0x11d;
      }
      for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

      function gfMul(a, b) {
        return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
      }

      function rsGenPoly(ecLen) {
        let poly = [1];
        for (let i = 0; i < ecLen; i++) {
          const next = new Array(poly.length + 1).fill(0);
          for (let j = 0; j < poly.length; j++) {
            next[j] ^= poly[j];
            next[j + 1] ^= gfMul(poly[j], EXP[i]);
          }
          poly = next;
        }
        return poly;
      }

      function rsCompute(data, ecLen) {
        const gen = rsGenPoly(ecLen);
        const res = new Array(ecLen).fill(0);
        for (let i = 0; i < data.length; i++) {
          const factor = data[i] ^ res[0];
          res.shift();
          res.push(0);
          if (factor !== 0) {
            for (let j = 0; j < ecLen; j++) {
              res[j] ^= gfMul(gen[j + 1], factor);
            }
          }
        }
        return res;
      }

      // Version specs for ECC Level L (versions 1..10): [totalCodewords, ecPerBlock, blocksG1, dataPerBlockG1, blocksG2, dataPerBlockG2, alignCoords]
      const SPECS = {
        1: [26, 7, 1, 19, 0, 0, []],
        2: [44, 10, 1, 34, 0, 0, [6, 18]],
        3: [70, 15, 1, 55, 0, 0, [6, 22]],
        4: [100, 20, 1, 80, 0, 0, [6, 26]],
        5: [134, 26, 1, 108, 0, 0, [6, 30]],
        6: [172, 18, 2, 68, 0, 0, [6, 34]],
        7: [196, 20, 2, 78, 0, 0, [6, 22, 38]],
        8: [242, 24, 2, 97, 0, 0, [6, 24, 42]],
        9: [292, 30, 2, 116, 0, 0, [6, 26, 46]],
        10: [346, 18, 2, 68, 2, 69, [6, 28, 50]]
      };

      function encode(text) {
        const utf8 = Array.from(new TextEncoder().encode(text));
        // Choose smallest version 1..10 that fits byte mode
        let ver = 1;
        for (ver = 1; ver <= 10; ver++) {
          const sp = SPECS[ver];
          const dataCap = sp[2] * sp[3] + sp[4] * sp[5];
          const countBits = ver <= 9 ? 8 : 16;
          const neededBytes = Math.ceil((4 + countBits + utf8.length * 8) / 8);
          if (neededBytes <= dataCap) break;
        }
        if (ver > 10) {
          ver = 10;
          utf8.length = 271;
        }

        const sp = SPECS[ver];
        const [totalCW, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, align] = sp;
        const dataCap = g1Blocks * g1Data + g2Blocks * g2Data;

        // Build bit stream: Mode 0100 (Byte) + Length + Data + Terminator + Pad
        const bits = [];
        const pushBits = (val, len) => {
          for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
        };
        pushBits(0b0100, 4);
        pushBits(utf8.length, ver <= 9 ? 8 : 16);
        utf8.forEach(b => pushBits(b, 8));
        const maxBits = dataCap * 8;
        const term = Math.min(4, maxBits - bits.length);
        for (let i = 0; i < term; i++) bits.push(0);
        while (bits.length % 8 !== 0) bits.push(0);

        const dataBytes = [];
        for (let i = 0; i < bits.length; i += 8) {
          let b = 0;
          for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
          dataBytes.push(b);
        }
        const pads = [0xec, 0x11];
        let pIdx = 0;
        while (dataBytes.length < dataCap) {
          dataBytes.push(pads[pIdx % 2]);
          pIdx++;
        }

        // Split into blocks & compute RS EC
        const dataBlocks = [];
        const ecBlocks = [];
        let offset = 0;
        for (let i = 0; i < g1Blocks; i++) {
          const blk = dataBytes.slice(offset, offset + g1Data);
          offset += g1Data;
          dataBlocks.push(blk);
          ecBlocks.push(rsCompute(blk, ecPerBlock));
        }
        for (let i = 0; i < g2Blocks; i++) {
          const blk = dataBytes.slice(offset, offset + g2Data);
          offset += g2Data;
          dataBlocks.push(blk);
          ecBlocks.push(rsCompute(blk, ecPerBlock));
        }

        // Interleave
        const finalBytes = [];
        const maxDataLen = Math.max(g1Data, g2Data);
        for (let i = 0; i < maxDataLen; i++) {
          for (const blk of dataBlocks) if (i < blk.length) finalBytes.push(blk[i]);
        }
        for (let i = 0; i < ecPerBlock; i++) {
          for (const blk of ecBlocks) finalBytes.push(blk[i]);
        }

        // Build matrix
        const size = ver * 4 + 17;
        const mat = Array.from({ length: size }, () => new Int8Array(size)); // 0=empty, 1=black, -1=white
        const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

        const setFunc = (r, c, dark) => {
          if (r < 0 || c < 0 || r >= size || c >= size) return;
          mat[r][c] = dark ? 1 : -1;
          isFunc[r][c] = 1;
        };

        // Finder patterns + separators
        const drawFinder = (r0, c0) => {
          for (let dr = -1; dr <= 7; dr++) {
            for (let dc = -1; dc <= 7; dc++) {
              const r = r0 + dr, c = c0 + dc;
              if (r < 0 || c < 0 || r >= size || c >= size) continue;
              const dark = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
                (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
              setFunc(r, c, dark);
            }
          }
        };
        drawFinder(0, 0);
        drawFinder(0, size - 7);
        drawFinder(size - 7, 0);

        // Alignment patterns
        for (let i = 0; i < align.length; i++) {
          for (let j = 0; j < align.length; j++) {
            const ar = align[i], ac = align[j];
            if (isFunc[ar][ac]) continue;
            for (let dr = -2; dr <= 2; dr++) {
              for (let dc = -2; dc <= 2; dc++) {
                const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
                setFunc(ar + dr, ac + dc, dark);
              }
            }
          }
        }

        // Timing patterns
        for (let i = 8; i < size - 8; i++) {
          if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
          if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
        }

        // Dark module + reserve format areas
        setFunc(size - 8, 8, true);
        for (let i = 0; i < 9; i++) {
          if (!isFunc[8][i]) isFunc[8][i] = 1;
          if (!isFunc[i][8]) isFunc[i][8] = 1;
        }
        for (let i = 0; i < 8; i++) {
          isFunc[8][size - 1 - i] = 1;
          isFunc[size - 1 - i][8] = 1;
        }

        // Version info for ver >= 7
        if (ver >= 7) {
          let rem = ver;
          for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
          const vBits = (ver << 12) | rem;
          for (let i = 0; i < 18; i++) {
            const dark = ((vBits >>> i) & 1) === 1;
            const a = size - 11 + (i % 3);
            const b = Math.floor(i / 3);
            setFunc(a, b, dark);
            setFunc(b, a, dark);
          }
        }

        // Place data bits in zigzag
        let bitIdx = 0;
        const totalBits = finalBytes.length * 8;
        for (let right = size - 1; right >= 1; right -= 2) {
          if (right === 6) right = 5;
          for (let vert = 0; vert < size; vert++) {
            for (let j = 0; j < 2; j++) {
              const c = right - j;
              const upward = (((right + 1) & 2) === 0);
              const r = upward ? (size - 1 - vert) : vert;
              if (!isFunc[r][c]) {
                let dark = false;
                if (bitIdx < totalBits) {
                  dark = ((finalBytes[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1;
                }
                mat[r][c] = dark ? 1 : -1;
                bitIdx++;
              }
            }
          }
        }

        // Apply Mask 0 ((r + c) % 2 === 0) — choose best of 0..7 via simple balance penalty
        const maskFns = [
          (r, c) => (r + c) % 2 === 0,
          (r, c) => r % 2 === 0,
          (r, c) => c % 3 === 0,
          (r, c) => (r + c) % 3 === 0,
          (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
          (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
          (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0,
          (r, c) => (((r + c) % 2 + (r * c) % 3) % 2) === 0
        ];

        let bestMask = 0;
        let bestScore = Infinity;
        let bestMat = null;

        for (let m = 0; m < 8; m++) {
          const test = mat.map(row => new Int8Array(row));
          let darkCount = 0;
          for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
              if (!isFunc[r][c] && maskFns[m](r, c)) test[r][c] = -test[r][c];
              if (test[r][c] === 1) darkCount++;
            }
          }
          // Write format info for ECC Level L (01) + mask m
          const data5 = (0b01 << 3) | m;
          let rem = data5;
          for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
          const fmtBits = ((data5 << 10) | rem) ^ 0x5412;

          const setFmt = (r, c, idx) => { test[r][c] = ((fmtBits >>> idx) & 1) ? 1 : -1; };
          for (let i = 0; i <= 5; i++) setFmt(8, i, 14 - i);
          setFmt(8, 7, 8);
          setFmt(8, 8, 7);
          setFmt(7, 8, 6);
          for (let i = 0; i <= 5; i++) setFmt(5 - i, 8, 5 - i);
          for (let i = 0; i < 8; i++) setFmt(8, size - 1 - i, i);
          for (let i = 0; i < 7; i++) setFmt(size - 1 - i, 8, 14 - i);

          // Penalty: adjacent runs + balance
          let pen = Math.abs(darkCount * 20 / (size * size) - 10) * 10;
          for (let r = 0; r < size; r++) {
            let run = 1;
            for (let c = 1; c < size; c++) {
              if (test[r][c] === test[r][c - 1]) { run++; if (run === 5) pen += 3; else if (run > 5) pen += 1; }
              else run = 1;
            }
          }
          for (let c = 0; c < size; c++) {
            let run = 1;
            for (let r = 1; r < size; r++) {
              if (test[r][c] === test[r - 1][c]) { run++; if (run === 5) pen += 3; else if (run > 5) pen += 1; }
              else run = 1;
            }
          }
          if (pen < bestScore) { bestScore = pen; bestMask = m; bestMat = test; }
        }

        return { size, matrix: bestMat };
      }

      return { encode };
    })();

    function drawQrToCanvas(canvas, text) {
      if (!canvas) return;
      const { size, matrix } = QREngine.encode(text || 'DAINAM GAMES 2026');
      const ctx = canvas.getContext('2d');
      const quiet = 2;
      const total = size + quiet * 2;
      const scale = Math.floor(Math.min(canvas.width, canvas.height) / total);
      const drawW = scale * total;
      const offsetX = Math.floor((canvas.width - drawW) / 2);
      const offsetY = Math.floor((canvas.height - drawW) / 2);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#060d1f';
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (matrix[r][c] === 1) {
            ctx.fillRect(offsetX + (c + quiet) * scale, offsetY + (r + quiet) * scale, scale, scale);
          }
        }
      }
    }

    function buildQrPayload() {
      const mode = STATE.settings.qrMode || 'auto_text';
      if (mode === 'custom_url' && STATE.settings.qrCustomUrl?.trim()) {
        return STATE.settings.qrCustomUrl.trim();
      }
      if (mode === 'player_portal') {
        return getPageUrl('player');
      }
      const { title, rows } = getActiveStandingsForBroadcast();
      if (mode === 'public_link') {
        const compact = rows.slice(0, 8).map((r, i) => `${i + 1}.${getPlayerDisplayName(r.pid)}:${r.points}`).join('|');
        const base = window.location.href.split('#')[0];
        const encoded = encodeURIComponent(`${title}|${compact}`);
        return `${base}#public=${encoded}`.slice(0, 260);
      }
      // auto_text: scannable offline plain-text top standings!
      const lines = [`DAINAM GAMES 2026 - ${title}`];
      rows.slice(0, 8).forEach((r, i) => {
        lines.push(`${i + 1}. ${getPlayerDisplayName(r.pid)} (${r.points}d)`);
      });
      return lines.join('\n').slice(0, 250);
    }

    /* ==================== QR & EXPORT MODAL ==================== */
    function openQrExportModal() {
      document.getElementById('qrModeSelect').value = STATE.settings.qrMode || 'auto_text';
      document.getElementById('qrCustomUrlInput').value = STATE.settings.qrCustomUrl || '';
      document.getElementById('qrCustomUrlInput').style.display = STATE.settings.qrMode === 'custom_url' ? 'block' : 'none';
      refreshQrModal();
      openModal('modalQrExport');
    }

    function updateQrSettings() {
      STATE.settings.qrMode = document.getElementById('qrModeSelect').value;
      STATE.settings.qrCustomUrl = document.getElementById('qrCustomUrlInput').value;
      document.getElementById('qrCustomUrlInput').style.display = STATE.settings.qrMode === 'custom_url' ? 'block' : 'none';
      saveState();
      refreshQrModal();
    }

    function refreshQrModal() {
      const payload = buildQrPayload();
      drawQrToCanvas(document.getElementById('modalQrCanvas'), payload);
      document.getElementById('qrContentPreview').textContent = payload;
    }

    function downloadQrPng() {
      const c = document.getElementById('modalQrCanvas');
      const a = document.createElement('a');
      a.download = `QR_BXH_DAINAM_GAMES_2026.png`;
      a.href = c.toDataURL('image/png');
      a.click();
    }

    function copyQrPayload() {
      const text = buildQrPayload();
      navigator.clipboard?.writeText(text).then(() => showToast('Đã sao chép nội dung mã QR!', 'success'));
    }

    /* ==================== BROADCAST PNG LEADERBOARD EXPORTER (CANVAS 2D) ==================== */
    function drawPosterBackground(ctx, W, H, subtitle) {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#071430');
      grad.addColorStop(0.5, '#0b1e46');
      grad.addColorStop(1, '#040a1a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Accent glows
      const glow1 = ctx.createRadialGradient(W * 0.5, 40, 20, W * 0.5, 40, 620);
      glow1.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
      glow1.addColorStop(1, 'transparent');
      ctx.fillStyle = glow1;
      ctx.fillRect(0, 0, W, H);

      // Header bar
      ctx.fillStyle = 'rgba(6, 13, 31, 0.72)';
      ctx.fillRect(0, 0, W, 148);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(0, 146, W, 4);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#38bdf8';
      ctx.font = '800 22px Segoe UI, Arial, sans-serif';
      ctx.fillText('GIẢI ESPORTS TFT MOBILE • DNU ESPORTS CLUB', W / 2, 46);

      ctx.fillStyle = '#fbbf24';
      ctx.font = '900 46px Segoe UI, Arial, sans-serif';
      ctx.fillText('DAINAM GAMES 2026', W / 2, 96);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px Segoe UI, Arial, sans-serif';
      ctx.fillText(subtitle.toUpperCase(), W / 2, 132);

      // Footer
      ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
      ctx.font = '600 17px Segoe UI, Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`Cập nhật: ${nowTimeStr()} • Quy tắc Tiebreaker chuẩn Riot Games`, 56, H - 26);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('ĐẠI HỌC ĐẠI NAM • DNU ESPORTS CLUB (DEC)', W - 56, H - 26);
    }

    function exportRound1OverallPng() {
      const all = computeRound1Overall();
      const W = 1920, H = 1080;
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      drawPosterBackground(ctx, W, H, 'BẢNG XẾP HẠNG TỔNG VÒNG 1 — 37 TUYỂN THỦ (TOP 32 ĐI TIẾP)');

      // Split 37 players into 2 clean columns (1..19 left, 20..37 right)
      const colW = 876;
      const startY = 178;
      const rowH = 42;

      const drawCol = (list, x0) => {
        // Header
        ctx.fillStyle = '#081736';
        ctx.fillRect(x0, startY, colW, 38);
        ctx.strokeStyle = 'rgba(56,189,248,0.45)';
        ctx.strokeRect(x0, startY, colW, 38);
        ctx.fillStyle = '#38bdf8';
        ctx.font = '800 16px Segoe UI, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('#', x0 + 16, startY + 25);
        ctx.fillText('TUYỂN THỦ', x0 + 72, startY + 25);
        ctx.fillText('BẢNG', x0 + 440, startY + 25);
        ctx.textAlign = 'center';
        ctx.fillText('ĐIỂM', x0 + 575, startY + 25);
        ctx.fillText('T1 / T2', x0 + 675, startY + 25);
        ctx.fillText('KẾT QUẢ', x0 + 795, startY + 25);

        list.forEach((r, i) => {
          const y = startY + 42 + i * rowH;
          const pass = r.overallRank <= 32;
          ctx.fillStyle = pass ? (i % 2 === 0 ? 'rgba(13,27,56,0.9)' : 'rgba(9,20,44,0.9)') : 'rgba(239,68,68,0.14)';
          ctx.fillRect(x0, y, colW, rowH - 3);
          ctx.fillStyle = pass ? '#10b981' : '#ef4444';
          ctx.fillRect(x0, y, 5, rowH - 3);

          ctx.textAlign = 'left';
          ctx.fillStyle = r.overallRank <= 3 ? '#fbbf24' : '#e2e8f0';
          ctx.font = '900 19px Consolas, monospace';
          ctx.fillText(`#${r.overallRank}`, x0 + 14, y + 26);

          ctx.fillStyle = '#ffffff';
          ctx.font = '700 19px Segoe UI, sans-serif';
          ctx.fillText(getPlayerDisplayName(r.pid), x0 + 72, y + 26);

          ctx.fillStyle = '#7dd3fc';
          ctx.font = '700 16px Segoe UI, sans-serif';
          ctx.fillText(r.groupName, x0 + 440, y + 26);

          ctx.textAlign = 'center';
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 22px Consolas, monospace';
          ctx.fillText(String(r.points), x0 + 575, y + 26);

          ctx.fillStyle = '#cbd5e1';
          ctx.font = '700 16px Consolas, monospace';
          ctx.fillText(`${r.top1} / ${r.top2}`, x0 + 675, y + 26);

          ctx.fillStyle = pass ? '#34d399' : '#f87171';
          ctx.font = '800 15px Segoe UI, sans-serif';
          ctx.fillText(pass ? 'ĐI TIẾP' : 'BỊ LOẠI', x0 + 795, y + 26);
        });
      };

      drawCol(all.slice(0, 19), 56);
      drawCol(all.slice(19), 988);

      const a = document.createElement('a');
      a.download = `BXH_Tong_Vong1_DAINAM_GAMES_2026.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
      showToast('Đã xuất ảnh BXH Tổng 37 VĐV (PNG 1920×1080)!', 'success');
    }

    function exportCurrentLeaderboardPng() {
      const rid = STATE.activeRound;
      if (rid === 1 && STATE.activeSubTab === 'overall') {
        exportRound1OverallPng();
        return;
      }
      const group = findGroup(rid, STATE.activeSubTab) || STATE.rounds[rid].groups[0];
      if (!group) { exportRound1OverallPng(); return; }

      const { rows, gamesCount } = computeGroupStandings(group, rid);
      const W = 1920, H = 1080;
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      drawPosterBackground(ctx, W, H, `${STATE.rounds[rid].name} — ${group.name} (${group.size} TUYỂN THỦ)`);

      const x0 = 90, tblW = W - 180;
      const startY = 195;
      const rowH = 88;

      // Header
      ctx.fillStyle = '#081736';
      ctx.fillRect(x0, startY, tblW, 56);
      ctx.strokeStyle = 'rgba(56,189,248,0.5)';
      ctx.strokeRect(x0, startY, tblW, 56);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '800 22px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('HẠNG', x0 + 26, startY + 36);
      ctx.fillText('TUYỂN THỦ', x0 + 135, startY + 36);
      ctx.textAlign = 'center';
      ctx.fillText('CÁC VÁN ĐẤU', x0 + 960, startY + 36);
      ctx.fillText('TỔNG ĐIỂM', x0 + 1320, startY + 36);
      ctx.fillText('T1 / T2', x0 + 1480, startY + 36);
      ctx.fillText('TRẠNG THÁI', x0 + 1630, startY + 36);

      rows.forEach((r, i) => {
        const y = startY + 64 + i * rowH;
        const isTop = (rid === 4 ? r.rank <= 3 : r.rank <= 4);
        ctx.fillStyle = r.isChampion ? 'rgba(251,191,36,0.22)' : (i % 2 === 0 ? 'rgba(13,27,56,0.92)' : 'rgba(8,19,42,0.92)');
        ctx.fillRect(x0, y, tblW, rowH - 8);
        ctx.fillStyle = r.isChampion || r.inCheckmate ? '#fbbf24' : (isTop ? '#10b981' : '#ef4444');
        ctx.fillRect(x0, y, 8, rowH - 8);

        ctx.textAlign = 'left';
        ctx.fillStyle = r.rank === 1 ? '#fde047' : (r.rank <= 3 ? '#38bdf8' : '#e2e8f0');
        ctx.font = '900 30px Consolas, monospace';
        ctx.fillText(`#${r.rank}`, x0 + 28, y + 51);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 28px Segoe UI, sans-serif';
        ctx.fillText(getPlayerDisplayName(r.pid), x0 + 135, y + 50);

        // Game badges
        ctx.textAlign = 'center';
        const gStr = r.scores.slice(0, gamesCount).map(v => (v === null || v === undefined || v === '') ? '—' : (Number(v) === 0 ? '0' : `#${v}`)).join('   ');
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 22px Consolas, monospace';
        ctx.fillText(gStr, x0 + 960, y + 50);

        ctx.fillStyle = '#fbbf24';
        ctx.font = '900 34px Consolas, monospace';
        ctx.fillText(String(r.points), x0 + 1320, y + 52);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 22px Consolas, monospace';
        ctx.fillText(`${r.top1} / ${r.top2}`, x0 + 1480, y + 50);

        let stTxt = isTop ? 'ĐI TIẾP' : 'BỊ LOẠI';
        let stCol = isTop ? '#34d399' : '#f87171';
        if (rid === 4) {
          if (r.isChampion) { stTxt = 'VÔ ĐỊCH'; stCol = '#fde047'; }
          else if (r.inCheckmate) { stTxt = 'CHECKMATE'; stCol = '#fbbf24'; }
          else if (r.rank <= 3) { stTxt = `TOP ${r.rank}`; stCol = '#34d399'; }
          else { stTxt = `HẠNG ${r.rank}`; stCol = '#94a3b8'; }
        }
        ctx.fillStyle = stCol;
        ctx.font = '800 22px Segoe UI, sans-serif';
        ctx.fillText(stTxt, x0 + 1630, y + 50);
      });

      const a = document.createElement('a');
      a.download = `BXH_${group.id}_DAINAM_GAMES_2026.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
      showToast(`Đã xuất ảnh ${group.name} (PNG 1920×1080)!`, 'success');
    }

    function exportSpotlightPng() {
      if (!currentSpotlightPid) return;
      const st = computePlayerCareerStats(currentSpotlightPid);
      const W = 1080, H = 620;
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      drawPosterBackground(ctx, W, H, 'PLAYER SPOTLIGHT • THẺ PHONG ĐỘ TUYỂN THỦ');

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px Segoe UI, sans-serif';
      ctx.fillText(st.displayName, 64, 224);

      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 22px Segoe UI, sans-serif';
      ctx.fillText(`Xuất phát: Bảng ${st.player.initialGroup}  •  Hiện tại: Vòng ${st.latestRoundId} (${st.latestGroupName}) — Hạng #${st.latestRoundRank || '—'}`, 64, 264);

      const cards = [
        { label: 'TỔNG ĐIỂM', val: `${st.latestRoundPoints}đ`, col: '#fbbf24' },
        { label: 'TOP 4 RATE', val: `${st.top4Rate}%`, col: '#10b981' },
        { label: 'AVG PLACE', val: `${st.avgPlace}`, col: '#38bdf8' },
        { label: 'TOP 1 / SỐ VÁN', val: `${st.top1All} / ${st.totalGames}`, col: '#ffffff' }
      ];
      cards.forEach((c, i) => {
        const bx = 64 + i * 244;
        ctx.fillStyle = 'rgba(6, 13, 31, 0.85)';
        ctx.fillRect(bx, 300, 226, 128);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.strokeRect(bx, 300, 226, 128);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 16px Segoe UI, sans-serif';
        ctx.fillText(c.label, bx + 113, 338);
        ctx.fillStyle = c.col;
        ctx.font = '900 40px Consolas, monospace';
        ctx.fillText(c.val, bx + 113, 396);
      });

      // Form streak
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fbbf24';
      ctx.font = '800 18px Segoe UI, sans-serif';
      ctx.fillText('CHUỖI PHONG ĐỘ (FORM):', 64, 476);
      const formStr = st.history.length ? st.history.map(h => `#${h.place === 0 ? '0' : h.place}`).join('  -  ') : 'Chưa thi đấu';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 32px Consolas, monospace';
      ctx.fillText(formStr, 64, 524);

      const a = document.createElement('a');
      a.download = `Spotlight_${normalizeVN(st.displayName).replace(/\s+/g, '_')}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
      showToast('Đã xuất ảnh Thẻ Spotlight (PNG)!', 'success');
    }

    /* ==================== JSON & CSV EXPORT / IMPORT ==================== */
    function exportJsonBackup() {
      const blob = new Blob([JSON.stringify(STATE, null, 2)], { type: 'application/json' });
      const d = new Date();
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `DAINAM_GAMES_2026_TFT_Backup_${stamp}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      showToast('Đã tải file sao lưu JSON!', 'success');
    }

    function importJsonBackup(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => {
        try {
          const parsed = JSON.parse(e.target.result);
          if (!parsed || !parsed.players || !parsed.rounds || !parsed.rounds[1]) {
            throw new Error('Cấu trúc file JSON không hợp lệ.');
          }
          pushUndoSnapshot();
          STATE = migrateState(parsed);
          addAudit('IMPORT', `Phục hồi dữ liệu giải đấu từ file ${file.name}`);
          saveState();
          applyThemeUI();
          renderAll();
          closeModal('modalQrExport');
          showToast('Phục hồi dữ liệu JSON thành công!', 'success');
        } catch (err) {
          showToast('Lỗi đọc file JSON: ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
    }

    function csvCell(v) {
      const s = String(v == null ? '' : v).replace(/"/g, '""');
      return `"${s}"`;
    }

    function exportCsv(scope) {
      const rows = [['Vòng', 'Bảng', 'Hạng', 'Tuyển thủ', 'Riot ID (IGN)', 'Mã SV', 'Lớp / Khoa', 'SĐT', 'Trạng thái', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'Tổng điểm', 'Top 1', 'Top 2', 'Ván cuối']];
      const roundsToExport = scope === 'all' ? [1, 2, 3, 4] : [STATE.activeRound];
      roundsToExport.forEach(rid => {
        const rd = STATE.rounds[rid];
        rd.groups.forEach(g => {
          const { rows: stRows } = computeGroupStandings(g, rid);
          stRows.forEach(r => {
            const p = STATE.players[r.pid];
            const sc = Array.from({ length: 8 }, (_, i) => {
              const val = r.scores[i];
              return (val === null || val === undefined) ? '' : val;
            });
            rows.push([
              rd.name, g.name, r.rank, getPlayerDisplayName(r.pid), p.ign || '', p.studentId || '', p.className || '', p.phone || '', p.status,
              ...sc, r.points, r.top1, r.top2, r.lastPlace <= 8 ? r.lastPlace : ''
            ]);
          });
        });
      });

      const csvContent = '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `DAINAM_GAMES_2026_TFT_${scope === 'all' ? 'ToanGiai' : 'Vong' + STATE.activeRound}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      showToast('Đã xuất báo cáo Excel (.CSV chuẩn UTF-8)!', 'success');
    }


    /* ==================== PUBLIC QR SNAPSHOT VIEWER (#public=...) ==================== */
    function checkPublicViewerHash() {
      if (!window.location.hash.startsWith('#public=')) return false;
      try {
        const decoded = decodeURIComponent(window.location.hash.slice(8));
        const parts = decoded.split('|');
        const title = parts[0] || 'DAINAM GAMES 2026';
        const items = parts.slice(1).map(s => {
          const m = s.match(/^(\d+)\.(.+):(\d+)$/);
          return m ? { rank: m[1], name: m[2], pts: m[3] } : null;
        }).filter(Boolean);

        document.body.innerHTML = `
      <div class="public-viewer">
        <div class="card">
          <div class="card-header" style="justify-content:center;text-align:center;">
            <div>
              <div style="font-size:0.75rem;color:var(--cyan);font-weight:800;letter-spacing:1.2px;">DNU ESPORTS CLUB • TFT MOBILE</div>
              <h1 style="font-size:1.3rem;color:var(--gold);font-weight:900;margin:4px 0;">DAINAM GAMES 2026</h1>
              <div style="font-size:0.9rem;color:#fff;font-weight:700;">${escHtml(title)}</div>
            </div>
          </div>
          <div class="card-body">
            <div class="table-wrap">
              <table class="esports-table">
                <thead><tr><th>Hạng</th><th class="text-left">Tuyển thủ</th><th>Điểm</th></tr></thead>
                <tbody>
                  ${items.map(it => `
                    <tr class="${Number(it.rank) <= 4 ? 'row-pass' : ''}">
                      <td class="rank-cell">#${escHtml(it.rank)}</td>
                      <td class="text-left" style="font-weight:700;">${escHtml(it.name)}</td>
                      <td class="pts-cell">${escHtml(it.pts)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div style="text-align:center;margin-top:16px;">
              <button class="btn btn-sm btn-cyan" onclick="window.location.hash='';window.location.reload();">Mở giao diện quản lý đầy đủ</button>
            </div>
          </div>
        </div>
      </div>
    `;
        return true;
      } catch (e) {
        return false;
      }
    }

    /* ==================== GLOBAL KEYBOARD & PASTE LISTENERS ==================== */
    document.addEventListener('keydown', e => {
      // Ctrl+Z Undo / Ctrl+Y Redo (skip when typing inside text inputs/textareas)
      const tag = document.activeElement?.tagName;
      const isTextInput = tag === 'INPUT' || tag === 'TEXTAREA';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !isTextInput) {
        e.preventDefault();
        undoAction();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) && !isTextInput) {
        e.preventDefault();
        redoAction();
      } else if (e.key === 'Escape') {
        const openModals = document.querySelectorAll('.modal-backdrop.open');
        if (openModals.length) {
          openModals.forEach(m => m.classList.remove('open'));
        }
      }
    });

    // Paste image support for both OCR Modal and selected Match Proof game card (Ctrl+V)
    document.addEventListener('paste', e => {
      const items = e.clipboardData?.items || [];
      let imgFile = null;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          imgFile = item.getAsFile();
          break;
        }
      }
      if (!imgFile) return;

      const violOpen = document.getElementById('modalViolation')?.classList.contains('open');
      if (violOpen && typeof handleViolationEvidenceFile === 'function') {
        e.preventDefault();
        handleViolationEvidenceFile(imgFile);
        return;
      }

      const ocrOpen = document.getElementById('modalOcr')?.classList.contains('open');
      if (ocrOpen) {
        e.preventDefault();
        handleOcrFile(imgFile);
        showToast('Đã dán ảnh chụp màn hình vào trình quét OCR.', 'success');
        return;
      }

      if (activeProofPasteTarget && STATE.activeView === 'round') {
        e.preventDefault();
        const { rid, gid, gameIdx } = activeProofPasteTarget;
        uploadMatchProof(rid, gid, gameIdx, imgFile);
      }
    });

    // App Bootstrap (index.html only; led.html and player.html run their own bootstrap)
    window.addEventListener('DOMContentLoaded', () => {
      if (document.body.classList.contains('led-standalone') || document.body.classList.contains('player-standalone')) return;
      if (checkPublicViewerHash()) return;

      loadState();
      syncTimerFromState();
      renderAll();

      // Pull live tournament state from Firebase (or seed initial state if database is empty)
      if (typeof pullCloudState === 'function' && getFirebaseEndpoint()) {
        pullCloudState(() => {
          applyThemeUI();
          syncTimerFromState();
          renderAll();
        }, { seedIfEmpty: true });
      }

      const dz = document.getElementById('ocrDropzone');
      if (dz) {
        dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
        dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
        dz.addEventListener('drop', e => {
          e.preventDefault();
          dz.classList.remove('dragover');
          if (e.dataTransfer.files?.[0]) handleOcrFile(e.dataTransfer.files[0]);
        });
      }
    });
