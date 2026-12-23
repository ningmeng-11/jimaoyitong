/* ============================================================
   app.js：启动、全局事件委托（点击 / 变更 / 输入）
   ============================================================ */
(function () {
  const App = window.App;

  App.actions.noop = function () {};

  function handleClick(e) {
    const el = e.target.closest && e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    if (!action) return;
    const isDisabled = !!el.disabled || el.getAttribute('aria-disabled') === 'true' || el.classList.contains('disabled');
    if (isDisabled) {
      if (el.dataset.disabledTip) App.toast(el.dataset.disabledTip, 'warning', 2800);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const fn = App.actions[action];
    if (typeof fn === 'function') {
      e.preventDefault();
      e.stopPropagation();
      try { fn(el.dataset, el, e); }
      catch (err) { console.error('[App action error]', action, err); App.toast('原型交互出现异常：' + (err && err.message ? err.message : action), 'error', 3600); }
    }
  }
  function handleChange(e) {
    const el = e.target.closest && e.target.closest('[data-change]');
    if (!el) return;
    const fn = App.actions[el.dataset.change];
    if (typeof fn === 'function') {
      try { fn(el.dataset, el, e); }
      catch (err) { console.error('[App change error]', el.dataset.change, err); App.toast('原型交互出现异常：' + (err && err.message ? err.message : el.dataset.change), 'error', 3600); }
    }
  }
  function handleInput(e) {
    const el = e.target.closest && e.target.closest('[data-input]');
    if (!el) return;
    const fn = App.actions[el.dataset.input];
    if (typeof fn === 'function') {
      try { fn(el.dataset, el, e); } catch (err) { console.error('[App input error]', el.dataset.input, err); }
    }
  }

  function boot() {
    try {
      App.initData();
      App.renderDemoBar();
      App.render();
      document.addEventListener('click', handleClick);
      document.addEventListener('change', handleChange);
      document.addEventListener('input', handleInput);
      window.__APP_READY__ = true;
    } catch (err) {
      console.error('[App boot error]', err);
      const root = document.getElementById('app');
      if (root) root.innerHTML = `<div style="padding:40px;font-family:sans-serif;color:#c00;">原型初始化失败：${String(err && err.message || err)}</div>`;
      window.__APP_READY__ = false;
      window.__APP_ERROR__ = String(err && err.stack || err);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
