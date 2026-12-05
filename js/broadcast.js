/* ============================================================================
   DAINAM GAMES 2026 — SYNCED COUNTDOWN TIMER, OBS OVERLAY, SPOTLIGHT & CASTER
   Clean Zero-Emoji Pro UI
   ============================================================================ */

function formatTimer(sec) {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function syncTimerFromState() {
  const t = STATE?.timer;
  if (!t) return;
  if (t.running && t.targetTs) {
    timerRemaining = Math.max(0, Math.ceil((t.targetTs - Date.now()) / 1000));
    if (timerRemaining <= 0) {
      timerRunning = false;
      t.running = false;
      t.remainingSec = 0;
      t.targetTs = null;
    } else {
      timerRunning = true;
      startLocalTimerTick();
    }
  } else {
    timerRunning = false;
    timerRemaining = typeof t.remainingSec === 'number' ? t.remainingSec : 300;
  }
  updateTimerUI();
}

function startLocalTimerTick() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (!STATE?.timer?.running || !STATE.timer.targetTs) {
      clearInterval(timerInterval);
      timerInterval = null;
      return;
    }
    timerRemaining = Math.max(0, Math.ceil((STATE.timer.targetTs - Date.now()) / 1000));
    updateTimerUI();
    if (timerRemaining <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      timerRunning = false;
      STATE.timer.running = false;
      STATE.timer.remainingSec = 0;
      STATE.timer.targetTs = null;
      saveState();
      updateTimerUI();
      playBeep();
      showToast('Hết thời gian tập trung vào phòng.', 'warn');
    }
  }, 500);
}

function updateTimerUI() {
  const str = formatTimer(timerRemaining);
  const urgent = timerRemaining <= 30;
  const hEl = document.getElementById('headerTimerDisplay');
  if (hEl) {
    hEl.textContent = str;
    hEl.classList.toggle('urgent', urgent);
  }
  const hb = document.getElementById('btnTimerToggle');
  if (hb) hb.textContent = timerRunning ? 'Dừng' : 'Chạy';
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25, 0.5].forEach(delay => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.16, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.22);
    });
  } catch (e) {}
}

function toggleTimer() {
  if (timerRunning) {
    clearInterval(timerInterval);
    timerInterval = null;
    timerRunning = false;
    STATE.timer = { remainingSec: timerRemaining, running: false, targetTs: null };
    saveState();
  } else {
    if (timerRemaining <= 0) timerRemaining = STATE.settings.timerDurationSec || 300;
    timerRunning = true;
    STATE.timer = { remainingSec: timerRemaining, running: true, targetTs: Date.now() + timerRemaining * 1000 };
    saveState();
    startLocalTimerTick();
  }
  updateTimerUI();
}

function resetTimer(seconds = 300) {
  clearInterval(timerInterval);
  timerInterval = null;
  timerRunning = false;
  timerRemaining = seconds;
  STATE.settings.timerDurationSec = seconds;
  STATE.timer = { remainingSec: seconds, running: false, targetTs: null };
  saveState();
  updateTimerUI();
}

function getActiveStandingsForBroadcast() {
  const rid = STATE.activeRound;
  const rd = STATE.rounds[rid];
  if (rid === 1 && (STATE.activeSubTab === 'overall' || !findGroup(1, STATE.activeSubTab))) {
    return { title: 'VÒNG 1 — BXH TỔNG TOP 8', rows: computeRound1Overall() };
  }
  const g = findGroup(rid, STATE.activeSubTab) || rd.groups[0];
  if (!g) return { title: 'DAINAM GAMES 2026', rows: computeRound1Overall() };
  const { rows } = computeGroupStandings(g, rid);
  return { title: `${rd.name.toUpperCase()} — ${g.name.toUpperCase()}`, rows };
}

/* ==================== PLAYER SPOTLIGHT MODAL ==================== */
function openSpotlight(pid) {
  currentSpotlightPid = pid;
  const st = computePlayerCareerStats(pid);
  if (!st.player) return;

  const initials = st.displayName.split(' ').slice(-2).map(w => w[0] || '').join('').toUpperCase();
  const formHtml = st.history.length
    ? st.history.map(h => {
        const cls = h.place === 1 ? 'fc-1' : (h.place >= 2 && h.place <= 4 ? 'fc-top4' : (h.place === 0 ? 'fc-dns' : 'fc-bot'));
        return `
          <div class="form-chip ${cls}" title="Vòng ${h.roundId} - ${escHtml(h.groupName)} - Ván ${h.gameNum} (+${h.points}đ)">
            <span class="fc-meta">V${h.roundId}-G${h.gameNum}</span>
            <span class="fc-rank">${h.place === 0 ? '0' : '#' + h.place}</span>
          </div>
        `;
      }).join('<span style="color:var(--text-dim);font-weight:700;">-</span>')
    : `<span style="color:var(--text-muted);font-size:13px;">Tuyển thủ chưa có ván đấu nào được ghi nhận.</span>`;

  const vSum = getPlayerViolationSummary(pid);
  const ckMeta = getCheckinMeta(st.player.status, st.player.subName);
  const statusTag = `<span class="badge ${ckMeta.badgeCls}">${escHtml(ckMeta.label)}</span>`;

  document.getElementById('spotlightBody').innerHTML = `
    <div class="spotlight-hero">
      <div style="display:flex;align-items:center;gap:14px;">
        <div class="spotlight-avatar">${escHtml(initials)}</div>
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <h3 style="font-size:18px;font-weight:800;color:var(--text);">${escHtml(st.displayName)}</h3>
            ${statusTag}
          </div>
          <div style="font-size:12.5px;color:var(--text-muted);font-weight:600;margin-top:3px;">
            Bảng ${escHtml(st.player.initialGroup)} | Hiện tại: Vòng ${st.latestRoundId} (${escHtml(st.latestGroupName)})
            ${st.player.ign ? ` | IGN: <span style="font-family:var(--font-mono);color:var(--accent);">${escHtml(st.player.ign)}</span>` : ''}
            ${st.player.studentId ? ` | MSV: <span style="font-family:var(--font-mono);">${escHtml(st.player.studentId)}</span>` : ''}
            ${st.player.className ? ` | Lớp: ${escHtml(st.player.className)}` : ''}
            ${st.player.phone ? ` | SĐT: <span style="font-family:var(--font-mono);">${escHtml(st.player.phone)}</span>` : ''}
            ${st.penaltyTotal !== 0 ? ` | <span style="color:var(--red);">Điều chỉnh: ${st.penaltyTotal > 0 ? '+' : ''}${st.penaltyTotal}đ</span>` : ''}
          </div>
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:10.5px;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Thứ hạng hiện tại</div>
        <div style="font-family:var(--font-mono);font-size:18px;font-weight:800;color:var(--gold);">
          #${st.latestRoundRank || '-'} bảng ${st.r1OverallRank ? `| #${st.r1OverallRank} toàn giải V1` : ''}
        </div>
      </div>
    </div>

    ${st.latestScenario ? `
      <div class="alert-banner alert-gold" style="margin-bottom:14px;">
        <strong>Kịch bản cho MC / Caster:</strong> ${escHtml(st.latestScenario.text)}
      </div>
    ` : ''}

    <div class="spotlight-stats-grid">
      <div class="stat-box">
        <div class="stat-label">Điểm (Vòng ${st.latestRoundId} / Giải)</div>
        <div class="stat-val" style="color:var(--gold);">${st.latestRoundPoints} <span style="font-size:12px;color:var(--text-muted);">/ ${st.totalPointsAll}</span></div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Tỷ lệ Top 4</div>
        <div class="stat-val" style="color:var(--emerald);">${st.top4Rate}%</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Hạng trung bình</div>
        <div class="stat-val" style="color:var(--accent);">${st.avgPlace}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Top 1 / Top 2 / Ván</div>
        <div class="stat-val">${st.top1All} / ${st.top2All} <span style="font-size:12px;color:var(--text-muted);">(${st.totalGames})</span></div>
      </div>
    </div>

    <div style="background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;padding:12px;">
      <div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.6px;margin-bottom:6px;">
        Chuỗi phong độ theo thứ tự thời gian (Form)
      </div>
      <div class="form-streak">${formHtml}</div>
    </div>

    <div style="margin-top:12px;background:var(--bg-surface);border:1px solid var(--border);border-radius:6px;padding:10px 12px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;font-size:12.5px;">
      <span><strong>Vi phạm:</strong> ${vSum.count} lần</span>
      <span><strong>Tiền cọc còn lại:</strong> <span style="font-family:var(--font-mono);color:${vSum.totalFine ? 'var(--gold)' : 'var(--emerald)'};font-weight:700;">${formatVnd(vSum.depositRemaining)}</span> / ${formatVnd(vSum.depositBase)}</span>
      ${vSum.totalFine ? `<span style="color:var(--red);font-weight:700;">Đã trừ phạt: -${formatVnd(vSum.totalFine)}</span>` : ''}
    </div>
  `;
  openModal('modalSpotlight');
}

/* ==================== MC / CASTER CONTROL PANEL MODAL ==================== */
function openCasterModal() {
  document.getElementById('chkShowScenarios').checked = !!STATE.settings.showScenarios;
  renderCasterModal();
  openModal('modalCaster');
}

function toggleShowScenarios(val) {
  STATE.settings.showScenarios = val;
  saveState();
  renderView();
}

function renderCasterModal() {
  const rid = STATE.activeRound;
  const rd = STATE.rounds[rid];
  const body = document.getElementById('casterBody');

  let bubbleItems = [];
  let topPerformers = [];
  let lockedSafe = [];
  let checkmateOrTitle = [];

  if (rid === 1) {
    const all = computeRound1Overall();
    topPerformers = all.slice(0, 6);
    bubbleItems = all.slice(28, 37);
    lockedSafe = all.filter(r => r.scenario && r.scenario.text.includes('chắc suất'));
    checkmateOrTitle = all.filter(r => r.top1 >= 2);
  } else if (rd.groups.length) {
    rd.groups.forEach(g => {
      const { rows } = computeGroupStandings(g, rid);
      rows.forEach(r => {
        if (rid === 4) checkmateOrTitle.push(r);
        else {
          if (r.rank >= 3 && r.rank <= 6) bubbleItems.push(r);
          if (r.rank <= 2) topPerformers.push(r);
          if (r.scenario && r.scenario.text.includes('chắc suất')) lockedSafe.push(r);
        }
      });
    });
    topPerformers.sort(compareRiotTiebreaker);
  }

  const renderRow = (r, extraRank = '') => `
    <div class="caster-item" onclick="closeModal('modalCaster');openSpotlight('${r.pid}')">
      <div>
        <div style="font-weight:700;color:var(--text);">
          <span style="color:var(--gold);font-family:var(--font-mono);margin-right:5px;">${extraRank || ('#' + (r.overallRank || r.rank))}</span>
          ${escHtml(getPlayerDisplayName(r.pid))}
          <span style="font-size:11px;color:var(--text-muted);margin-left:4px;">(${escHtml(r.groupName)})</span>
        </div>
        <div style="font-size:11.5px;color:${r.scenario?.level === 'safe' ? 'var(--emerald)' : (r.scenario?.level === 'danger' ? 'var(--red)' : 'var(--gold)')};margin-top:2px;">
          ${escHtml(r.scenario?.text || '')}
        </div>
      </div>
      <div style="text-align:right;font-family:var(--font-mono);font-weight:800;color:var(--gold);white-space:nowrap;">
        ${r.points}đ
        <div style="font-size:10.5px;color:var(--text-muted);font-weight:600;">T1:${r.top1} | V:${r.played}</div>
      </div>
    </div>
  `;

  body.innerHTML = `
    <div class="alert-banner alert-info" style="margin-bottom:14px;">
      Tổng hợp kịch bản trực tiếp cho <strong>${escHtml(rd.name)} (${escHtml(rd.desc)})</strong>. Bấm vào tên tuyển thủ để mở Thẻ Spotlight.
    </div>
    <div class="caster-grid">
      <div class="caster-box">
        <h3>${rid === 4 ? 'CUỘC ĐUA VÔ ĐỊCH & CHECKMATE' : 'KHU VỰC NHẠY CẢM (BUBBLE CUT-OFF)'}</h3>
        <div class="caster-list">
          ${(rid === 4 ? checkmateOrTitle : bubbleItems).map(r => renderRow(r)).join('') || '<div style="color:var(--text-muted);font-size:12px;">Chưa có dữ liệu.</div>'}
        </div>
      </div>
      <div class="caster-box">
        <h3>DẪN ĐẦU PHONG ĐỘ (${escHtml(rd.name)})</h3>
        <div class="caster-list">
          ${(rid === 4 ? checkmateOrTitle.slice(0, 4) : topPerformers.slice(0, 8)).map(r => renderRow(r)).join('') || '<div style="color:var(--text-muted);font-size:12px;">Chưa có dữ liệu.</div>'}
        </div>
      </div>
      <div class="caster-box">
        <h3>${rid === 1 ? 'CHẮC SUẤT / CÚ ĐÚP TOP 1' : 'ĐÃ CHẮC SUẤT ĐI TIẾP'}</h3>
        <div class="caster-list">
          ${lockedSafe.slice(0, 8).map(r => renderRow(r)).join('')}
          ${!lockedSafe.length && rid === 1 && checkmateOrTitle.length
            ? checkmateOrTitle.map(r => renderRow(r)).join('')
            : (!lockedSafe.length ? '<div style="color:var(--text-muted);font-size:12px;">Chưa có tuyển thủ nào chắc suất tuyệt đối về mặt toán học.</div>' : '')
          }
        </div>
      </div>
    </div>
  `;
}
