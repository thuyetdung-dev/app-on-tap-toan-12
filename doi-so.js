/* Đề đổi số: 22 câu mẫu (đúng cấu trúc 12 - 4 - 6), mỗi lần tạo là một bộ số mới, đáp án và lời giải tự tính lại.
   Câu mẫu viết theo cú pháp của Xưởng Đề Đổi Số; phần đầu tệp là bộ máy sinh số, không sửa. */
(() => {
/* VaBi engine: đọc kịch bản VaBiScript, sinh các bản đổi số */
const VB = (() => {
  const DEC = '\u0001', BS = '\u0002', BE = '\u0003';

  /* ---------- Biểu thức ---------- */
  function tokenize(s) {
    const t = []; let i = 0;
    const ops = ['&&', '||', '==', '!=', '<>', '<=', '>=', '<', '>', '=', '+', '-', '*', '/', '%', '^', '(', ')', ',', '!'];
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) {
        const m = /^[0-9]*\.?[0-9]+(e[+-]?[0-9]+)?/i.exec(s.slice(i));
        if (m) { t.push({ k: 'n', v: parseFloat(m[0]) }); i += m[0].length; continue; }
      }
      if (c === "'") {
        const j = s.indexOf("'", i + 1);
        if (j < 0) throw new Error('Thiếu dấu nháy đóng chuỗi');
        t.push({ k: 's', v: s.slice(i + 1, j) }); i = j + 1; continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i));
        t.push({ k: 'id', v: m[0] }); i += m[0].length; continue;
      }
      const op = ops.find(o => s.startsWith(o, i));
      if (!op) throw new Error('Ký tự lạ “' + c + '” trong biểu thức');
      t.push({ k: 'op', v: op }); i += op.length;
    }
    return t;
  }

  function parse(src) {
    const t = tokenize(src); let p = 0;
    const peek = () => t[p], isOp = v => t[p] && t[p].k === 'op' && t[p].v === v;
    const isKw = v => t[p] && t[p].k === 'id' && t[p].v.toLowerCase() === v;
    function expect(v) { if (!isOp(v)) throw new Error('Thiếu “' + v + '”'); p++; }
    function orE() { let a = andE(); while (isOp('||') || isKw('or')) { p++; a = { o: 'or', a, b: andE() }; } return a; }
    function andE() { let a = cmp(); while (isOp('&&') || isKw('and')) { p++; a = { o: 'and', a, b: cmp() }; } return a; }
    function cmp() {
      let a = add();
      while (t[p] && t[p].k === 'op' && ['=', '==', '!=', '<>', '<', '<=', '>', '>='].includes(t[p].v)) { const o = t[p++].v; a = { o, a, b: add() }; }
      return a;
    }
    function add() { let a = mul(); while (isOp('+') || isOp('-')) { const o = t[p++].v; a = { o, a, b: mul() }; } return a; }
    function mul() { let a = un(); while (isOp('*') || isOp('/') || isOp('%')) { const o = t[p++].v; a = { o, a, b: un() }; } return a; }
    function un() {
      if (isOp('-')) { p++; return { o: 'neg', a: un() }; }
      if (isOp('+')) { p++; return un(); }
      if (isOp('!') || isKw('not')) { p++; return { o: 'not', a: un() }; }
      return pw();
    }
    function pw() { const a = prim(); if (isOp('^')) { p++; return { o: '^', a, b: un() }; } return a; }
    function prim() {
      const k = peek();
      if (!k) throw new Error('Biểu thức bị thiếu');
      if (k.k === 'n') { p++; return { o: 'num', v: k.v }; }
      if (k.k === 's') { p++; return { o: 'str', v: k.v }; }
      if (isOp('(')) { p++; const e = orE(); expect(')'); return e; }
      if (k.k === 'id') {
        p++;
        if (isOp('(')) {
          p++; const args = [];
          if (!isOp(')')) { args.push(orE()); while (isOp(',')) { p++; args.push(orE()); } }
          expect(')'); return { o: 'call', f: k.v, args };
        }
        const lw = k.v.toLowerCase();
        if (lw === 'true' || lw === 'false') return { o: 'num', v: lw === 'true' };
        return { o: 'var', v: k.v };
      }
      throw new Error('Không hiểu “' + k.v + '”');
    }
    const e = orE();
    if (p < t.length) throw new Error('Thừa “' + t[p].v + '”');
    return e;
  }

  const cache = new Map();
  function evaluate(src, env) {
    let ast = cache.get(src);
    if (!ast) { ast = parse(src); cache.set(src, ast); }
    return ev(ast, env);
  }

  const num = x => { if (typeof x !== 'number' && typeof x !== 'boolean') throw new Error('Cần số nhưng gặp chữ “' + x + '”'); return +x; };
  const eq = (a, b) => (typeof a === 'number' && typeof b === 'number') ? Math.abs(a - b) < 1e-9 : String(a) === String(b);
  function ev(n, env) {
    switch (n.o) {
      case 'num': case 'str': return n.v;
      case 'var':
        if (!(n.v in env)) throw new Error('Biến “' + n.v + '” chưa khai báo');
        return env[n.v];
      case 'neg': return -num(ev(n.a, env));
      case 'not': return !ev(n.a, env);
      case 'and': return !!(ev(n.a, env) && ev(n.b, env));
      case 'or': return !!(ev(n.a, env) || ev(n.b, env));
      case 'call': return call(n.f, n.args, env);
    }
    const a = ev(n.a, env), b = ev(n.b, env);
    switch (n.o) {
      case '+': return (typeof a === 'string' || typeof b === 'string') ? str(a) + str(b) : num(a) + num(b);
      case '-': return num(a) - num(b);
      case '*': return num(a) * num(b);
      case '/': if (num(b) === 0) throw new Error('Chia cho 0'); return a / b;
      case '%': if (num(b) === 0) throw new Error('Chia cho 0'); return num(a) % b;
      case '^': return Math.pow(num(a), num(b));
      case '=': case '==': return eq(a, b);
      case '!=': case '<>': return !eq(a, b);
      case '<': return num(a) < num(b) - 1e-12;
      case '>': return num(a) > num(b) + 1e-12;
      case '<=': return num(a) <= num(b) + 1e-12;
      case '>=': return num(a) >= num(b) - 1e-12;
    }
  }

  /* ---------- Định dạng số ---------- */
  function fmt(x) {
    if (typeof x === 'boolean') return x ? 'Đúng' : 'Sai';
    if (typeof x === 'string') return x;
    if (!isFinite(x)) throw new Error('Kết quả không xác định (vô cực hoặc NaN)');
    let r = Math.round(x * 1e10) / 1e10;
    if (Object.is(r, -0)) r = 0;
    let s = String(r);
    if (/e/.test(s)) s = r.toFixed(10).replace(/0+$/, '').replace(/\.$/, '');
    return s.replace('.', DEC);
  }
  const str = x => fmt(x);
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  function toInts(a, b) {
    let k = 0;
    while (k < 8 && (Math.abs(a * 10 ** k - Math.round(a * 10 ** k)) > 1e-9 || Math.abs(b * 10 ** k - Math.round(b * 10 ** k)) > 1e-9)) k++;
    return [Math.round(a * 10 ** k), Math.round(b * 10 ** k)];
  }
  function frac(a, b) { // -> {s, n, d} đã rút gọn
    a = num(a); b = num(b);
    if (b === 0) throw new Error('Mẫu số bằng 0');
    let [p, q] = toInts(a, b); const g = gcd(p, q); p /= g; q /= g;
    if (q < 0) { p = -p; q = -q; }
    return { s: p < 0 ? -1 : (p > 0 ? 1 : 0), n: Math.abs(p), d: q };
  }
  const fracTex = f => f.d === 1 ? String(f.n) : '\\dfrac{' + f.n + '}{' + f.d + '}';
  const signed = (s, body, plus) => s < 0 ? '-' + body : (plus ? '+' : '') + body;
  function coefX(f, v, plus) { // hệ số phân số f nhân với v
    if (f.s === 0) return '';
    const always = /^[.0-9]/.test(v);
    const body = (f.n === 1 && f.d === 1 && !always) ? v : fracTex(f) + v;
    return signed(f.s, body, plus);
  }
  function coefNum(k, v, plus) {
    k = num(k);
    if (Math.abs(k) < 1e-12) return '';
    if (Number.isInteger(Math.round(k * 1e9) / 1e9)) return coefX(frac(k, 1), v, plus);
    return (k > 0 && plus ? '+' : '') + fmt(k) + v;
  }
  function poly(cs, v) {
    const deg = cs.length - 1; let out = '';
    cs.forEach((c, i) => {
      const d = deg - i, pv = d === 0 ? '' : d === 1 ? v : v + '^' + (d > 9 ? '{' + d + '}' : d);
      if (d === 0) { c = num(c); if (Math.abs(c) < 1e-12) return; out += (out && c > 0 ? '+' : '') + fmt(c); }
      else out += coefNum(c, pv, !!out);
    });
    return out || '0';
  }
  function canTex(a, b, c, plus) {
    c = Math.round(num(c)); if (c < 0) throw new Error('Số dưới căn âm');
    let s = 1, r = c;
    for (let k = 2; k * k <= r; k++) while (r % (k * k) === 0) { r /= k * k; s *= k; }
    const f = frac(num(a) * s, b);
    if (r === 0 || f.s === 0) return '0';
    if (r === 1) return signed(f.s, fracTex(f), plus);
    const body = (f.n === 1 && f.d === 1) ? '\\sqrt{' + r + '}' : fracTex(f) + '\\sqrt{' + r + '}';
    return signed(f.s, body, plus);
  }
  const fact = n => { n = num(n); if (n < 0 || !Number.isInteger(n)) throw new Error('Giai thừa cần số tự nhiên'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
  const roundN = (x, n) => { const k = 10 ** (n || 0); return Math.round(num(x) * k + (num(x) >= 0 ? 1e-9 : -1e-9)) / k; };
  const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  const F = {
    abs: Math.abs, ceiling: Math.ceil, floor: Math.floor, int: Math.trunc, truncate: Math.trunc,
    round: (x, n) => roundN(x, n), exp: Math.exp, log10: Math.log10, sqrt: x => { if (x < 0) throw new Error('Căn của số âm'); return Math.sqrt(x); },
    log: (x, b) => b === undefined ? Math.log(x) : Math.log(x) / Math.log(b), ln: Math.log,
    pow: Math.pow, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, max: Math.max, min: Math.min, sign: Math.sign,
    random: () => Math.random(), sinhso: (a, b) => randInt(Math.ceil(a), Math.floor(b)),
    len: s => String(s).length, upper: s => String(s).toUpperCase(), lower: s => String(s).toLowerCase(),
    hoanvi: n => fact(n), chinhhop: (n, k) => fact(n) / fact(n - k), tohop: (n, k) => fact(n) / (fact(k) * fact(n - k)),
    ucln: (a, b) => gcd(a, b), bcnn: (a, b) => Math.abs(a * b) / gcd(a, b),
    pround: (x, n) => fmt(roundN(x, n)),
    proundfix: (x, n) => { const s = roundN(x, n).toFixed(n || 0); return s.replace('.', DEC); },
    pphanso: (a, b) => { const f = frac(a, b); return f.s === 0 ? '0' : signed(f.s, fracTex(f), false); },
    pphansosign: (a, b) => { const f = frac(a, b); return f.s === 0 ? '' : signed(f.s, fracTex(f), true); },
    pcan: (a, b, c) => canTex(a, b, c, false), pcansign: (a, b, c) => canTex(a, b, c, true),
    phesosign: x => { x = num(x); return Math.abs(x) < 1e-12 ? '' : (x > 0 ? '+' : '') + fmt(x); },
    phesox: (k, v) => coefNum(k, String(v), false), phesoxsign: (k, v) => coefNum(k, String(v), true),
    pphansox: (a, b, v) => coefX(frac(a, b), String(v), false), pphansoxsign: (a, b, v) => coefX(frac(a, b), String(v), true),
    pdathucbac1: (a, b, v) => poly([a, b], v), pdathucbac2: (a, b, c, v) => poly([a, b, c], v),
    pdathucbac3: (a, b, c, d, v) => poly([a, b, c, d], v), pdathucbac4: (a, b, c, d, e, v) => poly([a, b, c, d, e], v),
    pdathucbac5: (a, b, c, d, e, f, v) => poly([a, b, c, d, e, f], v),
    pdathucbac1n: (c0, c1, v) => { c0 = num(c0); const t = coefNum(c1, v, Math.abs(c0) > 1e-12); return Math.abs(c0) > 1e-12 ? fmt(c0) + t : (t || '0'); },
    bangbienthien: (...rows) => BS + JSON.stringify(rows.map(r => splitTop(String(r).replace(/\{prime\}/g, "'")).map(x => x.trim()))) + BE
  };
  function call(name, args, env) {
    const f = name.toLowerCase();
    if (f === 'if') {
      if (args.length !== 3) throw new Error('if cần 3 đối số');
      return ev(args[0], env) ? ev(args[1], env) : ev(args[2], env);
    }
    if (!F[f]) throw new Error('Không có hàm “' + name + '”');
    const v = args.map(a => ev(a, env));
    const r = F[f](...v);
    if (typeof r === 'number' && !isFinite(r)) throw new Error('Hàm ' + name + ' cho kết quả không xác định');
    return r;
  }
  function splitTop(s) { // tách theo dấu phẩy ngoài $...$ và ngoài ngoặc
    const out = []; let cur = '', m = false, d = 0;
    for (const c of s) {
      if (c === '$') m = !m;
      if (!m && (c === '{' || c === '(')) d++;
      if (!m && (c === '}' || c === ')')) d--;
      if (c === ',' && !m && d <= 0) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur); return out;
  }

  /* ---------- Quét lệnh \vabi..{ } ---------- */
  function findCmd(text, name, from, quoteAware) { // trả về {start,end,body}
    const key = '\\' + name + '{';
    let i = text.indexOf(key, from);
    while (i >= 0) {
      let j = i + key.length, d = 1, q = false;
      for (; j < text.length; j++) {
        const c = text[j];
        if (quoteAware && c === "'") q = !q;
        if (q) continue;
        if (c === '{') d++; else if (c === '}' && --d === 0) break;
      }
      if (d !== 0) throw new Error('Lệnh \\' + ({ vabikb: 'bien', vabi: 'tinh', vabinote: 'ghichu' }[name] || name) + '{ thiếu dấu } đóng');
      return { start: i, end: j + 1, body: text.slice(i + key.length, j) };
    }
    return null;
  }
  function stripCmd(text, name) {
    let m, out = text;
    while ((m = findCmd(out, name, 0, false))) out = out.slice(0, m.start) + out.slice(m.end);
    return out;
  }
  function substitute(text, env, errs) {
    let out = '', pos = 0, m;
    while ((m = findCmd(text, 'vabi', pos, true))) {
      out += text.slice(pos, m.start);
      try { out += fmt(evaluate(m.body, env)); }
      catch (e) { errs.push('\\tinh{' + m.body + '}: ' + e.message); out += '⚠'; }
      pos = m.end;
    }
    return out + text.slice(pos);
  }

  /* ---------- Khai báo biến ---------- */
  function topIndex(s, ch, pred) {
    let d = 0, q = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === "'") q = !q; if (q) continue;
      if (c === '(' || c === '{') d++; else if (c === ')' || c === '}') d--;
      else if (d === 0 && c === ch && (!pred || pred(i))) return i;
    }
    return -1;
  }
  function parseDecl(body) {
    const eqi = body.indexOf('=');
    if (eqi < 0) throw new Error('Khai báo “' + body + '” thiếu dấu =');
    const lhs = body.slice(0, eqi).trim(); let rhs = body.slice(eqi + 1).trim(), cond = null;
    const bar = topIndex(rhs, '|', i => rhs[i + 1] !== '|' && rhs[i - 1] !== '|');
    if (bar >= 0) { cond = rhs.slice(bar + 1).trim().replace(/\?/g, '(__q)'); rhs = rhs.slice(0, bar).trim(); }
    const d = { src: body, cond };
    const tm = /^\(([^)]*)\)$/.exec(lhs);
    if (tm) {
      d.names = tm[1].split(/[;,]/).map(x => x.trim()).filter(Boolean);
      const inner = rhs.replace(/^\{/, '').replace(/\}$/, '');
      d.tuples = [...inner.matchAll(/\(([^()]*)\)/g)].map(g => g[1].split(g[1].includes(';') ? ';' : ',').map(x => x.trim()));
      if (!d.tuples.length) throw new Error('Không đọc được bộ số trong “' + body + '”');
      d.tuples.forEach(t => { if (t.length !== d.names.length) throw new Error('Bộ số không khớp số biến trong “' + body + '”'); });
      return d;
    }
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(lhs)) throw new Error('Tên biến “' + lhs + '” không hợp lệ');
    d.name = lhs;
    if (topIndex(rhs, ';') >= 0) d.list = rhs.split(';').map(x => x.trim()).filter(x => x !== '');
    else if (/\.\./.test(rhs)) { const [a, b] = rhs.split('..'); d.range = [a.trim(), b.trim()]; }
    else d.expr = rhs;
    return d;
  }
  function sampleDecls(decls, env) {
    for (const d of decls) {
      const ok = v => { if (!d.cond) return true; return !!evaluate(d.cond, Object.assign({}, env, { __q: v })); };
      if (d.names) {
        const cands = d.tuples.map(t => t.map(x => evaluate(x, env))).filter(t => {
          const e2 = Object.assign({}, env); d.names.forEach((n, i) => e2[n] = t[i]);
          return !d.cond || !!evaluate(d.cond, Object.assign(e2, { __q: t[0] }));
        });
        if (!cands.length) return false;
        const t = cands[randInt(0, cands.length - 1)]; d.names.forEach((n, i) => env[n] = t[i]);
        continue;
      }
      let cands;
      if (d.list) cands = d.list.map(x => evaluate(x, env));
      else if (d.range) {
        const a = Math.ceil(num(evaluate(d.range[0], env)) - 1e-9), b = Math.floor(num(evaluate(d.range[1], env)) + 1e-9);
        if (b - a > 100000) throw new Error('Khoảng quá rộng ở “' + d.src + '”');
        cands = []; for (let v = a; v <= b; v++) cands.push(v);
      } else { const v = evaluate(d.expr, env); if (!ok(v)) return false; env[d.name] = v; continue; }
      cands = cands.filter(ok);
      if (!cands.length) return false;
      env[d.name] = cands[randInt(0, cands.length - 1)];
    }
    return true;
  }

  /* ---------- Cấu trúc câu hỏi ---------- */
  function normalize(s) {
    /* Từ khóa tiếng Việt: \cau \bien{} \tinh{} \pa \pathay \ghichu{} (vẫn nhận cách viết cũ) */
    s = s.replace(/\\bien\{/g, '\\vabikb{').replace(/\\tinh\{/g, '\\vabi{').replace(/\\ghichu\{/g, '\\vabinote{')
      .replace(/\\cau(?![A-Za-z])/g, 'qvabiq').replace(/\\pathay(?![A-Za-z])/g, 'ifvabiif').replace(/\\pa(?![A-Za-z])/g, 'svabis');
    return s.replace(/\r/g, '').replace(/[−–]/g, '-').replace(/ /g, ' ').replace(/[‘’]/g, "'");
  }
  const clean = s => s.replace(/^[ \t]*\n+/, '').replace(/\s+$/, '').split('\n').map(l => l.trim()).filter((l, i, a) => l || (i > 0 && a[i - 1])).join('\n').trim();
  const dsMark = s => { const m = /^\s*([ĐđDdSs])@/.exec(s); return m ? (/[Ss]/.test(m[1]) ? 'S' : 'Đ') : null; };

  function parseScript(script) {
    script = normalize(script);
    let blocks = script.split('qvabiq');
    if (blocks.length === 1) blocks = [script]; else blocks = blocks.slice(1);
    return blocks.filter(b => b.trim()).map((raw, qi) => {
      const q = { index: qi + 1, decls: [], errors: [] };
      try {
        let m, b = raw, decls = [];
        while ((m = findCmd(b, 'vabikb', 0, false))) { decls.push(m.body); b = b.slice(0, m.start) + b.slice(m.end); }
        b = stripCmd(b, 'vabinote');
        q.decls = decls.map(parseDecl);
        const parts = b.split(/(svabis|ifvabiif)/);
        q.stem = clean(parts[0]);
        const slots = [];
        for (let i = 1; i < parts.length; i += 2) {
          const txt = clean(parts[i + 1] || '');
          if (parts[i] === 'svabis' || !slots.length) slots.push([txt]); else slots[slots.length - 1].push(txt);
        }
        if (!slots.length) throw new Error('Chưa có dòng \\pa nào');
        q.solution = slots.length > 1 ? slots.pop() : [''];
        q.slots = slots;
        const allAlts = slots.flat();
        if (allAlts.length && allAlts.every(a => dsMark(a))) q.type = 'DS';
        else if (slots.slice(1).every(s => s.every(a => !a))) q.type = 'TLN';
        else q.type = 'TN';
        if (q.type === 'TN' && slots.length !== 4) q.errors.push('Câu trắc nghiệm nên có đúng 4 phương án (đang có ' + slots.length + ')');
        if (q.type === 'DS' && slots.length !== 4) q.errors.push('Câu đúng sai nên có đúng 4 ý (đang có ' + slots.length + ')');
      } catch (e) { q.errors.push(e.message); q.fatal = true; }
      return q;
    });
  }

  const pick = a => a[randInt(0, a.length - 1)];
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = randInt(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function generateOne(q, opt) {
    let lastErr = 'Không tìm được bộ số thỏa các điều kiện sau nhiều lần thử';
    for (let attempt = 0; attempt < 600; attempt++) {
      const env = {}, errs = [];
      try { if (!sampleDecls(q.decls, env)) continue; }
      catch (e) { lastErr = e.message; if (attempt > 3) break; continue; }
      const R = s => substitute(s, env, errs);
      const out = { type: q.type, env, stem: R(q.stem) };
      out.solution = R(pick(q.solution));
      if (q.type === 'TLN') {
        out.answer = R(pick(q.slots[0]));
      } else if (q.type === 'TN') {
        let ops = q.slots.map((s, i) => ({ text: R(pick(s)), ok: i === 0 }));
        const seen = new Set(ops.map(o => o.text.replace(/\s/g, '')));
        if (seen.size < ops.length) { lastErr = 'Các phương án bị trùng nhau ở mọi lần thử — kiểm tra lại điều kiện biến'; continue; }
        if (opt.shuffleTN) ops = shuffle(ops);
        out.options = ops; out.answer = 'ABCD'[ops.findIndex(o => o.ok)] || '?';
      } else {
        let items = q.slots.map(s => {
          const a = pick(s), mark = dsMark(a), rest = a.replace(/^\s*[ĐđDdSs]@/, ''), k = rest.indexOf('@');
          return { truth: mark === 'Đ', text: R(k < 0 ? rest : rest.slice(0, k)).trim(), sol: k < 0 ? '' : R(rest.slice(k + 1)).trim() };
        });
        if (opt.shuffleDS) items = shuffle(items);
        out.items = items; out.answer = items.map(i => i.truth ? 'Đ' : 'S').join('');
      }
      out.errors = errs;
      out.sig = JSON.stringify([out.stem, out.options, out.items, out.answer]);
      return out;
    }
    return { failed: true, error: lastErr };
  }

  function generate(script, n, opt) {
    const qs = parseScript(script), versions = [];
    const sigs = qs.map(() => new Set());
    for (let v = 0; v < n; v++) {
      versions.push(qs.map((q, qi) => {
        if (q.fatal) return { failed: true, error: q.errors.join('; ') };
        let r;
        for (let k = 0; k < 30; k++) { r = generateOne(q, opt); if (r.failed || !sigs[qi].has(r.sig)) break; }
        if (!r.failed) sigs[qi].add(r.sig);
        return r;
      }));
    }
    return { questions: qs, versions };
  }

  /* ---------- Xuất ra HTML / LaTeX ---------- */
  function walk(s, onText, onMath, onBBT) {
    s = s.replace(/[ \t]*\n?[ \t]*<br\s*\/?>/gi, '\n').replace(/\n{2,}/g, '\n')
      .replace(new RegExp('\\n*(' + BS + '[^' + BE + ']*' + BE + ')\\n*', 'g'), '$1');
    let out = '';
    s.split(new RegExp(BS + '|' + BE)).forEach((seg, i) => {
      if (i % 2 === 1) { out += onBBT(JSON.parse(seg).map(r => r.map(c => String(c).replace(new RegExp(DEC, 'g'), '{,}')))); return; }
      let m = false, buf = '';
      for (let j = 0; j < seg.length; j++) {
        const c = seg[j];
        if (c === '$' && seg[j - 1] !== '\\') {
          out += m ? onMath(buf) : onText(buf); buf = '';
          const dbl = seg[j + 1] === '$';
          out += dbl ? '$$' : '$'; if (dbl) j++;
          m = !m; continue;
        }
        buf += c;
      }
      out += m ? onMath(buf) : onText(buf);
    });
    return out;
  }
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function bbtHTML(rows) {
    const xs = rows[0] || [];
    const n = xs.length - 1;
    const cell = v => '<td>' + toHTML(v.startsWith('$') ? v : '$' + v + '$') + '</td>';
    let h = '<table class="bbt"><tr><th>' + toHTML('$' + xs[0] + '$') + '</th>' + xs.slice(1).map(cell).join('<td></td>') + '</tr>';
    rows.slice(1).forEach(r => {
      const lab = '<th>' + toHTML('$' + r[0] + '$') + '</th>';
      const vals = r.slice(1);
      if (vals.length === 2 * n - 3) {
        const sign = ['', ...vals, ''];
        h += '<tr>' + lab + sign.map(v => '<td>' + esc(v === '-' ? '−' : v) + '</td>').join('') + '</tr>';
      } else {
        h += '<tr>' + lab + vals.map(v => '<td>' + (v === '+' ? '↗' : v === '-' ? '↘' : toHTML(v.startsWith('$') ? v : '$' + v + '$')) + '</td>').join('') + '</tr>';
      }
    });
    return h + '</table>';
  }
  function bbtTeX(rows) {
    const xs = rows[0] || []; const n = xs.length - 1;
    const lab = rows.map((r, i) => '$' + r[0] + '$/' + (i === rows.length - 1 && rows.length > 2 ? 2 : 1)).join(',');
    let t = '\n\\begin{center}\\begin{tikzpicture}\n\\tkzTabInit[nocadre=false,lgt=2,espcl=2.5]{' + lab + '}{' + xs.slice(1).map(x => '$' + x + '$').join(',') + '}\n';
    rows.slice(1).forEach(r => {
      const vals = r.slice(1);
      if (vals.length === 2 * n - 3) t += '\\tkzTabLine{,' + vals.join(',') + ',}\n';
      else {
        const pts = vals.filter((_, i) => i % 2 === 0), arr = vals.filter((_, i) => i % 2 === 1);
        t += '\\tkzTabVar{' + pts.map((p, i) => {
          const up = i > 0 ? arr[i - 1] === '+' : arr[0] !== '+';
          return (up ? '+' : '-') + '/$' + p + '$';
        }).join(',') + '}\n';
      }
    });
    return t + '\\end{tikzpicture}\\end{center}\n';
  }
  function toHTML(s) {
    return walk(s, t => esc(t.replace(new RegExp(DEC, 'g'), ',')).replace(/\n/g, '<br>'),
      m => esc(m.replace(new RegExp(DEC, 'g'), '{,}').replace(/\n/g, ' ')), bbtHTML);
  }
  function toTeX(s) {
    return walk(s.replace(/^(\s|<br\s*\/?>)+/i, '').replace(/(\s|<br\s*\/?>)+$/i, ''),
      t => t.replace(new RegExp(DEC, 'g'), ',').replace(/\n+/g, '\\\\\n'),
      m => m.replace(new RegExp(DEC, 'g'), '{,}').replace(/\n/g, ' '), bbtTeX)
      .replace(/(\\end\{center\}\n)\\\\\n?/g, '$1');
  }
  function toPlain(s) {
    return walk(s, t => t.replace(new RegExp(DEC, 'g'), ','), m => m.replace(new RegExp(DEC, 'g'), '{,}'),
      rows => '\n' + rows.map(r => r.join(' | ')).join('\n') + '\n');
  }
  const stripDollar = s => toPlain(s).replace(/\$/g, '').replace(/\{,\}/g, ',').trim();

  return { generate, parseScript, toHTML, toTeX, toPlain, stripDollar, evaluate, fmt, DEC };
})();

const MAU = String.raw`\cau
\bien{p=-3..2}
\bien{k=1..2}
\bien{q=p+2*k}
\bien{c=-6..6|?<>0}
Hàm số $y=-x^3\tinh{pHeSoXSign(3*(p+k),'x^2')}\tinh{pHeSoXSign(-3*p*q,'x')}\tinh{pHeSoSign(c)}$ đồng biến trên khoảng nào dưới đây?
\pa $(\tinh{p};\tinh{q})$
\pa $(-\infty;\tinh{p})$
\pa $(\tinh{q};+\infty)$
\pa $(-\infty;\tinh{q})$
\pa Tập xác định $\mathbb{R}$. $y'=-3x^2\tinh{pHeSoXSign(6*(p+k),'x')}\tinh{pHeSoSign(-3*p*q)}$.<br/>$y'=0\Leftrightarrow x=\tinh{p}$ hoặc $x=\tinh{q}$.<br/>Hệ số của $x^2$ trong $y'$ âm nên $y'>0$ khi $\tinh{p}<x<\tinh{q}$. Vậy hàm số đồng biến trên $(\tinh{p};\tinh{q})$.
\cau
\bien{a=-3..3|?<>0}
\bien{c=-9..9|?<>0}
\bien{d=if(a>0,c,c-4*a^3)}
\bien{t=if(a>0,c-4*a^3,c)}
\bien{x1=if(a>0,0,2*a)}
\bien{x2=if(a>0,2*a,0)}
\bien{h=0|d<>x1 and d<>x2 and t<>x1 and t<>x2}
Giá trị cực đại của hàm số $y=x^3\tinh{pHeSoXSign(-3*a,'x^2')}\tinh{pHeSoSign(c)}$ là
\pa $\tinh{d}$
\pa $\tinh{t}$
\pa $\tinh{x1}$
\pa $\tinh{x2}$
\pa $y'=3x^2\tinh{pHeSoXSign(-6*a,'x')}$; $y'=0\Leftrightarrow x=\tinh{x1}$ hoặc $x=\tinh{x2}$.<br/>$y'$ đổi dấu từ dương sang âm khi qua $x=\tinh{x1}$ nên hàm số đạt cực đại tại $x=\tinh{x1}$.<br/>Giá trị cực đại là $y(\tinh{x1})=\tinh{d}$. (Chú ý phân biệt điểm cực đại $x=\tinh{x1}$ với giá trị cực đại.)
\cau
\bien{d=-3..3|?<>0}
\bien{k=1..4}
\bien{e=-4..4}
\bien{b=e+d}
\bien{c=e*d+k^2|?<>0}
Các khoảng nghịch biến của hàm số $y=\dfrac{x^2\tinh{pHeSoXSign(b,'x')}\tinh{pHeSoSign(c)}}{x\tinh{pHeSoSign(d)}}$ là
\pa $(\tinh{-d-k};\tinh{-d})$ và $(\tinh{-d};\tinh{-d+k})$
\pa $(\tinh{-d-k};\tinh{-d+k})$
\pa $(-\infty;\tinh{-d-k})$ và $(\tinh{-d+k};+\infty)$
\pa $(-\infty;\tinh{-d})$ và $(\tinh{-d};+\infty)$
\pa Tập xác định $D=\mathbb{R}\setminus\{\tinh{-d}\}$.<br/>$y'=\dfrac{x^2\tinh{pHeSoXSign(2*d,'x')}\tinh{pHeSoSign(d^2-k^2)}}{(x\tinh{pHeSoSign(d)})^2}$; $y'=0\Leftrightarrow x=\tinh{-d-k}$ hoặc $x=\tinh{-d+k}$.<br/>$y'<0$ khi $\tinh{-d-k}<x<\tinh{-d+k}$ và $x\ne\tinh{-d}$. Hàm số không xác định tại $x=\tinh{-d}$ nên phải tách thành hai khoảng $(\tinh{-d-k};\tinh{-d})$ và $(\tinh{-d};\tinh{-d+k})$.
\cau
\bien{r=-4..2}
\bien{s=-2..5|?>r and ?+r<>0 and ?*r<>0}
\bien{c=-7..7|?<>0}
Tìm tất cả các giá trị của tham số $m$ để hàm số $y=\dfrac{1}{3}x^3-mx^2+(\tinh{pHeSoX(r+s,'m')}\tinh{pHeSoSign(-r*s)})x\tinh{pHeSoSign(c)}$ đồng biến trên $\mathbb{R}$.
\pa $\tinh{r}\le m\le\tinh{s}$
\pa $m\le\tinh{r}$ hoặc $m\ge\tinh{s}$
\pa $\tinh{r}<m<\tinh{s}$
\pa $m\ge\tinh{s}$
\pa $y'=x^2-2mx+(\tinh{pHeSoX(r+s,'m')}\tinh{pHeSoSign(-r*s)})$.<br/>Hàm số đồng biến trên $\mathbb{R}$ khi và chỉ khi $y'\ge 0$ với mọi $x$, tức là $\Delta'=m^2\tinh{pHeSoXSign(-(r+s),'m')}\tinh{pHeSoSign(r*s)}\le 0$.<br/>Tam thức có hai nghiệm $m=\tinh{r}$ và $m=\tinh{s}$ nên $\tinh{r}\le m\le\tinh{s}$.
\cau
\bien{d=-3..3|?<>0}
\bien{k=1..3}
\bien{e=-4..4}
\bien{b=e+d}
\bien{c=e*d+k^2|?<>0}
\bien{x2=-d+k}
\bien{y2=e-d+2*k}
\bien{x1=-d-k}
\bien{y1=e-d-2*k}
\bien{h=0|not(y2=1)}
Tọa độ điểm cực tiểu của đồ thị hàm số $y=\dfrac{x^2\tinh{pHeSoXSign(b,'x')}\tinh{pHeSoSign(c)}}{x\tinh{pHeSoSign(d)}}$ là
\pa $(\tinh{x2};\tinh{y2})$
\pa $(\tinh{x1};\tinh{y1})$
\pa $(\tinh{x2};\tinh{y1})$
\pa $(\tinh{x1};\tinh{y2})$
\pa Chia tử cho mẫu: $y=x\tinh{pHeSoSign(e)}+\dfrac{\tinh{k^2}}{x\tinh{pHeSoSign(d)}}$, suy ra $y'=1-\dfrac{\tinh{k^2}}{(x\tinh{pHeSoSign(d)})^2}$.<br/>$y'=0\Leftrightarrow x=\tinh{x1}$ hoặc $x=\tinh{x2}$.<br/>$y'$ đổi dấu từ âm sang dương khi qua $x=\tinh{x2}$ nên điểm cực tiểu của đồ thị là $(\tinh{x2};\tinh{y2})$. Điểm $(\tinh{x1};\tinh{y1})$ là điểm cực đại.
\cau
\bien{a=2..6}
\bien{r=0..a-1}
\bien{n=a+r}
Có bao nhiêu giá trị nguyên của tham số $m$ để hàm số $y=\dfrac{mx-\tinh{a^2}}{x-m}$ đồng biến trên khoảng $(\tinh{r};+\infty)$?
\pa $\tinh{n}$
\pa $\tinh{n+1}$
\pa $\tinh{2*a+1}$
\pa $\tinh{n-1}$
\pa $y'=\dfrac{-m^2+\tinh{a^2}}{(x-m)^2}$.<br/>Hàm số đồng biến trên $(\tinh{r};+\infty)$ khi $-m^2+\tinh{a^2}>0$ và $m\notin(\tinh{r};+\infty)$, tức là $-\tinh{a}<m<\tinh{a}$ và $m\le\tinh{r}$.<br/>Suy ra $-\tinh{a}<m\le\tinh{r}$. Các giá trị nguyên của $m$ là từ $\tinh{-a+1}$ đến $\tinh{r}$, có $\tinh{n}$ giá trị.
\cau
\bien{a=1..5}
\bien{b=2..4}
\bien{k=1..3}
\bien{s=2*a-b*k|?<>0 and ?<>1 and ?<>b*k}
Gọi $m$ và $M$ lần lượt là giá trị nhỏ nhất và giá trị lớn nhất của hàm số $f(x)=e^{\tinh{a}-\tinh{b}x}$ trên đoạn $[0;\tinh{k}]$. Mối liên hệ nào giữa $M$ và $m$ dưới đây đúng?
\pa $m\cdot M=e^{\tinh{s}}$
\pa $m\cdot M=e^{\tinh{b*k}}$
\pa $\dfrac{M}{m}=e^{\tinh{s}}$
\pa $M-m=e^{\tinh{a}}$
\pa $f'(x)=-\tinh{b}e^{\tinh{a}-\tinh{b}x}<0$ nên hàm số nghịch biến trên $[0;\tinh{k}]$.<br/>$M=f(0)=e^{\tinh{a}}$, $m=f(\tinh{k})=e^{\tinh{a-b*k}}$.<br/>Vậy $m\cdot M=e^{\tinh{a}}\cdot e^{\tinh{a-b*k}}=e^{\tinh{s}}$.
\cau
\bien{a=-5..5|?<>0}
\bien{b=-5..5|?<>0}
\bien{c=-5..5|?<>0}
\bien{x=-5..5|?<>0}
\bien{y=-5..5|?<>0}
\bien{z=-5..5|?<>0 and not(a=x and b=y)}
Trong không gian $Oxyz$, cho hai vectơ $\overrightarrow{u}=(\tinh{a};\tinh{b};\tinh{c})$ và $\overrightarrow{v}=(\tinh{x};\tinh{y};\tinh{z})$. Tọa độ của vectơ $\overrightarrow{u}-\overrightarrow{v}$ là
\pa $(\tinh{a-x};\tinh{b-y};\tinh{c-z})$
\pa $(\tinh{a-x};\tinh{b-y};\tinh{c+z})$
\pa $(\tinh{a+x};\tinh{b+y};\tinh{c+z})$
\pa $(\tinh{x-a};\tinh{y-b};\tinh{z-c})$
\pa Trừ từng tọa độ tương ứng: hoành độ $\tinh{a}-\tinh{if(x<0,'('+x+')',x)}=\tinh{a-x}$; tung độ $\tinh{b}-\tinh{if(y<0,'('+y+')',y)}=\tinh{b-y}$; cao độ $\tinh{c}-\tinh{if(z<0,'('+z+')',z)}=\tinh{c-z}$.<br/>Vậy $\overrightarrow{u}-\overrightarrow{v}=(\tinh{a-x};\tinh{b-y};\tinh{c-z})$.
\cau
\bien{a=2..5}
\bien{b=2..4}
\bien{c=2..4}
\bien{d=2..7|?<>a+b and ?<>b*c}
Trong không gian $Oxyz$, cho vectơ $\overrightarrow{a}=\tinh{a}\overrightarrow{i}+\tinh{b}(\overrightarrow{i}-\tinh{c}\overrightarrow{k})+\tinh{d}\overrightarrow{j}$. Tọa độ của vectơ $\overrightarrow{a}$ là
\pa $(\tinh{a+b};\tinh{d};\tinh{-b*c})$
\pa $(\tinh{a+b};\tinh{-b*c};\tinh{d})$
\pa $(\tinh{a};\tinh{d};\tinh{-b*c})$
\pa $(\tinh{a+b};\tinh{d};\tinh{-c})$
\pa $\overrightarrow{a}=\tinh{a}\overrightarrow{i}+\tinh{b}\overrightarrow{i}-\tinh{b*c}\overrightarrow{k}+\tinh{d}\overrightarrow{j}=\tinh{a+b}\overrightarrow{i}+\tinh{d}\overrightarrow{j}-\tinh{b*c}\overrightarrow{k}$.<br/>Vậy $\overrightarrow{a}=(\tinh{a+b};\tinh{d};\tinh{-b*c})$. Chú ý viết đúng thứ tự $\overrightarrow{i},\overrightarrow{j},\overrightarrow{k}$.
\cau
\bien{a=2..6}
\bien{b=2..7|?<>a}
\bien{c=2..8|?<>a and ?<>b and Sqrt(a^2+b^2+?^2)<>Floor(Sqrt(a^2+b^2+?^2))}
\bien{n=a^2+b^2+c^2|Sqrt(a^2+b^2)<>Floor(Sqrt(a^2+b^2)) and Sqrt(b^2+c^2)<>Floor(Sqrt(b^2+c^2))}
Cho hình hộp $ABCD.A'B'C'D'$ có $\overrightarrow{AB}=\overrightarrow{u}$, $\overrightarrow{AD}=\overrightarrow{v}$, $\overrightarrow{AA'}=\overrightarrow{w}$. Biết $\overrightarrow{u},\overrightarrow{v},\overrightarrow{w}$ đôi một vuông góc và $|\overrightarrow{u}|=\tinh{a}$, $|\overrightarrow{v}|=\tinh{b}$, $|\overrightarrow{w}|=\tinh{c}$. Độ dài của vectơ $\overrightarrow{u}+\overrightarrow{v}+\overrightarrow{w}$ bằng
\pa $\sqrt{\tinh{n}}$
\pa $\tinh{a+b+c}$
\pa $\sqrt{\tinh{a^2+b^2}}$
\pa $\sqrt{\tinh{b^2+c^2}}$
\pa Theo quy tắc hình hộp, $\overrightarrow{u}+\overrightarrow{v}+\overrightarrow{w}=\overrightarrow{AC'}$.<br/>Ba vectơ đôi một vuông góc nên $ABCD.A'B'C'D'$ là hình hộp chữ nhật, do đó $AC'=\sqrt{\tinh{a}^2+\tinh{b}^2+\tinh{c}^2}=\sqrt{\tinh{n}}$.
\cau
\bien{a=-4..4|?<>0}
\bien{b=-4..4|?<>0}
\bien{g=if(a*b>0,60,120)}
\bien{s=if(a*b>0,'','-')}
Trong không gian $Oxyz$, cho $\overrightarrow{a}=(0;\tinh{a};\tinh{a})$ và $\overrightarrow{b}=(\tinh{-b};\tinh{b};0)$. Góc giữa hai vectơ $\overrightarrow{a}$ và $\overrightarrow{b}$ bằng
\pa $\tinh{g}^\circ$
\pa $\tinh{180-g}^\circ$
\pa $30^\circ$
\pa $150^\circ$
\pa $\overrightarrow{a}\cdot\overrightarrow{b}=\tinh{a*b}$; $|\overrightarrow{a}|=\tinh{pCan(Abs(a),1,2)}$; $|\overrightarrow{b}|=\tinh{pCan(Abs(b),1,2)}$.<br/>$\cos(\overrightarrow{a},\overrightarrow{b})=\dfrac{\tinh{a*b}}{\tinh{2*Abs(a*b)}}=\tinh{s}\dfrac{1}{2}$ nên góc giữa hai vectơ bằng $\tinh{g}^\circ$.
\cau
\bien{a=2..8}
\bien{b=2..8}
\bien{c=3..12}
\bien{d=8..20}
\bien{e=3..12}
\bien{n=a+b+c+d+e|?=40 or ?=50}
\bien{t=a+3*b+5*c+7*d+9*e}
\bien{w=a+9*b+25*c+49*d+81*e}
\bien{v=w/n-(t/n)^2}
\bien{h=0|Abs(Sqrt(v)-v)>0.05 and Abs(v*1000-Round(v*1000,0))>0.001}
Kết quả kiểm tra môn Toán của $\tinh{n}$ học sinh được cho bởi mẫu số liệu ghép nhóm sau:<br/>$\begin{array}{|c|c|}\hline \text{Nhóm điểm} & \text{Số học sinh} \\ \hline [0;2) & \tinh{a} \\ \hline [2;4) & \tinh{b} \\ \hline [4;6) & \tinh{c} \\ \hline [6;8) & \tinh{d} \\ \hline [8;10) & \tinh{e} \\ \hline\end{array}$<br/>Phương sai của mẫu số liệu trên (làm tròn đến hàng phần trăm) là
\pa $\tinh{pRoundFix(v,2)}$
\pa $\tinh{pRoundFix(Sqrt(v),2)}$
\pa $\tinh{pRoundFix(t/n,2)}$
\pa $\tinh{pRoundFix(v+1,2)}$
\pa Giá trị đại diện của các nhóm là $1;3;5;7;9$.<br/>Số trung bình $\overline{x}=\dfrac{\tinh{a}\cdot 1+\tinh{b}\cdot 3+\tinh{c}\cdot 5+\tinh{d}\cdot 7+\tinh{e}\cdot 9}{\tinh{n}}=\tinh{pRound(t/n,4)}$.<br/>Phương sai $s^2=\dfrac{\tinh{a}\cdot 1^2+\tinh{b}\cdot 3^2+\tinh{c}\cdot 5^2+\tinh{d}\cdot 7^2+\tinh{e}\cdot 9^2}{\tinh{n}}-\tinh{pRound(t/n,4)}^2\approx\tinh{pRoundFix(v,2)}$.
\cau
\bien{p=-3..3|?<>0}
\bien{k=1..3}
\bien{q=p+2*k|?<>0 and p+?<>0}
\bien{c=-8..8|?<>0}
\bien{u=q^3-3*(p+k)*q^2+3*p*q*q+3*c}
\bien{v=p^3-3*(p+k)*p^2+3*p*q*p+3*c}
Cho hàm số $f(x)=\dfrac{1}{3}x^3\tinh{pHeSoXSign(-(p+k),'x^2')}\tinh{pHeSoXSign(p*q,'x')}\tinh{pHeSoSign(c)}$.
\pa Đ@Đạo hàm của hàm số là $f'(x)=x^2\tinh{pHeSoXSign(-(p+q),'x')}\tinh{pHeSoSign(p*q)}$.@Đúng, theo quy tắc đạo hàm của đa thức.
\pathay S@Đạo hàm của hàm số là $f'(x)=x^2\tinh{pHeSoXSign(-(p+k),'x')}\tinh{pHeSoSign(p*q)}$.@Sai, vì $f'(x)=x^2\tinh{pHeSoXSign(-(p+q),'x')}\tinh{pHeSoSign(p*q)}$.
\pa Đ@Phương trình $f'(x)=0$ có tập nghiệm là $S=\{\tinh{p};\tinh{q}\}$.@Đúng, vì $f'(x)=0\Leftrightarrow x=\tinh{p}$ hoặc $x=\tinh{q}$.
\pathay S@Phương trình $f'(x)=0$ có tập nghiệm là $S=\{\tinh{-q};\tinh{-p}\}$.@Sai, vì $f'(x)=0\Leftrightarrow x=\tinh{p}$ hoặc $x=\tinh{q}$.
\pa Đ@Hàm số đã cho nghịch biến trên khoảng $(\tinh{p};\tinh{q})$.@Đúng, vì $f'(x)<0$ khi $\tinh{p}<x<\tinh{q}$.
\pathay S@Hàm số đã cho đồng biến trên khoảng $(\tinh{p};\tinh{q})$.@Sai, vì $f'(x)<0$ khi $\tinh{p}<x<\tinh{q}$ nên hàm số nghịch biến trên khoảng đó.
\pa Đ@Giá trị cực tiểu của hàm số đã cho bằng $\tinh{pPhanSo(u,3)}$.@Đúng, vì hàm số đạt cực tiểu tại $x=\tinh{q}$ và $f(\tinh{q})=\tinh{pPhanSo(u,3)}$.
\pathay S@Giá trị cực tiểu của hàm số đã cho bằng $\tinh{pPhanSo(v,3)}$.@Sai, vì hàm số đạt cực tiểu tại $x=\tinh{q}$ và $f(\tinh{q})=\tinh{pPhanSo(u,3)}$. Số $\tinh{pPhanSo(v,3)}$ là giá trị cực đại.
\pa
\cau
\bien{d=-3..3|?<>0}
\bien{k=1..3}
\bien{e=-3..3}
\bien{b=e+d}
\bien{c=e*d+k^2|?<>0}
\bien{x1=-d-k}
\bien{x2=-d+k}
\bien{y1=e-d-2*k}
\bien{y2=e-d+2*k}
Cho hàm số $y=\dfrac{x^2\tinh{pHeSoXSign(b,'x')}\tinh{pHeSoSign(c)}}{x\tinh{pHeSoSign(d)}}$.
\pa Đ@Đạo hàm của hàm số là $y'=\dfrac{x^2\tinh{pHeSoXSign(2*d,'x')}\tinh{pHeSoSign(d^2-k^2)}}{(x\tinh{pHeSoSign(d)})^2}$.@Đúng, theo quy tắc đạo hàm của thương.
\pathay S@Đạo hàm của hàm số là $y'=\dfrac{x^2\tinh{pHeSoXSign(2*d,'x')}\tinh{pHeSoSign(d^2+k^2)}}{(x\tinh{pHeSoSign(d)})^2}$.@Sai, vì $y'=\dfrac{x^2\tinh{pHeSoXSign(2*d,'x')}\tinh{pHeSoSign(d^2-k^2)}}{(x\tinh{pHeSoSign(d)})^2}$.
\pa S@Hàm số nghịch biến trên khoảng $(\tinh{x1};\tinh{x2})$.@Sai, vì khoảng $(\tinh{x1};\tinh{x2})$ chứa $x=\tinh{-d}$ là điểm hàm số không xác định.
\pathay Đ@Hàm số nghịch biến trên khoảng $(\tinh{x1};\tinh{-d})$.@Đúng, vì $y'<0$ với mọi $x\in(\tinh{x1};\tinh{-d})$.
\pa Đ@Điểm cực đại của đồ thị hàm số là $A(\tinh{x1};\tinh{y1})$.@Đúng, vì $y'$ đổi dấu từ dương sang âm khi qua $x=\tinh{x1}$ và $y(\tinh{x1})=\tinh{y1}$.
\pathay S@Điểm cực đại của đồ thị hàm số là $A(\tinh{x2};\tinh{y2})$.@Sai, vì $(\tinh{x2};\tinh{y2})$ là điểm cực tiểu; điểm cực đại là $(\tinh{x1};\tinh{y1})$.
\pa S@Hàm số không có cực trị vì đạo hàm không xác định tại $x=\tinh{-d}$.@Sai, hàm số vẫn có cực đại tại $x=\tinh{x1}$ và cực tiểu tại $x=\tinh{x2}$.
\pathay Đ@Giá trị cực đại của hàm số nhỏ hơn giá trị cực tiểu của hàm số.@Đúng, vì giá trị cực đại là $\tinh{y1}$ còn giá trị cực tiểu là $\tinh{y2}$.
\pa
\cau
\bien{a=2..6}
\bien{b=2..6}
\bien{h=2..6}
\bien{m=2*a+2*b-2*h}
Trong không gian $Oxyz$, cho hình hộp $ABCD.A'B'C'D'$ có $A(0;0;0)$, $B(\tinh{3*a};0;0)$, $D(0;\tinh{3*b};0)$, $D'(0;\tinh{3*b};\tinh{-3*h})$. Gọi $G(a;b;c)$ là trọng tâm của tam giác $A'B'C$.
\pa S@$\overrightarrow{BD}=(\tinh{3*a};\tinh{-3*b};0)$.@Sai, $\overrightarrow{BD}=(\tinh{-3*a};\tinh{3*b};0)$.
\pathay Đ@$\overrightarrow{BD}=(\tinh{-3*a};\tinh{3*b};0)$.@Đúng, lấy tọa độ điểm cuối $D$ trừ tọa độ điểm đầu $B$.
\pa Đ@$\overrightarrow{AC}=(\tinh{3*a};\tinh{3*b};0)$.@Đúng, vì $\overrightarrow{AC}=\overrightarrow{AB}+\overrightarrow{AD}$.
\pathay S@$\overrightarrow{AC}=(\tinh{3*a};\tinh{-3*b};0)$.@Sai, $\overrightarrow{AC}=\overrightarrow{AB}+\overrightarrow{AD}=(\tinh{3*a};\tinh{3*b};0)$.
\pa Đ@$\overrightarrow{AC'}=(\tinh{3*a};\tinh{3*b};\tinh{-3*h})$.@Đúng, vì $\overrightarrow{AC'}=\overrightarrow{AB}+\overrightarrow{AD}+\overrightarrow{AA'}$ và $\overrightarrow{AA'}=\overrightarrow{DD'}=(0;0;\tinh{-3*h})$.
\pathay S@$\overrightarrow{AC'}=(\tinh{3*a};\tinh{3*b};\tinh{3*h})$.@Sai, vì $\overrightarrow{AA'}=\overrightarrow{DD'}=(0;0;\tinh{-3*h})$ nên $\overrightarrow{AC'}=(\tinh{3*a};\tinh{3*b};\tinh{-3*h})$.
\pa Đ@$a+2b+c=\tinh{m}$.@Đúng. $A'(0;0;\tinh{-3*h})$, $B'(\tinh{3*a};0;\tinh{-3*h})$, $C(\tinh{3*a};\tinh{3*b};0)$ nên $G(\tinh{2*a};\tinh{b};\tinh{-2*h})$ và $a+2b+c=\tinh{m}$.
\pathay S@$a+2b+c=\tinh{m+2*h}$.@Sai. $A'(0;0;\tinh{-3*h})$, $B'(\tinh{3*a};0;\tinh{-3*h})$, $C(\tinh{3*a};\tinh{3*b};0)$ nên $G(\tinh{2*a};\tinh{b};\tinh{-2*h})$ và $a+2b+c=\tinh{m}$.
\pa
\cau
\bien{(e;f)={(3,4),(4,3)}}
\bien{k=2..4}
\bien{t=20;25;30;40;50}
\bien{x=1..4}
\bien{y=1..4|x*f<>?*e}
\bien{z=2..6}
\bien{l=250*k}
\bien{v=l/t|?*2=Floor(?*2)}
\bien{p=50*x+50*e*k}
\bien{q=50*y+50*f*k}
\bien{g=Sqrt(p^2+q^2+100*z^2)/v}
Một ra đa đặt tại gốc tọa độ $O$ của hệ $Oxyz$ quan sát một drone bay thẳng đều từ $A(\tinh{50*x};\tinh{50*y};\tinh{10*z})$ đến $B(\tinh{p};\tinh{q};\tinh{10*z})$ trong $\tinh{t}$ phút, đơn vị trên mỗi trục tọa độ là mét.
\pa Đ@Khoảng cách $AB=\tinh{l}$ m.@Đúng. $\overrightarrow{AB}=(\tinh{50*e*k};\tinh{50*f*k};0)$ nên $AB=\tinh{l}$ m.
\pathay S@Khoảng cách $AB=\tinh{50*(e+f)*k}$ m.@Sai. $\overrightarrow{AB}=(\tinh{50*e*k};\tinh{50*f*k};0)$ nên $AB=\sqrt{\tinh{50*e*k}^2+\tinh{50*f*k}^2}=\tinh{l}$ m.
\pa Đ@Tốc độ của drone là $\tinh{pRound(v,2)}$ mét/phút.@Đúng, vì $\tinh{l}:\tinh{t}=\tinh{pRound(v,2)}$.
\pathay S@Tốc độ của drone là $\tinh{pRound(v+5,2)}$ mét/phút.@Sai, tốc độ là $\tinh{l}:\tinh{t}=\tinh{pRound(v,2)}$ mét/phút.
\pa S@Ba điểm $O,A,B$ cùng nằm trên một đường thẳng.@Sai, vì $\overrightarrow{OA}=(\tinh{50*x};\tinh{50*y};\tinh{10*z})$ và $\overrightarrow{AB}=(\tinh{50*e*k};\tinh{50*f*k};0)$ không cùng phương.
\pathay Đ@Ba điểm $O,A,B$ không thẳng hàng.@Đúng, vì $\overrightarrow{OA}=(\tinh{50*x};\tinh{50*y};\tinh{10*z})$ và $\overrightarrow{AB}=(\tinh{50*e*k};\tinh{50*f*k};0)$ không cùng phương.
\pa Đ@Nếu từ $B$ drone bay thẳng về phía ra đa với tốc độ như cũ thì sau khoảng $\tinh{pRoundFix(g,1)}$ phút drone đến vị trí ra đa.@Đúng. $OB=\sqrt{\tinh{p}^2+\tinh{q}^2+\tinh{10*z}^2}\approx\tinh{pRoundFix(g*v,1)}$ m, chia cho tốc độ được khoảng $\tinh{pRoundFix(g,1)}$ phút.
\pathay S@Nếu từ $B$ drone bay thẳng về phía ra đa với tốc độ như cũ thì sau khoảng $\tinh{pRoundFix(g+t/4,1)}$ phút drone đến vị trí ra đa.@Sai. $OB=\sqrt{\tinh{p}^2+\tinh{q}^2+\tinh{10*z}^2}\approx\tinh{pRoundFix(g*v,1)}$ m, chia cho tốc độ được khoảng $\tinh{pRoundFix(g,1)}$ phút.
\pa
\cau
\bien{d=-3..3|?<>0}
\bien{k=1..3}
\bien{e=-4..4}
\bien{b=e+d}
\bien{c=e*d+k^2|?<>0}
\bien{y1=e-d-2*k}
\bien{y2=e-d+2*k}
\bien{m=2..4}
\bien{n=2..5|?<>m}
Hàm số $y=\dfrac{x^2\tinh{pHeSoXSign(b,'x')}\tinh{pHeSoSign(c)}}{x\tinh{pHeSoSign(d)}}$ có giá trị cực đại và giá trị cực tiểu lần lượt là $a$ và $b$. Tính $\tinh{m}a+\tinh{n}b$.
\pa $\tinh{m*y1+n*y2}$
\pa
\pa
\pa
\pa $y=x\tinh{pHeSoSign(e)}+\dfrac{\tinh{k^2}}{x\tinh{pHeSoSign(d)}}$, $y'=1-\dfrac{\tinh{k^2}}{(x\tinh{pHeSoSign(d)})^2}=0\Leftrightarrow x=\tinh{-d-k}$ hoặc $x=\tinh{-d+k}$.<br/>Hàm số đạt cực đại tại $x=\tinh{-d-k}$, giá trị cực đại $a=\tinh{y1}$; đạt cực tiểu tại $x=\tinh{-d+k}$, giá trị cực tiểu $b=\tinh{y2}$.<br/>Vậy $\tinh{m}a+\tinh{n}b=\tinh{m}\cdot\tinh{if(y1<0,'('+y1+')',y1)}+\tinh{n}\cdot\tinh{if(y2<0,'('+y2+')',y2)}=\tinh{m*y1+n*y2}$.
\cau
\bien{a=1..3}
\bien{t=-5..8|?<a^2 and ?<>0}
\bien{k=4*a^2-2*t}
\bien{c=-9..9|?<>0}
Tìm giá trị của tham số $m$ để hàm số $y=x^3-\tinh{3*a}x^2+mx\tinh{pHeSoSign(c)}$ có hai điểm cực trị $x_1,x_2$ thỏa mãn $x_1^2+x_2^2=\tinh{k}$.
\pa $\tinh{3*t}$
\pa
\pa
\pa
\pa $y'=3x^2-\tinh{6*a}x+m$. Hàm số có hai điểm cực trị khi $\Delta'=\tinh{9*a^2}-3m>0\Leftrightarrow m<\tinh{3*a^2}$.<br/>Theo định lí Viète: $x_1+x_2=\tinh{2*a}$, $x_1x_2=\dfrac{m}{3}$.<br/>$x_1^2+x_2^2=(x_1+x_2)^2-2x_1x_2=\tinh{4*a^2}-\dfrac{2m}{3}=\tinh{k}\Leftrightarrow m=\tinh{3*t}$ (thỏa mãn điều kiện).
\cau
\bien{n=40..90|?%10=0}
\bien{d=10;20;25;40}
\bien{x=n*d/2|?>=300 and ?<=1500}
Một khách sạn có $\tinh{n}$ phòng. Người ta ước lượng rằng nếu giá mỗi phòng là $x$ (nghìn đồng/ngày) thì mỗi ngày cho thuê được số phòng là $f(x)=\tinh{n}-\dfrac{x}{\tinh{d}}$ với $x\in[0;\tinh{n*d}]$. Khách sạn cần đặt giá $x$ bằng bao nhiêu nghìn đồng để doanh thu hằng ngày lớn nhất?
\pa $\tinh{x}$
\pa
\pa
\pa
\pa Doanh thu mỗi ngày là $R(x)=x\cdot f(x)=\tinh{n}x-\dfrac{x^2}{\tinh{d}}$ với $x\in[0;\tinh{n*d}]$.<br/>$R'(x)=\tinh{n}-\dfrac{2x}{\tinh{d}}=0\Leftrightarrow x=\tinh{x}$.<br/>$R'(x)$ đổi dấu từ dương sang âm khi qua $x=\tinh{x}$ nên doanh thu lớn nhất khi giá phòng là $\tinh{x}$ nghìn đồng/ngày.
\cau
\bien{a=-4..4}
\bien{b=-4..4}
\bien{c=-3..3|?<>0}
\bien{x=-4..4}
\bien{y=-4..4}
\bien{f=-5..5|?<>c and ?<>0}
\bien{z=(x^2+y^2+f^2-a^2-b^2-c^2)/(2*(f-c))|?=Floor(?) and Abs(?)<=20 and ?<>0}
Trong không gian $Oxyz$, cho hai điểm $A(\tinh{a};\tinh{b};\tinh{c})$ và $B(\tinh{x};\tinh{y};\tinh{f})$. Điểm $M$ nằm trên trục $Oz$ và cách đều hai điểm $A,B$. Cao độ của điểm $M$ bằng bao nhiêu?
\pa $\tinh{z}$
\pa
\pa
\pa
\pa $M$ thuộc trục $Oz$ nên $M(0;0;z)$.<br/>$MA^2=\tinh{a^2+b^2}+(z\tinh{pHeSoSign(-c)})^2$; $MB^2=\tinh{x^2+y^2}+(z\tinh{pHeSoSign(-f)})^2$.<br/>$MA^2=MB^2\Leftrightarrow\tinh{pHeSoX(2*(f-c),'z')}=\tinh{x^2+y^2+f^2-a^2-b^2-c^2}\Leftrightarrow z=\tinh{z}$.
\cau
\bien{a=1..6}
\bien{b=1..6}
\bien{c=2..6}
\bien{x=1..6}
\bien{y=1..6}
\bien{h=3..9|?>c}
\bien{u=a+c*(a+x)/(h-c)|?=Floor(?)}
\bien{w=b+c*(b+y)/(h-c)|?=Floor(?)}
\bien{m=2..3}
\bien{s=m*u+w|?<=200}
Hai chiếc flycam cùng bay lên từ một địa điểm. Sau một thời gian, chiếc thứ nhất ở vị trí $A$ cách mặt đất $\tinh{c}$ m, cách điểm xuất phát $\tinh{a}$ m về phía Nam và $\tinh{b}$ m về phía Đông. Chiếc thứ hai ở vị trí $B$ cách mặt đất $\tinh{h}$ m, cách điểm xuất phát $\tinh{x}$ m về phía Bắc và $\tinh{y}$ m về phía Tây. Chọn hệ trục $Oxyz$ với gốc $O$ là điểm xuất phát, mặt phẳng $(Oxy)$ trùng với mặt đất, trục $Ox$ hướng về phía Nam, trục $Oy$ hướng về phía Đông, trục $Oz$ hướng thẳng đứng lên trời (đơn vị: mét). Gọi $M(a;b;c)$ là điểm trên mặt đất sao cho ba điểm $M,A,B$ thẳng hàng. Tính $\tinh{m}a+b+c$.
\pa $\tinh{s}$
\pa
\pa
\pa
\pa $A(\tinh{a};\tinh{b};\tinh{c})$, $B(\tinh{-x};\tinh{-y};\tinh{h})$, suy ra $\overrightarrow{AB}=(\tinh{-x-a};\tinh{-y-b};\tinh{h-c})$.<br/>$M$ thuộc mặt đất nên $M(a;b;0)$ và $\overrightarrow{AM}=(a-\tinh{a};b-\tinh{b};\tinh{-c})$.<br/>$\overrightarrow{AM}$ cùng phương với $\overrightarrow{AB}$ nên $\dfrac{a-\tinh{a}}{\tinh{-x-a}}=\dfrac{b-\tinh{b}}{\tinh{-y-b}}=\dfrac{\tinh{-c}}{\tinh{h-c}}$, suy ra $a=\tinh{u}$, $b=\tinh{w}$.<br/>Vậy $\tinh{m}a+b+c=\tinh{m}\cdot\tinh{u}+\tinh{w}+0=\tinh{s}$.
\cau
\bien{f=20..70|?%5=0}
\bien{g=20..70|?%5=0 and ?<>f}
\bien{r=Sqrt(f^2+g^2)|?<99 and ?<>Floor(?)}
Ba lực cùng tác động vào một vật. Hai lực $\overrightarrow{F_1},\overrightarrow{F_2}$ hợp với nhau một góc $120^\circ$ và cùng có độ lớn $\tinh{f}$ N. Lực $\overrightarrow{F_3}$ vuông góc với mặt phẳng chứa hai lực đó và có độ lớn $\tinh{g}$ N. Độ lớn hợp lực của ba lực trên là bao nhiêu N (làm tròn kết quả đến hàng phần mười)?
\pa $\tinh{pRoundFix(r,1)}$
\pa
\pa
\pa
\pa $|\overrightarrow{F_1}+\overrightarrow{F_2}|^2=\tinh{f}^2+\tinh{f}^2+2\cdot\tinh{f}\cdot\tinh{f}\cdot\cos 120^\circ=\tinh{f^2}$ nên $|\overrightarrow{F_1}+\overrightarrow{F_2}|=\tinh{f}$ N.<br/>$\overrightarrow{F_3}$ vuông góc với $\overrightarrow{F_1}+\overrightarrow{F_2}$ nên hợp lực có độ lớn $\sqrt{\tinh{f}^2+\tinh{g}^2}=\sqrt{\tinh{f^2+g^2}}\approx\tinh{pRoundFix(r,1)}$ N.
\cau
\bien{a=1..5}
\bien{p=-6..9|?<>0 and ?<>1 and ?<>2}
Cho $F(x)$ là một nguyên hàm của hàm số $f(x)=e^x+\tinh{2*a}x$ thỏa mãn $F(0)=\tinh{p}$. Tìm $F(x)$.
\pa $F(x)=e^x+\tinh{pHeSoX(a,'x^2')}\tinh{pHeSoSign(p-1)}$
\pa $F(x)=e^x+\tinh{pHeSoX(a,'x^2')}\tinh{pHeSoSign(p)}$
\pa $F(x)=e^x+\tinh{pHeSoX(a,'x^2')}\tinh{pHeSoSign(p+1)}$
\pa $F(x)=e^x+\tinh{2*a}x^2\tinh{pHeSoSign(p-1)}$
\pa $F(x)=\displaystyle\int(e^x+\tinh{2*a}x)\,dx=e^x+\tinh{pHeSoX(a,'x^2')}+C$.<br/>$F(0)=e^0+C=1+C=\tinh{p}\Rightarrow C=\tinh{p-1}$ (nhớ $e^0=1$).<br/>Vậy $F(x)=e^x+\tinh{pHeSoX(a,'x^2')}\tinh{pHeSoSign(p-1)}$.
\cau
\bien{a=-4..1}
\bien{b=a+1..5}
\bien{p=-9..12|?<>0}
\bien{q=-9..12|?<>0 and ?<>p and ?+p<>0}
Cho hàm số $F(x)$ là một nguyên hàm của $f(x)$ trên $\mathbb{R}$. Biết $F(\tinh{b})=\tinh{p}$ và $F(\tinh{a})=\tinh{q}$. Tính $I=\displaystyle\int_{\tinh{a}}^{\tinh{b}}f(x)\,dx$.
\pa $I=\tinh{p-q}$
\pa $I=\tinh{q-p}$
\pa $I=\tinh{p+q}$
\pa $I=\tinh{p*q}$
\pa Theo định nghĩa tích phân, $I=F(\tinh{b})-F(\tinh{a})=\tinh{p}-\tinh{if(q<0,'('+q+')',q)}=\tinh{p-q}$.
\cau
\bien{a=-2..1}
\bien{b=a+1..a+3}
\bien{c=b+1..b+3}
\bien{p=-8..12|?<>0}
\bien{q=-8..12|?<>0 and ?<>p and ?+p<>0}
Cho hàm số $f(x)$ liên tục trên $\mathbb{R}$, có $\displaystyle\int_{\tinh{a}}^{\tinh{c}}f(x)\,dx=\tinh{p}$ và $\displaystyle\int_{\tinh{b}}^{\tinh{c}}f(x)\,dx=\tinh{q}$. Tích phân $\displaystyle\int_{\tinh{a}}^{\tinh{b}}f(x)\,dx$ bằng
\pa $\tinh{p-q}$
\pa $\tinh{p+q}$
\pa $\tinh{q-p}$
\pa $\tinh{p*q}$
\pa $\displaystyle\int_{\tinh{a}}^{\tinh{b}}f(x)\,dx=\int_{\tinh{a}}^{\tinh{c}}f(x)\,dx-\int_{\tinh{b}}^{\tinh{c}}f(x)\,dx=\tinh{p}-\tinh{if(q<0,'('+q+')',q)}=\tinh{p-q}$.
\cau
\bien{a=-1..2}
\bien{h=2..4}
\bien{b=a+h}
\bien{k=2..5}
\bien{d=1..5}
\bien{p=-6..8|?<>0}
Nếu $\displaystyle\int_{\tinh{a}}^{\tinh{b}}f(x)\,dx=\tinh{p}$ thì $\displaystyle\int_{\tinh{a}}^{\tinh{b}}\left[\tinh{k}f(x)+\tinh{d}\right]dx$ bằng
\pa $\tinh{k*p+d*h}$
\pa $\tinh{k*p+d}$
\pa $\tinh{k*p}$
\pa $\tinh{k*p-d*h}$
\pa $\displaystyle\int_{\tinh{a}}^{\tinh{b}}\left[\tinh{k}f(x)+\tinh{d}\right]dx=\tinh{k}\int_{\tinh{a}}^{\tinh{b}}f(x)\,dx+\int_{\tinh{a}}^{\tinh{b}}\tinh{d}\,dx=\tinh{k}\cdot\tinh{if(p<0,'('+p+')',p)}+\tinh{d}\cdot\tinh{h}=\tinh{k*p+d*h}$.
\cau
\bien{a=1..4}
\bien{h=1..3|?<>a or a>1}
\bien{b=a+h}
\bien{n=a^5+h^5}
\bien{m=a^3+h^3|?*5<>n*3}
Hình phẳng $(H)$ giới hạn bởi đồ thị hàm số $y=x^2-\tinh{2*a}x+\tinh{a^2}$, trục tung, trục hoành và đường thẳng $x=\tinh{b}$. Thể tích khối tròn xoay tạo thành khi quay $(H)$ quanh trục $Ox$ bằng
\pa $\tinh{pPhanSo(n,5)}\pi$
\pa $\tinh{pPhanSo(n,5)}$
\pa $\tinh{pPhanSo(m,3)}\pi$
\pa $\tinh{pPhanSo(m,3)}$
\pa $y=x^2-\tinh{2*a}x+\tinh{a^2}=(x-\tinh{a})^2$.<br/>$V=\pi\displaystyle\int_0^{\tinh{b}}(x-\tinh{a})^4\,dx=\pi\cdot\left.\dfrac{(x-\tinh{a})^5}{5}\right|_0^{\tinh{b}}=\pi\cdot\dfrac{\tinh{h^5}-(\tinh{-a^5})}{5}=\tinh{pPhanSo(n,5)}\pi$.
\cau
\bien{(a;b;c;r)={(1,2,2,3),(2,1,2,3),(2,2,1,3),(1,-2,2,3),(2,-1,2,3),(2,-2,1,3),(2,3,6,7),(3,-2,6,7),(1,4,8,9)}}
\bien{d=-12..12|?<>0}
\bien{e=-12..12|?<>0 and ?<>d and Abs(?+d)<>Abs(?-d)}
\bien{k=Abs(d-e)|?%r<>0}
Trong không gian $Oxyz$, khoảng cách giữa hai mặt phẳng $(P):\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(d)}=0$ và $(Q):\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(e)}=0$ bằng
\pa $\tinh{pPhanSo(k,r)}$
\pa $\tinh{k}$
\pa $\tinh{pPhanSo(k,r^2)}$
\pa $\tinh{pPhanSo(k+1,r)}$
\pa Hai mặt phẳng có cùng vectơ pháp tuyến $\overrightarrow{n}=(\tinh{a};\tinh{b};\tinh{c})$ và $\tinh{d}\ne\tinh{e}$ nên song song.<br/>$d((P),(Q))=\dfrac{|\tinh{d}-\tinh{if(e<0,'('+e+')',e)}|}{\sqrt{\tinh{a^2}+\tinh{b^2}+\tinh{c^2}}}=\dfrac{\tinh{k}}{\tinh{r}}\tinh{if(Ucln(k,r)>1,'='+pPhanSo(k,r),'')}$.
\cau
\bien{x=-5..5|?<>0}
\bien{y=-5..5|?<>0}
\bien{z=-5..5|?<>0}
\bien{a=1..4}
\bien{b=-5..5|?<>0 and ?<>y}
\bien{c=-5..5|?<>0 and (x*b<>y*a or x*?<>z*a)}
\bien{d=-9..9|?<>0}
Trong không gian $Oxyz$, đường thẳng đi qua điểm $A(\tinh{x};\tinh{y};\tinh{z})$ và vuông góc với mặt phẳng $(P):\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(d)}=0$ có phương trình tham số là
\pa $\left\{\begin{array}{l}x=\tinh{x}\tinh{pHeSoXSign(a,'t')}\\ y=\tinh{y}\tinh{pHeSoXSign(b,'t')}\\ z=\tinh{z}\tinh{pHeSoXSign(c,'t')}\end{array}\right.$
\pa $\left\{\begin{array}{l}x=\tinh{a}\tinh{pHeSoXSign(x,'t')}\\ y=\tinh{b}\tinh{pHeSoXSign(y,'t')}\\ z=\tinh{c}\tinh{pHeSoXSign(z,'t')}\end{array}\right.$
\pa $\left\{\begin{array}{l}x=\tinh{x}\tinh{pHeSoXSign(a,'t')}\\ y=\tinh{y}\tinh{pHeSoXSign(-b,'t')}\\ z=\tinh{z}\tinh{pHeSoXSign(c,'t')}\end{array}\right.$
\pa $\left\{\begin{array}{l}x=\tinh{-x}\tinh{pHeSoXSign(a,'t')}\\ y=\tinh{-y}\tinh{pHeSoXSign(b,'t')}\\ z=\tinh{-z}\tinh{pHeSoXSign(c,'t')}\end{array}\right.$
\pa Đường thẳng vuông góc với $(P)$ nên nhận vectơ pháp tuyến $\overrightarrow{n}=(\tinh{a};\tinh{b};\tinh{c})$ của $(P)$ làm vectơ chỉ phương.<br/>Đường thẳng đi qua $A(\tinh{x};\tinh{y};\tinh{z})$ nên có phương trình $x=\tinh{x}\tinh{pHeSoXSign(a,'t')}$; $y=\tinh{y}\tinh{pHeSoXSign(b,'t')}$; $z=\tinh{z}\tinh{pHeSoXSign(c,'t')}$.
\cau
\bien{(a;b;c;x;y;z;g;t;u;v)={(2,-1,-1,1,0,-1,30,3,6,2),(1,2,1,1,1,0,30,3,6,2),(2,1,-1,1,1,0,30,3,6,2),(1,-1,2,0,1,-1,30,3,6,2),(1,1,0,0,1,1,60,1,2,2),(1,0,-1,1,1,0,60,1,2,2),(1,-1,0,0,1,1,60,1,2,2),(2,1,1,1,2,-1,60,3,6,6),(1,1,2,2,-1,1,60,3,6,6),(2,1,2,1,1,0,45,4,9,2),(2,2,1,1,0,1,45,4,9,2),(1,-2,2,1,-1,0,45,4,9,2),(2,-1,2,0,-1,1,45,4,9,2)}}
\bien{d=-9..9|?<>0}
\bien{e=-9..9|?<>0}
\bien{h=a*x+b*y+c*z}
\bien{w=if(g=30,'\dfrac{\sqrt{3}}{2}',if(g=45,'\dfrac{\sqrt{2}}{2}','\dfrac{1}{2}'))}
Trong không gian $Oxyz$, góc giữa hai mặt phẳng $(P):\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(d)}=0$ và $(Q):\tinh{if(x=0,'',pHeSoX(x,'x'))}\tinh{if(x=0,pHeSoX(y,'y'),pHeSoXSign(y,'y'))}\tinh{pHeSoXSign(z,'z')}\tinh{pHeSoSign(e)}=0$ bằng
\pa $\tinh{g}^\circ$
\pa $\tinh{if(g=30,60,30)}^\circ$
\pa $\tinh{if(g=45,60,45)}^\circ$
\pa $90^\circ$
\pa Hai mặt phẳng có vectơ pháp tuyến $\overrightarrow{n_1}=(\tinh{a};\tinh{b};\tinh{c})$, $\overrightarrow{n_2}=(\tinh{x};\tinh{y};\tinh{z})$.<br/>$\cos((P),(Q))=\dfrac{|\overrightarrow{n_1}\cdot\overrightarrow{n_2}|}{|\overrightarrow{n_1}|\cdot|\overrightarrow{n_2}|}=\dfrac{|\tinh{h}|}{\sqrt{\tinh{u}}\cdot\sqrt{\tinh{v}}}=\tinh{w}$.<br/>Vậy góc giữa hai mặt phẳng bằng $\tinh{g}^\circ$.
\cau
\bien{a=-6..6|?<>0}
\bien{b=-6..6|?<>0}
\bien{c=-6..6|?<>0}
\bien{r=2..7}
Trong không gian $Oxyz$, mặt cầu tâm $I(\tinh{a};\tinh{b};\tinh{c})$ và đường kính bằng $\tinh{2*r}$ có phương trình là
\pa $(x\tinh{pHeSoSign(-a)})^2+(y\tinh{pHeSoSign(-b)})^2+(z\tinh{pHeSoSign(-c)})^2=\tinh{r^2}$
\pa $(x\tinh{pHeSoSign(-a)})^2+(y\tinh{pHeSoSign(-b)})^2+(z\tinh{pHeSoSign(-c)})^2=\tinh{4*r^2}$
\pa $(x\tinh{pHeSoSign(a)})^2+(y\tinh{pHeSoSign(b)})^2+(z\tinh{pHeSoSign(c)})^2=\tinh{r^2}$
\pa $(x\tinh{pHeSoSign(a)})^2+(y\tinh{pHeSoSign(b)})^2+(z\tinh{pHeSoSign(c)})^2=\tinh{4*r^2}$
\pa Bán kính $R=\dfrac{\tinh{2*r}}{2}=\tinh{r}$ nên $R^2=\tinh{r^2}$ (đề cho đường kính, không phải bán kính).<br/>Phương trình mặt cầu: $(x\tinh{pHeSoSign(-a)})^2+(y\tinh{pHeSoSign(-b)})^2+(z\tinh{pHeSoSign(-c)})^2=\tinh{r^2}$.
\cau
\bien{a=1..3}
\bien{b=-3..3|?<>0}
\bien{c=-4..4|?<>0 and Ucln(a,Ucln(Abs(b),Abs(?)))=1}
\bien{x=-4..4|?<>0}
\bien{y=-4..4|?<>0}
\bien{z=-4..4|?<>0}
\bien{d=-(a*x+b*y+c*z)|?<>0}
\bien{h=-(a*(x-a)+b*(y-b)+c*(z-c))|?<>0 and ?<>d}
\bien{m=-(a*x+b*y-c*z)|?<>0}
Trong không gian $Oxyz$, cho mặt cầu $(S)$ có tâm $I(\tinh{x-a};\tinh{y-b};\tinh{z-c})$ và đi qua điểm $A(\tinh{x};\tinh{y};\tinh{z})$. Mặt phẳng nào dưới đây tiếp xúc với $(S)$ tại $A$?
\pa $\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(d)}=0$
\pa $\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(h)}=0$
\pa $\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(-c,'z')}\tinh{pHeSoSign(m)}=0$
\pa $\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(-d)}=0$
\pa Mặt phẳng tiếp xúc với $(S)$ tại $A$ thì đi qua $A$ và nhận $\overrightarrow{IA}=(\tinh{a};\tinh{b};\tinh{c})$ làm vectơ pháp tuyến.<br/>Phương trình: $\tinh{if(a=1,'',a)}(x\tinh{pHeSoSign(-x)})\tinh{if(b=1,'+',if(b=-1,'-',pHeSoSign(b)))}(y\tinh{pHeSoSign(-y)})\tinh{if(c=1,'+',if(c=-1,'-',pHeSoSign(c)))}(z\tinh{pHeSoSign(-z)})=0$, hay $\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(d)}=0$.
\cau
\bien{a=3..7}
\bien{b=2..6|?<>a}
\bien{c=1..8|?*b<10*a and a*10+b*10-?*b<=100}
\bien{h=0|a*c<10*b}
Cho hai biến cố $A,B$ có xác suất $P(A)=\tinh{a/10}$; $P(B)=\tinh{b/10}$; $P(A\mid B)=\tinh{c/10}$. Tính xác suất $P(B\mid A)$.
\pa $\tinh{pPhanSo(b*c,10*a)}$
\pa $\tinh{pPhanSo(a*c,10*b)}$
\pa $\tinh{pPhanSo(b*c,100)}$
\pa $\tinh{pPhanSo(b,a+b)}$
\pa $P(AB)=P(B)\cdot P(A\mid B)=\tinh{b/10}\cdot\tinh{c/10}=\tinh{b*c/100}$.<br/>$P(B\mid A)=\dfrac{P(AB)}{P(A)}=\dfrac{\tinh{b*c/100}}{\tinh{a/10}}=\tinh{pPhanSo(b*c,10*a)}$.
\cau
\bien{a=4..10}
\bien{b=2..7|?<>a and ?<>a-1}
Một hộp chứa $\tinh{a}$ viên bi trắng và $\tinh{b}$ viên bi đỏ. Lần lượt lấy ngẫu nhiên từng viên bi và không trả lại vào hộp. Biết lần thứ nhất lấy được bi trắng. Xác suất để lần thứ hai lấy được bi đỏ là
\pa $\tinh{pPhanSo(b,a+b-1)}$
\pa $\tinh{pPhanSo(b,a+b)}$
\pa $\tinh{pPhanSo(b-1,a+b-1)}$
\pa $\tinh{pPhanSo(a*b,(a+b)*(a+b-1))}$
\pa Sau khi lấy ra một bi trắng, trong hộp còn $\tinh{a+b-1}$ viên bi, trong đó có $\tinh{b}$ bi đỏ.<br/>Xác suất cần tìm là $\dfrac{\tinh{b}}{\tinh{a+b-1}}\tinh{if(Ucln(b,a+b-1)>1,'='+pPhanSo(b,a+b-1),'')}$.
\cau
\bien{c=1..4}
\bien{h=1..5}
\bien{b=c+h}
\bien{n=b^3-h^3}
Cho parabol $(P):y=-x^2+\tinh{b}x$ và đường thẳng $d:y=\tinh{pHeSoX(c,'x')}$.
\pa Đ@Đường thẳng $d$ cắt $(P)$ tại hai điểm $O(0;0)$ và $B(\tinh{h};\tinh{c*h})$.@Đúng, vì $-x^2+\tinh{b}x=\tinh{pHeSoX(c,'x')}\Leftrightarrow x=0$ hoặc $x=\tinh{h}$.
\pathay S@Đường thẳng $d$ cắt $(P)$ tại hai điểm $O(0;0)$ và $B(\tinh{b};\tinh{c*b})$.@Sai, vì $-x^2+\tinh{b}x=\tinh{pHeSoX(c,'x')}\Leftrightarrow x=0$ hoặc $x=\tinh{h}$ nên $B(\tinh{h};\tinh{c*h})$.
\pa Đ@Diện tích hình phẳng giới hạn bởi $(P)$ và trục hoành bằng $\tinh{pPhanSo(b^3,6)}$.@Đúng. $S=\displaystyle\int_0^{\tinh{b}}(-x^2+\tinh{b}x)\,dx=\tinh{pPhanSo(b^3,6)}$.
\pathay S@Diện tích hình phẳng giới hạn bởi $(P)$ và trục hoành bằng $\tinh{pPhanSo(b^3,3)}$.@Sai. $S=\displaystyle\int_0^{\tinh{b}}(-x^2+\tinh{b}x)\,dx=\tinh{pPhanSo(b^3,6)}$.
\pa Đ@Diện tích hình phẳng giới hạn bởi $(P)$ và $d$ bằng $\tinh{pPhanSo(h^3,6)}$.@Đúng. $S_1=\displaystyle\int_0^{\tinh{h}}(-x^2+\tinh{pHeSoX(h,'x')})\,dx=\tinh{pPhanSo(h^3,6)}$.
\pathay S@Diện tích hình phẳng giới hạn bởi $(P)$ và $d$ bằng $\tinh{pPhanSo(b^3+h^3,6)}$.@Sai. $S_1=\displaystyle\int_0^{\tinh{h}}(-x^2+\tinh{pHeSoX(h,'x')})\,dx=\tinh{pPhanSo(h^3,6)}$.
\pa Đ@Diện tích hình phẳng giới hạn bởi $(P)$, $d$ và trục hoành (phần nằm dưới $d$ và dưới $(P)$, phía trên trục hoành) bằng $\tinh{pPhanSo(n,6)}$.@Đúng. Lấy diện tích giới hạn bởi $(P)$ và trục hoành trừ diện tích giới hạn bởi $(P)$ và $d$: $\tinh{pPhanSo(b^3,6)}-\tinh{pPhanSo(h^3,6)}=\tinh{pPhanSo(n,6)}$.
\pathay S@Diện tích hình phẳng giới hạn bởi $(P)$, $d$ và trục hoành (phần nằm dưới $d$ và dưới $(P)$, phía trên trục hoành) bằng $\tinh{pPhanSo(n,3)}$.@Sai. Diện tích đó bằng $\tinh{pPhanSo(b^3,6)}-\tinh{pPhanSo(h^3,6)}=\tinh{pPhanSo(n,6)}$.
\pa
\cau
\bien{(a;b;c;r)={(1,-2,2,3),(2,-1,2,3),(2,1,-2,3),(1,2,-2,3),(2,-3,6,7),(3,2,-6,7)}}
\bien{x=-4..4|?<>0}
\bien{y=-4..4|?<>0}
\bien{z=-4..4|?<>0}
\bien{d=-9..9|?<>0}
\bien{k=a*x+b*y+c*z+d|?<>0}
\bien{u=-3..3}
\bien{v=-3..3}
\bien{w=-(a*u+b*v+d)/c|?=Floor(?) and Abs(?)<10}
Trong không gian $Oxyz$, cho mặt phẳng $(P):\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(d)}=0$ và điểm $M(\tinh{x};\tinh{y};\tinh{z})$.
\pa Đ@Vectơ $\overrightarrow{n}=(\tinh{a};\tinh{b};\tinh{c})$ là một vectơ pháp tuyến của $(P)$.@Đúng, tọa độ vectơ pháp tuyến là các hệ số của $x,y,z$.
\pathay S@Vectơ $\overrightarrow{n}=(\tinh{a};\tinh{-b};\tinh{c})$ là một vectơ pháp tuyến của $(P)$.@Sai, một vectơ pháp tuyến của $(P)$ là $(\tinh{a};\tinh{b};\tinh{c})$.
\pa Đ@Khoảng cách từ $M$ đến $(P)$ bằng $\tinh{pPhanSo(Abs(k),r)}$.@Đúng. $d(M,(P))=\dfrac{|\tinh{k}|}{\sqrt{\tinh{a^2}+\tinh{b^2}+\tinh{c^2}}}=\tinh{pPhanSo(Abs(k),r)}$.
\pathay S@Khoảng cách từ $M$ đến $(P)$ bằng $\tinh{pPhanSo(Abs(k),r^2)}$.@Sai. $d(M,(P))=\dfrac{|\tinh{k}|}{\sqrt{\tinh{a^2}+\tinh{b^2}+\tinh{c^2}}}=\tinh{pPhanSo(Abs(k),r)}$.
\pa Đ@Điểm $A(\tinh{u};\tinh{v};\tinh{w})$ thuộc $(P)$.@Đúng, vì thay tọa độ $A$ vào phương trình của $(P)$ được $0=0$.
\pathay S@Điểm $A(\tinh{u};\tinh{v};\tinh{w+1})$ thuộc $(P)$.@Sai, vì thay tọa độ $A$ vào vế trái phương trình của $(P)$ được $\tinh{c}\ne 0$.
\pa Đ@Đường thẳng đi qua $M$ và vuông góc với $(P)$ có phương trình tham số $x=\tinh{x}\tinh{pHeSoXSign(a,'t')}$; $y=\tinh{y}\tinh{pHeSoXSign(b,'t')}$; $z=\tinh{z}\tinh{pHeSoXSign(c,'t')}$.@Đúng, đường thẳng đi qua $M$ và nhận $(\tinh{a};\tinh{b};\tinh{c})$ làm vectơ chỉ phương.
\pathay S@Đường thẳng đi qua $M$ và vuông góc với $(P)$ có phương trình tham số $x=\tinh{x}\tinh{pHeSoXSign(a,'t')}$; $y=\tinh{y}\tinh{pHeSoXSign(b,'t')}$; $z=\tinh{z}\tinh{pHeSoXSign(-c,'t')}$.@Sai, vectơ chỉ phương phải cùng phương với $(\tinh{a};\tinh{b};\tinh{c})$ nên $z=\tinh{z}\tinh{pHeSoXSign(c,'t')}$.
\pa
\cau
\bien{(v;g)={(3,20),(6,40),(9,60)}}
\bien{t=4..8}
\bien{l=g*t}
\bien{x=-60..60|?%10=0}
\bien{y=-60..60|?%10=0 and ?<>0}
\bien{z=10..40|?%10=0}
\bien{s=60..t*60-60|?%30=0}
\bien{q=v*s/9}
\bien{e=-2..2|?<>0}
Trong không gian $Oxyz$, đơn vị trên mỗi trục là mét và mặt phẳng $(Oxy)$ trùng với mặt đất. Một cabin cáp treo xuất phát từ điểm $A(\tinh{x};\tinh{y};\tinh{z})$ và chuyển động thẳng đều đến điểm $B(\tinh{x+8*l};\tinh{y-l};\tinh{z+4*l})$ với tốc độ $\tinh{v}$ m/s. Một camera giám sát đặt tại vị trí $C(\tinh{x+8*q+4*e};\tinh{y-q+4*e};\tinh{z+4*q-7*e})$.
\pa S@Vectơ $\overrightarrow{u}=(8;1;4)$ là một vectơ chỉ phương của đường đi của cabin.@Sai. $\overrightarrow{AB}=(\tinh{8*l};\tinh{-l};\tinh{4*l})=\tinh{l}(8;-1;4)$.
\pathay Đ@Vectơ $\overrightarrow{u}=(8;-1;4)$ là một vectơ chỉ phương của đường đi của cabin.@Đúng. $\overrightarrow{AB}=(\tinh{8*l};\tinh{-l};\tinh{4*l})=\tinh{l}(8;-1;4)$.
\pa Đ@Thời gian cabin đi từ $A$ đến $B$ là $\tinh{t}$ phút.@Đúng. $AB=\tinh{l}\cdot 9=\tinh{9*l}$ m, thời gian là $\tinh{9*l}:\tinh{v}=\tinh{60*t}$ giây, bằng $\tinh{t}$ phút.
\pathay S@Thời gian cabin đi từ $A$ đến $B$ là $\tinh{t+1}$ phút.@Sai. $AB=\tinh{l}\cdot 9=\tinh{9*l}$ m, thời gian là $\tinh{9*l}:\tinh{v}=\tinh{60*t}$ giây, bằng $\tinh{t}$ phút.
\pa Đ@Sau khi rời $A$ được $1$ phút, cabin cách mặt đất $\tinh{z+4*g}$ m.@Đúng. Sau $60$ giây cabin đi được $\tinh{60*v}$ m, đến điểm có cao độ $\tinh{z}+4\cdot\tinh{g}=\tinh{z+4*g}$.
\pathay S@Sau khi rời $A$ được $1$ phút, cabin cách mặt đất $\tinh{4*g}$ m.@Sai. Sau $60$ giây cabin đến điểm có cao độ $\tinh{z}+4\cdot\tinh{g}=\tinh{z+4*g}$, chưa cộng độ cao ban đầu là thiếu.
\pa Đ@Khoảng cách ngắn nhất từ cabin đến camera là $\tinh{9*Abs(e)}$ m, đạt được sau $\tinh{s}$ giây kể từ lúc xuất phát.@Đúng. Hình chiếu của $C$ trên $AB$ là $H(\tinh{x+8*q};\tinh{y-q};\tinh{z+4*q})$, $CH=\tinh{9*Abs(e)}$ m, $AH=\tinh{9*q}$ m nên thời gian là $\tinh{9*q}:\tinh{v}=\tinh{s}$ giây.
\pathay S@Khoảng cách ngắn nhất từ cabin đến camera là $\tinh{9*Abs(e)+3}$ m.@Sai. Hình chiếu của $C$ trên $AB$ là $H(\tinh{x+8*q};\tinh{y-q};\tinh{z+4*q})$ nên khoảng cách ngắn nhất là $CH=\tinh{9*Abs(e)}$ m.
\pa
\cau
\bien{x=4..10}
\bien{d=3..9|?<>x}
\bien{n=x+d}
Một hộp có $\tinh{x}$ viên bi xanh và $\tinh{d}$ viên bi đỏ cùng kích thước và khối lượng. Bạn Hùng lấy ngẫu nhiên một viên bi, không trả lại. Sau đó bạn Nam lấy ngẫu nhiên một viên trong số bi còn lại. Gọi $A$ là biến cố "Hùng lấy được bi đỏ", $B$ là biến cố "Nam lấy được bi xanh".
\pa S@Số phần tử của không gian mẫu là $n(\Omega)=\tinh{n^2}$.@Sai. Hùng không trả lại bi nên $n(\Omega)=\tinh{n}\cdot\tinh{n-1}=\tinh{n*(n-1)}$.
\pathay Đ@Số phần tử của không gian mẫu là $n(\Omega)=\tinh{n*(n-1)}$.@Đúng. Hùng có $\tinh{n}$ cách lấy, Nam có $\tinh{n-1}$ cách lấy.
\pa S@$P(B)=\tinh{pPhanSo(x,n-1)}$.@Sai. $P(B)=P(A)P(B\mid A)+P(\overline{A})P(B\mid\overline{A})=\dfrac{\tinh{d}\cdot\tinh{x}+\tinh{x}\cdot\tinh{x-1}}{\tinh{n}\cdot\tinh{n-1}}=\tinh{pPhanSo(x,n)}$.
\pathay Đ@$P(B)=\tinh{pPhanSo(x,n)}$.@Đúng. $P(B)=P(A)P(B\mid A)+P(\overline{A})P(B\mid\overline{A})=\dfrac{\tinh{d}\cdot\tinh{x}+\tinh{x}\cdot\tinh{x-1}}{\tinh{n}\cdot\tinh{n-1}}=\tinh{pPhanSo(x,n)}$.
\pa Đ@$P(AB)=\tinh{pPhanSo(d*x,n*(n-1))}$.@Đúng. $P(AB)=P(A)\cdot P(B\mid A)=\dfrac{\tinh{d}}{\tinh{n}}\cdot\dfrac{\tinh{x}}{\tinh{n-1}}$.
\pathay S@$P(AB)=\tinh{pPhanSo(d*x,n^2)}$.@Sai. $P(AB)=P(A)\cdot P(B\mid A)=\dfrac{\tinh{d}}{\tinh{n}}\cdot\dfrac{\tinh{x}}{\tinh{n-1}}=\tinh{pPhanSo(d*x,n*(n-1))}$.
\pa Đ@$P(A\mid B)=\tinh{pPhanSo(d,n-1)}$.@Đúng. $P(A\mid B)=\dfrac{P(AB)}{P(B)}=\tinh{pPhanSo(d,n-1)}$.
\pathay S@$P(A\mid B)=\tinh{pPhanSo(d,n)}$.@Sai. $P(A\mid B)=\dfrac{P(AB)}{P(B)}=\tinh{pPhanSo(d,n-1)}$.
\pa
\cau
\bien{a=5..15}
\bien{x=8..25}
\bien{h=5..10|?<>x and ?%5=0}
\bien{r=8000..15000|?%1000=0}
Chủ một trung tâm thương mại muốn tăng giá cho thuê mỗi gian hàng thêm $x$ (triệu đồng), $x\ge 0$. Tốc độ thay đổi doanh thu từ các gian hàng được biểu diễn bởi hàm số $T'(x)=-\tinh{2*a}x+\tinh{2*a*x}$, trong đó $T'(x)$ tính bằng triệu đồng. Biết rằng nếu tăng giá mỗi gian hàng thêm $\tinh{h}$ triệu đồng thì doanh thu là $\tinh{r}$ triệu đồng. Phải tăng giá mỗi gian hàng thêm bao nhiêu triệu đồng để doanh thu cao nhất?
\pa $\tinh{x}$
\pa
\pa
\pa
\pa $T'(x)=0\Leftrightarrow x=\tinh{x}$; $T'(x)>0$ khi $x<\tinh{x}$ và $T'(x)<0$ khi $x>\tinh{x}$.<br/>Vậy $T(x)$ lớn nhất khi $x=\tinh{x}$, tức là tăng thêm $\tinh{x}$ triệu đồng mỗi gian hàng. (Dữ kiện doanh thu chỉ cần khi tính $T(x)$ cụ thể.)
\cau
\bien{w=2..8}
\bien{n=5..24|?%4<>0 or w%2=0}
\bien{s=w*n/6|?*10=Floor(?*10) and ?<100}
Cửa vòm của một tòa nhà có dạng parabol với đỉnh $I\left(0;\tinh{pPhanSo(n,4)}\right)$ và đi qua hai điểm $A\left(\tinh{pPhanSo(-w,2)};0\right)$, $B\left(\tinh{pPhanSo(w,2)};0\right)$ trong hệ tọa độ $Oxy$ (đơn vị: mét). Tính diện tích kính cần lắp, tính theo mét vuông và bỏ qua khung cửa.
\pa $\tinh{pRound(s,1)}$
\pa
\pa
\pa
\pa Parabol có dạng $y=ax^2+\tinh{pPhanSo(n,4)}$ và đi qua $B$ nên $y=\tinh{pPhanSo(n,4)}\tinh{pPhanSoXSign(-n,w^2,'x^2')}$.<br/>Diện tích $S=2\displaystyle\int_0^{\tinh{pPhanSo(w,2)}}y\,dx=\dfrac{2}{3}\cdot\tinh{w}\cdot\tinh{pPhanSo(n,4)}=\tinh{pRound(s,1)}$ (m²).
\cau
\bien{(a;b;c;p;q;r;u;v;w)={(1,2,2,2,-1,0,0,1,-1),(2,1,2,1,-2,0,0,2,-1),(2,-2,1,1,1,0,0,1,2)}}
\bien{x=-3..3}
\bien{y=-3..3}
\bien{z=-3..3}
\bien{k=1..2}
\bien{x1=-6..6}
\bien{y1=-6..6}
\bien{z1=-6..9}
\bien{d=-(a*x+b*y+c*z)}
\bien{h=a*x1+b*y1+c*z1+d|?<>0 and ?%3=0 and Abs(?)<=36}
Trong không gian $Oxyz$, cho tứ diện $ABCD$ có $A(\tinh{x1};\tinh{y1};\tinh{z1})$, $B(\tinh{x};\tinh{y};\tinh{z})$, $C(\tinh{x+k*p};\tinh{y+k*q};\tinh{z+k*r})$, $D(\tinh{x+u};\tinh{y+v};\tinh{z+w})$. Tính khoảng cách từ điểm $A$ đến mặt phẳng $(BCD)$.
\pa $\tinh{Abs(h)/3}$
\pa
\pa
\pa
\pa $\overrightarrow{BC}=(\tinh{k*p};\tinh{k*q};\tinh{k*r})$, $\overrightarrow{BD}=(\tinh{u};\tinh{v};\tinh{w})$, $[\overrightarrow{BC},\overrightarrow{BD}]=(\tinh{k*a};\tinh{k*b};\tinh{k*c})$.<br/>Mặt phẳng $(BCD)$ có vectơ pháp tuyến $(\tinh{a};\tinh{b};\tinh{c})$, phương trình $\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(d)}=0$.<br/>$d(A,(BCD))=\dfrac{|\tinh{h}|}{\sqrt{\tinh{a^2}+\tinh{b^2}+\tinh{c^2}}}=\tinh{Abs(h)/3}$.
\cau
\bien{a=-5..5|?<>0}
\bien{b=-5..5|?<>0}
\bien{c=-5..5|?<>0}
\bien{r=2..9}
\bien{d=a^2+b^2+c^2-r^2|?<>0}
Khi gắn hệ tọa độ $Oxyz$ (đơn vị trên mỗi trục tính theo kilômét) vào không gian, vùng phủ sóng của một trạm phát sóng điện thoại là một khối cầu có mặt cầu tương ứng $(S):x^2+y^2+z^2\tinh{pHeSoXSign(-2*a,'x')}\tinh{pHeSoXSign(-2*b,'y')}\tinh{pHeSoXSign(-2*c,'z')}\tinh{pHeSoSign(d)}=0$. Khoảng cách xa nhất giữa hai điểm thuộc vùng phủ sóng là bao nhiêu kilômét?
\pa $\tinh{2*r}$
\pa
\pa
\pa
\pa $(S)$ có tâm $I(\tinh{a};\tinh{b};\tinh{c})$, bán kính $R=\sqrt{\tinh{a^2}+\tinh{b^2}+\tinh{c^2}-\tinh{if(d<0,'('+d+')',d)}}=\sqrt{\tinh{r^2}}=\tinh{r}$.<br/>Hai điểm xa nhau nhất thuộc khối cầu là hai đầu của một đường kính nên khoảng cách xa nhất là $2R=\tinh{2*r}$ km.
\cau
\bien{a=5..9}
\bien{b=6..9}
\bien{c=1..5}
\bien{m=a*b+(10-a)*c}
\bien{r=a*b/m|Abs(?*1000-Round(?*1000,0))>0.02}
Bạn Minh làm hai bài tập kế tiếp. Xác suất Minh làm đúng bài thứ nhất là $\tinh{a/10}$. Nếu làm đúng bài thứ nhất thì khả năng làm đúng bài thứ hai là $\tinh{b/10}$; nếu làm sai bài thứ nhất thì khả năng làm đúng bài thứ hai là $\tinh{c/10}$. Tính xác suất để Minh làm đúng bài thứ nhất, biết rằng Minh làm đúng bài thứ hai (làm tròn kết quả đến hàng phần trăm).
\pa $\tinh{pRound(r,2)}$
\pa
\pa
\pa
\pa Gọi $A$: "đúng bài thứ nhất", $B$: "đúng bài thứ hai".<br/>$P(B)=P(A)P(B\mid A)+P(\overline{A})P(B\mid\overline{A})=\tinh{a/10}\cdot\tinh{b/10}+\tinh{(10-a)/10}\cdot\tinh{c/10}=\tinh{m/100}$.<br/>Theo công thức Bayes, $P(A\mid B)=\dfrac{\tinh{a/10}\cdot\tinh{b/10}}{\tinh{m/100}}\approx\tinh{pRound(r,2)}$.
\cau
\bien{a=6..9}
\bien{b=4..8}
\bien{c=2..5}
\bien{s=100-a*b*c/10}
Một cuộc thi được tổ chức theo ba vòng. Vòng I lấy $\tinh{10*a}\%$ thí sinh vào vòng II. Vòng II lấy $\tinh{10*b}\%$ thí sinh vào vòng III. Vòng III lấy $\tinh{10*c}\%$ thí sinh để trao giải. Chọn ngẫu nhiên một thí sinh dự thi. Xác suất để chọn được thí sinh không đạt giải là $a\%$. Giá trị của $a$ bằng bao nhiêu?
\pa $\tinh{pRound(s,1)}$
\pa
\pa
\pa
\pa Xác suất thí sinh đạt giải (qua cả ba vòng) là $\tinh{a/10}\cdot\tinh{b/10}\cdot\tinh{c/10}=\tinh{a*b*c/1000}$.<br/>Xác suất không đạt giải là $1-\tinh{a*b*c/1000}=\tinh{1-a*b*c/1000}$, tức là $\tinh{pRound(s,1)}\%$. Vậy $a=\tinh{pRound(s,1)}$.
\cau
\bien{k=1..3}
\bien{b=k+1..k+3|?<>2*k}
\bien{c=-9..9}
Giá trị nhỏ nhất của hàm số $y=x^3\tinh{pHeSoXSign(-3*k^2,'x')}\tinh{pHeSoSign(c)}$ trên đoạn $[0;\tinh{b}]$ bằng
\pa $\tinh{c-2*k^3}$
\pa $\tinh{c}$
\pa $\tinh{b^3-3*k^2*b+c}$
\pa $\tinh{c+2*k^3}$
\pa $y'=3x^2-\tinh{3*k^2}=0\Leftrightarrow x=\pm\tinh{k}$; chỉ có $x=\tinh{k}\in[0;\tinh{b}]$.<br/>$y(0)=\tinh{c}$; $y(\tinh{k})=\tinh{c-2*k^3}$; $y(\tinh{b})=\tinh{b^3-3*k^2*b+c}$.<br/>Vậy giá trị nhỏ nhất bằng $\tinh{c-2*k^3}$.
\cau
\bien{a=1..5}
\bien{c=-7..7|?<>0 and ?<>a and ?<>-a}
\bien{b=-9..9|?<>0 and ?+a*c<>0}
Tiệm cận đứng của đồ thị hàm số $y=\dfrac{\tinh{b}\tinh{pHeSoXSign(-a,'x')}}{x\tinh{pHeSoSign(c)}}$ là đường thẳng
\pa $x=\tinh{-c}$
\pa $x=\tinh{c}$
\pa $y=\tinh{-c}$
\pa $y=\tinh{-a}$
\pa Mẫu số bằng $0$ khi $x=\tinh{-c}$, tại đó tử số bằng $\tinh{b+a*c}\ne 0$ nên tiệm cận đứng là $x=\tinh{-c}$. (Đường $y=\tinh{-a}$ là tiệm cận ngang.)
\cau
\bien{m=1..3}
\bien{k=-4..4|?<>0}
\bien{n=-6..6|?<>0 and 2*?<>m*k and ?<>m*k}
\bien{p=1..9|?<>n*k}
Tiệm cận xiên của đồ thị hàm số $y=\dfrac{\tinh{pHeSoX(m,'x^2')}\tinh{pHeSoXSign(n-m*k,'x')}\tinh{pHeSoSign(p-n*k)}}{x\tinh{pHeSoSign(-k)}}$ là đường thẳng
\pa $y=\tinh{pHeSoX(m,'x')}\tinh{pHeSoSign(n)}$
\pa $y=\tinh{pHeSoX(m,'x')}\tinh{pHeSoSign(-n)}$
\pa $y=\tinh{pHeSoX(m,'x')}\tinh{pHeSoSign(n-m*k)}$
\pa $y=\tinh{pHeSoX(-m,'x')}\tinh{pHeSoSign(n)}$
\pa Chia tử cho mẫu: $y=\tinh{pHeSoX(m,'x')}\tinh{pHeSoSign(n)}+\dfrac{\tinh{p}}{x\tinh{pHeSoSign(-k)}}$.<br/>Khi $x\to\pm\infty$ thì $\dfrac{\tinh{p}}{x\tinh{pHeSoSign(-k)}}\to 0$ nên tiệm cận xiên là $y=\tinh{pHeSoX(m,'x')}\tinh{pHeSoSign(n)}$.
\cau
\bien{a=-2..2|?<>0}
\bien{c=-9..9|?<>0}
Đồ thị hàm số $y=x^3\tinh{pHeSoXSign(-3*a,'x^2')}\tinh{pHeSoSign(c)}$ có tâm đối xứng là điểm
\pa $I(\tinh{a};\tinh{c-2*a^3})$
\pa $I(\tinh{2*a};\tinh{c-4*a^3})$
\pa $I(\tinh{-a};\tinh{c-4*a^3})$
\pa $I(0;\tinh{c})$
\pa $y''=6x\tinh{pHeSoSign(-6*a)}=0\Leftrightarrow x=\tinh{a}$; $y(\tinh{a})=\tinh{c-2*a^3}$.<br/>Tâm đối xứng của đồ thị hàm số bậc ba có hoành độ là nghiệm của $y''=0$, vậy $I(\tinh{a};\tinh{c-2*a^3})$.
\cau
\bien{k=1..3}
\bien{c=-9..9|?<>0}
Tất cả các giá trị của tham số $m$ để phương trình $x^3\tinh{pHeSoXSign(-3*k^2,'x')}\tinh{pHeSoSign(c)}=m$ có ba nghiệm thực phân biệt là
\pa $m\in(\tinh{c-2*k^3};\tinh{c+2*k^3})$
\pa $m\in[\tinh{c-2*k^3};\tinh{c+2*k^3}]$
\pa $m\in(-\infty;\tinh{c-2*k^3})\cup(\tinh{c+2*k^3};+\infty)$
\pa $m\in(\tinh{-2*k^3};\tinh{2*k^3})$
\pa Xét $y=x^3\tinh{pHeSoXSign(-3*k^2,'x')}\tinh{pHeSoSign(c)}$; $y'=0\Leftrightarrow x=\pm\tinh{k}$.<br/>Giá trị cực đại $y(\tinh{-k})=\tinh{c+2*k^3}$, giá trị cực tiểu $y(\tinh{k})=\tinh{c-2*k^3}$.<br/>Đường thẳng $y=m$ cắt đồ thị tại ba điểm phân biệt khi $\tinh{c-2*k^3}\lt m\lt\tinh{c+2*k^3}$.
\cau
\bien{x=-6..6|?<>0}
\bien{y=-6..6|?<>0}
\bien{z=-6..6|?<>0}
\bien{p=-6..6|?<>0 and ?<>x}
\bien{q=-6..6|?<>0 and ?<>y}
\bien{r=-6..6|?<>0 and ?<>z}
Trong không gian $Oxyz$, cho hai điểm $A(\tinh{x};\tinh{y};\tinh{z})$ và $B(\tinh{p};\tinh{q};\tinh{r})$. Vectơ $\overrightarrow{AB}$ có tọa độ là
\pa $(\tinh{p-x};\tinh{q-y};\tinh{r-z})$
\pa $(\tinh{x-p};\tinh{y-q};\tinh{z-r})$
\pa $(\tinh{x+p};\tinh{y+q};\tinh{z+r})$
\pa $(\tinh{p-x};\tinh{y-q};\tinh{r-z})$
\pa $\overrightarrow{AB}=(x_B-x_A;y_B-y_A;z_B-z_A)=(\tinh{p-x};\tinh{q-y};\tinh{r-z})$.
\cau
\bien{a=-5..5|?<>0}
\bien{b=-5..5|?<>0}
\bien{c=-5..5|?<>0}
\bien{u=-4..4|?<>0 and ?<>a and ?<>2*a}
\bien{v=-4..4|?<>0}
\bien{w=-4..4|?<>0}
Trong không gian $Oxyz$, cho hai điểm $M(\tinh{a-u};\tinh{b-v};\tinh{c-w})$ và $N(\tinh{a+u};\tinh{b+v};\tinh{c+w})$. Tọa độ trung điểm $H$ của đoạn thẳng $MN$ là
\pa $H(\tinh{a};\tinh{b};\tinh{c})$
\pa $H(\tinh{2*a};\tinh{2*b};\tinh{2*c})$
\pa $H(\tinh{u};\tinh{v};\tinh{w})$
\pa $H(\tinh{a};\tinh{b};\tinh{-c})$
\pa $H\left(\dfrac{x_M+x_N}{2};\dfrac{y_M+y_N}{2};\dfrac{z_M+z_N}{2}\right)$ nên $H(\tinh{a};\tinh{b};\tinh{c})$.
\cau
\bien{x=-9..9|?<>0}
\bien{y=-9..9|?<>0}
\bien{z=-9..9|?<>0}
\bien{k=1..3}
Trong không gian $Oxyz$, hình chiếu vuông góc của điểm $M(\tinh{x};\tinh{y};\tinh{z})$ trên mặt phẳng $(\tinh{if(k=1,'Oyz',if(k=2,'Oxz','Oxy'))})$ có tọa độ là
\pa $(\tinh{if(k=1,0,x)};\tinh{if(k=2,0,y)};\tinh{if(k=3,0,z)})$
\pa $(\tinh{if(k=1,x,0)};\tinh{if(k=2,y,0)};\tinh{if(k=3,z,0)})$
\pa $(\tinh{if(k=1,-x,x)};\tinh{if(k=2,-y,y)};\tinh{if(k=3,-z,z)})$
\pa $(\tinh{if(k=1,0,-x)};\tinh{if(k=2,0,-y)};\tinh{if(k=3,0,-z)})$
\pa Chiếu lên mặt phẳng $(\tinh{if(k=1,'Oyz',if(k=2,'Oxz','Oxy'))})$ thì giữ nguyên hai tọa độ có trong tên mặt phẳng, tọa độ còn lại bằng $0$: $(\tinh{if(k=1,0,x)};\tinh{if(k=2,0,y)};\tinh{if(k=3,0,z)})$.
\cau
\bien{(k;g)={(1,45),(2,135),(3,90),(4,60),(5,45),(6,60),(7,120),(8,120),(9,135),(10,90)}}
Cho hình lập phương $ABCD.A'B'C'D'$. Góc giữa hai vectơ $\overrightarrow{\tinh{if(k=1,'BC',if(k=2,'AB',if(k=3,'AC',if(k=4,'AB^\prime ',if(k=5,'AB^\prime ',if(k=6,'A^\prime C^\prime ',if(k=7,'AC',if(k=8,'AC',if(k=9,'AD','BD')))))))))}}$ và $\overrightarrow{\tinh{if(k=1,'B^\prime D^\prime ',if(k=2,'B^\prime D^\prime ',if(k=3,'B^\prime D^\prime ',if(k=4,'AD^\prime ',if(k=5,'DC',if(k=6,'AB^\prime ',if(k=7,'DA^\prime ',if(k=8,'CB^\prime ',if(k=9,'CB^\prime ','AA^\prime ')))))))))}}$ bằng
\pa $\tinh{g}^\circ$
\pa $\tinh{if(g=90,45,180-g)}^\circ$
\pa $\tinh{if(g=90,60,90)}^\circ$
\pa $\tinh{if(g=90,120,if(g=60 or g=120,45,60))}^\circ$
\pa Chọn hệ trục $Oxyz$ có gốc $A$, các tia $AB$, $AD$, $AA'$ là $Ox$, $Oy$, $Oz$ và cạnh bằng $1$, viết tọa độ hai vectơ rồi tính $\cos$.<br/>$\cos\left(\overrightarrow{\tinh{if(k=1,'BC',if(k=2,'AB',if(k=3,'AC',if(k=4,'AB^\prime ',if(k=5,'AB^\prime ',if(k=6,'A^\prime C^\prime ',if(k=7,'AC',if(k=8,'AC',if(k=9,'AD','BD')))))))))}},\overrightarrow{\tinh{if(k=1,'B^\prime D^\prime ',if(k=2,'B^\prime D^\prime ',if(k=3,'B^\prime D^\prime ',if(k=4,'AD^\prime ',if(k=5,'DC',if(k=6,'AB^\prime ',if(k=7,'DA^\prime ',if(k=8,'CB^\prime ',if(k=9,'CB^\prime ','AA^\prime ')))))))))}}\right)=\tinh{if(g=45,'\dfrac{\sqrt{2}}{2}',if(g=135,'-\dfrac{\sqrt{2}}{2}',if(g=90,'0',if(g=60,'\dfrac{1}{2}','-\dfrac{1}{2}'))))}$ nên góc bằng $\tinh{g}^\circ$.
\cau
\bien{k=1..10}
Cho hình hộp $ABCD.A'B'C'D'$. Vectơ nào sau đây bằng vectơ $\overrightarrow{\tinh{if(k=1,'AB',if(k=2,'AD',if(k=3,'AA^\prime ',if(k=4,'BC',if(k=5,'DC',if(k=6,'BA^\prime ',if(k=7,'AC',if(k=8,'AD^\prime ',if(k=9,'DB','BB^\prime ')))))))))}}$?
\pa $\overrightarrow{\tinh{if(k=1,'D^\prime C^\prime ',if(k=2,'B^\prime C^\prime ',if(k=3,'CC^\prime ',if(k=4,'A^\prime D^\prime ',if(k=5,'A^\prime B^\prime ',if(k=6,'CD^\prime ',if(k=7,'A^\prime C^\prime ',if(k=8,'BC^\prime ',if(k=9,'D^\prime B^\prime ','DD^\prime ')))))))))}}$
\pa $\overrightarrow{\tinh{if(k=1,'CD',if(k=2,'CB',if(k=3,'C^\prime C',if(k=4,'C^\prime B^\prime ',if(k=5,'B^\prime A^\prime ',if(k=6,'AB^\prime ',if(k=7,'C^\prime A^\prime ',if(k=8,'D^\prime A',if(k=9,'BD','D^\prime D')))))))))}}$
\pa $\overrightarrow{\tinh{if(k=1,'AD',if(k=2,'AB',if(k=3,'AB',if(k=4,'DC',if(k=5,'DA',if(k=6,'D^\prime C',if(k=7,'BD',if(k=8,'CB^\prime ',if(k=9,'AC','AC')))))))))}}$
\pa $\overrightarrow{\tinh{if(k=1,'AA^\prime ',if(k=2,'A^\prime B^\prime ',if(k=3,'AD',if(k=4,'BB^\prime ',if(k=5,'DD^\prime ',if(k=6,'DC^\prime ',if(k=7,'B^\prime D^\prime ',if(k=8,'A^\prime D',if(k=9,'A^\prime C^\prime ','A^\prime A')))))))))}}$
\pa Hai vectơ bằng nhau khi cùng hướng và cùng độ dài. Trong hình hộp, hai cạnh (hoặc hai đường chéo của hai mặt đối diện) song song và bằng nhau, xét đúng chiều thì $\overrightarrow{\tinh{if(k=1,'AB',if(k=2,'AD',if(k=3,'AA^\prime ',if(k=4,'BC',if(k=5,'DC',if(k=6,'BA^\prime ',if(k=7,'AC',if(k=8,'AD^\prime ',if(k=9,'DB','BB^\prime ')))))))))}}$ bằng $\overrightarrow{\tinh{if(k=1,'D^\prime C^\prime ',if(k=2,'B^\prime C^\prime ',if(k=3,'CC^\prime ',if(k=4,'A^\prime D^\prime ',if(k=5,'A^\prime B^\prime ',if(k=6,'CD^\prime ',if(k=7,'A^\prime C^\prime ',if(k=8,'BC^\prime ',if(k=9,'D^\prime B^\prime ','DD^\prime ')))))))))}}$.
\cau
\bien{a=-4..4|?<>0}
\bien{b=-4..4|?<>0}
\bien{c=-4..4|?<>0}
\bien{x=-5..5}
\bien{y=-5..5}
\bien{z=-5..5}
\bien{p=-5..5|?<>x}
\bien{q=-5..5}
\bien{r=-5..5}
\bien{h=(p-x)*(3*b-2*y-q)-(q-y)*(3*a-2*x-p)|?<>0}
Trong không gian $Oxyz$, cho tam giác $ABC$ có $A(\tinh{x};\tinh{y};\tinh{z})$, $B(\tinh{p};\tinh{q};\tinh{r})$, $C(\tinh{3*a-x-p};\tinh{3*b-y-q};\tinh{3*c-z-r})$. Tọa độ trọng tâm $G$ của tam giác $ABC$ là
\pa $G(\tinh{a};\tinh{b};\tinh{c})$
\pa $G(\tinh{3*a};\tinh{3*b};\tinh{3*c})$
\pa $G(\tinh{a};\tinh{b};\tinh{-c})$
\pa $G(\tinh{-a};\tinh{b};\tinh{c})$
\pa Tọa độ trọng tâm bằng trung bình cộng tọa độ ba đỉnh: tổng các tọa độ là $(\tinh{3*a};\tinh{3*b};\tinh{3*c})$, chia cho $3$ được $G(\tinh{a};\tinh{b};\tinh{c})$.
\cau
\bien{a=-5..5|?<>0}
\bien{b=-5..5|?<>0}
\bien{c=-5..5|?<>0}
\bien{x=-5..5|?<>0}
\bien{y=-5..5|?<>0 and b*?<>a*x}
\bien{z=-5..5|?<>0 and c*?<>a*x and c*?<>b*y}
\bien{s=a*x+b*y+c*z}
Trong không gian $Oxyz$, cho hai vectơ $\overrightarrow{u}=(\tinh{a};\tinh{b};\tinh{c})$ và $\overrightarrow{v}=(\tinh{x};\tinh{y};\tinh{z})$. Tích vô hướng $\overrightarrow{u}\cdot\overrightarrow{v}$ bằng
\pa $\tinh{s}$
\pa $\tinh{s-2*a*x}$
\pa $\tinh{s-2*b*y}$
\pa $\tinh{s-2*c*z}$
\pa $\overrightarrow{u}\cdot\overrightarrow{v}=\tinh{a}\cdot\tinh{if(x<0,'('+x+')',x)}+\tinh{if(b<0,'('+b+')',b)}\cdot\tinh{if(y<0,'('+y+')',y)}+\tinh{if(c<0,'('+c+')',c)}\cdot\tinh{if(z<0,'('+z+')',z)}=\tinh{a*x}\tinh{pHeSoSign(b*y)}\tinh{pHeSoSign(c*z)}=\tinh{s}$.
\cau
\bien{x=-5..5}
\bien{y=-5..5}
\bien{z=-5..5}
\bien{p=-5..5}
\bien{q=-5..5}
\bien{r=-5..5}
\bien{u=-5..5}
\bien{v=-5..5}
\bien{w=-5..5}
\bien{h=(p-x)*(v-y)-(q-y)*(u-x)|?<>0}
Trong không gian $Oxyz$, cho ba điểm $A(\tinh{x};\tinh{y};\tinh{z})$, $B(\tinh{p};\tinh{q};\tinh{r})$, $C(\tinh{u};\tinh{v};\tinh{w})$. Tọa độ điểm $D$ để tứ giác $ABCD$ là hình bình hành là
\pa $D(\tinh{x+u-p};\tinh{y+v-q};\tinh{z+w-r})$
\pa $D(\tinh{x+p-u};\tinh{y+q-v};\tinh{z+r-w})$
\pa $D(\tinh{p+u-x};\tinh{q+v-y};\tinh{r+w-z})$
\pa $D(\tinh{p-x-u};\tinh{q-y-v};\tinh{r-z-w})$
\pa $ABCD$ là hình bình hành khi $\overrightarrow{AD}=\overrightarrow{BC}=(\tinh{u-p};\tinh{v-q};\tinh{w-r})$, suy ra $D(\tinh{x+u-p};\tinh{y+v-q};\tinh{z+w-r})$.
\cau
\bien{(s;h)={(5,1),(150,5),(40,5),(20,5),(0,10),(10,2),(100,20),(30,10)}}
\bien{a=2..12}
\bien{b=3..14}
\bien{c=4..16}
\bien{d=3..14}
\bien{e=2..12}
\bien{m=Max(a,Max(b,Max(c,Max(d,e))))-Min(a,Min(b,Min(c,Min(d,e))))|?<>0 and ?<>h and ?<>4*h and ?<>5*h}
Cho mẫu số liệu ghép nhóm sau:<br/>$\begin{array}{|c|c|}\hline \text{Nhóm} & \text{Tần số} \\ \hline [\tinh{s+0*(h)};\tinh{s+1*(h)}) & \tinh{a} \\ \hline [\tinh{s+1*(h)};\tinh{s+2*(h)}) & \tinh{b} \\ \hline [\tinh{s+2*(h)};\tinh{s+3*(h)}) & \tinh{c} \\ \hline [\tinh{s+3*(h)};\tinh{s+4*(h)}) & \tinh{d} \\ \hline [\tinh{s+4*(h)};\tinh{s+5*(h)}) & \tinh{e} \\ \hline\end{array}$<br/>Khoảng biến thiên của mẫu số liệu trên bằng
\pa $\tinh{5*h}$
\pa $\tinh{4*h}$
\pa $\tinh{h}$
\pa $\tinh{m}$
\pa Khoảng biến thiên bằng đầu mút phải của nhóm cuối trừ đầu mút trái của nhóm đầu: $R=\tinh{s+5*h}-\tinh{s}=\tinh{5*h}$.
\cau
\bien{a=50..200}
\bien{b=5..40}
\bien{c=5..40|?<>b}
Một mẫu số liệu ghép nhóm có tứ phân vị thứ nhất, thứ hai, thứ ba lần lượt là $Q_1=\tinh{a/10}$; $Q_2=\tinh{(a+b)/10}$; $Q_3=\tinh{(a+b+c)/10}$. Khoảng tứ phân vị của mẫu số liệu đó bằng
\pa $\tinh{(b+c)/10}$
\pa $\tinh{b/10}$
\pa $\tinh{c/10}$
\pa $\tinh{(2*a+b+c)/10}$
\pa $\Delta_Q=Q_3-Q_1=\tinh{(a+b+c)/10}-\tinh{a/10}=\tinh{(b+c)/10}$.
\cau
\bien{(s;h)={(10,10),(0,20),(150,5),(40,5),(20,5)}}
\bien{a=2..12}
\bien{b=3..14}
\bien{c=4..16}
\bien{d=3..14}
\bien{e=2..12}
\bien{n=a+b+c+d+e|?>=20}
\bien{q=n/4|?<>a and ?<>a+b and ?<>a+b+c}
\bien{g=if(q<a,0,if(q<a+b,1,2))}
Cho mẫu số liệu ghép nhóm về kết quả khảo sát $\tinh{n}$ học sinh như sau:<br/>$\begin{array}{|c|c|}\hline \text{Nhóm} & \text{Số học sinh} \\ \hline [\tinh{s+0*(h)};\tinh{s+1*(h)}) & \tinh{a} \\ \hline [\tinh{s+1*(h)};\tinh{s+2*(h)}) & \tinh{b} \\ \hline [\tinh{s+2*(h)};\tinh{s+3*(h)}) & \tinh{c} \\ \hline [\tinh{s+3*(h)};\tinh{s+4*(h)}) & \tinh{d} \\ \hline [\tinh{s+4*(h)};\tinh{s+5*(h)}) & \tinh{e} \\ \hline\end{array}$<br/>Tứ phân vị thứ nhất của mẫu số liệu trên thuộc nhóm nào?
\pa $[\tinh{s+((g)%5)*h};\tinh{s+((g)%5+1)*h})$
\pa $[\tinh{s+((g+1)%5)*h};\tinh{s+((g+1)%5+1)*h})$
\pa $[\tinh{s+((g+2)%5)*h};\tinh{s+((g+2)%5+1)*h})$
\pa $[\tinh{s+((g+3)%5)*h};\tinh{s+((g+3)%5+1)*h})$
\pa Cỡ mẫu $n=\tinh{n}$ nên $\dfrac{n}{4}=\tinh{q}$. Tần số tích lũy của các nhóm lần lượt là $\tinh{a};\tinh{a+b};\tinh{a+b+c};\tinh{a+b+c+d};\tinh{n}$.<br/>Nhóm đầu tiên có tần số tích lũy lớn hơn $\tinh{q}$ là $[\tinh{s+((g)%5)*h};\tinh{s+((g)%5+1)*h})$ nên $Q_1$ thuộc nhóm này.
\cau
\bien{(s;h)={(10,10),(0,20),(150,5),(40,4),(20,5)}}
\bien{a=2..12}
\bien{b=3..14}
\bien{c=4..16}
\bien{d=3..14}
\bien{e=2..12}
\bien{n=a+b+c+d+e|?%4=0}
\bien{q=n/4|?>a and ?<a+b}
\bien{v=s+h+(q-a)/b*h|Abs(?*100-Round(?*100,0))<0.000001}
\bien{k=0|Abs(v-(s+h*1.5))>0.02 and Abs(v-(s+h+(q-a)/b))>0.02}
Cho mẫu số liệu ghép nhóm sau:<br/>$\begin{array}{|c|c|}\hline \text{Nhóm} & \text{Tần số} \\ \hline [\tinh{s+0*(h)};\tinh{s+1*(h)}) & \tinh{a} \\ \hline [\tinh{s+1*(h)};\tinh{s+2*(h)}) & \tinh{b} \\ \hline [\tinh{s+2*(h)};\tinh{s+3*(h)}) & \tinh{c} \\ \hline [\tinh{s+3*(h)};\tinh{s+4*(h)}) & \tinh{d} \\ \hline [\tinh{s+4*(h)};\tinh{s+5*(h)}) & \tinh{e} \\ \hline\end{array}$<br/>Tứ phân vị thứ nhất của mẫu số liệu trên bằng
\pa $\tinh{pRound(v,2)}$
\pa $\tinh{pRound(s+h+q/b*h,2)}$
\pa $\tinh{pRound(s+h+(q-a)/b,2)}$
\pa $\tinh{pRound(s+1.5*h,2)}$
\pa $n=\tinh{n}$, $\dfrac{n}{4}=\tinh{q}$. Tần số tích lũy hai nhóm đầu là $\tinh{a}$ và $\tinh{a+b}$ nên $Q_1$ thuộc nhóm $[\tinh{s+h};\tinh{s+2*h})$.<br/>$Q_1=\tinh{s+h}+\dfrac{\tinh{q}-\tinh{a}}{\tinh{b}}\cdot\tinh{h}=\tinh{pRound(v,2)}$.
\cau
\bien{(s;h)={(10,10),(0,20),(150,5),(40,4),(20,5)}}
\bien{a=2..12}
\bien{b=3..14}
\bien{c=4..16}
\bien{d=3..14}
\bien{e=2..12}
\bien{n=a+b+c+d+e|?%4=0}
\bien{q=3*n/4|?>a+b+c and ?<a+b+c+d}
\bien{v=s+3*h+(q-a-b-c)/d*h|Abs(?*100-Round(?*100,0))<0.000001}
\bien{k=0|Abs(v-(s+h*3.5))>0.02 and Abs(v-(s+3*h+(q-a-b-c)/d))>0.02}
Cho mẫu số liệu ghép nhóm sau:<br/>$\begin{array}{|c|c|}\hline \text{Nhóm} & \text{Tần số} \\ \hline [\tinh{s+0*(h)};\tinh{s+1*(h)}) & \tinh{a} \\ \hline [\tinh{s+1*(h)};\tinh{s+2*(h)}) & \tinh{b} \\ \hline [\tinh{s+2*(h)};\tinh{s+3*(h)}) & \tinh{c} \\ \hline [\tinh{s+3*(h)};\tinh{s+4*(h)}) & \tinh{d} \\ \hline [\tinh{s+4*(h)};\tinh{s+5*(h)}) & \tinh{e} \\ \hline\end{array}$<br/>Tứ phân vị thứ ba của mẫu số liệu trên bằng
\pa $\tinh{pRound(v,2)}$
\pa $\tinh{pRound(s+3*h+q/d*h,2)}$
\pa $\tinh{pRound(s+3*h+(q-a-b-c)/d,2)}$
\pa $\tinh{pRound(s+3.5*h,2)}$
\pa $n=\tinh{n}$, $\dfrac{3n}{4}=\tinh{q}$. Tần số tích lũy ba nhóm đầu là $\tinh{a+b+c}$, bốn nhóm đầu là $\tinh{a+b+c+d}$ nên $Q_3$ thuộc nhóm $[\tinh{s+3*h};\tinh{s+4*h})$.<br/>$Q_3=\tinh{s+3*h}+\dfrac{\tinh{q}-\tinh{a+b+c}}{\tinh{d}}\cdot\tinh{h}=\tinh{pRound(v,2)}$.
\cau
\bien{a=3..8}
\bien{b=6..14}
\bien{c=6..14}
\bien{d=2..7}
\bien{e=1..5}
\bien{n=a+b+c+d+e|?=30}
\bien{x=100+(n/4-a)/b*50|n/4>a and n/4<a+b}
\bien{y=150+(3*n/4-a-b)/c*50|3*n/4>a+b and 3*n/4<a+b+c}
\bien{v=y-x|Abs(?*1000-Round(?*1000,0))>0.02 or Abs(?*100-Round(?*100,0))<0.000001}
Một bác tài thống kê độ dài quãng đường (đơn vị: km) đã lái xe mỗi ngày trong $\tinh{n}$ ngày ở bảng sau:<br/>$\begin{array}{|c|c|}\hline \text{Độ dài (km)} & \text{Số ngày} \\ \hline [\tinh{50+0*(50)};\tinh{50+1*(50)}) & \tinh{a} \\ \hline [\tinh{50+1*(50)};\tinh{50+2*(50)}) & \tinh{b} \\ \hline [\tinh{50+2*(50)};\tinh{50+3*(50)}) & \tinh{c} \\ \hline [\tinh{50+3*(50)};\tinh{50+4*(50)}) & \tinh{d} \\ \hline [\tinh{50+4*(50)};\tinh{50+5*(50)}) & \tinh{e} \\ \hline\end{array}$<br/>Khoảng tứ phân vị của mẫu số liệu trên (làm tròn đến hàng phần trăm) là
\pa $\tinh{pRound(v,2)}$
\pa $250$
\pa $\tinh{pRound(x,2)}$
\pa $\tinh{pRound((x+y)/2,2)}$
\pa $\dfrac{n}{4}=\tinh{n/4}$ nên $Q_1$ thuộc nhóm $[100;150)$: $Q_1=100+\dfrac{\tinh{n/4}-\tinh{a}}{\tinh{b}}\cdot 50\tinh{if(Abs(x*100-Round(x*100,0))<0.000001,'=','\approx ')}\tinh{pRound(x,2)}$.<br/>$\dfrac{3n}{4}=\tinh{3*n/4}$ nên $Q_3$ thuộc nhóm $[150;200)$: $Q_3=150+\dfrac{\tinh{3*n/4}-\tinh{a+b}}{\tinh{c}}\cdot 50\tinh{if(Abs(y*100-Round(y*100,0))<0.000001,'=','\approx ')}\tinh{pRound(y,2)}$.<br/>$\Delta_Q=Q_3-Q_1\approx\tinh{pRound(v,2)}$ (tính với $Q_1$, $Q_3$ chưa làm tròn).
\cau
\bien{d=2..6}
\bien{a=3*d+2..3*d+30}
\bien{e=1..4}
\bien{f=1..3}
Một mẫu số liệu ghép nhóm có $Q_1=\tinh{a}$ và $Q_3=\tinh{a+2*d}$. Giá trị nào sau đây là giá trị ngoại lệ của mẫu số liệu?
\pa $\tinh{a+5*d+e}$
\pa $\tinh{a+5*d-f}$
\pa $\tinh{a-3*d+f}$
\pa $\tinh{a+d}$
\pa $\Delta_Q=\tinh{a+2*d}-\tinh{a}=\tinh{2*d}$.<br/>Giá trị ngoại lệ lớn hơn $Q_3+1{,}5\Delta_Q=\tinh{a+5*d}$ hoặc nhỏ hơn $Q_1-1{,}5\Delta_Q=\tinh{a-3*d}$.<br/>Trong bốn giá trị chỉ có $\tinh{a+5*d+e}$ thỏa mãn.
\cau
\bien{(s;h)={(0,2),(5,1),(10,4),(20,5),(150,5),(40,10)}}
\bien{a=2..12}
\bien{b=3..14}
\bien{c=4..16}
\bien{d=3..14}
\bien{e=2..12}
\bien{n=a+b+c+d+e|?=20 or ?=40 or ?=50}
\bien{m=(b+2*c+3*d+4*e)/n|?<>2}
\bien{v=s+h/2+m*h|Abs(?*100-Round(?*100,0))<0.000001}
Cho mẫu số liệu ghép nhóm sau:<br/>$\begin{array}{|c|c|}\hline \text{Nhóm} & \text{Tần số} \\ \hline [\tinh{s+0*(h)};\tinh{s+1*(h)}) & \tinh{a} \\ \hline [\tinh{s+1*(h)};\tinh{s+2*(h)}) & \tinh{b} \\ \hline [\tinh{s+2*(h)};\tinh{s+3*(h)}) & \tinh{c} \\ \hline [\tinh{s+3*(h)};\tinh{s+4*(h)}) & \tinh{d} \\ \hline [\tinh{s+4*(h)};\tinh{s+5*(h)}) & \tinh{e} \\ \hline\end{array}$<br/>Số trung bình của mẫu số liệu trên bằng
\pa $\tinh{pRound(v,2)}$
\pa $\tinh{pRound(v-h/2,2)}$
\pa $\tinh{pRound(v+h/2,2)}$
\pa $\tinh{pRound(s+2.5*h,2)}$
\pa Giá trị đại diện của các nhóm: $\tinh{s+h/2};\tinh{s+1.5*h};\tinh{s+2.5*h};\tinh{s+3.5*h};\tinh{s+4.5*h}$; cỡ mẫu $n=\tinh{n}$.<br/>$\overline{x}=\dfrac{\tinh{a}\cdot\tinh{s+h/2}+\tinh{b}\cdot\tinh{s+1.5*h}+\tinh{c}\cdot\tinh{s+2.5*h}+\tinh{d}\cdot\tinh{s+3.5*h}+\tinh{e}\cdot\tinh{s+4.5*h}}{\tinh{n}}=\tinh{pRound(v,2)}$.
\cau
\bien{k=11..38|?<>20}
Một mẫu số liệu ghép nhóm có phương sai bằng $\tinh{k*k/100}$. Độ lệch chuẩn của mẫu số liệu đó bằng
\pa $\tinh{k/10}$
\pa $\tinh{k*k/200}$
\pa $\tinh{k*k/100}$
\pa $\tinh{2*k/10}$
\pa Độ lệch chuẩn là căn bậc hai số học của phương sai: $s=\sqrt{\tinh{k*k/100}}=\tinh{k/10}$.
\cau
\bien{a=2..12}
\bien{b=3..14}
\bien{c=4..16}
\bien{d=3..14}
\bien{e=2..12}
\bien{n=a+b+c+d+e|?>=25}
\bien{m=(b+2*c+3*d+4*e)/n}
\bien{v=(b+4*c+9*d+16*e)/n-m^2}
\bien{r=Sqrt(v)|Abs(?*1000-Round(?*1000,0))>0.02 and Abs(?-v)>0.05 and Abs(2*?-v)>0.05}
\bien{k=0|Abs(v*1000-Round(v*1000,0))>0.02 and Abs(m*1000-Round(m*1000,0))>0.02}
Điểm trung bình môn Toán của $\tinh{n}$ học sinh được ghi lại ở bảng sau:<br/>$\begin{array}{|c|c|}\hline \text{Nhóm điểm} & \text{Số học sinh} \\ \hline [5;6) & \tinh{a} \\ \hline [6;7) & \tinh{b} \\ \hline [7;8) & \tinh{c} \\ \hline [8;9) & \tinh{d} \\ \hline [9;10) & \tinh{e} \\ \hline\end{array}$<br/>Độ lệch chuẩn của mẫu số liệu trên (làm tròn đến hàng phần trăm) là
\pa $\tinh{pRoundFix(r,2)}$
\pa $\tinh{pRoundFix(v,2)}$
\pa $\tinh{pRoundFix(m+5.5,2)}$
\pa $\tinh{pRoundFix(2*r,2)}$
\pa Giá trị đại diện: $5{,}5;6{,}5;7{,}5;8{,}5;9{,}5$. Số trung bình $\overline{x}\approx\tinh{pRound(m+5.5,4)}$.<br/>Phương sai $s^2=\dfrac{\tinh{a}\cdot5{,}5^2+\tinh{b}\cdot6{,}5^2+\tinh{c}\cdot7{,}5^2+\tinh{d}\cdot8{,}5^2+\tinh{e}\cdot9{,}5^2}{\tinh{n}}-\overline{x}^2\approx\tinh{pRound(v,4)}$.<br/>Độ lệch chuẩn $s=\sqrt{s^2}\approx\tinh{pRoundFix(r,2)}$.
\cau
\bien{m=105..190}
\bien{u=3..15}
\bien{k=0..3}
Bốn dây chuyền I, II, III, IV cùng đóng gói một loại sản phẩm, khối lượng trung bình các gói bằng nhau. Độ lệch chuẩn của khối lượng gói (đơn vị: gam) lần lượt là $\tinh{(m+((k+0)%4)*u+if((k+0)%4=3,1,0))/100}$; $\tinh{(m+((k+1)%4)*u+if((k+1)%4=3,1,0))/100}$; $\tinh{(m+((k+2)%4)*u+if((k+2)%4=3,1,0))/100}$; $\tinh{(m+((k+3)%4)*u+if((k+3)%4=3,1,0))/100}$. Dây chuyền nào đóng gói đều nhất?
\pa Dây chuyền $\text{\tinh{if((4-k)%4=0,'I',if((4-k)%4=1,'II',if((4-k)%4=2,'III','IV')))}}$
\pa Dây chuyền $\text{\tinh{if((5-k)%4=0,'I',if((5-k)%4=1,'II',if((5-k)%4=2,'III','IV')))}}$
\pa Dây chuyền $\text{\tinh{if((6-k)%4=0,'I',if((6-k)%4=1,'II',if((6-k)%4=2,'III','IV')))}}$
\pa Dây chuyền $\text{\tinh{if((7-k)%4=0,'I',if((7-k)%4=1,'II',if((7-k)%4=2,'III','IV')))}}$
\pa Khi số trung bình bằng nhau, độ lệch chuẩn càng nhỏ thì các gói càng đều nhau. Độ lệch chuẩn nhỏ nhất là $\tinh{m/100}$, của dây chuyền $\text{\tinh{if(k=0,'I',if(k=3,'II',if(k=2,'III','IV')))}}$.
\cau
\bien{a=1..3}
\bien{b=1..3}
\bien{c=4..7}
\bien{d=11..16}
\bien{e=30-a-b-c-d|?>=2 and ?<=9}
\bien{x=25+(7.5-a-b)/c*5|a+b<7.5 and a+b+c>7.5}
\bien{y=30+(22.5-a-b-c)/d*5|a+b+c<22.5 and a+b+c+d>22.5}
\bien{l=x-1.5*(y-x)|?>15.3}
\bien{k=0|Abs(x*1000-Round(x*1000,0))>0.02 or Abs(x*100-Round(x*100,0))<0.000001}
Thời gian tập thể dục buổi sáng (đơn vị: phút) của bạn Chi trong $30$ ngày được cho ở bảng sau. Biết có một ngày bạn Chi chỉ tập $15$ phút.<br/>$\begin{array}{|c|c|}\hline \text{Thời gian} & \text{Số ngày} \\ \hline [15;20) & \tinh{a} \\ \hline [20;25) & \tinh{b} \\ \hline [25;30) & \tinh{c} \\ \hline [30;35) & \tinh{d} \\ \hline [35;40) & \tinh{e} \\ \hline\end{array}$
\pa Đ@Khoảng biến thiên của mẫu số liệu ghép nhóm là $25$ phút.@Đúng. $R=40-15=25$.
\pathay S@Khoảng biến thiên của mẫu số liệu ghép nhóm là $20$ phút.@Sai. $R=40-15=25$.
\pa Đ@Giá trị đại diện của nhóm $[25;30)$ là $27{,}5$.@Đúng. $\dfrac{25+30}{2}=27{,}5$.
\pathay S@Giá trị đại diện của nhóm $[25;30)$ là $27$.@Sai. Giá trị đại diện là $\dfrac{25+30}{2}=27{,}5$.
\pa Đ@Tứ phân vị thứ nhất (làm tròn đến hàng phần trăm) là $Q_1=\tinh{pRound(x,2)}$.@Đúng. $Q_1=25+\dfrac{7{,}5-\tinh{a+b}}{\tinh{c}}\cdot5=\tinh{pRound(x,2)}$ (đã làm tròn nếu cần).
\pathay S@Tứ phân vị thứ nhất (làm tròn đến hàng phần trăm) là $Q_1=30$.@Sai. $Q_1=25+\dfrac{7{,}5-\tinh{a+b}}{\tinh{c}}\cdot5$, làm tròn được $\tinh{pRound(x,2)}$.
\pa Đ@Giá trị $15$ phút là giá trị ngoại lệ của mẫu số liệu.@Đúng. $Q_3=30+\dfrac{22{,}5-\tinh{a+b+c}}{\tinh{d}}\cdot5\tinh{if(Abs(y*100-Round(y*100,0))<0.000001,'=','\approx ')}\tinh{pRound(y,2)}$; $Q_1-1{,}5\Delta_Q\approx\tinh{pRound(l,2)}\gt 15$.
\pathay S@Giá trị $15$ phút không phải là giá trị ngoại lệ của mẫu số liệu.@Sai. $Q_3=30+\dfrac{22{,}5-\tinh{a+b+c}}{\tinh{d}}\cdot5\tinh{if(Abs(y*100-Round(y*100,0))<0.000001,'=','\approx ')}\tinh{pRound(y,2)}$; $Q_1-1{,}5\Delta_Q\approx\tinh{pRound(l,2)}\gt 15$ nên $15$ là giá trị ngoại lệ.
\pa
\cau
\bien{a=1..5}
\bien{b=5..12}
\bien{c=4..10}
\bien{d=3..9}
\bien{e=25-a-b-c-d|?>=1 and ?<=5}
\bien{f=1..6}
\bien{g=3..9}
\bien{h=3..10}
\bien{i=3..9}
\bien{j=25-f-g-h-i|?>=1 and ?<=6}
\bien{x=(b+2*c+3*d+4*e)/25}
\bien{y=(g+2*h+3*i+4*j)/25}
\bien{v=0.04*((b+4*c+9*d+16*e)/25-x^2)}
\bien{w=0.04*((g+4*h+9*i+16*j)/25-y^2)|Abs(?-v)>0.006}
\bien{m=10.1+0.2*x}
\bien{p=10.2+(6.25-a)/b*0.2|a<6.25 and a+b>6.25}
\bien{q=10.6+(18.75-a-b-c)/d*0.2|a+b+c<18.75 and a+b+c+d>18.75}
\bien{r=q-p|Abs(?*100-Floor(?*100)-0.5)>0.01}
Thời gian chạy cự li $100$ m (đơn vị: giây) trong $25$ lần tập của hai vận động viên A và B được cho ở bảng sau:<br/>$\begin{array}{|c|c|c|}\hline \text{Thời gian} & \text{A} & \text{B} \\ \hline [10{,}0;10{,}2) & \tinh{a} & \tinh{f} \\ \hline [10{,}2;10{,}4) & \tinh{b} & \tinh{g} \\ \hline [10{,}4;10{,}6) & \tinh{c} & \tinh{h} \\ \hline [10{,}6;10{,}8) & \tinh{d} & \tinh{i} \\ \hline [10{,}8;11{,}0) & \tinh{e} & \tinh{j} \\ \hline\end{array}$
\pa Đ@Hai mẫu số liệu ghép nhóm của A và B có cùng khoảng biến thiên là $1$ giây.@Đúng. Cả hai đều có $R=11-10=1$.
\pathay S@Hai mẫu số liệu ghép nhóm của A và B có cùng khoảng biến thiên là $0{,}8$ giây.@Sai. Cả hai đều có $R=11-10=1$.
\pa Đ@Thời gian chạy trung bình của A (làm tròn đến hàng phần trăm) là $\tinh{pRoundFix(m,2)}$ giây.@Đúng. $\overline{x}_A=\dfrac{\tinh{a}\cdot10{,}1+\tinh{b}\cdot10{,}3+\tinh{c}\cdot10{,}5+\tinh{d}\cdot10{,}7+\tinh{e}\cdot10{,}9}{25}=\tinh{pRound(m,3)}$.
\pathay S@Thời gian chạy trung bình của A (làm tròn đến hàng phần trăm) là $\tinh{pRoundFix(m+0.1,2)}$ giây.@Sai. $\overline{x}_A=\dfrac{\tinh{a}\cdot10{,}1+\tinh{b}\cdot10{,}3+\tinh{c}\cdot10{,}5+\tinh{d}\cdot10{,}7+\tinh{e}\cdot10{,}9}{25}=\tinh{pRound(m,3)}$.
\pa Đ@Khoảng tứ phân vị của A (làm tròn đến hàng phần trăm) là $\tinh{pRoundFix(r,2)}$ giây.@Đúng. $Q_1=10{,}2+\dfrac{6{,}25-\tinh{a}}{\tinh{b}}\cdot0{,}2$; $Q_3=10{,}6+\dfrac{18{,}75-\tinh{a+b+c}}{\tinh{d}}\cdot0{,}2$; $\Delta_Q\approx\tinh{pRoundFix(r,2)}$.
\pathay S@Khoảng tứ phân vị của A (làm tròn đến hàng phần trăm) là $\tinh{pRoundFix(r+0.05,2)}$ giây.@Sai. $Q_1=10{,}2+\dfrac{6{,}25-\tinh{a}}{\tinh{b}}\cdot0{,}2$; $Q_3=10{,}6+\dfrac{18{,}75-\tinh{a+b+c}}{\tinh{d}}\cdot0{,}2$; $\Delta_Q\approx\tinh{pRoundFix(r,2)}$.
\pa Đ@Xét theo độ lệch chuẩn, vận động viên \tinh{if(v<w,'A','B')} có thành tích ổn định hơn.@Đúng. $s_A\approx\tinh{pRoundFix(Sqrt(v),3)}$; $s_B\approx\tinh{pRoundFix(Sqrt(w),3)}$, độ lệch chuẩn nhỏ hơn thì ổn định hơn.
\pathay S@Xét theo độ lệch chuẩn, vận động viên \tinh{if(v<w,'B','A')} có thành tích ổn định hơn.@Sai. $s_A\approx\tinh{pRoundFix(Sqrt(v),3)}$; $s_B\approx\tinh{pRoundFix(Sqrt(w),3)}$, độ lệch chuẩn nhỏ hơn thì ổn định hơn.
\pa
\cau
\bien{a=4..12}
\bien{b=6..16}
\bien{c=8..20}
\bien{d=5..14}
\bien{e=2..9}
\bien{n=a+b+c+d+e|?>=36 and ?<=60}
\bien{m=(b+2*c+3*d+4*e)/n}
\bien{v=4*((b+4*c+9*d+16*e)/n-m^2)|Abs(?*10-Floor(?*10)-0.5)>0.01}
Khảo sát thời gian tự học trong một tuần (đơn vị: giờ) của $\tinh{n}$ học sinh lớp 12, ta được bảng sau:<br/>$\begin{array}{|c|c|}\hline \text{Thời gian} & \text{Số học sinh} \\ \hline [12{,}5;14{,}5) & \tinh{a} \\ \hline [14{,}5;16{,}5) & \tinh{b} \\ \hline [16{,}5;18{,}5) & \tinh{c} \\ \hline [18{,}5;20{,}5) & \tinh{d} \\ \hline [20{,}5;22{,}5) & \tinh{e} \\ \hline\end{array}$<br/>Tính phương sai của mẫu số liệu ghép nhóm trên (làm tròn kết quả đến hàng phần mười).
\pa $\tinh{pRound(v,1)}$
\pa
\pa
\pa
\pa Giá trị đại diện: $13{,}5;15{,}5;17{,}5;19{,}5;21{,}5$. Số trung bình $\overline{x}\approx\tinh{pRound(13.5+2*m,4)}$.<br/>$s^2=\dfrac{\tinh{a}\cdot13{,}5^2+\tinh{b}\cdot15{,}5^2+\tinh{c}\cdot17{,}5^2+\tinh{d}\cdot19{,}5^2+\tinh{e}\cdot21{,}5^2}{\tinh{n}}-\overline{x}^2\approx\tinh{pRound(v,1)}$.
\cau
\bien{a=2..9}
\bien{b=3..12}
\bien{c=4..14}
\bien{d=2..10}
\bien{n=a+b+c+d|?>=16 and ?<=36}
\bien{m=(b+2*c+3*d)/n}
\bien{v=0.04*((b+4*c+9*d)/n-m^2)}
\bien{r=Sqrt(v)|Abs(?*100-Floor(?*100)-0.5)>0.01}
Thời gian sử dụng liên tục từ lúc sạc đầy đến khi hết pin (đơn vị: giờ) của $\tinh{n}$ máy tính cùng loại được thống kê ở bảng sau:<br/>$\begin{array}{|c|c|}\hline \text{Thời gian} & \text{Số máy} \\ \hline [7{,}2;7{,}4) & \tinh{a} \\ \hline [7{,}4;7{,}6) & \tinh{b} \\ \hline [7{,}6;7{,}8) & \tinh{c} \\ \hline [7{,}8;8{,}0) & \tinh{d} \\ \hline\end{array}$<br/>Tính độ lệch chuẩn của mẫu số liệu ghép nhóm trên (làm tròn kết quả đến hàng phần trăm).
\pa $\tinh{pRound(r,2)}$
\pa
\pa
\pa
\pa Giá trị đại diện: $7{,}3;7{,}5;7{,}7;7{,}9$. Số trung bình $\overline{x}\approx\tinh{pRound(7.3+0.2*m,4)}$.<br/>$s^2=\dfrac{\tinh{a}\cdot7{,}3^2+\tinh{b}\cdot7{,}5^2+\tinh{c}\cdot7{,}7^2+\tinh{d}\cdot7{,}9^2}{\tinh{n}}-\overline{x}^2\approx\tinh{pRound(v,4)}$.<br/>$s=\sqrt{s^2}\approx\tinh{pRound(r,2)}$.
\cau
\bien{a=2..7}
\bien{b=4..12}
\bien{c=4..12}
\bien{d=4..12}
\bien{e=1..6}
\bien{n=a+b+c+d+e|?>=20 and ?<=40}
\bien{x=25+(n/4-a)/b*5|n/4>a and n/4<a+b}
\bien{y=35+(3*n/4-a-b-c)/d*5|3*n/4>a+b+c and 3*n/4<a+b+c+d}
\bien{v=y-x|Abs(?*10-Floor(?*10)-0.5)>0.01}
Thời gian tập đàn mỗi ngày (đơn vị: phút) của bạn Thu trong $\tinh{n}$ ngày được thống kê ở bảng sau:<br/>$\begin{array}{|c|c|}\hline \text{Thời gian} & \text{Số ngày} \\ \hline [20;25) & \tinh{a} \\ \hline [25;30) & \tinh{b} \\ \hline [30;35) & \tinh{c} \\ \hline [35;40) & \tinh{d} \\ \hline [40;45) & \tinh{e} \\ \hline\end{array}$<br/>Tính khoảng tứ phân vị của mẫu số liệu ghép nhóm trên (làm tròn kết quả đến hàng phần mười).
\pa $\tinh{pRound(v,1)}$
\pa
\pa
\pa
\pa $\dfrac{n}{4}=\tinh{n/4}$ nên $Q_1=25+\dfrac{\tinh{n/4}-\tinh{a}}{\tinh{b}}\cdot5\tinh{if(Abs(x*1000-Round(x*1000,0))<0.000001,'=','\approx ')}\tinh{pRound(x,3)}$.<br/>$\dfrac{3n}{4}=\tinh{3*n/4}$ nên $Q_3=35+\dfrac{\tinh{3*n/4}-\tinh{a+b+c}}{\tinh{d}}\cdot5\tinh{if(Abs(y*1000-Round(y*1000,0))<0.000001,'=','\approx ')}\tinh{pRound(y,3)}$.<br/>$\Delta_Q=Q_3-Q_1\approx\tinh{pRound(v,1)}$.
\cau
\bien{a=1..6}
\bien{b=-9..9|?<>0}
Họ tất cả các nguyên hàm của hàm số $f(x)=\tinh{2*a}x\tinh{pHeSoSign(b)}$ là
\pa $\tinh{pHeSoX(a,'x^2')}\tinh{pHeSoXSign(b,'x')}+C$
\pa $\tinh{2*a}x^2\tinh{pHeSoXSign(b,'x')}+C$
\pa $\tinh{pHeSoX(a,'x^2')}+C$
\pa $\tinh{2*a}+C$
\pa $\displaystyle\int(\tinh{2*a}x\tinh{pHeSoSign(b)})\,dx=\tinh{2*a}\cdot\dfrac{x^2}{2}\tinh{pHeSoXSign(b,'x')}+C=\tinh{pHeSoX(a,'x^2')}\tinh{pHeSoXSign(b,'x')}+C$.
\cau
\bien{a=1..5}
\bien{b=-9..9|?<>0}
Họ tất cả các nguyên hàm của hàm số $f(x)=\tinh{pHeSoX(a,'\cos x')}\tinh{pHeSoSign(b)}$ là
\pa $\tinh{pHeSoX(a,'\sin x')}\tinh{pHeSoXSign(b,'x')}+C$
\pa $\tinh{pHeSoX(-a,'\sin x')}\tinh{pHeSoXSign(b,'x')}+C$
\pa $\tinh{pHeSoX(a,'\sin x')}+C$
\pa $\tinh{pHeSoX(-a,'\sin x')}+C$
\pa Vì $(\sin x)'=\cos x$ nên $\displaystyle\int f(x)\,dx=\tinh{pHeSoX(a,'\sin x')}\tinh{pHeSoXSign(b,'x')}+C$.
\cau
\bien{a=2..9}
\bien{b=-9..9|?<>0}
Họ tất cả các nguyên hàm của hàm số $f(x)=\dfrac{\tinh{a}}{x}\tinh{pHeSoSign(b)}$ (với $x\ne 0$) là
\pa $\tinh{a}\ln|x|\tinh{pHeSoXSign(b,'x')}+C$
\pa $-\dfrac{\tinh{a}}{x^2}\tinh{pHeSoXSign(b,'x')}+C$
\pa $\tinh{a}\ln|x|+C$
\pa $-\dfrac{\tinh{a}}{x^2}+C$
\pa $\displaystyle\int\dfrac{1}{x}\,dx=\ln|x|+C$ nên $\displaystyle\int f(x)\,dx=\tinh{a}\ln|x|\tinh{pHeSoXSign(b,'x')}+C$.
\cau
\bien{a=2..30}
Họ tất cả các nguyên hàm của hàm số $f(x)=\tinh{a}^x$ là
\pa $\dfrac{\tinh{a}^x}{\ln\tinh{a}}+C$
\pa $\tinh{a}^x\ln\tinh{a}+C$
\pa $\tinh{a}^x+C$
\pa $\dfrac{\tinh{a}^{x+1}}{x+1}+C$
\pa Áp dụng công thức $\displaystyle\int a^x\,dx=\dfrac{a^x}{\ln a}+C$ với $a=\tinh{a}$.
\cau
\bien{p=0..2}
\bien{q=p+1..p+3}
\bien{a=1..4}
\bien{n=(q+a)^3-(p+a)^3}
\bien{m=(q+a)^2-(p+a)^2|3*?<>n and 9*?<>n and ?<>n}
Tích phân $\displaystyle\int_{\tinh{p}}^{\tinh{q}}(x+\tinh{a})^2\,dx$ bằng
\pa $\tinh{pPhanSo(n,3)}$
\pa $\tinh{n}$
\pa $\tinh{pPhanSo(n,9)}$
\pa $\tinh{m}$
\pa $\displaystyle\int_{\tinh{p}}^{\tinh{q}}(x+\tinh{a})^2\,dx=\left.\dfrac{(x+\tinh{a})^3}{3}\right|_{\tinh{p}}^{\tinh{q}}=\dfrac{\tinh{(q+a)^3}-\tinh{(p+a)^3}}{3}=\tinh{pPhanSo(n,3)}$.
\cau
\bien{r=1..4}
\bien{h=1..r}
\bien{a=1..3*r-1}
\bien{n=3*r*h^2-2*h^3}
Diện tích hình phẳng giới hạn bởi hai đồ thị hàm số $y=x^2\tinh{pHeSoXSign(-a,'x')}$, $y=-2x^2\tinh{pHeSoXSign(3*r-a,'x')}$ và hai đường thẳng $x=0$, $x=\tinh{h}$ bằng
\pa $\tinh{pPhanSo(n,2)}$
\pa $\tinh{n}$
\pa $\tinh{pPhanSo(n,4)}$
\pa $\tinh{pPhanSo(n,6)}$
\pa $(x^2\tinh{pHeSoXSign(-a,'x')})-(-2x^2\tinh{pHeSoXSign(3*r-a,'x')})=3x^2-\tinh{3*r}x=3x(x\tinh{pHeSoSign(-r)})\le 0$ trên $[0;\tinh{h}]$.<br/>$S=\displaystyle\int_0^{\tinh{h}}(\tinh{3*r}x-3x^2)\,dx=\left.\left(\dfrac{\tinh{3*r}x^2}{2}-x^3\right)\right|_0^{\tinh{h}}=\tinh{pPhanSo(n,2)}$.
\cau
\bien{r=2..7}
\bien{b=1..r-1}
\bien{n=3*r^2*b-b^3}
Cho một vật thể giới hạn bởi hai mặt phẳng $x=0$ và $x=\tinh{b}$. Mặt phẳng tùy ý vuông góc với trục $Ox$ tại điểm có hoành độ $x$ $(0\le x\le\tinh{b})$ cắt vật thể theo mặt cắt là một hình vuông có cạnh bằng $\sqrt{\tinh{r^2}-x^2}$. Thể tích của vật thể đó bằng
\pa $\tinh{pPhanSo(n,3)}$
\pa $\tinh{pPhanSo(n,3)}\pi$
\pa $\tinh{r^2*b-b^3}$
\pa $\tinh{pPhanSo(3*r^2*b+b^3,3)}$
\pa Diện tích mặt cắt $S(x)=\tinh{r^2}-x^2$.<br/>$V=\displaystyle\int_0^{\tinh{b}}(\tinh{r^2}-x^2)\,dx=\left.\left(\tinh{r^2}x-\dfrac{x^3}{3}\right)\right|_0^{\tinh{b}}=\tinh{pPhanSo(n,3)}$.
\cau
\bien{p=1..4}
\bien{a=2*p}
\bien{c=-6..6|?<>0 and ?<>a}
\bien{k=1..4}
Biết hàm số $f(x)$ thỏa mãn $f'(x)=2x+\tinh{a}$ với mọi $x\in\mathbb{R}$ và đồ thị hàm số $y=f(x)$ đi qua điểm $M(0;\tinh{c})$.
\pa S@$f(x)=2x^2+\tinh{a}x\tinh{pHeSoSign(c)}$.@Sai. $f(x)=x^2+\tinh{a}x+C$ và $f(0)=\tinh{c}$ nên $f(x)=x^2+\tinh{a}x\tinh{pHeSoSign(c)}$.
\pathay Đ@$f(x)=x^2+\tinh{a}x\tinh{pHeSoSign(c)}$.@Đúng. $f(x)=x^2+\tinh{a}x+C$ và $f(0)=C=\tinh{c}$.
\pa Đ@Tiếp tuyến của đồ thị hàm số tại $M$ có phương trình $y=\tinh{a}x\tinh{pHeSoSign(c)}$.@Đúng. Hệ số góc là $f'(0)=\tinh{a}$, tiếp tuyến đi qua $M(0;\tinh{c})$.
\pathay S@Tiếp tuyến của đồ thị hàm số tại $M$ có phương trình $y=\tinh{pHeSoX(c,'x')}+\tinh{a}$.@Sai. Hệ số góc là $f'(0)=\tinh{a}$ nên tiếp tuyến là $y=\tinh{a}x\tinh{pHeSoSign(c)}$.
\pa Đ@$f(\tinh{k})=\tinh{k^2+a*k+c}$.@Đúng. $f(\tinh{k})=\tinh{k}^2+\tinh{a}\cdot\tinh{k}\tinh{pHeSoSign(c)}=\tinh{k^2+a*k+c}$.
\pathay S@$f(\tinh{k})=\tinh{k^2+a*k}$.@Sai. $f(\tinh{k})=\tinh{k}^2+\tinh{a}\cdot\tinh{k}\tinh{pHeSoSign(c)}=\tinh{k^2+a*k+c}$.
\pa S@$\displaystyle\int f(x)\,dx=\dfrac{x^3}{3}+\tinh{a}x^2\tinh{pHeSoXSign(c,'x')}+C$.@Sai. $\displaystyle\int f(x)\,dx=\dfrac{x^3}{3}\tinh{pHeSoXSign(p,'x^2')}\tinh{pHeSoXSign(c,'x')}+C$.
\pathay Đ@$\displaystyle\int f(x)\,dx=\dfrac{x^3}{3}\tinh{pHeSoXSign(p,'x^2')}\tinh{pHeSoXSign(c,'x')}+C$.@Đúng, lấy nguyên hàm từng hạng tử của $f(x)=x^2+\tinh{a}x\tinh{pHeSoSign(c)}$.
\pa
\cau
\bien{a=2..8}
\bien{t=2..8|(a*?)%2=0}
\bien{v=a*t|?>=10 and ?<=30}
Một ô tô đang chạy với vận tốc $\tinh{v}$ m/s thì người lái đạp phanh. Từ thời điểm đó, ô tô chuyển động chậm dần đều với vận tốc $v(t)=-\tinh{a}t+\tinh{v}$ (m/s), trong đó $t$ là thời gian tính bằng giây kể từ lúc đạp phanh. Từ lúc đạp phanh đến khi dừng hẳn, ô tô đi được quãng đường bao nhiêu mét?
\pa $\tinh{a*t^2/2}$
\pa
\pa
\pa
\pa Ô tô dừng khi $v(t)=0\Leftrightarrow t=\tinh{t}$ (giây).<br/>$S=\displaystyle\int_0^{\tinh{t}}(-\tinh{a}t+\tinh{v})\,dt=\left.\left(-\dfrac{\tinh{a}t^2}{2}+\tinh{v}t\right)\right|_0^{\tinh{t}}=\tinh{a*t^2/2}$ (m).
\cau
\bien{a=1..5}
\bien{b=-7..7|?<>0}
\bien{c=-7..7|?<>0}
\bien{d=-9..9|?<>0 and ?<>c and ?<>-c}
Trong không gian $Oxyz$, mặt phẳng $(P):\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(d)}=0$ có một vectơ pháp tuyến là
\pa $\overrightarrow{n}=(\tinh{a};\tinh{b};\tinh{c})$
\pa $\overrightarrow{n}=(\tinh{a};\tinh{b};\tinh{d})$
\pa $\overrightarrow{n}=(\tinh{a};\tinh{-b};\tinh{c})$
\pa $\overrightarrow{n}=(\tinh{a};\tinh{b};\tinh{-c})$
\pa Tọa độ một vectơ pháp tuyến là các hệ số của $x$, $y$, $z$: $\overrightarrow{n}=(\tinh{a};\tinh{b};\tinh{c})$.
\cau
\bien{a=1..4}
\bien{b=-5..5|?<>0}
\bien{c=-5..5|?<>0}
\bien{x=-5..5|?<>0}
\bien{y=-5..5|?<>0 and x*b<>?*a and a*x+b*?<>0}
\bien{z=-5..5|?<>0}
\bien{d=-(a*x+b*y+c*z)|?<>0}
\bien{h=-(a*x+b*y-c*z)|?<>0}
Trong không gian $Oxyz$, mặt phẳng đi qua điểm $A(\tinh{x};\tinh{y};\tinh{z})$ và có vectơ pháp tuyến $\overrightarrow{n}=(\tinh{a};\tinh{b};\tinh{c})$ có phương trình là
\pa $\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(d)}=0$
\pa $\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(-d)}=0$
\pa $\tinh{pHeSoX(x,'x')}\tinh{pHeSoXSign(y,'y')}\tinh{pHeSoXSign(z,'z')}\tinh{pHeSoSign(d)}=0$
\pa $\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(h)}=0$
\pa Phương trình có dạng $a(x-x_0)+b(y-y_0)+c(z-z_0)=0$ với $(a;b;c)=(\tinh{a};\tinh{b};\tinh{c})$ và $(x_0;y_0;z_0)=(\tinh{x};\tinh{y};\tinh{z})$. Rút gọn được $\tinh{pHeSoX(a,'x')}\tinh{pHeSoXSign(b,'y')}\tinh{pHeSoXSign(c,'z')}\tinh{pHeSoSign(d)}=0$.
\cau
\bien{a=-7..7|Abs(?)>1}
\bien{b=-7..7|Abs(?)>1 and ?<>a}
\bien{c=-7..7|Abs(?)>1}
Trong không gian $Oxyz$, cho ba điểm $A(\tinh{a};0;0)$, $B(0;\tinh{b};0)$, $C(0;0;\tinh{c})$. Phương trình mặt phẳng $(ABC)$ là
\pa $\dfrac{x}{\tinh{a}}+\dfrac{y}{\tinh{b}}+\dfrac{z}{\tinh{c}}=1$
\pa $\dfrac{x}{\tinh{a}}+\dfrac{y}{\tinh{b}}+\dfrac{z}{\tinh{c}}=0$
\pa $\dfrac{x}{\tinh{a}}+\dfrac{y}{\tinh{b}}+\dfrac{z}{\tinh{c}}=-1$
\pa $\dfrac{x}{\tinh{b}}+\dfrac{y}{\tinh{a}}+\dfrac{z}{\tinh{c}}=1$
\pa Mặt phẳng cắt ba trục tọa độ tại $A(a;0;0)$, $B(0;b;0)$, $C(0;0;c)$ có phương trình theo đoạn chắn $\dfrac{x}{a}+\dfrac{y}{b}+\dfrac{z}{c}=1$. Thay số được $\dfrac{x}{\tinh{a}}+\dfrac{y}{\tinh{b}}+\dfrac{z}{\tinh{c}}=1$.
\cau
\bien{x=-6..6|?<>0}
\bien{y=-6..6|?<>0}
\bien{z=-6..6|?<>0}
\bien{a=1..5}
\bien{b=-5..5|?<>0 and x*?<>y*a}
\bien{c=-5..5|?<>0}
Trong không gian $Oxyz$, đường thẳng $d:\dfrac{x\tinh{pHeSoSign(-(x))}}{\tinh{a}}=\dfrac{y\tinh{pHeSoSign(-(y))}}{\tinh{b}}=\dfrac{z\tinh{pHeSoSign(-(z))}}{\tinh{c}}$ có một vectơ chỉ phương là
\pa $\overrightarrow{u}=(\tinh{a};\tinh{b};\tinh{c})$
\pa $\overrightarrow{u}=(\tinh{x};\tinh{y};\tinh{z})$
\pa $\overrightarrow{u}=(\tinh{a};\tinh{-b};\tinh{c})$
\pa $\overrightarrow{u}=(\tinh{-x};\tinh{-y};\tinh{-z})$
\pa Tọa độ một vectơ chỉ phương là các mẫu số trong phương trình chính tắc: $\overrightarrow{u}=(\tinh{a};\tinh{b};\tinh{c})$.
\cau
\bien{x=-6..6|?<>0}
\bien{y=-6..6|?<>0}
\bien{z=-6..6|?<>0}
\bien{a=1..5}
\bien{b=-5..5|?<>0 and x*?<>y*a}
\bien{c=-5..5|?<>0}
\bien{t=-2..2|?<>0}
Trong không gian $Oxyz$, điểm nào dưới đây thuộc đường thẳng $d:\dfrac{x\tinh{pHeSoSign(-(x))}}{\tinh{a}}=\dfrac{y\tinh{pHeSoSign(-(y))}}{\tinh{b}}=\dfrac{z\tinh{pHeSoSign(-(z))}}{\tinh{c}}$?
\pa $(\tinh{x+t*a};\tinh{y+t*b};\tinh{z+t*c})$
\pa $(\tinh{x+t*a};\tinh{y+t*b};\tinh{z+t*c+1})$
\pa $(\tinh{-x};\tinh{-y};\tinh{-z})$
\pa $(\tinh{a};\tinh{b};\tinh{c})$
\pa Thay tọa độ điểm $(\tinh{x+t*a};\tinh{y+t*b};\tinh{z+t*c})$ vào phương trình của $d$, cả ba tỉ số đều bằng $\tinh{t}$ nên điểm này thuộc $d$. Với ba điểm còn lại, ba tỉ số không bằng nhau.
\cau
\bien{x=-5..5|?<>0}
\bien{y=-5..5|?<>0}
\bien{z=-5..5|?<>0}
\bien{a=1..4}
\bien{b=-4..4|?<>0 and x*?<>y*a and Ucln(a,Abs(?))=1}
\bien{c=-4..4|?<>0}
\bien{p=x+2*a|?<>0}
\bien{q=y+2*b|?<>0}
\bien{r=z+2*c|?<>0}
Trong không gian $Oxyz$, cho hai điểm $M(\tinh{x};\tinh{y};\tinh{z})$ và $N(\tinh{p};\tinh{q};\tinh{r})$. Đường thẳng $MN$ có phương trình chính tắc là
\pa $\dfrac{x\tinh{pHeSoSign(-(x))}}{\tinh{a}}=\dfrac{y\tinh{pHeSoSign(-(y))}}{\tinh{b}}=\dfrac{z\tinh{pHeSoSign(-(z))}}{\tinh{c}}$
\pa $\dfrac{x\tinh{pHeSoSign(-(-x))}}{\tinh{a}}=\dfrac{y\tinh{pHeSoSign(-(-y))}}{\tinh{b}}=\dfrac{z\tinh{pHeSoSign(-(-z))}}{\tinh{c}}$
\pa $\dfrac{x\tinh{pHeSoSign(-(x))}}{\tinh{a}}=\dfrac{y\tinh{pHeSoSign(-(y))}}{\tinh{-b}}=\dfrac{z\tinh{pHeSoSign(-(z))}}{\tinh{c}}$
\pa $\dfrac{x\tinh{pHeSoSign(-(x))}}{\tinh{p}}=\dfrac{y\tinh{pHeSoSign(-(y))}}{\tinh{q}}=\dfrac{z\tinh{pHeSoSign(-(z))}}{\tinh{r}}$
\pa $\overrightarrow{MN}=(\tinh{2*a};\tinh{2*b};\tinh{2*c})=2(\tinh{a};\tinh{b};\tinh{c})$ nên chọn vectơ chỉ phương $(\tinh{a};\tinh{b};\tinh{c})$. Đường thẳng đi qua $M(\tinh{x};\tinh{y};\tinh{z})$ nên có phương trình $\dfrac{x\tinh{pHeSoSign(-(x))}}{\tinh{a}}=\dfrac{y\tinh{pHeSoSign(-(y))}}{\tinh{b}}=\dfrac{z\tinh{pHeSoSign(-(z))}}{\tinh{c}}$.
\cau
\bien{a=-5..5|?<>0}
\bien{b=-5..5|?<>0}
\bien{c=-5..5|?<>0}
\bien{r=3..9}
\bien{d=a^2+b^2+c^2-r^2|?<>0}
Trong không gian $Oxyz$, bán kính của mặt cầu $(S):x^2+y^2+z^2\tinh{pHeSoXSign(-2*a,'x')}\tinh{pHeSoXSign(-2*b,'y')}\tinh{pHeSoXSign(-2*c,'z')}\tinh{pHeSoSign(d)}=0$ bằng
\pa $\tinh{r}$
\pa $\tinh{r^2}$
\pa $\tinh{2*r}$
\pa $\tinh{r+1}$
\pa $(S)$ có tâm $I(\tinh{a};\tinh{b};\tinh{c})$, bán kính $R=\sqrt{\tinh{a^2}+\tinh{b^2}+\tinh{c^2}-\tinh{if(d<0,'('+d+')',d)}}=\sqrt{\tinh{r^2}}=\tinh{r}$.
\cau
\bien{m=-5..5}
\bien{n=-5..5}
\bien{p=-5..5}
\bien{a=1..4}
\bien{b=-4..4|?<>0}
\bien{c=-4..4|?<>0}
\bien{t=-2..2|?<>0}
\bien{x=m-t*a|?<>0}
\bien{y=n-t*b|?<>0}
\bien{z=p-t*c|?<>0}
\bien{u=1..3}
\bien{v=-3..3|?<>0}
\bien{w=-3..3|?<>0 and u*a+v*b+?*c<>0}
\bien{d=-(u*m+v*n+w*p)|?<>0}
Trong không gian $Oxyz$, đường thẳng $d:\dfrac{x\tinh{pHeSoSign(-(x))}}{\tinh{a}}=\dfrac{y\tinh{pHeSoSign(-(y))}}{\tinh{b}}=\dfrac{z\tinh{pHeSoSign(-(z))}}{\tinh{c}}$ cắt mặt phẳng $(P):\tinh{pHeSoX(u,'x')}\tinh{pHeSoXSign(v,'y')}\tinh{pHeSoXSign(w,'z')}\tinh{pHeSoSign(d)}=0$ tại điểm $M(a;b;c)$. Tính $a+b+c$.
\pa $\tinh{m+n+p}$
\pa
\pa
\pa
\pa Điểm thuộc $d$ có tọa độ $(\tinh{x}\tinh{pHeSoXSign(a,'t')};\tinh{y}\tinh{pHeSoXSign(b,'t')};\tinh{z}\tinh{pHeSoXSign(c,'t')})$.<br/>Thay vào phương trình của $(P)$: $\tinh{pHeSoX(u*a+v*b+w*c,'t')}\tinh{pHeSoSign(u*x+v*y+w*z+d)}=0\Leftrightarrow t=\tinh{t}$.<br/>Suy ra $M(\tinh{m};\tinh{n};\tinh{p})$ và $a+b+c=\tinh{m+n+p}$.
\cau
\bien{a=2..8}
\bien{b=2..8|?<>a}
\bien{k=1..7|?<a and ?<b and a+b-?<=10 and 2*?<>b and ?*b<>a*(b-?) and ?*b*b<>100*(b-?)}
Cho hai biến cố $A$ và $B$ có $P(A)=\tinh{a/10}$; $P(B)=\tinh{b/10}$; $P(A\cap B)=\tinh{k/10}$. Xác suất $P(A\mid B)$ bằng
\pa $\tinh{pPhanSo(k,b)}$
\pa $\tinh{pPhanSo(k,a)}$
\pa $\tinh{pPhanSo(b-k,b)}$
\pa $\tinh{pPhanSo(k*b,100)}$
\pa $P(A\mid B)=\dfrac{P(A\cap B)}{P(B)}=\dfrac{\tinh{k/10}}{\tinh{b/10}}=\tinh{pPhanSo(k,b)}$.
\cau
\bien{b=2..9|?<>5}
\bien{c=2..9|?<>b}
Cho hai biến cố $A$ và $B$ có $P(B)=\tinh{b/10}$ và $P(A\mid B)=\tinh{c/10}$. Xác suất $P(AB)$ bằng
\pa $\tinh{b*c/100}$
\pa $\tinh{b/10}$
\pa $\tinh{c/10}$
\pa $\tinh{(10-b)*c/100}$
\pa Công thức nhân xác suất: $P(AB)=P(B)\cdot P(A\mid B)=\tinh{b/10}\cdot\tinh{c/10}=\tinh{b*c/100}$.
\cau
\bien{a=15..85|?%5=0 and ?<>50}
\bien{b=15..85|?%5=0 and ?<>50 and ?<>a and ?+a<>100}
Cho hai biến cố độc lập $A$ và $B$ có $P(A)=\tinh{a/100}$; $P(B)=\tinh{b/100}$. Xác suất $P(B\mid A)$ bằng
\pa $\tinh{b/100}$
\pa $\tinh{a/100}$
\pa $\tinh{a*b/10000}$
\pa $\tinh{(100-b)/100}$
\pa Vì $A$ và $B$ độc lập nên việc $A$ xảy ra không ảnh hưởng đến xác suất của $B$: $P(B\mid A)=P(B)=\tinh{b/100}$.
\cau
\bien{b=3..9}
\bien{k=1..8|?<b and 2*?<>b}
Cho hai biến cố $A$ và $B$ có $P(B)=\tinh{b/10}$ và $P(A\cap B)=\tinh{k/10}$. Xác suất $P(\overline{A}\mid B)$ bằng
\pa $\tinh{pPhanSo(b-k,b)}$
\pa $\tinh{pPhanSo(k,b)}$
\pa $\tinh{pPhanSo(10-k,10)}$
\pa $\tinh{pPhanSo(b-k,10)}$
\pa $P(A\mid B)=\dfrac{\tinh{k/10}}{\tinh{b/10}}=\tinh{pPhanSo(k,b)}$ nên $P(\overline{A}\mid B)=1-\tinh{pPhanSo(k,b)}=\tinh{pPhanSo(b-k,b)}$.
\cau
\bien{a=2..8}
\bien{b=2..8|?<>a}
\bien{k=1..7|?<a and ?<b and a+b-?<=10 and 2*?<>a and (a-?)*10<>a*(10-b) and ?*b<>a*(b-?) and ?*10<>a*(10-b) and (b-?)*10<>b*(10-b)}
Cho hai biến cố $A$ và $B$ có $P(A)=\tinh{a/10}$; $P(B)=\tinh{b/10}$; $P(A\cap B)=\tinh{k/10}$. Xác suất $P(\overline{B}\mid A)$ bằng
\pa $\tinh{pPhanSo(a-k,a)}$
\pa $\tinh{pPhanSo(k,a)}$
\pa $\tinh{pPhanSo(b-k,b)}$
\pa $\tinh{pPhanSo(10-b,10)}$
\pa $P(B\mid A)=\dfrac{\tinh{k/10}}{\tinh{a/10}}=\tinh{pPhanSo(k,a)}$ nên $P(\overline{B}\mid A)=1-\tinh{pPhanSo(k,a)}=\tinh{pPhanSo(a-k,a)}$.
\cau
\bien{n=36..45}
\bien{z=2..6}
\bien{t=18..32}
\bien{e=18..32|?<>t}
\bien{m=t+e-n+z|?>=8 and ?<t-2 and ?<e-2 and ?*n<>t*t and ?*n<>t*e}
Lớp 12A có $\tinh{n}$ học sinh, trong đó có $\tinh{t}$ học sinh thích môn Tin học, $\tinh{e}$ học sinh thích môn Tiếng Anh, $\tinh{z}$ học sinh không thích môn nào trong hai môn trên. Chọn ngẫu nhiên một học sinh. Xác suất chọn được học sinh thích môn Tin học, biết học sinh đó thích môn Tiếng Anh, là
\pa $\tinh{pPhanSo(m,e)}$
\pa $\tinh{pPhanSo(m,t)}$
\pa $\tinh{pPhanSo(m,n)}$
\pa $\tinh{pPhanSo(t,n)}$
\pa Số học sinh thích ít nhất một môn là $\tinh{n}-\tinh{z}=\tinh{n-z}$, nên số học sinh thích cả hai môn là $\tinh{t}+\tinh{e}-\tinh{n-z}=\tinh{m}$.<br/>Trong $\tinh{e}$ học sinh thích Tiếng Anh có $\tinh{m}$ em thích Tin học, xác suất là $\tinh{pPhanSo(m,e)}$.
\cau
\bien{b=15..28}
\bien{g=15..28|?<>b}
\bien{p=4..12}
\bien{q=4..12|?<>p and ?*b<>p*g}
\bien{h=0|q*b<>p*(p+q) and p*(b+g)<>q*b and p+q<>g}
Một lớp có $\tinh{b}$ học sinh nam và $\tinh{g}$ học sinh nữ. Có $\tinh{p}$ học sinh nam và $\tinh{q}$ học sinh nữ đạt danh hiệu học sinh giỏi. Chọn ngẫu nhiên một học sinh trong lớp. Biết học sinh được chọn là nữ, xác suất để học sinh đó đạt danh hiệu học sinh giỏi là
\pa $\tinh{pPhanSo(q,g)}$
\pa $\tinh{pPhanSo(q,p+q)}$
\pa $\tinh{pPhanSo(q,b+g)}$
\pa $\tinh{pPhanSo(p,b)}$
\pa Khi biết học sinh được chọn là nữ thì chỉ xét $\tinh{g}$ học sinh nữ, trong đó có $\tinh{q}$ học sinh giỏi. Xác suất là $\dfrac{\tinh{q}}{\tinh{g}}\tinh{if(Ucln(q,g)>1,'='+pPhanSo(q,g),'')}$.
\cau
\bien{c=1;2;4}
\bien{k=1..6}
Gieo một con xúc xắc cân đối và đồng chất hai lần liên tiếp. Biết lần gieo thứ nhất xuất hiện mặt $\tinh{k}$ chấm. Xác suất để tổng số chấm trong hai lần gieo không nhỏ hơn $\tinh{7+k-c}$ là
\pa $\tinh{pPhanSo(c,6)}$
\pa $\tinh{pPhanSo(6-c,6)}$
\pa $\tinh{pPhanSo(c,36)}$
\pa $\tinh{pPhanSo(c+1,6)}$
\pa Lần thứ nhất được $\tinh{k}$ chấm nên lần thứ hai cần ít nhất $\tinh{7+k-c}-\tinh{k}=\tinh{7-c}$ chấm.<br/>Có $\tinh{c}$ mặt thỏa mãn trong $6$ mặt, xác suất là $\dfrac{\tinh{c}}{6}\tinh{if(Ucln(c,6)>1,'='+pPhanSo(c,6),'')}$.
\cau
\bien{i=2..8|?<>5}
\bien{r=1..6}
\bien{s=1..6|?<>r}
Một nhà máy có hai dây chuyền sản xuất cùng một loại sản phẩm. Dây chuyền I làm ra $\tinh{10*i}\%$ số sản phẩm, dây chuyền II làm ra $\tinh{100-10*i}\%$ số sản phẩm. Tỉ lệ sản phẩm lỗi của dây chuyền I là $\tinh{r}\%$, của dây chuyền II là $\tinh{s}\%$. Lấy ngẫu nhiên một sản phẩm của nhà máy. Xác suất để sản phẩm đó bị lỗi là
\pa $\tinh{(i*r+(10-i)*s)/1000}$
\pa $\tinh{((10-i)*r+i*s)/1000}$
\pa $\tinh{(r+s)/200}$
\pa $\tinh{(r+s)/100}$
\pa Theo công thức xác suất toàn phần: $P=\tinh{i/10}\cdot\tinh{r/100}+\tinh{(10-i)/10}\cdot\tinh{s/100}=\tinh{(i*r+(10-i)*s)/1000}$.
\cau
\bien{a=2..7}
\bien{b=2..7|?<>a and ?+a<>10 and 10*a<>?*(a+?) and 20*a<>?*(a+?)}
Trong nhà sách có hai kệ sách $A$ và $B$. Tỉ lệ sách Toán trên kệ $A$ và kệ $B$ lần lượt là $\tinh{a/10}$ và $\tinh{b/10}$. Chọn ngẫu nhiên một trong hai kệ với xác suất như nhau, sau đó chọn ngẫu nhiên một quyển sách trên kệ đã chọn. Biết quyển sách được chọn là sách Toán, xác suất quyển sách đó lấy từ kệ $B$ là
\pa $\tinh{pPhanSo(b,a+b)}$
\pa $\tinh{pPhanSo(a,a+b)}$
\pa $\tinh{pPhanSo(b,10)}$
\pa $\tinh{pPhanSo(b,20)}$
\pa Xác suất chọn được sách Toán: $0{,}5\cdot\tinh{a/10}+0{,}5\cdot\tinh{b/10}=\tinh{(a+b)/20}$.<br/>Theo công thức Bayes, xác suất cần tìm là $\dfrac{0{,}5\cdot\tinh{b/10}}{\tinh{(a+b)/20}}=\tinh{pPhanSo(b,a+b)}$.
\cau
\bien{a=3..7}
\bien{b=3..7|?<>a}
\bien{k=1..6|?<a and ?<b and a+b-?<=9 and 2*?<>b and 10*?<>a*b}
Một công ty đấu thầu hai dự án. Khả năng thắng thầu dự án I là $\tinh{a/10}$, dự án II là $\tinh{b/10}$, thắng thầu cả hai dự án là $\tinh{k/10}$. Gọi $A$ là biến cố “Thắng thầu dự án I”, $B$ là biến cố “Thắng thầu dự án II”.
\pa S@$A$ và $B$ là hai biến cố độc lập.@Sai. $P(A)\cdot P(B)=\tinh{a*b/100}\ne\tinh{k/10}=P(AB)$.
\pathay Đ@$A$ và $B$ không phải là hai biến cố độc lập.@Đúng. $P(A)\cdot P(B)=\tinh{a*b/100}\ne\tinh{k/10}=P(AB)$.
\pa Đ@Xác suất để công ty thắng thầu đúng một dự án là $\tinh{(a+b-2*k)/10}$.@Đúng. $P(A)+P(B)-2P(AB)=\tinh{(a+b-2*k)/10}$.
\pathay S@Xác suất để công ty thắng thầu đúng một dự án là $\tinh{(a+b-k)/10}$.@Sai. $P(A)+P(B)-2P(AB)=\tinh{(a+b-2*k)/10}$; số $\tinh{(a+b-k)/10}$ là xác suất thắng ít nhất một dự án.
\pa Đ@Biết công ty thắng thầu dự án I, xác suất để công ty thắng thầu dự án II là $\tinh{pPhanSo(k,a)}$.@Đúng. $P(B\mid A)=\dfrac{\tinh{k/10}}{\tinh{a/10}}=\tinh{pPhanSo(k,a)}$.
\pathay S@Biết công ty thắng thầu dự án I, xác suất để công ty thắng thầu dự án II là $\tinh{pPhanSo(k,b)}$.@Sai. $P(B\mid A)=\dfrac{\tinh{k/10}}{\tinh{a/10}}=\tinh{pPhanSo(k,a)}$.
\pa S@Biết công ty không thắng thầu dự án I, xác suất để công ty thắng thầu dự án II là $\tinh{pPhanSo(b-k,10)}$.@Sai. $P(B\mid\overline{A})=\dfrac{P(\overline{A}B)}{P(\overline{A})}=\dfrac{\tinh{(b-k)/10}}{\tinh{(10-a)/10}}=\tinh{pPhanSo(b-k,10-a)}$.
\pathay Đ@Biết công ty không thắng thầu dự án I, xác suất để công ty thắng thầu dự án II là $\tinh{pPhanSo(b-k,10-a)}$.@Đúng. $P(B\mid\overline{A})=\dfrac{P(\overline{A}B)}{P(\overline{A})}=\dfrac{\tinh{(b-k)/10}}{\tinh{(10-a)/10}}=\tinh{pPhanSo(b-k,10-a)}$.
\pa
\cau
\bien{a=3..8}
\bien{b=2..7}
\bien{c=3..9}
\bien{d=2..7}
\bien{r=a/(a+(a+b)*c)|Abs(?*100-Floor(?*100)-0.5)>0.01}
Có hai chiếc hộp, hộp I có $\tinh{a}$ quả bóng đỏ và $\tinh{b}$ quả bóng vàng, hộp II có $\tinh{c}$ quả bóng đỏ và $\tinh{d}$ quả bóng vàng, các quả bóng có cùng kích thước và khối lượng. Lấy ngẫu nhiên một quả bóng từ hộp I bỏ vào hộp II, sau đó lấy ngẫu nhiên một quả bóng từ hộp II. Biết quả bóng lấy ra từ hộp II có màu đỏ, tính xác suất để đó là quả bóng được chuyển từ hộp I sang (làm tròn kết quả đến hàng phần trăm).
\pa $\tinh{pRound(r,2)}$
\pa
\pa
\pa
\pa Quả lấy ra là quả được chuyển sang và có màu đỏ: $P_1=\dfrac{1}{\tinh{c+d+1}}\cdot\dfrac{\tinh{a}}{\tinh{a+b}}$.<br/>Quả lấy ra là quả có sẵn của hộp II và có màu đỏ: $P_2=\dfrac{\tinh{c}}{\tinh{c+d+1}}$.<br/>Xác suất cần tìm là $\dfrac{P_1}{P_1+P_2}=\dfrac{\tinh{a}}{\tinh{a}+\tinh{a+b}\cdot\tinh{c}}=\dfrac{\tinh{a}}{\tinh{a+(a+b)*c}}\approx\tinh{pRound(r,2)}$.
\cau
\bien{k=2..5}
\bien{a=2..7|?<>k}
Trên $\mathbb{R}$, hàm số $F(x)=\tinh{a}\sin\tinh{k}x$ là một nguyên hàm của hàm số nào dưới đây?
\pa $f(x)=\tinh{a*k}\cos\tinh{k}x$
\pa $f(x)=-\tinh{a*k}\cos\tinh{k}x$
\pa $f(x)=\tinh{a}\cos\tinh{k}x$
\pa $f(x)=\tinh{pPhanSo(a,k)}\cos\tinh{k}x$
\pa $F(x)$ là một nguyên hàm của $f(x)$ khi $F'(x)=f(x)$.<br/>$F'(x)=\tinh{a}\cdot\tinh{k}\cos\tinh{k}x=\tinh{a*k}\cos\tinh{k}x$.
\cau
\bien{a=-3..3|?<>0}
\bien{b=-5..5|?<>0}
\bien{c=-9..9|?<>0}
Tìm $\displaystyle\int(\tinh{3*a}x^2\tinh{pHeSoXSign(2*b,'x')}\tinh{pHeSoSign(c)})\,dx$.
\pa $\tinh{pHeSoX(a,'x^3')}\tinh{pHeSoXSign(b,'x^2')}\tinh{pHeSoXSign(c,'x')}+C$
\pa $\tinh{6*a}x\tinh{pHeSoSign(2*b)}+C$
\pa $\tinh{3*a}x^3\tinh{pHeSoXSign(2*b,'x^2')}\tinh{pHeSoXSign(c,'x')}+C$
\pa $\tinh{pHeSoX(a,'x^3')}\tinh{pHeSoXSign(b,'x^2')}\tinh{pHeSoSign(c)}+C$
\pa Lấy nguyên hàm từng hạng tử: $\tinh{3*a}\cdot\dfrac{x^3}{3}\tinh{pHeSoXSign(2*b,'')}\cdot\dfrac{x^2}{2}\tinh{pHeSoXSign(c,'x')}+C=\tinh{pHeSoX(a,'x^3')}\tinh{pHeSoXSign(b,'x^2')}\tinh{pHeSoXSign(c,'x')}+C$.
\cau
\bien{a=-3..3|?<>0}
\bien{b=-7..7|?<>0}
\bien{c=-9..9|?<>0}
Cho hàm số $f(x)=\tinh{pHeSoX(a,'x^4')}\tinh{pHeSoXSign(b,'x')}\tinh{pHeSoSign(c)}$. Khi đó $\displaystyle\int f'(x)\,dx$ bằng
\pa $\tinh{pHeSoX(a,'x^4')}\tinh{pHeSoXSign(b,'x')}+C$
\pa $\tinh{4*a}x^3\tinh{pHeSoSign(b)}+C$
\pa $\tinh{pPhanSoX(a,5,'x^5')}\tinh{pPhanSoXSign(b,2,'x^2')}\tinh{pHeSoXSign(c,'x')}+C$
\pa $\tinh{12*a}x^2+C$
\pa $f(x)$ là một nguyên hàm của $f'(x)$ nên $\displaystyle\int f'(x)\,dx=f(x)+C$. Số $\tinh{c}$ gộp vào hằng số $C$, vậy kết quả là $\tinh{pHeSoX(a,'x^4')}\tinh{pHeSoXSign(b,'x')}+C$.
\cau
\bien{m=-4..4|?<>0}
\bien{b=2..9}
Họ tất cả các nguyên hàm của hàm số $f(x)=x^2\tinh{pHeSoXSign(2*m,'x')}+\dfrac{\tinh{b}}{x}$ (với $x\ne 0$) là
\pa $\dfrac{x^3}{3}\tinh{pHeSoXSign(m,'x^2')}+\tinh{b}\ln|x|+C$
\pa $\dfrac{x^3}{3}\tinh{pHeSoXSign(2*m,'x^2')}+\tinh{b}\ln|x|+C$
\pa $\dfrac{x^3}{3}\tinh{pHeSoXSign(m,'x^2')}-\dfrac{\tinh{b}}{x^2}+C$
\pa $\dfrac{x^3}{3}\tinh{pHeSoXSign(-m,'x^2')}+\tinh{b}\ln|x|+C$
\pa $\displaystyle\int x^2\,dx=\dfrac{x^3}{3}$; $\displaystyle\int\tinh{2*m}x\,dx=\tinh{pHeSoX(m,'x^2')}$; $\displaystyle\int\dfrac{\tinh{b}}{x}\,dx=\tinh{b}\ln|x|$ (chưa ghi hằng số). Cộng lại được kết quả.
\cau
\bien{k=2..9}
Họ tất cả các nguyên hàm của hàm số $f(x)=e^{\tinh{k}x}$ là
\pa $\dfrac{1}{\tinh{k}}e^{\tinh{k}x}+C$
\pa $e^{\tinh{k}x}+C$
\pa $\tinh{k}e^{\tinh{k}x}+C$
\pa $\tinh{k}xe^{\tinh{k}x}+C$
\pa Vì $\left(e^{\tinh{k}x}\right)'=\tinh{k}e^{\tinh{k}x}$ nên $\displaystyle\int e^{\tinh{k}x}\,dx=\dfrac{1}{\tinh{k}}e^{\tinh{k}x}+C$.
\cau
\bien{a=-3..2}
\bien{b=a+2..a+6}
\bien{k=-9..9|?<>0 and ?<>b-a and ?<>a-b}
Cho hàm số $f(x)$ liên tục trên $\mathbb{R}$, $F(x)$ là một nguyên hàm của $f(x)$ thỏa mãn $F(\tinh{b})=F(\tinh{a})\tinh{pHeSoSign(k)}$. Giá trị của $\displaystyle\int_{\tinh{a}}^{\tinh{b}}f(x)\,dx$ bằng
\pa $\tinh{k}$
\pa $\tinh{-k}$
\pa $\tinh{b-a}$
\pa $\tinh{k*(b-a)}$
\pa $\displaystyle\int_{\tinh{a}}^{\tinh{b}}f(x)\,dx=F(\tinh{b})-F(\tinh{a})=\tinh{k}$.
\cau
\bien{a=-1..2}
\bien{b=a+1..a+4}
\bien{m=1..3}
\bien{n=2..4}
\bien{p=-6..8|?<>0}
\bien{q=-6..8|?<>0 and ?<>p and m*?-n*p<>m*p-n*? and ?+p<>0}
\bien{h=0|m*p-n*q<>p-q and m*p+n*q<>p-q and m*q-n*p<>p-q and m*q-n*p<>m*p+n*q}
Cho $\displaystyle\int_{\tinh{a}}^{\tinh{b}}f(x)\,dx=\tinh{p}$ và $\displaystyle\int_{\tinh{a}}^{\tinh{b}}g(x)\,dx=\tinh{q}$. Khi đó $\displaystyle\int_{\tinh{a}}^{\tinh{b}}\left[\tinh{pHeSoX(m,'f(x)')}-\tinh{n}g(x)\right]dx$ bằng
\pa $\tinh{m*p-n*q}$
\pa $\tinh{m*p+n*q}$
\pa $\tinh{p-q}$
\pa $\tinh{m*q-n*p}$
\pa Tích phân của hiệu bằng hiệu các tích phân, hệ số đưa ra ngoài: $\tinh{m}\cdot\tinh{if(p<0,'('+p+')',p)}-\tinh{n}\cdot\tinh{if(q<0,'('+q+')',q)}=\tinh{m*p-n*q}$.
\cau
\bien{p=1..2}
\bien{q=p+1..p+2}
\bien{k=1..3}
\bien{n=q^3-p^3}
Tích phân $\displaystyle\int_{\tinh{p^2}}^{\tinh{q^2}}\tinh{3*k}\sqrt{x}\,dx$ bằng
\pa $\tinh{2*k*n}$
\pa $\tinh{3*k*n}$
\pa $\tinh{k*n}$
\pa $\tinh{3*k*(q-p)}$
\pa $\displaystyle\int\sqrt{x}\,dx=\dfrac{2}{3}x\sqrt{x}+C$.<br/>$\displaystyle\int_{\tinh{p^2}}^{\tinh{q^2}}\tinh{3*k}\sqrt{x}\,dx=\left.\tinh{2*k}x\sqrt{x}\right|_{\tinh{p^2}}^{\tinh{q^2}}=\tinh{2*k}(\tinh{q^3}-\tinh{p^3})=\tinh{2*k*n}$.
\cau
\bien{a=1;3;5;7}
\bien{b=(a+1)/2..(a+1)/2+3|?<>a}
\bien{n=a^2+(2*b-a)^2}
Tích phân $\displaystyle\int_0^{\tinh{b}}|2x-\tinh{a}|\,dx$ bằng
\pa $\tinh{pPhanSo(n,4)}$
\pa $\tinh{b^2-a*b}$
\pa $\tinh{pPhanSo((2*b-a)^2,4)}$
\pa $\tinh{pPhanSo(n,2)}$
\pa $2x-\tinh{a}=0\Leftrightarrow x=\dfrac{\tinh{a}}{2}\in[0;\tinh{b}]$ nên tách tích phân:<br/>$\displaystyle\int_0^{\frac{\tinh{a}}{2}}(\tinh{a}-2x)\,dx+\int_{\frac{\tinh{a}}{2}}^{\tinh{b}}(2x-\tinh{a})\,dx=\dfrac{\tinh{a^2}}{4}+\dfrac{\tinh{(2*b-a)^2}}{4}=\tinh{pPhanSo(n,4)}$.
\cau
\bien{a=1..6}
\bien{b=1-a..5|?<>0}
Gọi $(H)$ là hình phẳng giới hạn bởi đồ thị hàm số $y=\sqrt{x+\tinh{a}}$, trục hoành và hai đường thẳng $x=\tinh{-a}$, $x=\tinh{b}$. Thể tích $V$ của khối tròn xoay tạo thành khi quay $(H)$ quanh trục $Ox$ được tính bởi công thức nào?
\pa $V=\pi\displaystyle\int_{\tinh{-a}}^{\tinh{b}}(x+\tinh{a})\,dx$
\pa $V=\pi\displaystyle\int_{\tinh{-a}}^{\tinh{b}}\sqrt{x+\tinh{a}}\,dx$
\pa $V=\pi^2\displaystyle\int_{\tinh{-a}}^{\tinh{b}}(x+\tinh{a})\,dx$
\pa $V=\displaystyle\int_{\tinh{-a}}^{\tinh{b}}(x+\tinh{a})\,dx$
\pa $V=\pi\displaystyle\int_{\tinh{-a}}^{\tinh{b}}y^2\,dx=\pi\int_{\tinh{-a}}^{\tinh{b}}\left(\sqrt{x+\tinh{a}}\right)^2dx=\pi\int_{\tinh{-a}}^{\tinh{b}}(x+\tinh{a})\,dx$.
\cau
\bien{k=1..5}
\bien{h=k+1..k+4}
Diện tích hình phẳng giới hạn bởi đồ thị hàm số $y=x^3\tinh{pHeSoXSign(-k^2,'x')}$, trục hoành và hai đường thẳng $x=0$, $x=\tinh{h}$ bằng
\pa $\displaystyle\int_0^{\tinh{h}}\left|x^3\tinh{pHeSoXSign(-k^2,'x')}\right|dx$
\pa $\pi\displaystyle\int_0^{\tinh{h}}\left|x^3\tinh{pHeSoXSign(-k^2,'x')}\right|dx$
\pa $\displaystyle\int_0^{\tinh{h}}\left(x^3\tinh{pHeSoXSign(-k^2,'x')}\right)dx$
\pa $\pi\displaystyle\int_0^{\tinh{h}}\left(x^3\tinh{pHeSoXSign(-k^2,'x')}\right)^2dx$
\pa Diện tích là $S=\displaystyle\int_0^{\tinh{h}}|y|\,dx$. Không bỏ dấu giá trị tuyệt đối được vì $x^3\tinh{pHeSoXSign(-k^2,'x')}$ đổi dấu tại $x=\tinh{k}\in(0;\tinh{h})$.
\cau
\bien{n=3..8}
\bien{b=1..6|?<>n}
Diện tích hình phẳng giới hạn bởi đồ thị hàm số $y=\dfrac{x\tinh{pHeSoSign(b-n)}}{x+\tinh{b}}$, trục hoành và hai đường thẳng $x=\tinh{1-b}$, $x=\tinh{n-b}$ bằng
\pa $\tinh{n}\ln\tinh{n}-\tinh{n-1}$
\pa $\tinh{n-1}-\tinh{n}\ln\tinh{n}$
\pa $\tinh{n}\ln\tinh{n}$
\pa $\tinh{n+1}\ln\tinh{n}-\tinh{n}$
\pa $y=1-\dfrac{\tinh{n}}{x+\tinh{b}}\le 0$ trên $[\tinh{1-b};\tinh{n-b}]$.<br/>$S=\displaystyle\int_{\tinh{1-b}}^{\tinh{n-b}}\left(\dfrac{\tinh{n}}{x+\tinh{b}}-1\right)dx=\left.\left(\tinh{n}\ln|x+\tinh{b}|-x\right)\right|_{\tinh{1-b}}^{\tinh{n-b}}=\tinh{n}\ln\tinh{n}-\tinh{n-1}$.
\cau
\bien{(v;a)={(10,2),(10,4),(10,5),(15,3),(15,5),(20,4),(20,5),(20,8),(20,10)}}
\bien{s=v^2/(2*a)}
\bien{w=-6..6|?<>0}
\bien{d=Floor(v+s)+w}
Một ô tô đang chạy với tốc độ $\tinh{v*3.6}$ km/h thì người lái phát hiện chướng ngại vật trên đường cách đó $\tinh{d}$ m. Người lái phản ứng mất $1$ giây (xe vẫn giữ nguyên tốc độ) rồi đạp phanh khẩn cấp. Từ lúc đạp phanh, ô tô chuyển động chậm dần đều với vận tốc $v(t)=-\tinh{a}t+\tinh{v}$ (m/s), $t$ tính bằng giây. Gọi $s(t)$ là quãng đường ô tô đi được trong $t$ giây kể từ lúc đạp phanh.
\pa Đ@$s(t)=\tinh{pPhanSoX(-a,2,'t^2')}+\tinh{v}t$.@Đúng. $s(t)$ là nguyên hàm của $v(t)$ và $s(0)=0$.
\pathay S@$s(t)=-\tinh{a}t^2+\tinh{v}t$.@Sai. $s(t)$ là nguyên hàm của $v(t)$ và $s(0)=0$ nên $s(t)=\tinh{pPhanSoX(-a,2,'t^2')}+\tinh{v}t$.
\pa Đ@Kể từ lúc đạp phanh, ô tô dừng hẳn sau $\tinh{v/a}$ giây.@Đúng. $v(t)=0\Leftrightarrow t=\tinh{v/a}$.
\pathay S@Kể từ lúc đạp phanh, ô tô dừng hẳn sau $\tinh{v/a+1}$ giây.@Sai. $v(t)=0\Leftrightarrow t=\tinh{v/a}$.
\pa Đ@Quãng đường ô tô đi được từ lúc đạp phanh đến khi dừng hẳn là $\tinh{s}$ m.@Đúng. $s\left(\tinh{v/a}\right)=\tinh{s}$.
\pathay S@Quãng đường ô tô đi được từ lúc đạp phanh đến khi dừng hẳn là $\tinh{2*s}$ m.@Sai. $s\left(\tinh{v/a}\right)=\tinh{s}$.
\pa Đ@Ô tô \tinh{if(w<0,'va','không va')} vào chướng ngại vật.@Đúng. Tính cả $1$ giây phản ứng, ô tô đi được $\tinh{v}+\tinh{s}=\tinh{v+s}$ m, so với khoảng cách $\tinh{d}$ m.
\pathay S@Ô tô \tinh{if(w<0,'không va','va')} vào chướng ngại vật.@Sai. Tính cả $1$ giây phản ứng, ô tô đi được $\tinh{v}+\tinh{s}=\tinh{v+s}$ m, so với khoảng cách $\tinh{d}$ m.
\pa
\cau
\bien{m=1..5}
\bien{p=1..3}
\bien{q=1..m}
\bien{n=2*p^3+3*m*p^2+3*m*q^2-2*q^3}
\bien{k=2*p^3+3*m*p^2-3*m*q^2+2*q^3}
Trong mặt phẳng tọa độ $Oxy$, cho hình phẳng $D$ giới hạn bởi đồ thị hàm số $y=x^2\tinh{pHeSoXSign(-m,'x')}$, trục hoành và hai đường thẳng $x=\tinh{-p}$, $x=\tinh{q}$. Gọi $S$ là diện tích của $D$.
\pa Đ@$S=\displaystyle\int_{\tinh{-p}}^{\tinh{q}}\left|x^2\tinh{pHeSoXSign(-m,'x')}\right|dx$.@Đúng, theo công thức tính diện tích hình phẳng.
\pathay S@$S=\displaystyle\int_{\tinh{-p}}^{\tinh{q}}\left(x^2\tinh{pHeSoXSign(-m,'x')}\right)dx$.@Sai. Hàm số đổi dấu tại $x=0$ nên phải có dấu giá trị tuyệt đối.
\pa Đ@$S=\displaystyle\int_{\tinh{-p}}^{0}\left(x^2\tinh{pHeSoXSign(-m,'x')}\right)dx-\int_{0}^{\tinh{q}}\left(x^2\tinh{pHeSoXSign(-m,'x')}\right)dx$.@Đúng. $x^2\tinh{pHeSoXSign(-m,'x')}\ge 0$ trên $[\tinh{-p};0]$ và $\le 0$ trên $[0;\tinh{q}]$.
\pathay S@$S=\displaystyle\int_{0}^{\tinh{q}}\left(x^2\tinh{pHeSoXSign(-m,'x')}\right)dx-\int_{\tinh{-p}}^{0}\left(x^2\tinh{pHeSoXSign(-m,'x')}\right)dx$.@Sai. $x^2\tinh{pHeSoXSign(-m,'x')}\ge 0$ trên $[\tinh{-p};0]$ và $\le 0$ trên $[0;\tinh{q}]$ nên phải lấy tích phân trên $[\tinh{-p};0]$ trừ tích phân trên $[0;\tinh{q}]$.
\pa Đ@$S=\tinh{pPhanSo(n,6)}$.@Đúng. $S=\tinh{pPhanSo(2*p^3+3*m*p^2,6)}+\tinh{pPhanSo(3*m*q^2-2*q^3,6)}=\tinh{pPhanSo(n,6)}$.
\pathay S@$S=\tinh{pPhanSo(k,6)}$.@Sai. $S=\tinh{pPhanSo(2*p^3+3*m*p^2,6)}+\tinh{pPhanSo(3*m*q^2-2*q^3,6)}=\tinh{pPhanSo(n,6)}$.
\pa Đ@Diện tích hình phẳng giới hạn bởi đồ thị hàm số $y=x^2\tinh{pHeSoXSign(-m,'x')}$ và trục hoành bằng $\tinh{pPhanSo(m^3,6)}$.@Đúng. $\displaystyle\int_0^{\tinh{m}}(\tinh{pHeSoX(m,'x')}-x^2)\,dx=\tinh{pPhanSo(m^3,6)}$.
\pathay S@Diện tích hình phẳng giới hạn bởi đồ thị hàm số $y=x^2\tinh{pHeSoXSign(-m,'x')}$ và trục hoành bằng $\tinh{pPhanSo(m^3,3)}$.@Sai. $\displaystyle\int_0^{\tinh{m}}(\tinh{pHeSoX(m,'x')}-x^2)\,dx=\tinh{pPhanSo(m^3,6)}$.
\pa
\cau
\bien{n=3..6}
\bien{i=1..4}
\bien{j=1..9}
\bien{h=i*n^2/10+j*n/20|?<10}
Một cây được gieo từ hạt. Gọi $h(t)$ là chiều cao của cây (đơn vị: mét) sau $t$ năm, $h(0)=0$. Tốc độ tăng chiều cao của cây là $h'(t)=\tinh{2*i/10}t+\tinh{j/20}$ (mét/năm). Sau $\tinh{n}$ năm, cây cao bao nhiêu mét?
\pa $\tinh{h}$
\pa
\pa
\pa
\pa $h(t)=\displaystyle\int\left(\tinh{2*i/10}t+\tinh{j/20}\right)dt=\tinh{i/10}t^2+\tinh{j/20}t+C$; $h(0)=0$ nên $C=0$.<br/>$h(\tinh{n})=\tinh{i/10}\cdot\tinh{n}^2+\tinh{j/20}\cdot\tinh{n}=\tinh{h}$ (m).
\cau
\bien{k=2..9}
\bien{m=1..9}
\bien{r=16..40}
\bien{c=0.048*k+0.06*m+r/2|Abs(?*10-Floor(?*10)-0.5)>0.01}
Chi phí (đơn vị: nghìn đồng) để làm ra mỗi sản phẩm của một xưởng bánh kẹo ở thời điểm $t$ được cho bởi $c(t)=\tinh{k/1000}t^2+\tinh{m/100}t+\tinh{r/2}$, trong đó $t$ tính theo tháng, $0\le t\le 12$. Chi phí trung bình cho mỗi sản phẩm trong một năm là $\dfrac{1}{12}\displaystyle\int_0^{12}c(t)\,dt$. Chi phí trung bình đó bằng bao nhiêu nghìn đồng (làm tròn kết quả đến hàng phần mười)?
\pa $\tinh{pRound(c,1)}$
\pa
\pa
\pa
\pa $\displaystyle\int_0^{12}c(t)\,dt=\left.\left(\tinh{k/1000}\cdot\dfrac{t^3}{3}+\tinh{m/100}\cdot\dfrac{t^2}{2}+\tinh{r/2}t\right)\right|_0^{12}=\tinh{pRound(12*c,3)}$.<br/>Chia cho $12$ được $\tinh{pRound(c,3)}$, làm tròn thành $\tinh{pRound(c,1)}$ nghìn đồng.
\cau
\bien{n=8..14}
\bien{w=2..5}
\bien{p=10;12;15;20}
\bien{s=w*n/6|Abs(?*100-Round(?*100,0))<0.000001}
\bien{c=s*p/10|Abs(?*10-Round(?*10,0))<0.000001}
Bác Năm làm một cánh cửa hình parabol có chiều cao từ mặt đất đến đỉnh là $\tinh{n/4}$ m, chiều rộng sát mặt đất là $\tinh{w}$ m. Giá làm cửa là $\tinh{p/10}$ triệu đồng mỗi mét vuông. Bác Năm phải trả bao nhiêu triệu đồng?
\pa $\tinh{pRound(c,1)}$
\pa
\pa
\pa
\pa Chọn hệ trục có gốc ở trung điểm chân cửa, parabol có phương trình $y=\tinh{n/4}-ax^2$ và đi qua điểm $\left(\tinh{w/2};0\right)$.<br/>Diện tích cửa $S=2\displaystyle\int_0^{\tinh{w/2}}y\,dx=\dfrac{2}{3}\cdot\tinh{w}\cdot\tinh{n/4}=\tinh{s}$ (m²).<br/>Số tiền là $\tinh{s}\cdot\tinh{p/10}=\tinh{pRound(c,1)}$ (triệu đồng).
`;
const BAI = ["chuong1_bai1", "chuong1_bai1", "chuong1_bai1", "chuong1_bai1", "chuong1_bai1", "chuong1_bai1", "chuong1_bai2", "chuong2_bai8", "chuong2_bai7", "chuong2_bai6", "chuong2_bai8", "chuong3_bai10", "chuong1_bai1", "chuong1_bai1", "chuong2_bai8", "chuong2_bai7", "chuong1_bai1", "chuong1_bai1", "chuong1_bai5", "chuong2_bai8", "chuong2_bai7", "chuong2_bai6",
  "chuong4_bai11", "chuong4_bai12", "chuong4_bai12", "chuong4_bai12", "chuong4_bai13", "chuong5_bai14", "chuong5_bai15", "chuong5_bai16", "chuong5_bai17", "chuong5_bai17", "chuong6_bai18", "chuong6_bai18", "chuong4_bai13", "chuong5_bai14", "chuong5_bai15", "chuong6_bai18", "chuong4_bai11", "chuong4_bai13", "chuong5_bai14", "chuong5_bai17", "chuong6_bai19", "chuong6_bai18",
  "chuong1_bai2", "chuong1_bai3", "chuong1_bai3", "chuong1_bai4", "chuong1_bai4", "chuong2_bai7", "chuong2_bai8", "chuong2_bai7", "chuong2_bai6", "chuong2_bai6", "chuong2_bai8", "chuong2_bai8", "chuong2_bai8", "chuong3_bai9", "chuong3_bai9", "chuong3_bai9", "chuong3_bai9", "chuong3_bai9", "chuong3_bai9", "chuong3_bai9", "chuong3_bai10", "chuong3_bai10", "chuong3_bai10", "chuong3_bai10", "chuong3_bai9", "chuong3_bai10", "chuong3_bai10", "chuong3_bai10", "chuong3_bai9", "chuong4_bai11", "chuong4_bai11", "chuong4_bai11", "chuong4_bai11", "chuong4_bai12", "chuong4_bai13", "chuong4_bai13", "chuong4_bai11", "chuong4_bai12", "chuong5_bai14", "chuong5_bai14", "chuong5_bai14", "chuong5_bai15", "chuong5_bai15", "chuong5_bai15", "chuong5_bai17", "chuong5_bai15", "chuong6_bai18", "chuong6_bai18", "chuong6_bai18", "chuong6_bai18", "chuong6_bai18", "chuong6_bai18", "chuong6_bai18", "chuong6_bai18", "chuong6_bai19", "chuong6_bai19", "chuong6_bai18", "chuong6_bai19",
  "chuong4_bai11", "chuong4_bai11", "chuong4_bai11", "chuong4_bai11", "chuong4_bai11", "chuong4_bai12", "chuong4_bai12", "chuong4_bai12", "chuong4_bai12", "chuong4_bai13", "chuong4_bai13", "chuong4_bai13", "chuong4_bai11", "chuong4_bai13", "chuong4_bai11", "chuong4_bai12", "chuong4_bai13"];
// Mỗi bộ là danh sách số thứ tự câu mẫu; chỗ nào là [a, b] thì mỗi đề bốc ngẫu nhiên một dạng. Bộ 1, 2: học kỳ 1, 2 (22 câu, 90 phút). Bộ 3 đến 8: chương I đến VI (12 - 2 - 3, 45 phút).
const day = (from, count) => Array.from({length: count}, (_, i) => from + i);
const BO = [null, day(0, 22), day(22, 22),
  [0, 1, 2, 3, 4, 5, 6, 44, 45, 46, 47, 48, 12, 13, 16, 17, 18],
  [9, 52, 53, 8, 49, 51, 7, 10, 50, 54, 55, 56, 15, 14, 21, 20, 19],
  [57, 58, 59, 60, 61, 62, 63, 11, 64, 65, 66, 67, 68, 69, 72, 70, 71],
  [[22, 102], [73, 103], [74, 104], [75, 105], [76, 106], [23, 107], [24, 108], [25, 109], [77, 110], [26, 111], [78, 112], [79, 113], [80, 114], [34, 115], [38, 116], [81, 117], [39, 118]],
  [27, 82, 83, 84, 28, 85, 86, 87, 29, 30, 31, 88, 35, 36, 40, 89, 41],
  [32, 33, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 37, 100, 43, 42, 101]];
const LA_MA = ['I', 'II', 'III', 'IV', 'V', 'VI'];
let khung = null;

function cau(index) {
  khung = khung || VB.parseScript(MAU).length && MAU.split(/^\\cau\n/m).slice(1).map(x => '\\cau\n' + x);
  for (let lan = 0; lan < 5; lan++) {
    const r = VB.generate(khung[index], 1, {shuffleTN: true, shuffleDS: false}).versions[0][0];
    if (r.failed || r.errors.length) continue;
    const part = {TN: 1, DS: 2, TLN: 3}[r.type];
    const q = {part, text: VB.toHTML(r.stem), bai: BAI[index], mau: index, sol: VB.toHTML(r.solution || '')};
    if (part === 1) { q.opts = r.options.map(o => VB.toHTML(o.text)); q.ans = r.options.findIndex(o => o.ok); }
    if (part === 2) {
      q.opts = r.items.map(o => VB.toHTML(o.text)); q.ans = r.items.map(o => o.truth);
      q.sol = r.items.map((o, i) => 'abcd'[i] + ') ' + VB.toHTML(o.sol)).join('<br>');
    }
    if (part === 3) q.ans = VB.stripDollar(r.answer);
    return q;
  }
  return null;
}

// Hai dạng quá giống nhau thì không cho vào cùng một đề: [đã có, tránh, thay bằng]
const TRANH = [[114, 81, 117]];  // hai câu ô tô phanh

function chonDang(bo) {
  const chon = bo.map(x => Array.isArray(x) ? x[Math.floor(Math.random() * x.length)] : x);
  return chon.map(x => (TRANH.find(([co, tranh]) => tranh === x && chon.includes(co)) || [0, 0, x])[2]);
}

// id = 700000 + (bộ - 1) * 10000 + số đề
function de(id) {
  const ky = Math.floor((id - 700000) / 10000) + 1;
  const dem = [0, 0, 0];
  const questions = chonDang(BO[ky]).map(cau);
  if (questions.some(q => !q)) return null;
  questions.forEach(q => { q.num = ++dem[q.part - 1]; });
  const exam = {id, ky, title: (ky === 1 ? 'Đề đổi số ' : ky === 2 ? 'Đề đổi số HK2 ' : `Đề Chương ${LA_MA[ky - 3]} số `) + id % 10000,
    sub: ky < 3 ? 'Toán 12 · 90 phút · 22 câu' : 'Toán 12 · 45 phút · 17 câu', doiSo: true, questions};
  if (ky > 2) Object.assign(exam, {phut: 45, heSo: 2});  // phần Đúng/Sai và Trả lời ngắn nhân đôi để tổng vẫn là 3 + 4 + 3 = 10 điểm
  return exam;
}
window.DoiSo = {cau, de};
})();
