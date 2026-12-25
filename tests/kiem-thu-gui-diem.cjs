// Chạy Ma.gs với Google Sheet giả lập trong bộ nhớ.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict'), path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, '../google-sheet/Ma.gs'), 'utf8');
function moi() {
  const dem = {tongHop: 0, flush: 0}, props = {}, lich = [];
  const Trang = ten => { const o = []; let s = {
    ten, o, setName(t) { s.ten = t; return s; }, getLastRow: () => o.length, getLastColumn: () => Math.max(0, ...o.map(r => r.length)),
    setFrozenRows() {}, setColumnWidth() {}, hideColumns() {},
    getRange(r, c, n = 1, m = 1) { const g = {
      getValues: () => Array.from({length: n}, (_, i) => Array.from({length: m}, (_, j) => o[r - 1 + i]?.[c - 1 + j] ?? '')),
      setValues(v) { v.forEach((d, i) => d.forEach((x, j) => { (o[r - 1 + i] ||= [])[c - 1 + j] = x; })); return g; },
      clearContent() { o.splice(r - 1, n); return g; }, setNumberFormat: () => g, setFontWeight: () => g, setBackground: () => g, setFontColor: () => g}; return g; }}; return s; };
  const trang = [Trang('Trang 1')];
  const bang = {getSheets: () => trang, getSheetByName: t => trang.find(x => x.ten === t), insertSheet(t) { const x = Trang(t); trang.push(x); return x; },
    setSpreadsheetTimeZone() {}, setActiveSheet() {}, getId: () => 'b', getUrl: () => 'u'};
  const ctx = vm.createContext({console: {error() {}}, Logger: {log() {}},
    SpreadsheetApp: {create: () => bang, openById: () => bang, flush() { dem.flush++; }},
    PropertiesService: {getScriptProperties: () => ({getProperty: k => props[k] ?? null, setProperty(k, v) { props[k] = v; }, deleteProperty(k) { delete props[k]; }})},
    LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})},
    ScriptApp: {getProjectTriggers: () => [...lich], deleteTrigger(t) { lich.splice(lich.indexOf(t), 1); },
      newTrigger: f => ({timeBased: () => ({everyMinutes: n => ({create() { lich.push({phut: n, getHandlerFunction: () => f}); }})})})},
    ContentService: {MimeType: {JSON: 1}, createTextOutput: t => ({setMimeType: () => JSON.parse(t)})}});
  vm.runInContext(code, ctx); const goc = ctx.tongHop; ctx.tongHop = b => { dem.tongHop++; goc(b); };
  const gui = (id, ten = 'HS A', them = {}) => ctx.doPost({postData: {contents: JSON.stringify({id, ten, lop: '12a5', de: 'Mã 121', thi: true, diem: 7, p1: 2, p2: 3, p3: 2, phut: 30, sai: [1, 3], trong: [], ...them})}});
  return {ctx, dem, props, lich, bang, gui, dong: t => bang.getSheetByName(t).o.slice(1)};
}
let a = moi(); a.ctx.batDau(); a.ctx.batDau();
assert.equal(a.lich.length, 1, 'chạy lại không tạo thêm lịch'); assert.equal(a.lich[0].phut, 5);
a.dem.tongHop = 0; for (let i = 0; i < 41; i++) assert.equal(a.gui('luot-' + i, 'HS ' + i).ok, true);
assert.equal(a.dem.tongHop, 0, 'nộp bài không tính tổng hợp'); assert.equal(a.dem.flush, 41); assert.equal(a.dong('Kết quả').length, 41); assert.equal(a.dong('Theo học sinh').length, 0);
assert.equal(a.gui('luot-0', 'HS 0').ok, true); assert.equal(a.dong('Kết quả').length, 41, 'gửi lại không ghi trùng');
a.ctx.capNhatDinhKy(); assert.equal(a.dem.tongHop, 1); assert.equal(a.dong('Theo học sinh').length, 41); assert.deepEqual([...a.dong('Câu hay sai')[0]], ['12A05', 'Mã 121', 1, 41, 41, 1]);
a.ctx.capNhatDinhKy(); assert.equal(a.dem.tongHop, 1, 'không có bài mới thì không tính lại');
// Tính tổng hợp bị lỗi thì lần sau phải thử lại
a.gui('luot-99'); const dung = a.ctx.tongHop; a.ctx.tongHop = () => { throw new Error('hỏng'); }; assert.throws(() => a.ctx.capNhatDinhKy()); a.ctx.tongHop = dung; a.ctx.capNhatDinhKy(); assert.equal(a.dong('Theo học sinh').length, 42);
// Dữ liệu sai bị bỏ hẳn; bảng đầy thì máy học sinh giữ lại
assert.deepEqual(a.gui('luot-x', 'HS', {diem: 13}), {ok: false, bo: true});
vm.runInContext('TOI_DA = 10', a.ctx); const day = a.gui('luot-y'); assert.equal(day.ok, false); assert.equal(day.bo, undefined);
// Chỉ dán mã mới mà chưa chạy batDau: vẫn tính ngay như bản cũ
let b = moi(); b.gui('luot-1'); assert.equal(b.dem.tongHop, 1); assert.equal(b.dong('Theo học sinh').length, 1);
console.log('PASS: nhận 41 bài không tính lại tổng hợp, lịch 5 phút, chống trùng, thử lại khi lỗi, bảng đầy, chưa đặt lịch.');
