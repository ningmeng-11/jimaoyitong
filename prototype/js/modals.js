/* ============================================================
   modals.js：M01–M09、D01–D02 及通用弹窗（发货/物流/驳回/回单/账户/提现/售后详情）
   ============================================================ */
(function () {
  const App = window.App, DB = window.JMT_DATA;
  const { esc, money, num, icon, tag, emptyState, round2, dateOnly, today, addDays, maxDate } = App;

  function goodsOverviewText(o) {
    const list = o.goods || []; const g0 = list[0] || {}; const totalQty = list.reduce((s, x) => s + (x.qty || 1), 0);
    if (list.length <= 1) return `${esc(g0.name || '—')} ×${g0.qty || 1}`;
    return `${esc(g0.name || '—')} ×${g0.qty || 1}（等 ${list.length} 种商品 · 共 ${totalQty} 件）`;
  }
  function receiptPaper(o) {
    const amount = o.amountText || money(o.amount || 0);
    return `<div class="receipt-paper">
      <div class="rp-title">${esc(o.title || '网上银行电子回单')}</div>
      <div class="rp-bank">${esc(o.bank || '银行电子回单')}</div>
      <div class="rp-amount num">${esc(amount)}</div>
      <div class="rp-row"><span>付款人</span><span>${esc(o.payer || '—')}</span></div>
      <div class="rp-row"><span>收款人</span><span>${esc(o.payee || '—')}</span></div>
      <div class="rp-row"><span>收款账号</span><span class="num">${esc(o.payeeAccount || '—')}</span></div>
      <div class="rp-row"><span>银行流水号</span><span class="num">${esc(o.bankRefNo || '—')}</span></div>
      <div class="rp-row"><span>交易日期</span><span>${esc(o.payDate || '—')}</span></div>
      <div class="rp-row" style="border-bottom:0;"><span>用途</span><span>${esc(o.purpose || '—')}</span></div>
      <div class="rp-stamp">银行业务<br>专用章</div>
    </div>`;
  }
  App.receiptPaper = receiptPaper;

  function errBox(q, id, msg) {
    const err = q('#' + id); if (!err) return;
    err.classList.toggle('hidden', !msg);
    err.innerHTML = msg ? icon('warning', 'icon-sm') + '<span>' + msg + '</span>' : '';
  }
  function setErr(q, errId, inputSel, msg) {
    errBox(q, errId, msg);
    if (inputSel) { const inp = q(inputSel); if (inp) inp.classList.toggle('is-error', !!msg); }
  }
  function bankAccountHtml(bank, opts = {}) {
    return `<div class="kv-grid" style="font-size:12px;line-height:1.75;">
      <div class="kv-item" style="grid-column:1/-1;"><span class="k">收款户名</span><span class="v"><b>${esc(bank.accountName)}</b>${opts.copyName ? ` <button class="copy-text" data-copy="${esc(bank.accountName)}" data-copy-tip="已复制收款户名">${icon('copy', 'icon-sm')}复制</button>` : ''}</span></div>
      <div class="kv-item" style="grid-column:1/-1;"><span class="k">开户银行及支行</span><span class="v">${esc(bank.bank)}</span></div>
      <div class="kv-item" style="grid-column:1/-1;"><span class="k">对公银行账号</span><span class="v num">${esc(App.formatAcct(bank.accountNo))} <button class="copy-text" data-copy="${App.formatAcct(bank.accountNo)}" data-copy-tip="已复制收款账号">${icon('copy', 'icon-sm')}一键复制</button></span></div>
      <div class="kv-item" style="grid-column:1/-1;"><span class="k">财务联系电话</span><span class="v">${esc(bank.phone || bank.contact || '—')}</span></div>
    </div>`;
  }
  App.bankAccountHtml = bankAccountHtml;
  function bindCopy(overlay) {
    overlay.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', () => App.copyText(b.dataset.copy, b.dataset.copyTip || '已复制')));
  }
  function bindFileUpload(overlay, cfg) {
    // cfg: { inputId, addBtnId, demoName, max, onChange }
    const input = overlay.querySelector('#' + cfg.inputId);
    if (input) input.addEventListener('change', () => {
      Array.from(input.files || []).forEach(f => {
        if (cfg.state.files.length >= cfg.max) { App.toast(`最多上传 ${cfg.max} 张回单`, 'warning'); return; }
        cfg.state.files.push({ name: f.name || '回单图片.jpg', size: f.size || 0 });
      });
      input.value = '';
      cfg.onChange();
    });
    const demo = overlay.querySelector('#' + cfg.addBtnId);
    if (demo) demo.addEventListener('click', () => {
      if (cfg.state.files.length >= cfg.max) { App.toast(`最多上传 ${cfg.max} 张回单`, 'warning'); return; }
      cfg.state.files.push({ name: cfg.demoName || '银行回单_示例.jpg', size: 0, demo: true });
      cfg.onChange();
    });
  }
  function chipsHtml(files, idPrefix) {
    if (!files.length) return '';
    return `<div class="file-chip-list">${files.map((f, i) => `<span class="file-chip">${icon('doc', 'icon-sm')}${esc(f.name)}${f.demo ? '（示例）' : ''}<button type="button" data-remove-file="${i}" data-prefix="${idPrefix}" title="移除">×</button></span>`).join('')}</div>`;
  }
  function bindChipRemove(overlay, state, onChange) {
    overlay.querySelectorAll('[data-remove-file]').forEach(b => b.addEventListener('click', () => {
      state.files.splice(Number(b.dataset.removeFile), 1); onChange();
    }));
  }

  /* ============================================================
     M01 · 信用下单二次确认弹窗
     ============================================================ */
  App.modals.m01 = function () {
    const sd = App.state.pendingSettlement;
    if (!sd) { App.toast('结算信息已失效，请返回结算页重试', 'warning'); return; }
    const ci = sd.creditInfo, bank = sd.sup.bank;
    App.openModal({
      title: '信用下单二次确认', subtitle: `${sd.sup.name} · 单店独立结算`,
      body: `<div class="m01-total"><span class="lbl">订单应付总额</span><span class="val">${money(sd.total)}</span></div>
        <div class="m01-credit-box">本次占用店铺信用额度 <b>${money(ci.amount)}</b>　→　下单后剩余可用额度 <b>${money(ci.remaining)}</b><br>账期规则：<b>确认收货后 ${ci.term} 天线下对公打款</b>（到期日 = 确认收货自然日 + ${ci.term} 天）</div>
        <div class="m01-rules">· 点击确认后将为您占用信用额度、扣减商品可售数量，并锁定折后分销价与账期快照；<br>· 信用订单跳过「待付款」直接进入「待发货」，未发货前您可取消订单并全额释放额度、恢复商品可售数量；<br>· 信用订单下单后不可改价、不可修改运费，亦不复用旧 T/T 付款凭证字段；<br>· 发货后 15 天自动确认收货（或您手动确认收货）起算账期，到期前请线下对公打款并由供应商财务核销。</div>
        <details class="m01-account"><summary><span>${icon('bank', 'icon-sm')} 供应商对公收款账户预览（下单快照）</span><span class="text-sm" style="color:#409EFF;">点击展开 / 收起</span></summary><div class="m01-account-body">${bankAccountHtml(bank)}</div></details>`,
      footer: `<button class="btn" data-close-btn>再想想</button><button class="btn btn-primary" id="m01-confirm">${icon('credit', 'icon-sm')}确认使用信用额度下单</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        bindCopy(overlay);
        overlay.querySelector('#m01-confirm').onclick = () => {
          const btn = overlay.querySelector('#m01-confirm'); if (btn.disabled) return; btn.disabled = true; btn.textContent = '正在提交…';
          const order = App.placeCreditOrder();
          if (order) {
            close();
            App.ui.p08.buyer = 'zhangsan'; App.ui.p08.tab = 'all';
            App.navigate('p08');
            App.toast(`下单成功，已跳过待付款直接进入待发货（订单号 ${order.orderNo}）；本次占用额度 ${money(order.totalAmount)}，已扣减商品可售数量并锁定价格快照`, 'success', 4200);
          } else if (document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = `${icon('credit', 'icon-sm')}确认使用信用额度下单`; App.refresh(); }
        };
      }
    });
  };

  /* ============================================================
     M02 · 授信设置弹窗
     ============================================================ */
  App.modals.m02 = function ({ accountId }) {
    const acc = App.account(accountId); if (!acc) return;
    const es = App.entryState();
    const overdueCount = DB.BILLS.filter(b => b.supplierId === acc.supplierId && b.buyerId === acc.buyerId && b.isOverdue && b.unpaidAmount > 0).length;
    const wasEnabled = !!acc.creditEnabled;
    const local = { enabled: wasEnabled, limit: acc.creditLimit > 0 ? String(acc.creditLimit.toFixed(2)) : '', term: acc.paymentTermDays || 30, reason: '' };
    const termChips = [15, 30, 45, 60];
    const prereqMsg = es.mode === 'no_entry'
      ? '您尚未完成连连收款账户进件认证，完成进件并配置对公收款账户后方可开启分销商信用授信'
      : es.mode === 'no_bank'
        ? '您尚未配置信用交易线下对公收款账户，配置后方可为分销商开启信用额度下单'
        : '';
    const body = `
      <div class="m02-head">
        <div class="mh-item"><div class="mh-label">分销商名称</div><div class="mh-value" title="${esc(acc.displayName)}">${esc(acc.displayName)}</div></div>
        <div class="mh-item"><div class="mh-label">当前合作状态</div><div class="mh-value">${tag(acc.relationStatus === 'ACTIVE' ? '合作中' : '已解绑', acc.relationStatus === 'ACTIVE' ? 'success' : 'info')}</div></div>
        <div class="mh-item"><div class="mh-label">当前已用额度</div><div class="mh-value num" style="color:#E6A23C;">${money(acc.usedCredit)}</div></div>
        <div class="mh-item"><div class="mh-label">当前逾期账单数</div><div class="mh-value ${overdueCount > 0 ? 'text-red' : ''}">${overdueCount} 笔</div></div>
      </div>
      ${prereqMsg ? `<div class="alert alert-warning mb-12">${icon('warning')}<div><b>授信前置未满足：</b>${prereqMsg}。<br>${es.mode === 'no_entry' ? '请前往「店铺管理 → 交易资质」完成连连进件认证。' : '请前往「店铺管理 → 交易资质」配置信用交易对公收款账户。'} 满足前本弹窗开关与保存均被锁定。</div></div>` : ''}
      <div class="form-item">
        <label class="switch-row">
          <span class="switch"><input type="checkbox" id="m02-enabled" ${local.enabled ? 'checked' : ''} ${es.bothOk ? '' : 'disabled'}><span class="track"></span></span>
          <div class="switch-col"><div class="switch-text" style="font-weight:600;">是否开启信用下单</div><div class="switch-desc">开启后该分销商可在本店使用信用额度支付（按店铺独立授信，A 店授信在 B 店不可见、不可用）。</div>${!es.bothOk ? `<div class="switch-note">${icon('lock', 'icon-sm')} 开关已置灰：须先完成连连进件认证并配置信用交易对公收款账户</div>` : ''}</div>
        </label>
      </div>
      <div id="m02-fields" style="${local.enabled ? '' : 'opacity:.55;'}">
        <div class="form-item">
          <label class="form-label"><span class="req">*</span>授信总额度（元）</label>
          <div class="input-group" style="max-width:340px;"><span class="addon">¥</span><input class="input" id="m02-limit" inputmode="decimal" placeholder="请输入授信总额度，最多两位小数" value="${esc(local.limit)}" ${local.enabled && es.bothOk ? '' : 'disabled'} style="text-align:right;font-variant-numeric:tabular-nums;"></div>
          <div class="form-help" id="m02-avail-preview"></div>
          <div class="form-error hidden" id="m02-limit-err"></div>
          <div class="m02-warn hidden" id="m02-limit-warn">${icon('warning', 'icon-sm')}<span id="m02-limit-warn-text"></span></div>
        </div>
        <div class="form-item">
          <label class="form-label"><span class="req">*</span>账期天数
            <span class="term-chips" id="m02-term-chips">${termChips.map(n => `<button type="button" class="term-chip ${Number(local.term) === n ? 'active' : ''}" data-term="${n}" ${local.enabled && es.bothOk ? '' : 'disabled'}>${n}天</button>`).join('')}</span>
          </label>
          <div class="inline-input-row"><div class="input-group" style="width:160px;"><input class="input" id="m02-term" inputmode="numeric" value="${esc(local.term)}" ${local.enabled && es.bothOk ? '' : 'disabled'} style="border-radius:4px 0 0 4px;text-align:right;"><span class="addon" style="border-radius:0 4px 4px 0;border-left:0;border-right:1px solid #DCDFE6;">天</span></div><span class="form-help" style="margin-top:0;">自定义范围 1 ~ 180 天正整数</span></div>
          <div class="form-help">自买家确认收货日起算，<b>仅对后续新建信用订单生效，不影响历史订单</b>及已生成的应收账单。</div>
          <div class="form-error hidden" id="m02-term-err"></div>
        </div>
        <div class="form-item">
          <label class="form-label">变更原因 / 备注 <span class="char-count"><span id="m02-reason-count">0</span>/200</span></label>
          <textarea class="textarea" id="m02-reason" maxlength="200" rows="3" placeholder="选填，最多 200 字。例如：已线下收取保证金 ¥20,000，上调授信额度">${esc(local.reason)}</textarea>
        </div>
      </div>
      <div class="info-box" style="line-height:1.75;">保存后将记录本次授信变更的审计日志（开启 / 关闭 / 调额 / 改账期均逐项记录变更前后内容）。${wasEnabled ? '' : '<br><b>首次开启授信须设置大于 ¥0.00 的授信总额度。</b>'}</div>`;
    App.openModal({
      title: '授信设置', subtitle: `${esc(acc.displayName)} · ${acc.level}`, size: 'lg', body,
      footer: `<button class="btn" data-close-btn>取消</button><button class="btn btn-primary" id="m02-save" ${es.bothOk ? '' : 'disabled'}>保存授信配置</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        const limitEl = q('#m02-limit'), termEl = q('#m02-term'), reasonEl = q('#m02-reason'), enabledEl = q('#m02-enabled'), fieldsEl = q('#m02-fields'), saveBtn = q('#m02-save');
        function validate(showAll = false) {
          const errs = {};
          const enabled = local.enabled;
          const used = acc.usedCredit;
          const limitStr = String(local.limit).trim();
          const limitNum = Number(limitStr);
          const limitValidFormat = /^\d+(\.\d{1,2})?$/.test(limitStr) || limitStr === '';
          const limitFilled = limitStr !== '' && limitValidFormat && isFinite(limitNum);
          const termNum = Number(local.term);
          const termValid = /^\d+$/.test(String(local.term).trim()) && Number.isInteger(termNum) && termNum >= 1 && termNum <= 180;
          let limitErr = '', termErr = '';
          if (enabled) {
            if (!limitFilled) limitErr = '请填写授信总额度（非负金额，最多两位小数）';
            else if (limitNum < 0) limitErr = '授信总额度不得小于 ¥0.00';
            else if (limitNum > 99999999.99) limitErr = '授信总额度不得超过 ¥99,999,999.99';
            else if (!wasEnabled && limitNum <= 0) limitErr = '首次开启授信须设置大于 ¥0.00 的授信总额度';
            if (!termValid) termErr = '账期天数须为 1 ~ 180 的正整数';
          }
          setErr(q, 'm02-limit-err', null, (showAll || local.limit !== '') ? limitErr : '');
          setErr(q, 'm02-term-err', null, (showAll || String(local.term) !== String(acc.paymentTermDays || 30)) ? termErr : '');
          limitEl.classList.toggle('is-error', !!limitErr && !!local.limit);
          termEl.classList.toggle('is-error', !!termErr && String(local.term) !== String(acc.paymentTermDays || 30));
          const availPreview = q('#m02-avail-preview');
          const warnBox = q('#m02-limit-warn'), warnText = q('#m02-limit-warn-text');
          if (enabled && limitFilled && !limitErr) {
            const av = Math.max(0, round2(limitNum - used));
            availPreview.innerHTML = `保存后预计可用额度：<b class="num" style="color:${av > 0 ? '#409EFF' : '#F56C6C'};">${money(av)}</b>（可用额度 = 授信总额度减去已用额度 ${money(used)}，最低为 ¥0.00）`;
          } else {
            availPreview.innerHTML = enabled ? '可用额度 = 授信总额度减去已用额度，最低为 ¥0.00' : '关闭信用下单后，阻断该分销商新增信用订单；历史账单与还款入口不受影响。';
          }
          const below = enabled && limitFilled && !limitErr && limitNum < used;
          warnBox.classList.toggle('hidden', !below);
          if (below) warnText.textContent = `新额度低于当前已用额度（${money(used)}），保存后可用额度将立即归零并阻断新信用下单，已占额度随回款自然释放`;
          return Object.keys(errs).length === 0 && !limitErr && !termErr;
        }
        enabledEl.addEventListener('change', () => {
          if (!es.bothOk) { enabledEl.checked = false; App.toast('请先完成连连进件认证并配置信用交易对公收款账户', 'warning'); return; }
          local.enabled = enabledEl.checked;
          fieldsEl.style.opacity = local.enabled ? '1' : '.55';
          limitEl.disabled = !local.enabled; termEl.disabled = !local.enabled;
          overlay.querySelectorAll('.term-chip').forEach(c => { c.disabled = !(local.enabled && es.bothOk); });
          validate();
        });
        limitEl.addEventListener('input', () => { local.limit = limitEl.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'); limitEl.value = local.limit; validate(); });
        limitEl.addEventListener('blur', () => { if (local.enabled && local.limit !== '' && !isNaN(Number(local.limit)) && /^\d+(\.\d{1,2})?$/.test(local.limit)) { local.limit = Number(local.limit).toFixed(2); limitEl.value = local.limit; validate(); } });
        overlay.querySelectorAll('.term-chip').forEach(chip => chip.addEventListener('click', () => {
          if (!local.enabled || !es.bothOk || chip.disabled) return;
          local.term = Number(chip.dataset.term); termEl.value = local.term;
          overlay.querySelectorAll('.term-chip').forEach(c => c.classList.toggle('active', Number(c.dataset.term) === Number(local.term)));
          validate();
        }));
        termEl.addEventListener('input', () => {
          local.term = termEl.value.replace(/[^\d]/g, ''); termEl.value = local.term;
          overlay.querySelectorAll('.term-chip').forEach(c => c.classList.toggle('active', Number(c.dataset.term) === Number(local.term)));
          validate();
        });
        reasonEl.addEventListener('input', () => { local.reason = reasonEl.value.slice(0, 200); q('#m02-reason-count').textContent = local.reason.length; });
        saveBtn.addEventListener('click', () => {
          if (!es.bothOk) { App.toast('请先完成连连收款账户进件认证并配置信用交易对公收款账户后，再开启分销商信用授信', 'error', 3200); return; }
          if (!validate(true)) { App.toast('请先修正授信配置中的校验错误', 'warning', 2400); return; }
          // 整型校验通过，执行持久化
          const enabled = local.enabled;
          const limitNum = Number(local.limit);
          const wasLimit = acc.creditLimit, wasTerm = acc.paymentTermDays;
          const newLimit = enabled ? round2(limitNum) : wasLimit;
          const termNum = enabled ? Number(local.term) : wasTerm;
          const logs = [];
          const opLabel = App.supplierName(acc.supplierId) + '（主账号）';
          const remark = local.reason.trim();
          if (enabled !== wasEnabled) {
            logs.push({ logNo: App.genNo('CHG'), changeType: enabled ? 'ENABLE' : 'DISABLE', beforeSnapshot: `授信状态：${wasEnabled ? '开启' : '关闭'}；授信总额度：${money(wasLimit)}；账期：${wasTerm}天`, afterSnapshot: `授信状态：${enabled ? '开启' : '关闭'}；授信总额度：${money(enabled ? newLimit : wasLimit)}；账期：${termNum}天`, remark: remark || (enabled ? '开启分销商信用授信' : '关闭分销商信用下单'), operator: opLabel, createdAt: App.simNow() });
          }
          if (enabled && (wasEnabled ? round2(wasLimit) !== newLimit : newLimit !== 0)) {
            logs.push({ logNo: App.genNo('CHG'), changeType: 'LIMIT_ADJUST', beforeSnapshot: `授信总额度：${money(wasLimit)}`, afterSnapshot: `授信总额度：${money(newLimit)}`, remark: remark || (newLimit < acc.usedCredit ? '紧急降额止损：下调至低于已用额度，阻断新增信用下单' : '调整授信总额度'), operator: opLabel, createdAt: App.simNow() });
          }
          if (enabled && termNum !== wasTerm) {
            logs.push({ logNo: App.genNo('CHG'), changeType: 'TERM_ADJUST', beforeSnapshot: `账期：${wasTerm}天`, afterSnapshot: `账期：${termNum}天`, remark: remark || '调整账期天数，仅对后续新信用订单生效', operator: opLabel, createdAt: App.simNow() });
          }
          if (!logs.length) { close(); App.toast('未检测到授信配置变更', 'info', 2000); return; }
          acc.creditEnabled = enabled;
          if (enabled) acc.creditLimit = newLimit;
          acc.paymentTermDays = termNum;
          acc.updatedAt = App.simNow();
          DB.CHANGE_LOGS[acc.id] = DB.CHANGE_LOGS[acc.id] || [];
          logs.slice().reverse().forEach(l => DB.CHANGE_LOGS[acc.id].unshift(l));
          close(); App.refresh();
          if (enabled && newLimit < acc.usedCredit) App.toast(`授信配置已保存：已紧急降额至 ${money(newLimit)}，可用额度立即归零并阻断新信用下单；已写入 ${logs.length} 条审计日志`, 'warning', 3800);
          else App.toast(`授信配置已保存，已写入 ${logs.length} 条审计日志并同步至买家端`, 'success', 3000);
        });
        validate();
      }
    });
  };

  /* ============================================================
     D01 · 授信详情与流水抽屉
     ============================================================ */
  const CHG_LABEL = { ENABLE: ['开启授信', 'success'], DISABLE: ['关闭授信', 'info'], LIMIT_ADJUST: ['调整授信额度', 'primary'], TERM_ADJUST: ['调整账期', 'primary'], MANUAL_FREEZE: ['手动冻结', 'warning'], MANUAL_UNFREEZE: ['解除手动冻结', 'success'] };
  const BIZ_LABEL = { ORDER_OCCUPY: ['下单占用', 'primary'], ORDER_CANCEL_RELEASE: ['取消/拒单释放', 'info'], PRE_CONFIRM_REFUND_RELEASE: ['收货前售后退款释放', 'warning'], POST_CONFIRM_REFUND_RELEASE: ['收货后售后退款释放', 'warning'], REPAY_VERIFY_RELEASE: ['财务核销收款释放', 'success'] };
  function ledgerTableHtml(rows) {
    if (!rows.length) return emptyState('暂无信用变动流水');
    return `<div class="table-wrap"><table class="el-table compact d03-detail-table">
      <colgroup><col style="width:126px"><col><col style="width:90px"><col style="width:90px"><col style="width:90px"></colgroup>
      <thead><tr><th>信用流水号 / 业务类型 / 时间</th><th>来源单据号 / 关联账单号</th><th class="num">变动前已用</th><th class="num">变动金额</th><th class="num">变动后已用</th></tr></thead>
      <tbody>${rows.map(r => { const [lbl, tp] = BIZ_LABEL[r.bizType] || [r.bizType, 'info']; return `<tr>
        <td><div class="bill-no" style="font-size:10.5px;">${r.ledgerNo}</div><div class="mt-4"><span class="tag tag-${tp}" style="height:auto;line-height:1.35;padding:1px 5px;font-size:10.5px;white-space:normal;">${lbl}</span></div><div class="sub-line">${esc(r.createdAt)}</div></td>
        <td><div class="cell-main" style="font-weight:500;">${esc(r.sourceDocNo || '—')}</div><div class="sub-line">关联账单：${esc(r.relatedBillNo || '—')}</div><div class="sub-line">操作人：${esc(r.operator || '系统')}</div></td>
        <td class="num">${money(r.beforeUsed)}</td>
        <td class="num"><b class="${r.changeAmount > 0 ? 'text-orange' : 'text-green'}">${App.moneySigned(r.changeAmount)}</b></td>
        <td class="num"><b>${money(r.afterUsed)}</b></td>
      </tr>`; }).join('')}</tbody>
    </table></div>`;
  }
  function auditLogHtml(logs) {
    if (!logs.length) return emptyState('暂无授信变更审计日志');
    return logs.map(l => { const [lbl, tp] = CHG_LABEL[l.changeType] || [l.changeType, 'info']; return `<div class="log-item"><div class="log-time">${esc(l.createdAt)} · ${esc(l.operator || '—')} · 日志编号 ${esc(l.logNo || '—')}</div><div class="log-head">${tag(lbl, tp)}<span>变更前 → 变更后</span></div><div class="log-body"><span class="chg">${esc(l.beforeSnapshot || '—')}</span>→ <span class="chg">${esc(l.afterSnapshot || '—')}</span>${l.remark ? `<div style="margin-top:3px;">备注：${esc(l.remark)}</div>` : ''}</div></div>`; }).join('');
  }
  App.modals.d01 = function ({ accountId, role }) {
    const acc = App.account(accountId); if (!acc) return;
    const sup = DB.SUPPLIERS[acc.supplierId]; const st = App.creditStatusInfo(acc); const info = App.buyerCreditInfo(acc);
    const buyerView = role === 'buyer';
    const logs = (DB.CHANGE_LOGS[acc.id] || []).slice();
    const ledgers = (DB.LEDGERS[acc.id] || []).slice().reverse();
    const over = App.overAmountOf(acc); const av = App.availableOf(acc);
    const profile = `<div class="d01-profile">
      <div class="d01-profile-top"><div><div class="d01-profile-name">${esc(acc.displayName)} ${tag(buyerView ? info.label : st.label, buyerView ? info.tagType : st.tagType)} ${tag(acc.realNameTag, 'primary')}</div><div class="text-sm muted mt-4">${esc(sup.name)} · ${esc(acc.level)}${acc.discount < 1 ? `（${acc.discount * 10} 折）` : ''} · ${esc(acc.category || '—')}</div></div><button class="btn btn-sm" data-action="noop" style="pointer-events:none;">${icon(buyerView ? 'eye' : 'lock', 'icon-sm')}${buyerView ? '买家视图 · 仅本人额度流水' : role === 'platform' ? '平台视图' : '供应商视图'}</button></div>
      <div class="kv-grid cols-3" style="font-size:12px;">
        <div class="kv-item"><span class="k">经营类目</span><span class="v">${esc(acc.category || '—')}</span></div>
        <div class="kv-item"><span class="k">发展人员</span><span class="v">${esc(acc.developer || '—')}</span></div>
        <div class="kv-item"><span class="k">申请时间</span><span class="v">${esc(acc.applyTime || '—')}</span></div>
        <div class="kv-item"><span class="k">用户名 / 手机</span><span class="v">${esc(acc.username)} / ${esc(acc.phone)}</span></div>
        <div class="kv-item"><span class="k">合作状态</span><span class="v">${acc.relationStatus === 'ACTIVE' ? '合作中' : '已解绑（保留还款入口）'}</span></div>
        <div class="kv-item"><span class="k">账期规则</span><span class="v">${acc.creditEnabled ? `确认收货后 ${acc.paymentTermDays} 天` : '—'}</span></div>
      </div>
      <div class="d01-metrics">
        <div class="d01-metric"><div class="dm-label">授信总额度</div><div class="dm-value">${acc.creditEnabled ? money(acc.creditLimit) : '—'}</div></div>
        <div class="d01-metric"><div class="dm-label">已用额度</div><div class="dm-value orange">${money(acc.usedCredit)}</div></div>
        <div class="d01-metric"><div class="dm-label">可用额度</div><div class="dm-value blue">${money(av)}${over > 0 ? `<div class="over-line">超额 ${money(over)}</div>` : ''}</div></div>
      </div>
      ${!buyerView && App.isSupplierFrozen(acc.supplierId) ? `<div class="info-box red mt-8" style="font-size:12px;">${icon('info', 'icon-sm')} 所属店铺当前因平台月结佣金逾期被冻结「信用收单」，买家暂不可在该店信用下单；不影响本页查看与账单还款。</div>` : ''}
      ${!buyerView && !buyerView && info.key === 'normal' && App.isSupplierFrozen(acc.supplierId) ? '' : ''}
    </div>`;
    const ledgerPanel = `<div class="drawer-section"><div class="drawer-section-title">信用变动流水（记录不可修改）</div><div class="d01-ledger-sum"><span>当前已用额度 <b class="text-strong num">${money(acc.usedCredit)}</b></span><span>·</span><span>${icon('lock', 'icon-sm')}流水一经写入不可修改或删除，共 ${(DB.LEDGERS[acc.id] || []).length} 条</span></div>${ledgerTableHtml(ledgers)}</div>`;
    const auditPanel = `<div class="drawer-section"><div class="drawer-section-title">授信变更审计日志</div>${auditLogHtml(logs)}</div>`;
    let body;
    if (buyerView) {
      body = `${profile}${ledgerPanel}`;
    } else {
      body = `${profile}
        <div class="sub-tabs" id="d01-tabs"><button class="stab active" data-d01-tab="audit">授信变更审计日志${logs.length ? `（${logs.length}）` : ''}</button><button class="stab" data-d01-tab="ledger">信用变动流水${ledgers.length ? `（${ledgers.length}）` : ''}</button></div>
        <div data-d01-panel="audit">${auditPanel}</div><div data-d01-panel="ledger" class="hidden">${ledgerPanel}</div>`;
    }
    App.openDrawer({
      title: '授信详情与流水', subtitle: `${esc(acc.displayName)} · ${esc(sup.name)}`,
      body,
      mount(overlay) {
        bindCopy(overlay);
        overlay.querySelectorAll('[data-d01-tab]').forEach(btn => btn.addEventListener('click', () => {
          const key = btn.dataset.d01Tab;
          overlay.querySelectorAll('[data-d01-tab]').forEach(b => b.classList.toggle('active', b.dataset.d01Tab === key));
          overlay.querySelectorAll('[data-d01-panel]').forEach(p => p.classList.toggle('hidden', p.dataset.d01Panel !== key));
        }));
      }
    });
  };

  /* ============================================================
     M03 · 信用对公收款账户配置弹窗
     ============================================================ */
  App.modals.m03 = function ({ mode }) {
    const es = App.entryState();
    if (!es.entryOk) { App.toast('请先完成连连收款账户认证，再配置信用交易对公收款账户', 'warning', 2800); return; }
    const sup = DB.SUPPLIERS.yutai; const bank = sup.bank;
    const isEdit = mode === 'edit' && App.state.demo.bankConfigured;
    const local = { bank: isEdit ? bank.bank : '中国工商银行', accountNo: isEdit ? bank.accountNo : '', contact: isEdit ? bank.contact : bank.contact, phone: isEdit ? bank.phone : bank.phone };
    const body = `
      <div class="form-item"><label class="form-label">收款户名</label><div class="lock-field"><input class="input" value="${esc(bank.accountName)}" readonly tabindex="-1"><span class="lock-ico">${icon('lock', 'icon-sm')}</span></div><div class="field-note">${icon('info', 'icon-sm')} 企业认证主体，不可修改；户名锁死取自「店铺信息 → 工商信息 → 主体名称」，仅限企业主体店铺配置</div></div>
      <div class="form-item"><label class="form-label"><span class="req">*</span>开户银行及支行</label><input class="input" id="m03-bank" maxlength="100" value="${esc(local.bank)}" placeholder="请补全至支行名称，如：中国工商银行石家庄高新区支行"><div class="form-help">预填银行名称，须补全至具体支行（含“支行 / 分行营业部”等字样），用于分销商线下对公转账核对。</div><div class="form-error hidden" id="m03-bank-err"></div></div>
      <div class="form-item"><label class="form-label"><span class="req">*</span>对公银行账号</label><input class="input" id="m03-acct" inputmode="numeric" maxlength="40" value="${esc(local.accountNo ? App.formatAcct(local.accountNo) : '')}" placeholder="请输入 8~32 位纯数字，按每 4 位自动分组"><div class="field-note" id="m03-acct-preview">${local.accountNo ? `账号尾号 ${App.tail4(local.accountNo)} · ${local.accountNo.length} 位数字` : '仅允许 8~32 位纯数字，去除空格后校验'}</div><div class="form-error hidden" id="m03-acct-err"></div></div>
      <div class="form-row">
        <div class="form-item"><label class="form-label"><span class="req">*</span>财务联系人</label><input class="input" id="m03-contact" maxlength="20" value="${esc(local.contact)}" placeholder="请输入财务联系人姓名"><div class="form-error hidden" id="m03-contact-err"></div></div>
        <div class="form-item"><label class="form-label"><span class="req">*</span>财务联系电话</label><input class="input" id="m03-phone" maxlength="20" value="${esc(local.phone)}" placeholder="手机号或座机，如 0311-85661288"><div class="form-error hidden" id="m03-phone-err"></div></div>
      </div>
      ${isEdit ? `<div class="info-box red" style="line-height:1.7;">${icon('warning', 'icon-sm')} <b>修改收款账号将记录审计日志并向当前存在未结清信用账单的分销商发送站内信提醒。</b>账单已留存下单时账户快照，买家端将高亮提示「供应商已更新收款账号，请按最新账号转账」。</div>` : `<div class="info-box blue" style="line-height:1.7;">${icon('info', 'icon-sm')} 配置有效对公收款账户后，方可在「分销中心 → 我的分销商」开启分销商信用授信；后续修改将记录审计日志并通知存在未结清信用账单的分销商。</div>`}
      ${(App.state.bankAuditLogs || []).length ? `<div class="info-box mt-12" style="line-height:1.8;"><b>最近变更记录：</b>${(App.state.bankAuditLogs || []).slice(0, 3).map(l => `<div style="margin-top:4px;">${esc(l.time)} · ${esc(l.operator)} · ${esc(l.action)}<div class="muted">${esc(l.summary)}</div></div>`).join('')}</div>` : ''}`;
    App.openModal({
      title: isEdit ? '修改信用对公收款账户' : '配置信用对公收款账户', subtitle: '店铺管理 → 交易资质', body,
      footer: `<button class="btn" data-close-btn>取消</button><button class="btn btn-primary" id="m03-save">${isEdit ? '保存修改' : '保存并启用'}</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        const bankEl = q('#m03-bank'), acctEl = q('#m03-acct'), contactEl = q('#m03-contact'), phoneEl = q('#m03-phone');
        function fmtAcct() { const digits = acctEl.value.replace(/\D/g, '').slice(0, 32); acctEl.value = App.formatAcct(digits); local.accountNo = digits; q('#m03-acct-preview').textContent = digits ? `账号尾号 ${App.tail4(digits)} · ${digits.length} 位数字` : '仅允许 8~32 位纯数字，去除空格后校验'; }
        acctEl.addEventListener('input', fmtAcct);
        function validate(showAll) {
          const bankVal = bankEl.value.trim(); const digits = acctEl.value.replace(/\D/g, ''); const contact = contactEl.value.trim(); const phone = phoneEl.value.trim();
          let be = '', ae = '', ce = '', pe = '';
          if (showAll || bankVal !== (isEdit ? bank.bank : '中国工商银行')) { if (!/(支行|分行营业部|分理处|营业部)/.test(bankVal) || bankVal.length < 6) be = '请补全至具体支行名称（如：中国工商银行石家庄高新区支行）'; }
          if (showAll || digits.length > 0) { if (!/^\d{8,32}$/.test(digits)) ae = '对公银行账号须为 8~32 位纯数字（当前 ' + digits.length + ' 位）'; }
          if (showAll || contact.length > 0) { if (contact.length < 2) ce = '请填写财务联系人姓名'; }
          if (showAll || phone.length > 0) { if (!/^(1[3-9]\d{9}|0\d{2,3}-?\d{7,8})$/.test(phone)) pe = '请填写正确的手机号或座机号码（如 0311-85661288）'; }
          setErr(q, 'm03-bank-err', '#m03-bank', be); setErr(q, 'm03-acct-err', '#m03-acct', ae); setErr(q, 'm03-contact-err', '#m03-contact', ce); setErr(q, 'm03-phone-err', '#m03-phone', pe);
          return !be && !ae && !ce && !pe;
        }
        [bankEl, acctEl, contactEl, phoneEl].forEach(el => el.addEventListener('input', () => validate(false)));
        q('#m03-save').addEventListener('click', () => {
          if (!validate(true)) { App.toast('请先修正对公收款账户表单中的错误', 'warning', 2400); return; }
          const accountNo = acctEl.value.replace(/\D/g, '');
          const oldBank = { bank: bank.bank, accountNo: bank.accountNo, contact: bank.contact, phone: bank.phone };
          const oldAcct = bank.accountNo;
          const nextBank = { accountName: bank.accountName, bank: bankEl.value.trim(), accountNo, contact: contactEl.value.trim(), phone: phoneEl.value.trim() };
          const changes = [];
          if (oldBank.bank !== nextBank.bank) changes.push(`开户银行及支行：${oldBank.bank || '—'} → ${nextBank.bank}`);
          if (oldBank.accountNo !== nextBank.accountNo) changes.push(`对公银行账号：尾号 ${App.tail4(oldBank.accountNo) || '—'} → 尾号 ${App.tail4(nextBank.accountNo)}`);
          if (oldBank.contact !== nextBank.contact) changes.push(`财务联系人：${oldBank.contact || '—'} → ${nextBank.contact}`);
          if (oldBank.phone !== nextBank.phone) changes.push(`财务联系电话：${oldBank.phone || '—'} → ${nextBank.phone}`);
          sup.bank = nextBank;
          App.state.demo.bankConfigured = true;
          App.state.bankAuditLogs = App.state.bankAuditLogs || [];
          if (!isEdit || changes.length) {
            App.state.bankAuditLogs.unshift({
              logNo: App.genNo('BCH', 4), time: App.simNow(), operator: App.supplierName(sup.id) + '（主账号）',
              action: isEdit ? '修改信用交易对公收款账户' : '配置信用交易对公收款账户',
              summary: isEdit ? changes.join('；') : '首次配置信用交易对公收款账户（尾号 ' + App.tail4(accountNo) + '）'
            });
          }
          close(); App.refresh();
          if (isEdit && oldAcct !== accountNo) App.toast('对公收款账户已修改并记录审计日志；已向当前存在未结清信用账单的分销商发送站内信提醒', 'success', 3600);
          else if (isEdit && changes.length) App.toast('对公收款账户已修改并记录审计日志', 'success', 3000);
          else if (isEdit) App.toast('信用交易对公收款账户已保存', 'success', 2400);
          else App.toast('信用交易对公收款账户已配置，已满足开启信用授信的对公账户前置条件', 'success', 3200);
        });
      }
    });
  };

  /* ============================================================
     M04 · 供应商拒单并取消
     ============================================================ */
  App.modals.m04 = function ({ orderNo }) {
    const o = App.order(orderNo); if (!o || o.payType !== 'CREDIT') { App.toast('订单不存在或非信用订单', 'warning'); return; }
    if (o.status !== 'WAIT_SHIP') { App.toast('仅待发货订单可拒单取消，当前状态已变更，请刷新后重试', 'warning', 2800); return; }
    const release = round2(o.totalAmount - (o.creditReleased || 0));
    App.openModal({
      title: '拒单并取消订单', subtitle: orderNo, size: 'sm',
      body: `<div class="alert alert-warning mb-12">${icon('warning')}<div>拒单后订单将立即取消：<b>将释放已占用信用额度 ${money(release)} 并恢复商品可售数量</b>，该操作不可撤销。</div></div>
        <div class="info-box mb-12">商品：${goodsOverviewText(o)}<br>买家：${esc(App.buyerDisplayName(o.buyerId))} · 订单金额 ${money(o.totalAmount)}（含运费 ${money(o.freightAmount)}）</div>
        <div class="form-item"><label class="form-label"><span class="req">*</span>拒单原因 <span class="char-count"><span id="m04-count">0</span>/200</span></label><textarea class="textarea" id="m04-reason" maxlength="200" placeholder="请填写拒单原因（5~200 字），将透传给买家，例如：该批次商品已被其他客户预订，库存不足，无法按约发货"></textarea><div class="form-error hidden" id="m04-err"></div></div>
        <div class="form-help">${icon('lock', 'icon-sm')} 拒单取消与买家取消、供应商发货不可同时生效；若买家已先取消或订单已发货，将提示「订单状态已变更，请刷新后重试」。</div>`,
      footer: `<button class="btn" data-close-btn>取消</button><button class="btn btn-danger" id="m04-submit">确认拒单并取消</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        const reasonEl = q('#m04-reason');
        reasonEl.addEventListener('input', () => { q('#m04-count').textContent = reasonEl.value.length; errBox(q, 'm04-err', ''); reasonEl.classList.remove('is-error'); });
        q('#m04-submit').addEventListener('click', () => {
          const reason = reasonEl.value.trim();
          if (reason.length < 5 || reason.length > 200) { setErr(q, 'm04-err', '#m04-reason', '请填写拒单原因（5~200 字）'); return; }
          const cur = App.order(orderNo);
          if (!cur || cur.status !== 'WAIT_SHIP') { close(); App.refresh(); App.toast('订单状态已变更，请刷新后重试', 'error', 2600); return; }
          const acc = App.accountBy(cur.supplierId, cur.buyerId); const before = acc.usedCredit;
          const rel = round2(cur.totalAmount - (cur.creditReleased || 0));
          const after = App.addLedger(acc, 'ORDER_CANCEL_RELEASE', cur.orderNo, '', before, -rel, '系统（供应商拒单联动）');
          const actual = round2(before - after);
          acc.usedCredit = after; acc.updatedAt = App.simNow();
          App.restockOrder(cur);
          cur.status = 'CANCELLED'; cur.cancelReason = '供应商拒单：' + reason; cur.cancelTime = App.simNow(); cur.creditReleased = round2((cur.creditReleased || 0) + rel);
          close(); App.refresh();
          App.toast(`已拒单并取消订单：释放信用额度 ${money(actual)} 并恢复商品可售数量，拒单原因已记录并透传买家`, 'success', 3600);
        });
      }
    });
  };

  /* ============================================================
     M05 · 供应商信用售后审核弹窗
     ============================================================ */
  App.modals.m05 = function ({ refundNo }) {
    const r = App.refund(refundNo); if (!r) return;
    const o = App.order(r.orderNo); if (!o) { App.toast('关联订单不存在', 'warning'); return; }
    if (!['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status)) { App.toast('该售后申请已处理，请刷新后重试', 'info', 2200); return; }
    const isWaitReturn = r.status === 'WAIT_RETURN';
    const isReturnFlow = r.refundType === 'RETURN_REFUND';
    const returnLg = r.returnLogistics || null;
    if (r.stage === 'POST_CONFIRM' && !o.arBillNo) {
      App.openModal({ title: '信用售后审核', subtitle: r.refundNo, size: 'sm', body: `<div class="alert alert-danger">${icon('warning')}<div><b>信用账单正在生成中，请稍后刷新重试</b><br>订单已确认收货，暂不可同意收货后售后退款。</div></div>`, footer: `<button class="btn btn-primary" data-close-btn>知道了</button>`, mount(ov, close) { ov.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close); } });
      return;
    }
    const bill = r.stage === 'POST_CONFIRM' ? App.bill(o.arBillNo) : null;
    const unpaidBefore = bill ? bill.unpaidAmount : 0;
    const refundTotal = r.refundTotalAmount;
    const creditRelease = r.stage === 'POST_CONFIRM' ? round2(Math.min(refundTotal, unpaidBefore)) : round2(Math.min(refundTotal, Math.max(0, round2(o.totalAmount - (o.creditReleased || 0)))));
    const overflowDelta = r.stage === 'POST_CONFIRM' ? round2(Math.max(0, refundTotal - unpaidBefore)) : 0;
    const remainingCredit = round2(o.totalAmount - (o.creditReleased || 0));
    const willFullClose = r.stage === 'PRE_CONFIRM' && refundTotal >= remainingCredit - 0.004;
    const calcNote = r.stage === 'POST_CONFIRM'
      ? (unpaidBefore <= 0
        ? `对应信用账单 ${bill.billNo} 已结清（未还余额 ¥0.00）：<b>本次不释放任何信用额度</b>，溢收 ${money(refundTotal)} 须由供应商通过线下对公方式退还买家。`
        : `对应账单 ${bill.billNo} 当前未还余额 ${money(unpaidBefore)}：本次仅按未还余额上限释放信用额度 <b>${money(creditRelease)}</b>${overflowDelta > 0 ? `；超出未还余额的 <b class="text-red">${money(overflowDelta)}</b> 计入「溢收待退」，由供应商线下对公退还买家，<b>不释放信用额度</b>` : ''}。`)
      : `收货前售后退款尚未生成应收账单与佣金：本次释放金额不超过订单剩余信用占额（${money(remainingCredit)}），实际释放 <b>${money(creditRelease)}</b>。${willFullClose ? '本次退款将达到全额退款，同意后订单直接关闭/取消、终止 15 天自动收货、<b>不生成应收账单、不计提佣金</b>。' : '部分退款后订单保持待收货并恢复自动收货计时；已发货售后退款不自动回补商品库存。'}`;
    const rejectForm = isWaitReturn ? '' : `<div class="form-item"><label class="form-label"><span class="req">*</span>驳回原因（仅点击「驳回」时必填，5~200 字）<span class="char-count"><span id="m05-count">0</span>/200</span></label><textarea class="textarea" id="m05-reject" maxlength="200" placeholder="同意退款时无需填写；驳回时必须填写具体原因并透传买家，例如：破损照片与物流签收记录不符，请补充开箱视频后重新申请"></textarea><div class="form-error hidden" id="m05-err"></div></div>`;
    const body = `
      <div class="kv-grid cols-3 mb-12" style="font-size:12px;">
        <div class="kv-item"><span class="k">售后单号</span><span class="v bold">${r.refundNo}</span></div>
        <div class="kv-item"><span class="k">关联订单</span><span class="v">${o.orderNo}</span></div>
        <div class="kv-item"><span class="k">分销商</span><span class="v">${esc(App.buyerDisplayName(r.buyerId))}</span></div>
        <div class="kv-item"><span class="k">归属阶段</span><span class="v">${r.stage === 'PRE_CONFIRM' ? tag('收货前', 'primary') : tag('收货后', 'warning')}</span></div>
        <div class="kv-item"><span class="k">售后类型</span><span class="v">${r.refundType === 'REFUND_ONLY' ? '仅退款' : '退货退款'}</span></div>
        <div class="kv-item"><span class="k">申请时间</span><span class="v">${esc(r.applyTime)}</span></div>
      </div>
      <div class="m06-allocation-wrap mb-12"><div class="table-wrap"><table class="el-table"><thead><tr><th>退款商品 / 规格</th><th class="num">行实付额</th><th class="num">商品退款额</th></tr></thead><tbody>${r.lines.length ? r.lines.map(l => `<tr><td>${esc(l.goodsName)}<div class="cell-sub">${esc(l.spec || '')}</div></td><td class="num">${money(l.payAmount)}</td><td class="num"><b class="text-orange">${money(l.refundLineAmount)}</b></td></tr>`).join('') : '<tr><td colspan="3" class="muted center">仅退运费，无商品行退款</td></tr>'}</tbody></table></div></div>
      <div class="calc-bar" style="margin-top:0;margin-bottom:12px;"><span class="cb-item">商品退款额 <strong>${money(r.goodsRefundAmount)}</strong></span><span class="cb-item">退运费额 <strong>${money(r.freightRefundAmount || 0)}</strong></span><span class="cb-item">退款总计 <strong class="red">${money(refundTotal)}</strong></span></div>
      <div class="info-box mb-12"><b>申请原因：</b>${esc(r.reason || '—')}<div class="afs-image-row"><span class="afs-evidence">凭证图 1</span><span class="afs-evidence">凭证图 2</span>${r.evidenceCount > 2 ? `<span class="afs-evidence">+${r.evidenceCount - 2} 张</span>` : ''}</div></div>
      <div class="alert ${r.stage === 'POST_CONFIRM' && (overflowDelta > 0 || unpaidBefore <= 0) ? 'alert-warning' : 'alert-info'} mb-12">${icon('info')}<div><b>${r.stage === 'POST_CONFIRM' ? '收货后退款信用释放与溢收处理：' : '收货前退款处理：'}</b>${calcNote}</div></div>
      ${isReturnFlow ? `<div class="info-box ${isWaitReturn && returnLg ? 'blue' : 'amber'} mb-12"><b>退货退款流程：</b>${isWaitReturn ? (returnLg ? `买家已填写退货物流：<b>${esc(returnLg.company || '—')}</b> · 单号 <b>${esc(returnLg.trackingNo || '—')}</b> · 寄回时间 ${esc(returnLg.shippedAt || '—')}。请确认收到退货后完成退款。` : '已同意退货，等待买家填写退货物流信息并寄回商品。') : '同意退货后进入「待买家寄回」，买家填写退货物流信息并寄回后，供应商确认收货再完成退款与信用释放。'}</div>` : ''}
      ${rejectForm}`;
    App.openModal({
      title: '信用售后审核', subtitle: `${r.refundNo} · ${o.orderNo}`, size: 'lg', body,
      footer: isWaitReturn
        ? `<button class="btn" data-close-btn>取消</button><button class="btn btn-success" id="m05-approve-btn" ${(!returnLg || !returnLg.trackingNo) ? 'disabled title="买家尚未填写退货物流信息"' : ''}>${icon('check', 'icon-sm')}确认收到退货并完成退款</button>`
        : `<button class="btn" data-close-btn>取消</button><button class="btn btn-danger-plain" id="m05-reject-btn">驳回申请</button><button class="btn btn-success" id="m05-approve-btn">${icon('check', 'icon-sm')}${isReturnFlow ? '同意退货' : '同意退款'}</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        const rejEl = q('#m05-reject');
        if (rejEl) rejEl.addEventListener('input', () => { q('#m05-count').textContent = rejEl.value.length; errBox(q, 'm05-err', ''); rejEl.classList.remove('is-error'); });
        function doReject() {
          const reason = rejEl.value.trim();
          if (reason.length < 5 || reason.length > 200) { setErr(q, 'm05-err', '#m05-reject', '驳回时请填写具体原因（5~200 字），便于买家核对后重新申请'); return; }
          const cur = App.refund(r.refundNo); if (!cur || cur.status !== 'PENDING_AUDIT') { close(); App.refresh(); App.toast('该售后申请已被处理，请刷新后重试', 'warning'); return; }
          cur.status = 'REJECTED'; cur.auditTime = App.simNow(); cur.auditRemark = reason;
          const ord = App.order(cur.orderNo);
          if (cur.stage === 'PRE_CONFIRM' && ord && ord.status === 'WAIT_RECEIVE') {
            const dl = dateOnly(ord.autoConfirmDeadline); const minDl = addDays(today(), 2);
            if (dl < minDl && (ord.autoConfirmDelayCount || 0) < 2) { ord.autoConfirmDeadline = minDl + ' ' + App.simNow().slice(11); ord.autoConfirmDelayCount = (ord.autoConfirmDelayCount || 0) + 1; }
          }
          close(); App.refresh();
          App.toast('已驳回售后申请，驳回原因已透传买家；信用额度、账单余额与商品可售数量均不变，订单恢复自动收货计时', 'info', 3400);
        }
        function agreeReturn() {
          const cur = App.refund(r.refundNo); if (!cur || cur.status !== 'PENDING_AUDIT' || cur.refundType !== 'RETURN_REFUND') { close(); App.refresh(); App.toast('该售后申请已被处理，请刷新后重试', 'warning'); return; }
          cur.status = 'WAIT_RETURN'; cur.auditTime = App.simNow(); cur.returnAgreedAt = App.simNow();
          cur.auditRemark = '同意退货申请，请买家填写退货物流信息并寄回商品；供应商确认收到退货后完成退款。';
          close(); App.refresh();
          App.toast('已同意退货申请，等待买家填写退货物流信息并寄回商品', 'success', 3400);
        }
        function doApprove() {
          const cur = App.refund(r.refundNo); if (!cur || !['PENDING_AUDIT', 'WAIT_RETURN'].includes(cur.status)) { close(); App.refresh(); App.toast('该售后申请已被处理，请刷新后重试', 'warning'); return; }
          if (cur.refundType === 'RETURN_REFUND') {
            if (cur.status === 'PENDING_AUDIT') { agreeReturn(); return; }
            if (cur.status !== 'WAIT_RETURN') { close(); App.refresh(); App.toast('该售后申请当前状态不可确认收货退款', 'warning'); return; }
            if (!cur.returnLogistics || !cur.returnLogistics.trackingNo) { App.toast('买家尚未填写退货物流信息，暂不可确认收到退货并完成退款', 'warning', 3000); return; }
          }
          const ord = App.order(cur.orderNo); const acc = App.accountBy(ord.supplierId, ord.buyerId);
          if (cur.stage === 'POST_CONFIRM') {
            if (!ord.arBillNo) { App.toast('信用账单正在生成中，请稍后刷新重试', 'error', 3000); return; }
            const b = App.bill(ord.arBillNo); const unpaidB = b.unpaidAmount;
            const amt = cur.refundTotalAmount; const releaseAmt = round2(Math.min(amt, unpaidB)); const overflow = round2(Math.max(0, amt - unpaidB));
            b.refundDeductAmount = round2(Math.min(b.originBillAmount, (b.refundDeductAmount || 0) + amt));
            App.recalcBill(b);
            b.refundRecords = b.refundRecords || [];
            b.refundRecords.push({ refundNo: cur.refundNo, refundAmount: amt, refundType: cur.refundType, finishTime: App.simNow(), creditReleaseAmount: releaseAmt, overflowDelta: overflow, note: releaseAmt <= 0 ? '账单无未还余额，退款全部计入溢收待退，不释放信用额度' : overflow > 0 ? '按退款金额与账单未还余额的较小值释放信用，超出部分计入溢收待退' : '退款未超过账单未还余额，全额释放对应信用额度' });
            b.creditReleaseAmount = releaseAmt; b.refundCreditReleaseStatus = 'SYNC_SUCCESS';
            let actualRelease = 0;
            if (releaseAmt > 0.004) {
              const before = acc.usedCredit;
              const after = App.addLedger(acc, 'POST_CONFIRM_REFUND_RELEASE', cur.refundNo, b.billNo, before, -releaseAmt, '系统（售后退款冲减联动）');
              actualRelease = round2(before - after); acc.usedCredit = after; acc.updatedAt = App.simNow();
            }
            cur.creditReleaseAmount = actualRelease; cur.overflowDelta = overflow; cur.status = 'APPROVED'; cur.auditTime = App.simNow();
            cur.auditRemark = `同意${cur.refundType === 'REFUND_ONLY' ? '仅退款' : '退货退款'}：已冲减账单 ${b.billNo}，释放信用额度 ${money(actualRelease)}${overflow > 0 ? `，溢收 ${money(overflow)} 线下对公退还，不释放信用额度` : ''}；不自动回补库存。`;
            // 售后退佣（仅行商品退款额，不含退运费）
            let deductTotal = 0;
            cur.lines.forEach(l => {
              const goods = ord.goods[l.lineIndex]; if (!goods) return;
              const rate = ord.commissionRateSnapshot;
              const lineId = App.orderLineId(l.lineIndex);
              const lineGoodsCap = round2(goods.payAmount - (goods.preConfirmRefundAmount || 0));
              const charged = round2(lineGoodsCap * rate / 100);
              const priorDeduct = round2(DB.COMMISSION_DETAILS.filter(d => d.itemType === 'REFUND_DEDUCT' && d.orderNo === ord.orderNo && d.sourceLineId === lineId).reduce((s, d) => s + Math.abs(d.commissionAmount || 0), 0));
              const remainCap = Math.max(0, round2(charged - priorDeduct));
              const priorRefundedLine = round2(DB.REFUNDS.filter(rr => rr.orderNo === ord.orderNo && rr.stage === 'POST_CONFIRM' && rr.status === 'APPROVED' && rr.refundNo !== cur.refundNo).reduce((s, rr) => s + (rr.lines || []).filter(x => x.lineIndex === l.lineIndex).reduce((ss, x) => ss + (x.refundLineAmount || 0), 0), 0));
              const totalRefundedLine = round2(priorRefundedLine + l.refundLineAmount);
              const raw = round2(l.refundLineAmount * rate / 100);
              const deduct = totalRefundedLine >= lineGoodsCap - 0.004 ? remainCap : round2(Math.min(raw, remainCap));
              if (deduct <= 0) return;
              deductTotal = round2(deductTotal + deduct);
              const month = App.resolveBillingMonth(ord.supplierId, today().slice(0, 7));
              DB.COMMISSION_DETAILS.unshift({ detailNo: App.genNo('CDT'), supplierId: ord.supplierId, billingMonth: month, itemType: 'REFUND_DEDUCT', sourceDocNo: cur.refundNo, sourceLineId: lineId, orderNo: ord.orderNo, baseAmount: l.refundLineAmount, commissionRate: rate, commissionAmount: -deduct, billBindStatus: 'UNBILLED', commissionBillNo: '', createdAt: App.simNow(), desc: `收货后售后退货冲减（行商品退款额 ${money(l.refundLineAmount)} × ${rate}%，运费不冲佣）` });
            });
            ord.creditReleased = round2((ord.creditReleased || 0) + actualRelease);
            App.refreshOverdue(ord.buyerId, ord.supplierId);
            close(); App.refresh();
            App.toast(`已同意退款：冲减账单 ${b.billNo} ${money(amt)}，释放信用额度 ${money(actualRelease)}${overflow > 0 ? `，产生溢收待退 ${money(overflow)}（由供应商线下对公退还，不释放信用）` : ''}；已生成退佣冲减 -${money(deductTotal)}（退运费不冲佣）`, 'success', 4400);
          } else {
            const remainingBefore = Math.max(0, round2(ord.totalAmount - (ord.creditReleased || 0)));
            const rel = round2(Math.min(cur.refundTotalAmount, remainingBefore));
            cur.lines.forEach(l => { const line = ord.goods[l.lineIndex]; if (line) line.preConfirmRefundAmount = round2((line.preConfirmRefundAmount || 0) + l.refundLineAmount); });
            ord.creditReleased = round2((ord.creditReleased || 0) + rel);
            const before = acc.usedCredit;
            const after = App.addLedger(acc, 'PRE_CONFIRM_REFUND_RELEASE', cur.refundNo, '', before, -rel, '系统（售后退款释放联动）');
            const actualRelease = round2(before - after); acc.usedCredit = after; acc.updatedAt = App.simNow();
            cur.creditReleaseAmount = actualRelease; cur.overflowDelta = 0; cur.status = 'APPROVED'; cur.auditTime = App.simNow();
            const remainingAfter = round2(ord.totalAmount - ord.creditReleased);
            const fullClose = remainingAfter <= 0.004;
            let autoExtended = false;
            if (fullClose) { ord.status = 'CANCELLED'; ord.cancelReason = '收货前售后退款全额退款，订单关闭'; ord.cancelTime = App.simNow(); }
            else {
              const dl = dateOnly(ord.autoConfirmDeadline); const minDl = addDays(today(), 2);
              if (dl < minDl && (ord.autoConfirmDelayCount || 0) < 2) {
                ord.autoConfirmDeadline = minDl + ' ' + App.simNow().slice(11);
                ord.autoConfirmDelayCount = (ord.autoConfirmDelayCount || 0) + 1;
                autoExtended = true;
              }
            }
            cur.auditRemark = `同意${cur.refundType === 'REFUND_ONLY' ? '仅退款' : '退货退款'}：收货前售后退款，释放信用额度 ${money(actualRelease)}；${fullClose ? '全额退款，订单关闭并终止自动收货，不生账单不计佣金' : (autoExtended ? '部分退款，订单保持待收货并补足至少 48 小时自动收货窗口' : '部分退款，订单保持待收货并恢复自动收货计时')}；已发货不自动回补商品库存。`;
            close(); App.refresh();
            App.toast(fullClose ? `已同意全额退款：订单已关闭并释放全部剩余信用额度 ${money(actualRelease)}，终止自动收货，不生账单不计佣金；不自动回补库存` : `已同意退款：释放信用额度 ${money(actualRelease)}；订单保持待收货并${autoExtended ? '补足至少 48 小时自动收货窗口' : '恢复自动收货计时'}，不自动回补库存，确认收货时按行净额重算佣金`, 'success', 4200);
          }
        }
        const rejBtn = q('#m05-reject-btn'); if (rejBtn) rejBtn.addEventListener('click', doReject);
        q('#m05-approve-btn').addEventListener('click', () => {
          const cur = App.refund(r.refundNo);
          if (cur && cur.status === 'PENDING_AUDIT' && cur.refundType === 'RETURN_REFUND') agreeReturn();
          else doApprove();
        });
      }
    });
  };

  /* ============================================================
     M06 · 确认核销 / 主动登记核销弹窗（信用应收）
     公共核销执行
     ============================================================ */
  function processARVerify({ voucher, rows, receiveDate, diffReason, remark, opts }) {
    const autoClosed = [];
    const pairBefore = {};
    const touchedBills = [];
    rows.forEach(row => {
      const b = row.bill; const amt = round2(row.verifiedAmount); if (amt <= 0.004) return;
      const key = b.supplierId + '|' + b.buyerId; if (!(key in pairBefore)) pairBefore[key] = !!App.accountBy(b.supplierId, b.buyerId).overdueFrozen;
      const rec = { verifyNo: App.genNo('REC', 6), verifySource: opts.manual ? 'SUPPLIER_MANUAL' : 'BUYER_VOUCHER_AUDIT', voucherNo: voucher ? voucher.voucherNo : '', amount: amt, receiveDate, bankRefNo: opts.bankRefNo || (voucher ? voucher.bankRefNo : ''), syncStatus: 'SYNC_SUCCESS', operator: App.supplierName(b.supplierId) + '（财务 王会计）', remark: remark || (opts.manual ? '供应商财务主动登记收款核销' : '审核买家还款回单并核销'), createdAt: App.simNow() };
      b.records = b.records || []; b.records.push(rec); b.paidAmount = round2(b.paidAmount + amt); App.recalcBill(b);
      const acc = App.accountBy(b.supplierId, b.buyerId); const before = acc.usedCredit;
      const after = App.addLedger(acc, 'REPAY_VERIFY_RELEASE', rec.verifyNo, b.billNo, before, -amt, '系统（财务核销联动）');
      const actual = round2(before - after); acc.usedCredit = after; acc.updatedAt = App.simNow();
      row.actualRelease = actual; row.verifyNo = rec.verifyNo; touchedBills.push(b);
    });
    let verifiedTotal = 0;
    rows.forEach(r => { verifiedTotal = round2(verifiedTotal + round2(r.verifiedAmount)); });
    if (voucher) {
      voucher.auditStatus = 'APPROVED'; voucher.verifiedTotalAmount = verifiedTotal; voucher.diffReason = diffReason || ''; voucher.receiveDate = receiveDate; voucher.auditTime = App.simNow();
      voucher.allocations.forEach(a => { const row = rows.find(x => x.bill.billNo === a.billNo); a.verifiedAmount = row ? round2(row.verifiedAmount) : 0; });
    }
    if (opts.manual) {
      touchedBills.filter(b => b.unpaidAmount <= 0.004).forEach(b => {
        DB.VOUCHERS.filter(v => v.auditStatus === 'PENDING_AUDIT' && v.allocations.some(a => a.billNo === b.billNo)).forEach(v => {
          const allSettled = v.allocations.every(a => { const ab = App.bill(a.billNo); return !ab || ab.unpaidAmount <= 0.004; });
          if (!allSettled || autoClosed.includes(v.voucherNo)) return;
          autoClosed.push(v.voucherNo); v.auditStatus = 'CLOSED_BY_MANUAL_VERIFY'; v.verifiedTotalAmount = 0; v.receiveDate = null; v.auditTime = App.simNow(); v.diffReason = ''; v.rejectReason = '';
          v.allocations.forEach(a => { a.verifiedAmount = 0; });
        });
      });
    }
    // 重算各 (supplierId, buyerId) 逾期数并自动解冻
    const unfrozen = [];
    Object.keys(pairBefore).forEach(key => {
      const [sid, bid] = key.split('|');
      const count = App.refreshOverdue(bid, sid);
      if (pairBefore[key] && count === 0) unfrozen.push({ sid, bid });
    });
    const actualTotal = round2(rows.reduce((s, r) => s + (r.actualRelease || 0), 0));
    return { verifiedTotal, actualTotal, autoClosed, unfrozen, count: rows.filter(r => r.verifiedAmount > 0.004).length };
  }
  App.processARVerify = processARVerify;

  App.modals.m06 = function ({ mode, voucherNo, billNos }) {
    const isAudit = mode === 'audit';
    let voucher = null, rows = [], buyerId, supplierId;
    if (isAudit) {
      voucher = App.voucher(voucherNo); if (!voucher || voucher.auditStatus !== 'PENDING_AUDIT') { App.toast('该还款凭证已处理或不存在，请刷新后重试', 'warning'); return; }
      buyerId = voucher.buyerId; supplierId = voucher.supplierId;
      rows = voucher.allocations.map(a => ({ bill: App.bill(a.billNo), applyAmount: a.applyAmount }));
    } else {
      rows = (billNos || []).map(no => App.bill(no)).filter(b => b && b.unpaidAmount > 0).map(b => ({ bill: b, applyAmount: null }));
      if (!rows.length) { App.toast('所选账单已无未还余额或不存在', 'warning'); return; }
      if (new Set(rows.map(r => r.bill.supplierId)).size > 1 || new Set(rows.map(r => r.bill.buyerId)).size > 1) { App.toast('仅支持同一供应商、同一分销商的账单合并核销', 'warning'); return; }
      supplierId = rows[0].bill.supplierId; buyerId = rows[0].bill.buyerId;
    }
    const sup = DB.SUPPLIERS[supplierId], buyer = DB.BUYER_DISPLAY ? '' : App.buyerDisplayName(buyerId);
    const latestConfirmDate = rows.reduce((mx, r) => maxDate(mx, dateOnly(r.bill.confirmedAt)), '0000-01-01');
    const state = { amounts: {}, receiveDate: isAudit ? voucher.payDate : today(), diffReason: '', remark: '', bankRefNo: '', files: [] };
    rows.forEach(r => { state.amounts[r.bill.billNo] = isAudit ? round2(Math.min(r.applyAmount, r.bill.unpaidAmount)) : round2(r.bill.unpaidAmount); });
    if (!isAudit) {
      // 主动登记默认银行流水号留空，由财务填写
    }
    const pendingVouchers = !isAudit ? DB.VOUCHERS.filter(v => v.auditStatus === 'PENDING_AUDIT' && v.allocations.some(a => rows.some(r => r.bill.billNo === a.billNo))) : [];
    const allZero = rows.every(r => r.bill.unpaidAmount <= 0.004);

    let topHtml = '';
    if (isAudit) {
      topHtml = `<div class="m06-receipt-layout">
          <div class="receipt-preview">${receiptPaper({ title: '网上银行电子回单', bank: sup.bank.bank, amount: voucher.voucherAmount, payer: App.buyerDisplayName(voucher.buyerId), payee: sup.bank.accountName, payeeAccount: App.formatAcct(sup.bank.accountNo), bankRefNo: voucher.bankRefNo, payDate: voucher.payDate, purpose: '信用货款合并还款' })}<div class="text-sm muted mt-8" style="text-align:center;">回单共 ${voucher.images} 张</div></div>
          <div class="m06-meta-list">
            <div><span class="ml-k">凭证号</span><b>${voucher.voucherNo}</b></div>
            <div><span class="ml-k">提交时间</span>${esc(voucher.submitTime)}</div>
            <div><span class="ml-k">分销商</span>${esc(App.buyerDisplayName(voucher.buyerId))}</div>
            <div><span class="ml-k">供应商</span>${esc(sup.name)}</div>
            <div><span class="ml-k">合并账单数</span>${voucher.allocations.length} 张</div>
            <div><span class="ml-k">申报总额</span><b class="num" style="color:#FF4D4F;">${money(voucher.voucherAmount)}</b></div>
            <div><span class="ml-k">银行流水号</span><span class="num">${esc(voucher.bankRefNo)}</span></div>
            <div><span class="ml-k">打款日期</span>${voucher.payDate}</div>
            <div><span class="ml-k">最新未还合计</span><span class="num">${money(round2(rows.reduce((s, r) => s + r.bill.unpaidAmount, 0)))}</span></div>
            <div class="info-box mt-8" style="font-size:11.5px;">${icon('info', 'icon-sm')} 审核页实时对比申报额与账单最新未还余额；如已发生售后退款，请按最新余额核销并将多收差额线下退还买家。</div>
          </div>
        </div>`;
    } else {
      topHtml = `${pendingVouchers.length ? `<div class="alert alert-warning mb-12">${icon('warning')}<div><b>所选账单存在买家已上传的待审核凭证，建议优先审核：</b>${pendingVouchers.map(v => `${v.voucherNo}（${money(v.voucherAmount)}）`).join('、')}。<br>若继续主动登记核销，且核销后对应账单未还余额归零，系统将自动关闭对应待审凭证（状态置为「已由主动核销关闭」）并通知买家，避免产生僵尸待审单。</div></div>` : ''}
        <div class="info-box blue mb-12" style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;"><span>${icon('bank', 'icon-sm')} 收款账户：<b>${esc(sup.bank.accountName)}</b> · ${esc(sup.bank.bank)} · <span class="num">${esc(App.formatAcct(sup.bank.accountNo))}</span></span><button type="button" class="copy-text" data-copy="${App.formatAcct(sup.bank.accountNo)}" data-copy-tip="已复制收款账号">${icon('copy', 'icon-sm')}复制账号</button></div>
        <div class="info-box mb-12">${icon('info', 'icon-sm')} 主动登记核销为免传图快捷入口：财务核对银行到账后直接登记实收金额、收款日期与银行流水号，一步完成核销与信用额度释放；支持一次性全额或分次部分核销。</div>`;
    }
    const allocRowsHtml = rows.map(r => {
      const b = r.bill; const unpaid = b.unpaidAmount; const val = state.amounts[b.billNo];
      let hint = '', hintCls = 'cell-sub';
      if (isAudit) {
        if (unpaid <= 0.004) { hint = '该账单已无未还余额（可能已结清 / 售后退款冲减），本次核销额只能为 0.00，请驳回凭证并由线下退还买家'; hintCls = 'row-danger-text'; }
        else if (unpaid < r.applyAmount - 0.004) { hint = `该账单发生售后退款，请按最新未还余额 ${money(unpaid)} 核销，并将多收差额 ${money(round2(r.applyAmount - unpaid))} 线下退还买家`; hintCls = 'row-warn-text'; }
        else hint = '申报额未超过最新未还余额；可沿用申报额，也可按实际到账改额（如改为 0.00，该行不生成核销流水）';
      } else {
        hint = '可修改为部分核销：须 0.01 ≤ 本次核销额 ≤ 当前未还余额';
      }
      return `<tr data-alloc-row="${b.billNo}">
        <td><div class="bill-no" style="font-size:12px;">${b.billNo}</div><div class="cell-sub">到期日 ${b.dueDate}${b.isOverdue ? ' · <span class="text-red">已逾期</span>' : ''}</div></td>
        ${isAudit ? `<td class="num">${money(r.applyAmount)}</td>` : ''}
        <td class="num"><b class="${unpaid > 0 ? 'amount-orange' : 'muted'}">${money(unpaid)}</b></td>
        <td><input type="number" class="amount-input" data-alloc-input="${b.billNo}" min="0" max="${unpaid}" step="0.01" value="${Number(val).toFixed(2)}" ${unpaid <= 0.004 ? 'disabled' : ''} aria-label="本次核销额"><div class="row-danger-text" data-row-err="${b.billNo}" style="display:none;"></div></td>
        <td><div class="${hintCls}" style="max-width:270px;">${hint}</div></td>
      </tr>`;
    }).join('');
    const body = `
      ${topHtml}
      <div class="m06-allocation-wrap">
        <div class="table-wrap"><table class="el-table allocation-table">
          <thead><tr><th>账单号 / 到期日</th>${isAudit ? '<th class="num">买家申报额</th>' : ''}<th class="num">账单最新未还余额</th><th style="width:144px;">本次核销额（可改）</th><th>提示</th></tr></thead>
          <tbody>${allocRowsHtml}</tbody>
        </table></div>
      </div>
      <div class="calc-bar">
        ${isAudit ? `<span class="cb-item">申报总额 <strong>${money(voucher.voucherAmount)}</strong></span><span class="cb-item">本次实核总额 <strong class="blue" id="m06-total">¥0.00</strong></span><span class="cb-item">差异额 <strong id="m06-diff">¥0.00</strong></span>` : `<span class="cb-item">账单张数 <strong>${rows.length} 张</strong></span><span class="cb-item">本次实核总额 <strong class="blue" id="m06-total">¥0.00</strong></span><span class="cb-item">预计释放信用额度 <strong id="m06-release">¥0.00</strong></span>`}
      </div>
      <div class="form-row mt-12">
        <div class="form-item"><label class="form-label"><span class="req">*</span>${isAudit ? '收款日期（默认带出买家打款日期）' : '收款日期'}</label><input type="date" class="input" id="m06-receiveDate" min="${latestConfirmDate}" max="${today()}" value="${state.receiveDate}"><div class="form-help">收款日期不得早于所选账单最晚确认收货日（${latestConfirmDate}），且不得晚于今天（${today()}），可按实际到账日微调。</div><div class="form-error hidden" id="m06-date-err"></div></div>
        ${isAudit ? `<div class="form-item"><label class="form-label">银行流水号（凭证带出）</label><input class="input" value="${esc(voucher.bankRefNo)}" readonly><div class="form-help">对应回单银行流水号；核销后将生成收款核销流水并留档。</div></div>`
          : `<div class="form-item"><label class="form-label"><span class="req">*</span>银行流水号</label><input class="input" id="m06-bankRef" maxlength="40" placeholder="请填写银行到账流水号（6~40 位字母/数字/短横线）" value="${esc(state.bankRefNo)}"><div class="form-error hidden" id="m06-bankref-err"></div></div>`}
      </div>
      ${isAudit ? `<div class="m06-diff-box hidden" id="m06-diff-box"><div class="form-item" style="margin-bottom:10px;"><label class="form-label"><span class="req">*</span>差异说明（实核总额与申报总额不一致时必填，5~200 字）<span class="char-count"><span id="m06-diff-count">0</span>/200</span></label><textarea class="textarea" id="m06-diffReason" maxlength="200" rows="2" placeholder="请说明差异原因，将透传给买家查看，例如：按账单最新未还余额核销，多收差额 ¥1,000.00 已协商线下对公退还"></textarea><div class="form-error hidden" id="m06-diff-err"></div></div></div>` : ''}
      <div class="form-item" style="margin-bottom:6px;"><label class="form-label">备注（选填，最多 100 字）</label><input class="input" id="m06-remark" maxlength="100" placeholder="选填，例如：核对银行到账流水无误" value="${esc(state.remark)}"></div>
      ${!isAudit ? `<div class="form-item" style="margin-bottom:6px;"><label class="form-label">上传银行回单（选填）</label><div class="flex-center gap-8 wrap"><input type="file" id="m06-file" accept="image/*,.pdf" style="display:none;"><button type="button" class="btn btn-sm" id="m06-file-demo-btn">${icon('upload', 'icon-sm')}使用示例回单</button><span class="text-sm muted">主动登记免传图；可选上传银行回单留档（最多 3 张）</span></div><div id="m06-chips"></div></div>` : ''}
      <div id="m06-summary-err" class="form-error hidden" style="margin-top:8px;"></div>`;
    const pendingList = isAudit ? '' : `<div class="alert alert-warning">${icon('info')}<div>${pendingVouchers.length ? '所选账单存在买家待审核凭证，核销后若账单归零将自动关闭对应待审凭证。' : '主动登记核销确认后立即生成核销流水并释放信用额度，核销流水生成后不可修改。'}</div></div>`;
    const footer = `<button class="btn" data-close-btn>取消</button>${isAudit ? `<button class="btn btn-danger-plain" id="m06-reject">驳回凭证</button>` : ''}<button class="btn btn-primary" id="m06-confirm">${isAudit ? '确认核销' : '确认主动登记核销'}</button>`;
    App.openModal({
      title: isAudit ? '审核还款凭证并核销' : '主动登记收款核销', subtitle: `${esc(sup.name)} · ${esc(App.buyerDisplayName(buyerId))}`, size: 'xl', body, footer,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        bindCopy(overlay);
        const confirmBtn = q('#m06-confirm');
        const dateEl = q('#m06-receiveDate');
        const diffReasonEl = q('#m06-diffReason') || null;
        const bankRefEl = q('#m06-bankRef') || null;
        const allocInputs = Array.from(overlay.querySelectorAll('[data-alloc-input]'));
        function renderChips() { const box = q('#m06-chips'); if (box) { box.innerHTML = chipsHtml(state.files, 'm06'); bindChipRemove(overlay, state, renderChips); } }
        if (!isAudit) {
          bindFileUpload(overlay, { inputId: 'm06-file', addBtnId: 'm06-file-demo-btn', demoName: '收款回单_示例.jpg', max: 3, state, onChange: renderChips });
        }
        function validate(showAll = false) {
          let invalid = false; let total = 0; let positive = 0;
          rows.forEach(r => {
            const b = r.bill; const inp = allocInputs.find(i => i.dataset.allocInput === b.billNo); const raw = inp ? inp.value.trim() : '';
            const numVal = raw === '' ? NaN : Number(raw);
            const rowErrEl = overlay.querySelector(`[data-row-err="${b.billNo}"]`);
            let rowErr = '';
            if (b.unpaidAmount <= 0.004) {
              state.amounts[b.billNo] = 0;
              if (rowErrEl) rowErrEl.style.display = 'none';
              return;
            }
            if (!isFinite(numVal)) rowErr = '请输入有效金额（最多两位小数）';
            else if (isAudit && numVal < -0.004) rowErr = '本次核销额不能为负数';
            else if (!isAudit && numVal < 0.01 - 0.004) rowErr = '主动登记核销每笔金额须 ≥ ¥0.01；如无需核销该账单请取消勾选';
            else if (numVal > b.unpaidAmount + 0.004) rowErr = `本次核销额不能超过当前未还余额（${money(b.unpaidAmount)}）`;
            const rounded = isFinite(numVal) ? round2(Math.max(0, numVal)) : NaN;
            state.amounts[b.billNo] = isFinite(rounded) ? rounded : NaN;
            if (rowErr) { invalid = true; if (rowErrEl) { rowErrEl.textContent = rowErr; rowErrEl.style.display = ''; } inp.classList.add('is-error'); }
            else { if (rowErrEl) rowErrEl.style.display = 'none'; inp.classList.remove('is-error'); if (isFinite(rounded)) { total = round2(total + rounded); if (rounded > 0.004) positive++; } }
          });
          // re-sum in case of rounding oddities
          total = round2(rows.reduce((s, r) => s + (isFinite(state.amounts[r.bill.billNo]) ? state.amounts[r.bill.billNo] : 0), 0));
          positive = rows.filter(r => (state.amounts[r.bill.billNo] || 0) > 0.004).length;
          const totalEl = q('#m06-total'); if (totalEl) totalEl.textContent = money(total);
          const diff = isAudit ? round2(total - voucher.voucherAmount) : 0;
          if (isAudit) {
            const diffEl = q('#m06-diff'); if (diffEl) { diffEl.textContent = App.moneySigned(diff); diffEl.className = Math.abs(diff) > 0.004 ? 'text-red' : ''; }
          } else { const relEl = q('#m06-release'); if (relEl) relEl.textContent = money(total); }
          // date
          const dv = dateEl.value;
          let dateErr = '';
          if (!dv || dv < latestConfirmDate || dv > today()) dateErr = `收款日期不能早于所选账单最晚确权日（${latestConfirmDate}）且不能晚于当天（${today()}）`;
          setErr(q, 'm06-date-err', '#m06-receiveDate', dateErr);
          // bank ref
          let brErr = '';
          if (!isAudit && bankRefEl) { const br = bankRefEl.value.trim(); if (!/^[A-Za-z0-9-]{6,40}$/.test(br)) brErr = '请填写正确的银行流水号（6~40 位字母、数字或短横线）'; setErr(q, 'm06-bankref-err', '#m06-bankRef', brErr); }
          // diff box
          let diffErr = ''; let diffInvalid = false;
          if (isAudit) {
            const needDiff = Math.abs(diff) > 0.004;
            const box = q('#m06-diff-box'); if (box) box.classList.toggle('hidden', !needDiff);
            if (needDiff) {
              const dr = (diffReasonEl.value || '').trim();
              if (dr.length < 5 || dr.length > 200) {
                diffInvalid = true; invalid = true;
                diffErr = '本次实核总额与买家申报总额不一致（' + (diff > 0 ? '多核销 ' : '少核销 ') + money(Math.abs(diff)) + '），须填写 5~200 字的差异说明，将透传给买家查看';
                if (showAll || dr.length > 0) setErr(q, 'm06-diff-err', '#m06-diffReason', diffErr); else { setErr(q, 'm06-diff-err', null, ''); diffReasonEl.classList.remove('is-error'); }
              } else setErr(q, 'm06-diff-err', null, '');
            } else { setErr(q, 'm06-diff-err', null, ''); if (diffReasonEl) diffReasonEl.classList.remove('is-error'); }
          }
          // summary errors
          let sumErr = '';
          if (allZero) sumErr = '所选账单最新未还余额均为 ¥0.00：已禁用「确认核销」，仅允许驳回凭证并由供应商线下退还买家';
          else if (positive === 0 || total < 0.01 - 0.004) sumErr = '整张凭证核销总额须大于 0（单笔可为 0.00，但至少 1 笔 > 0 且合计 ≥ ¥0.01）';
          else if (dateErr) sumErr = dateErr;
          else if (brErr) sumErr = brErr;
          else if (isAudit && diffInvalid) sumErr = '本次实核总额与买家申报总额不一致（' + (diff > 0 ? '多核销 ' : '少核销 ') + money(Math.abs(diff)) + '），请填写 5~200 字差异说明后再确认核销';
          const sumEl = q('#m06-summary-err');
          if (sumErr) { sumEl.classList.remove('hidden'); sumEl.innerHTML = icon('warning', 'icon-sm') + '<span>' + sumErr + '</span>'; invalid = true; }
          else sumEl.classList.add('hidden');
          if (dateErr || brErr) invalid = true;
          confirmBtn.disabled = !!invalid;
        }
        allocInputs.forEach(inp => inp.addEventListener('input', () => validate(false)));
        dateEl.addEventListener('change', () => validate(false));
        dateEl.addEventListener('input', () => validate(false));
        if (bankRefEl) bankRefEl.addEventListener('input', () => validate(false));
        if (diffReasonEl) diffReasonEl.addEventListener('input', () => { const c = q('#m06-diff-count'); if (c) c.textContent = diffReasonEl.value.length; validate(false); });
        const remarkEl = q('#m06-remark'); if (remarkEl) remarkEl.addEventListener('input', () => { state.remark = remarkEl.value; });
        confirmBtn.addEventListener('click', () => {
          if (confirmBtn.disabled) { validate(true); return; }
          const receiveDate = dateEl.value;
          const actualRows = rows.map(r => ({ bill: r.bill, verifiedAmount: round2(state.amounts[r.bill.billNo] || 0) }));
          const diff = isAudit ? round2(actualRows.reduce((s, r) => s + r.verifiedAmount, 0) - voucher.voucherAmount) : 0;
          const diffReason = Math.abs(diff) > 0.004 ? (diffReasonEl.value || '').trim() : '';
          const res = processARVerify({ voucher: isAudit ? voucher : null, rows: actualRows, receiveDate, diffReason, remark: state.remark || '', opts: { manual: !isAudit, bankRefNo: bankRefEl ? bankRefEl.value.trim() : '' } });
          close(); App.refresh();
          let msg = `核销成功：本次实核 ${money(res.verifiedTotal)}（生成 ${res.count} 条核销流水），释放信用额度 ${money(res.actualTotal)}`;
          if (res.autoClosed.length) msg += `；已自动关闭待审凭证 ${res.autoClosed.join('、')}`;
          App.toast(msg, 'success', 4200);
          if (res.unfrozen.length) setTimeout(() => App.toast(`${res.unfrozen.map(x => App.buyerDisplayName(x.bid)).join('、')} 的逾期账单已全部结清，逾期冻结已自动解除（不影响手动冻结）`, 'success', 3800), 400);
        });
        const rejectBtn = q('#m06-reject');
        if (rejectBtn) rejectBtn.addEventListener('click', () => { close(); App.modals.rejectVoucher({ type: 'ar', voucherNo: voucher.voucherNo }); });
        validate();
      }
    });
  };

  /* ============================================================
     D02 · 信用应收账单详情抽屉（三端共用，按角色控制按钮）
     ============================================================ */
  function voucherStatusMeta(st) { return App.VOUCHER_STATUS_META[st] || { label: st, type: 'info' }; }
  App.modals.d02 = function ({ billNo, role }) {
    const b = App.bill(billNo); if (!b) { App.toast('账单不存在', 'warning'); return; }
    const sup = DB.SUPPLIERS[b.supplierId], latest = sup.bank; const snapChanged = b.snapshotAccountNo !== latest.accountNo;
    const vouchers = DB.VOUCHERS.filter(v => v.allocations.some(a => a.billNo === b.billNo)).slice().sort((a, c) => String(c.submitTime).localeCompare(String(a.submitTime)));
    const failedRec = App.latestFailedRecord(b);
    const metrics = `<div class="d03-metrics">
      <div class="d03-metric"><div class="dm-label">当前应付总额</div><div class="dm-value">${money(b.payableAmount)}</div></div>
      <div class="d03-metric"><div class="dm-label">累计已核销</div><div class="dm-value green">${money(b.paidAmount)}</div></div>
      <div class="d03-metric"><div class="dm-label">未还余额（信用占用）</div><div class="dm-value ${b.unpaidAmount > 0 ? 'orange' : ''}">${money(b.unpaidAmount)}</div></div>
      <div class="d03-metric"><div class="dm-label">初始应收金额</div><div class="dm-value">${money(b.originBillAmount)}</div></div>
      <div class="d03-metric"><div class="dm-label">售后累计扣减</div><div class="dm-value ${b.refundDeductAmount > 0 ? 'red' : ''}">${b.refundDeductAmount > 0 ? '-' + money(b.refundDeductAmount) : money(0)}</div></div>
      <div class="d03-metric"><div class="dm-label">溢收待退（线下退还）</div><div class="dm-value ${b.overflowAmount > 0 ? 'red' : ''}">${money(b.overflowAmount)}</div></div>
    </div>`;
    const overflowHtml = b.overflowAmount > 0 ? `<div class="alert alert-warning mb-12">${icon('warning')}<div><b>该账单因售后退款产生溢收 ${money(b.overflowAmount)}，请通过线下对公方式退还买家。</b>溢收部分不释放任何信用额度，也不得用于抵减其他账单；请及时与买家协商线下退款。</div></div>` : '';
    const syncText = failedRec ? `${tag('待重推', 'warning')} <span class="text-orange">核销已入账，信用释放待重推${role === 'seller' ? '' : '，需归属供应商操作重推'}</span>` : (b.refundCreditReleaseStatus === 'SYNC_FAILED' ? `${tag('待同步', 'warning')} <span class="text-orange">退款已冲减账单，信用释放待补偿</span>` : tag('已同步', 'success'));
    const overview = `${metrics}${overflowHtml}
      <div class="drawer-section"><div class="drawer-section-title">账单基础信息</div>
        <div class="kv-grid" style="font-size:12.5px;">
          <div class="kv-item"><span class="k">账单号</span><span class="v bold">${b.billNo}</span></div>
          <div class="kv-item"><span class="k">关联订单号</span><span class="v">${b.orderNo}</span></div>
          <div class="kv-item"><span class="k">供应商</span><span class="v">${esc(sup.name)}</span></div>
          <div class="kv-item"><span class="k">分销商</span><span class="v">${esc(App.buyerDisplayName(b.buyerId))}</span></div>
          <div class="kv-item"><span class="k">确权时间</span><span class="v">${esc(b.confirmedAt)}</span></div>
          <div class="kv-item"><span class="k">账期天数（快照）</span><span class="v">${b.paymentTermDays} 天</span></div>
          <div class="kv-item"><span class="k">到期日</span><span class="v">${b.dueDate}　${App.billOverdueTag(b)}</span></div>
          <div class="kv-item"><span class="k">账单状态</span><span class="v">${App.billStatusTag(b)}</span></div>
          <div class="kv-item" style="grid-column:1/-1;"><span class="k">信用释放同步</span><span class="v">${syncText}</span></div>
        </div>
      </div>
      <div class="drawer-section"><div class="drawer-section-title">供应商对公收款账户（账单快照 vs 最新）</div>
        <div class="kv-grid" style="font-size:12.5px;">
          <div class="info-box" style="${snapChanged ? 'border-color:#F5D6AE;background:#FDF9F1;color:#8E6628;' : ''}"><b>账单快照</b><br>尾号 <span class="num">${App.tail4(b.snapshotAccountNo)}</span> · 生成账单时固化<br><span style="font-size:11.5px;">${esc(App.formatAcct(b.snapshotAccountNo))}</span></div>
          <div class="info-box blue"><b>供应商最新账户 ${snapChanged ? '<span class="text-orange">（已变更）</span>' : '（与快照一致）'}</b><br>${esc(latest.bank)} · 尾号 <span class="num">${App.tail4(latest.accountNo)}</span><br><span class="num" style="font-size:11.5px;">${esc(App.formatAcct(latest.accountNo))}</span></div>
        </div>
        ${snapChanged ? `<div class="alert alert-warning mt-8">${icon('warning')}<div><b>供应商已更新收款账号，请按最新账号转账。</b>账单快照仅用于历史留痕；如已按旧账号打款，请立即联系供应商财务核对。</div></div>` : ''}
      </div>
      <div class="drawer-section"><div class="drawer-section-title">关联订单与售后退款扣减记录</div>
        <div class="info-box mb-8" style="font-size:12.5px;">关联订单：<b>${b.orderNo}</b> · 确认收货 ${esc(b.confirmedAt)} · 净成交额（初始应收）${money(b.originBillAmount)}；确认收货后 15 天售后期内售后退款逐笔冲减本账单，退款优先冲减未还余额，超出部分记入溢收待退。</div>
        ${(b.refundRecords || []).length ? (b.refundRecords || []).map(r => `<div class="info-box mb-8" style="font-size:12.5px;line-height:1.8;"><div class="flex-between gap-8 wrap"><b>${r.refundNo} · ${r.refundType === 'RETURN_REFUND' ? '退货退款' : '仅退款'}</b><span class="muted">${esc(r.finishTime)}</span></div>退款金额：<b>${money(r.refundAmount)}</b> · 本次释放信用额度：<b class="text-green">${money(r.creditReleaseAmount || 0)}</b> · 溢收待退：<b class="${r.overflowDelta > 0 ? 'text-red' : ''}">${money(r.overflowDelta || 0)}</b><br><span class="muted">${esc(r.note || '')}</span></div>`).join('') : `<div class="empty-inline">暂无售后退款冲减记录</div>`}
      </div>`;
    const recRows = (b.records || []).length ? (b.records || []).slice().sort((a, c) => String(c.createdAt).localeCompare(String(a.createdAt))).map(r => `<tr>
        <td><div class="bill-no" style="font-size:11px;">${r.verifyNo}</div><div class="sub-line">${r.verifySource === 'BUYER_VOUCHER_AUDIT' ? '买家传单审核' : '供应商主动登记'}</div><div class="sub-line">${esc(r.operator || '—')}</div><div class="sub-line">${esc(r.createdAt)}</div></td>
        <td style="word-break:break-all;line-height:1.35;">${r.voucherNo ? esc(r.voucherNo) : '<span class="muted">—（主动登记）</span>'}</td>
        <td class="num"><b>${money(r.amount)}</b></td>
        <td class="nowrap">${r.receiveDate}</td>
        <td style="word-break:break-all;line-height:1.35;">${esc(r.bankRefNo)}</td>
        <td style="white-space:normal;line-height:1.5;">${r.syncStatus === 'SYNC_SUCCESS' ? tag('已同步', 'success') : `${tag('待重推', 'warning')}${role === 'seller' ? `<div class="mt-4"><button class="sync-fail-btn" data-d02-resync="${r.verifyNo}">${icon('refresh', 'icon-sm')}重新推送释放额度</button></div>` : '<div class="row-warn-text">信用释放待供应商重推</div>'}`}${r.remark ? `<div class="sub-line" style="white-space:normal;line-height:1.45;margin-top:4px;">${esc(r.remark)}</div>` : ''}</td>
      </tr>`).join('') : '';
    const historyPanel = `<div class="drawer-section"><div class="drawer-section-title">收款核销流水（记录不可修改）</div>${(b.records || []).length ? `<div class="table-wrap"><table class="el-table compact d03-detail-table">
        <colgroup><col style="width:122px"><col style="width:90px"><col style="width:76px"><col style="width:80px"><col style="width:112px"><col></colgroup>
        <thead><tr><th>核销流水号 / 来源 / 核销人</th><th>关联凭证号</th><th class="num">本次核销金额</th><th>收款日期</th><th>银行流水号</th><th>信用释放同步 / 备注</th></tr></thead><tbody>${recRows}</tbody></table></div>` : emptyState('暂无核销流水')}
        <div class="info-box mt-8">${icon('lock', 'icon-sm')} 核销流水一经提交禁止修改或删除；若信用释放同步超时，本地核销不回滚，仅标记「待重推」并由供应商财务按核销流水号重推或进入自动补偿。</div></div>
      <div class="drawer-section"><div class="drawer-section-title">买家提交的还款凭证历史</div>${vouchers.length ? vouchers.map(v => { const meta = voucherStatusMeta(v.auditStatus); const alloc = v.allocations.find(a => a.billNo === b.billNo) || { applyAmount: 0, verifiedAmount: null }; return `<div class="info-box mb-8" style="font-size:12.5px;line-height:1.8;">
          <div class="flex-between gap-8 wrap"><b>${v.voucherNo} ${tag(meta.label, meta.type)}</b><span class="muted">打款日期 ${v.payDate} · 提交 ${esc(v.submitTime)}</span></div>
          本账单申报额：<b>${money(alloc.applyAmount)}</b>　实核额：<b>${alloc.verifiedAmount == null ? '—' : money(alloc.verifiedAmount)}</b>${v.receiveDate ? `　收款日期：${v.receiveDate}` : ''}<br>
          凭证申报总额：${money(v.voucherAmount)}（合并 ${v.allocations.length} 张）· 实核总额：${v.verifiedTotalAmount == null ? '—' : money(v.verifiedTotalAmount)} · 银行流水号：${esc(v.bankRefNo)}<br>
          ${v.auditStatus === 'REJECTED' ? `<span class="text-red">驳回原因：${esc(v.rejectReason || '—')}</span>` : v.diffReason ? `<span class="text-orange">财务差异说明：${esc(v.diffReason)}</span>` : v.auditStatus === 'CLOSED_BY_MANUAL_VERIFY' ? '<span class="muted">已由供应商主动核销关闭，账单无需重复核销。</span>' : v.auditStatus === 'PENDING_AUDIT' ? '<span class="muted">待供应商财务审核；审核前仍按未结清处理。</span>' : '<span class="muted">审核通过，无差异。</span>'}
          <div class="mt-8"><button type="button" class="link-btn" data-d02-vtoggle="${v.voucherNo}">${icon('eye', 'icon-sm')}查看回单 / 收起</button></div>
          <div class="mt-8 hidden" data-d02-vreceipt="${v.voucherNo}">${receiptPaper({ title: '网上银行电子回单', bank: sup.bank.bank, amount: v.voucherAmount, payer: App.buyerDisplayName(v.buyerId), payee: sup.bank.accountName, payeeAccount: App.formatAcct(sup.bank.accountNo), bankRefNo: v.bankRefNo, payDate: v.payDate, purpose: '信用货款合并还款' })}</div>
        </div>`; }).join('') : `<div class="empty-inline">暂无买家还款凭证记录</div>`}</div>`;
    const body = `<div class="sub-tabs" data-d02-tabs><button class="stab active" data-d02-tab="overview">账单概览</button><button class="stab" data-d02-tab="history">核销流水与凭证历史</button></div>
      <div data-d02-panel="overview">${overview}</div><div data-d02-panel="history" class="hidden">${historyPanel}</div>`;
    App.openDrawer({
      title: `账单详情 · ${b.billNo}`, subtitle: `${esc(sup.name)} · ${esc(App.buyerDisplayName(b.buyerId))}${role === 'platform' ? ' · 平台视图' : role === 'buyer' ? ' · 买家视图' : ' · 供应商视图'}`,
      body,
      mount(overlay, close) {
        bindCopy(overlay);
        overlay.querySelectorAll('[data-d02-tab]').forEach(btn => btn.addEventListener('click', () => {
          const key = btn.dataset.d02Tab;
          overlay.querySelectorAll('[data-d02-tab]').forEach(x => x.classList.toggle('active', x.dataset.d02Tab === key));
          overlay.querySelectorAll('[data-d02-panel]').forEach(p => p.classList.toggle('hidden', p.dataset.d02Panel !== key));
        }));
        overlay.querySelectorAll('[data-d02-vtoggle]').forEach(btn => btn.addEventListener('click', () => {
          const el = overlay.querySelector(`[data-d02-vreceipt="${btn.dataset.d02Vtoggle}"]`); if (el) el.classList.toggle('hidden');
        }));
        overlay.querySelectorAll('[data-d02-resync]').forEach(btn => btn.addEventListener('click', () => {
          const verifyNo = btn.dataset.d02Resync;
          const bill = App.bill(b.billNo); const rec = (bill.records || []).find(r => r.verifyNo === verifyNo); if (!rec || rec.syncStatus === 'SYNC_SUCCESS') return;
          const acc = App.accountBy(bill.supplierId, bill.buyerId); const before = acc.usedCredit;
          const after = App.addLedger(acc, 'REPAY_VERIFY_RELEASE', rec.verifyNo, bill.billNo, before, -rec.amount, '系统（财务重推释放联动）');
          const actual = round2(before - after); acc.usedCredit = after; acc.updatedAt = App.simNow(); rec.syncStatus = 'SYNC_SUCCESS';
          bill.syncStatus = (bill.records || []).some(r => r.syncStatus === 'SYNC_FAILED') ? 'SYNC_FAILED' : 'SUCCESS';
          close(); App.refresh();
          App.toast(`已按原核销流水重新推送成功，释放「${App.buyerDisplayName(bill.buyerId)}」信用额度 ${money(actual)}`, 'success', 3400);
        }));
      }
    });
  };

  /* ============================================================
     M07 · 上传佣金缴费回单
     ============================================================ */
  App.modals.m07 = function ({ billNos, prefill, reuploadFrom }) {
    const bills = (billNos || []).map(App.commissionBill).filter(b => b && b.unpaidAmount > 0).sort((a, b) => String(a.billingMonth).localeCompare(String(b.billingMonth)) || String(a.issueDate).localeCompare(String(b.issueDate)));
    if (!bills.length) { App.toast('请选择至少 1 张未结清佣金账单', 'warning'); return; }
    if (new Set(bills.map(b => b.supplierId)).size > 1) { App.toast('仅支持合并同一供应商的未结清佣金账单', 'warning'); return; }
    const sumUnpaid = round2(bills.reduce((s, b) => s + b.unpaidAmount, 0));
    const minDate = bills.reduce((mx, b) => maxDate(mx, b.issueDate), '0000-01-01');
    const pb = DB.PLATFORM_BANK;
    let initTotal = sumUnpaid;
    if (prefill && prefill.voucherAmount > 0) initTotal = round2(Math.min(prefill.voucherAmount, sumUnpaid));
    const state = { total: initTotal, allocs: {}, payDate: today(), bankRefNo: (prefill && prefill.bankRefNo) || '', files: [] };
    bills.forEach(b => { state.allocs[b.commissionBillNo] = 0; });
    function distribute(total) {
      let remain = round2(Math.max(0, Math.min(total, sumUnpaid)));
      bills.forEach(b => { const a = round2(Math.min(b.unpaidAmount, remain)); state.allocs[b.commissionBillNo] = a; remain = round2(remain - a); });
    }
    distribute(initTotal);
    if (prefill && prefill.payDate && prefill.payDate >= minDate && prefill.payDate <= today()) state.payDate = prefill.payDate;
    const body = `
      ${reuploadFrom ? `<div class="alert alert-info mb-10">${icon('info')}<div>已带入原被驳回凭证 <b>${esc(reuploadFrom)}</b> 的账单与打款信息，请核对回单后重新提交；原驳回凭证保留在历史记录中。</div></div>` : ''}
      <div class="m07-red-remind">${icon('warning', 'icon-sm')}<span>待审核回单不视同已缴清，请预留平台财务审核时间，避免 15 日临近截止打款导致次日冻结。</span></div>
      <div class="m07-account-card">
        <div class="ma-head"><div class="ma-title">${icon('bank', 'icon-sm')}平台官方对公收款账户（请按此账户线下对公打款）</div><button type="button" class="copy-text" data-copy="${App.formatAcct(pb.accountNo)}" data-copy-tip="已复制平台收款账号">${icon('copy', 'icon-sm')}一键复制账号</button></div>
        <div class="m07-account-grid">
          <div><span class="k">收款户名</span><b>${esc(pb.accountName)}</b></div>
          <div><span class="k">财务联系电话</span>${esc(pb.phone)}</div>
          <div class="span-2"><span class="k">开户银行及支行</span>${esc(pb.bank)}</div>
          <div class="span-2"><span class="k">对公银行账号</span><b class="num">${esc(App.formatAcct(pb.accountNo))}</b></div>
        </div>
      </div>
      <div class="m09-total-row">
        <div class="mtr-left"><label style="font-size:13px;color:#606266;font-weight:600;">本次打款总金额</label><div class="input-group"><span class="addon">¥</span><input class="input" id="m07-total" inputmode="decimal" value="${initTotal.toFixed(2)}" style="text-align:right;font-weight:700;"></div></div>
        <div class="mtr-hint">默认按账期月份从早到晚自动分摊，可手动微调单笔拟缴金额；各笔分摊金额合计须等于打款总额。</div>
      </div>
      <div class="m09-bills-table"><div class="table-wrap"><table class="el-table compact m07-sel-table">
        <thead><tr><th>账期月份</th><th>账单号</th><th>出账日</th><th class="num">未缴余额</th><th class="num" style="width:150px;">本次拟缴金额</th></tr></thead>
        <tbody>${bills.map(b => `<tr><td><b>${b.billingMonth}</b></td><td><span class="bill-no">${b.commissionBillNo}</span></td><td>${b.issueDate}</td><td class="num">${money(b.unpaidAmount)}</td><td class="num"><input type="number" class="amount-input" data-m07-alloc="${b.commissionBillNo}" min="0" max="${b.unpaidAmount}" step="0.01" value="${state.allocs[b.commissionBillNo].toFixed(2)}"><div class="row-danger-text" data-m07-rowerr="${b.commissionBillNo}" style="display:none;"></div></td></tr>`).join('')}</tbody>
      </table></div></div>
      <div class="calc-bar" id="m07-calc"></div>
      <div class="m09-form-grid">
        <div class="form-item" style="margin-bottom:0;"><label class="form-label"><span class="req">*</span>打款日期</label><input type="date" class="input" id="m07-payDate" min="${minDate}" max="${today()}" value="${state.payDate}"><div class="form-help">打款日期不得早于所选账单最晚出账日（${minDate}），且不得晚于今天（${today()}）。</div><div class="form-error hidden" id="m07-date-err"></div></div>
        <div class="form-item" style="margin-bottom:0;"><label class="form-label"><span class="req">*</span>银行流水号</label><input class="input" id="m07-bankRef" maxlength="40" placeholder="请填写银行回单流水号（6~40 位字母/数字/短横线）" value="${esc(state.bankRefNo)}"><div class="form-error hidden" id="m07-bank-err"></div></div>
      </div>
      <div class="form-item mt-12" style="margin-bottom:4px;"><label class="form-label"><span class="req">*</span>上传回单图（1~5 张，支持 JPG / PNG / PDF，单张 ≤ 10MB）</label><div class="flex-center gap-8 wrap"><input type="file" id="m07-file" accept="image/*,.pdf" multiple style="display:none;"><button type="button" class="btn btn-sm" id="m07-file-demo-btn">${icon('upload', 'icon-sm')}使用示例回单</button><span class="text-sm muted">可选择本地回单图片上传。</span></div><div id="m07-chips"></div><div class="form-error hidden" id="m07-file-err"></div></div>
      <div id="m07-summary-err" class="form-error hidden" style="margin-top:6px;"></div>
      <div class="info-box" style="margin-top:10px;">${icon('info', 'icon-sm')} 合并多月缴费时，提交后生成待审核缴费凭证，不改变账单已核销金额与未缴余额；平台财务核销通过后按账期逐月核销并自动解冻（如全部结清）。</div>`;
    App.openModal({
      title: reuploadFrom ? '重新上传佣金缴费回单' : '上传佣金缴费回单', subtitle: `${reuploadFrom ? `重新上传 ${esc(reuploadFrom)} · ` : ''}合并上传 ${bills.length} 张账单 · 未缴合计 ${money(sumUnpaid)}`, size: 'lg', body,
      footer: `<button class="btn" data-close-btn>取消</button><button class="btn btn-primary" id="m07-submit">${icon('upload', 'icon-sm')}提交缴费回单</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        bindCopy(overlay);
        const totalEl = q('#m07-total'), dateEl = q('#m07-payDate'), bankEl = q('#m07-bankRef'), submitBtn = q('#m07-submit');
        const allocInputs = Array.from(overlay.querySelectorAll('[data-m07-alloc]'));
        function syncInputs() { allocInputs.forEach(inp => { const no = inp.dataset.m07Alloc; inp.value = Number(state.allocs[no] || 0).toFixed(2); }); }
        function renderChips() { const box = q('#m07-chips'); box.innerHTML = chipsHtml(state.files, 'm07'); bindChipRemove(overlay, state, () => { renderChips(); validate(false); }); }
        bindFileUpload(overlay, { inputId: 'm07-file', addBtnId: 'm07-file-demo-btn', demoName: '佣金缴费回单_示例.jpg', max: 5, state, onChange: () => { renderChips(); validate(false); } });
        function validate(showAll = false) {
          let invalid = false;
          const total = state.total;
          const totalErr = (!isFinite(total) || total <= 0) ? '请输入大于 ¥0.00 的打款总金额' : (total > sumUnpaid + 0.004 ? `打款总金额超过所选账单未缴合计 ${money(sumUnpaid)}，超出部分无法分摊，请调整金额或增加所选账单` : '');
          setErr(q, 'm07-summary-err', null, ''); // summary computed below
          const allocated = round2(bills.reduce((s, b) => s + (isFinite(state.allocs[b.commissionBillNo]) ? state.allocs[b.commissionBillNo] : 0), 0));
          let rowErrText = '';
          bills.forEach(b => {
            const inp = allocInputs.find(i => i.dataset.m07Alloc === b.commissionBillNo); const errEl = overlay.querySelector(`[data-m07-rowerr="${b.commissionBillNo}"]`); const val = Number(inp.value.trim() === '' ? NaN : inp.value);
            let e = '';
            if (!isFinite(val)) e = '请输入有效金额'; else if (val < -0.004) e = '金额不能为负'; else if (val > b.unpaidAmount + 0.004) e = `不能超过未缴余额 ${money(b.unpaidAmount)}`;
            state.allocs[b.commissionBillNo] = isFinite(val) ? round2(Math.max(0, val)) : NaN;
            if (e) { invalid = true; errEl.textContent = e; errEl.style.display = ''; inp.classList.add('is-error'); } else { errEl.style.display = 'none'; inp.classList.remove('is-error'); }
          });
          const recalcAlloc = round2(bills.reduce((s, b) => s + (isFinite(state.allocs[b.commissionBillNo]) ? state.allocs[b.commissionBillNo] : 0), 0));
          if (totalErr) { invalid = true; errBox(q, 'm07-summary-err', totalErr); }
          else if (Math.abs(recalcAlloc - total) > 0.005) { invalid = true; errBox(q, 'm07-summary-err', `分摊合计 ${money(recalcAlloc)} 与打款总额 ${money(total)} 不一致，请检查单笔分摊金额`); }
          else if (recalcAlloc < 0.01 - 0.004) { invalid = true; errBox(q, 'm07-summary-err', '本次打款分摊合计须 ≥ ¥0.01'); }
          const calc = q('#m07-calc');
          calc.innerHTML = `<span class="cb-item">打款总额 <strong class="${totalErr ? 'red' : 'blue'}">${isFinite(total) ? money(total) : '—'}</strong></span><span class="cb-item">分摊合计 <strong>${money(recalcAlloc)}</strong></span><span class="cb-item">未分摊余额 <strong class="${Math.abs(recalcAlloc - total) > 0.005 ? 'red' : ''}">${money(Math.max(0, round2((isFinite(total) ? total : 0) - recalcAlloc)))}</strong></span><span class="cb-item">所选账单 <strong>${bills.length} 张</strong></span>`;
          // date
          const dv = dateEl.value; let de = '';
          if (!dv || dv < minDate || dv > today()) de = `打款日期不能早于所选账单最晚出账日（${minDate}）且不能晚于今天（${today()}）`;
          setErr(q, 'm07-date-err', '#m07-payDate', de); if (de) invalid = true;
          // bank ref
          let be = ''; const br = bankEl.value.trim();
          if (!/^[A-Za-z0-9-]{6,40}$/.test(br)) be = '请填写正确的银行流水号（6~40 位字母、数字或短横线）';
          setErr(q, 'm07-bank-err', '#m07-bankRef', be); if (be) invalid = true;
          // files
          let fe = ''; if (state.files.length < 1 || state.files.length > 5) fe = '请上传 1~5 张缴费回单图片（或点击「使用示例回单」）';
          errBox(q, 'm07-file-err', fe); if (fe) invalid = true;
          submitBtn.disabled = invalid;
        }
        totalEl.addEventListener('input', () => {
          const clean = totalEl.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'); totalEl.value = clean;
          state.total = clean === '' ? NaN : Number(clean);
          if (isFinite(state.total) && state.total <= sumUnpaid + 0.004) distribute(state.total); else { distribute(sumUnpaid); }
          syncInputs(); validate(false);
        });
        allocInputs.forEach(inp => inp.addEventListener('input', () => {
          const no = inp.dataset.m07Alloc; const b = bills.find(x => x.commissionBillNo === no);
          const val = Number(inp.value.trim() === '' ? NaN : inp.value);
          if (isFinite(val)) { state.allocs[no] = round2(Math.max(0, val)); if (state.allocs[no] <= b.unpaidAmount + 0.004) { state.total = round2(bills.reduce((s, x) => s + (isFinite(state.allocs[x.commissionBillNo]) ? state.allocs[x.commissionBillNo] : 0), 0)); totalEl.value = state.total.toFixed(2); } }
          validate(false);
        }));
        dateEl.addEventListener('change', () => validate(false)); dateEl.addEventListener('input', () => validate(false));
        bankEl.addEventListener('input', () => validate(false));
        submitBtn.addEventListener('click', () => {
          validate(true); if (submitBtn.disabled) { App.toast('请先修正缴费回单表单中的错误项', 'warning', 2400); return; }
          const voucherNo = App.genNo('CVCH', 6);
          const allocs = bills.filter(b => state.allocs[b.commissionBillNo] > 0.004).map(b => ({ commissionBillNo: b.commissionBillNo, applyAmount: round2(state.allocs[b.commissionBillNo]), verifiedAmount: null }));
          DB.COMMISSION_VOUCHERS.unshift({ voucherNo, supplierId: 'yutai', voucherAmount: round2(state.total), verifiedTotalAmount: null, bankRefNo: bankEl.value.trim(), payDate: dateEl.value, images: state.files.length, auditStatus: 'PENDING_AUDIT', rejectReason: '', diffReason: '', submitTime: App.simNow(), auditTime: null, receiveDate: null, allocations: allocs });
          App.ui.p07.selectedBills = []; App.ui.p12.selectedBills = [];
          close(); App.refresh();
          App.toast(`佣金缴费回单已提交（${voucherNo}），等待平台财务审核；审核通过前不视为已缴清、不豁免逾期冻结`, 'success', 3600);
        });
        validate();
      }
    });
  };

  /* ============================================================
     M08 · 买家申请信用售后退款弹窗
     ============================================================ */
  App.modals.m08 = function ({ orderNo }) {
    const o = App.order(orderNo); if (!o || o.payType !== 'CREDIT') { App.toast('仅信用订单支持申请信用售后退款', 'warning'); return; }
    const pending = DB.REFUNDS.find(r => r.orderNo === orderNo && ['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status));
    if (pending) { App.toast('该订单已有处理中的售后申请，请等待供应商审核', 'warning'); return; }
    if (o.status === 'COMPLETED' && dateOnly(o.afterSaleDeadline) < today()) { App.toast('已超过确认收货后 15 天售后期，如需售后请联系供应商线下协商', 'warning', 3200); return; }
    if (o.status === 'WAIT_RECEIVE' && (o.preConfirmAfterSaleCount || 0) >= 3) { App.toast('本订单收货前售后次数已达上限，到期将自动确认收货', 'warning', 2800); return; }
    if (o.status !== 'WAIT_RECEIVE' && o.status !== 'COMPLETED') { App.toast('当前订单状态不可申请售后', 'warning'); return; }
    const stage = o.status === 'WAIT_RECEIVE' ? 'PRE_CONFIRM' : 'POST_CONFIRM';
    const bill = stage === 'POST_CONFIRM' && o.arBillNo ? App.bill(o.arBillNo) : null;
    if (stage === 'POST_CONFIRM' && !o.arBillNo) { App.toast('信用账单正在生成中，请稍后刷新重试', 'warning', 3000); return; }
    const priorPostRefunds = DB.REFUNDS.filter(r => r.orderNo === orderNo && r.stage === 'POST_CONFIRM' && r.status === 'APPROVED');
    const priorPreRefunds = DB.REFUNDS.filter(r => r.orderNo === orderNo && r.stage === 'PRE_CONFIRM' && r.status === 'APPROVED');
    const remainingCredit = stage === 'POST_CONFIRM' ? (bill ? bill.unpaidAmount : 0) : dayRemain(o);
    const lineInfo = o.goods.map((g, idx) => {
      const postGoodsRefunded = round2(priorPostRefunds.reduce((s, r) => s + r.lines.filter(l => l.lineIndex === idx).reduce((ss, l) => ss + l.refundLineAmount, 0), 0));
      const preGoodsRefunded = round2(priorPreRefunds.reduce((s, r) => s + r.lines.filter(l => l.lineIndex === idx).reduce((ss, l) => ss + l.refundLineAmount, 0), 0));
      const maxGoods = Math.max(0, round2(g.payAmount - preGoodsRefunded - postGoodsRefunded));
      return { idx, goods: g, maxGoods };
    });
    const freightAlready = round2(priorPostRefunds.reduce((s, r) => s + (r.freightRefundAmount || 0), 0) + priorPreRefunds.reduce((s, r) => s + (r.freightRefundAmount || 0), 0));
    const maxFreight = Math.max(0, round2((o.freightAmount || 0) - freightAlready));
    const state = { refundType: 'REFUND_ONLY', checked: {}, amounts: {}, freight: '', reason: '', files: [] };
    const body = `
      <div class="flex-center gap-8 wrap mb-12"><span class="mode-badge">${stage === 'PRE_CONFIRM' ? '收货前售后' : '收货后售后 · 15 天售后期内'}</span><span class="text-sm muted">订单 ${esc(o.orderNo)} · ${esc(App.supplierName(o.supplierId))}</span>${stage === 'PRE_CONFIRM' ? `<span class="text-sm" style="color:#C7831D;">${o.autoConfirmFrozenByCS ? '客服已介入冻结自动收货，处理中暂停自动收货' : o.autoConfirmDeadline ? `当前自动收货截止 ${esc(o.autoConfirmDeadline)}` : ''}</span>` : `<span class="text-sm" style="color:#C7831D;">售后期截止 ${esc(o.afterSaleDeadline)}</span>`}</div>
      <div class="info-box mb-12" style="display:flex;gap:16px;flex-wrap:wrap;"><span>商品：${goodsOverviewText(o)}</span><span>订单应付总额 <b class="num">${money(o.totalAmount)}</b></span><span>剩余信用占额 <b class="num text-orange">${money(remainingCredit)}</b></span>${bill ? `<span>对应账单 <b>${bill.billNo}</b> · 未还余额 <b class="num text-orange">${money(bill.unpaidAmount)}</b></span>` : ''}</div>
      <div class="form-item"><label class="form-label"><span class="req">*</span>售后类型</label><div class="flex-center gap-20"><label class="radio"><input type="radio" name="m08-type" value="REFUND_ONLY" ${state.refundType === 'REFUND_ONLY' ? 'checked' : ''}>仅退款</label><label class="radio"><input type="radio" name="m08-type" value="RETURN_REFUND">退货退款</label><span class="form-help" style="margin-top:0;">${stage === 'PRE_CONFIRM' ? '部分退款后订单保持待收货；全额退款将关闭订单并终止自动收货' : '仅限确认收货后 15 天售后期内申请；已发货售后退款不自动回补库存'}</span></div></div>
      <div class="form-item"><label class="form-label"><span class="req">*</span>选择退款商品并填写退款金额</label>
        <div class="afs-modal-lines">
          ${lineInfo.map(l => `<div class="afs-line-row"><input type="checkbox" class="table-check" data-m08-check="${l.idx}" aria-label="选择商品"><div class="al-info"><div>${esc(l.goods.name)}</div><div class="al-sub">${esc(l.goods.spec)} · 行实付额 ${money(l.goods.payAmount)} · 可退上限 <b class="num" data-m08-max="${l.idx}">${money(l.maxGoods)}</b>${(l.goods.preConfirmRefundAmount || 0) > 0 ? ` · 收货前已退 ${money(l.goods.preConfirmRefundAmount)}` : ''}</div></div><div class="al-amount">商品退款额 ¥<input type="number" class="input" data-m08-amount="${l.idx}" min="0.01" max="${l.maxGoods}" step="0.01" placeholder="${l.maxGoods > 0 ? '最多 ' + num(l.maxGoods) : '不可退'}" disabled><button type="button" class="link-btn" data-m08-full="${l.idx}" ${l.maxGoods > 0 ? '' : 'disabled'}>全额</button></div><div class="row-danger-text" data-m08-lineerr="${l.idx}" style="display:none;width:100%;"></div></div>`).join('')}
        </div><div class="form-error hidden" id="m08-lines-err"></div>
      </div>
      <div class="form-row">
        <div class="form-item"><label class="form-label">退运费额（选填）</label><div class="input-group"><span class="addon">¥</span><input class="input" id="m08-freight" inputmode="decimal" placeholder="选填，最多可退 ${num(maxFreight)}" ${maxFreight > 0 ? '' : 'disabled'}><span class="addon" style="border-left:0;border-right:1px solid #DCDFE6;border-radius:0 4px 4px 0;order:3;">可选</span></div><div class="form-help">最多可退 ${money(maxFreight)}（原运费 ${money(o.freightAmount)}，已退运费 ${money(freightAlready)}）；退运费不退回在线现金。</div><div class="form-error hidden" id="m08-freight-err"></div></div>
        <div class="form-item"><label class="form-label"><span class="req">*</span>申请原因 <span class="char-count"><span id="m08-reason-count">0</span>/200</span></label><textarea class="textarea" id="m08-reason" maxlength="200" placeholder="请填写申请原因（5~200 字），例如：收到商品外包装破损，部分礼盒压损，协商退回 2 盒" style="min-height:64px;"></textarea><div class="form-error hidden" id="m08-reason-err"></div></div>
      </div>
      <div class="form-item" style="margin-bottom:8px;"><label class="form-label">凭证图片（选填，最多 3 张）</label><div class="flex-center gap-8 wrap"><input type="file" id="m08-file" accept="image/*" multiple style="display:none;"><button type="button" class="btn btn-sm" id="m08-file-demo-btn">${icon('upload', 'icon-sm')}添加示例凭证</button><span class="text-sm muted">支持 JPG / PNG 图片</span></div><div id="m08-chips"></div></div>
      <div class="alert alert-info mb-12" id="m08-preview">${icon('info')}<div></div></div>
      <div class="info-box blue">${stage === 'PRE_CONFIRM' ? '退款将按本次退款合计与订单剩余信用占额中的较小值释放本店已用信用额度，不退回在线资金；部分退款后订单保持待收货并恢复自动收货计时，全额退款将直接关闭订单并终止自动收货、不生账单。已发货后的售后退款不自动回补商品库存。' : '退款将优先冲减对应信用应收账单并释放该店未还信用额度，不退回在线资金；释放额度以账单未还余额为上限，超出未还余额的溢收部分由供应商线下对公退还买家，不释放信用额度；已发货后的售后退款不自动回补商品库存。'}</div>
      <div id="m08-summary-err" class="form-error hidden" style="margin-top:8px;"></div>`;
    App.openModal({
      title: '申请信用售后退款', subtitle: `${o.orderNo} · ${stage === 'PRE_CONFIRM' ? '收货前' : '收货后 15 天售后期内'}`, size: 'lg', body,
      footer: `<button class="btn" data-close-btn>取消</button><button class="btn btn-primary" id="m08-submit">提交售后申请</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        const submitBtn = q('#m08-submit'); const previewEl = q('#m08-preview').querySelector('div');
        function renderChips() { const box = q('#m08-chips'); box.innerHTML = chipsHtml(state.files, 'm08'); bindChipRemove(overlay, state, () => { renderChips(); validate(false); }); }
        bindFileUpload(overlay, { inputId: 'm08-file', addBtnId: 'm08-file-demo-btn', demoName: '售后凭证_示例.jpg', max: 3, state, onChange: () => { renderChips(); validate(false); } });
        overlay.querySelectorAll('input[name="m08-type"]').forEach(r => r.addEventListener('change', () => { state.refundType = overlay.querySelector('input[name="m08-type"]:checked').value; }));
        function lineErr(idx, msg) { const e = overlay.querySelector(`[data-m08-lineerr="${idx}"]`); if (e) { e.style.display = msg ? '' : 'none'; e.textContent = msg || ''; } }
        function validate(showAll = false) {
          let invalid = false; let goodsTotal = 0; let checkedCount = 0;
          lineInfo.forEach(l => {
            const cb = overlay.querySelector(`[data-m08-check="${l.idx}"]`); const inp = overlay.querySelector(`[data-m08-amount="${l.idx}"]`);
            const on = cb.checked; inp.disabled = !on; if (!on) { lineErr(l.idx, ''); inp.classList.remove('is-error'); return; }
            checkedCount++;
            const raw = inp.value.trim(); const val = raw === '' ? NaN : Number(raw);
            let e = '';
            if (!isFinite(val)) e = '请输入退款金额'; else if (val < 0.01 - 0.004) e = '退款金额须 ≥ ¥0.01'; else if (val > l.maxGoods + 0.004) e = `退款金额不能超过可退上限 ${money(l.maxGoods)}`;
            if (e) { invalid = true; lineErr(l.idx, e); inp.classList.add('is-error'); } else { lineErr(l.idx, ''); inp.classList.remove('is-error'); goodsTotal = round2(goodsTotal + round2(val)); }
          });
          if (invalid) errBox(q, 'm08-lines-err', '请修正商品退款金额后再提交'); else errBox(q, 'm08-lines-err', '');
          const fEl = q('#m08-freight'); const fRaw = fEl.value.trim(); const fVal = fRaw === '' ? 0 : Number(fRaw);
          let fe = '';
          if (fRaw !== '' && (!isFinite(fVal) || fVal < 0)) fe = '退运费额须为不小于 0 的数字';
          else if (fRaw !== '' && fVal > maxFreight + 0.004) fe = `退运费额不能超过可退上限 ${money(maxFreight)}`;
          if (fRaw !== '' && fe) { invalid = true; setErr(q, 'm08-freight-err', '#m08-freight', fe); } else setErr(q, 'm08-freight-err', null, '');
          const freight = isFinite(fVal) && fVal > 0 ? round2(fVal) : 0; const total = round2(goodsTotal + freight);
          const reason = q('#m08-reason').value.trim(); let re = '';
          if (reason.length < 5 || reason.length > 200) { re = '请填写申请原因（5~200 字），便于供应商审核'; if (showAll || reason.length > 0) { invalid = true; setErr(q, 'm08-reason-err', '#m08-reason', re); } else setErr(q, 'm08-reason-err', null, ''); }
          else setErr(q, 'm08-reason-err', null, '');
          if (total < 0.01 - 0.004) { invalid = true; if (showAll) errBox(q, 'm08-summary-err', '请填写商品退款金额或退运费额，且退款合计须 ≥ ¥0.01'); else errBox(q, 'm08-summary-err', ''); }
          else errBox(q, 'm08-summary-err', '');
          // 预览
          if (stage === 'POST_CONFIRM') {
            const unpaidBefore = bill ? bill.unpaidAmount : 0; const rel = round2(Math.min(total, unpaidBefore)); const ov = round2(Math.max(0, total - unpaidBefore));
            previewEl.innerHTML = `<b>退款试算：</b>本次商品退款额 ${money(goodsTotal)} + 退运费额 ${money(freight)} = 合计 <b class="text-orange">${money(total)}</b>；对应账单 ${bill ? bill.billNo : '—'} 当前未还余额 ${money(unpaidBefore)} → 预计释放信用额度 <b class="text-green">${money(rel)}</b>${ov > 0 ? `，预计溢收待退 <b class="text-red">${money(ov)}</b>（由供应商线下对公退还，不释放信用额度）` : ''}。最终以供应商审核同意时账单最新余额为准。`;
          } else {
            const rel = round2(Math.min(total, remainingCredit)); const full = rel >= remainingCredit - 0.004 && total > 0;
            previewEl.innerHTML = `<b>退款试算：</b>本次退款合计 <b class="text-orange">${money(total)}</b>；订单剩余信用占额 ${money(remainingCredit)} → 预计释放信用额度 <b class="text-green">${money(rel)}</b>${full ? '；<b class="text-red">将达到全额退款，审核同意后订单关闭/取消、终止自动收货、不生账单</b>' : '；部分退款后订单保持待收货、恢复自动收货计时'}。最终以供应商审核同意时为准。`;
          }
          if (fRaw !== '' && fe) invalid = true;
          submitBtn.disabled = invalid;
        }
        lineInfo.forEach(l => {
          const cb = overlay.querySelector(`[data-m08-check="${l.idx}"]`); const inp = overlay.querySelector(`[data-m08-amount="${l.idx}"]`);
          cb.addEventListener('change', () => { if (cb.checked && inp.value.trim() === '' && l.maxGoods > 0) inp.value = l.maxGoods.toFixed(2); validate(false); });
          inp.addEventListener('input', () => validate(false));
          const fullBtn = overlay.querySelector(`[data-m08-full="${l.idx}"]`); fullBtn.addEventListener('click', () => { if (l.maxGoods <= 0) return; cb.checked = true; inp.disabled = false; inp.value = l.maxGoods.toFixed(2); validate(false); });
        });
        q('#m08-freight').addEventListener('input', () => validate(false));
        const reasonEl = q('#m08-reason'); reasonEl.addEventListener('input', () => { q('#m08-reason-count').textContent = reasonEl.value.length; validate(false); });
        submitBtn.addEventListener('click', () => {
          validate(true); if (submitBtn.disabled) { App.toast('请先补全并修正售后申请信息', 'warning', 2400); return; }
          const lines = []; let goodsTotal = 0;
          lineInfo.forEach(l => { const cb = overlay.querySelector(`[data-m08-check="${l.idx}"]`); if (!cb.checked) return; const val = round2(Number(overlay.querySelector(`[data-m08-amount="${l.idx}"]`).value)); goodsTotal = round2(goodsTotal + val); lines.push({ lineIndex: l.idx, goodsName: l.goods.name, spec: l.goods.spec, payAmount: l.goods.payAmount, refundLineAmount: val }); });
          const fRaw = q('#m08-freight').value.trim(); const freight = fRaw === '' ? 0 : round2(Number(fRaw)); const total = round2(goodsTotal + freight);
          const files = state.files;
          const newRefund = { refundNo: App.genNo('RFD', 3), orderNo: o.orderNo, supplierId: o.supplierId, buyerId: o.buyerId, stage, refundType: state.refundType, lines, goodsRefundAmount: goodsTotal, freightRefundAmount: freight, refundTotalAmount: total, reason: q('#m08-reason').value.trim(), evidenceCount: files.length, status: 'PENDING_AUDIT', applyTime: App.simNow(), auditTime: null, auditRemark: '', creditReleaseAmount: 0, overflowDelta: 0 };
          DB.REFUNDS.unshift(newRefund);
          if (stage === 'PRE_CONFIRM') o.preConfirmAfterSaleCount = (o.preConfirmAfterSaleCount || 0) + 1;
          close(); App.refresh();
          App.toast(`售后申请已提交（${newRefund.refundNo}），等待供应商审核；${stage === 'PRE_CONFIRM' ? '已暂停自动确认收货' : '审核同意前账单余额不变'}，信用额度暂不释放`, 'success', 3600);
        });
        validate();
      }
    });
  };
  function dayRemain(o) {
    const r = DB.REFUNDS.filter(x => x.orderNo === o.orderNo && ['PENDING_AUDIT', 'WAIT_RETURN', 'APPROVED'].includes(x.status));
    // 订单剩余信用占额 = 订单应付总额 − 已累计释放额度（creditReleased，含已同意退款）
    return round2(o.totalAmount - (o.creditReleased || 0));
  }

  /* ============================================================
     M09 · 买家合并上传线下还款回单
     ============================================================ */
  App.modals.m09 = function ({ billNos, prefill, reuploadFrom }) {
    let bills = (billNos || []).map(App.bill).filter(b => b && b.unpaidAmount > 0).sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
    if (!bills.length) { App.toast('所选账单已无未还余额，请刷新后重试', 'warning'); return; }
    if (new Set(bills.map(b => b.supplierId)).size > 1 || new Set(bills.map(b => b.buyerId)).size > 1) { App.toast('仅支持同一供应商、同一买家的账单合并上传同一笔打款回单', 'warning'); return; }
    const supplierId = bills[0].supplierId, buyerId = bills[0].buyerId, sup = DB.SUPPLIERS[supplierId], acc = App.accountBy(supplierId, buyerId);
    let sumUnpaid = round2(bills.reduce((s, b) => s + b.unpaidAmount, 0));
    let minDate = bills.reduce((mx, b) => maxDate(mx, dateOnly(b.confirmedAt)), '0000-01-01');
    let bankSnapshotChanged = bills.some(b => b.snapshotAccountNo !== sup.bank.accountNo);
    const state = { total: 0, allocs: {}, payDate: today(), bankRefNo: '', files: [] };
    bills.forEach(b => { state.allocs[b.billNo] = 0; });
    function distribute(total) {
      let remain = round2(Math.max(0, Math.min(total, sumUnpaid)));
      bills.forEach(b => { const a = round2(Math.min(b.unpaidAmount, remain)); state.allocs[b.billNo] = a; remain = round2(remain - a); });
    }
    let initTotal = sumUnpaid;
    if (prefill && prefill.voucherAmount > 0) initTotal = round2(Math.min(prefill.voucherAmount, sumUnpaid));
    state.total = initTotal; distribute(initTotal);
    if (prefill) { if (prefill.bankRefNo) state.bankRefNo = prefill.bankRefNo; if (prefill.payDate && prefill.payDate >= minDate && prefill.payDate <= today()) state.payDate = prefill.payDate; }
    const body = `
      ${reuploadFrom ? `<div class="alert alert-info mb-10">${icon('info')}<div>已带入原被驳回凭证 <b>${esc(reuploadFrom)}</b> 的账单与打款信息，请核对回单后重新提交；原驳回凭证保留在历史记录中。</div></div>` : ''}
      <div class="m09-account">
        <div class="ma-top"><div class="ma-title">${icon('bank', 'icon-sm')}供应商最新对公收款账户（请按此账号线下对公打款）</div><button type="button" class="copy-text" data-copy="${App.formatAcct(sup.bank.accountNo)}" data-copy-tip="已复制供应商收款账号">${icon('copy', 'icon-sm')}一键复制账号</button></div>
        <div class="ma-body"><b>${esc(sup.bank.accountName)}</b>　·　${esc(sup.bank.bank)}<br>对公账号：<b class="num">${esc(App.formatAcct(sup.bank.accountNo))}</b>　·　财务联系人：${esc(sup.bank.contact)} ${esc(sup.bank.phone)}</div>
      </div>
      <div id="m09-bank-alert" class="${bankSnapshotChanged ? '' : 'hidden'}"><div class="alert alert-warning mb-10">${icon('warning')}<div><b>供应商已更新收款账号，请按最新账号转账。</b>您所选账单的确权快照账号与最新账户不一致（快照尾号 ${App.tail4((bills.find(b => b.snapshotAccountNo !== sup.bank.accountNo) || bills[0]).snapshotAccountNo)} → 最新尾号 ${App.tail4(sup.bank.accountNo)}），请以本弹窗展示的最新账户为准；如已按旧账号打款，请及时联系供应商财务。</div></div></div>
      <div class="m09-total-row">
        <div class="mtr-left"><label style="font-size:13px;color:#606266;font-weight:600;">申报打款总额</label><div class="input-group"><span class="addon">¥</span><input class="input" id="m09-total" inputmode="decimal" value="${initTotal.toFixed(2)}" style="text-align:right;font-weight:700;"></div></div>
        <div class="mtr-hint">输入后默认按<b>到期日从早到晚（逾期优先）</b>自动分摊各单拟还金额；需减少账单时点击行尾「移出本次还款」，仅保留本次要偿还的账单。</div>
      </div>
      <div class="m09-bills-table"><div class="table-wrap"><table class="el-table compact m09-bills-table">
        <thead><tr><th>账单号</th><th>供应商 / 到期日</th><th class="num">当前未还余额</th><th>在途待审凭证</th><th class="num" style="width:150px;">本次拟还金额</th><th class="center" style="width:108px;">操作</th></tr></thead>
        <tbody>${bills.map(b => { const pend = App.billPendingAmount(b.billNo); return `<tr><td><span class="bill-no">${b.billNo}</span>${b.overflowAmount > 0 ? `<div class="row-warn-text">溢收待退 ${money(b.overflowAmount)}（不冲抵本次还款）</div>` : ''}</td><td><div>${esc(sup.name)}</div><div class="cell-sub">${b.dueDate} ${b.isOverdue ? '<span class="text-red">· 已逾期</span>' : ''}</div></td><td class="num"><b class="amount-orange">${money(b.unpaidAmount)}</b></td><td>${pend > 0 ? `<div class="pending-note">${icon('clock', 'icon-sm')}有 ${money(pend)} 待审核</div><div class="row-warn-text">请避免重复打款；待审凭证不豁免逾期冻结</div>` : '<span class="muted">无</span>'}</td><td class="num"><input type="number" class="amount-input" data-m09-alloc="${b.billNo}" min="0.01" max="${b.unpaidAmount}" step="0.01" value="${state.allocs[b.billNo].toFixed(2)}"><div class="row-danger-text" data-m09-rowerr="${b.billNo}" style="display:none;"></div></td><td class="center"><button type="button" class="link-btn danger" data-m09-remove="${b.billNo}" ${bills.length <= 1 ? 'disabled title="至少保留 1 张账单"' : ''}>移出本次还款</button></td></tr>`; }).join('')}</tbody>
      </table></div></div>
      <div class="calc-bar" id="m09-calc"></div>
      <div class="m09-form-grid">
        <div class="form-item" style="margin-bottom:0;"><label class="form-label"><span class="req">*</span>银行流水号</label><input class="input" id="m09-bankRef" maxlength="40" placeholder="请填写网银回单银行流水号（6~40 位字母/数字/短横线）" value="${esc(state.bankRefNo)}"><div class="form-error hidden" id="m09-bank-err"></div></div>
        <div class="form-item" style="margin-bottom:0;"><label class="form-label"><span class="req">*</span>打款日期（自然日）</label><input type="date" class="input" id="m09-payDate" min="${minDate}" max="${today()}" value="${state.payDate}"><div class="form-help" id="m09-date-help">打款日期不得早于所选账单最晚确认收货日（${minDate}），且不得晚于今天（${today()}）；当天确认收货、当天线下付款可正常通过。</div><div class="form-error hidden" id="m09-date-err"></div></div>
      </div>
      <div class="form-item mt-12" style="margin-bottom:4px;"><label class="form-label"><span class="req">*</span>上传回单图（1~5 张，支持 JPG / PNG / PDF，单张 ≤ 10MB）</label><div class="flex-center gap-8 wrap"><input type="file" id="m09-file" accept="image/*,.pdf" multiple style="display:none;"><button type="button" class="btn btn-sm" id="m09-file-demo-btn">${icon('upload', 'icon-sm')}使用示例回单</button><span class="text-sm muted">可选择本地回单或使用示例回单。</span></div><div id="m09-chips"></div><div class="form-error hidden" id="m09-file-err"></div></div>
      <div id="m09-summary-err" class="form-error hidden" style="margin-top:6px;"></div>
      <div class="alert alert-warning" style="margin-top:10px;">${icon('warning')}<div><b>待审核凭证不豁免逾期冻结：</b>提交后仅生成待审核凭证，不视为已还款、不改变账单已核销金额与信用额度；以供应商财务核销入账为准。到期日次日 00:05 仍处于待审核的，照常触发逾期冻结。</div></div>`;
    App.openModal({
      title: '合并上传线下还款回单', subtitle: `${esc(App.buyerDisplayName(buyerId))} → ${esc(sup.name)} · 共 ${bills.length} 张账单`, size: 'lg', body,
      footer: `<button class="btn" data-close-btn>取消</button><button class="btn btn-primary" id="m09-submit">${icon('upload', 'icon-sm')}提交还款回单</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        bindCopy(overlay);
        const totalEl = q('#m09-total'), bankEl = q('#m09-bankRef'), dateEl = q('#m09-payDate'), submitBtn = q('#m09-submit');
        let allocInputs = Array.from(overlay.querySelectorAll('[data-m09-alloc]'));
        function renderChips() { const box = q('#m09-chips'); box.innerHTML = chipsHtml(state.files, 'm09'); bindChipRemove(overlay, state, () => { renderChips(); validate(false); }); }
        bindFileUpload(overlay, { inputId: 'm09-file', addBtnId: 'm09-file-demo-btn', demoName: '线下还款回单_示例.jpg', max: 5, state, onChange: () => { renderChips(); validate(false); } });
        function syncInputs() { allocInputs.forEach(inp => { inp.value = Number(state.allocs[inp.dataset.m09Alloc] || 0).toFixed(2); }); }
        function validate(showAll = false) {
          let invalid = false; let sumErr = '';
          const total = state.total;
          if (!isFinite(total) || total <= 0) { sumErr = '请输入大于 ¥0.00 的申报打款总额'; invalid = true; }
          else if (total > sumUnpaid + 0.004) { sumErr = `申报打款总额 ${money(total)} 超过所选账单未还合计 ${money(sumUnpaid)}，超出部分不可分摊；请减少打款金额或剔除账单后重试`; invalid = true; }
          let allocSum = 0; let zeroCount = 0;
          bills.forEach(b => {
            const inp = allocInputs.find(i => i.dataset.m09Alloc === b.billNo); const errEl = overlay.querySelector(`[data-m09-rowerr="${b.billNo}"]`); const raw = inp.value.trim(); const val = raw === '' ? NaN : Number(raw);
            let e = '';
            if (!isFinite(val)) e = '请输入拟还金额'; else if (val < 0.01 - 0.004) e = '分摊金额须 ≥ ¥0.01；如该账单本次无需偿还，请点击行尾「移出本次还款」'; else if (val > b.unpaidAmount + 0.004) e = `单笔分配金额不能超过当前未还余额 ${money(b.unpaidAmount)}`;
            const roundedVal = isFinite(val) ? round2(Math.max(0, val)) : NaN;
            state.allocs[b.billNo] = roundedVal;
            if (isFinite(roundedVal) && roundedVal <= 0.004) zeroCount++;
            if (e) { invalid = true; errEl.textContent = e; errEl.style.display = ''; inp.classList.add('is-error'); } else { errEl.style.display = 'none'; inp.classList.remove('is-error'); allocSum = round2(allocSum + roundedVal); }
          });
          const calc = q('#m09-calc');
          calc.innerHTML = `<span class="cb-item">申报总额 <strong class="blue">${isFinite(total) ? money(total) : '—'}</strong></span><span class="cb-item">分摊合计 <strong>${money(allocSum)}</strong></span><span class="cb-item">差额 <strong class="${Math.abs(allocSum - total) > 0.005 ? 'red' : ''}">${isFinite(total) ? App.moneySigned(round2(total - allocSum)) : '—'}</strong></span><span class="cb-item">所选账单 <strong>${bills.length} 张</strong></span>`;
          if (!sumErr && zeroCount > 0) { sumErr = `当前申报总额 ${isFinite(total) ? money(total) : '—'} 尚不足以覆盖全部已选账单（未还合计 ${money(sumUnpaid)}）：请提高打款总额，或点击行尾「移出本次还款」仅保留本次需要偿还的账单`; invalid = true; }
          else if (!sumErr && Math.abs(allocSum - total) > 0.005) { sumErr = `各笔分摊金额合计（${money(allocSum)}）须等于申报打款总额（${money(total)}）`; invalid = true; }
          if (sumErr) { invalid = true; errBox(q, 'm09-summary-err', sumErr); } else errBox(q, 'm09-summary-err', '');
          let de = ''; const dv = dateEl.value;
          if (!dv || dv < minDate || dv > today()) de = `打款日期不能早于所选账单最晚确权日（${minDate}）且不能晚于当天（${today()}）`;
          setErr(q, 'm09-date-err', '#m09-payDate', de); if (de) invalid = true;
          let be = ''; const br = bankEl.value.trim();
          if (!/^[A-Za-z0-9-]{6,40}$/.test(br)) be = '请填写正确的银行流水号（6~40 位字母、数字或短横线）';
          setErr(q, 'm09-bank-err', '#m09-bankRef', be); if (be) invalid = true;
          let fe = ''; if (state.files.length < 1 || state.files.length > 5) fe = '请上传 1~5 张还款回单图片（或点击「使用示例回单」）';
          errBox(q, 'm09-file-err', fe); if (fe) invalid = true;
          submitBtn.disabled = invalid;
        }
        totalEl.addEventListener('input', () => {
          const clean = totalEl.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'); totalEl.value = clean;
          state.total = clean === '' ? NaN : Number(clean);
          if (isFinite(state.total) && state.total > 0 && state.total <= sumUnpaid + 0.004) distribute(state.total);
          else if (isFinite(state.total) && state.total > sumUnpaid) distribute(sumUnpaid);
          syncInputs(); validate(false);
        });
        allocInputs.forEach(inp => inp.addEventListener('input', () => {
          const no = inp.dataset.m09Alloc; const b = bills.find(x => x.billNo === no); const raw = inp.value.trim(); const val = raw === '' ? NaN : Number(raw);
          if (isFinite(val)) {
            state.allocs[no] = round2(val);
            if (val >= 0 && val <= b.unpaidAmount + 0.004) {
              // 手动微调单笔：其余行此前已自动分摊则保持，总额同步为分摊合计；若总额超过未还合计则标记
              state.total = round2(bills.reduce((s, x) => s + (isFinite(state.allocs[x.billNo]) ? state.allocs[x.billNo] : 0), 0));
              totalEl.value = state.total.toFixed(2);
            }
          }
          validate(false);
        }));
        dateEl.addEventListener('change', () => validate(false)); dateEl.addEventListener('input', () => validate(false));
        bankEl.addEventListener('input', () => validate(false));
        function removeBill(no) {
          if (bills.length <= 1) { App.toast('至少保留 1 张账单；如需放弃本次还款请直接关闭弹窗', 'info', 2200); return; }
          if (!bills.some(b => b.billNo === no)) return;
          bills = bills.filter(b => b.billNo !== no);
          delete state.allocs[no];
          const removedInput = overlay.querySelector(`[data-m09-alloc="${no}"]`); const tr = removedInput ? removedInput.closest('tr') : null; if (tr) tr.remove();
          allocInputs = Array.from(overlay.querySelectorAll('[data-m09-alloc]'));
          sumUnpaid = round2(bills.reduce((s, b) => s + b.unpaidAmount, 0));
          minDate = bills.reduce((mx, b) => maxDate(mx, dateOnly(b.confirmedAt)), '0000-01-01');
          bankSnapshotChanged = bills.some(b => b.snapshotAccountNo !== sup.bank.accountNo);
          const alertEl = q('#m09-bank-alert'); if (alertEl) alertEl.classList.toggle('hidden', !bankSnapshotChanged);
          dateEl.min = minDate;
          const helpEl = q('#m09-date-help'); if (helpEl) helpEl.textContent = `打款日期不得早于所选账单最晚确认收货日（${minDate}），且不得晚于今天（${today()}）；当天确认收货、当天线下付款可正常通过。`;
          const subEl = overlay.querySelector('.modal-subtitle'); if (subEl) subEl.textContent = `${App.buyerDisplayName(buyerId)} → ${sup.name} · 共 ${bills.length} 张账单`;
          if (!isFinite(state.total) || state.total > sumUnpaid + 0.004 || state.total <= 0) { state.total = sumUnpaid; totalEl.value = state.total.toFixed(2); }
          distribute(isFinite(state.total) ? state.total : sumUnpaid);
          syncInputs();
          overlay.querySelectorAll('[data-m09-remove]').forEach(btn => { const last = bills.length <= 1; btn.disabled = last; btn.title = last ? '至少保留 1 张账单' : ''; });
          validate(false);
        }
        overlay.querySelectorAll('[data-m09-remove]').forEach(btn => btn.addEventListener('click', () => { if (btn.disabled) return; removeBill(btn.dataset.m09Remove); }));
        submitBtn.addEventListener('click', () => {
          validate(true); if (submitBtn.disabled) { App.toast('请先修正还款回单表单中的错误项', 'warning', 2400); return; }
          const voucherNo = App.genNo('VCH', 6);
          const allocations = bills.map(b => ({ billNo: b.billNo, applyAmount: round2(state.allocs[b.billNo]), verifiedAmount: null }));
          DB.VOUCHERS.unshift({ voucherNo, supplierId, buyerId, voucherAmount: round2(state.total), verifiedTotalAmount: null, bankRefNo: bankEl.value.trim(), payDate: dateEl.value, images: state.files.length, auditStatus: 'PENDING_AUDIT', rejectReason: '', diffReason: '', submitTime: App.simNow(), auditTime: null, receiveDate: null, allocations });
          App.ui.p09.selectedBills = []; App.ui.p09.highlightBill = ''; App.ui.p09.tab = 'bills';
          close(); App.refresh();
          App.toast(`还款回单已提交（${voucherNo}），等待供应商财务审核；审核前账单仍按未结清处理，待审核凭证不豁免逾期冻结`, 'success', 3600);
        });
        validate();
      }
    });
  };

  /* ============================================================
     通用：发货 / 物流 / 驳回凭证 / 回单预览 / 对公账户 / 提现 / 售后详情
     ============================================================ */
  App.modals.ship = function ({ orderNo }) {
    const o = App.order(orderNo); if (!o) return;
    if (o.status !== 'WAIT_SHIP') { App.toast('订单状态已变更，请刷新后重试', 'error', 2400); App.refresh(); return; }
    const companies = ['顺丰速运', '京东物流', '中通快递', '德邦物流'];
    App.openModal({
      title: '录入发货信息并提交发货', subtitle: o.orderNo, size: 'sm',
      body: `<div class="info-box mb-12">商品：${goodsOverviewText(o)}<br>收货人：${esc(o.receiver.name)} ${esc(o.receiver.phone)} · ${esc(o.receiver.address)}</div>
        <div class="form-item"><label class="form-label"><span class="req">*</span>物流公司</label><select class="select" id="ship-company">${companies.map(c => `<option value="${c}">${c}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label"><span class="req">*</span>物流单号</label><input class="input" id="ship-no" maxlength="32" placeholder="请输入物流单号（6~32 位字母/数字）"><div class="form-error hidden" id="ship-err"></div></div>
        <div class="alert alert-info">${icon('info')}<div>提交发货后订单转为「待收货」，并从发货时间起算 15 天自动确认收货；距到期剩余 3 天向买家发送提醒。若买家已先取消订单，发货将提示订单状态已变更。</div></div>`,
      footer: `<button class="btn" data-close-btn>取消</button><button class="btn btn-primary" id="ship-submit">${icon('truck', 'icon-sm')}提交发货</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        const noEl = q('#ship-no');
        noEl.addEventListener('input', () => { noEl.value = noEl.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase(); setErr(q, 'ship-err', '#ship-no', ''); });
        q('#ship-submit').addEventListener('click', () => {
          const no = noEl.value.trim(); if (!/^[A-Za-z0-9]{6,32}$/.test(no)) { setErr(q, 'ship-err', '#ship-no', '请输入 6~32 位字母或数字的物流单号'); return; }
          const cur = App.order(o.orderNo); if (!cur || cur.status !== 'WAIT_SHIP') { close(); App.refresh(); App.toast('订单状态已变更，请刷新后重试', 'error', 2600); return; }
          cur.shippedAt = App.simNow(); cur.autoConfirmDeadline = addDays(today(), 15) + ' ' + App.simNow().slice(11);
          cur.logistics = { company: q('#ship-company').value, trackingNo: no }; cur.status = 'WAIT_RECEIVE';
          close(); App.refresh();
          App.toast(`发货成功，订单进入待收货；预计 ${cur.autoConfirmDeadline} 自动确认收货（发货后 15 天）`, 'success', 3600);
        });
      }
    });
  };
  App.modals.logistics = function ({ orderNo }) {
    const o = App.order(orderNo); if (!o) return;
    let body;
    if (!o.logistics) body = `<div class="empty-inline">${o.status === 'WAIT_SHIP' ? '供应商尚未发货，暂无物流信息。' : '暂无物流信息。'}</div>`;
    else {
      const shipped = o.shippedAt || o.orderTime; const d1 = addDays(dateOnly(shipped), 1);
      body = `<div class="info-box mb-12">${icon('truck', 'icon-sm')} <b>${esc(o.logistics.company)}</b> · 物流单号 <span class="num">${esc(o.logistics.trackingNo)}</span>　${o.autoConfirmDeadline ? `<span class="muted">自动收货截止：${esc(o.autoConfirmDeadline)}</span>` : ''}</div>
        <div class="logistics-timeline">
          <div class="lt-row latest"><span class="lt-dot"></span><div><div class="lt-text">【石家庄市】快件已离开石家庄转运中心，发往收货目的地</div><div class="lt-time">${d1} 08:30</div></div></div>
          <div class="lt-row"><span class="lt-dot"></span><div><div class="lt-text">【石家庄市】${esc(o.logistics.company)} 已揽收，准备发往目的地</div><div class="lt-time">${esc(shipped)}</div></div></div>
          <div class="lt-row"><span class="lt-dot"></span><div><div class="lt-text">供应商已录入发货信息并提交发货，订单进入待收货状态</div><div class="lt-time">${esc(shipped)}</div></div></div>
        </div>`;
    }
    App.openModal({ title: '物流信息', subtitle: o.orderNo, size: 'sm', body, footer: `<button class="btn btn-primary" data-close-btn>关闭</button>`, mount(ov, close) { ov.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close); } });
  };

  App.modals.rejectVoucher = function ({ type, voucherNo }) {
    const isAr = type === 'ar';
    const v = isAr ? App.voucher(voucherNo) : App.commissionVoucher(voucherNo);
    if (!v) { App.toast('凭证不存在', 'warning'); return; }
    if (v.auditStatus !== 'PENDING_AUDIT') { App.toast('该凭证已被处理，请刷新后重试', 'info', 2400); return; }
    const who = isAr ? App.buyerDisplayName(v.buyerId) : App.supplierName(v.supplierId);
    App.openModal({
      title: `驳回${isAr ? '买家还款凭证' : '佣金缴费凭证'}`, subtitle: v.voucherNo, size: 'sm',
      body: `<div class="info-box mb-12">${isAr ? '买家/分销商' : '供应商'}：<b>${esc(who)}</b> · 申报金额 <b>${money(v.voucherAmount)}</b> · 打款日期 ${v.payDate} · 银行流水号 ${esc(v.bankRefNo)}<br>合并账单：${v.allocations.map(a => a.billNo || a.commissionBillNo).join('、')}</div>
        <div class="form-item"><label class="form-label"><span class="req">*</span>驳回原因 <span class="char-count"><span id="rv-count">0</span>/200</span></label><textarea class="textarea" id="rv-reason" maxlength="200" placeholder="请填写具体驳回原因（5~200 字），例如：银行流水未查到该笔入账，请核对回单后重新上传"></textarea><div class="form-error hidden" id="rv-err"></div></div>
        <div class="form-help">${icon('info', 'icon-sm')} 驳回后账单余额、已核销金额与信用额度均不变，原因将透传给${isAr ? '买家' : '供应商'}，可核对后重新上传。</div>`,
      footer: `<button class="btn" data-close-btn>取消</button><button class="btn btn-danger" id="rv-submit">确认驳回</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        const reasonEl = q('#rv-reason');
        reasonEl.addEventListener('input', () => { q('#rv-count').textContent = reasonEl.value.length; setErr(q, 'rv-err', '#rv-reason', ''); });
        q('#rv-submit').addEventListener('click', () => {
          const reason = reasonEl.value.trim();
          if (reason.length < 5 || reason.length > 200) { setErr(q, 'rv-err', '#rv-reason', '请填写具体的驳回原因（5~200 字），便于' + (isAr ? '买家' : '供应商') + '核对重传'); return; }
          const cur = isAr ? App.voucher(v.voucherNo) : App.commissionVoucher(v.voucherNo);
          if (!cur || cur.auditStatus !== 'PENDING_AUDIT') { close(); App.refresh(); App.toast('该凭证已被处理，请刷新后重试', 'warning'); return; }
          cur.auditStatus = 'REJECTED'; cur.rejectReason = reason; cur.auditTime = App.simNow(); cur.verifiedTotalAmount = 0; cur.allocations.forEach(a => { a.verifiedAmount = 0; });
          close(); App.refresh();
          App.toast(`已驳回凭证 ${cur.voucherNo}，原因已透传${isAr ? '买家' : '供应商'}；账单余额与信用额度均不变`, 'success', 3200);
        });
      }
    });
  };

  App.modals.receipt = function ({ title, kind, voucher, order }) {
    let rp = '', meta = '';
    if (kind === 'ar') {
      const sup = DB.SUPPLIERS[voucher.supplierId];
      rp = receiptPaper({ title: '网上银行电子回单', bank: sup.bank.bank, amount: voucher.voucherAmount, payer: App.buyerDisplayName(voucher.buyerId), payee: sup.bank.accountName, payeeAccount: App.formatAcct(sup.bank.accountNo), bankRefNo: voucher.bankRefNo, payDate: voucher.payDate, purpose: '信用货款合并还款' });
      meta = `凭证号 <b>${voucher.voucherNo}</b> · 共 ${voucher.images} 张回单 · 合并账单 ${voucher.allocations.map(a => a.billNo).join('、')}`;
    } else if (kind === 'com') {
      const sup = DB.SUPPLIERS[voucher.supplierId], pb = DB.PLATFORM_BANK;
      rp = receiptPaper({ title: '网上银行电子回单', bank: pb.bank, amount: voucher.voucherAmount, payer: sup.name, payee: pb.accountName, payeeAccount: App.formatAcct(pb.accountNo), bankRefNo: voucher.bankRefNo, payDate: voucher.payDate, purpose: '平台月结佣金缴费' });
      meta = `凭证号 <b>${voucher.voucherNo}</b> · 共 ${voucher.images} 张回单 · 合并账单 ${voucher.allocations.map(a => a.commissionBillNo).join('、')}`;
    } else {
      const o = order, sup = DB.SUPPLIERS[o.supplierId], tt = o.oldTt || {};
      rp = receiptPaper({ title: '境外汇款申请书 / T/T 付款凭证', bank: '境外银行汇款凭证', amountText: '$' + num(tt.paidAmount || o.totalAmount), payer: App.buyerDisplayName(o.buyerId), payee: sup.name, payeeAccount: '—（外贸 T/T 预付）', bankRefNo: tt.voucherNo || '—', payDate: dateOnly(o.orderTime), purpose: 'T/T 预付货款' });
      meta = `付款凭证号 <b>${tt.voucherNo || '—'}</b> · 提交时间 ${esc(tt.submitTime || '—')} · 审核状态 ${tt.voucherStatus === 'PENDING_AUDIT' ? '待审核' : '已通过'}`;
    }
    App.openModal({ title: title || '回单预览', size: 'sm', body: `<div class="receipt-preview">${rp}</div><div class="form-help" style="text-align:center;margin-top:10px;">${meta}<br>回单内容仅供参考，请以银行实际回单为准。</div>`, footer: `<button class="btn btn-primary" data-close-btn>关闭</button>`, mount(ov, close) { ov.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close); } });
  };

  App.modals.platformBank = function () {
    const pb = DB.PLATFORM_BANK;
    App.openModal({
      title: '平台官方对公收款账户', subtitle: '冀贸易通平台 · 月结佣金缴费专用', size: 'sm',
      body: `<div class="m07-account-card" style="margin-bottom:12px;"><div class="ma-head"><div class="ma-title">${icon('bank', 'icon-sm')}请按以下官方账户线下对公打款</div><button type="button" class="copy-text" data-copy="${App.formatAcct(pb.accountNo)}" data-copy-tip="已复制平台收款账号">${icon('copy', 'icon-sm')}一键复制账号</button></div><div class="ma-body">${bankAccountHtml(pb)}</div></div>
        <div class="alert alert-warning">${icon('warning')}<div>平台不会通过个人微信、支付宝或个人银行卡收取月结佣金；打款后请在「平台佣金账单 → 上传缴费回单」提交回单，并预留平台财务审核时间，避免 15 日临近截止打款导致次日冻结。</div></div>`,
      footer: `<button class="btn btn-primary" data-close-btn>关闭</button>`,
      mount(ov, close) { ov.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close); bindCopy(ov); }
    });
  };
  App.modals.bankInfo = function ({ supplierId, title }) {
    const sup = DB.SUPPLIERS[supplierId]; if (!sup) return;
    App.openModal({
      title: title || '供应商对公收款账户（最新）', subtitle: sup.name, size: 'sm',
      body: `<div class="m09-account" style="margin-bottom:12px;"><div class="ma-top"><div class="ma-title">${icon('bank', 'icon-sm')}最新对公收款账户</div><button type="button" class="copy-text" data-copy="${App.formatAcct(sup.bank.accountNo)}" data-copy-tip="已复制供应商收款账号">${icon('copy', 'icon-sm')}一键复制账号</button></div><div class="ma-body">${bankAccountHtml(sup.bank)}</div></div>
        <div class="info-box">${icon('info', 'icon-sm')} 请通过企业对公网银向上述账户打款，并在还款时填写真实银行流水号与回单。若供应商修改账户，已生成账单保留快照，但需按最新账号转账，系统将在待还账单页高亮提示。</div>`,
      footer: `<button class="btn btn-primary" data-close-btn>关闭</button>`,
      mount(ov, close) { ov.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close); bindCopy(ov); }
    });
  };

  App.modals.withdraw = function () {
    const w = DB.WALLET; if (App.isSupplierFrozen('yutai')) { App.toast('店铺佣金逾期冻结中，提现申请已被拦截', 'warning'); return; }
    App.openModal({
      title: '立即提现', subtitle: '个人中心 → 我的钱包（连连支付）', size: 'sm',
      body: `<div class="wallet-modal-amount"><div><div class="lbl">可提现余额</div><div class="val">${num(w.withdrawable)} 元</div></div><div class="text-sm muted" style="text-align:right;">待结算金额 ${money(w.pendingSettle)}<br>结算后可提现</div></div>
        <div class="form-item"><label class="form-label"><span class="req">*</span>本次提现金额</label><div class="input-group"><span class="addon">¥</span><input class="input" id="wd-amount" inputmode="decimal" value="${Math.min(3000, w.withdrawable).toFixed(2)}" style="text-align:right;font-weight:700;"></div><div class="form-error hidden" id="wd-err"></div><div class="form-help">单次提现金额须 ≥ ¥0.01 且不超过可提现余额 ${money(w.withdrawable)}；收益按知识 / 好货 / 服务板块汇总至同一钱包提现。</div></div>
        <div class="form-item"><label class="form-label">提现方式</label><input class="input" value="连连支付 · 企业对公银行账户（尾号 8821）" disabled></div>
        <div class="info-box blue">${icon('info', 'icon-sm')} 提现申请提交至连连支付通道后预计 1~2 个工作日到账；审核期间可在「收益提现记录」查看进度。</div>`,
      footer: `<button class="btn" data-close-btn>取消</button><button class="btn btn-primary" id="wd-submit">确认提现</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        const amtEl = q('#wd-amount');
        amtEl.addEventListener('input', () => { amtEl.value = amtEl.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'); setErr(q, 'wd-err', '#wd-amount', ''); });
        q('#wd-submit').addEventListener('click', () => {
          if (App.isSupplierFrozen('yutai')) { close(); App.refresh(); App.toast('店铺佣金逾期冻结中，提现申请已被拦截', 'warning', 2600); return; }
          const val = Number(amtEl.value); if (!isFinite(val) || val < 0.01) { setErr(q, 'wd-err', '#wd-amount', '提现金额须 ≥ ¥0.01'); return; }
          if (val > w.withdrawable + 0.004) { setErr(q, 'wd-err', '#wd-amount', `提现金额不能超过可提现余额 ${money(w.withdrawable)}`); return; }
          w.withdrawable = round2(Math.max(0, w.withdrawable - val));
          w.withdrawRecords = w.withdrawRecords || [];
          w.withdrawRecords.unshift({ id: App.genNo('TX', 4), applyTime: App.simNow(), method: '连连支付', amount: val, status: '连连打款处理中（在途）', finishTime: '—', remark: '提现申请已提交至连连支付通道，预计 1~2 个工作日到账' });
          App.ui.p10.tab = 'withdraw';
          close(); App.refresh(); App.toast(`已提交提现申请 ${money(val)} 至连连支付`, 'success', 3200);
        });
      }
    });
  };

  App.modals.refundDetail = function ({ refundNo, viewer }) {
    const r = App.refund(refundNo); if (!r) return;
    const o = App.order(r.orderNo) || {}; const b = r.stage === 'POST_CONFIRM' && o.arBillNo ? App.bill(o.arBillNo) : null;
    const body = `<div class="afs-detail-grid mb-12">
        <div><div class="ad-k">售后单号</div><div class="ad-v bold">${r.refundNo}</div></div><div><div class="ad-k">关联订单号</div><div class="ad-v">${r.orderNo}（${o.status ? (PAY_LABEL_MINI[o.status] || o.status) : '历史订单'}）</div></div>
        <div><div class="ad-k">分销商</div><div class="ad-v">${esc(App.buyerDisplayName(r.buyerId))}</div></div><div><div class="ad-k">供应商</div><div class="ad-v">${esc(App.supplierName(r.supplierId))}</div></div>
        <div><div class="ad-k">归属阶段 / 售后类型</div><div class="ad-v">${r.stage === 'PRE_CONFIRM' ? '收货前' : '收货后'} · ${r.refundType === 'REFUND_ONLY' ? '仅退款' : '退货退款'}</div></div><div><div class="ad-k">状态</div><div class="ad-v">${refundStatusLabel(r.status)}</div></div>
        <div><div class="ad-k">申请时间</div><div class="ad-v">${esc(r.applyTime)}</div></div><div><div class="ad-k">审核时间</div><div class="ad-v">${esc(r.auditTime || '—')}</div></div>
        ${r.refundType === 'RETURN_REFUND' ? `<div style="grid-column:1/-1;"><div class="ad-k">退货物流信息</div><div class="ad-v">${r.returnLogistics ? `${esc(r.returnLogistics.company || '—')} · 单号 ${esc(r.returnLogistics.trackingNo || '—')} · 寄回时间 ${esc(r.returnLogistics.shippedAt || '—')}` : (r.status === 'WAIT_RETURN' ? '买家尚未填写退货物流信息' : '—')}</div></div>` : ''}
        <div><div class="ad-k">退款金额</div><div class="ad-v">商品 ${money(r.goodsRefundAmount)} + 退运费 ${money(r.freightRefundAmount || 0)} = <b class="text-orange">${money(r.refundTotalAmount)}</b></div></div>
        <div><div class="ad-k">信用释放 / 溢收待退</div><div class="ad-v">释放信用 <b class="text-green">${money(r.creditReleaseAmount || 0)}</b> · 溢收待退 <b class="${(r.overflowDelta || 0) > 0 ? 'text-red' : ''}">${money(r.overflowDelta || 0)}</b>${b ? `（账单 ${b.billNo}，未还 ${money(b.unpaidAmount)}）` : ''}</div></div>
        <div style="grid-column:1/-1;"><div class="ad-k">申请原因</div><div class="ad-v">${esc(r.reason || '—')}</div></div>
        <div style="grid-column:1/-1;"><div class="ad-k">凭证图片（${r.evidenceCount || 0} 张）</div><div class="afs-image-row">${Array.from({ length: Math.min(3, r.evidenceCount || 0) }).map((_, i) => `<span class="afs-evidence">凭证图 ${i + 1}</span>`).join('') || '<span class="muted text-sm">未上传凭证</span>'}</div></div>
        <div style="grid-column:1/-1;"><div class="ad-k">${r.status === 'REJECTED' ? '驳回原因' : (r.status === 'BUYER_CANCELLED' ? '撤销说明' : '审核意见')}</div><div class="ad-v">${esc(r.auditRemark || '—')}</div></div>
        ${r.stage === 'PRE_CONFIRM' && o.orderNo ? `<div style="grid-column:1/-1;"><div class="ad-k">客服介入状态（订单）</div><div class="ad-v">${o.autoConfirmFrozenByCS ? tag('客服已介入冻结自动收货', 'warning') + ` 自动收货截止 ${esc(o.autoConfirmDeadline)}` : '未冻结自动收货' + (o.autoConfirmDeadline ? ` · 自动收货截止 ${esc(o.autoConfirmDeadline)}（每日 00:15 扫描）` : '')}</div></div>` : ''}
      </div>
      <div class="info-box">${icon('info', 'icon-sm')} 收货前售后退款不自动回补库存；收货后售后退款仅在确认收货后 15 天售后期内可申请，先冲减账单再释放信用（以账单未还余额为上限），超出部分记入溢收待退并线下退还买家。</div>`;
    const canCancel = viewer === 'buyer' && ['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status);
    const canFillReturn = viewer === 'buyer' && r.status === 'WAIT_RETURN' && r.refundType === 'RETURN_REFUND';
    const footer = `${canFillReturn ? `<button class="btn" id="rd-return">${r.returnLogistics ? '修改退货单号' : '填写退货单号'}</button>` : ''}${canCancel ? `<button class="btn btn-danger-plain" id="rd-cancel">撤销申请</button>` : ''}<button class="btn btn-primary" data-close-btn>关闭</button>`;
    App.openModal({ title: '信用售后详情', subtitle: r.refundNo, size: 'lg', body, footer, mount(ov, close) {
      ov.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
      const rgCancel = ov.querySelector('#rd-cancel'); if (rgCancel) rgCancel.addEventListener('click', () => { close(); App.actions['p08-refund-cancel']({ refund: r.refundNo }); });
      const rgReturn = ov.querySelector('#rd-return'); if (rgReturn) rgReturn.addEventListener('click', () => { close(); App.modals.returnLogistics({ refundNo: r.refundNo }); });
    } });
  };
  App.modals.returnLogistics = function ({ refundNo }) {
    const r = App.refund(refundNo); if (!r) return;
    if (r.refundType !== 'RETURN_REFUND' || r.status !== 'WAIT_RETURN') { App.toast('当前售后单无需填写退货物流信息', 'info', 2400); return; }
    const lg = r.returnLogistics || {};
    const companies = ['顺丰速运', '京东物流', '中通快递', '德邦物流'];
    const body = `<div class="info-box mb-12">售后单 <b>${r.refundNo}</b> · 订单 <b>${r.orderNo}</b> · 退款金额 <b>${money(r.refundTotalAmount)}</b><br>请填写退货物流信息，供应商确认收到退货后将完成退款。</div>
      <div class="form-item"><label class="form-label"><span class="req">*</span>退货物流公司</label><select class="select" id="rl-company">${companies.map(c => `<option value="${c}" ${lg.company === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="form-item"><label class="form-label"><span class="req">*</span>退货物流单号</label><input class="input" id="rl-no" maxlength="32" placeholder="请输入退货物流单号（6~32 位字母/数字）" value="${esc(lg.trackingNo || '')}"><div class="form-error hidden" id="rl-err"></div></div>`;
    App.openModal({ title: r.returnLogistics ? '修改退货物流信息' : '填写退货物流信息', subtitle: r.refundNo, size: 'sm', body,
      footer: `<button class="btn" data-close-btn>取消</button><button class="btn btn-primary" id="rl-save">${icon('check', 'icon-sm')}保存退货单号</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        const noEl = q('#rl-no');
        noEl.addEventListener('input', () => { noEl.value = noEl.value.replace(/[^A-Za-z0-9-]/g, '').toUpperCase(); setErr(q, 'rl-err', '#rl-no', ''); });
        q('#rl-save').onclick = () => {
          const no = noEl.value.trim();
          if (!/^[A-Za-z0-9-]{6,32}$/.test(no)) { setErr(q, 'rl-err', '#rl-no', '请输入 6~32 位字母、数字或短横线的退货物流单号'); return; }
          const cur = App.refund(r.refundNo); if (!cur || cur.status !== 'WAIT_RETURN' || cur.refundType !== 'RETURN_REFUND') { close(); App.refresh(); App.toast('该售后申请状态已变更，请刷新后重试', 'warning', 2600); return; }
          cur.returnLogistics = { company: q('#rl-company').value, trackingNo: no, shippedAt: App.simNow() };
          close(); App.refresh();
          App.toast('退货物流信息已保存，请等待供应商确认收货并完成退款', 'success', 3400);
        };
      } });
  };
  const PAY_LABEL_MINI = { WAIT_SHIP: '待发货', WAIT_RECEIVE: '待收货', COMPLETED: '已完成', CANCELLED: '已取消', WAIT_PAY: '待付款' };
  function refundStatusLabel(s) { return { PENDING_AUDIT: '待供应商审核', WAIT_RETURN: '待买家寄回', APPROVED: '已同意退款', REJECTED: '已驳回', BUYER_CANCELLED: '买家已撤销' }[s] || s; }
  App._ui = { receiptPaper, errBox, setErr, bankAccountHtml, bindCopy, bindFileUpload, chipsHtml, bindChipRemove };
})();
