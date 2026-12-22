/* Bộ đọc đề: .tex (khung V17 \begin{cau}, thẻ bo góc, ex_test) và JSON V17 → cấu trúc đề của app.
   Chỉ tải khi giáo viên mở trang Nạp đề. */
window.NapDe = (() => {
  'use strict';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  const NEED = (name, kind) => `<div class="fig" data-need="${esc(name)}" data-kind="${kind}"></div>`;

  // ---------- đọc nhóm { } ----------
  function skip(s, i) { while (i < s.length && /\s/.test(s[i])) i++; return i; }
  function group(s, i, open = '{', close = '}') {
    i = skip(s, i);
    if (s[i] !== open) return null;
    let depth = 0;
    for (let k = i; k < s.length; k++) {
      if (s[k] === '\\') { k++; continue; }
      if (s[k] === '{' && open !== '{') { const g = group(s, k); if (!g) return null; k = g.end - 1; continue; }
      if (s[k] === open) depth++;
      else if (s[k] === close && --depth === 0) return {text: s.slice(i + 1, k), end: k + 1};
    }
    return null;
  }
  // Tách mọi lệnh \name[..]{..}×n; trả về phần còn lại và danh sách tham số
  function take(s, name, n) {
    const found = [];
    const re = new RegExp('\\\\' + name + '(?![A-Za-z])\\*?', 'g');
    let out = '', last = 0, m;
    while ((m = re.exec(s))) {
      let i = m.index + m[0].length;
      const opt = group(s, i, '[', ']');
      if (opt) i = opt.end;
      const args = [];
      for (let k = 0; k < n; k++) { const g = group(s, i); if (!g) break; args.push(g.text); i = g.end; }
      if (args.length < n) continue;
      found.push(args);
      out += s.slice(last, m.index) + ' ';
      last = re.lastIndex = i;
    }
    return {rest: out + s.slice(last), found};
  }
  // Thay lệnh bằng nội dung tham số
  function unwrap(s, name, n, fn) {
    const re = new RegExp('\\\\' + name + '(?![A-Za-z])\\*?', 'g');
    for (let guard = 0; guard < 500; guard++) {
      re.lastIndex = 0;
      const m = re.exec(s);
      if (!m) break;
      let i = m.index + m[0].length;
      const opt = group(s, i, '[', ']');
      if (opt) i = opt.end;
      const args = [];
      for (let k = 0; k < n; k++) { const g = group(s, i); if (!g) break; args.push(g.text); i = g.end; }
      s = s.slice(0, m.index) + (args.length === n ? fn(...args) : '') + s.slice(i);
    }
    return s;
  }
  const stripComments = s => s.replace(/\r\n?/g, '\n').split('\n').map(line => {
    const m = /(^|[^\\])((?:\\\\)*)%/.exec(line);
    return m ? line.slice(0, m.index + m[1].length + m[2].length) + '\u0002' : line;
  }).join('\n').replace(/\u0002\n?[ \t]*/g, '');

  // ---------- bảng biến thiên ----------
  function splitTop(s, sep) {
    const out = [''];
    let depth = 0, math = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '\\') { out[out.length - 1] += c + (s[++i] ?? ''); continue; }
      if (c === '$') math = !math;
      if (c === '{') depth++;
      if (c === '}') depth--;
      if (c === sep && !depth && !math) out.push('');
      else out[out.length - 1] += c;
    }
    return out;
  }
  const bare = s => s.trim().replace(/^\{([\s\S]*)\}$/, '$1').replace(/\$/g, '').trim();
  function tkzTab(tikz) {
    const init = /\\tkzTabInit/.exec(tikz);
    if (!init) return null;
    let i = init.index + init[0].length;
    const opt = group(tikz, i, '[', ']'); if (opt) i = opt.end;
    const rowsG = group(tikz, i); if (!rowsG) return null;
    const ptsG = group(tikz, rowsG.end); if (!ptsG) return null;
    const labels = splitTop(rowsG.text, ',').map(x => bare(splitTop(x, '/')[0]));
    const points = splitTop(ptsG.text, ',').map(bare);
    const lines = take(tikz, 'tkzTabLine', 1).found.map(a => splitTop(a[0], ',').map(x => x.trim()));
    const vars = take(tikz, 'tkzTabVar', 1).found.map(a => splitTop(a[0], ','));
    if (lines.length !== 1 || vars.length > 1 || points.length < 2) return null;
    if (/\\tkzTab(Ima|Val|Tan|Slope)/.test(tikz)) return null;
    const n = points.length;
    const line = lines[0];
    while (line.length < 2 * n - 1) line.push('');
    const signs = [];
    for (let k = 0; k < n - 1; k++) {
      const sg = bare(line[2 * k + 1]).replace(/[−–]/g, '-');
      if (sg !== '+' && sg !== '-') return null;
      signs.push(sg);
    }
    const v = {points, signs, values: null, names: {x: labels[0], d: labels[1], f: labels[2]}};
    const bars = [];
    for (let k = 1; k < n - 1; k++) if (/^d/.test(bare(line[2 * k]))) bars.push(k);
    if (vars.length) {
      if (vars[0].length !== n) return null;
      v.values = [];
      for (let k = 0; k < n; k++) {
        const [pos, a, b] = splitTop(vars[0][k].trim(), '/').map(bare);
        if (/^[+-]D[+-]$/.test(pos) && b !== undefined && !v.split) { v.split = {index: k, leftValue: a}; v.values.push(b); }
        else if (/^[+-]$/.test(pos) && a) v.values.push(a);
        else return null;
      }
      const free = bars.filter(k => k !== v.split?.index);
      if (free.length > 1 || (free.length && v.split)) return null;
      if (free.length) v.undefinedAt = free[0];
    } else {
      if (bars.length > 1) return null;
      if (bars.length) v.undefinedAt = bars[0];
    }
    return v;
  }
  const inf = s => String(s ?? '').replace(/^\s*([+-]?)\s*(?:oo|∞|vc)\s*$/i, '$1\\infty').replace(/π|\bpi\b/g, '\\pi').replace(/\bsqrt\(([^)]*)\)/g, '\\sqrt{$1}');
  function mathVizTable(mv) {
    let {nodes, signs, marks = [], vals} = mv;
    const plain = s => String(s || '').replace(/&#39;|′|’/g, "'");
    if (mv.type === 'xetdau') {
      const rows = mv.rows || [];
      if (rows.length !== 1) return null;
      ({signs, marks = []} = rows[0]);
      mv = {...mv, dlabel: rows[0].label};
      vals = null;
    }
    if (!Array.isArray(nodes) || !Array.isArray(signs)) return null;
    const v = {points: nodes.map(inf), signs: signs.map(s => String(s).replace(/[−–]/g, '-')), values: null,
      names: {x: 'x', d: plain(mv.dlabel) || "f'(x)", f: plain(mv.flabel) || 'f(x)'}};
    const bars = marks.map((m, i) => m === '||' ? i : -1).filter(i => i > 0 && i < nodes.length - 1);
    if (vals) {
      v.values = [];
      for (let k = 0; k < vals.length; k++) {
        const x = vals[k] || {};
        if (x.l !== undefined && x.r !== undefined) {
          if (v.split) return null;
          v.split = {index: k, leftValue: inf(x.l)}; v.values.push(inf(x.r));
        } else v.values.push(inf(x.t));
      }
    }
    const free = bars.filter(k => k !== v.split?.index);
    if (free.length > 1 || (free.length && v.split)) return null;
    if (free.length) v.undefinedAt = free[0];
    return v;
  }

  // ---------- đồ thị MathViz ----------
  function compile(src) {
    const s = String(src).replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/\*\*/g, '^');
    const fns = {sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, log: Math.log, ln: Math.log, sqrt: Math.sqrt, abs: Math.abs};
    let i = 0;
    const fail = () => { throw new Error('Không đọc được công thức đồ thị: ' + src); };
    const eat = c => s[i] === c && (i++, true);
    function sum() { let a = product(); for (;;) { if (eat('+')) { const l = a, r = product(); a = x => l(x) + r(x); } else if (eat('-')) { const l = a, r = product(); a = x => l(x) - r(x); } else return a; } }
    function product() {
      let a = unary();
      for (;;) {
        if (eat('*')) { const l = a, r = unary(); a = x => l(x) * r(x); }
        else if (eat('/')) { const l = a, r = unary(); a = x => l(x) / r(x); }
        else if (i < s.length && /[a-z0-9(.]/i.test(s[i])) { const l = a, r = power(); a = x => l(x) * r(x); }
        else return a;
      }
    }
    function unary() { if (eat('-')) { const a = unary(); return x => -a(x); } eat('+'); return power(); }
    function power() { const b = atom(); if (eat('^')) { const e = unary(); return x => Math.pow(b(x), e(x)); } return b; }
    function atom() {
      if (eat('(')) { const a = sum(); if (!eat(')')) fail(); return a; }
      let m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (m) { i += m[0].length; const v = Number(m[0]); return () => v; }
      m = /^(sin|cos|tan|exp|log|ln|sqrt|abs)(?=\()/.exec(s.slice(i));
      if (m) { i += m[0].length + 1; const a = sum(); if (!eat(')')) fail(); const f = fns[m[1]]; return x => f(a(x)); }
      if (s.startsWith('pi', i)) { i += 2; return () => Math.PI; }
      if (eat('x')) return x => x;
      if (eat('e')) return () => Math.E;
      return fail();
    }
    const f = sum();
    if (i !== s.length) fail();
    return f;
  }
  function graph(mv) {
    const [x0, x1, y0, y1] = ['xmin', 'xmax', 'ymin', 'ymax'].map(k => Number(mv[k]));
    if (![x0, x1, y0, y1].every(Number.isFinite) || x1 <= x0 || y1 <= y0) return null;
    const W = 380, H = Math.min(380, Math.max(220, W * (y1 - y0) / (x1 - x0))), P = 24;
    const X = x => (P + (x - x0) / (x1 - x0) * (W - 2 * P)).toFixed(1), Y = y => (H - P - (y - y0) / (y1 - y0) * (H - 2 * P)).toFixed(1);
    const num = v => String(v).replace('-', '−').replace('.', ',');
    const text = (x, y, t, a = 'middle', st = '') => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="14" font-family="Times New Roman, serif" fill="#152620"${st}>${esc(t)}</text>`;
    const ax = Y(Math.min(y1, Math.max(y0, 0))), ay = X(Math.min(x1, Math.max(x0, 0)));
    let g = `<g stroke="#152620" stroke-width="1.3"><line x1="${P - 12}" y1="${ax}" x2="${W - P + 12}" y2="${ax}"/><line x1="${ay}" y1="${H - P + 12}" x2="${ay}" y2="${P - 12}"/></g>
      <g fill="#152620"><path d="M${W - P + 16} ${ax}l-9 -4v8z"/><path d="M${ay} ${P - 16}l-4 9h8z"/></g>`;
    g += text(W - P + 10, +ax + 17, 'x', 'middle', ' font-style="italic"') + text(+ay - 11, P - 6, 'y', 'middle', ' font-style="italic"') + text(+ay - 8, +ax + 15, 'O');
    (mv.dashTo || []).forEach(p => { g += `<path d="M${X(p.x)} ${ax}V${Y(p.y)}H${ay}" fill="none" stroke="#4d6158" stroke-dasharray="4 3"/>`; });
    (mv.asymptotes?.v || []).forEach(v => { g += `<line x1="${X(v)}" y1="${P - 10}" x2="${X(v)}" y2="${H - P + 10}" stroke="#9e352d" stroke-dasharray="5 4"/>`; });
    (mv.asymptotes?.h || []).forEach(v => { g += `<line x1="${P - 10}" y1="${Y(v)}" x2="${W - P + 10}" y2="${Y(v)}" stroke="#9e352d" stroke-dasharray="5 4"/>`; });
    const pieces = mv.pieces || [{fn: mv.fn, from: x0, to: x1}];
    for (const p of pieces) {
      const f = compile(p.fn), a = Math.max(x0, Number(p.from ?? x0)), b = Math.min(x1, Number(p.to ?? x1));
      let d = '', on = false;
      for (let k = 0; k <= 320; k++) {
        const x = a + (b - a) * k / 320, y = f(x), ok = Number.isFinite(y) && y >= y0 && y <= y1;
        if (ok) d += (on ? 'L' : 'M') + X(x) + ' ' + Y(y);
        on = ok;
      }
      if (d) g += `<path d="${d}" fill="none" stroke="#234ec0" stroke-width="2"/>`;
    }
    (mv.xticks || []).forEach(v => { if (v) g += `<line x1="${X(v)}" y1="${+ax - 3}" x2="${X(v)}" y2="${+ax + 3}" stroke="#152620"/>` + text(X(v), +ax + 17, num(v)); });
    (mv.yticks || []).forEach(v => { if (v) g += `<line x1="${+ay - 3}" y1="${Y(v)}" x2="${+ay + 3}" y2="${Y(v)}" stroke="#152620"/>` + text(+ay - 7, +Y(v) + 5, num(v), 'end'); });
    (mv.points || []).forEach(p => { g += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3.2" fill="#234ec0"/>`; });
    return `<div class="fig"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Math.round(H)}" width="${W}" height="${Math.round(H)}" role="img" aria-label="Đồ thị hàm số trong đề">${g}</svg></div>`;
  }

  // ---------- LaTeX → HTML ----------
  // ctx.variation nhận bảng đầu tiên của đề câu; bảng khác thành HTML tĩnh nhờ ctx.table
  function texToHtml(src, ctx) {
    const keep = [];
    const hold = html => { keep.push(html); return `\u0001${keep.length - 1}\u0001`; };
    let s = src;
    s = s.replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, tikz => {
      const v = tkzTab(tikz);
      if (v) return hold(ctx.addTable(v));
      ctx.tikz = (ctx.tikz || 0) + 1;
      return hold(NEED('Hình TikZ ' + ctx.tikz, 'tikz'));
    });
    s = unwrap(s, 'hinh', 1, f => hold(NEED(f.trim(), 'file')));
    s = unwrap(s, 'includegraphics', 1, f => hold(NEED(f.trim(), 'file')));
    s = unwrap(s, 'immini', 2, (a, b) => a + ' ' + b);
    s = unwrap(s, 'immini', 2, (a, b) => a + ' ' + b);
    s = s.replace(/\\begin\{(equation|align|gather|eqnarray|multline)(\*?)\}([\s\S]*?)\\end\{\1\2\}/g, (_, env, st, body) =>
      '$$' + (env === 'equation' || env === 'multline' ? body : `\\begin{aligned}${body}\\end{aligned}`) + '$$');
    // bảng số liệu
    s = s.replace(/\\begin\{tabular\}(?:\[[^\]]*\])?\s*(\{(?:[^{}]|\{[^{}]*\})*\})([\s\S]*?)\\end\{tabular\}/g, (_, spec, body) => {
      if (/\\multi(row|column)/.test(body)) { ctx.warn('Bảng có ô gộp, app chưa đọc được. Chụp bảng thành ảnh rồi chọn ở đây.'); return hold(NEED('Bảng có ô gộp', 'tikz')); }
      const math = [];
      const safe = body.replace(/\$[^$]*\$/g, m => { math.push(m); return `\u0003${math.length - 1}\u0003`; });
      const rows = safe.replace(/\\(hline|cline\{[^}]*\}|toprule|midrule|bottomrule)/g, '').split(/\\\\(?:\[[^\]]*\])?/).filter(r => r.trim());
      return hold('<div class="fig"><table aria-label="Bảng số liệu">' + rows.map(r => '<tr>' + r.split(/(?<!\\)&/).map(c =>
        '<td>' + texToHtml(c.replace(/\u0003(\d+)\u0003/g, (_2, i) => math[i]), ctx) + '</td>').join('') + '</tr>').join('') + '</table></div>');
    });
    s = s.replace(/(?<!\\)\$\$[\s\S]*?(?<!\\)\$\$|(?<!\\)\$[^$]*?(?<!\\)\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/g, m =>
      hold(esc(m.replace(/\s*\n\s*/g, ' ').replace(/\\rm\b/g, '\\mathrm').replace(/&quot;/g, '"')).replace(/&quot;/g, '"')));
    s = esc(s).replace(/&amp;/g, '&');
    s = s.replace(/\\(?:begin|end)\{(?:center|flushleft|flushright|minipage|multicols|tcolorbox)\}(?:\[[^\]]*\])*(?:\{[^}]*\})?/g, ' ');
    s = s.replace(/\\begin\{(?:itemize|enumerate|enumEX|listEX|itemchoice)\}(?:\[[^\]]*\])?(?:\{\d+\})?|\\end\{(?:itemize|enumerate|enumEX|listEX|itemchoice)\}/g, ' ')
      .replace(/\\(?:item|itemch)\b(?:\s*\[([^\]]*)\])?/g, (_, t) => '<br>' + (t ? t + ' ' : '• '));
    for (const [name, tag] of [['textbf', 'b'], ['textit', 'i'], ['emph', 'i'], ['underline', 'u']]) s = unwrap(s, name, 1, a => `<${tag}>${a}</${tag}>`);
    for (const name of ['text', 'textrm', 'textsf', 'mbox', 'fbox', 'centerline', 'indam', 'indamm']) s = unwrap(s, name, 1, a => a);
    for (const name of ['vspace', 'hspace', 'Needspace', 'label', 'setcounter', 'renewcommand', 'setlength', 'allowdisplaybreaks']) s = unwrap(s, name, /renew|setc|setl/.test(name) ? 2 : 1, () => '');
    s = s.replace(/\\(?:par|newline|break)(?![A-Za-z])|\\\\(?:\[[^\]]*\])?/g, '<br>')
      .replace(/\\(?:noindent|centering|hfill|hfil|small|footnotesize|large|normalsize|medskip|smallskip|bigskip|quad|qquad|allowdisplaybreaks|indent|bfseries|itshape|newpage|clearpage|displaystyle|haicot|True)(?![A-Za-z])/g, ' ')
      .replace(/\\(?:ldots|dots)(?![A-Za-z])/g, '…').replace(/\\([%$#_{}])/g, '$1').replace(/\\&/g, '&amp;').replace(/\\[ ,;:!]/g, ' ')
      .replace(/---?/g, '–').replace(/``|''/g, '"').replace(/~/g, ' ');
    const left = s.match(/\\[A-Za-z]+/g);
    if (left) ctx.warn('Còn lệnh LaTeX app chưa hiểu: ' + [...new Set(left)].slice(0, 4).join(', '));
    s = s.replace(/[{}]/g, '');
    s = s.replace(/\n\s*\n+/g, '<br>').replace(/\s+/g, ' ');
    for (let k = 0; k < 3; k++) s = s.replace(/\u0001(\d+)\u0001/g, (_, i) => keep[i]);
    return s.replace(/(?:\s*<br>\s*)+(?=<div class="fig")/g, ' ').replace(/(<div class="fig"[^>]*><\/div>|<\/table><\/div>)(?:\s*<br>)+/g, '$1 ')
      .replace(/^(?:\s*<br>)+|(?:<br>\s*)+$/g, '').replace(/(?:<br>\s*){2,}/g, '<br>').trim();
  }

  function number(raw) {
    let s = String(raw).replace(/\$/g, '').replace(/\{,\}/g, ',').replace(/[−–]/g, '-').replace(/\\(?:text|mathrm)\{[^}]*\}/g, '').replace(/\\[,;! ]/g, '').trim();
    const approx = s.split(/\\approx|≈/);
    s = approx[approx.length - 1].replace(/\s+/g, '').replace(/^\{([\s\S]*)\}$/, '$1');
    return s;
  }
  const isNumber = s => /^-?\d+(?:[.,]\d+)?$/.test(s);
  const TRUE = /^\s*(?:\{\s*)?\\True(?![A-Za-z])/;
  const dropTrue = s => s.replace(/\\True(?![A-Za-z])\s*/, '');

  function makeCtx(helpers, question, notes) {
    return {
      addTable(v) {
        if (question.variation || this.static) return helpers.table(v);
        question.variation = v;
        return '<div class="fig" data-variation></div>';
      },
      warn(t) { if (!notes.includes(t)) notes.push(t); }
    };
  }

  function fromTex(source, helpers) {
    const src = stripComments(source);
    const title = [...'AB'].map(k => new RegExp(`\\\\newcommand\\{\\\\tieude${k}\\}\\{([^}]*)\\}`).exec(src)?.[1]).filter(Boolean).join(' · ');
    const body = src.includes('\\begin{document}') ? src.slice(src.indexOf('\\begin{document}')) : src;
    const re = /\\begin\{(cau|ex|bt|vd|baitap)\}(?:\s*\[[^\]]*\])?([\s\S]*?)\\end\{\1\}/g;
    const questions = [], skipped = [];
    let m, order = 0;
    while ((m = re.exec(body))) {
      order++;
      let s = m[2];
      const q = {}, notes = [];
      let r = take(s, 'loigiai', 1); s = r.rest; const sol = r.found.map(a => a[0]).join('\n\n');
      let choice = null, tf = null, sa = null;
      for (const name of ['bonpa', 'haipa', 'motpa', 'choice']) { r = take(s, name, 4); if (r.found.length) { choice = r.found[0]; s = r.rest; } }
      for (const name of ['choiceTFt', 'choiceTFn', 'choiceTF']) { r = take(s, name, 4); if (r.found.length) { tf = r.found[0]; s = r.rest; } }
      r = take(s, 'y', 2); if (r.found.length) { tf = r.found.map(a => a[1]); s = r.rest; }
      for (const name of ['dapso', 'shortans']) { r = take(s, name, 1); if (r.found.length) { sa = r.found[0][0]; s = r.rest; } }
      const ctx = makeCtx(helpers, q, notes);
      const conv = (t, fixed) => { ctx.static = fixed; return texToHtml(t, ctx); };
      q.text = conv(s, false);
      if (choice) {
        const marks = choice.map(o => TRUE.test(o));
        q.part = 1; q.opts = choice.map(o => conv(dropTrue(o), true));
        q.ans = marks.filter(Boolean).length === 1 ? marks.indexOf(true) : -1;
        if (q.ans < 0) notes.push(marks.some(Boolean) ? 'Có nhiều hơn một \\True.' : 'Chưa có \\True ở phương án đúng.');
      } else if (tf) {
        q.part = 2; q.opts = tf.map(o => conv(dropTrue(o), true)); q.ans = tf.map(o => TRUE.test(o));
        if (!q.ans.some(Boolean)) notes.push('Không có ý nào gắn \\True. Kiểm tra lại đáp án.');
      } else if (sa !== null) {
        q.part = 3; q.ans = number(sa);
      } else { skipped.push(`Câu thứ ${order} trong tệp: không có phương án, ý đúng/sai hay đáp số (tự luận)`); continue; }
      q.sol = conv(sol, true);
      questions.push({q, notes});
    }
    if (!order) throw new Error('Không thấy câu nào. Tệp .tex cần dùng \\begin{cau} hoặc \\begin{ex}.');
    return {title, questions, skipped};
  }

  function fromJson(source, helpers) {
    let raw = source.trim();
    const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(raw);
    if (fence) raw = fence[1];
    let data;
    try { data = JSON.parse(raw); } catch (e) { throw new Error('JSON bị lỗi cú pháp: ' + e.message); }
    const list = Array.isArray(data) ? data : data.questions;
    const kinds = {mcq: 1, tf: 2, sa: 3, 1: 1, 2: 2, 3: 3};
    const items = [], skipped = [];
    if (Array.isArray(list)) {
      list.forEach((c, i) => {
        const part = kinds[c?.type] || (c?.barem ? 0 : c?.part || (c?.stmts ? 2 : c?.opts ? 1 : 3));
        if (part && c) items.push([part, c]); else skipped.push(`Câu thứ ${i + 1}: tự luận`);
      });
    } else {
      for (const k of ['mcq', 'tf', 'sa']) (data[k] || []).forEach(c => items.push([kinds[k], c]));
      (data.tl || []).forEach((_, i) => skipped.push(`Tự luận câu ${i + 1}`));
    }
    if (!items.length) throw new Error('Không thấy câu nào trong JSON (cần mcq, tf, sa hoặc questions).');
    const questions = items.map(([part, c]) => {
      const q = {part}, notes = [], ctx = makeCtx(helpers, q, notes);
      const conv = (html, fixed) => {
        ctx.static = fixed;
        const t = document.createElement('template');
        t.innerHTML = helpers.math(String(html ?? '').replace(/\n/g, '<br>'));
        t.content.querySelectorAll('[data-mathviz]').forEach(node => {
          let out = null;
          try {
            const mv = JSON.parse(node.getAttribute('data-mathviz'));
            if (mv.type === 'dothi') out = graph(mv);
            else { const v = mathVizTable(mv); out = v && ctx.addTable(v); }
          } catch (e) { notes.push('Không dựng được hình MathViz: ' + e.message); }
          node.outerHTML = out || NEED('Hình MathViz', 'tikz');
        });
        t.content.querySelectorAll('.bo-sung-hinh').forEach(node => { node.outerHTML = NEED(c._moTaHinh ? 'Hình: ' + c._moTaHinh : 'Hình cần bổ sung', 'tikz'); });
        return t.innerHTML.replace(/(?:<br>\s*)+(?=<div class="fig")/g, '').trim();
      };
      q.text = conv(c.q ?? c.text, false);
      if (part === 1) {
        q.opts = (c.opts || []).map(o => conv(o, true));
        q.ans = typeof c.ans === 'string' && /^[A-D]$/i.test(c.ans) ? 'ABCD'.indexOf(c.ans.toUpperCase()) : c.ans;
      } else if (part === 2) {
        const st = c.stmts || (c.opts || []).map((t, i) => ({t, ans: c.ans?.[i]}));
        q.opts = st.map(x => conv(x.t, true)); q.ans = st.map(x => x.ans);
      } else {
        const all = String(c.ans ?? '').split('|').map(number);
        q.ans = all.find(a => isNumber(a) && a.length <= 4) ?? all[0];
      }
      q.sol = conv(c.exp ?? c.sol, true);
      if (c._nghiNgo) notes.push('Câu được đánh dấu nghi ngờ, cần xem lại đáp án.');
      return {q, notes};
    });
    return {title: data.title || '', questions, skipped};
  }

  // Bỏ mã chạy được khỏi nội dung nạp vào
  function clean(html, math) {
    const t = document.createElement('template');
    t.innerHTML = math(html);
    t.content.querySelectorAll('script, iframe, object, embed, link, style, form, foreignObject').forEach(n => n.remove());
    t.content.querySelectorAll('*').forEach(n => [...n.attributes].forEach(a => {
      if (/^on/i.test(a.name) || (/^(href|src|xlink:href)$/i.test(a.name) && !/^(data:image\/|https:|#)/i.test(a.value.trim()))) n.removeAttribute(a.name);
    }));
    return t.innerHTML.replace(/<div class="fig" data-variation=""><\/div>/g, '<div class="fig" data-variation></div>');
  }

  function parse(name, text, helpers) {
    const json = /\.json$/i.test(name) || /^\s*(?:```(?:json)?\s*)?[{[]\s*["{]/.test(text);
    const out = json ? fromJson(text, helpers) : fromTex(text, helpers);
    const counts = [0, 0, 0];
    const sorted = out.questions.map((x, i) => ({...x, i})).sort((a, b) => a.q.part - b.q.part || a.i - b.i);
    const notes = [];
    const questions = sorted.map(({q, notes: ns}, i) => {
      q.num = ++counts[q.part - 1];
      for (const k of ['text', 'sol']) q[k] = clean(q[k], helpers.math);
      if (q.opts) q.opts = q.opts.map(o => clean(o, helpers.math));
      ns.forEach(message => notes.push({index: i, message}));
      return q;
    });
    return {title: out.title || name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), questions, skipped: out.skipped, notes};
  }

  // Các chỗ còn thiếu ảnh. field: text | sol | opt0..3
  function needs(exam) {
    const list = [];
    exam.questions.forEach((q, index) => {
      [['text', q.text], ...(q.opts || []).map((o, i) => ['opt' + i, o]), ['sol', q.sol]].forEach(([field, html]) => {
        for (const m of String(html).matchAll(/<div class="fig" data-need="([^"]*)" data-kind="(\w+)"><\/div>/g)) list.push({index, field, name: m[1], tag: m[0]});
      });
    });
    return list;
  }
  function fill(exam, need, dataUrl, alt) {
    const q = exam.questions[need.index];
    const html = dataUrl ? `<div class="fig"><img src="${dataUrl}" alt="${esc(alt)}"></div>` : '';
    if (need.field.startsWith('opt')) { const i = Number(need.field.slice(3)); q.opts[i] = q.opts[i].replace(need.tag, () => html); }
    else q[need.field] = q[need.field].replace(need.tag, () => html);
  }
  // Thu nhỏ ảnh để tệp đề nhẹ
  async function shrink(file, max = 900) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      const png = c.toDataURL('image/png'), webp = c.toDataURL('image/webp', 0.9);
      return webp.startsWith('data:image/webp') && webp.length < png.length ? webp : png;
    } finally { URL.revokeObjectURL(url); }
  }
  const baseName = s => s.split(/[\\/]/).pop().replace(/\.[a-z]+$/i, '').toLowerCase();
  return {parse, needs, fill, shrink, baseName};
})();
