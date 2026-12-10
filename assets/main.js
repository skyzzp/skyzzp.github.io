/* ==========================================================================
   站点交互：主题切换 / 搜索 / 目录高亮 / 阅读进度 / 复制代码 / 回到顶部
   原生 JS，无依赖。
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var $ = function (sel, root) { return (root || doc).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); };
  var base = (doc.body && doc.body.dataset.base) || '';
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var url = function (path) {
    if (!path) return base || '/';
    if (/^(?:[a-z]+:)?\/\//i.test(path) || path.indexOf('mailto:') === 0) return path;
    return base + path;
  };

  /* ---------------- 主题：浅 / 深 / 跟随系统 三循环 ---------------- */
  var THEME_KEY = 'blog-theme';
  var THEME_ORDER = ['light', 'dark', 'system'];
  var root = doc.documentElement;
  var mqDark = window.matchMedia('(prefers-color-scheme: dark)');

  function resolveTheme(pref) {
    if (pref === 'system') return mqDark.matches ? 'dark' : 'light';
    return pref === 'dark' ? 'dark' : 'light';
  }

  var themeTimer = null;
  function applyTheme(pref) {
    var resolved = resolveTheme(pref);
    root.classList.add('theme-switching');
    clearTimeout(themeTimer);
    themeTimer = setTimeout(function () { root.classList.remove('theme-switching'); }, 350);
    root.dataset.theme = resolved;
    root.dataset.themePref = pref;
    try { localStorage.setItem(THEME_KEY, pref); } catch (e) { /* 隐私模式忽略 */ }
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0c0c0c' : '#fbfbfb');
    var name = pref === 'light' ? 'Light' : pref === 'dark' ? 'Dark' : 'System · ' + (resolved === 'dark' ? 'Dark' : 'Light');
    var label = $('#theme-label');
    if (label) label.textContent = '◐ Theme · ' + name;
    var btn = $('#theme-toggle');
    if (btn) {
      btn.setAttribute('aria-pressed', resolved === 'dark' ? 'true' : 'false');
      btn.setAttribute('aria-label', '主题：' + name + '，点击切换');
    }
    if (window.__drawDither) window.__drawDither();
  }

  function cycleTheme() {
    var cur = root.dataset.themePref || 'light';
    var next = THEME_ORDER[(THEME_ORDER.indexOf(cur) + 1) % THEME_ORDER.length];
    applyTheme(next);
    return next;
  }

  applyTheme(root.dataset.themePref && THEME_ORDER.indexOf(root.dataset.themePref) > -1 ? root.dataset.themePref : 'light');

  var toggle = $('#theme-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () { cycleTheme(); });
  }
  if (mqDark.addEventListener) {
    mqDark.addEventListener('change', function () {
      if (root.dataset.themePref === 'system') applyTheme('system');
    });
  }

  /* ---------------- 顶部状态 / 返回顶部 / 进度 ---------------- */
  var header = $('.site-header');
  var toTop = $('#to-top');
  var progress = $('#progress');
  var postBody = $('.post-main');
  var ticking = false;

  function onScroll() {
    var y = window.scrollY || doc.documentElement.scrollTop;
    if (header) header.classList.toggle('is-scrolled', y > 8);
    if (toTop) toTop.classList.toggle('is-visible', y > 600);
    if (progress && postBody) {
      var rect = postBody.getBoundingClientRect();
      var total = rect.height - window.innerHeight + 160;
      var passed = Math.min(Math.max(-rect.top + 120, 0), Math.max(total, 1));
      progress.style.width = (total > 0 ? (passed / total) * 100 : 0) + '%';
    }
    ticking = false;
  }

  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScroll);
    }
  }, { passive: true });

  onScroll();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
  }

  /* ---------------- 移动端菜单 ---------------- */
  var menuToggle = $('#menu-toggle');
  if (menuToggle) {
    menuToggle.addEventListener('click', function () {
      doc.body.classList.toggle('menu-open');
      var open = doc.body.classList.contains('menu-open');
      menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $$('.nav a').forEach(function (a) {
      a.addEventListener('click', function () { doc.body.classList.remove('menu-open'); });
    });
  }

  /* ---------------- 复制 ---------------- */
  function flashCopied(btn) {
    var label = $('.copy-label', btn);
    if (!btn.dataset.idleLabel) {
      btn.dataset.idleLabel = label ? label.textContent : btn.textContent;
    }
    if (label) label.textContent = '已复制';
    else btn.textContent = '已复制';
    btn.classList.add('is-done');
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(function () {
      if (label) label.textContent = btn.dataset.idleLabel;
      else btn.textContent = btn.dataset.idleLabel;
      btn.classList.remove('is-done');
    }, 1600);
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    var ta = doc.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;top:-9999px;opacity:0';
    doc.body.appendChild(ta);
    ta.select();
    try { doc.execCommand('copy'); done(); } catch (e) { /* ignore */ }
    doc.body.removeChild(ta);
  }

  $$('.code-block').forEach(function (block) {
    var btn = $('.code-copy', block);
    if (!btn) return;
    btn.addEventListener('click', function () {
      var lines = $$('.cl', block).map(function (l) { return l.textContent; });
      copyText(lines.join('\n'), function () { flashCopied(btn); });
    });
  });

  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      copyText(btn.getAttribute('data-copy') || '', function () { flashCopied(btn); });
    });
  });

  /* ---------------- 404 随机文案 ---------------- */
  var quip = $('.error-quip');
  if (quip) {
    var quips = [
      'segmentation fault (core dumped)',
      '404: file not found',
      'command not found: this-page',
      '连接已断开，回到上一站再试。',
    ];
    quip.textContent = quips[Math.floor(Math.random() * quips.length)];
  }

  /* ---------------- 目录高亮 ---------------- */
  var tocLinks = $$('.toc a');
  if (tocLinks.length) {
    var targets = tocLinks
      .map(function (a) {
        var id = decodeURIComponent((a.getAttribute('href') || '').replace(/^#/, ''));
        var el = doc.getElementById(id);
        return el ? { link: a, el: el } : null;
      })
      .filter(Boolean);

    var setActive = function (link) {
      tocLinks.forEach(function (a) { a.classList.toggle('is-active', a === link); });
    };

    var updateToc = function () {
      var current = null;
      var offset = 120;
      for (var i = 0; i < targets.length; i += 1) {
        if (targets[i].el.getBoundingClientRect().top <= offset) current = targets[i];
      }
      if (current) setActive(current.link);
      else setActive(null);
    };

    window.addEventListener('scroll', updateToc, { passive: true });
    updateToc();
  }

  /* ---------------- 搜索 ---------------- */
  var modal = $('#search');
  if (!modal) return;
  var input = $('#search-input');
  var resultsEl = $('#search-results');
  var openBtn = $('#search-open');
  var index = null;
  var loading = false;
  var cursor = -1;
  var currentItems = [];

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function highlight(text, q) {
    var safe = escapeHtml(text);
    if (!q) return safe;
    var pattern = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safe.replace(new RegExp(pattern, 'gi'), function (m) { return '<mark>' + m + '</mark>'; });
  }

  function loadIndex() {
    if (index || loading) return;
    loading = true;
    fetch(url('/search.json'))
      .then(function (r) { return r.json(); })
      .then(function (data) { index = data; loading = false; runSearch(); })
      .catch(function () { index = []; loading = false; runSearch(); });
  }

  function openSearch() {
    modal.hidden = false;
    doc.body.style.overflow = 'hidden';
    setTimeout(function () { input.focus(); }, 30);
    loadIndex();
  }

  function closeSearch() {
    modal.hidden = true;
    doc.body.style.overflow = '';
    if (openBtn) openBtn.focus();
  }

  if (openBtn) openBtn.addEventListener('click', openSearch);
  $$('[data-open-search]').forEach(function (btn) {
    if (btn !== openBtn) btn.addEventListener('click', openSearch);
  });

  modal.addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) closeSearch();
  });

  doc.addEventListener('keydown', function (e) {
    var isInput = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '').toUpperCase());
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      modal.hidden ? openSearch() : closeSearch();
    } else if (e.key === '/' && !isInput && modal.hidden) {
      e.preventDefault();
      openSearch();
    } else if (e.key === 'Escape' && !modal.hidden) {
      closeSearch();
    }
  });

  function render(items, q) {
    currentItems = items;
    cursor = -1;
    if (!items.length) {
      resultsEl.innerHTML = '<li class="search-empty">没有找到匹配的文章</li>';
      return;
    }
    resultsEl.innerHTML = items
      .map(function (item) {
        var meta = [item.date, (item.tags || []).slice(0, 2).map(function (t) { return '#' + t; }).join(' ')]
          .filter(Boolean)
          .join(' · ');
        return (
          '<li><a href="' + url(item.url) + '">' +
          '<span class="r-title">' + highlight(item.title, q) + '</span>' +
          '<span class="r-meta">' + escapeHtml(meta) + '</span>' +
          '</a></li>'
        );
      })
      .join('');
  }

  function runSearch() {
    var q = input.value.trim().toLowerCase();
    if (!index) {
      resultsEl.innerHTML = '<li class="search-empty">加载中…</li>';
      return;
    }
    if (!q) {
      render(index.slice(0, 8), '');
      return;
    }
    var scored = [];
    index.forEach(function (item) {
      var title = item.title.toLowerCase();
      var tags = (item.tags || []).join(' ').toLowerCase();
      var text = (item.text || '').toLowerCase();
      var score = 0;
      if (title.indexOf(q) === 0) score += 100;
      else if (title.indexOf(q) > -1) score += 60;
      if (tags.indexOf(q) > -1) score += 30;
      if (text.indexOf(q) > -1) score += 10;
      if (score > 0) scored.push({ item: item, score: score });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    render(scored.slice(0, 12).map(function (s) { return s.item; }), q);
  }

  var timer = null;
  input.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(runSearch, 110);
  });

  input.addEventListener('keydown', function (e) {
    var links = $$('a', resultsEl);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!links.length) return;
      cursor = e.key === 'ArrowDown'
        ? (cursor + 1) % links.length
        : (cursor - 1 + links.length) % links.length;
      links.forEach(function (l, i) { l.parentNode.classList.toggle('is-selected', i === cursor); });
      links[cursor].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      if (cursor > -1 && links[cursor]) window.location.href = links[cursor].href;
      else if (links[0]) window.location.href = links[0].href;
    }
  });

  /* 页面加载后预取索引，搜索打开更快 */
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(loadIndex, { timeout: 4000 });
  } else {
    setTimeout(loadIndex, 2000);
  }

  /* ---------------- Hero dither（像素点阵，跟随鼠标或触点） ---------------- */
  (function () {
    var cv = $('#dither');
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    var hero = cv.parentElement;
    var touchScreen = window.matchMedia('(any-pointer: coarse), (max-width: 760px)');
    var pointer = null;
    var drawPending = false;
    function drawDither() {
      var host = cv.parentElement;
      if (!host) return;
      var w = host.offsetWidth, h = host.offsetHeight;
      if (!w || !h) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      var dark = root.dataset.theme === 'dark';
      var cell = 9;
      var showHighlight = touchScreen.matches || navigator.maxTouchPoints > 0;
      var xFocus = pointer ? pointer.x : showHighlight ? w * 0.72 : -999;
      var yFocus = pointer ? pointer.y : showHighlight ? h * 0.25 : -999;
      for (var x = cell / 2; x < w; x += cell) {
        for (var y = cell / 2; y < h; y += cell) {
          var dMouse = Math.hypot(x - xFocus, y - yFocus);
          var base = 0.1 + 0.07 * Math.sin(x * 0.012 + y * 0.02);
          var near = Math.max(0, 1 - dMouse / 220);
          var a = Math.min(0.6, base + near * 0.55);
          if (a < 0.12) continue;
          ctx.fillStyle = dark
            ? 'rgba(242,242,238,' + (near > 0.3 ? a : 0.18) + ')'
            : 'rgba(19,19,17,' + a + ')';
          var s = near > 0.45 ? cell * 0.62 : cell * 0.34;
          ctx.fillRect(x - s / 2, y - s / 2, s, s);
        }
      }
    }
    window.__drawDither = drawDither;
    function scheduleDraw() {
      if (drawPending) return;
      drawPending = true;
      window.requestAnimationFrame(function () {
        drawPending = false;
        drawDither();
      });
    }
    function moveFocus(point) {
      var bounds = cv.getBoundingClientRect();
      pointer = { x: point.clientX - bounds.left, y: point.clientY - bounds.top };
      scheduleDraw();
    }
    if (reduced) {
      window.addEventListener('resize', drawDither);
      drawDither();
      return;
    }
    hero.addEventListener('pointerdown', moveFocus);
    hero.addEventListener('pointermove', moveFocus);
    hero.addEventListener('pointerleave', function (event) {
      if (event.pointerType === 'touch') return;
      pointer = null;
      scheduleDraw();
    });
    function trackTouch(event) {
      if (event.targetTouches.length === 1) moveFocus(event.targetTouches[0]);
    }
    hero.addEventListener('touchstart', trackTouch, { passive: true });
    hero.addEventListener('touchmove', trackTouch, { passive: true });
    window.addEventListener('resize', drawDither);
    drawDither();
  })();

  /* ---------------- 首页交互终端 ---------------- */
  (function () {
    var termBody = $('#termBody'), termForm = $('#termForm'), termInput = $('#termInput');
    if (!termBody || !termForm || !termInput) return;
    var typingTimer = null;
    function esc(s) { return String(s).replace(/</g, '&lt;'); }
    function termPrint(html) {
      var div = doc.createElement('div');
      div.className = 't-line';
      div.innerHTML = html;
      termBody.appendChild(div);
      termBody.scrollTop = termBody.scrollHeight;
      return div;
    }
    function typeLines(lines, done) {
      clearInterval(typingTimer);
      var i = 0;
      var step = function () {
        if (i >= lines.length) { clearInterval(typingTimer); if (done) done(); return; }
        termPrint(lines[i++]);
      };
      typingTimer = setInterval(step, reduced ? 10 : 110);
      step();
    }
    function bootTerm(silent) {
      var lines = [
        '<span class="t-wht">BLOG</span> <span class="t-dim">v1 — 零依赖静态博客</span>',
        '<span class="t-dim">输入 </span><span class="t-acc">help</span><span class="t-dim"> 查看可用命令，或直接描述任务。</span>',
        '',
      ];
      if (silent) lines.forEach(termPrint); else typeLines(lines);
    }
    function postTitles() {
      return $$('.post-card-title').map(function (el) { return el.textContent.trim(); }).filter(Boolean);
    }
    function runCommand(raw) {
      clearInterval(typingTimer);
      var cmd = (raw || '').trim();
      var low = cmd.toLowerCase();
      termPrint('<span class="t-acc">›</span> <span class="t-wht">' + esc(cmd) + '</span>');
      if (!cmd) return;
      if (low === 'help') {
        typeLines([
          '<span class="t-acc">可用命令</span>',
          '  <span class="t-wht">help</span>     显示这份帮助',
          '  <span class="t-wht">posts</span>    列出首页文章',
          '  <span class="t-wht">theme</span>    循环切换浅色 / 深色 / 系统',
          '  <span class="t-wht">status</span>   查看站点状态',
          '  <span class="t-wht">whoami</span>   你是谁',
          '  <span class="t-wht">clear</span>    清屏',
        ]);
      } else if (low === 'posts') {
        var titles = postTitles();
        if (!titles.length) { termPrint('<span class="t-dim">暂无文章，去归档里逛逛。</span>'); return; }
        typeLines(['<span class="t-dim">最新文章：</span>'].concat(titles.slice(0, 5).map(function (t, i) {
          return '  <span class="t-acc">[' + (i + 1) + ']</span> ' + esc(t);
        })).concat(['<span class="t-dim">按 Ctrl K 搜索任意一篇文章。</span>']));
      } else if (low === 'theme') {
        var next = cycleTheme();
        termPrint('<span class="t-dim">theme →</span> <span class="t-acc">' + esc(next) + '</span> <span class="t-dim">再次输入 theme 继续循环。</span>');
      } else if (low === 'status') {
        typeLines([
          '<span class="t-grn">●</span> All systems operational',
          '<span class="t-dim">  site    </span><span class="t-grn">ok</span>  <span class="t-dim"> static</span>',
          '<span class="t-dim">  search  </span><span class="t-grn">ok</span>  <span class="t-dim"> Ctrl K</span>',
          '<span class="t-dim">  posts   </span><span class="t-acc">' + postTitles().length + '</span> <span class="t-dim">on this page</span>',
        ]);
      } else if (low === 'whoami') {
        termPrint('<span class="t-wht">you</span> <span class="t-dim">— a developer who found the cool side of the terminal.</span>');
      } else if (low === 'clear') {
        termBody.innerHTML = '';
        bootTerm(true);
      } else if (low.indexOf('echo') === 0) {
        termPrint(esc(cmd.slice(4).trim()));
      } else if (low === 'ls') {
        termPrint('<span class="t-dim">posts/  archive/  tags/  about/</span> <span class="t-acc">index.json</span>');
      } else {
        typeLines([
          '<span class="t-dim">· 理解任务：</span>' + esc(cmd.slice(0, 80)),
          '<span class="t-dim">· 正在检索文章…</span> <span class="t-acc">' + postTitles().length + ' posts</span>',
          '<span class="t-dim">· 计划已生成，等待确认（</span><span class="t-wht">y</span><span class="t-dim"> / </span><span class="t-wht">n</span><span class="t-dim">）</span>',
          '<span class="t-grn">✓ 演示结束</span> <span class="t-dim">— 按 Ctrl K 试试全文搜索。</span>',
        ]);
      }
    }
    termForm.addEventListener('submit', function (e) {
      e.preventDefault();
      runCommand(termInput.value);
      termInput.value = '';
    });
    var widget = $('#blog-term');
    if (widget) widget.addEventListener('click', function () { termInput.focus(); });
    bootTerm();
  })();

  /* ---------------- 页脚字母拖拽（装饰彩蛋） ---------------- */
  (function () {
    var wm = $('#wordmark');
    if (!wm || reduced) return;
    var dragEl = null;
    wm.addEventListener('pointerdown', function (e) {
      var s = e.target.closest ? e.target.closest('span') : null;
      if (!s) return;
      dragEl = s;
      s.classList.add('drag');
      if (s.setPointerCapture) { try { s.setPointerCapture(e.pointerId); } catch (err) {} }
      var r = s.getBoundingClientRect();
      s.dataset.dx = e.clientX - r.left;
      s.dataset.dy = e.clientY - r.top;
      s.style.width = r.width + 'px';
      s.style.height = r.height + 'px';
      e.preventDefault();
    });
    wm.addEventListener('pointermove', function (e) {
      if (!dragEl) return;
      dragEl.style.position = 'absolute';
      var parent = wm.getBoundingClientRect();
      dragEl.style.left = (e.clientX - parent.left - (+dragEl.dataset.dx || 0)) + 'px';
      dragEl.style.top = (e.clientY - parent.top - (+dragEl.dataset.dy || 0)) + 'px';
      $$('span', wm).forEach(function (s) { if (s !== dragEl) s.classList.remove('over'); });
      var over = $$('span', wm).filter(function (s) {
        if (s === dragEl) return false;
        var r = s.getBoundingClientRect();
        return e.clientX > r.left && e.clientX < r.right;
      })[0];
      dragEl.dataset.over = over ? Array.prototype.indexOf.call(wm.children, over) : '';
      if (over) over.classList.add('over');
    });
    function endDrag() {
      if (!dragEl) return;
      var kids = Array.prototype.slice.call(wm.children);
      var from = kids.indexOf(dragEl);
      var to = dragEl.dataset.over === '' || dragEl.dataset.over == null ? from : (+dragEl.dataset.over || from);
      kids.splice(from, 1);
      kids.splice(to, 0, dragEl);
      kids.forEach(function (s) { s.classList.remove('drag', 'over'); s.style.cssText = ''; });
      kids.forEach(function (s) { wm.appendChild(s); });
      dragEl = null;
    }
    wm.addEventListener('pointerup', endDrag);
    wm.addEventListener('pointercancel', endDrag);
  })();
})();
