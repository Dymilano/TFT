/**
 * ============================================================================
 * DAINAM GAMES 2026 — GOOGLE DRIVE PERMANENT STORAGE BRIDGE (Apps Script)
 * Target Folder: https://drive.google.com/drive/folders/1dFNetemnPAJBeGa0X_lCLGU2cgmPVZq5
 *
 * HƯỚNG DẪN TRIỂN KHAI (60 GIÂY):
 * 1. Mở https://script.google.com -> Chọn "New project" (Dự án mới).
 * 2. Xóa code mặc định, dán toàn bộ nội dung file này vào và nhấn Ctrl+S để lưu.
 * 3. Bấm "Deploy" (Triển khai) -> "New deployment" (Tùy chọn triển khai mới).
 * 4. Chọn biểu tượng bánh răng -> "Web app" (Ứng dụng web):
 *    - Execute as (Thực thi dưới tên): Me (Tôi)
 *    - Who has access (Người có quyền truy cập): Anyone (Bất kỳ ai)
 * 5. Bấm "Deploy", cấp quyền Google Drive, rồi copy đường dẫn Web App URL
 *    (dạng https://script.google.com/macros/s/.../exec) dán vào mục
 *    "Cài đặt hệ thống -> Lưu trữ Google Drive" trên trang quản lý giải đấu
 *    (hoặc dán vào hằng số DEFAULT_DRIVE_SCRIPT_URL trong file js/state.js).
 * ============================================================================
 */

var ROOT_FOLDER_ID = '1dFNetemnPAJBeGa0X_lCLGU2cgmPVZq5';
var SUBFOLDER_PROOFS   = '01_Anh_Minh_Chung_Top1';
var SUBFOLDER_EVIDENCE = '02_Anh_Bang_Chung_Xu_Phat';
var SUBFOLDER_DATA     = '03_Data_Giai_Dau';
var LIVE_STATE_FILE    = 'DAINAM_GAMES_2026_LIVE_STATE.json';

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSubfolder(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function trashExistingByPrefix(folder, prefix) {
  var files = folder.getFiles();
  while (files.hasNext()) {
    var f = files.next();
    if (f.getName().indexOf(prefix) === 0) {
      f.setTrashed(true);
    }
  }
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'ping';
    var root = DriveApp.getFolderById(ROOT_FOLDER_ID);

    if (action === 'load_state') {
      var dataFolder = getOrCreateSubfolder(root, SUBFOLDER_DATA);
      var it = dataFolder.getFilesByName(LIVE_STATE_FILE);
      if (!it.hasNext()) {
        return jsonResponse({ ok: false, error: 'Chưa có file dữ liệu trên Google Drive.' });
      }
      var content = it.next().getBlob().getDataAsString('UTF-8');
      return jsonResponse({ ok: true, stateJson: content });
    }

    return jsonResponse({
      ok: true,
      service: 'DAINAM_GAMES_2026_DRIVE_BRIDGE',
      folderName: root.getName(),
      folderId: ROOT_FOLDER_ID
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = body.action || '';
    var root = DriveApp.getFolderById(ROOT_FOLDER_ID);

    // 1. Ping / Connection Test
    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        folderName: root.getName(),
        folderId: ROOT_FOLDER_ID
      });
    }

    // 2. Upload Match Proof or Violation Evidence Image (.jpg/.png)
    if (action === 'upload_image') {
      var category = body.category === 'evidence' ? SUBFOLDER_EVIDENCE : SUBFOLDER_PROOFS;
      var folder = getOrCreateSubfolder(root, category);

      var dataUrl = String(body.dataUrl || '');
      var match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return jsonResponse({ ok: false, error: 'Dữ liệu ảnh base64 không hợp lệ.' });
      }
      var mimeType = match[1] || 'image/jpeg';
      var bytes = Utilities.base64Decode(match[2]);
      var ext = mimeType.indexOf('png') >= 0 ? '.png' : '.jpg';
      var baseName = String(body.fileName || ('IMG_' + Date.now())).replace(/[^\w\-\.\u00C0-\u024F\u1E00-\u1EFF ]+/g, '_');
      if (baseName.toLowerCase().slice(-4) !== ext) baseName += ext;

      // Replace previous file for the same game slot if replacePrefix is provided
      if (body.replacePrefix) {
        trashExistingByPrefix(folder, String(body.replacePrefix));
      }

      var blob = Utilities.newBlob(bytes, mimeType, baseName);
      var file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      var fid = file.getId();

      return jsonResponse({
        ok: true,
        fileId: fid,
        fileName: baseName,
        imageUrl: 'https://lh3.googleusercontent.com/d/' + fid + '=w1600',
        driveUrl: 'https://drive.google.com/file/d/' + fid + '/view'
      });
    }

    // 3. Delete Image File (Move to Trash)
    if (action === 'delete_file') {
      if (body.fileId) {
        try {
          DriveApp.getFileById(String(body.fileId)).setTrashed(true);
        } catch (delErr) {}
      }
      return jsonResponse({ ok: true });
    }

    // 4. Save Live State & Optional Timestamped Snapshot JSON
    if (action === 'save_state') {
      var dataFolder = getOrCreateSubfolder(root, SUBFOLDER_DATA);
      var jsonStr = typeof body.stateJson === 'string'
        ? body.stateJson
        : JSON.stringify(body.state || {}, null, 2);

      // Upsert live state file (overwrite content in-place so Drive keeps clean single live file)
      var existing = dataFolder.getFilesByName(LIVE_STATE_FILE);
      var liveFile;
      if (existing.hasNext()) {
        liveFile = existing.next();
        liveFile.setContent(jsonStr);
      } else {
        liveFile = dataFolder.createFile(LIVE_STATE_FILE, jsonStr, 'application/json');
      }

      var snapshotFileId = null;
      var snapshotName = null;
      if (body.createSnapshot) {
        var now = new Date();
        var stamp = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyyMMdd_HHmmss');
        snapshotName = 'BACKUP_DAINAM_2026_' + stamp + '.json';
        var snapFile = dataFolder.createFile(snapshotName, jsonStr, 'application/json');
        snapshotFileId = snapFile.getId();
      }

      return jsonResponse({
        ok: true,
        liveFileId: liveFile.getId(),
        snapshotFileId: snapshotFileId,
        snapshotName: snapshotName,
        savedAt: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm:ss dd/MM/yyyy')
      });
    }

    // 5. Load Live State JSON from Drive
    if (action === 'load_state') {
      var dFolder = getOrCreateSubfolder(root, SUBFOLDER_DATA);
      var itFile = dFolder.getFilesByName(LIVE_STATE_FILE);
      if (!itFile.hasNext()) {
        return jsonResponse({ ok: false, error: 'Chưa có file dữ liệu DAINAM_GAMES_2026_LIVE_STATE.json trên Google Drive.' });
      }
      return jsonResponse({
        ok: true,
        stateJson: itFile.next().getBlob().getDataAsString('UTF-8')
      });
    }

    return jsonResponse({ ok: false, error: 'Action không hỗ trợ: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}
