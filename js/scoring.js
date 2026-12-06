/* ============================================================================
   DAINAM GAMES 2026 — SCORING, PENALTY, TIEBREAKER, CHECKMATE, MVP & 4-ROUND FLOW
   ============================================================================ */

function findGroup(roundId, groupId) {
  return STATE.rounds[roundId]?.groups.find(g => g.id === groupId) || null;
}

function getPlayerDisplayName(pid) {
  const p = STATE.players[pid];
  if (!p) return pid;
  if (p.status === 'sub' && p.subName && p.subName.trim()) {
    return p.subName.trim();
  }
  return p.name;
}

function getPlayerPenalty(pid, roundId) {
  const p = STATE.players[pid];
  if (!p || !p.penalties) return 0;
  return Number(p.penalties[roundId] || 0);
}

function getPointsForPlacement(place, groupSize) {
  if (place === null || place === undefined || place === '' || Number(place) === 0) return 0;
  const rank = Number(place);
  if (isNaN(rank) || rank < 1) return 0;
  if (groupSize === 7 && STATE.settings.scale7 === '7-1') {
    return Math.max(0, 8 - rank);
  }
  return Math.max(0, 9 - rank);
}

function getMaxPtsPerGame(groupSize) {
  return (groupSize === 7 && STATE.settings.scale7 === '7-1') ? 7 : 8;
}

function pointsNeededToRank(ptsNeeded, groupSize) {
  const maxP = getMaxPtsPerGame(groupSize);
  if (ptsNeeded <= 0) return groupSize;
  if (ptsNeeded > maxP) return null;
  return (maxP + 1) - ptsNeeded;
}

function getGroupGameCount(roundId) {
  if (roundId === 4) {
    return STATE.settings.finalsGames || (STATE.settings.finalsFormat === 'checkmate' ? 8 : 5);
  }
  return STATE.rounds[roundId].gamesCount || 4;
}

function ensureGroupScoreLengths(group, gamesCount) {
  group.size = group.playerIds.length;
  group.playerIds.forEach(pid => {
    if (!Array.isArray(group.scores[pid])) group.scores[pid] = [];
    while (group.scores[pid].length < gamesCount) group.scores[pid].push(null);
  });
}

function detectGroupDuplicates(group, gamesCount) {
  const cellDupSet = new Set();
  const dupWarnings = [];
  for (let g = 0; g < gamesCount; g++) {
    const map = {};
    group.playerIds.forEach(pid => {
      const val = group.scores[pid]?.[g];
      if (val !== null && val !== undefined && val !== '' && Number(val) >= 1) {
        const k = Number(val);
        if (!map[k]) map[k] = [];
        map[k].push(pid);
      }
    });
    Object.keys(map).forEach(rank => {
      if (map[rank].length > 1) {
        map[rank].forEach(pid => cellDupSet.add(`${pid}:${g}`));
        const names = map[rank].map(getPlayerDisplayName).join(', ');
        dupWarnings.push(`Ván ${g + 1}: Trùng Hạng ${rank} (${names})`);
      }
    });
  }
  return { cellDupSet, dupWarnings };
}

function computeGroupStandings(group, roundId) {
  const gamesCount = getGroupGameCount(roundId);
  ensureGroupScoreLengths(group, gamesCount);
  const isCheckmate = (roundId === 4 && STATE.settings.finalsFormat === 'checkmate');
  const threshold = STATE.settings.checkmateThreshold || 20;

  let championPid = null;
  let championGameIdx = -1;

  const runningPts = {};
  group.playerIds.forEach(pid => {
    runningPts[pid] = getPlayerPenalty(pid, roundId);
  });

  if (isCheckmate) {
    for (let g = 0; g < gamesCount; g++) {
      for (const pid of group.playerIds) {
        const place = group.scores[pid][g];
        if (championPid === null && runningPts[pid] >= threshold && Number(place) === 1) {
          championPid = pid;
          championGameIdx = g;
        }
      }
      for (const pid of group.playerIds) {
        const place = group.scores[pid][g];
        runningPts[pid] += getPointsForPlacement(place, group.size);
      }
      if (championPid !== null) break;
    }
  }

  const effectiveGamesLimit = (championPid !== null) ? (championGameIdx + 1) : gamesCount;

  const rows = group.playerIds.map(pid => {
    const arr = group.scores[pid] || [];
    const penalty = getPlayerPenalty(pid, roundId);
    let rawPoints = 0;
    let top1 = 0;
    let top2 = 0;
    let top4 = 0;
    let played = 0;
    let placeSum = 0;
    let lastPlace = 99;
    let lastGameIdx = -1;

    for (let g = 0; g < effectiveGamesLimit; g++) {
      const raw = arr[g];
      if (raw !== null && raw !== undefined && raw !== '') {
        const pl = Number(raw);
        played++;
        rawPoints += getPointsForPlacement(pl, group.size);
        if (pl === 1) top1++;
        if (pl === 2) top2++;
        if (pl >= 1 && pl <= 4) top4++;
        placeSum += (pl === 0 ? group.size : pl);
        lastGameIdx = g;
        lastPlace = (pl === 0 ? 98 : pl);
      }
    }

    const points = rawPoints + penalty;
    const isDQ = STATE.players[pid]?.status === 'dq';
    const isChampion = !isDQ && (championPid === pid);
    const inCheckmate = !isDQ && isCheckmate && !isChampion && points >= threshold;
    const rem = Math.max(0, gamesCount - played);

    return {
      pid,
      groupId: group.id,
      groupName: group.name,
      groupSize: group.size,
      scores: arr.slice(0, gamesCount),
      rawPoints,
      penalty,
      points,
      top1,
      top2,
      top4,
      played,
      rem,
      avgPlace: played > 0 ? (placeSum / played) : 99,
      lastPlace,
      lastGameIdx,
      isDQ,
      isChampion,
      championGameIdx: isChampion ? championGameIdx : -1,
      inCheckmate,
      maxPossible: isDQ ? -999 : (points + rem * getMaxPtsPerGame(group.size))
    };
  });

  rows.sort(compareRiotTiebreaker);
  rows.forEach((r, idx) => { r.rank = idx + 1; });

  attachGroupScenarios(rows, roundId, group);
  const scoringComplete = isGroupScoringComplete(group, roundId, championPid);
  return { rows, championPid, championGameIdx, gamesCount, scoringComplete };
}

function isGroupScoringComplete(group, roundId, championPid = null) {
  if (!group || !group.playerIds.length) return false;
  if (group.status === 'locked' || STATE.rounds[roundId]?.locked) return true;
  if (roundId === 4 && championPid) return true;
  const gCount = getGroupGameCount(roundId);
  return group.playerIds.every(pid => {
    const st = STATE.players[pid]?.status;
    if (st === 'dq') return true;
    const arr = group.scores[pid] || [];
    for (let g = 0; g < gCount; g++) {
      if (arr[g] === null || arr[g] === undefined || arr[g] === '') return false;
    }
    return true;
  });
}

function isRound1OverallComplete() {
  if (STATE.rounds[1]?.locked) return true;
  const groups = STATE.rounds[1]?.groups || [];
  if (!groups.length) return false;
  return groups.every(g => isGroupScoringComplete(g, 1));
}

function compareRiotTiebreaker(a, b) {
  if (!!a.isDQ !== !!b.isDQ) return a.isDQ ? 1 : -1;
  if (a.isChampion !== b.isChampion) return a.isChampion ? -1 : 1;
  if (b.points !== a.points) return b.points - a.points;
  if (b.top1 !== a.top1) return b.top1 - a.top1;
  if (b.top2 !== a.top2) return b.top2 - a.top2;
  if (a.lastPlace !== b.lastPlace) return a.lastPlace - b.lastPlace;
  if (a.avgPlace !== b.avgPlace) return a.avgPlace - b.avgPlace;
  return getPlayerDisplayName(a.pid).localeCompare(getPlayerDisplayName(b.pid), 'vi');
}

function computeRound1Overall() {
  const all = [];
  STATE.rounds[1].groups.forEach(group => {
    const { rows } = computeGroupStandings(group, 1);
    rows.forEach(r => all.push(r));
  });
  all.sort(compareRiotTiebreaker);
  all.forEach((r, idx) => { r.overallRank = idx + 1; });
  attachRound1OverallScenarios(all);
  return all;
}

/* ==================== MC / CASTER CUT-OFF & SCENARIOS ENGINE ==================== */
function attachRound1OverallScenarios(allRows) {
  const totalPlayedAny = allRows.some(r => r.played > 0);
  const cutoffIdx = Math.min(31, allRows.length - 1);
  const bubbleOutIdx = Math.min(32, allRows.length - 1);
  const cutScore = allRows[cutoffIdx] ? allRows[cutoffIdx].points : 0;
  const outScore = allRows[bubbleOutIdx] ? allRows[bubbleOutIdx].points : 0;

  allRows.forEach(r => {
    if (r.isDQ) {
      r.scenario = { text: 'ĐÃ BỊ LOẠI KHỎI GIẢI (DQ)', level: 'danger' };
      return;
    }
    if (!totalPlayedAny) {
      r.scenario = { text: 'Chưa thi đấu', level: 'info' };
      return;
    }
    let canPassOrTie = 0;
    let alreadyAheadOfMax = 0;
    for (const o of allRows) {
      if (o.pid === r.pid) continue;
      if (o.maxPossible >= r.points) canPassOrTie++;
      if (o.points > r.maxPossible) alreadyAheadOfMax++;
    }

    if (canPassOrTie < 32 && r.played >= 1) {
      r.scenario = { text: 'Đã chắc suất đi tiếp Top 32', level: 'safe' };
      return;
    }
    if (alreadyAheadOfMax >= 32) {
      r.scenario = { text: 'Đã hết cơ hội vào Top 32', level: 'danger' };
      return;
    }

    const inTop32 = r.overallRank <= 32;
    if (r.rem === 0) {
      if (inTop32) {
        const diff = r.points - outScore;
        r.scenario = diff > 0
          ? { text: `Xong 4 ván • Hơn hạng 33 (+${diff}đ)`, level: 'safe' }
          : { text: `Xong 4 ván • Bằng điểm hạng 33 (hơn phụ)`, level: 'warn' };
      } else {
        const gap = cutScore - r.points;
        r.scenario = { text: `Xong 4 ván • Kém Top 32 (-${gap}đ)`, level: 'danger' };
      }
      return;
    }

    if (r.rem === 1) {
      if (!inTop32) {
        const gap = cutScore - r.points;
        const reqRankBeat = pointsNeededToRank(gap + 1, r.groupSize);
        const reqRankTie = pointsNeededToRank(gap, r.groupSize);
        if (reqRankBeat !== null) {
          r.scenario = { text: `Cần ít nhất Top ${reqRankBeat} ở ván 4 để vào Top 32`, level: 'warn' };
        } else if (reqRankTie !== null) {
          r.scenario = { text: `Cần Top ${reqRankTie} ở ván 4 để san bằng Top 32`, level: 'danger' };
        } else {
          r.scenario = { text: `Đang cách nhóm đi tiếp ${gap} điểm (khó lật kèo)`, level: 'danger' };
        }
      } else {
        const lead = r.points - outScore;
        if (lead <= 3) {
          const safeRank = Math.max(1, pointsNeededToRank(Math.max(1, 5 - lead), r.groupSize) || 4);
          r.scenario = { text: `Nguy hiểm (+${lead}đ) • Cần Top ${safeRank} ván 4 để chắc suất`, level: 'warn' };
        } else {
          r.scenario = { text: `Đang hơn nhóm loại +${lead} điểm (còn ván 4)`, level: 'safe' };
        }
      }
      return;
    }

    if (!inTop32) {
      r.scenario = { text: `Đang cách nhóm đi tiếp ${cutScore - r.points} điểm (còn ${r.rem} ván)`, level: 'warn' };
    } else {
      r.scenario = { text: `Trong Top 32 (+${r.points - outScore}đ so với hạng 33)`, level: 'info' };
    }
  });
}

function attachGroupScenarios(rows, roundId, group) {
  const anyPlayed = rows.some(r => r.played > 0);
  if (roundId === 1) {
    rows.forEach(r => { if (!anyPlayed) r.scenario = { text: 'Chưa thi đấu', level: 'info' }; });
    return;
  }

  if (roundId === 2 || roundId === 3) {
    const cutScore = rows[3] ? rows[3].points : 0;
    const outScore = rows[4] ? rows[4].points : 0;
    rows.forEach(r => {
      if (r.isDQ) { r.scenario = { text: 'ĐÃ BỊ LOẠI KHỎI GIẢI (DQ)', level: 'danger' }; return; }
      if (!anyPlayed) { r.scenario = { text: 'Chưa thi đấu', level: 'info' }; return; }
      let canPassOrTie = 0;
      let alreadyAhead = 0;
      for (const o of rows) {
        if (o.pid === r.pid) continue;
        if (o.maxPossible >= r.points) canPassOrTie++;
        if (o.points > r.maxPossible) alreadyAhead++;
      }
      if (canPassOrTie < 4) { r.scenario = { text: 'Đã chắc suất đi tiếp Top 4', level: 'safe' }; return; }
      if (alreadyAhead >= 4) { r.scenario = { text: 'Đã hết cơ hội vào Top 4', level: 'danger' }; return; }
      const inTop4 = r.rank <= 4;
      if (r.rem === 0) {
        r.scenario = inTop4
          ? { text: 'Hoàn thành 4 ván • Đi tiếp Top 4', level: 'safe' }
          : { text: `Hoàn thành 4 ván • Kém Top 4 (-${cutScore - r.points}đ)`, level: 'danger' };
      } else if (r.rem === 1) {
        if (!inTop4) {
          const gap = cutScore - r.points;
          const reqBeat = pointsNeededToRank(gap + 1, group.size);
          const reqTie = pointsNeededToRank(gap, group.size);
          if (reqBeat !== null) r.scenario = { text: `Cần ít nhất Top ${reqBeat} ở ván 4 để vào Top 4`, level: 'warn' };
          else if (reqTie !== null) r.scenario = { text: `Cần Top ${reqTie} ván 4 để bằng điểm hạng 4`, level: 'danger' };
          else r.scenario = { text: `Đang cách Top 4 ${gap} điểm`, level: 'danger' };
        } else {
          const lead = r.points - outScore;
          r.scenario = lead <= 3
            ? { text: `Hơn hạng 5 chỉ +${lead}đ • Quyết đấu ván 4`, level: 'warn' }
            : { text: `Đang dẫn hạng 5 (+${lead}đ) • Rất sáng cửa`, level: 'safe' };
        }
      } else {
        r.scenario = inTop4
          ? { text: `Trong Top 4 (+${r.points - outScore}đ so với hạng 5)`, level: 'info' }
          : { text: `Đang cách nhóm đi tiếp ${cutScore - r.points} điểm`, level: 'warn' };
      }
    });
    return;
  }

  // Round 4 — Finals
  const isCheckmate = STATE.settings.finalsFormat === 'checkmate';
  const threshold = STATE.settings.checkmateThreshold || 20;
  const champExists = rows.some(r => r.isChampion);

  rows.forEach(r => {
    if (!anyPlayed) {
      r.scenario = { text: isCheckmate ? `Mục tiêu: ${threshold}đ Checkmate + Top 1` : 'Chưa thi đấu', level: 'info' };
      return;
    }
    if (isCheckmate) {
      if (r.isChampion) r.scenario = { text: `VÔ ĐỊCH TẠI VÁN ${r.championGameIdx + 1}`, level: 'safe' };
      else if (champExists) r.scenario = { text: `Chung cuộc Hạng ${r.rank} (${r.points} điểm)`, level: r.rank <= 3 ? 'safe' : 'info' };
      else if (r.inCheckmate) r.scenario = { text: 'ĐÃ CHECKMATE — Cần Top 1 để VÔ ĐỊCH', level: 'warn' };
      else {
        const need = threshold - r.points;
        const reqRank = pointsNeededToRank(need, group.size);
        r.scenario = reqRank !== null
          ? { text: `Cần ít nhất Top ${reqRank} (+${need}đ) để chạm Checkmate`, level: 'warn' }
          : { text: `Còn thiếu ${need} điểm để chạm mốc Checkmate`, level: 'info' };
      }
    } else {
      const leadPts = rows[0].points;
      const top3Pts = rows[2] ? rows[2].points : 0;
      if (r.rem === 0) {
        r.scenario = r.rank === 1
          ? { text: 'VÔ ĐỊCH DAINAM GAMES 2026', level: 'safe' }
          : { text: `Chung cuộc Hạng ${r.rank}`, level: r.rank <= 3 ? 'safe' : 'info' };
      } else if (r.rank === 1) {
        r.scenario = { text: `Đang dẫn đầu (+${r.points - (rows[1]?.points || 0)}đ so với hạng 2)`, level: 'safe' };
      } else {
        const gap1 = leadPts - r.points;
        const gap3 = top3Pts - r.points;
        if (r.rem === 1 && gap1 <= 7) {
          r.scenario = { text: `Cần Top ${pointsNeededToRank(gap1 + 1, group.size) || 1} ván cuối để tranh Vô địch`, level: 'warn' };
        } else if (r.rank > 3) {
          r.scenario = { text: `Cách Podium Top 3 ${gap3}đ • Cách Top 1 ${gap1}đ`, level: 'warn' };
        } else {
          r.scenario = { text: `Trong Top 3 • Cách ngôi đầu ${gap1} điểm`, level: 'info' };
        }
      }
    }
  });
}

/* ==================== PLAYER CAREER STATS & TOURNAMENT AWARDS ==================== */
function computePlayerCareerStats(pid) {
  const history = [];
  let totalPointsAll = 0;
  let totalGames = 0;
  let top1All = 0;
  let top2All = 0;
  let top4All = 0;
  let placeSumAll = 0;
  let penaltyTotal = 0;
  let latestRoundId = 1;
  let latestGroupName = 'Bảng ' + (STATE.players[pid]?.initialGroup || '?');
  let latestRoundRank = null;
  let latestRoundPoints = 0;
  let latestScenario = null;

  const r1Overall = computeRound1Overall();
  const r1Entry = r1Overall.find(x => x.pid === pid);
  const r1OverallRank = r1Entry ? r1Entry.overallRank : null;

  [1, 2, 3, 4].forEach(rid => {
    const rd = STATE.rounds[rid];
    const gCount = getGroupGameCount(rid);
    const pen = getPlayerPenalty(pid, rid);
    penaltyTotal += pen;
    rd.groups.forEach(group => {
      if (!group.playerIds.includes(pid)) return;
      const { rows } = computeGroupStandings(group, rid);
      const me = rows.find(x => x.pid === pid);
      latestRoundId = rid;
      latestGroupName = group.name;
      totalPointsAll += pen;
      if (me) {
        latestRoundRank = me.rank;
        latestRoundPoints = me.points;
        latestScenario = (rid === 1 && r1Entry) ? r1Entry.scenario : me.scenario;
      }
      const arr = group.scores[pid] || [];
      for (let g = 0; g < gCount; g++) {
        const raw = arr[g];
        if (raw !== null && raw !== undefined && raw !== '') {
          const pl = Number(raw);
          const pts = getPointsForPlacement(pl, group.size);
          history.push({ roundId: rid, groupName: group.name, gameNum: g + 1, place: pl, points: pts });
          totalGames++;
          totalPointsAll += pts;
          if (pl === 1) top1All++;
          if (pl === 2) top2All++;
          if (pl >= 1 && pl <= 4) top4All++;
          placeSumAll += (pl === 0 ? group.size : pl);
        }
      }
    });
  });

  return {
    pid,
    player: STATE.players[pid],
    displayName: getPlayerDisplayName(pid),
    totalPointsAll,
    totalGames,
    top1All,
    top2All,
    top4All,
    penaltyTotal,
    top4RateNum: totalGames > 0 ? (top4All / totalGames) * 100 : 0,
    top4Rate: totalGames > 0 ? ((top4All / totalGames) * 100).toFixed(1) : '0.0',
    avgPlaceNum: totalGames > 0 ? (placeSumAll / totalGames) : 99,
    avgPlace: totalGames > 0 ? (placeSumAll / totalGames).toFixed(2) : '—',
    history,
    r1OverallRank,
    latestRoundId,
    latestGroupName,
    latestRoundRank,
    latestRoundPoints,
    latestScenario
  };
}

function computeTournamentAwards() {
  const allStats = Object.keys(STATE.players)
    .map(pid => computePlayerCareerStats(pid))
    .filter(st => st.totalGames > 0);

  const byTop1 = [...allStats].sort((a, b) => (b.top1All - a.top1All) || (b.totalPointsAll - a.totalPointsAll));
  const byPoints = [...allStats].sort((a, b) => (b.totalPointsAll - a.totalPointsAll) || (b.top1All - a.top1All));
  const eligibleAvg = allStats.filter(s => s.totalGames >= 2);
  const byAvg = [...(eligibleAvg.length ? eligibleAvg : allStats)].sort((a, b) => (a.avgPlaceNum - b.avgPlaceNum) || (b.totalPointsAll - a.totalPointsAll));
  const byTop4 = [...(eligibleAvg.length ? eligibleAvg : allStats)].sort((a, b) => (b.top4RateNum - a.top4RateNum) || (b.totalPointsAll - a.totalPointsAll));

  return {
    mostWins: byTop1[0] || null,
    highestPoints: byPoints[0] || null,
    bestAvg: byAvg[0] || null,
    bestTop4Rate: byTop4[0] || null,
    leaderboard: byPoints
  };
}

/* ==================== 4-ROUND TOURNAMENT FLOW AUTOMATION ==================== */
function checkDuplicatesInRound(roundId) {
  const issues = [];
  const rd = STATE.rounds[roundId];
  const gCount = getGroupGameCount(roundId);
  rd.groups.forEach(g => {
    const { dupWarnings } = detectGroupDuplicates(g, gCount);
    dupWarnings.forEach(w => issues.push(`${g.name} — ${w}`));
  });
  return issues;
}

function advanceRound1To2() {
  if (!requirePinUnlocked()) return;
  if (!isRound1OverallComplete()) {
    if (!confirm('Cảnh báo: Vòng 1 chưa nhập đủ điểm tất cả 4 ván ở 5 bảng A–E.\n\nBạn có chắc vẫn muốn chốt Vòng 1 và chia bảng Vòng 2 ngay bây giờ?')) return;
  }
  const dups = checkDuplicatesInRound(1);
  if (dups.length) {
    if (!confirm(`Cảnh báo: Còn lỗi trùng thứ hạng ở Vòng 1:\n- ${dups.slice(0, 5).join('\n- ')}\n\nBạn có chắc vẫn muốn chốt Vòng 1?`)) return;
  }
  if (STATE.rounds[2].groups.length > 0) {
    if (!confirm('Vòng 2 đã có dữ liệu! Chốt lại Vòng 1 sẽ TẠO LẠI 4 bảng Vòng 2 (Bảng A–D) và cập nhật lại Sơ đồ chỗ ngồi Vòng 2 (có thể Ctrl+Z để hoàn tác). Tiếp tục?')) return;
  }

  pushUndoSnapshot();
  const overall = computeRound1Overall().filter(r => !r.isDQ);
  const top32 = overall.slice(0, 32);

  const buckets = [[], [], [], []];
  top32.forEach((entry, idx) => {
    STATE.players[entry.pid].seedR1 = idx + 1;
    const row = Math.floor(idx / 4);
    const pos = idx % 4;
    const gIdx = (row % 2 === 0) ? pos : (3 - pos);
    buckets[gIdx].push(entry.pid);
  });

  const r2Letters = ['A', 'B', 'C', 'D'];
  STATE.rounds[2].groups = buckets.map((pids, i) => {
    const letter = r2Letters[i];
    const scores = {};
    pids.forEach(pid => { scores[pid] = [null, null, null, null]; });
    return {
      id: `R2-${letter}`,
      name: `Bảng ${letter}`,
      shortName: letter,
      size: pids.length,
      roomId: `DNU-R2-${letter}`,
      roomPass: '2026',
      status: 'playing',
      playerIds: pids,
      scores,
      proofs: {},
      refereeName: ''
    };
  });

  // Auto-arrange Round 2 seating chart:
  // Bên Trái: Bảng A = Dãy 1 (Hàng 2..10), Bảng B = Dãy 4 (Hàng 2..10)
  // Bên Phải: Bảng C = Dãy 1 (Hàng 2..10), Bảng D = Dãy 4 (Hàng 2..10)
  if (!STATE.seating) STATE.seating = createDefaultSeating(STATE.players);
  if (!STATE.seating.byRound) STATE.seating.byRound = { 1: deepClone(STATE.seating.assignments || {}), 2: {} };
  const r2Seating = buildRound2SeatingAssignments(STATE.rounds[2].groups);
  STATE.seating.byRound[2] = r2Seating;
  STATE.seating.activeRound = 2;
  STATE.seating.assignments = deepClone(r2Seating);
  if (typeof seatingViewRound !== 'undefined') seatingViewRound = 2;

  STATE.rounds[1].locked = true;
  STATE.activeView = 'round';
  STATE.activeRound = 2;
  STATE.activeSubTab = 'R2-A';
  addAudit('ADVANCE', 'Chốt Vòng 1 -> Chia 32 VĐV vào 4 Bảng Vòng 2 (A, B, C, D) & Tự động xếp sơ đồ chỗ ngồi Vòng 2 (Trái D1/D4, Phải D1/D4, Hàng 2-10).');
  saveState();
  renderAll();
  showToast('Đã chốt Vòng 1, chia 4 Bảng A–D Vòng 2 và tự động xếp sơ đồ chỗ ngồi Vòng 2!', 'success');
}

function advanceRound2To3() {
  if (!requirePinUnlocked()) return;
  if (!STATE.rounds[2].groups.length) return;
  const dups = checkDuplicatesInRound(2);
  if (dups.length) {
    if (!confirm(`Cảnh báo: Còn lỗi trùng thứ hạng ở Vòng 2:\n- ${dups.slice(0, 5).join('\n- ')}\n\nTiếp tục?`)) return;
  }
  if (STATE.rounds[3].groups.length > 0) {
    if (!confirm('Vòng 3 (Bán Kết) đã có dữ liệu! Chốt lại Vòng 2 sẽ tạo lại 2 bảng Bán kết. Tiếp tục?')) return;
  }

  pushUndoSnapshot();
  const tiered = [];
  STATE.rounds[2].groups.forEach((g, gIdx) => {
    const { rows } = computeGroupStandings(g, 2);
    rows.filter(r => !r.isDQ).slice(0, 4).forEach(r => tiered.push({ ...r, srcGroupIdx: gIdx }));
  });
  tiered.sort((a, b) => (a.rank !== b.rank) ? (a.rank - b.rank) : compareRiotTiebreaker(a, b));

  const sfBuckets = [[], []];
  tiered.forEach((entry, idx) => {
    STATE.players[entry.pid].seedR2 = idx + 1;
    const row = Math.floor(idx / 2);
    const pos = idx % 2;
    const target = (row % 2 === 0) ? pos : (1 - pos);
    sfBuckets[target].push(entry.pid);
  });

  STATE.rounds[3].groups = sfBuckets.map((pids, i) => {
    const scores = {};
    pids.forEach(pid => { scores[pid] = [null, null, null, null]; });
    return {
      id: `R3-${i + 1}`,
      name: `Bán kết ${i + 1}`,
      shortName: `BK${i + 1}`,
      size: pids.length,
      roomId: `DNU-SF-0${i + 1}`,
      roomPass: '2026',
      status: 'playing',
      playerIds: pids,
      scores,
      proofs: {},
      refereeName: ''
    };
  });

  STATE.rounds[2].locked = true;
  STATE.activeView = 'round';
  STATE.activeRound = 3;
  STATE.activeSubTab = 'R3-1';
  addAudit('ADVANCE', 'Chốt Vòng 2 & Chia 16 VĐV vào 2 Bảng Bán kết.');
  saveState();
  renderAll();
  showToast('Đã chốt Vòng 2 & tạo 2 Bảng Bán Kết (16 VĐV)!', 'success');
}

function advanceRound3To4() {
  if (!requirePinUnlocked()) return;
  if (!STATE.rounds[3].groups.length) return;
  const dups = checkDuplicatesInRound(3);
  if (dups.length) {
    if (!confirm(`Cảnh báo: Còn lỗi trùng thứ hạng ở Vòng Bán Kết:\n- ${dups.slice(0, 5).join('\n- ')}\n\nTiếp tục?`)) return;
  }
  if (STATE.rounds[4].groups.length > 0) {
    if (!confirm('Chung Kết đã có dữ liệu! Chốt lại Bán Kết sẽ tạo lại Sảnh Chung Kết và reset điểm về 0. Tiếp tục?')) return;
  }

  pushUndoSnapshot();
  const finalists = [];
  STATE.rounds[3].groups.forEach(g => {
    const { rows } = computeGroupStandings(g, 3);
    rows.filter(r => !r.isDQ).slice(0, 4).forEach(r => finalists.push(r));
  });
  finalists.sort((a, b) => (a.rank !== b.rank) ? (a.rank - b.rank) : compareRiotTiebreaker(a, b));

  const gCount = getGroupGameCount(4);
  const pids = finalists.map((f, idx) => {
    STATE.players[f.pid].seedR3 = idx + 1;
    return f.pid;
  });
  const scores = {};
  pids.forEach(pid => { scores[pid] = Array(gCount).fill(null); });

  STATE.rounds[4].groups = [{
    id: 'R4-F',
    name: 'CHUNG KẾT TỔNG',
    shortName: 'CK',
    size: pids.length,
    roomId: 'DNU-FINAL-2026',
    roomPass: 'CHAMP',
    status: 'playing',
    playerIds: pids,
    scores,
    proofs: {},
    refereeName: ''
  }];

  STATE.rounds[3].locked = true;
  STATE.activeView = 'round';
  STATE.activeRound = 4;
  STATE.activeSubTab = 'R4-F';
  addAudit('ADVANCE', 'Chốt Vòng 3 (Bán Kết) & Đưa 8 VĐV vào Chung Kết Tổng (reset điểm về 0).');
  saveState();
  renderAll();
  showToast('Đã chốt Bán Kết! 8 VĐV bước vào Chung Kết Tổng!', 'success');
}

/* ==================== PENALTY RULES, DEPOSIT & VIOLATION ENGINE ==================== */
function getPlayerDepositBase(pid) {
  const p = STATE.players[pid];
  if (p && p.deposit !== null && p.deposit !== undefined && p.deposit !== '') {
    return Math.max(0, Number(p.deposit) || 0);
  }
  return Math.max(0, Number(STATE.settings.defaultDeposit ?? 100000));
}

function getPriorOffenseCount(pid, ruleCode) {
  return (STATE.violations || []).filter(v => v.pid === pid && v.ruleCode === ruleCode).length;
}

function evaluateViolationOutcome(pid, ruleCode, opts = {}) {
  const rule = PENALTY_RULES.find(r => r.code === ruleCode) || PENALTY_RULES[0];
  const baseDeposit = getPlayerDepositBase(pid);
  const offenseCount = getPriorOffenseCount(pid, ruleCode) + 1;
  const lateOver30 = !!opts.lateOver30;
  const gameIdx = opts.gameIdx != null ? Number(opts.gameIdx) : 0;
  const customFine = opts.customFine != null ? Number(opts.customFine) : 30000;

  let fineAmount = 0;
  let finePercent = 0;
  let voidGame = false;
  let setLastPlace = false;
  let disqualify = false;
  let actionSummary = '';
  let severity = 'warn';

  switch (ruleCode) {
    case 'LATE':
      if (lateOver30) {
        disqualify = true;
        severity = 'dq';
        actionSummary = 'Đi muộn sau 30 phút -> Loại khỏi giải (DQ)';
      } else {
        voidGame = true;
        fineAmount = 50000;
        severity = 'fine';
        actionSummary = `Huỷ kết quả Ván ${gameIdx + 1} (0 điểm) + Trừ 50.000đ tiền cọc`;
      }
      break;

    case 'LEAVE_AREA':
      if (offenseCount === 1) {
        severity = 'warn';
        actionSummary = 'Lần 1: Cảnh cáo';
      } else if (offenseCount === 2) {
        fineAmount = 30000;
        severity = 'fine';
        actionSummary = 'Lần 2: Trừ 30.000đ tiền cọc';
      } else if (offenseCount === 3) {
        fineAmount = 50000;
        severity = 'fine';
        actionSummary = 'Lần 3: Trừ 50.000đ tiền cọc';
      } else {
        disqualify = true;
        finePercent = 100;
        fineAmount = baseDeposit;
        severity = 'dq';
        actionSummary = `Tái phạm (Lần ${offenseCount}): Loại khỏi giải (DQ) + Trừ 100% tiền cọc (${formatVnd(baseDeposit)})`;
      }
      break;

    case 'WRONG_ACC':
      if (offenseCount === 1) {
        fineAmount = 10000;
        severity = 'fine';
        actionSummary = 'Lần 1: Cảnh cáo + Trừ 10.000đ tiền cọc';
      } else if (offenseCount === 2) {
        fineAmount = 30000;
        severity = 'fine';
        actionSummary = 'Lần 2: Trừ 30.000đ tiền cọc';
      } else if (offenseCount === 3) {
        fineAmount = 50000;
        severity = 'fine';
        actionSummary = 'Lần 3: Trừ 50.000đ tiền cọc';
      } else {
        disqualify = true;
        severity = 'dq';
        actionSummary = `Tái phạm (Lần ${offenseCount}): Loại khỏi giải (DQ)`;
      }
      break;

    case 'IMPERSONATE':
    case 'CHEAT_TOOL':
    case 'SHARE_ACC':
    case 'QUIT':
      disqualify = true;
      severity = 'dq';
      actionSummary = `${rule.title} -> Loại khỏi giải (DQ)`;
      break;

    case 'HARASSMENT':
      if (offenseCount === 1) {
        severity = 'warn';
        actionSummary = 'Lần 1: Cảnh cáo';
      } else if (offenseCount === 2) {
        finePercent = 50;
        fineAmount = Math.round(baseDeposit * 0.5);
        severity = 'fine';
        actionSummary = `Lần 2: Trừ 50% tiền cọc (${formatVnd(fineAmount)})`;
      } else {
        disqualify = true;
        severity = 'dq';
        actionSummary = `Lần ${offenseCount}: Loại khỏi giải (DQ)`;
      }
      break;

    case 'TEAMING':
      disqualify = true;
      finePercent = 100;
      fineAmount = baseDeposit;
      severity = 'dq';
      actionSummary = `Loại khỏi giải ngay lập tức (DQ) + Tịch thu 100% cọc (${formatVnd(baseDeposit)})`;
      break;

    case 'EARLY_FF':
      setLastPlace = true;
      fineAmount = Math.min(50000, Math.max(30000, customFine || 30000));
      severity = 'fine';
      actionSummary = `Hủy điểm Ván ${gameIdx + 1} (tính hạng 8) + Trừ ${formatVnd(fineAmount)} tiền cọc`;
      break;

    case 'BUG_ABUSE':
      if (offenseCount === 1) {
        setLastPlace = true;
        finePercent = 50;
        fineAmount = Math.round(baseDeposit * 0.5);
        severity = 'fine';
        actionSummary = `Lần 1: Tính hạng 8 Ván ${gameIdx + 1} + Trừ 50% cọc (${formatVnd(fineAmount)})`;
      } else {
        disqualify = true;
        severity = 'dq';
        actionSummary = `Tái phạm (Lần ${offenseCount}): Loại khỏi giải (DQ)`;
      }
      break;

    case 'SCREEN_CHEAT':
      if (offenseCount === 1) {
        fineAmount = 30000;
        severity = 'fine';
        actionSummary = 'Lần 1: Cảnh cáo + Trừ 30.000đ tiền cọc';
      } else {
        disqualify = true;
        severity = 'dq';
        actionSummary = `Lần ${offenseCount}: Loại khỏi giải (DQ)`;
      }
      break;
  }

  // Mọi trường hợp bị Loại khỏi giải (DQ — bao gồm Tự ý bỏ giải, đi muộn >30p, gian lận...) đều trừ 100% cọc ngay lập tức
  if (disqualify && fineAmount < baseDeposit) {
    finePercent = 100;
    fineAmount = baseDeposit;
    if (!actionSummary.includes('100%')) {
      actionSummary += ` + Trừ 100% tiền cọc (${formatVnd(baseDeposit)})`;
    }
  }

  return { rule, offenseCount, baseDeposit, fineAmount, finePercent, voidGame, setLastPlace, disqualify, actionSummary, severity };
}

function getPlayerViolationSummary(pid) {
  const list = (STATE.violations || []).filter(v => v.pid === pid);
  const depositBase = getPlayerDepositBase(pid);
  let totalFine = 0;
  let hasFullForfeit = false;
  list.forEach(v => {
    if (v.finePercent === 100 || v.disqualified) hasFullForfeit = true;
    totalFine += Number(v.fineAmount || 0);
  });
  const isDQ = STATE.players[pid]?.status === 'dq' || list.some(v => v.disqualified);
  if (isDQ) hasFullForfeit = true;
  const effectiveFine = hasFullForfeit ? depositBase : Math.min(depositBase, totalFine);
  const depositRemaining = Math.max(0, depositBase - effectiveFine);
  return {
    count: list.length,
    totalFine: effectiveFine,
    rawTotalFine: totalFine,
    depositBase,
    depositRemaining,
    isDQ,
    violations: list
  };
}
