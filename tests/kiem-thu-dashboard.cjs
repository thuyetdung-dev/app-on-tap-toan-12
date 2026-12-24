const assert=require('node:assert/strict');
const d=require('../giao-vien.js');
const header=['Nộp lúc','Lớp','Họ tên','Đề','Cách làm','Điểm','Trắc nghiệm','Đúng/Sai','Trả lời ngắn','Số phút','Câu sai','Câu bỏ trống','Mã lượt'];
const sample=d.sample();
const parsedSample=d.parseResults(d.csvText(header,sample.rows.map(d.resultRow)));
assert.equal(parsedSample.data.length,sample.rows.length);assert.equal(parsedSample.invalid,0);
assert.equal(sample.people.length,42);
const raw=d.csvText(header,[
 ['23/12/2026 09:15','12 a1','HS A','Mã 121','Tự luyện','7,5',2.5,3,2,45,'Câu 1, 3','Câu 3, 17','abc'],
 ['23/12/2026 10:20','12A01','HS A','Mã 121','Thi thử',8,3,3,2,60,'Câu 2','', 'def'],
 ['23/12/2026 10:20','12A01','HS A','Mã 121','Thi thử',8,3,3,2,60,'Câu 2','', 'def'],
 ['23/12/2026 10:20','12A01','HS B','Mã 121','Thi thử',13,6,4,3,60,'','', 'ghi'],
 ['22/12/2026 10:20','12A02','HS A','Mã 122','Thi thử',4,1,2,1,30,'Câu 1','Câu 6', 'jkl']
]);
const p=d.parseResults(raw);assert.equal(p.data.length,3);assert.equal(p.invalid,1);assert.equal(p.duplicate,1);
assert.equal(p.data[0].cls,'12A01');assert.equal(p.data[0].score,7.5);assert.deepEqual(p.data[0].wrong,[1,3]);
const roster=d.parseRoster('Lớp;Họ và tên\n12A1;HS A\n12A01;HS B\n12A02;HS A\n12A02;HS A');
assert.equal(roster.data.length,3);assert.equal(roster.duplicate,1);
const a=d.aggregate(p.data,roster.data);assert.equal(a.active,2);assert.equal(a.matched,2);assert.equal(a.rosterN,3);
assert.equal(a.avg,6.5);assert.equal(a.pass,2);assert.equal(a.partN,3);
assert.equal(a.questions.find(x=>x.exam==='Mã 121'&&x.q===3).issue,1);
assert.equal(a.questions.find(x=>x.exam==='Mã 121'&&x.q===3).total,2);
assert.equal(a.students.find(x=>x.name==='HS B').attempts,0);
assert.equal(d.dateKey('31/02/2026'),'');assert.equal(d.dateKey('23/12/2026 09:15'),'2026-12-23T09:15:00');
assert.deepEqual(d.parseCsv('a,b\n"one, two","double ""quote"""'),[['a','b'],['one, two','double "quote"']]);
assert.ok(d.csvText(['n'],[['=SUM(1)']]).includes("'=SUM(1)"));
const demo=d.aggregate(parsedSample.data,sample.people);assert.equal(demo.rosterN,42);assert.ok(demo.matched<42);assert.equal(demo.active,demo.matched);
console.log('PASS: CSV Unicode, dấu phân cách, làm sạch dữ liệu, loại trùng, điểm lỗi, tỷ lệ lớp, câu sai/trống, xuất CSV an toàn; '+sample.rows.length+' lượt mẫu.');
