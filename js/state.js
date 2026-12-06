/* ============================================================================
   DAINAM GAMES 2026 — STATE, ROSTER, MATCH PROOFS, LIVE SYNC & UTILITIES
   ============================================================================ */

const STORAGE_KEY = 'DAINAM_GAMES_2026_TFT_STATE_V1';
const SYNC_CHANNEL_NAME = 'dainam_games_2026_sync';

// ĐỒNG BỘ ĐA THIẾT BỊ (FIREBASE REALTIME DATABASE - MIỄN PHÍ):
// Dán URL Realtime Database của bạn vào đây (VD: 'https://dainam-tft-default-rtdb.asia-southeast1.firebasedatabase.app')
// Để trống '' nếu chỉ chạy cục bộ trên 1 máy (localStorage + BroadcastChannel).
const FIREBASE_DB_URL = 'https://tftdainamgame-default-rtdb.asia-southeast1.firebasedatabase.app';



// LƯU TRỮ ẢNH MINH CHỨNG & DATA VĨNH VIỄN TRÊN GOOGLE DRIVE:
// Thư mục đích: https://drive.google.com/drive/folders/1dFNetemnPAJBeGa0X_lCLGU2cgmPVZq5?usp=sharing
const DRIVE_FOLDER_ID = '1dFNetemnPAJBeGa0X_lCLGU2cgmPVZq5';
const DRIVE_FOLDER_URL = 'https://drive.google.com/drive/folders/1dFNetemnPAJBeGa0X_lCLGU2cgmPVZq5?usp=sharing';
// Dán URL Web App Google Apps Script (https://script.google.com/macros/s/.../exec) vào đây hoặc nhập trực tiếp trong "Cài đặt hệ thống"
const DEFAULT_DRIVE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycby4b2082XqVfmTPrG4TRuriPsNi0kuzQtcuw33JCLtczuno1oPePsFkx5FlpgXf7iV_Rw/exec';

const EVENT_INFO = {
  date: 'Chủ nhật, ngày 06/12/2026',
  venue: 'Đại học Đại Nam — Hội trường 1, Giảng đường 1',
  checkinTime: '08:00 - 08:30',
  startTime: '08:35',
  breakPer2Games: 'Cách 2 game nghỉ 3 phút',
  breakPerRound: 'Cách mỗi vòng nghỉ 5 phút'
};

let syncChannel = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    syncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
  }
} catch (e) { }

const INITIAL_ROSTER = {
  A: [
    'Nguyễn Văn Tuấn Anh', 'Nguyễn Hữu Tuấn', 'Trịnh Đăng Phi', 'Nguyễn Đức Lâm',
    'Phan Hiệp Quyền', 'Phạm Hoàng Quân', 'Nguyễn Duy Bảo', 'Nguyễn Đăng Lộc'
  ],
  B: [
    'Phạm Anh Đức', 'Trần Văn Quyền', 'Nguyễn Đại Nghĩa', 'Võ Minh Hiếu',
    'Trương Gia Bình', 'Nguyễn Mạnh Tuấn', 'Nguyễn Thành Long', 'Nguyễn Hữu Ngọc Kiệt'
  ],
  C: [
    'Vũ Thành Đạt', 'Nguyễn Đức Dương', 'Hoàng Duy Anh', 'Hoàng Quang Minh',
    'Lưu Tùng Dương', 'Vũ Tiến Anh', 'Thèn Kim Phi Hùng'
  ],
  D: [
    'Cao Minh Hưng', 'Đỗ Thành Nam', 'Đặng Đình Lâm', 'Nguyễn Duy Mạnh',
    'Hồ Hải Anh', 'Lê Khắc Tuyến', 'Nguyễn Gia Huy'
  ],
  E: [
    'Lương Gia Bảo', 'Trần Văn Gia Lâm', 'Đặng Đình Tiến Đạt', 'Đoàn Duy Mạnh',
    'Phạm Thu Hà', 'Bùi Việt Hoàng', 'Hoàng Tuấn Tú'
  ]
};

// Dữ liệu chi tiết 37 tuyển thủ trích xuất từ Data/data.xlsx (SĐT, Lớp - Khoa, Mã sinh viên, Ingame)
const INITIAL_PLAYER_PROFILES = {
  // Bảng A
  'Nguyễn Văn Tuấn Anh': { phone: '0975375480', className: 'KT 20-01', studentId: '2074030006', ign: 'Ông Trùm Mafia#8386' },
  'Nguyễn Hữu Tuấn': { phone: '0389262569', className: 'TCNH 1902', studentId: '1974020132', ign: 'Demon small#0018' },
  'Trịnh Đăng Phi': { phone: '0979762006', className: 'Dược 18-02 - Khoa Dược', studentId: '1875020170', ign: 'qhwngdz#2007' },
  'Nguyễn Đức Lâm': { phone: '0326174150', className: 'CNTT 18-04', studentId: '1871020352', ign: '6226#aaaa' },
  'Phan Hiệp Quyền': { phone: '0362963756', className: 'Cko19-07', studentId: '1971030323', ign: 'Phan phq#1307' },
  'Phạm Hoàng Quân': { phone: '0963805931', className: 'QTKD 20-02', studentId: '2074010145', ign: 'Ph HoangQuan#Quan' },
  'Nguyễn Duy Bảo': { phone: '0379384014', className: 'Ngôn Ngữ Trung', studentId: '2077020090', ign: 'dbaoo#1401' },
  'Nguyễn Đăng Lộc': { phone: '0774266873', className: 'KHMT 20-01 - Công nghệ thông tin', studentId: '2071040013', ign: 'iCe#Vie' },

  // Bảng B
  'Phạm Anh Đức': { phone: '0378396335', className: 'Yk 19-03', studentId: '1975030054', ign: 'Dzs1tg#1301' },
  'Trần Văn Quyền': { phone: '0399883663', className: 'Dược - 18-02', studentId: '1875020184', ign: 'Quyendz#12116' },
  'Nguyễn Đại Nghĩa': { phone: '0388113160', className: 'TCNH 1902', studentId: '1974020093', ign: 'Nghia1342#5654' },
  'Võ Minh Hiếu': { phone: '0389198185', className: 'TĐH 20-03 - Khoa Công Nghệ Bán Dẫn', studentId: '2071080057', ign: 'hiếu wae tàu# CBI' },
  'Trương Gia Bình': { phone: '0977928225', className: 'YK1701', studentId: '1775030017', ign: 'FyN#3939' },
  'Nguyễn Mạnh Tuấn': { phone: '0904352101', className: 'Ngôn ngữ và văn hóa Trung Quốc', studentId: '1977021326', ign: 'Hiệp sĩ gấu' },
  'Nguyễn Thành Long': { phone: '0522806168', className: 'Công nghệ tài chính 20-01', studentId: '2074120007', ign: 'longnopro#1405' },
  'Nguyễn Hữu Ngọc Kiệt': { phone: '0376147531', className: 'TT 20-01', studentId: '2077020289', ign: 'bankhongthichtoi#0208' },

  // Bảng C
  'Vũ Thành Đạt': { phone: '0928995981', className: 'TCNH-1901 - Khoa Tài Chính Ngân Hàng', studentId: '1974020023', ign: 'ngumadan22' },
  'Nguyễn Đức Dương': { phone: '0382502138', className: 'KHMT-1701', studentId: '1771040008', ign: 'Duonggg#4321' },
  'Hoàng Duy Anh': { phone: '0373085360', className: 'Lớp 19-01 - Mỹ Thuật Thiết Kế', studentId: '1972010029', ign: 'Liệt Dương Công Tử#HDA' },
  'Hoàng Quang Minh': { phone: '0869801669', className: 'Ngôn Ngữ Trung', studentId: '1877020725', ign: '当盗宗上王者' },
  'Lưu Tùng Dương': { phone: '0399268824', className: '19-05 Logistics', studentId: '1974060069', ign: 'Akaza#Oyuki' },
  'Vũ Tiến Anh': { phone: '0847222008', className: 'Yk 20-01', studentId: '2075030006', ign: 'Gamevuive' },
  'Thèn Kim Phi Hùng': { phone: '0898661899', className: 'CNTT-18-04', studentId: '1871020280', ign: 'Capybara#11102' },

  // Bảng D
  'Cao Minh Hưng': { phone: '0398676810', className: 'KHMT 18-01', studentId: '1871020285', ign: 'Miuiu#1310' },
  'Đỗ Thành Nam': { phone: '0963476884', className: '20-04 TĐH', studentId: '2071080116', ign: 'namdipri11#VIP' },
  'Đặng Đình Lâm': { phone: '0869887128', className: '20-04 CNTT', studentId: '2071020114', ign: 'EmKoYêuAnhNữaRồi#2112' },
  'Nguyễn Duy Mạnh': { phone: '0386609204', className: 'CNTT 17-09', studentId: '1771020463', ign: 'mn1#1703' },
  'Hồ Hải Anh': { phone: '0962695188', className: 'TT K20-10', studentId: '2077020026', ign: 'EmHoaTFT#6789' },
  'Lê Khắc Tuyến': { phone: '0354098072', className: 'Marketing 18-01', studentId: '1871020642', ign: 'I miss Her#LKTT' },
  'Nguyễn Gia Huy': { phone: '0977712297', className: '20-07 NN và VH Trung Quốc', studentId: '2077020255', ign: 'Hyunn#22082' },

  // Bảng E
  'Lương Gia Bảo': { phone: '0865960080', className: '19-05_Logistics', studentId: '1974060031', ign: 'Ｌẩｕ Ｃｕａ Đ ồｎｇ#Telee' },
  'Trần Văn Gia Lâm': { phone: '0981918927', className: 'Marketing 19-05', studentId: '1974090234', ign: 'LờCóNY#2836' },
  'Đặng Đình Tiến Đạt': { phone: '0972943206', className: 'YK19-03', studentId: '1975030046', ign: 'BWs inn#2024' },
  'Đoàn Duy Mạnh': { phone: '0975815342', className: 'CNTT 19-08', studentId: '1971020309', ign: 'Anh trai nb#2007' },
  'Phạm Thu Hà': { phone: '0363460233', className: 'TT18-26 Khoa Ngôn ngữ và Văn hoá Trung Quốc', studentId: '1877020300', ign: '吃分不吃鸡' },
  'Bùi Việt Hoàng': { phone: '0934546383', className: '1904 QTKD', studentId: '1774010116', ign: 'Sủi Dìn#TFT' },
  'Hoàng Tuấn Tú': { phone: '0368350068', className: 'TCNH 1902', studentId: '1974020130', ign: 'Đứa con Hư#1232' }
};

const DEFAULT_SCHEDULE = [
  { id: 'S1', time: '08:00 - 08:30', title: 'Check-in tuyển thủ, kiểm tra Thẻ SV / CCCD & ổn định vị trí ngồi', stage: 'Check-in', status: 'upcoming' },
  { id: 'S2', time: '08:35', title: 'Bắt đầu thi đấu — Vòng 1 (5 Bảng A–E, 4 ván, chọn Top 32 | Cách 2 game nghỉ 3 phút)', stage: 'Vòng 1', status: 'upcoming' },
  { id: 'S3', time: 'Nghỉ 5 phút', title: 'Nghỉ chuyển vòng (5 phút) & Chia bảng Vòng 2 (Snake Seeding)', stage: 'Nghỉ vòng', status: 'upcoming' },
  { id: 'S4', time: 'Vòng 2', title: 'Vòng 2 (4 Bảng, 4 ván, chọn Top 16 | Cách 2 game nghỉ 3 phút)', stage: 'Vòng 2', status: 'upcoming' },
  { id: 'S5', time: 'Nghỉ 5 phút', title: 'Nghỉ chuyển vòng (5 phút) & Chia bảng Bán Kết', stage: 'Nghỉ vòng', status: 'upcoming' },
  { id: 'S6', time: 'Bán Kết', title: 'Vòng 3 — Bán Kết (2 Bảng, 4 ván, chọn Top 8 | Cách 2 game nghỉ 3 phút)', stage: 'Bán Kết', status: 'upcoming' },
  { id: 'S7', time: 'Nghỉ 5 phút', title: 'Nghỉ chuyển vòng (5 phút) chuẩn bị Chung Kết Tổng', stage: 'Nghỉ vòng', status: 'upcoming' },
  { id: 'S8', time: 'Chung Kết', title: 'Vòng 4 — Chung Kết Tổng (Top 8 Checkmate 20 điểm | Cách 2 game nghỉ 3 phút) & Trao giải', stage: 'Chung Kết', status: 'upcoming' }
];

const DEFAULT_PRIZES = [
  { id: 'PR1', rankLabel: 'Giải Nhất', qty: 1, reward: '2.000.000đ + Mockup', note: 'Quán quân DAINAM GAMES 2026' },
  { id: 'PR2', rankLabel: 'Giải Nhì', qty: 1, reward: '1.500.000đ + Mockup', note: 'Á quân Chung kết tổng' },
  { id: 'PR3', rankLabel: 'Giải Ba', qty: 1, reward: '1.000.000đ + Mockup', note: 'Quý quân Chung kết tổng' }
];

// Official Seating Map: SƠ ĐỒ CHỖ NGỒI HT1 GD 2 (37 players across Left & Right wings, cols 1-4, rows 2-11)
// Seat key format: "<Wing>-<Col>-<Row>" where Wing is 'L' (Khu Trái) or 'R' (Khu Phải), Col is 1..4, Row is 1..12
const INITIAL_SEATING_LAYOUT = [
  // Khu Trái — Dãy 1 (Bảng A: Hàng 2..9 + Bảng E: Hàng 10)
  { key: 'L-1-2', name: 'Nguyễn Văn Tuấn Anh', group: 'A' },
  { key: 'L-1-3', name: 'Nguyễn Hữu Tuấn', group: 'A' },
  { key: 'L-1-4', name: 'Trịnh Đăng Phi', group: 'A' },
  { key: 'L-1-5', name: 'Nguyễn Đức Lâm', group: 'A' },
  { key: 'L-1-6', name: 'Phan Hiệp Quyền', group: 'A' },
  { key: 'L-1-7', name: 'Phạm Hoàng Quân', group: 'A' },
  { key: 'L-1-8', name: 'Nguyễn Duy Bảo', group: 'A' },
  { key: 'L-1-9', name: 'Nguyễn Đăng Lộc', group: 'A' },
  { key: 'L-1-10', name: 'Lương Gia Bảo', group: 'E' },

  // Khu Trái — Dãy 4 (Bảng B: Hàng 2..9 + Bảng E: Hàng 10..11)
  { key: 'L-4-2', name: 'Phạm Anh Đức', group: 'B' },
  { key: 'L-4-3', name: 'Trần Văn Quyền', group: 'B' },
  { key: 'L-4-4', name: 'Nguyễn Đại Nghĩa', group: 'B' },
  { key: 'L-4-5', name: 'Võ Minh Hiếu', group: 'B' },
  { key: 'L-4-6', name: 'Trương Gia Bình', group: 'B' },
  { key: 'L-4-7', name: 'Nguyễn Mạnh Tuấn', group: 'B' },
  { key: 'L-4-8', name: 'Nguyễn Thành Long', group: 'B' },
  { key: 'L-4-9', name: 'Nguyễn Hữu Ngọc Kiệt', group: 'B' },
  { key: 'L-4-10', name: 'Đặng Đình Tiến Đạt', group: 'E' },
  { key: 'L-4-11', name: 'Trần Văn Gia Lâm', group: 'E' },

  // Khu Phải — Dãy 1 (Bảng C: Hàng 2..8 + Bảng E: Hàng 9..10)
  { key: 'R-1-2', name: 'Vũ Thành Đạt', group: 'C' },
  { key: 'R-1-3', name: 'Nguyễn Đức Dương', group: 'C' },
  { key: 'R-1-4', name: 'Hoàng Duy Anh', group: 'C' },
  { key: 'R-1-5', name: 'Hoàng Quang Minh', group: 'C' },
  { key: 'R-1-6', name: 'Lưu Tùng Dương', group: 'C' },
  { key: 'R-1-7', name: 'Vũ Tiến Anh', group: 'C' },
  { key: 'R-1-8', name: 'Thèn Kim Phi Hùng', group: 'C' },
  { key: 'R-1-9', name: 'Đoàn Duy Mạnh', group: 'E' },
  { key: 'R-1-10', name: 'Phạm Thu Hà', group: 'E' },

  // Khu Phải — Dãy 4 (Bảng D: Hàng 2..8 + Bảng E: Hàng 9..10)
  { key: 'R-4-2', name: 'Cao Minh Hưng', group: 'D' },
  { key: 'R-4-3', name: 'Đỗ Thành Nam', group: 'D' },
  { key: 'R-4-4', name: 'Đặng Đình Lâm', group: 'D' },
  { key: 'R-4-5', name: 'Nguyễn Duy Mạnh', group: 'D' },
  { key: 'R-4-6', name: 'Hồ Hải Anh', group: 'D' },
  { key: 'R-4-7', name: 'Lê Khắc Tuyến', group: 'D' },
  { key: 'R-4-8', name: 'Nguyễn Gia Huy', group: 'D' },
  { key: 'R-4-9', name: 'Bùi Việt Hoàng', group: 'E' },
  { key: 'R-4-10', name: 'Hoàng Tuấn Tú', group: 'E' }
];

function createDefaultSeating(playersMap) {
  const byName = {};
  Object.values(playersMap || {}).forEach(p => {
    if (p.originalName) byName[p.originalName] = p.id;
    if (p.name) byName[p.name] = p.id;
  });
  const r1Assignments = {};
  INITIAL_SEATING_LAYOUT.forEach(item => {
    const pid = byName[item.name];
    if (pid) r1Assignments[item.key] = pid;
  });
  return {
    venueTitle: 'SƠ ĐỒ CHỖ NGỒI HT1 GD 1',
    activeRound: 1,
    assignments: deepClone(r1Assignments),
    byRound: {
      1: r1Assignments,
      2: {}
    }
  };
}

// Round 2 vertical seating:
// Bên Trái: Bảng A = Dãy 1 (Hàng 2..10), Bảng B = Dãy 4 (Hàng 2..10)
// Bên Phải: Bảng C = Dãy 1 (Hàng 2..10), Bảng D = Dãy 4 (Hàng 2..10)
const ROUND2_SEAT_COLUMNS = [
  { letter: 'A', wing: 'L', col: 1, startRow: 2, endRow: 10 },
  { letter: 'B', wing: 'L', col: 4, startRow: 2, endRow: 10 },
  { letter: 'C', wing: 'R', col: 1, startRow: 2, endRow: 10 },
  { letter: 'D', wing: 'R', col: 4, startRow: 2, endRow: 10 }
];

function buildRound2SeatingAssignments(r2Groups) {
  const assignments = {};
  (r2Groups || []).slice(0, 4).forEach((group, idx) => {
    const spec = ROUND2_SEAT_COLUMNS[idx];
    if (!spec) return;
    let row = spec.startRow;
    (group.playerIds || []).forEach(pid => {
      if (row <= spec.endRow) {
        assignments[`${spec.wing}-${spec.col}-${row}`] = pid;
        row++;
      }
    });
  });
  return assignments;
}

function getPlayerRoundGroupLetter(pid, roundId = 1) {
  if (roundId === 2 && STATE?.rounds?.[2]?.groups?.length) {
    const letters = ['A', 'B', 'C', 'D'];
    for (let i = 0; i < STATE.rounds[2].groups.length; i++) {
      const g = STATE.rounds[2].groups[i];
      if ((g.playerIds || []).includes(pid)) {
        return letters[i] || g.shortName || 'A';
      }
    }
  }
  return STATE?.players?.[pid]?.initialGroup || 'A';
}

function getSeatingAssignmentsForRound(roundId = null) {
  if (!STATE?.seating) return {};
  const r = roundId || STATE.seating.activeRound || 1;
  if (STATE.seating.byRound && STATE.seating.byRound[r]) {
    return STATE.seating.byRound[r];
  }
  return r === 1 ? (STATE.seating.assignments || {}) : {};
}

function parseSeatKey(key) {
  if (!key) return null;
  const parts = String(key).split('-');
  if (parts.length !== 3) return null;
  const wing = parts[0];
  const col = Number(parts[1]);
  const row = Number(parts[2]);
  const wingLabel = wing === 'L' ? 'Khu Trái' : 'Khu Phải';
  return {
    key,
    wing,
    wingLabel,
    col,
    row,
    label: `${wingLabel} — Dãy ${col}, Hàng ${row}`,
    shortLabel: `${wing === 'L' ? 'Trái' : 'Phải'} D${col}-H${row}`
  };
}

function getPlayerSeatInfo(pid, roundId = null) {
  const targetRound = roundId || STATE?.seating?.activeRound || (STATE?.rounds?.[2]?.groups?.length ? 2 : 1);
  const assign = getSeatingAssignmentsForRound(targetRound);
  for (const [key, assignedPid] of Object.entries(assign)) {
    if (assignedPid === pid) {
      const parsed = parseSeatKey(key);
      if (parsed) {
        parsed.roundId = targetRound;
        parsed.groupLetter = getPlayerRoundGroupLetter(pid, targetRound);
      }
      return parsed;
    }
  }
  return null;
}

const PENALTY_FOOTNOTE = 'Lưu ý: Trong mọi trường hợp phát sinh tranh chấp ngoài bảng quy định trên, quyết định của Ban Tổ Chức (BTC) Dainam Games là quyết định cuối cùng. Tiền cọc sẽ được hoàn trả 100% sau khi giải đấu kết thúc nếu VĐV không vi phạm các điều khoản tịch thu cọc.';

const PENALTY_RULES = [
  {
    stt: 1,
    code: 'LATE',
    title: 'Đi muộn',
    summary: 'Huỷ kết quả ván đấu đi muộn + trừ 50k từ cọc. Đi muộn sau 30 phút loại khỏi giải.',
    lines: ['Huỷ kết quả ván đấu đi muộn + trừ 50k từ cọc. Đi muộn sau 30 phút loại khỏi giải.'],
    hasLateOption: true,
    needsGame: true
  },
  {
    stt: 2,
    code: 'LEAVE_AREA',
    title: 'Tự ý rời khu vực thi đấu',
    summary: 'Lần 1: Cảnh cáo | Lần 2: Trừ 30k từ cọc | Lần 3: Trừ 50k từ cọc | Tái phạm: Loại khỏi giải + trừ 100% cọc',
    lines: [
      'Lần 1: Cảnh cáo',
      'Lần 2: Trừ 30k từ cọc',
      'Lần 3: Trừ 50k từ cọc',
      'Tái phạm: Loại khỏi giải + trừ 100% cọc'
    ]
  },
  {
    stt: 3,
    code: 'WRONG_ACC',
    title: 'Sử dụng sai tài khoản thi đấu',
    summary: 'Lần 1: Cảnh cáo + trừ 10k từ cọc | Lần 2: Trừ 30k từ cọc | Lần 3: Trừ 50k từ cọc | Tái phạm: Loại khỏi giải',
    lines: [
      'Lần 1: Cảnh cáo + trừ 10k từ cọc',
      'Lần 2: Trừ 30k từ cọc',
      'Lần 3: Trừ 50k từ cọc',
      'Tái phạm: Loại khỏi giải'
    ]
  },
  {
    stt: 4,
    code: 'IMPERSONATE',
    title: 'Nhờ người khác thi đấu',
    summary: 'Loại khỏi giải',
    lines: ['Loại khỏi giải']
  },
  {
    stt: 5,
    code: 'CHEAT_TOOL',
    title: 'Sử dụng phần mềm, công cụ thứ 3',
    summary: 'Loại khỏi giải',
    lines: ['Loại khỏi giải']
  },
  {
    stt: 6,
    code: 'SHARE_ACC',
    title: 'Chia sẻ thông tin tài khoản thi đấu trái phép',
    summary: 'Loại khỏi giải',
    lines: ['Loại khỏi giải']
  },
  {
    stt: 7,
    code: 'HARASSMENT',
    title: 'Xúc phạm, quấy rối, đe doạ BTC, VĐV, trọng tài',
    summary: 'Lần 1: Cảnh cáo | Lần 2: Trừ 50% tiền cọc | Lần 3: Loại khỏi giải',
    lines: [
      'Lần 1: Cảnh cáo',
      'Lần 2: Trừ 50% tiền cọc',
      'Lần 3: Loại khỏi giải'
    ]
  },
  {
    stt: 8,
    code: 'QUIT',
    title: 'Tự ý bỏ giải',
    summary: 'Loại khỏi giải + trừ 100% cọc',
    lines: ['Loại khỏi giải + trừ 100% cọc']
  },
  {
    stt: 9,
    code: 'TEAMING',
    title: 'Bắt tay, dàn xếp tỷ số',
    subDesc: 'Teaming / Win-trading / Cố tình "nhả" bài, bán đội hình dâng top/máu, giữ bài hộ nhau',
    summary: 'Loại khỏi giải ngay lập tức + tịch thu 100% cọc',
    lines: ['Loại khỏi giải ngay lập tức + tịch thu 100% cọc']
  },
  {
    stt: 10,
    code: 'EARLY_FF',
    title: 'Tự ý đầu hàng (FF) sớm',
    subDesc: 'Cấm FF dưới mọi hình thức hoặc chỉ được FF sau vòng 4-1',
    summary: 'Hủy điểm ván đấu đó (tính hạng 8) + trừ 30k–50k tiền cọc',
    lines: ['Hủy điểm ván đấu đó (tính hạng 8) + trừ 30k–50k tiền cọc'],
    hasFineRange: true,
    needsGame: true
  },
  {
    stt: 11,
    code: 'BUG_ABUSE',
    title: 'Lợi dụng lỗi game (Bug Abuse)',
    subDesc: 'Cố tình kích hoạt lỗi mùa giải để trục lợi',
    summary: 'Lần 1: Tính hạng 8 ván đó + trừ 50% cọc | Tái phạm: Loại khỏi giải',
    lines: [
      'Lần 1: Tính hạng 8 ván đó + trừ 50% cọc',
      'Tái phạm: Loại khỏi giải'
    ],
    needsGame: true
  },
  {
    stt: 12,
    code: 'SCREEN_CHEAT',
    title: 'Gây mất trật tự, nhìn màn hình đối thủ',
    subDesc: 'Screen Cheating / Ghosting / Nhắc bài bằng ký hiệu',
    summary: 'Lần 1: Cảnh cáo + trừ 30k từ cọc | Lần 2: Loại khỏi giải',
    lines: [
      'Lần 1: Cảnh cáo + trừ 30k từ cọc',
      'Lần 2: Loại khỏi giải'
    ]
  }
];

function formatPenaltyRuleTitleHtml(r) {
  return `<strong>${escHtml(r.title)}</strong>${r.subDesc ? ` <span style="font-style:italic;font-weight:400;color:var(--text-muted);">(${escHtml(r.subDesc)})</span>` : ''}`;
}

function formatPenaltyRuleLinesHtml(r) {
  const arr = (r.lines && r.lines.length) ? r.lines : [r.summary];
  return arr.map(line => `<div style="padding:2px 0;">${escHtml(line)}</div>`).join('');
}

function formatVnd(amount) {
  const n = Math.round(Number(amount) || 0);
  return n.toLocaleString('vi-VN') + 'đ';
}

function getCheckinMeta(status, subName = '') {
  switch (status) {
    case 'checked_in': return { label: 'Đã check-in', badgeCls: 'badge-pass', selectCls: 'st-checked_in' };
    case 'late': return { label: 'Đến muộn', badgeCls: 'badge-pending', selectCls: 'st-late' };
    case 'absent': return { label: 'Vắng', badgeCls: 'badge-elim', selectCls: 'st-absent' };
    case 'sub': return { label: subName ? `Dự bị: ${subName}` : 'Dự bị', badgeCls: 'badge-playing', selectCls: 'st-sub' };
    case 'dq': return { label: 'Bị loại (DQ)', badgeCls: 'badge-elim', selectCls: 'st-absent' };
    case 'pending':
    default: return { label: 'Chưa check-in', badgeCls: 'badge-neutral', selectCls: 'st-pending' };
  }
}

let STATE = null;
let UNDO_STACK = [];
let REDO_STACK = [];
const MAX_HISTORY = 50;

// Timer runtime state
let timerRemaining = 300;
let timerInterval = null;
let timerRunning = false;

// Modal & Paste target refs
let currentSpotlightPid = null;
let currentSubEditPid = null;
let currentPlayerEditPid = null;
let activeProofPasteTarget = null; // { rid, gid, gameIdx }

// Tactical Whiteboard runtime state
let boardColor = '#eab308';
let boardEraser = false;
let boardStrokes = [];
let boardDrawing = false;

/* ==================== UTILITY HELPERS ==================== */
function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function escHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeVN(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function nowTimeStr() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

function showToast(msg, type = 'info') {
  const stack = document.getElementById('toastStack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s';
    setTimeout(() => el.remove(), 220);
  }, 3000);
}

function openModal(id) {
  document.getElementById(id)?.classList.add('open');
}
function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
}
function backdropClose(e, id) {
  if (e.target.id === id) closeModal(id);
}

// Compress uploaded/pasted screenshot cleanly so multiple match proofs fit smoothly in localStorage
function compressImageFile(fileOrDataUrl, maxWidth = 1280, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const loadImg = src => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? (maxWidth / img.width) : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Không thể đọc dữ liệu ảnh'));
      img.src = src;
    };

    if (typeof fileOrDataUrl === 'string') {
      loadImg(fileOrDataUrl);
    } else {
      const reader = new FileReader();
      reader.onload = e => loadImg(e.target.result);
      reader.onerror = () => reject(new Error('Lỗi đọc tệp ảnh'));
      reader.readAsDataURL(fileOrDataUrl);
    }
  });
}

/* ==================== PIN REFEREE PROTECTION ==================== */
function requirePinUnlocked() {
  if (STATE?.settings?.pinLocked) {
    showToast('Chế độ Trọng tài đang khóa PIN. Vui lòng nhập mã PIN để mở khóa.', 'warn');
    if (typeof openPinModal === 'function') openPinModal();
    return false;
  }
  return true;
}

/* ==================== STATE INITIALIZATION & PERSISTENCE ==================== */
function createInitialState() {
  const players = {};
  const r1Groups = [];
  let pCounter = 1;
  ['A', 'B', 'C', 'D', 'E'].forEach(letter => {
    const names = INITIAL_ROSTER[letter];
    const pids = [];
    const scores = {};
    names.forEach(name => {
      const id = 'P' + String(pCounter++).padStart(2, '0');
      const prof = INITIAL_PLAYER_PROFILES[name] || {};
      players[id] = {
        id,
        originalName: name,
        name,
        ign: prof.ign || '',
        studentId: prof.studentId || '',
        className: prof.className || '',
        phone: prof.phone || '',
        note: '',
        status: 'pending', // 'pending' (Chưa check-in) | 'checked_in' | 'late' | 'absent' | 'sub' | 'dq'
        subName: '',
        initialGroup: letter,
        deposit: null, // null -> inherits settings.defaultDeposit
        penalties: { 1: 0, 2: 0, 3: 0, 4: 0 },
        penaltyNotes: { 1: '', 2: '', 3: '', 4: '' },
        seedR1: null,
        seedR2: null,
        seedR3: null
      };
      pids.push(id);
      scores[id] = [null, null, null, null];
    });
    r1Groups.push({
      id: 'R1-' + letter,
      name: 'Bảng ' + letter,
      shortName: letter,
      size: names.length,
      roomId: `DNU-TFT-${letter}01`,
      roomPass: '2026',
      status: 'playing',
      playerIds: pids,
      scores,
      proofs: {}, // { [gameIdx]: { dataUrl, ts, note } }
      refereeName: ''
    });
  });

  return {
    version: 9,
    settings: {
      scale7: '8-2',
      finalsFormat: 'checkmate',
      finalsGames: 8,
      checkmateThreshold: 20,
      showScenarios: true,
      qrMode: 'auto_text',
      qrCustomUrl: '',
      timerDurationSec: 300,
      theme: 'dark',
      sidebarCollapsed: false,
      pinCode: 'dnutft2026',
      pinLocked: false,
      defaultDeposit: 100000,
      driveScriptUrl: DEFAULT_DRIVE_SCRIPT_URL
    },
    timer: {
      remainingSec: 300,
      running: false,
      targetTs: null
    },
    ledScene: {
      mode: 'poster', // 'poster' | 'overall' | 'group' | 'rooms' | 'finals' | 'celebration'
      roundId: 1,
      groupId: 'R1-A'
    },
    activeView: 'poster',
    activeRound: 1,
    activeSubTab: 'R1-A',
    players,
    rounds: {
      1: { id: 1, name: 'Vòng 1', desc: '37 VĐV → 32 VĐV', gamesCount: 4, locked: false, groups: r1Groups },
      2: { id: 2, name: 'Vòng 2', desc: '32 VĐV → 16 VĐV', gamesCount: 4, locked: false, groups: [] },
      3: { id: 3, name: 'Bán Kết', desc: '16 VĐV → 8 VĐV', gamesCount: 4, locked: false, groups: [] },
      4: { id: 4, name: 'Chung Kết', desc: '8 VĐV Tranh Vô Địch', gamesCount: 8, locked: false, groups: [] }
    },
    schedule: deepClone(DEFAULT_SCHEDULE),
    prizes: deepClone(DEFAULT_PRIZES),
    seating: createDefaultSeating(players),
    violations: [],
    disputes: [],
    tacticalBoard: null,
    auditLog: [
      { id: Date.now(), ts: nowTimeStr(), type: 'SYSTEM', summary: 'Khởi tạo giải đấu DAINAM GAMES 2026 với 37 tuyển thủ chia 5 bảng A–E.' }
    ]
  };
}

function migrateState(parsed) {
  const def = createInitialState();
  parsed.settings = Object.assign(def.settings, parsed.settings || {});
  if (!parsed.timer) parsed.timer = deepClone(def.timer);
  if (!parsed.ledScene) parsed.ledScene = deepClone(def.ledScene);
  if (!parsed.activeView) parsed.activeView = 'poster';
  if (!Array.isArray(parsed.schedule)) parsed.schedule = deepClone(DEFAULT_SCHEDULE);
  if (!Array.isArray(parsed.prizes)) parsed.prizes = deepClone(DEFAULT_PRIZES);
  if (!Array.isArray(parsed.violations)) parsed.violations = [];
  if (!Array.isArray(parsed.disputes)) parsed.disputes = [];
  if (!Array.isArray(parsed.auditLog)) parsed.auditLog = [];

  const prevVer = Number(parsed.version || 0);
  Object.values(parsed.players || {}).forEach(p => {
    const prof = INITIAL_PLAYER_PROFILES[p.originalName] || INITIAL_PLAYER_PROFILES[p.name] || {};
    if (prevVer < 4) {
      if (prof.ign) p.ign = prof.ign;
      if (prof.studentId) p.studentId = prof.studentId;
      if (prof.className) p.className = prof.className;
      if (prof.phone) p.phone = prof.phone;
      if (!p.status || p.status === 'present') p.status = 'pending';
    } else {
      if (!p.ign) p.ign = prof.ign || '';
      if (!p.studentId) p.studentId = prof.studentId || '';
      if (!p.className) p.className = prof.className || '';
      if (!p.phone) p.phone = prof.phone || '';
      if (!p.status || p.status === 'present') p.status = 'pending';
    }
    if (p.note === undefined) p.note = '';
    if (p.deposit === undefined) p.deposit = null;
    if (!p.penalties) p.penalties = { 1: 0, 2: 0, 3: 0, 4: 0 };
    if (!p.penaltyNotes) p.penaltyNotes = { 1: '', 2: '', 3: '', 4: '' };
  });
  if (prevVer < 5) {
    parsed.prizes = deepClone(DEFAULT_PRIZES);
  }
  if (!parsed.seating || !parsed.seating.assignments || !Object.keys(parsed.seating.assignments).length) {
    parsed.seating = createDefaultSeating(parsed.players);
  }
  if (!parsed.seating.byRound) {
    parsed.seating.byRound = {
      1: deepClone(parsed.seating.assignments || {}),
      2: (parsed.rounds?.[2]?.groups?.length ? buildRound2SeatingAssignments(parsed.rounds[2].groups) : {})
    };
  }
  if (!parsed.seating.activeRound) {
    parsed.seating.activeRound = (parsed.rounds?.[2]?.groups?.length && Object.keys(parsed.seating.byRound[2] || {}).length) ? 2 : 1;
  }
  if (!parsed.seating.venueTitle) {
    parsed.seating.venueTitle = 'SƠ ĐỒ CHỖ NGỒI HT1 GD 1';
  }
  if (prevVer < 7) {
    parsed.schedule = deepClone(DEFAULT_SCHEDULE);
  }
  if (prevVer < 8 && (!parsed.settings.pinCode || parsed.settings.pinCode === '2026')) {
    parsed.settings.pinCode = 'dnutft2026';
  }
  if (prevVer < 9) {
    Object.values(parsed.players || {}).forEach(p => {
      const prof = INITIAL_PLAYER_PROFILES[p.originalName] || INITIAL_PLAYER_PROFILES[p.name] || {};
      if (prof.studentId && !p.studentId) p.studentId = prof.studentId;
      if (prof.className && !p.className) p.className = prof.className;
      if (prof.ign && !p.ign) p.ign = prof.ign;
      if (prof.phone && !p.phone) p.phone = prof.phone;
    });
  }
  if (!parsed.settings.driveScriptUrl && DEFAULT_DRIVE_SCRIPT_URL) {
    parsed.settings.driveScriptUrl = DEFAULT_DRIVE_SCRIPT_URL;
  }
  parsed.version = 9;

  [1, 2, 3, 4].forEach(rid => {
    (parsed.rounds?.[rid]?.groups || []).forEach(g => {
      if (!g.proofs || typeof g.proofs !== 'object') g.proofs = {};
    });
  });

  return parsed;
}

function broadcastSync() {
  try {
    syncChannel?.postMessage({ type: 'STATE_UPDATED', ts: Date.now() });
  } catch (e) { }
}

let cloudPushTimer = null;
let cloudLastUpdatedAt = 0;

function getFirebaseEndpoint() {
  const base = (FIREBASE_DB_URL || '').trim().replace(/\/+$/, '');
  return base ? `${base}/dainam2026_state.json` : '';
}

function buildLightweightCloudPayload() {
  const copy = deepClone(STATE);
  // Strip only heavy inline base64 strings; keep lightweight Google Drive URLs (~80 bytes) so every device views proofs directly!
  [1, 2, 3, 4].forEach(rid => {
    (copy.rounds?.[rid]?.groups || []).forEach(g => {
      if (g.proofs) {
        const cleaned = {};
        Object.entries(g.proofs).forEach(([k, v]) => {
          const isRemoteUrl = typeof v.dataUrl === 'string' && /^https?:\/\//i.test(v.dataUrl);
          cleaned[k] = {
            dataUrl: isRemoteUrl ? v.dataUrl : null,
            driveUrl: v.driveUrl || null,
            fileId: v.fileId || null,
            storage: isRemoteUrl ? (v.storage || 'drive') : 'local',
            ts: v.ts,
            top1Name: v.top1Name,
            note: v.note || '',
            hasImage: true
          };
        });
        g.proofs = cleaned;
      }
    });
  });
  (copy.violations || []).forEach(v => {
    const isRemoteEv = typeof v.evidenceUrl === 'string' && /^https?:\/\//i.test(v.evidenceUrl);
    if (!isRemoteEv && v.evidenceUrl) {
      v.hasEvidence = true;
      v.evidenceUrl = null;
    }
  });
  // Never expose referee PIN code or personal phone numbers to public cloud JSON
  if (copy.settings) delete copy.settings.pinCode;
  Object.values(copy.players || {}).forEach(p => { if (p) p.phone = ''; });
  copy.tacticalBoard = null;
  copy._cloudUpdatedAt = Date.now();
  return copy;
}

/* ==================== GOOGLE DRIVE PERMANENT STORAGE BRIDGE ==================== */
let driveBackupTimer = null;

function getDriveScriptUrl() {
  return String(STATE?.settings?.driveScriptUrl || DEFAULT_DRIVE_SCRIPT_URL || '').trim();
}

async function driveBridgeRequest(payload) {
  const url = getDriveScriptUrl();
  if (!url) return { ok: false, error: 'Chưa cấu hình Google Apps Script Web App URL.' };
  try {
    // Use text/plain to avoid CORS preflight with Google Apps Script Web Apps
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    return JSON.parse(text);
  } catch (err) {
    return { ok: false, error: err?.message || 'Lỗi kết nối Google Drive Apps Script.' };
  }
}

async function uploadImageToDrive({ category, fileName, replacePrefix, dataUrl }) {
  if (!getDriveScriptUrl()) return null;
  const res = await driveBridgeRequest({
    action: 'upload_image',
    category: category || 'proofs',
    fileName,
    replacePrefix: replacePrefix || '',
    dataUrl
  });
  if (res && res.ok && res.imageUrl) return res;
  console.warn('Drive upload warning:', res?.error);
  return null;
}

function deleteDriveFile(fileId) {
  if (!fileId || !getDriveScriptUrl()) return;
  driveBridgeRequest({ action: 'delete_file', fileId }).catch(() => { });
}

function scheduleDriveBackup() {
  if (!getDriveScriptUrl()) return;
  clearTimeout(driveBackupTimer);
  driveBackupTimer = setTimeout(() => {
    backupStateToDrive(false, true);
  }, 4000);
}

async function backupStateToDrive(createSnapshot = false, silent = false) {
  if (!getDriveScriptUrl()) {
    if (!silent) showToast('Vui lòng dán URL Google Apps Script trong Cài đặt hệ thống trước.', 'warn');
    return false;
  }
  const payload = buildLightweightCloudPayload();
  // Include full player profiles (phone/msv/class) in private Drive backup for official BTC records
  Object.values(payload.players || {}).forEach(p => {
    const orig = STATE.players[p.id];
    if (orig && orig.phone) p.phone = orig.phone;
  });
  const res = await driveBridgeRequest({
    action: 'save_state',
    createSnapshot: !!createSnapshot,
    stateJson: JSON.stringify(payload, null, 2)
  });
  if (res && res.ok) {
    if (!silent) {
      const msg = res.snapshotName
        ? `Đã sao lưu bản cố định lên Google Drive: ${res.snapshotName}`
        : `Đã đồng bộ dữ liệu lên Google Drive (${res.savedAt || 'thành công'}).`;
      showToast(msg, 'success');
    }
    return true;
  }
  if (!silent) showToast('Lỗi sao lưu Google Drive: ' + (res?.error || 'Không rõ'), 'error');
  return false;
}

async function restoreStateFromDrive() {
  if (typeof requirePinUnlocked === 'function' && !requirePinUnlocked()) return;
  if (!getDriveScriptUrl()) {
    showToast('Chưa có URL Google Apps Script trong Cài đặt hệ thống.', 'warn');
    return;
  }
  if (!confirm('Khôi phục toàn bộ dữ liệu giải đấu từ file DAINAM_GAMES_2026_LIVE_STATE.json trên Google Drive? Dữ liệu hiện tại trên trình duyệt sẽ được thay thế.')) return;
  showToast('Đang tải dữ liệu từ Google Drive...', 'info');
  const res = await driveBridgeRequest({ action: 'load_state' });
  if (!res || !res.ok || !res.stateJson) {
    showToast('Không thể khôi phục từ Drive: ' + (res?.error || 'Không tìm thấy file.'), 'error');
    return;
  }
  try {
    const parsed = JSON.parse(res.stateJson);
    if (!parsed || !parsed.players || !parsed.rounds) throw new Error('Cấu trúc dữ liệu không hợp lệ.');
    const curDriveUrl = getDriveScriptUrl();
    const curPin = STATE?.settings?.pinCode;
    STATE = migrateState(parsed);
    if (curDriveUrl) STATE.settings.driveScriptUrl = curDriveUrl;
    if (curPin) STATE.settings.pinCode = curPin;
    saveState();
    if (typeof applyThemeUI === 'function') applyThemeUI();
    if (typeof renderAll === 'function') renderAll();
    showToast('Đã khôi phục toàn bộ dữ liệu từ Google Drive thành công.', 'success');
  } catch (err) {
    showToast('Lỗi đọc dữ liệu Drive: ' + err.message, 'error');
  }
}

async function testDriveConnection() {
  if (!getDriveScriptUrl()) {
    showToast('Hãy dán URL Web App Google Apps Script vào ô trước khi kiểm tra.', 'warn');
    return;
  }
  showToast('Đang kiểm tra kết nối Google Drive...', 'info');
  const res = await driveBridgeRequest({ action: 'ping' });
  if (res && res.ok) {
    showToast(`Kết nối Google Drive thành công! Thư mục: "${res.folderName}"`, 'success');
  } else {
    showToast('Kết nối thất bại: ' + (res?.error || 'Kiểm tra lại URL Web App & quyền Anyone.'), 'error');
  }
}

function scheduleCloudPush() {
  const endpoint = getFirebaseEndpoint();
  if (!endpoint) return;
  clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => {
    try {
      const payload = buildLightweightCloudPayload();
      cloudLastUpdatedAt = payload._cloudUpdatedAt;
      // Wrap as JSON string so Firebase RTDB never strips null scores or empty arrays
      const envelope = {
        updatedAt: cloudLastUpdatedAt,
        json: JSON.stringify(payload)
      };
      fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(envelope)
      }).catch(() => { });
    } catch (e) { }
  }, 350);
}

async function pullCloudState(onApplied, options = {}) {
  const endpoint = getFirebaseEndpoint();
  if (!endpoint) return false;
  try {
    const res = await fetch(endpoint, { cache: 'no-store' });
    if (!res.ok) return false;
    const raw = await res.json();
    if (!raw) {
      if (options.seedIfEmpty) scheduleCloudPush();
      return false;
    }
    const remoteTs = Number(raw.updatedAt || raw._cloudUpdatedAt || 0);
    if (remoteTs && remoteTs <= cloudLastUpdatedAt) return false;
    const remote = typeof raw.json === 'string' ? JSON.parse(raw.json) : raw;
    if (!remote || !remote.players || !remote.rounds) return false;
    cloudLastUpdatedAt = remoteTs || Date.now();

    // Preserve local full-resolution match proof images if already stored on this device
    const localProofCache = {};
    if (STATE?.rounds) {
      [1, 2, 3, 4].forEach(rid => {
        (STATE.rounds[rid]?.groups || []).forEach(g => {
          if (g.proofs) {
            Object.entries(g.proofs).forEach(([gi, pr]) => {
              if (pr && pr.dataUrl) localProofCache[`${rid}|${g.id}|${gi}`] = pr.dataUrl;
            });
          }
        });
      });
    }

    const localPin = STATE?.settings?.pinCode;
    STATE = migrateState(remote);
    if (localPin) STATE.settings.pinCode = localPin;
    [1, 2, 3, 4].forEach(rid => {
      (STATE.rounds[rid]?.groups || []).forEach(g => {
        if (g.proofs) {
          Object.entries(g.proofs).forEach(([gi, pr]) => {
            const cached = localProofCache[`${rid}|${g.id}|${gi}`];
            if (cached && pr && !pr.dataUrl) pr.dataUrl = cached;
          });
        }
      });
    });

    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE)); } catch (e) { }
    if (typeof onApplied === 'function') onApplied();
    return true;
  } catch (e) {
    return false;
  }
}

function saveState(skipCloud = false) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE));
  } catch (e) {
    console.warn('localStorage save failed:', e);
    showToast('Bộ nhớ trình duyệt gần đầy (ảnh chụp quá nhiều). Hãy cấu hình Google Drive hoặc sao lưu JSON.', 'error');
  }
  broadcastSync();
  if (!skipCloud) {
    scheduleCloudPush();
    scheduleDriveBackup();
  }
  updateHistoryButtons();
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.players && parsed.rounds && parsed.rounds[1]) {
        STATE = migrateState(parsed);
        applyThemeUI();
        return;
      }
    }
  } catch (e) {
    console.warn('Failed to parse saved state:', e);
  }
  STATE = createInitialState();
  applyThemeUI();
  saveState(true);
}

function pushUndoSnapshot() {
  UNDO_STACK.push(JSON.stringify(STATE));
  if (UNDO_STACK.length > MAX_HISTORY) UNDO_STACK.shift();
  REDO_STACK = [];
  updateHistoryButtons();
}

function addAudit(type, summary) {
  STATE.auditLog.unshift({
    id: Date.now() + Math.random(),
    ts: nowTimeStr(),
    type,
    summary
  });
  if (STATE.auditLog.length > 600) STATE.auditLog.length = 600;
}

function undoAction() {
  if (!requirePinUnlocked()) return;
  if (!UNDO_STACK.length) {
    showToast('Không có thao tác nào để hoàn tác', 'warn');
    return;
  }
  REDO_STACK.push(JSON.stringify(STATE));
  STATE = migrateState(JSON.parse(UNDO_STACK.pop()));
  saveState();
  applyThemeUI();
  renderAll();
  showToast('Đã hoàn tác thao tác gần nhất (Ctrl+Z)', 'success');
}

function redoAction() {
  if (!requirePinUnlocked()) return;
  if (!REDO_STACK.length) return;
  UNDO_STACK.push(JSON.stringify(STATE));
  STATE = migrateState(JSON.parse(REDO_STACK.pop()));
  saveState();
  applyThemeUI();
  renderAll();
  showToast('Đã làm lại thao tác (Ctrl+Y)', 'info');
}

function updateHistoryButtons() {
  const u = document.getElementById('btnUndo');
  const r = document.getElementById('btnRedo');
  if (u) u.disabled = UNDO_STACK.length === 0;
  if (r) r.disabled = REDO_STACK.length === 0;
}

/* ==================== THEME & SIDEBAR ==================== */
function applyThemeUI() {
  const isLight = STATE?.settings?.theme === 'light';
  document.documentElement.setAttribute('data-theme', isLight ? 'light' : 'dark');
  const btn = document.getElementById('btnThemeToggle');
  if (btn) btn.textContent = isLight ? 'Giao diện: Sáng' : 'Giao diện: Tối';
  document.body.classList.toggle('sidebar-collapsed', !!STATE?.settings?.sidebarCollapsed);
}

function toggleTheme() {
  STATE.settings.theme = STATE.settings.theme === 'light' ? 'dark' : 'light';
  applyThemeUI();
  saveState();
}

function toggleSidebar() {
  if (window.innerWidth <= 980) {
    document.body.classList.toggle('mobile-nav-open');
  } else {
    STATE.settings.sidebarCollapsed = !STATE.settings.sidebarCollapsed;
    document.body.classList.toggle('sidebar-collapsed', STATE.settings.sidebarCollapsed);
    saveState();
  }
}

function closeMobileSidebar() {
  document.body.classList.remove('mobile-nav-open');
}

/* ==================== CLEAN URL HELPERS (NO .HTML ON LIVE SERVER & VERCEL) ==================== */
function getPageUrl(pageBase, queryStr = '') {
  const suffix = queryStr ? `?${queryStr}` : '';
  const isHttp = location.protocol === 'http:' || location.protocol === 'https:';
  if (isHttp) {
    const cleanPath = pageBase ? `/${pageBase}/` : '/';
    return `${location.origin}${cleanPath}${suffix}`;
  }
  const inSubdir = /\/(led|player)\/index\.html$/i.test(location.pathname);
  const prefix = inSubdir ? '../' : './';
  const target = pageBase ? `${prefix}${pageBase}/index.html${suffix}` : `${prefix}index.html${suffix}`;
  try {
    return new URL(target, window.location.href).href;
  } catch (e) {
    return target;
  }
}

(function stripIndexHtmlFromAddressBar() {
  try {
    if ((location.protocol === 'http:' || location.protocol === 'https:') && /\/index\.html$/i.test(location.pathname)) {
      const clean = location.pathname.replace(/\/index\.html$/i, '/') + location.search + location.hash;
      history.replaceState(null, '', clean);
    }
  } catch (e) { }
})();
