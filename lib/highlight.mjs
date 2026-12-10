/**
 * 零依赖语法高亮
 * ------------------------------------------------------------------
 * 只用一次从左到右的词法扫描，把代码切成 关键字 / 字符串 / 注释 / 数字 等
 * 片段，再包上 <span class="tok-*">。不追求编辑器级精确，追求「看起来像那么
 * 回事」且绝不吞字符：扫描失败的位置一律按普通文本输出。
 */

export const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const KEYWORDS = {
  js: 'abstract any as async await break case catch class const continue debugger declare default delete do else enum export extends false finally for from function get if implements import in infer instanceof interface is keyof let namespace never new null of package private protected public readonly return satisfies set static super switch symbol this throw true try type typeof undefined unique unknown var void while with yield',
  py: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield match case self cls print',
  c: 'auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while',
  cpp: 'alignas alignof and asm auto bool break case catch char class const constexpr const_cast continue decltype default delete do double dynamic_cast else enum explicit export extern false float for friend goto if inline int long mutable namespace new noexcept nullptr operator private protected public register reinterpret_cast return short signed sizeof static static_cast struct switch template this throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t while',
  java: 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public record return sealed short static strictfp super switch synchronized this throw throws transient try var void volatile while true false null',
  go: 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false iota make new len cap append copy delete panic recover string int int8 int16 int32 int64 uint float32 float64 bool byte rune error any',
  rust: 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while Some None Ok Err String Vec Option Result',
  sh: 'if then else elif fi for while until do done case esac function return export local readonly source echo cd exit set unset read printf test alias unalias declare typeset shift trap true false',
  sql: 'select from where insert into values update set delete create table alter drop index join left right inner outer full on group by order limit offset having union all as and or not null is like in between distinct count sum avg min max asc desc primary key foreign references default',
  yaml: 'true false null yes no on off',
};

const LITERALS = {
  js: 'true false null undefined NaN Infinity',
  py: 'True False None self cls',
  c: 'NULL true false',
  cpp: 'true false nullptr NULL',
  java: 'true false null',
  go: 'true false nil iota',
  rust: 'true false None Some Ok Err',
  sh: 'true false',
  sql: 'null true false',
};

const wordSet = (s) => new Set((s || '').split(/\s+/).filter(Boolean));

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 各语言的注释风格 */
const COMMENT_STYLE = {
  py: { line: '#' },
  sh: { line: '#' },
  sql: { line: '--', block: ['/*', '*/'] },
  default: { line: '//', block: ['/*', '*/'], meta: true },
};

const span = (cls, text) => (text ? `<span class="tok-${cls}">${escapeHtml(text)}</span>` : '');

/** 语言别名 -> 内部家族 */
const ALIASES = {
  javascript: 'js', jsx: 'js', mjs: 'js', cjs: 'js', ts: 'js', typescript: 'js', tsx: 'js',
  python: 'py', py3: 'py', python3: 'py',
  c: 'c', h: 'c',
  cpp: 'cpp', 'c++': 'cpp', cc: 'cpp', hpp: 'cpp', cxx: 'cpp',
  java: 'java',
  golang: 'go',
  rs: 'rust',
  bash: 'sh', shell: 'sh', zsh: 'sh', console: 'sh', powershell: 'sh', ps1: 'sh',
  mysql: 'sql', postgresql: 'sql', sqlite: 'sql',
  yml: 'yaml',
  htm: 'html', xml: 'html', vue: 'html', svg: 'html',
  scss: 'css', less: 'css',
  jsonc: 'json', json5: 'json',
  patch: 'diff',
};

const WORD = /[A-Za-z_$][\w$]*/y;

/** C 语言族（含 JS/TS/Python 之外的绝大多数语言）的扫描器 */
function scanCLike(code, lang) {
  const keywords = wordSet(KEYWORDS[lang]);
  const literals = wordSet(LITERALS[lang]);
  const out = [];
  let plain = '';
  let i = 0;

  const flush = () => {
    if (plain) {
      out.push(escapeHtml(plain));
      plain = '';
    }
  };

  const style = COMMENT_STYLE[lang] || COMMENT_STYLE.default;
  const rules = [];
  if (style.block) {
    rules.push([
      'comment',
      new RegExp(`${escapeRe(style.block[0])}[\\s\\S]*?(?:${escapeRe(style.block[1])}|$)`, 'y'),
    ]);
  }
  if (style.line) rules.push(['comment', new RegExp(`${escapeRe(style.line)}[^\\n]*`, 'y')]);
  if (style.meta) {
    rules.push(['meta', /^[ \t]*#[ \t]*(?:include|define|pragma|if|ifdef|ifndef|else|endif|import|from)\b[^\n]*/my]);
  }
  if (lang === 'py') rules.push(['string', /"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)/y]);
  rules.push([
    'string',
    /"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?|`(?:\\[\s\S]|[^`\\])*`?/y,
  ]);
  rules.push([
    'number',
    /\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?)(?:[uUlLfFn]+)?\b/y,
  ]);
  rules.push(['word', WORD]);
  rules.push(['punct', /[^\s\w]/y]);

  while (i < code.length) {
    const ch = code[i];
    if (ch === '\n') {
      plain += '\n';
      i += 1;
      continue;
    }
    let matched = false;
    for (const [type, re] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (!m || m.index !== i || !m[0]) continue;
      const text = m[0];
      matched = true;
      if (type === 'word') {
        const next = code[i + text.length];
        const lookup = lang === 'sql' ? text.toLowerCase() : text;
        if (keywords.has(lookup)) {
          flush();
          out.push(span('kw', text));
        } else if (literals.has(lookup)) {
          flush();
          out.push(span('lit', text));
        } else if (next === '(') {
          flush();
          out.push(span('fn', text));
        } else if (/^[A-Z]/.test(text)) {
          flush();
          out.push(span('type', text));
        } else {
          plain += text;
        }
      } else {
        flush();
        out.push(span(type, text));
      }
      i += text.length;
      break;
    }
    if (!matched) {
      plain += ch;
      i += 1;
    }
  }
  flush();
  return out.join('');
}

/** JSON：键名、字符串、数字、布尔值 */
function scanJson(code) {
  const out = [];
  let plain = '';
  let i = 0;
  const rules = [
    ['string', /"(?:\\[\s\S]|[^"\\\n])*"?/y],
    ['number', /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/y],
    ['lit', /\b(?:true|false|null)\b/y],
    ['punct', /[^\s\w]/y],
  ];
  while (i < code.length) {
    const ch = code[i];
    if (ch === '\n') { plain += '\n'; i += 1; continue; }
    let matched = false;
    for (const [type, re] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (!m || m.index !== i || !m[0]) continue;
      const text = m[0];
      if (type === 'string') {
        // 后面跟冒号的字符串是键
        const rest = code.slice(i + text.length);
        const isKey = /^\s*:/.test(rest);
        out.push(plain); plain = '';
        out.push(span(isKey ? 'key' : 'str', text));
      } else {
        out.push(plain); plain = '';
        out.push(span(type, text));
      }
      matched = true;
      i += text.length;
      break;
    }
    if (!matched) { plain += ch; i += 1; }
  }
  out.push(plain);
  return out.join('');
}

/** HTML / XML：标签、属性、注释 */
function scanHtml(code) {
  const out = [];
  let i = 0;
  let plain = '';
  const rules = [
    ['comment', /<!--[\s\S]*?(?:-->|$)/y],
    ['doctype', /<![^>]*>/y],
    ['tag', /<\/?[a-zA-Z][\w:.-]*/y],
    ['string', /"[^"]*"|'[^']*'/y],
    ['attr', /[a-zA-Z_:@][\w:.-]*(?=\s*=)/y],
    ['punct', /[<>=/]/y],
  ];
  while (i < code.length) {
    const ch = code[i];
    if (ch === '\n') { plain += '\n'; i += 1; continue; }
    let matched = false;
    for (const [type, re] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (!m || m.index !== i || !m[0]) continue;
      out.push(plain); plain = '';
      out.push(span(type, m[0]));
      matched = true;
      i += m[0].length;
      break;
    }
    if (!matched) { plain += ch; i += 1; }
  }
  out.push(plain);
  return out.join('');
}

/** CSS：注释、选择器、属性、数值 */
function scanCss(code) {
  const out = [];
  let i = 0;
  let plain = '';
  const rules = [
    ['comment', /\/\*[\s\S]*?(?:\*\/|$)/y],
    ['string', /"[^"\n]*"|'[^'\n]*'/y],
    ['at', /@[\w-]+/y],
    ['prop', /[-a-zA-Z]+(?=\s*:)/y],
    ['color', /#[0-9a-fA-F]{3,8}\b/y],
    ['number', /\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|s|ms|deg|fr)?\b/y],
    ['punct', /[{}:;,()>+~*]/y],
  ];
  while (i < code.length) {
    const ch = code[i];
    if (ch === '\n') { plain += '\n'; i += 1; continue; }
    let matched = false;
    for (const [type, re] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (!m || m.index !== i || !m[0]) continue;
      out.push(plain); plain = '';
      out.push(span(type, m[0]));
      matched = true;
      i += m[0].length;
      break;
    }
    if (!matched) { plain += ch; i += 1; }
  }
  out.push(plain);
  return out.join('');
}

/** diff：整行着色 */
function scanDiff(code) {
  return code
    .split('\n')
    .map((line) => {
      if (/^(\+\+\+|---)/.test(line)) return span('meta', line);
      if (/^@@/.test(line)) return span('comment', line);
      if (/^\+/.test(line)) return span('add', line);
      if (/^-/.test(line)) return span('del', line);
      if (/^diff |^index /.test(line)) return span('meta', line);
      return escapeHtml(line);
    })
    .join('\n');
}

/** 把带标签的 HTML 按行拆开，保证跨行 span 被正确闭合再重开 */
function splitLines(html) {
  const lines = [];
  const stack = [];
  let cur = '';
  let i = 0;
  while (i < html.length) {
    const ch = html[i];
    if (ch === '<') {
      const end = html.indexOf('>', i);
      if (end === -1) { cur += html.slice(i); break; }
      const tag = html.slice(i, end + 1);
      cur += tag;
      if (tag.startsWith('</')) stack.pop();
      else if (!tag.endsWith('/>')) stack.push(tag);
      i = end + 1;
      continue;
    }
    if (ch === '\n') {
      cur += '</span>'.repeat(stack.length);
      lines.push(cur);
      cur = stack.join('');
      i += 1;
      continue;
    }
    cur += ch;
    i += 1;
  }
  lines.push(cur);
  return lines;
}

/**
 * 高亮入口
 * @param {string} code 原始代码
 * @param {string} lang 语言标识（可空）
 * @returns {string[]} 每一行的 HTML（不含换行符）
 */
export function highlightCode(code, lang = '') {
  const key = String(lang || '').toLowerCase().trim();
  const normalized = ALIASES[key] || key;
  const src = String(code).replace(/\r\n?/g, '\n').replace(/\t/g, '    ');

  let html;
  if (!normalized || normalized === 'text' || normalized === 'plain' || normalized === 'txt' || normalized === 'md' || normalized === 'markdown') {
    return src.split('\n').map((l) => escapeHtml(l));
  } else if (normalized === 'json') {
    html = scanJson(src);
  } else if (normalized === 'html') {
    html = scanHtml(src);
  } else if (normalized === 'css') {
    html = scanCss(src);
  } else if (normalized === 'diff') {
    html = scanDiff(src);
  } else if (KEYWORDS[normalized]) {
    html = scanCLike(src, normalized);
  } else {
    return src.split('\n').map((l) => escapeHtml(l));
  }

  const lines = splitLines(html);
  // 去掉尾部空行带来的噪声
  while (lines.length > 1 && lines[lines.length - 1].trim() === '') lines.pop();
  return lines;
}
