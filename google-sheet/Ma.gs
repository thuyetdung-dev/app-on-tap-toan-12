/**
 * ÔN TẬP TOÁN 12: ghi kết quả của học sinh vào Google Sheet của thầy.
 * Dán toàn bộ tệp này vào script.google.com, chạy hàm batDau một lần, rồi Triển khai thành Ứng dụng web.
 * Bảng tính tên "Kết quả Ôn tập Toán 12" được tạo tự động trong Drive của thầy và chỉ thầy xem được.
 */
var TEN_BANG = 'Kết quả Ôn tập Toán 12';
var TOI_DA = 20000;
var SO_PHUT = 5; // hai trang tổng hợp được tính lại mỗi 5 phút (chỉ nhận 1, 5, 10, 15 hoặc 30)
var COT = ['Nộp lúc', 'Lớp', 'Họ tên', 'Đề', 'Cách làm', 'Điểm', 'Trắc nghiệm', 'Đúng/Sai', 'Trả lời ngắn', 'Số phút', 'Câu sai', 'Câu bỏ trống', 'Mã lượt'];

/** Chạy hàm này một lần để tạo bảng tính, cấp quyền và đặt lịch tính tổng hợp. Chạy lại cũng không sao. */
function batDau() {
  var bang = moBang();
  datLich();
  tongHop(bang);
  Logger.log('Đã sẵn sàng. Bảng kết quả của thầy: ' + bang.getUrl());
}

/** Đặt đúng một lịch tính tổng hợp, bỏ lịch cũ nếu có. */
function datLich() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'capNhatDinhKy') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('capNhatDinhKy').timeBased().everyMinutes(SO_PHUT).create();
  PropertiesService.getScriptProperties().setProperty('LICH', '1');
}

/** Lịch gọi hàm này. Chỉ tính lại khi có bài mới; bỏ dấu trước khi đọc để bài đến giữa chừng được tính ở lần sau. */
function capNhatDinhKy() {
  var kho = PropertiesService.getScriptProperties();
  if (!kho.getProperty('CO_MOI')) return;
  kho.deleteProperty('CO_MOI');
  try { capNhat(); } catch (loi) { kho.setProperty('CO_MOI', '1'); throw loi; }
}

function doGet() {
  return traLoi({ok: true, thongBao: 'Nơi nhận kết quả Ôn tập Toán 12 đang hoạt động.'});
}

function doPost(e) {
  var khoa = LockService.getScriptLock();
  try {
    var dong = docKetQua(e && e.postData ? e.postData.contents : '');
    if (!dong) return traLoi({ok: false, bo: true});
    khoa.waitLock(25000);
    var bang = moBang();
    var trang = bang.getSheetByName('Kết quả');
    var soDong = trang.getLastRow();
    // Bảng đầy: không báo 'bo' để máy học sinh giữ bài lại, gửi sau khi thầy làm bảng mới
    if (soDong > TOI_DA) return traLoi({ok: false, day: true});
    var ma = dong[COT.length - 1];
    var daCo = soDong > 1 && trang.getRange(2, COT.length, soDong - 1, 1).getValues().some(function (o) { return o[0] === ma; });
    if (!daCo) {
      trang.getRange(soDong + 1, 1, 1, COT.length).setValues([dong]);
      SpreadsheetApp.flush(); // ghi xong hẳn rồi mới nhường lượt cho bài sau
      var kho = PropertiesService.getScriptProperties();
      if (kho.getProperty('LICH')) kho.setProperty('CO_MOI', '1');
      else tongHop(bang); // chưa chạy batDau để đặt lịch thì tính ngay như trước
    }
    return traLoi({ok: true});
  } catch (loi) {
    console.error(loi);
    return traLoi({ok: false});
  } finally {
    khoa.releaseLock();
  }
}

/** Kiểm tra dữ liệu gửi đến; sai dạng thì bỏ. */
function docKetQua(noiDung) {
  if (!noiDung || noiDung.length > 4000) return null;
  var d;
  try { d = JSON.parse(noiDung); } catch (loi) { return null; }
  if (!d || typeof d !== 'object') return null;
  var ma = String(d.id || '');
  var ten = gon(d.ten, 50);
  var lop = chuanLop(d.lop);
  var de = gon(d.de, 80);
  if (!/^[\w-]{6,60}$/.test(ma) || !ten || !lop || !de) return null;
  // Lượt chuyên đề chỉ có một phần, quy về thang 10; đề thi thì ba phần 3 - 4 - 3
  var cd = d.cd === true;
  var diem = so(d.diem, 10), p1 = so(d.p1, cd ? 10 : 3), p2 = so(d.p2, cd ? 10 : 4), p3 = so(d.p3, cd ? 10 : 3), phut = so(d.phut, 100000);
  if ([diem, p1, p2, p3, phut].some(function (x) { return x === null; }) || Math.abs(p1 + p2 + p3 - diem) > 0.02) return null;
  return [new Date(), lop, ten, de, d.thi ? 'Thi thử' : 'Tự luyện', diem, p1, p2, p3, phut, cau(d.sai), cau(d.trong), 'L' + ma];
}

function so(x, max) { return typeof x === 'number' && isFinite(x) && x >= 0 && x <= max ? Math.round(x * 100) / 100 : null; }
/** Bỏ khoảng trắng thừa và các dấu ở đầu có thể biến ô thành công thức. */
function gon(x, dai) { return String(x == null ? '' : x).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s=+\-@']+/, '').slice(0, dai).trim(); }
/** 12a5, 12 A05 đều thành 12A05 để không bị tách thành hai lớp. */
function chuanLop(x) { return gon(x, 12).toUpperCase().replace(/\s/g, '').replace(/^(\d{2}[A-Z]+)(\d)$/, '$10$2'); }
function cau(x) {
  if (!Array.isArray(x)) return '';
  var ds = x.filter(function (n) { return typeof n === 'number' && n % 1 === 0 && n >= 1 && n <= 60; });
  return ds.length ? 'Câu ' + ds.join(', ') : '';
}

function moBang() {
  var kho = PropertiesService.getScriptProperties();
  var ma = kho.getProperty('BANG');
  if (ma) return SpreadsheetApp.openById(ma);
  var bang = SpreadsheetApp.create(TEN_BANG);
  bang.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh');
  var trang = bang.getSheets()[0].setName('Kết quả');
  dauBang(trang, COT, [130, 60, 170, 110, 80, 60, 90, 80, 100, 70, 220, 160, 90]);
  trang.getRange('A2:A').setNumberFormat('dd/mm/yyyy hh:mm');
  trang.getRange('F2:I').setNumberFormat('0.00');
  trang.hideColumns(COT.length);
  dauBang(bang.insertSheet('Theo học sinh'), ['Lớp', 'Họ tên', 'Số lượt nộp', 'Số đề đã làm', 'Điểm cao nhất', 'Điểm trung bình', 'Nộp gần nhất'], [60, 170, 90, 100, 100, 110, 130]);
  dauBang(bang.insertSheet('Câu hay sai'), ['Lớp', 'Đề', 'Câu', 'Số lượt sai', 'Số lượt nộp', 'Tỉ lệ sai'], [60, 110, 60, 90, 90, 80]);
  bang.setActiveSheet(trang);
  kho.setProperty('BANG', bang.getId());
  return bang;
}

function dauBang(trang, ten, rong) {
  trang.getRange(1, 1, 1, ten.length).setValues([ten]).setFontWeight('bold').setBackground('#5a2cc4').setFontColor('#ffffff');
  trang.setFrozenRows(1);
  rong.forEach(function (r, i) { trang.setColumnWidth(i + 1, r); });
}

/** Tính lại hai trang tổng hợp từ trang Kết quả. Xóa dòng sai ở trang Kết quả rồi chạy hàm capNhat để tính lại. */
function capNhat() { tongHop(moBang()); }

function tongHop(bang) {
  var trang = bang.getSheetByName('Kết quả');
  var n = trang.getLastRow() - 1;
  var kq = tinhTongHop(n > 0 ? trang.getRange(2, 1, n, COT.length).getValues() : []);
  ghi(bang.getSheetByName('Theo học sinh'), kq.em, {5: '0.00', 6: '0.00', 7: 'dd/mm/yyyy hh:mm'});
  ghi(bang.getSheetByName('Câu hay sai'), kq.cau, {6: '0%'});
}

function tinhTongHop(dong) {
  var em = {}, luot = {}, sai = {};
  dong.forEach(function (d) {
    if (!d[1] || !d[2]) return;
    var k = d[1] + '|' + String(d[2]).toLowerCase();
    var e = em[k] || (em[k] = {lop: d[1], ten: d[2], so: 0, de: {}, cao: 0, tong: 0, moi: d[0]});
    e.so++; e.de[d[3]] = 1; e.cao = Math.max(e.cao, Number(d[5])); e.tong += Number(d[5]);
    if (d[0] >= e.moi) { e.moi = d[0]; e.ten = d[2]; }
    var nhom = d[1] + '|' + d[3];
    luot[nhom] = (luot[nhom] || 0) + 1;
    (String(d[10]).match(/\d+/g) || []).forEach(function (c) {
      var s = nhom + '|' + c;
      (sai[s] || (sai[s] = {lop: d[1], de: d[3], cau: Number(c), so: 0, nhom: nhom})).so++;
    });
  });
  var ten = function (x) { var t = String(x).split(' '); return t[t.length - 1] + ' ' + x; };
  return {
    em: Object.keys(em).map(function (k) { return em[k]; })
      .sort(function (a, b) { return String(a.lop).localeCompare(String(b.lop)) || ten(a.ten).localeCompare(ten(b.ten), 'vi'); })
      .map(function (e) { return [e.lop, e.ten, e.so, Object.keys(e.de).length, e.cao, Math.round(e.tong / e.so * 100) / 100, e.moi]; }),
    cau: Object.keys(sai).map(function (k) { return sai[k]; })
      .sort(function (a, b) { return String(a.lop).localeCompare(String(b.lop)) || b.so / luot[b.nhom] - a.so / luot[a.nhom] || b.so - a.so || String(a.de).localeCompare(String(b.de)) || a.cau - b.cau; })
      .map(function (s) { return [s.lop, s.de, s.cau, s.so, luot[s.nhom], s.so / luot[s.nhom]]; })
  };
}

function ghi(trang, dong, dinhDang) {
  var cu = trang.getLastRow() - 1;
  if (cu > 0) trang.getRange(2, 1, cu, trang.getLastColumn()).clearContent();
  if (!dong.length) return;
  trang.getRange(2, 1, dong.length, dong[0].length).setValues(dong);
  Object.keys(dinhDang).forEach(function (c) { trang.getRange(2, Number(c), dong.length, 1).setNumberFormat(dinhDang[c]); });
}

function traLoi(d) { return ContentService.createTextOutput(JSON.stringify(d)).setMimeType(ContentService.MimeType.JSON); }
