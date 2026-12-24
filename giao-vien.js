'use strict';
(function(){
const headers=['Nộp lúc','Lớp','Họ tên','Đề','Cách làm','Điểm','Trắc nghiệm','Đúng/Sai','Trả lời ngắn','Số phút','Câu sai','Câu bỏ trống','Mã lượt'];
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim().replace(/\s+/g,' ');
const cls=s=>String(s??'').trim().toUpperCase().replace(/\s+/g,'').replace(/^(\d{2}[A-Z]+)(\d)$/,'$10$2');
const name=s=>String(s??'').trim().replace(/\s+/g,' ');
const identity=(c,n)=>cls(c)+'|'+name(n).toLocaleLowerCase('vi');
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=s=>s==null||String(s).trim()===''?NaN:Number(String(s).trim().replace(',','.'));
const fmt=n=>Number.isFinite(n)?n.toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
const pct=n=>Number.isFinite(n)?Math.round(n*100)+'%':'—';
const pad=n=>String(n).padStart(2,'0');
const today=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dateKey=s=>{
  const v=String(s??'').trim();
  let m=v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  let y,mo,d,h=0,min=0,sec=0;
  if(m){[,d,mo,y,h=0,min=0,sec=0]=m.map((x,i)=>i?Number(x||0):x);}
  else {m=v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/);if(!m)return '';[,y,mo,d,h=0,min=0,sec=0]=m.map((x,i)=>i?Number(x||0):x);}
  const z=new Date(y,mo-1,d,h,min,sec);
  return z.getFullYear()===y&&z.getMonth()===mo-1&&z.getDate()===d&&z.getHours()===h&&z.getMinutes()===min&&z.getSeconds()===sec?today(z)+'T'+pad(h)+':'+pad(min)+':'+pad(sec):'';
};
const dateShow=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4)+' '+d.slice(11,16):'—';
const questionList=s=>[...new Set((String(s??'').match(/\d+/g)||[]).map(Number).filter(x=>x>=1&&x<=60))].sort((a,b)=>a-b);
function parseCsv(raw){
  raw=String(raw).replace(/^\uFEFF/,'');
  const head=raw.split(/\r?\n/)[0]||'';
  const sep=['\t',';',','].sort((a,b)=>head.split(b).length-head.split(a).length)[0];
  const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<raw.length;i++){
    let c=raw[i];if(quoted){if(c==='"'&&raw[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}
    else if(c==='"'&&cell==='')quoted=true;else if(c===sep){row.push(cell);cell='';}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&raw[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}
    else cell+=c;
  }
  if(quoted)throw new Error('CSV chứa ô chưa đóng dấu ngoặc kép.');
  row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
function colMap(row){const m=new Map();row.forEach((x,i)=>m.set(norm(x),i));return m;}
function findCol(m,...alts){for(const x of alts)if(m.has(norm(x)))return m.get(norm(x));return -1;}
function parseResults(raw){
 const rows=parseCsv(raw);if(!rows.length)throw Error('Tệp không có dữ liệu.');
 const m=colMap(rows.shift());
 const cols=[findCol(m,'Nộp lúc','Thời gian nộp'),findCol(m,'Lớp'),findCol(m,'Họ tên','Họ và tên'),findCol(m,'Đề','Tên đề'),findCol(m,'Cách làm','Chế độ'),findCol(m,'Điểm','Tổng điểm'),findCol(m,'Trắc nghiệm'),findCol(m,'Đúng/Sai','Đúng / Sai'),findCol(m,'Trả lời ngắn'),findCol(m,'Số phút','Phút'),findCol(m,'Câu sai'),findCol(m,'Câu bỏ trống'),findCol(m,'Mã lượt')];
 const required=[0,1,2,3,4,5,10,11];const missing=required.filter(i=>cols[i]<0);if(missing.length)throw Error('Thiếu cột: '+missing.map(i=>headers[i]).join(', ')+'. Hãy tải trang Kết quả đầy đủ.');
 let invalid=0,duplicate=0;const data=[],seen=new Set();
 for(const raw of rows){const v=cols.map(i=>i<0?'':raw[i]??'');const date=dateKey(v[0]),c=cls(v[1]),n=name(v[2]),exam=name(v[3]),mode=norm(v[4])==='thi thu'?'Thi thử':norm(v[4])==='tu luyen'?'Tự luyện':'';
  const score=num(v[5]);if(!date||!c||!n||!exam||!mode||!Number.isFinite(score)||score<0||score>10){invalid++;continue;}
  const id=name(v[12]);if(id&&seen.has(id)){duplicate++;continue;}if(id)seen.add(id);
  const wrong=questionList(v[10]),blank=questionList(v[11]);const part=v.slice(6,9).map(num),minutes=num(v[9]);
  data.push({date,cls:c,name:n,exam,mode,score,part,minutes:minutes>=0?minutes:null,wrong,blank,id});
 }
 return {data,invalid,duplicate};
}
function parseRoster(raw){
 const rows=parseCsv(raw);if(!rows.length)throw Error('Danh sách trống.');const m=colMap(rows.shift()),a=findCol(m,'Lớp'),b=findCol(m,'Họ tên','Họ và tên');
 if(a<0||b<0)throw Error('Danh sách lớp cần hai cột Lớp và Họ tên.');
 const people=new Map();let invalid=0,duplicate=0;
 for(const row of rows){const c=cls(row[a]),n=name(row[b]);if(!c||!n){invalid++;continue;}const k=identity(c,n);if(people.has(k)){duplicate++;continue;}people.set(k,{cls:c,name:n});}
 return {data:[...people.values()],invalid,duplicate};
}
function aggregate(records, roster=null){
 const students=new Map(),classes=new Map(),questions=new Map(),examCounts=new Map();
 const getClass=c=>{if(!classes.has(c))classes.set(c,{cls:c,students:new Set(),attempts:0,sum:0,pass:0,roster:0,matched:0});return classes.get(c);};
 const distribution=[0,0,0,0,0],partSums=[0,0,0];let partN=0,sum=0,pass=0;
 for(const r of records){
  sum+=r.score;pass+=Number(r.score>=5);distribution[r.score<3?0:r.score<5?1:r.score<7?2:r.score<8?3:4]++;
  const k=identity(r.cls,r.name);if(!students.has(k))students.set(k,{key:k,cls:r.cls,name:r.name,attempts:0,exams:new Set(),sum:0,max:null,latest:'',records:[]});
  const e=students.get(k);e.attempts++;e.exams.add(r.exam);e.sum+=r.score;e.max=Math.max(e.max??0,r.score);if(r.date>=e.latest){e.latest=r.date;e.name=r.name;}e.records.push(r);
  const c=getClass(r.cls);c.students.add(k);c.attempts++;c.sum+=r.score;c.pass+=Number(r.score>=5);
  // Source system uses 3-4-3 for standard tests; specialized totals may concentrate in one section.
  if(!/chuyen de|nang cao tu luan/.test(norm(r.exam))&&r.part.every((p,i)=>Number.isFinite(p)&&p>=0&&p<=[3,4,3][i])&&Math.abs(r.part.reduce((a,b)=>a+b,0)-r.score)<=.021){partN++;r.part.forEach((x,i)=>partSums[i]+=x);}
  examCounts.set(r.exam,(examCounts.get(r.exam)||0)+1);
  const wrong=new Set(r.wrong),blank=new Set(r.blank);
  for(const q of new Set([...wrong,...blank])){const key=JSON.stringify([r.exam,q]);if(!questions.has(key))questions.set(key,{exam:r.exam,q,wrong:0,blank:0,issue:0});const obj=questions.get(key);obj.issue++;if(wrong.has(q))obj.wrong++;if(blank.has(q))obj.blank++;}
 }
 let matched=0;if(roster){for(const r of roster){const k=identity(r.cls,r.name),c=getClass(r.cls);c.roster++;if(students.has(k)){matched++;c.matched++;}else students.set(k,{key:k,cls:r.cls,name:r.name,attempts:0,exams:new Set(),sum:0,max:null,latest:'',records:[]});}}
 return {students:[...students.values()],classes:[...classes.values()],questions:[...questions.values()].map(x=>({...x,total:examCounts.get(x.exam)})),distribution,partSums,partN,avg:records.length?sum/records.length:NaN,pass,matched,active:[...students.values()].filter(s=>s.attempts).length,rosterN:roster?.length??null};
}
function sample(){
 const people=[],rows=[];const exams=['Mã 121','Mã 122','Đề đổi số Chương I','Đề đổi số Chương IV'];let id=0;
 ['12A01','12A02','12A03'].forEach((c,ci)=>{for(let i=1;i<=14;i++){const n='HS '+pad(i)+' ('+c+')';people.push({cls:c,name:n});if(i>12-ci%2)continue;for(let j=0;j<2+(i%3===0);j++){let exam=exams[(i+j+ci)%exams.length],p1=(4+(i*3+j+ci)%9)*.25,p2=(7+(i*5+j*3+ci)%10)*.25,p3=(1+(i+j*2+ci)%6)*.5;let day=new Date();day.setDate(day.getDate()-(i+j)%15);let wrong=[1+(i+j)%12,13+(i+ci)%2,exam.includes('Chương')?16:19],blank=i%5===0?[exam.includes('Chương')?17:22]:[];rows.push({date:today(day)+'T'+pad(8+j)+':30:00',cls:c,name:n,exam,mode:j%2?'Thi thử':'Tự luyện',score:p1+p2+p3,part:[p1,p2,p3],minutes:25+(i*3+j*7)%55,wrong,blank,id:'DEMO-'+(++id)});}}});
 return {rows,people};
}
function csvEscape(value){let s=String(value??'');if(/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function csvText(cols,rows){return '\uFEFF'+[cols,...rows].map(r=>r.map(csvEscape).join(',')).join('\r\n');}
function resultRow(r){return [dateShow(r.date),r.cls,r.name,r.exam,r.mode,r.score,...r.part.map(x=>Number.isFinite(x)?x:''),r.minutes??'',r.wrong.join(', '),r.blank.join(', '),r.id];}
function download(filename,cols,rows){const url=URL.createObjectURL(new Blob([csvText(cols,rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
if(typeof module!=='undefined'&&module.exports){module.exports={parseCsv,parseResults,parseRoster,aggregate,sample,csvText,resultRow,dateKey,identity};return;}
let records=[],roster=null,source='demo',sourceName='',rosterName='',pageS=1,pageA=1,filtered=[],report=null;
const options=(id,values,defaultText)=>{const e=$(id),old=e.value;e.innerHTML='<option value="">'+esc(defaultText)+'</option>'+[...new Set(values)].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true})).map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');if([...e.options].some(o=>o.value===old))e.value=old;};
function msg(s){$('notice').textContent=s;}
function loadSource(){
 const tag=$('sourceLabel');tag.className='source-label '+(source==='real'?'real':source==='empty'?'empty':'');
 tag.textContent=source==='demo'?'Dữ liệu minh họa':source==='real'?'Dữ liệu đã nhập':'Chưa có dữ liệu';
 $('sourceTitle').textContent=source==='demo'?'Khám phá báo cáo':source==='real'?sourceName:'Nạp tệp kết quả để bắt đầu';
 $('sourceInfo').textContent=source==='demo'?'Dữ liệu giả lập · Không phải kết quả học sinh thật.':source==='real'?records.length+' lượt hợp lệ · '+(roster?roster.length+' học sinh trong danh sách lớp':'Chưa nhập danh sách lớp'):'Dashboard sẽ cập nhật ngay sau khi chọn tệp CSV.';
 options('classFilter',[...records.map(r=>r.cls),...(roster||[]).map(r=>r.cls)],'Tất cả lớp');options('examFilter',records.map(r=>r.exam),'Tất cả đề');render(true);
}
function reset(){['classFilter','examFilter','modeFilter','from','to','search'].forEach(x=>$(x).value='');render(true);}
function setDemo(){const s=sample();records=s.rows;roster=s.people;source='demo';sourceName='';rosterName='';msg('');reset();loadSource();}
function clear(){records=[];roster=null;source='empty';sourceName='';rosterName='';msg('Đã xóa dữ liệu khỏi bộ nhớ phiên này.');reset();loadSource();}
const cell=(x,klass='')=>'<td'+(klass?' class="'+klass+'"':'')+'>'+esc(x)+'</td>';
const row=(a)=>'<tr>'+a.join('')+'</tr>';
const empty=(text,n)=>'<tr><td colspan="'+n+'" class="emptyText">'+esc(text)+'</td></tr>';
const scoreCell=x=>cell(fmt(x),'score '+(x>=7?'good':x<5?'low':''));
const bar=(label,value,max,color='',part=false)=>'<div class="barrow '+(part?'partbar':'')+'"><span>'+esc(label)+'</span><div class="track" role="img" aria-label="'+esc(label+': '+(part?pct(value):value))+'"><div class="fill '+color+'" style="width:'+Math.min(100,max?value/max*100:0)+'%"></div></div><b>'+esc(part?pct(value):value)+'</b></div>';
function metric(label,value,meta,good=false){return '<div class="metric '+(good?'good':'')+'"><span class="label">'+esc(label)+'</span><strong class="value">'+esc(value)+'</strong><span class="meta">'+esc(meta)+'</span></div>';}
function render(resetPage=false){
 if(resetPage){pageS=1;pageA=1;}
 const c=$('classFilter').value,e=$('examFilter').value,m=$('modeFilter').value,from=$('from').value,to=$('to').value,q=norm($('search').value);
 const fitsPerson=r=>(!c||r.cls===c)&&(!q||norm(r.name).includes(q));
 filtered=records.filter(r=>fitsPerson(r)&&(!e||r.exam===e)&&(!m||r.mode===m)&&(!from||r.date.slice(0,10)>=from)&&(!to||r.date.slice(0,10)<=to));
 const scopedRoster=roster===null?null:roster.filter(fitsPerson);
 report=aggregate(filtered,scopedRoster);
 $('filterCount').textContent=(from&&to&&from>to?'Khoảng ngày không hợp lệ · ':'')+filtered.length+' lượt / '+records.length+' toàn bộ';
 $('export').disabled=!filtered.length;$('exportStudents').disabled=!report.students.length;
 const a=report,n=filtered.length;
 $('kpis').innerHTML=[
 metric('Học sinh đã nộp',a.active,'Học sinh khác nhau trong bộ lọc'),
 metric('Lượt nộp bài',n,'Gồm tự luyện và thi thử'),
 metric('Điểm trung bình',fmt(a.avg),'Trung bình theo lượt nộp'),
 metric('Lượt đạt ≥ 5',n?pct(a.pass/n):'—',a.pass+' / '+n+' lượt',true),
 metric('Tỷ lệ tham gia',a.rosterN?pct(a.matched/a.rosterN):'—',a.rosterN===null?'Cần nhập danh sách lớp':a.matched+' / '+a.rosterN+' học sinh có tên trong DS',true)].join('');
 $('distribution').innerHTML=n?['Dưới 3','3 đến < 5','5 đến < 7','7 đến < 8','8 đến 10'].map((x,i)=>bar(x,a.distribution[i],Math.max(...a.distribution),['red','orange','','green','green'][i])).join(''):'<p class="emptyText">Không có lượt nộp trong bộ lọc.</p>';
 $('sections').innerHTML=a.partN?['Trắc nghiệm','Đúng/Sai','Trả lời ngắn'].map((x,i)=>bar(x,a.partSums[i]/(a.partN*[3,4,3][i]),1,'',true)).join('')+'<p class="small">'+a.partN+' / '+n+' lượt đủ điều kiện phân tích.</p>':'<p class="emptyText">Chưa có dữ liệu điểm từng phần phù hợp.</p>';
 $('classes').innerHTML=a.classes.length?a.classes.sort((x,y)=>x.cls.localeCompare(y.cls,'vi',{numeric:true})).map(x=>row([cell(x.cls),cell(x.students.size),cell(x.attempts),scoreCell(x.attempts?x.sum/x.attempts:NaN),cell(x.attempts?pct(x.pass/x.attempts):'—'),cell(x.roster?x.matched+'/'+x.roster+' · '+pct(x.matched/x.roster):'—')])).join(''):empty('Không có dữ liệu lớp.',6);
 const sort=$('issueSort').value;
 $('questions').innerHTML=a.questions.length?a.questions.sort((x,y)=>y[sort]/y.total-x[sort]/x.total||y[sort]-x[sort]||x.exam.localeCompare(y.exam)||x.q-y.q).slice(0,15).map(x=>row([cell(x.exam),cell(x.q),cell(x.total),cell(x.wrong+' · '+pct(x.wrong/x.total)),cell(x.blank+' · '+pct(x.blank/x.total)),'<td><div class="table-issue"><div class="track"><div class="fill red" style="width:'+x.issue/x.total*100+'%"></div></div><b>'+pct(x.issue/x.total)+'</b></div></td>'])).join(''):empty('Không có câu sai hoặc bỏ trống trong dữ liệu lọc.',6);
 renderStudents();renderAttempts();
}
const pageSize=20;
function paging(id,page,count,onPage){const pages=Math.max(1,Math.ceil(count/pageSize));$(id).innerHTML='<span>Trang '+page+' / '+pages+' · '+count+' dòng</span><button class="button secondary" data-page="prev" '+(page<=1?'disabled':'')+'>Trước</button><button class="button secondary" data-page="next" '+(page>=pages?'disabled':'')+'>Sau</button>';$(id).querySelectorAll('button').forEach(b=>b.onclick=()=>onPage(page+(b.dataset.page==='next'?1:-1)));}
function sortedStudents(){const sort=$('studentSort').value;return [...report.students].sort((a,b)=>{const av=a.attempts?a.sum/a.attempts:null,bv=b.attempts?b.sum/b.attempts:null;return (sort==='high'?(bv??-1)-(av??-1):sort==='low'?(av??11)-(bv??11):sort==='attempts'?b.attempts-a.attempts:0)||a.cls.localeCompare(b.cls,'vi',{numeric:true})||a.name.localeCompare(b.name,'vi');});}
function renderStudents(){const all=sortedStudents();pageS=Math.min(pageS,Math.max(1,Math.ceil(all.length/pageSize)));$('students').innerHTML=all.length?all.slice((pageS-1)*pageSize,pageS*pageSize).map(x=>row(['<td><button class="student-name" data-student="'+esc(x.key)+'">'+esc(x.name)+'</button></td>',cell(x.cls),cell(x.attempts),cell(x.exams.size),scoreCell(x.attempts?x.sum/x.attempts:NaN),scoreCell(x.max??NaN),cell(dateShow(x.latest)),'<td><span class="status '+(x.attempts?'':'off')+'">'+(x.attempts?'Đã nộp':'Chưa nộp')+'</span></td>'])).join(''):empty('Không có học sinh phù hợp.',8);paging('studentPaging',pageS,all.length,p=>{pageS=p;renderStudents();});}
function renderAttempts(){const all=[...filtered].sort((a,b)=>b.date.localeCompare(a.date));pageA=Math.min(pageA,Math.max(1,Math.ceil(all.length/pageSize)));$('attempts').innerHTML=all.length?all.slice((pageA-1)*pageSize,pageA*pageSize).map(r=>row([cell(dateShow(r.date)),cell(r.cls),cell(r.name),cell(r.exam),cell(r.mode),scoreCell(r.score),cell(r.minutes??'—'),cell(r.wrong.join(', ')||'—'),cell(r.blank.join(', ')||'—')])).join(''):empty('Chưa có lượt nộp phù hợp.',9);paging('attemptPaging',pageA,all.length,p=>{pageA=p;renderAttempts();});}
async function readFile(input,parse,isRoster){const file=input.files[0];if(!file)return;try{if(file.size>15*1024*1024)throw Error('Tệp lớn hơn 15 MB. Hãy lọc theo học kỳ rồi xuất CSV nhỏ hơn.');const result=parse(await file.text());if(!result.data.length)throw Error('Không có dòng hợp lệ. Kiểm tra hàng tiêu đề và định dạng.');if(isRoster){if(source==='demo'){records=[];source='empty';sourceName='';}roster=result.data;rosterName=file.name;}else{if(source==='demo')roster=null;source='real';sourceName=file.name;records=result.data;}loadSource();msg('Đã nạp '+result.data.length+' '+(isRoster?'học sinh':'lượt nộp')+' từ '+file.name+'. '+result.invalid+' dòng không hợp lệ, '+result.duplicate+' dòng trùng đã bỏ qua.'+(!isRoster&&result.invalid?' Kiểm tra điểm ngoài thang 10, ngày hoặc trường bắt buộc.':'')+(isRoster?' Danh sách: '+rosterName+'.':''));}catch(e){msg('Không thể nhập: '+e.message);}finally{input.value='';}}
$('pickResults').onclick=()=>$('resultFile').click();$('pickRoster').onclick=()=>$('rosterFile').click();
$('resultFile').onchange=e=>readFile(e.target,parseResults,false);$('rosterFile').onchange=e=>readFile(e.target,parseRoster,true);
$('demo').onclick=setDemo;$('clear').onclick=clear;$('reset').onclick=reset;
['classFilter','examFilter','modeFilter','from','to'].forEach(id=>$(id).onchange=()=>render(true));$('search').oninput=()=>render(true);$('issueSort').onchange=()=>render();$('studentSort').onchange=()=>{pageS=1;renderStudents();};
$('export').onclick=()=>download((source==='demo'?'MINH_HOA_':'')+'Ket_qua_Toan_12_da_loc.csv',headers,filtered.map(resultRow));
$('exportStudents').onclick=()=>download((source==='demo'?'MINH_HOA_':'')+'Tong_hop_hoc_sinh.csv',['Lớp','Họ tên','Lượt nộp','Số đề','Điểm TB','Cao nhất','Nộp gần nhất','Trạng thái'],sortedStudents().map(x=>[x.cls,x.name,x.attempts,x.exams.size,x.attempts?Number((x.sum/x.attempts).toFixed(2)):'',x.max??'',dateShow(x.latest),x.attempts?'Đã nộp':'Chưa nộp']));
$('sampleResults').onclick=()=>download('MINH_HOA_Ket_qua.csv',headers,sample().rows.map(resultRow));$('sampleRoster').onclick=()=>download('MINH_HOA_Danh_sach_lop.csv',['Lớp','Họ tên'],sample().people.map(x=>[x.cls,x.name]));
$('help').onclick=()=>$('helpDialog').showModal();$('print').onclick=()=>window.print();document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('students').onclick=e=>{const b=e.target.closest('[data-student]');if(!b)return;const x=report.students.find(r=>r.key===b.dataset.student);if(!x)return;$('detailTitle').textContent=x.name+' · '+x.cls;$('detailBody').innerHTML=x.records.length?'<div class="table-scroll"><table><thead><tr><th>Ngày nộp</th><th>Đề</th><th>Điểm</th><th>Câu sai</th><th>Bỏ trống</th></tr></thead><tbody>'+[...x.records].sort((a,b)=>b.date.localeCompare(a.date)).map(r=>row([cell(dateShow(r.date)),cell(r.exam),scoreCell(r.score),cell(r.wrong.join(', ')||'—'),cell(r.blank.join(', ')||'—')])).join('')+'</tbody></table></div>':'<p>Chưa có lượt nộp trong bộ lọc hiện tại.</p>';$('detailDialog').showModal();};
setDemo();
})();
