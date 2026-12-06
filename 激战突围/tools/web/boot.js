(function () {
  var el = document.getElementById('game-boot'), phase = 'squad', ready = false, mode = 'system', locale;
  try { var saved = localStorage.getItem('jztw-language-mode'); if (saved === 'zh' || saved === 'en') mode = saved; } catch (_) {}
  function resolve() { return mode === 'system' ? /^zh/i.test((navigator.languages && navigator.languages[0]) || navigator.language) ? 'zh' : 'en' : mode; }
  var copy = {
    zh: { top: '火力', bottom: '突围', name: '火力突围', kicker: '集结小队 · 火力全开', squad: '正在集结小队…', level: '正在准备战场…', hint: '左右滑动，带领小队突破敌群', slow: '首次进入正在下载资源，请稍候…', error: '加载遇到问题，请检查网络后重试', retry: '重新加载' },
    en: { top: 'SQUAD', bottom: 'BREAKOUT', name: 'Squad Breakout', kicker: 'SQUAD UP · GUNS BLAZING', squad: 'Assembling your squad…', level: 'Preparing the battlefield…', hint: 'Drag left and right to lead your squad', slow: 'Downloading first-visit assets. Please wait…', error: 'Unable to load. Check your connection and retry.', retry: 'Reload' }
  };
  function render() {
    locale = resolve(); var t = copy[locale];
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en'; document.title = t.name;
    if (!el.isConnected) return;
    el.dataset.locale = locale;
    document.getElementById('boot-title').setAttribute('aria-label', t.name);
    document.getElementById('boot-title-top').textContent = t.top;
    document.getElementById('boot-title-bottom').textContent = t.bottom;
    document.getElementById('boot-language').value = mode;
    document.querySelector('#boot-language option[value="system"]').textContent = locale === 'zh' ? '跟随系统 / Auto' : 'Auto (system)';
    document.getElementById('boot-kicker').textContent = t.kicker;
    document.getElementById('boot-status').textContent = t[phase];
    document.getElementById('boot-hint').textContent = t.hint;
    document.getElementById('boot-retry').textContent = t.retry;
  }
  function failure() { if (ready) return; phase = 'error'; el.dataset.error = ''; document.getElementById('boot-retry').hidden = false; render(); }
  document.getElementById('boot-language').onchange = function () {
    mode = this.value;
    try { localStorage.setItem('jztw-language-mode', mode); } catch (_) {}
    window.dispatchEvent(new CustomEvent('game-language-change', { detail: mode })); render();
  };
  window.addEventListener('languagechange', function () { if (mode === 'system') render(); });
  window.addEventListener('game-language-resolved', function (event) { mode = event.detail.mode; render(); });
  document.getElementById('boot-retry').onclick = function () { location.reload(); };
  var slowTimer = setTimeout(function () { if (!ready && phase !== 'error') { phase = 'slow'; document.getElementById('boot-retry').hidden = false; render(); } }, 20000);
  window.gameBoot = {
    status: function (key) { if (ready || phase === 'slow' || phase === 'error') return; phase = key; render(); },
    fail: failure,
    ready: function () { if (ready) return; ready = true; clearTimeout(slowTimer); window.gameReadyAt = performance.now(); el.dataset.ready = ''; setTimeout(function () { el.remove(); }, 280); }
  };
  window.addEventListener('error', function (e) { if (e.error) failure(); });
  window.addEventListener('unhandledrejection', failure);
  render();
}());
