const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict'), path = require('node:path');
const base = path.resolve(__dirname,'..');
const html = fs.readFileSync(path.join(base,'index.html'),'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const source = scripts.at(-1);
const extract = (start,end) => source.slice(source.indexOf('      function '+start+'('),source.indexOf('      function '+end+'('));
const sandbox = {window:{},console}; vm.createContext(sandbox);
vm.runInContext(scripts.find(s=>s.includes('var EXAMS =')),sandbox);
for(const name of ['de-them.js','nguyen-ham.js','doi-so.js']) vm.runInContext(fs.readFileSync(path.join(base,name),'utf8'),sandbox);
vm.runInContext('const tfPoints=[0,.1,.25,.5,1];'+extract('answered','queueResult').split('// ---------- gửi')[0]+extract('grade','start')+';globalThis.grade=grade;',sandbox);
const exams = [...sandbox.EXAMS,...(sandbox.window.DE_THEM||[]),...(sandbox.window.NGUYEN_HAM||[])];
let cases=0;
function test(exam) {
 const essay = exam.questions.some(q=>q.part===4);
 const answers = Object.fromEntries(exam.questions.map((q,i)=>[i,q.ans]));
 const perfect=sandbox.grade(exam,answers), empty=sandbox.grade(exam,{});
 assert.equal(empty.total,0,exam.title+' blank'); assert.ok(Number.isFinite(perfect.total));
 if(!essay) assert.equal(perfect.total,10,exam.title+' perfect');
 if(exam.heSo) assert.deepEqual(Array.from(perfect.per),[3,4,3,0],exam.title+' per part');
 assert.ok(perfect.detail.every(q=>Number.isFinite(q.points)));
 cases++;
}
for(const exam of exams)test(exam);
for(let ky=1;ky<=8;ky++)for(let n=1000;n<1010;n++)test(sandbox.window.DoiSo.de(700000+(ky-1)*10000+n));
const tf={cat:'chuyende',questions:[{part:2,ans:[true,false,true,false]}]};
assert.deepEqual([0,1,2,3,4].map(n=>sandbox.grade(tf,{0:[true,false,true,false].map((v,i)=>i<n?v:!v)}).total),[0,1,2.5,5,10]);
console.log('PASS:',cases,'đề / lượt luyện; gồm 80 đề đổi số. Đúng/sai đủ 5 mức điểm.');
