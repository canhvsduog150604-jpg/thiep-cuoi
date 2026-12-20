/**
 * THIỆP CƯỚI: nơi nhận câu trả lời của khách và giữ nội dung thiệp.
 *
 * Cách cài (làm một lần, xem HUONG-DAN-CO-DAU-CHU-RE.md):
 *   1. Dán toàn bộ file này vào Tiện ích mở rộng > Apps Script của Google Sheet.
 *   2. Chọn hàm "setup" rồi bấm Chạy, cấp quyền khi được hỏi.
 *   3. Triển khai > Triển khai mới > Ứng dụng web, "Người có quyền truy cập": Bất kỳ ai.
 *
 * Script chỉ đọc và ghi trong đúng file Sheet chứa nó.
 */

var TAB_KHACH = 'Khách mời';
var TAB_TONG_HOP = 'Tổng hợp';
var TAB_NOI_DUNG = 'Nội dung';

var COT_KHACH = ['Cập nhật lúc', 'Tên', 'Bạn của', 'Tham dự', 'Số người', 'Lời chúc', 'Mã'];
var TEN_BEN = { coDau: 'Cô dâu', chuRe: 'Chú rể' };
var TEN_THAM_DU = { co: 'Có', khong: 'Không' };
var TOI_DA_NGUOI = 10;

// [mã, tên mục, nội dung mẫu, hướng dẫn]. Dòng chỉ có một phần tử là tiêu đề nhóm.
var NOI_DUNG = [
  ['Thông tin chính (để trống ô nào thì thiệp ẩn phần đó, riêng hai tên và ngày cưới luôn phải có)'],
  ['coDau', 'Tên cô dâu', 'Minh Anh', 'Nên để tên gọi ngắn, không cần cả họ.'],
  ['chuRe', 'Tên chú rể', 'Quốc Huy', ''],
  ['ngay', 'Ngày cưới', '14/03/2027', 'Đúng dạng ngày/tháng/năm, ví dụ 14/03/2027. Thứ trong tuần được tự tính.'],
  ['gio', 'Giờ đón khách', '18:00', 'Đúng dạng giờ:phút, ví dụ 18:00.'],
  ['amLich', 'Ngày âm lịch', 'Mùng 7 tháng 2 năm Đinh Mùi', 'Nhớ sửa khi đổi ngày cưới.'],
  ['diaDiem', 'Tên địa điểm', 'Nhà hàng Hoa Viên (mẫu)', ''],
  ['diaChi', 'Địa chỉ', 'Số 1 đường Ví Dụ, Hoàn Kiếm, Hà Nội', ''],
  ['banDo', 'Tìm trên Google Maps', 'Hồ Hoàn Kiếm, Hà Nội', 'Gõ đúng như khi bạn tìm trên Google Maps. Thử tìm trước để chắc là ra đúng chỗ. Để trống thì bản đồ tìm theo Địa chỉ.'],

  ['Trang 1: trong tấm thiệp'],
  ['loiChaoThiep', 'Lời chào trong thiệp', 'Thân gửi bạn,\nCảm ơn bạn đã mở tấm thiệp này. Chúng mình sắp cưới, và rất mong có bạn trong ngày hôm ấy.', 'Nên dưới 220 ký tự để chữ trong thiệp đủ lớn. Xuống dòng trong ô: Alt + Enter.'],

  ['Trang 2: ảnh cưới'],
  ['loiChaoAnh', 'Lời chào', 'Chào bạn, chúng mình sắp về chung một nhà.', ''],
  ['loiBietOn', 'Lời biết ơn', 'Cảm ơn bạn đã ở bên, đã hỏi han và vui cùng chúng mình suốt những năm qua. Có được ngày hôm nay, chúng mình biết ơn bạn rất nhiều.', ''],

  ['Trang 3: câu chuyện (xoá cả tiêu đề và nội dung của một mốc thì mốc đó được ẩn đi)'],
  ['chuyen1Moc', 'Mốc 1: thời gian', 'Mùa thu 2019', ''],
  ['chuyen1TieuDe', 'Mốc 1: tiêu đề', 'Cuốn sách mượn nhầm', ''],
  ['chuyen1NoiDung', 'Mốc 1: nội dung', 'Huy cầm nhầm cuốn sách Minh Anh đang đọc dở ở thư viện. Ba ngày sau sách được trả lại, kẹp thêm một tờ giấy xin lỗi và một số điện thoại.', ''],
  ['chuyen2Moc', 'Mốc 2: thời gian', 'Tháng 2 năm 2020', ''],
  ['chuyen2TieuDe', 'Mốc 2: tiêu đề', 'Buổi hẹn đầu tiên', ''],
  ['chuyen2NoiDung', 'Mốc 2: nội dung', 'Hai đứa đi bộ quanh hồ tới lúc hàng quán đóng cửa. Trời lạnh, chung nhau một cốc ca cao, và chẳng ai chịu nói câu về trước.', ''],
  ['chuyen3Moc', 'Mốc 3: thời gian', 'Năm 2022', ''],
  ['chuyen3TieuDe', 'Mốc 3: tiêu đề', 'Mười bốn tháng xa nhau', ''],
  ['chuyen3NoiDung', 'Mốc 3: nội dung', 'Huy vào Sài Gòn làm việc, Minh Anh ở lại Hà Nội. Mỗi tối một cuộc gọi, mỗi tháng một chuyến bay, và một cuốn lịch gạch dần từng ngày.', ''],
  ['chuyen4Moc', 'Mốc 4: thời gian', 'Tháng 10 năm 2025', ''],
  ['chuyen4TieuDe', 'Mốc 4: tiêu đề', 'Chiếc nhẫn trên đồi chè', ''],
  ['chuyen4NoiDung', 'Mốc 4: nội dung', 'Ở Mộc Châu, Huy run tới mức đánh rơi nhẫn xuống luống chè. Minh Anh là người tìm thấy, và gật đầu trước cả khi được hỏi.', ''],
  ['chuyen5Moc', 'Mốc 5: thời gian', 'Tháng 3 năm 2027', ''],
  ['chuyen5TieuDe', 'Mốc 5: tiêu đề', 'Về chung một nhà', ''],
  ['chuyen5NoiDung', 'Mốc 5: nội dung', 'Chuyện của chúng mình sang chương mới từ ngày cưới. Chúng mình muốn bạn có mặt trong trang đầu tiên.', ''],

  ['Trang 4: lời mời'],
  ['loiMoi', 'Lời mời', 'đến dự tiệc cưới và chung vui cùng hai gia đình chúng mình', 'Đứng ngay sau "Trân trọng kính mời" và tên khách, nên viết thường chữ đầu.'],

  ['Trang 6, 7, 8: lời cảm ơn'],
  ['camOnDen', 'Cảm ơn khách nhận lời', 'Bạn đã nhận lời rồi nhé. {nguoiMoi} và cả nhà mong gặp bạn lắm.', '{ten} là tên khách. {nguoiMoi} là tên cô dâu hoặc chú rể, tuỳ khách là bạn của ai.'],
  ['camOnVang', 'Cảm ơn khách không đến được', 'Cảm ơn bạn đã báo cho chúng mình biết. Thiếu bạn thì tiếc thật, nhưng được đọc vài dòng của bạn là chúng mình vui rồi.', ''],
  ['loiHen', 'Lời hẹn gặp ở ngày cưới', 'Cảm ơn bạn đã dành ngày hôm ấy cho chúng mình. Trong lúc chờ gặp nhau, bạn để lại vài lời chúc nhé.', ''],
];

// ─── Cài đặt lần đầu ─────────────────────────────────────────

/** Tạo 3 tab. Chạy lại bao nhiêu lần cũng được: không xoá, không ghi đè những gì đã có. */
function setup() {
  var file = SpreadsheetApp.getActiveSpreadsheet();
  file.setSpreadsheetLocale('vi_VN');
  file.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh');
  layTabKhach_(file);
  taoTongHop_(file);
  taoNoiDung_(file);
  SpreadsheetApp.flush();
}

function layTabKhach_(file) {
  var tab = file.getSheetByName(TAB_KHACH);
  if (tab) return tab;
  tab = file.insertSheet(TAB_KHACH, 0);
  tab.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm');
  tab.getRange('B:D').setNumberFormat('@');
  tab.getRange('E:E').setNumberFormat('0');
  tab.getRange('F:G').setNumberFormat('@');
  toTieuDe_(tab.getRange(1, 1, 1, COT_KHACH.length).setValues([COT_KHACH]));
  tab.setFrozenRows(1);
  [140, 200, 100, 90, 90, 460, 80].forEach(function (rong, i) {
    tab.setColumnWidth(i + 1, rong);
  });
  tab.getRange('F:F').setWrap(true);
  tab.getRange('A:G').setVerticalAlignment('top');
  tab.hideColumns(7);
  return tab;
}

function taoTongHop_(file) {
  if (file.getSheetByName(TAB_TONG_HOP)) return;
  var tab = file.insertSheet(TAB_TONG_HOP, 1);
  var cot = function (chu) {
    return "'" + TAB_KHACH + "'!" + chu + '2:' + chu;
  };
  // Dấu ; chạy được với mọi ngôn ngữ của Google Sheet, dấu , thì không
  var dong = function (ten, ham) {
    return [ten, ham('Cô dâu'), ham('Chú rể'), ham('')];
  };
  var theoBen = function (ben) {
    return ben ? ';' + cot('C') + ';"' + ben + '"' : '';
  };
  var bang = [
    ['', 'Bạn cô dâu', 'Bạn chú rể', 'Tất cả'],
    dong('Tổng số người sẽ đến', function (ben) {
      return '=SUMIFS(' + cot('E') + ';' + cot('D') + ';"Có"' + theoBen(ben) + ')';
    }),
    dong('Số khách nhận lời', function (ben) {
      return '=COUNTIFS(' + cot('D') + ';"Có"' + theoBen(ben) + ')';
    }),
    dong('Số khách không đến được', function (ben) {
      return '=COUNTIFS(' + cot('D') + ';"Không"' + theoBen(ben) + ')';
    }),
    dong('Số lời chúc', function (ben) {
      return '=COUNTIFS(' + cot('F') + ';"?*"' + theoBen(ben) + ')';
    }),
  ];
  tab.getRange(1, 1, bang.length, 4).setValues(bang);
  toTieuDe_(tab.getRange(1, 1, 1, 4));
  tab.getRange(2, 1, 1, 4).setFontWeight('bold').setFontSize(13);
  tab.setColumnWidth(1, 240);
  tab.setColumnWidths(2, 3, 120);
  tab.setFrozenRows(1);
  tab.protect().setDescription('Bảng tự tính, không cần sửa').setWarningOnly(true);
}

function taoNoiDung_(file) {
  var tab = file.getSheetByName(TAB_NOI_DUNG);
  var daCo = {};
  if (tab) {
    var cu = tab.getDataRange().getValues();
    cu.forEach(function (dong) {
      if (dong[3]) daCo[dong[3]] = true;
    });
  } else {
    tab = file.insertSheet(TAB_NOI_DUNG, 2);
    tab.getRange('A:D').setNumberFormat('@').setVerticalAlignment('top').setWrap(true);
    toTieuDe_(tab.getRange(1, 1, 1, 4).setValues([['Mục', 'Nội dung (sửa ở cột này)', 'Hướng dẫn', 'Mã']]));
    tab.setFrozenRows(1);
    tab.setColumnWidth(1, 210);
    tab.setColumnWidth(2, 520);
    tab.setColumnWidth(3, 340);
    tab.hideColumns(4);
  }
  var tabMoi = Object.keys(daCo).length === 0;

  NOI_DUNG.forEach(function (muc) {
    var laNhom = muc.length === 1;
    // Tab đã có sẵn: chỉ thêm những mục còn thiếu
    if (laNhom ? !tabMoi : daCo[muc[0]]) return;
    var hang = tab.getLastRow() + 1;
    if (laNhom) {
      tab.getRange(hang, 1).setValue(muc[0]);
      tab.getRange(hang, 1, 1, 3).setBackground('#ead3cc').setFontWeight('bold').setWrap(false);
      return;
    }
    tab.getRange(hang, 1, 1, 4).setValues([[muc[1], muc[2], muc[3], muc[0]]]);
    tab.getRange(hang, 3).setFontColor('#7a5a56');
    if (muc[0] === 'ngay') {
      kiemTra_(tab, hang, '^(0?[1-9]|[12][0-9]|3[01])/(0?[1-9]|1[0-2])/20[0-9][0-9]$', 'Nhập dạng ngày/tháng/năm, ví dụ 14/03/2027');
    }
    if (muc[0] === 'gio') {
      kiemTra_(tab, hang, '^([01]?[0-9]|2[0-3]):[0-5][0-9]$', 'Nhập dạng giờ:phút, ví dụ 18:00');
    }
  });
}

/** Gõ sai định dạng thì Sheet chặn ngay, không để thiệp hiện ngày giờ sai. */
function kiemTra_(tab, hang, mau, nhac) {
  var luat = SpreadsheetApp.newDataValidation()
    .requireFormulaSatisfied('=REGEXMATCH(TO_TEXT(B' + hang + ');"' + mau + '")')
    .setAllowInvalid(false)
    .setHelpText(nhac)
    .build();
  tab.getRange(hang, 2).setDataValidation(luat);
}

function toTieuDe_(vung) {
  return vung.setBackground('#4a0e1e').setFontColor('#f4e6e0').setFontWeight('bold').setNumberFormat('@');
}

// ─── Thiệp gọi vào đây ───────────────────────────────────────

/** Trả nội dung thiệp. Cố ý không có đường nào để đọc danh sách khách từ bên ngoài. */
function doGet() {
  try {
    var tab = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB_NOI_DUNG);
    if (!tab) return json_({ ok: false, loi: 'Chưa có tab Nội dung, hãy chạy hàm setup.' });
    var noiDung = {};
    tab.getDataRange().getDisplayValues().forEach(function (dong, i) {
      if (i > 0 && dong[3]) noiDung[dong[3]] = dong[1];
    });
    return json_({ ok: true, noiDung: noiDung });
  } catch (loi) {
    return json_({ ok: false, loi: String(loi) });
  }
}

/** Nhận câu trả lời. Mỗi khách một mã: gửi lại thì cập nhật đúng dòng cũ. */
function doPost(e) {
  var khoa = LockService.getScriptLock();
  try {
    var khach = docKhach_(e);
    khoa.waitLock(15000);
    ghiKhach_(layTabKhach_(SpreadsheetApp.getActiveSpreadsheet()), khach);
    SpreadsheetApp.flush();
    return json_({ ok: true });
  } catch (loi) {
    return json_({ ok: false, loi: String((loi && loi.message) || loi) });
  } finally {
    khoa.releaseLock();
  }
}

function docKhach_(e) {
  var tho = e && e.postData && e.postData.contents;
  if (!tho || tho.length > 8000) throw new Error('Dữ liệu không hợp lệ');
  var d = JSON.parse(tho);
  var ten = gon_(d.ten, 60).replace(/\s+/g, ' ');
  if (!/^[a-f0-9]{32}$/.test(String(d.id)) || !ten || !TEN_BEN[d.ben] || !TEN_THAM_DU[d.thamDu]) {
    throw new Error('Thiếu thông tin');
  }
  var soNguoi = Math.round(Number(d.soNguoi)) || 1;
  return {
    id: String(d.id),
    ten: ten,
    ben: TEN_BEN[d.ben],
    thamDu: TEN_THAM_DU[d.thamDu],
    soNguoi: d.thamDu === 'co' ? Math.min(TOI_DA_NGUOI, Math.max(1, soNguoi)) : 0,
    // undefined = lần gửi này không kèm lời chúc, giữ nguyên lời chúc cũ
    loiChuc: d.loiChuc === undefined ? undefined : gon_(d.loiChuc, 1000),
  };
}

function ghiKhach_(tab, khach) {
  var cuoi = tab.getLastRow();
  var hang = cuoi + 1;
  if (cuoi > 1) {
    var ma = tab.getRange(2, 7, cuoi - 1, 1).getValues();
    for (var i = 0; i < ma.length; i++) {
      if (String(ma[i][0]) === khach.id) {
        hang = i + 2;
        break;
      }
    }
  }
  tab.getRange(hang, 1, 1, 5).setValues([[new Date(), chu_(khach.ten), khach.ben, khach.thamDu, khach.soNguoi]]);
  if (khach.loiChuc !== undefined) tab.getRange(hang, 6).setValue(chu_(khach.loiChuc));
  tab.getRange(hang, 7).setValue(khach.id);
}

function gon_(giaTri, toiDa) {
  return String(giaTri === undefined || giaTri === null ? '' : giaTri).trim().slice(0, toiDa);
}

/** Chữ bắt đầu bằng = + - @ phải được giữ là chữ, không để Sheet chạy như công thức. */
function chu_(s) {
  return /^[=+\-@'\t\r\n]/.test(s) ? "'" + s : s;
}

function json_(duLieu) {
  return ContentService.createTextOutput(JSON.stringify(duLieu)).setMimeType(ContentService.MimeType.JSON);
}
