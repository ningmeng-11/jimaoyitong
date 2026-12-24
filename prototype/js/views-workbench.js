/* ============================================================
   views-workbench.js：商家工作台 P03–P07（P08–P10 与订单详情见 views-buyer.js）
   ============================================================ */
(function () {
  const App = window.App, DB = window.JMT_DATA;
  const { esc, money, num, icon, tag, emptyState, round2, dateOnly, today, daysBetween } = App;

  /* ---------------- 公共：分销中心顶部 Tab ---------------- */
  App.distTabs = function (active) {
    const tabs = [
      { key: 'p03', label: '我的分销商', view: 'p03' },
      { key: 'level', label: '分销商等级管理' },
      { key: 'audit', label: '分销商审核' },
      { key: 'recruit', label: '分销商招募书' },
      { key: 'report', label: '销售报表' },
      { key: 'suppliers', label: '我的供应商', view: 'p09Suppliers' }
    ];
    return `<div class="page-tabs">${tabs.map(t => {
      const act = t.key === active;
      if (t.view) return `<button class="ptab ${act ? 'active' : ''}" data-action="dist-tab" data-target="${t.view}">${esc(t.label)}${t.badge ? `<span class="badge">${t.badge}</span>` : ''}</button>`;
      return `<button class="ptab" data-action="dist-tab" data-target="placeholder" data-title="${esc(t.label)}">${esc(t.label)}</button>`;
    }).join('')}</div>`;
  };
  App.actions['dist-tab'] = (d) => {
    if (['p03', 'p09Suppliers'].includes(d.target)) App.navigate(d.target);
    else App.navigate('placeholder', { title: d.title || '分销中心', group: '分销中心', menuKey: 'p03', shell: 'workbench' });
  };

  /* ============================================================
     P03 · 分销中心 -> 我的分销商
     ============================================================ */
  App.views.p03 = function () {
    const f = App.ui.p03;
    const all = DB.ACCOUNTS.filter(a => a.supplierId === 'yutai');
    const rows = all.filter(a => {
      const st = App.creditStatusInfo(a);
      const overdueCount = DB.BILLS.filter(b => b.supplierId === 'yutai' && b.buyerId === a.buyerId && b.isOverdue && b.unpaidAmount > 0).length;
      if (f.q && !`${a.displayName} ${a.buyerName} ${a.buyerCompany} ${a.username} ${a.phone}`.toLowerCase().includes(f.q.trim().toLowerCase())) return false;
      if (f.status !== 'all' && st.key !== f.status) return false;
      if (f.overdue === 'yes' && overdueCount <= 0) return false;
      if (f.overdue === 'no' && overdueCount > 0) return false;
      return true;
    });
    const es = App.entryState();
    let alerts = '';
    if (es.mode === 'no_entry') {
      alerts = `<div class="alert alert-warning pre-alert">${icon('warning')}<div class="grow"><b>授信前置未完成：</b>您尚未完成连连收款账户进件认证，完成进件并配置对公收款账户后方可开启分销商信用授信</div><div class="alert-actions"><button class="btn btn-warning btn-sm" data-action="nav" data-view="p04">前往交易资质认证 &gt;</button></div></div>`;
    } else if (es.mode === 'no_bank') {
      alerts = `<div class="alert alert-warning pre-alert">${icon('warning')}<div class="grow"><b>授信前置未完成：</b>您尚未配置信用交易线下对公收款账户，配置后方可为分销商开启信用额度下单</div><div class="alert-actions"><button class="btn btn-warning btn-sm" data-action="p03-config-bank">立即配置 &gt;</button></div></div>`;
    }
    const trs = rows.map(a => {
      const st = App.creditStatusInfo(a);
      const overdueCount = DB.BILLS.filter(b => b.supplierId === 'yutai' && b.buyerId === a.buyerId && b.isOverdue && b.unpaidAmount > 0).length;
      const over = App.overAmountOf(a);
      const enabled = a.creditEnabled && a.relationStatus === 'ACTIVE';
      const totalHtml = enabled ? `<span class="credit-total-cell num">${money(a.creditLimit)}</span>` : `<span class="muted">—</span>`;
      const usedHtml = (enabled || a.usedCredit > 0) ? `<span class="num ${a.usedCredit > 0 ? 'used-strong' : ''}">${money(a.usedCredit)}</span>` : `<span class="muted">—</span>`;
      let availHtml = `<span class="muted">—</span>`;
      if (enabled) {
        const av = App.availableOf(a);
        availHtml = `<div class="num avail-strong ${av <= 0 ? 'zero' : ''}">${money(av)}</div>${over > 0 ? `<div class="over-line num">超额 ${money(over)}</div>` : ''}`;
      }
      const termHtml = enabled ? `<span class="nowrap">收货后${a.paymentTermDays}天</span>` : `<span class="muted">—</span>`;
      const overdueHtml = overdueCount > 0 ? `<button class="overdue-link" data-action="p03-goto-bills" data-buyer="${a.buyerId}">${overdueCount} 笔</button>` : `<span class="muted">0</span>`;
      const relTag = a.relationStatus !== 'ACTIVE' ? ` ${tag('已解绑', 'info')}` : '';
      const canFreeze = a.creditEnabled && a.relationStatus === 'ACTIVE';
      const freezeLabel = a.manualFrozen ? '解除冻结' : '手动冻结';
      const ops = [];
      if (a.relationStatus === 'ACTIVE') ops.push(`<button class="link-btn" data-action="p03-edit" data-acc="${a.id}">授信设置</button>`);
      if (canFreeze) ops.push(`<button class="link-btn ${a.manualFrozen ? '' : 'orange'}" data-action="p03-freeze" data-acc="${a.id}">${freezeLabel}</button>`);
      ops.push(`<button class="link-btn" data-action="p03-detail" data-acc="${a.id}">详情与流水</button>`);
      if (a.relationStatus === 'ACTIVE') ops.push(`<button class="link-btn danger" data-action="p03-unbind" data-acc="${a.id}">解绑</button>`);
      else ops.push(`<button class="link-btn" data-action="p03-rebind" data-acc="${a.id}">恢复合作</button>`);
      return `<tr class="${a.relationStatus !== 'ACTIVE' ? 'row-muted' : ''}">
        <td><div class="dist-name">${esc(a.displayName)}${a.relationStatus !== 'ACTIVE' ? relTag : ''} ${tag(a.realNameTag, a.buyerId === 'wangwu' ? 'primary' : 'success')}</div><div class="dist-sub">${esc(a.username)} / ${esc(a.phone)}</div></td>
        <td>${esc(a.level)}<div class="cell-sub">${a.discount < 1 ? (a.discount * 10) + ' 折' : '无折扣'}</div></td>
        <td>${tag(st.label, st.tagType, `title="${esc(st.reasons.join('；') || '授信状态正常')}"`)}</td>
        <td class="num">${totalHtml}</td>
        <td class="num">${usedHtml}</td>
        <td class="num">${availHtml}</td>
        <td>${termHtml}</td>
        <td class="center">${overdueHtml}</td>
        <td><div class="dist-ops">${ops.join('')}</div></td>
      </tr>`;
    }).join('');
    const content = `<div class="wb-card">
      ${App.distTabs('p03')}
      ${alerts}
      <div class="toolbar">
        <div class="filter-bar">
          <div class="filter-item"><label>用户名/手机号</label><input class="input" id="p03-q" placeholder="请输入用户名/手机号" value="${esc(f.q)}" data-enter="p03-search" style="width:180px;"></div>
          <div class="filter-item"><label>授信状态</label><select class="select" id="p03-status" data-change="p03-filter"><option value="all" ${f.status === 'all' ? 'selected' : ''}>全部</option><option value="unopened" ${f.status === 'unopened' ? 'selected' : ''}>未开启</option><option value="normal" ${f.status === 'normal' ? 'selected' : ''}>正常</option><option value="manual" ${f.status === 'manual' ? 'selected' : ''}>手动冻结</option><option value="overdue" ${f.status === 'overdue' ? 'selected' : ''}>逾期冻结</option><option value="frozen" ${f.status === 'frozen' ? 'selected' : ''}>已冻结（复合）</option></select></div>
          <div class="filter-item"><label>逾期欠款</label><select class="select" id="p03-overdue" data-change="p03-filter"><option value="all" ${f.overdue === 'all' ? 'selected' : ''}>全部</option><option value="yes" ${f.overdue === 'yes' ? 'selected' : ''}>有逾期</option><option value="no" ${f.overdue === 'no' ? 'selected' : ''}>无逾期</option></select></div>
          <div class="filter-actions"><button class="btn btn-primary btn-sm" data-action="p03-search">${icon('search', 'icon-sm')}搜索</button><button class="btn btn-sm" data-action="p03-reset">重置</button></div>
        </div>
        <div class="toolbar-right"><button class="btn btn-sm" data-action="p03-config-bank">${icon('bank', 'icon-sm')}对公收款账户设置</button><button class="btn btn-primary btn-sm" data-action="p03-add">${icon('plus', 'icon-sm')}添加分销商</button></div>
      </div>
      <div class="table-wrap">
        <table class="el-table">
          <thead><tr><th style="min-width:190px;">分销商信息</th><th style="width:76px;">分销商等级</th><th style="width:100px;">授信状态</th><th class="num" style="width:114px;">授信总额度</th><th class="num" style="width:110px;">已用额度</th><th class="num" style="width:112px;">可用额度</th><th style="width:94px;">账期</th><th class="center" style="width:80px;">逾期账单</th><th style="min-width:184px;">操作</th></tr></thead>
          <tbody>${trs || `<tr><td colspan="9">${emptyState('没有符合条件的分销商，试试调整筛选条件')}</td></tr>`}</tbody>
        </table>
      </div>
      <div class="list-footer"><span>共 ${rows.length} 家分销商</span></div>
    </div>`;
    return App.wbShell('p03', content);
  };

  App.actions['p03-search'] = () => {
    const qEl = App.$('#p03-q'), sEl = App.$('#p03-status'), oEl = App.$('#p03-overdue');
    App.ui.p03.q = qEl ? qEl.value : ''; App.ui.p03.status = sEl ? sEl.value : 'all'; App.ui.p03.overdue = oEl ? oEl.value : 'all';
    App.refresh();
  };
  App.actions['p03-filter'] = () => {
    App.ui.p03.q = App.$('#p03-q') ? App.$('#p03-q').value : App.ui.p03.q;
    App.ui.p03.status = App.$('#p03-status') ? App.$('#p03-status').value : 'all';
    App.ui.p03.overdue = App.$('#p03-overdue') ? App.$('#p03-overdue').value : 'all';
    App.refresh();
  };
  App.actions['p03-reset'] = () => { App.ui.p03 = { q: '', status: 'all', overdue: 'all' }; App.refresh(); };
  App.actions['p03-edit'] = (d) => { App.modals.m02({ accountId: d.acc }); };
  App.actions['p03-detail'] = (d) => { App.modals.d01({ accountId: d.acc, role: 'seller' }); };
  App.actions['p03-add'] = () => App.toast('添加分销商请通过「申请成为分销商 → 供应商审核」流程；审核通过成为合作中分销商后，即可在本页为其开启信用授信', 'info', 3200);
  App.actions['p03-config-bank'] = () => {
    const es = App.entryState();
    if (es.mode === 'no_entry') { App.openModal({ title: '前置认证提示', size: 'sm', body: `<div class="alert alert-warning">${icon('warning')}<div>您尚未完成连连收款账户进件认证，请先前往「店铺管理 → 交易资质」完成认证，再配置信用交易对公收款账户。</div></div>`, footer: `<button class="btn" data-close-btn>取消</button><button class="btn btn-primary" id="go-qual">前往交易资质认证</button>`, mount(o, close) { o.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close); o.querySelector('#go-qual').onclick = () => { close(); App.navigate('p04'); }; } }); return; }
    App.modals.m03({ mode: es.bankOk ? 'edit' : 'new' });
  };
  App.actions['p03-goto-bills'] = (d) => {
    App.ui.p06.tab = 'bills'; App.ui.p06.buyer = d.buyer || 'all'; App.ui.p06.overdue = 'overdue'; App.ui.p06.billNo = ''; App.ui.p06.status = 'all';
    App.navigate('p06');
  };
  App.actions['p03-freeze'] = (d) => {
    const acc = App.account(d.acc); if (!acc || !acc.creditEnabled || acc.relationStatus !== 'ACTIVE') return;
    const willFreeze = !acc.manualFrozen;
    const before = acc.manualFrozen;
    acc.manualFrozen = willFreeze; acc.updatedAt = App.simNow();
    DB.CHANGE_LOGS[acc.id] = DB.CHANGE_LOGS[acc.id] || [];
    DB.CHANGE_LOGS[acc.id].unshift({ logNo: App.genNo('CHG'), changeType: willFreeze ? 'MANUAL_FREEZE' : 'MANUAL_UNFREEZE', beforeSnapshot: `手动冻结状态：${before ? '已冻结' : '未冻结'}`, afterSnapshot: `手动冻结状态：${willFreeze ? '已冻结' : '未冻结'}`, remark: willFreeze ? '供应商主动手动冻结，阻断该分销商新增信用下单' : '供应商解除手动冻结', operator: '河北誉泰食品有限公司（主账号）', createdAt: App.simNow() });
    const overdueCount = DB.BILLS.filter(b => b.supplierId === acc.supplierId && b.buyerId === acc.buyerId && b.isOverdue && b.unpaidAmount > 0).length;
    App.refresh();
    if (!willFreeze && overdueCount > 0) App.toast(`手动冻结已解除，但该分销商仍有 ${overdueCount} 笔逾期账单，待结清后方可恢复信用下单`, 'warning', 3600);
    else App.toast(willFreeze ? `已手动冻结「${acc.displayName}」的信用下单权限；仅解除手动冻结位，不影响其他冻结状态` : `已解除「${acc.displayName}」的手动冻结`, willFreeze ? 'warning' : 'success', 2800);
  };
  App.actions['p03-unbind'] = (d) => {
    const acc = App.account(d.acc); if (!acc) return;
    const hasDebt = acc.usedCredit > 0.004;
    const copy = hasDebt
      ? `该分销商当前尚有已用信用 <b>${money(acc.usedCredit)}</b> 未结清。解除后将关闭其分销价与新信用下单权限，历史账单与还款入口仍保留，确认解除吗？`
      : `确认解除与「${esc(acc.displayName)}」的分销商关系吗？解除后将关闭其分销价与信用下单权限。`;
    App.confirmModal({
      title: hasDebt ? '解除分销商关系（存在未清欠款）' : '解除分销商关系', type: 'danger', okText: '确认解除', cancelText: '取消',
      body: copy,
      onOk() {
        acc.relationStatus = 'UNBOUND'; acc.creditEnabled = false; acc.manualFrozen = false; acc.updatedAt = App.simNow();
        DB.CHANGE_LOGS[acc.id] = DB.CHANGE_LOGS[acc.id] || [];
        DB.CHANGE_LOGS[acc.id].unshift({ logNo: App.genNo('CHG'), changeType: 'DISABLE', beforeSnapshot: `合作状态：合作中；授信状态：开启；已用额度：${money(acc.usedCredit)}`, afterSnapshot: `合作状态：已解绑；授信状态：关闭；已用额度：${money(acc.usedCredit)}`, remark: '供应商解除分销商关系；终止新信用下单，保留历史账单查看、对公账户查看与还款入口', operator: '河北誉泰食品有限公司（主账号）', createdAt: App.simNow() });
        App.refresh(); App.toast('已解除分销商关系并关闭信用下单；历史账单与还款入口仍保留', 'success', 3000);
      }
    });
  };
  App.actions['p03-rebind'] = (d) => {
    const acc = App.account(d.acc); if (!acc) return;
    acc.relationStatus = 'ACTIVE'; acc.creditEnabled = false; acc.manualFrozen = false; acc.updatedAt = App.simNow();
    DB.CHANGE_LOGS[acc.id] = DB.CHANGE_LOGS[acc.id] || [];
    DB.CHANGE_LOGS[acc.id].unshift({ logNo: App.genNo('CHG'), changeType: 'DISABLE', beforeSnapshot: `合作状态：已解绑；授信状态：关闭`, afterSnapshot: `合作状态：合作中；授信状态：关闭（重新合作不自动恢复授信）`, remark: '重新建立分销合作关系，复用原授信账户与历史流水；授信开关须由供应商手动重新开启', operator: '河北誉泰食品有限公司（主账号）', createdAt: App.simNow() });
    App.refresh(); App.toast('已恢复合作；授信开关保持关闭，需重新配置开启', 'success', 3000);
  };

  /* ============================================================
     P04 · 店铺管理 -> 交易资质
     ============================================================ */
  function shieldSvg() {
    return `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 5 11 13v16c0 13 8.4 21 21 25 12.6-4 21-12 21-25V13L32 5Z" fill="#FFF5EB" stroke="#F0A15F" stroke-width="2.4"/><path d="M32 13 19 18v11c0 8.6 5.3 14 13 17 7.7-3 13-8.4 13-17V18L32 13Z" fill="#F59A4A"/><path d="m25 29 5 5 9-10" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 53h44v5H10z" fill="#F8C392" opacity=".75"/><path d="M16 46h32v7H16z" fill="#FBD3AC" opacity=".55"/></svg>`;
  }
  function bankSvg() {
    return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#EAF4FF"/><path d="M32 11 12 23h40L32 11Z" fill="#4A9BF5"/><rect x="17" y="26" width="5" height="18" rx="1" fill="#73B4FA"/><rect x="27" y="26" width="5" height="18" rx="1" fill="#4A9BF5"/><rect x="37" y="26" width="5" height="18" rx="1" fill="#73B4FA"/><rect x="46" y="26" width="5" height="18" rx="1" fill="#4A9BF5"/><path d="M13 47h38v4H13z" fill="#3B8DF2"/><path d="M10 53h44v3H10z" fill="#9CCBFA"/><circle cx="32" cy="32" r="28" fill="none" stroke="#A9D2FC" stroke-width="1.5"/></svg>`;
  }
  App.views.p04 = function () {
    const sup = DB.SUPPLIERS.yutai;
    const lastBankLog = (App.state.bankAuditLogs || [])[0];
    const es = App.entryState();
    const bank = sup.bank;
    const leftStatus = es.entryOk ? `<span class="q-status ok">${icon('check', 'icon-sm')}已认证</span>` : `<span class="q-status">未认证 ${icon('chevron-right', 'icon-sm')}</span>`;
    let rightStatus = `<span class="q-status grey">需先完成收款账户认证</span>`;
    if (es.entryOk && !App.state.demo.bankConfigured) rightStatus = `<span class="q-status">未配置 ${icon('chevron-right', 'icon-sm')}</span>`;
    else if (es.entryOk && App.state.demo.bankConfigured) rightStatus = `<span class="q-status edit">已配置(尾号${App.tail4(bank.accountNo)}) <span class="edit-link">修改 ${icon('chevron-right', 'icon-sm')}</span></span>`;
    const content = `<div class="wb-card">
      <div class="page-tabs"><button class="ptab active">交易资质</button></div>
      <div class="qual-grid">
        <div class="qual-card" data-action="p04-entry-card" title="点击查看连连收款账户进件信息">
          <div class="q-icon">${shieldSvg()}</div>
          <div class="q-body">
            <div class="q-title-row"><div class="q-title">收款账户信息</div>${leftStatus}</div>
            <div class="q-desc"><span class="ql">开通能力：</span><br>发布交易内容、收款、提现、支持买家使用快捷支付&银联支付（适用PC网页）</div>
          </div>
        </div>
        <div class="qual-card new-card" data-action="p04-credit-card" title="${es.entryOk ? '配置/修改信用交易对公收款账户' : '需先完成收款账户认证'}">
          <div class="q-icon">${bankSvg()}</div>
          <div class="q-body">
            <div class="q-title-row"><div class="q-title">信用交易对公收款账户</div>${rightStatus}</div>
            <div class="q-desc"><span class="ql">开通能力：</span><br>面向已授信分销商展示对公回款账号，开启分销商信用额度下单的必要前置条件</div>
          </div>
        </div>
      </div>
      <div class="info-box mt-12" style="display:flex;gap:22px;flex-wrap:wrap;align-items:center;">
        <span><b>店铺主体：</b>${esc(sup.name)}（企业）</span>
        <span><b>当前进件：</b>${es.entryOk ? '已认证且开户正常' : '未认证'}</span>
        <span><b>对公账户：</b>${es.entryOk && App.state.demo.bankConfigured ? `${esc(bank.bank)} · 尾号 ${App.tail4(bank.accountNo)}` : '未配置'}</span>
        <span class="muted">开启信用授信须先完成收款账户认证并配置信用交易对公收款账户；信用对公账户与左侧收款账户相互独立，不影响现有收款与提现通道。</span>
        ${lastBankLog ? `<span class="muted">最近变更：${esc(lastBankLog.time)} · ${esc(lastBankLog.summary)}</span>` : ''}
      </div>
    </div>`;
    return App.wbShell('p04', content);
  };
  App.actions['p04-entry-card'] = () => {
    const ok = App.entryState().entryOk;
    App.openModal({
      title: '收款账户信息（连连支付进件）', size: 'sm',
      body: `<div class="info-box blue" style="line-height:1.9;">当前国内连连商户入驻审核状态：<b>${ok ? '已认证且开户正常' : '未认证'}</b>。<br>进件认证、开户许可证与连连开户由连连支付渠道办理，认证通过并开户正常后即可开启分销商信用授信。</div>`,
      footer: `<button class="btn btn-primary" data-close-btn>知道了</button>`,
      mount(o, close) { o.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close); }
    });
  };
  App.actions['p04-credit-card'] = () => {
    const es = App.entryState();
    if (!es.entryOk) { App.toast('需先完成连连收款账户认证，方可配置信用交易对公收款账户', 'warning', 3000); return; }
    App.modals.m03({ mode: es.bankOk ? 'edit' : 'new' });
  };

  /* ============================================================
     P05 · 订单管理 -> 订单列表
     ============================================================ */
  const ORDER_TABS = [
    { key: 'all', label: '全部' }, { key: 'wait_pay', label: '待付款' }, { key: 'wait_ship', label: '待发货' }, { key: 'wait_receive', label: '待收货' }, { key: 'completed', label: '已完成' }, { key: 'aftersale', label: '售后中' }, { key: 'aftersale_done', label: '售后完成' }
  ];
  const ORDER_STATUS_LABEL = { WAIT_PAY: '待付款', WAIT_SHIP: '待发货', WAIT_RECEIVE: '待收货', COMPLETED: '已完成', CANCELLED: '已取消' };
  function pendingRefundOf(orderNo) { return DB.REFUNDS.find(r => r.orderNo === orderNo && ['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status)); }
  function finishedRefundOf(orderNo) { return DB.REFUNDS.find(r => r.orderNo === orderNo && ['APPROVED', 'REJECTED'].includes(r.status)); }
  function orderTabKey(o, tab) {
    if (tab === 'all') return true;
    if (tab === 'wait_pay') return o.status === 'WAIT_PAY';
    if (tab === 'wait_ship') return o.status === 'WAIT_SHIP';
    if (tab === 'wait_receive') return o.status === 'WAIT_RECEIVE';
    if (tab === 'completed') return o.status === 'COMPLETED';
    if (tab === 'aftersale') return !!pendingRefundOf(o.orderNo);
    if (tab === 'aftersale_done') return !!finishedRefundOf(o.orderNo);
    return true;
  }
  function sellerOrders() { return DB.ORDERS.filter(o => o.supplierId === 'yutai'); }
  function orderTabCounts() {
    const list = sellerOrders(); const counts = {};
    ORDER_TABS.forEach(t => { counts[t.key] = list.filter(o => orderTabKey(o, t.key)).length; });
    return counts;
  }
  function filteredSellerOrders() {
    const f = App.ui.p05;
    return sellerOrders().filter(o => {
      if (!orderTabKey(o, f.tab)) return false;
      if (f.payType !== 'all') {
        if (f.payType === 'credit' && o.payType !== 'CREDIT') return false;
        if (f.payType === 'tt' && o.payType !== 'TT') return false;
        if (!['credit', 'tt'].includes(f.payType) && o.payType !== 'CREDIT' && o.payType !== f.payType) return false;
        if (['alipay', 'wechat', 'offline'].includes(f.payType) && o.payType !== f.payType) return false;
      }
      if (f.voucherStatus !== 'all') {
        if (o.payType !== 'TT' || !o.oldTt) return false;
        const map = { PENDING_AUDIT: 'pending', APPROVED: 'approved', REJECTED: 'rejected' };
        if (map[o.oldTt.voucherStatus] !== f.voucherStatus) return false;
      }
      if (f.orderNo && !o.orderNo.toLowerCase().includes(f.orderNo.trim().toLowerCase())) return false;
      const tracking = o.logistics ? o.logistics.trackingNo : '';
      if (f.trackingNo && !tracking.toLowerCase().includes(f.trackingNo.trim().toLowerCase())) return false;
      if (f.receiver && !`${o.receiver.name} ${o.receiver.phone}`.toLowerCase().includes(f.receiver.trim().toLowerCase())) return false;
      const od = dateOnly(o.orderTime);
      if (f.startDate && od < f.startDate) return false;
      if (f.endDate && od > f.endDate) return false;
      return true;
    });
  }
  function voucherStatusTag(o) {
    if (!o.oldTt) return '<span class="voucher-dash">—</span>';
    const map = { PENDING_AUDIT: ['待审核', 'warning'], APPROVED: ['已通过', 'success'], REJECTED: ['已驳回', 'danger'] };
    const [label, type] = map[o.oldTt.voucherStatus] || ['—', 'info'];
    return tag(label, type);
  }
  function ttMoney(o, n) { return '$' + num(n); }
  function autoReceiveInfo(o) {
    const dl = dateOnly(o.autoConfirmDeadline);
    const left = Math.max(0, daysBetween(today(), dl));
    const pending = !!pendingRefundOf(o.orderNo);
    return { left, pending, frozen: !!o.autoConfirmFrozenByCS };
  }
  function sellerOpsHtml(o) {
    const detail = `<button class="link-btn" data-action="p05-detail" data-order="${o.orderNo}">查看详情</button>`;
    if (o.payType === 'TT') {
      if (o.status === 'WAIT_PAY') return `<div class="order-ops">${detail}<button class="link-btn" data-action="p05-tt-action" data-order="${o.orderNo}" data-text="输入运费">输入运费</button><button class="link-btn" data-action="p05-tt-action" data-order="${o.orderNo}" data-text="运费异议">运费异议</button><button class="link-btn" data-action="p05-tt-action" data-order="${o.orderNo}" data-text="查看发票">查看发票</button></div>`;
      return `<div class="order-ops">${detail}<button class="link-btn" data-action="p05-tt-action" data-order="${o.orderNo}" data-text="输入运费">输入运费</button><button class="link-btn" data-action="p05-tt-action" data-order="${o.orderNo}" data-text="运费异议">运费异议</button><button class="link-btn" data-action="p05-tt-action" data-order="${o.orderNo}" data-text="查看发票">查看发票</button></div>`;
    }
    if (o.status === 'WAIT_SHIP') return `<div class="order-ops">${detail}<button class="link-btn" data-action="p05-ship" data-order="${o.orderNo}">发货</button><button class="link-btn danger" data-action="p05-reject" data-order="${o.orderNo}">拒单取消</button></div>`;
    if (o.status === 'WAIT_RECEIVE') {
      const pending = pendingRefundOf(o.orderNo);
      return `<div class="order-ops">${detail}<button class="link-btn" data-action="p05-view-logistics" data-order="${o.orderNo}">查看物流</button><button class="link-btn ${pending ? '' : ''}" data-action="p05-aftersale" data-order="${o.orderNo}">售后审核${pending ? ' <span class="badge blue" style="min-width:15px;height:15px;font-size:10px;">1</span>' : ''}</button></div>`;
    }
    if (o.status === 'COMPLETED') {
      const pending = pendingRefundOf(o.orderNo);
      return `<div class="order-ops">${detail}<button class="link-btn" data-action="p05-view-bill" data-order="${o.orderNo}">查看信用账单</button><button class="link-btn" data-action="p05-aftersale" data-order="${o.orderNo}">售后审核${pending ? ' <span class="badge blue" style="min-width:15px;height:15px;font-size:10px;">1</span>' : ''}</button></div>`;
    }
    return `<div class="order-ops">${detail}</div>`;
  }
  function sellerOrderRow(o) {
    const g = o.goods[0] || {};
    const totalQty = o.goods.reduce((s, x) => s + (x.qty || 1), 0);
    const isCredit = o.payType === 'CREDIT';
    const statusLabel = ORDER_STATUS_LABEL[o.status] || o.status;
    let statusHtml = tag(statusLabel, o.status === 'COMPLETED' ? 'success' : o.status === 'CANCELLED' ? 'info' : o.status === 'WAIT_PAY' ? 'warning' : 'primary');
    if (isCredit && o.status === 'WAIT_RECEIVE') {
      const ar = autoReceiveInfo(o); const extra = ar.pending ? ' · 售后处理中，已暂停自动收货' : ar.frozen ? ' · 客服已介入冻结自动收货' : '';
      statusHtml = `<div class="flex-center gap-4 wrap">${tag('待收货', 'primary')}<span class="countdown ${ar.pending || ar.frozen ? 'paused' : ''}">${icon('clock', 'icon-sm')}剩${ar.left}天自动收货</span></div>${extra ? `<div class="row-note warn">${extra.replace(' · ', '')}</div>` : ''}`;
    }
    if (isCredit && o.status === 'COMPLETED' && !o.arBillNo) statusHtml += `<div class="row-note warn">账单生成中</div>`;
    if (o.status === 'CANCELLED') statusHtml += `<div class="row-note">${esc(o.cancelReason || '已取消')}</div>`;
    const payHtml = isCredit
      ? `<div class="pay-cell"><span class="tag tag-primary">信用下单</span><div class="pc-sub blue">收货后${o.paymentTermDaysSnapshot}天</div></div>`
      : `<div class="pay-cell"><span class="tag tt-tag">对公转账</span><div class="pc-sub">T/T 预付</div></div>`;
    const voucherHtml = isCredit ? '<span class="voucher-dash">—</span>' : `<button class="link-btn" data-action="p05-tt-action" data-order="${o.orderNo}" data-text="查看付款凭证">查看凭证</button>`;
    const amount = isCredit ? money(o.totalAmount) : ttMoney(o, o.totalAmount);
    return `<tr>
      <td><div class="order-no">${o.orderNo}</div><div class="order-time">${esc(o.orderTime)}</div></td>
      <td><span class="thumb ${g.thumb || 'thumb-gift'}">${g.thumbChar || '货'}</span></td>
      <td><div class="order-goods-cell"><div><div class="og-name" title="${esc(g.name)}${o.goods.length > 1 ? ` 等 ${o.goods.length} 种商品` : ''}">${esc(g.name)}${o.goods.length > 1 ? ` ${tag(`等 ${o.goods.length} 种商品`, 'info')}` : ''}</div><div class="og-spec">${esc(g.spec || '')}</div></div></div></td>
      <td class="num">${totalQty}</td>
      <td class="num">${isCredit ? money(g.unitPrice) : ttMoney(o, g.unitPrice)}</td>
      <td>${isCredit ? '人民币(¥)' : '美元($)'}</td>
      <td class="num"><div class="cell-main">${amount}</div><div class="cell-sub">实付 ${amount}</div></td>
      <td>${payHtml}</td>
      <td>${isCredit ? '<span class="voucher-dash" title="信用订单不复用旧 T/T 付款凭证字段">—</span>' : `<div>${voucherHtml}</div><div class="mt-4">${voucherStatusTag(o)}</div>`}</td>
      <td><div>${esc(o.receiver.name)}</div><div class="cell-sub">${esc(o.receiver.phone)}</div></td>
      <td>${isCredit ? '<span class="muted">—</span><div class="cell-sub">信用账期</div>' : `<div>${esc(o.priceTerm)}</div><div class="cell-sub">${esc(o.paymentTerm)}</div>`}</td>
      <td>${statusHtml}</td>
      <td>${sellerOpsHtml(o)}</td>
    </tr>`;
  }
  App.views.p05 = function () {
    const f = App.ui.p05, counts = orderTabCounts(), rows = filteredSellerOrders();
    const tabHtml = ORDER_TABS.map(t => `<button class="status-tab ${f.tab === t.key ? 'active' : ''}" data-action="p05-tab" data-tab="${t.key}">${t.label}(${counts[t.key] || 0})</button>`).join('');
    const content = `<div class="wb-card">
      <div class="order-filter-grid">
        <div class="filter-item"><label>支付方式：</label><select class="select" id="p05-payType" data-change="p05-filter"><option value="all" ${f.payType === 'all' ? 'selected' : ''}>全部</option><option value="alipay" ${f.payType === 'alipay' ? 'selected' : ''}>支付宝支付</option><option value="wechat" ${f.payType === 'wechat' ? 'selected' : ''}>微信支付</option><option value="offline" ${f.payType === 'offline' ? 'selected' : ''}>线下支付</option><option value="tt" ${f.payType === 'tt' ? 'selected' : ''}>对公转账（旧 T/T）</option><option value="credit" ${f.payType === 'credit' ? 'selected' : ''}>信用额度支付</option></select></div>
        <div class="filter-item"><label>凭证审核状态：</label><select class="select" id="p05-voucherStatus" data-change="p05-filter"><option value="all" ${f.voucherStatus === 'all' ? 'selected' : ''}>全部</option><option value="pending" ${f.voucherStatus === 'pending' ? 'selected' : ''}>待审核</option><option value="approved" ${f.voucherStatus === 'approved' ? 'selected' : ''}>已通过</option><option value="rejected" ${f.voucherStatus === 'rejected' ? 'selected' : ''}>已驳回</option></select></div>
        <div class="filter-item"><label>订单编号：</label><input class="input input-order" id="p05-orderNo" placeholder="请输入订单编号" value="${esc(f.orderNo)}" data-enter="p05-search"></div>
      </div>
      <div class="order-filter-grid">
        <div class="filter-item"><label>物流单号：</label><input class="input" id="p05-trackingNo" placeholder="请输入物流单号" value="${esc(f.trackingNo)}" data-enter="p05-search" style="width:168px;"></div>
        <div class="filter-item"><label>收件人信息：</label><input class="input" id="p05-receiver" placeholder="请输入收件人姓名或联系方式" value="${esc(f.receiver)}" data-enter="p05-search" style="width:198px;"></div>
        <div class="filter-item"><label>选择日期：</label><input type="date" class="input input-date" id="p05-startDate" value="${esc(f.startDate)}" data-enter="p05-search"><span class="sep">至</span><input type="date" class="input input-date" id="p05-endDate" value="${esc(f.endDate)}" data-enter="p05-search"></div>
        <div class="filter-actions"><button class="btn btn-primary btn-sm" data-action="p05-search">搜索</button><button class="btn btn-sm" data-action="p05-reset">重置</button><button class="btn btn-primary btn-sm" data-action="p05-export">${icon('download', 'icon-sm')}导出</button></div>
      </div>
      <div class="toolbar">
        <div class="status-tabs">${tabHtml}</div>
      </div>
      <div class="table-wrap">
        <table class="el-table order-table">
          <colgroup><col style="width:118px"><col style="width:48px"><col style="width:138px"><col style="width:44px"><col style="width:84px"><col style="width:74px"><col style="width:98px"><col style="width:92px"><col style="width:90px"><col style="width:94px"><col style="width:96px"><col style="width:114px"><col style="width:88px"></colgroup>
          <thead><tr><th>订单编号</th><th>图片</th><th>商品</th><th class="num">数量</th><th class="num">商品单价</th><th>交易币种</th><th class="num">订单金额 / 实付金额</th><th>支付方式</th><th>付款凭证 / 审核状态</th><th>收件人信息</th><th>价格 / 付款条款</th><th>状态 / 倒计时</th><th>操作</th></tr></thead>
          <tbody>${rows.map(sellerOrderRow).join('') || `<tr><td colspan="13">${emptyState('暂无符合条件的订单')}</td></tr>`}</tbody>
        </table>
      </div>
      <div class="list-footer"><span>共 ${rows.length} 条订单</span></div>
    </div>`;
    return App.wbShell('p05', content);
  };
  function collectP05() {
    const f = App.ui.p05, get = id => { const el = App.$('#' + id); return el ? el.value : ''; };
    f.payType = get('p05-payType') || f.payType; f.voucherStatus = get('p05-voucherStatus') || f.voucherStatus;
    f.orderNo = get('p05-orderNo'); f.trackingNo = get('p05-trackingNo'); f.receiver = get('p05-receiver'); f.startDate = get('p05-startDate'); f.endDate = get('p05-endDate');
  }
  App.actions['p05-tab'] = (d) => { App.ui.p05.tab = d.tab; App.refresh(); };
  App.actions['p05-filter'] = () => { collectP05(); App.refresh(); };
  App.actions['p05-search'] = () => { collectP05(); App.refresh(); };
  App.actions['p05-reset'] = () => { App.ui.p05 = { tab: 'all', payType: 'all', voucherStatus: 'all', orderNo: '', trackingNo: '', receiver: '', startDate: '', endDate: '' }; App.refresh(); };
  App.actions['p05-export'] = () => {
    const rows = filteredSellerOrders();
    App.downloadCSV('商家订单列表_20270205.csv', ['订单编号', '下单时间', '买家', '商品', '数量', '交易币种', '订单金额', '支付方式', '付款凭证', '凭证审核状态', '订单状态', '关联信用账单', '物流单号'],
      rows.map(o => [o.orderNo, o.orderTime, App.buyerDisplayName(o.buyerId), (o.goods[0] || {}).name || '', (o.goods[0] || {}).qty || 1, o.currency, o.totalAmount, o.payType === 'CREDIT' ? '信用下单' : '对公转账', o.payType === 'CREDIT' ? '—' : (o.oldTt ? o.oldTt.voucherNo : '—'), o.payType === 'CREDIT' ? '—' : (o.oldTt ? o.oldTt.voucherStatus : '—'), ORDER_STATUS_LABEL[o.status], o.arBillNo || '—', o.logistics ? o.logistics.trackingNo : '—']));
  };
  App.actions['p05-detail'] = (d) => App.navigate('orderDetail', { side: 'seller', orderNo: d.order });
  App.actions['p05-ship'] = (d) => App.modals.ship({ orderNo: d.order });
  App.actions['p05-reject'] = (d) => App.modals.m04({ orderNo: d.order });
  App.actions['p05-view-logistics'] = (d) => App.modals.logistics({ orderNo: d.order });
  App.actions['p05-view-bill'] = (d) => {
    const o = App.order(d.order); if (!o) return;
    if (!o.arBillNo) { App.toast('账单生成中，请稍后刷新', 'warning', 2800); return; }
    App.modals.d02({ billNo: o.arBillNo, role: 'seller' });
  };
  App.actions['p05-aftersale'] = (d) => {
    const r = pendingRefundOf(d.order);
    if (r) { App.modals.m05({ refundNo: r.refundNo }); return; }
    const hist = DB.REFUNDS.filter(x => x.orderNo === d.order).slice().sort((a, b) => String(b.applyTime).localeCompare(String(a.applyTime)))[0];
    if (hist) { App.modals.refundDetail({ refundNo: hist.refundNo }); return; }
    App.toast('该订单暂无售后记录', 'info', 2200);
  };
  App.actions['p05-tt-action'] = (d) => App.toast(`「${d.text}」仅适用于旧 T/T 外贸订单，信用订单不支持该操作`, 'info', 3000);

  /* ============================================================
     P06 · 分销中心 -> 信用应收与核销
     ============================================================ */
  const VOUCHER_STATUS_META = {
    PENDING_AUDIT: { label: '待审核', type: 'primary' }, APPROVED: { label: '已通过', type: 'success' },
    REJECTED: { label: '已驳回', type: 'danger' }, CLOSED_BY_MANUAL_VERIFY: { label: '已由主动核销关闭', type: 'info' }
  };
  App.VOUCHER_STATUS_META = VOUCHER_STATUS_META;
  function latestFailedRecord(b) { const recs = b.records || []; for (let i = recs.length - 1; i >= 0; i--) if (recs[i].syncStatus === 'SYNC_FAILED') return recs[i]; return null; }
  App.latestFailedRecord = latestFailedRecord;
  function sellerBills() { return DB.BILLS.filter(b => b.supplierId === 'yutai'); }
  function sellerVouchers() { return DB.VOUCHERS.filter(v => v.supplierId === 'yutai'); }
  function filteredSellerBills() {
    const f = App.ui.p06;
    return sellerBills().filter(b => {
      if (f.buyer !== 'all' && b.buyerId !== f.buyer) return false;
      if (f.billNo && !(`${b.billNo} ${b.orderNo}`.toLowerCase().includes(f.billNo.trim().toLowerCase()))) return false;
      if (f.status !== 'all' && b.billStatus !== f.status) return false;
      if (f.overdue === 'overdue' && !b.isOverdue) return false;
      if (f.overdue === 'not_overdue' && b.isOverdue) return false;
      return true;
    });
  }
  App.views.p06 = function () {
    const f = App.ui.p06, bills = sellerBills();
    const receivable = round2(bills.reduce((s, b) => s + b.unpaidAmount, 0));
    const overdue = round2(bills.filter(b => b.isOverdue).reduce((s, b) => s + b.unpaidAmount, 0));
    const overdueCount = bills.filter(b => b.isOverdue && b.unpaidAmount > 0).length;
    const monthVerified = round2(bills.reduce((s, b) => s + (b.records || []).filter(r => String(r.receiveDate || '').startsWith('2027-02')).reduce((ss, r) => ss + r.amount, 0), 0));
    const overflowCount = bills.filter(b => b.overflowAmount > 0).length;
    const pendingVouchers = sellerVouchers().filter(v => v.auditStatus === 'PENDING_AUDIT').length;
    const metrics = `<div class="stat-grid">
      <div class="stat-card blue"><div class="s-label">应收未结清总额 ${icon('info', 'icon-sm')}</div><div class="s-value">${money(receivable)}</div><div class="s-sub">全部未结清账单当前未还余额合计</div></div>
      <div class="stat-card red"><div class="s-label">已逾期总额 ${icon('info', 'icon-sm')}</div><div class="s-value">${money(overdue)}</div><div class="s-sub">${overdueCount} 笔账单已逾期 · 每日 00:05 扫描</div></div>
      <div class="stat-card"><div class="s-label">本月已核销回款 ${icon('info', 'icon-sm')}</div><div class="s-value">${money(monthVerified)}</div><div class="s-sub">2027-02 财务核销入账金额（以核销为准）</div></div>
      <div class="stat-card orange"><div class="s-label">溢收待线下退款笔数 ${icon('info', 'icon-sm')}</div><div class="s-value">${overflowCount}<small>笔</small></div><div class="s-sub">核销后退款超出未还余额部分，不释放信用</div></div>
    </div>`;
    const tabs = `<div class="sub-tabs" style="margin-bottom:14px;">
      <button class="stab ${f.tab === 'bills' ? 'active' : ''}" data-action="p06-tab" data-tab="bills">应收账单列表</button>
      <button class="stab ${f.tab === 'vouchers' ? 'active' : ''}" data-action="p06-tab" data-tab="vouchers">买家还款凭证审核 ${pendingVouchers > 0 ? `<span class="badge">${pendingVouchers}</span>` : ''}</button>
    </div>`;
    let bodyHtml = '';
    if (f.tab === 'bills') {
      const rows = filteredSellerBills();
      const selected = f.selectedBills.filter(no => { const b = App.bill(no); return b && b.unpaidAmount > 0; });
      const selBuyers = new Set(selected.map(no => App.bill(no).buyerId));
      const selectedBuyer = selBuyers.size ? Array.from(selBuyers)[0] : null;
      const selTotal = round2(selected.reduce((s, no) => s + App.bill(no).unpaidAmount, 0));
      f.selectedBills = selected;
      const canManual = selected.length > 0;
      const trs = rows.map(b => {
        const canSelect = b.unpaidAmount > 0;
        const cross = selectedBuyer && b.buyerId !== selectedBuyer;
        const checked = selected.includes(b.billNo);
        const disabled = !canSelect || (cross && !checked);
        const tip = !canSelect ? '该账单已无未还余额，无需核销' : cross ? '仅支持勾选同一分销商的账单合并核销；请先取消已选分销商' : '';
        const failed = latestFailedRecord(b);
        let syncHtml = `<span class="sync-ok">${icon('check', 'icon-sm')}已同步</span>`;
        if (failed) syncHtml = `<button class="sync-fail-btn" data-action="p06-resync" data-bill="${b.billNo}" title="本地核销已入账，同步释放额度超时；点击重新推送释放额度">${icon('refresh', 'icon-sm')}重新推送释放额度</button>`;
        const statusCell = `<div>${App.billStatusTag(b)}</div>${b.syncStatus === 'SYNC_FAILED' ? `<div class="row-refund-note">信用释放待重推</div>` : ''}`;
        return `<tr class="${checked ? 'is-selected' : ''} ${b.overflowAmount > 0 ? 'row-highlight' : ''}">
          <td class="center"><span class="ck-wrap"><input type="checkbox" class="table-check" data-change="p06-select-bill" data-bill="${b.billNo}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} title="${esc(tip)}" aria-label="选择账单"></span></td>
          <td><div class="bill-no">${b.billNo}</div>${b.overflowAmount > 0 ? `<div class="row-refund-note">溢收待退 ${money(b.overflowAmount)}</div>` : ''}</td>
          <td><div class="order-ref">${b.orderNo}</div></td>
          <td>${esc(App.buyerDisplayName(b.buyerId))}</td>
          <td class="num">${money(b.originBillAmount)}</td>
          <td class="num ${b.refundDeductAmount > 0 ? 'text-orange' : ''}">${b.refundDeductAmount > 0 ? '-' + money(b.refundDeductAmount) : money(0)}</td>
          <td class="num">${money(b.payableAmount)}</td>
          <td class="num">${money(b.paidAmount)}</td>
          <td class="num"><span class="amount-orange">${money(b.unpaidAmount)}</span></td>
          <td class="num">${b.overflowAmount > 0 ? `<span class="amount-orange">${money(b.overflowAmount)}</span>` : `<span class="muted">${money(0)}</span>`}</td>
          <td><div class="nowrap">${b.dueDate}</div><div class="mt-4">${App.billOverdueTag(b)}</div></td>
          <td>${App.billStatusTag(b)}</td>
          <td>${syncHtml}</td>
          <td><button class="link-btn" data-action="p06-view-bill" data-bill="${b.billNo}">查看详情</button></td>
        </tr>`;
      }).join('');
      bodyHtml = `
        <div class="filter-bar" style="margin-bottom:10px;">
          <div class="filter-item"><label>分销商</label><select class="select" id="p06-buyer" data-change="p06-filter"><option value="all" ${f.buyer === 'all' ? 'selected' : ''}>全部</option><option value="zhangsan" ${f.buyer === 'zhangsan' ? 'selected' : ''}>张三（河北诚达商贸）</option><option value="lisi" ${f.buyer === 'lisi' ? 'selected' : ''}>李四商贸有限公司</option></select></div>
          <div class="filter-item"><label>账单号/订单号</label><input class="input input-wide" id="p06-billNo" placeholder="请输入账单号/订单号" value="${esc(f.billNo)}" data-enter="p06-search"></div>
          <div class="filter-item"><label>状态</label><select class="select" id="p06-status" data-change="p06-filter"><option value="all" ${f.status === 'all' ? 'selected' : ''}>全部</option><option value="UNPAID" ${f.status === 'UNPAID' ? 'selected' : ''}>未还</option><option value="PARTIALLY_PAID" ${f.status === 'PARTIALLY_PAID' ? 'selected' : ''}>部分已还</option><option value="PAID" ${f.status === 'PAID' ? 'selected' : ''}>已结清</option><option value="CANCELLED_BY_REFUND" ${f.status === 'CANCELLED_BY_REFUND' ? 'selected' : ''}>售后全退作废</option></select></div>
          <div class="filter-item"><label>是否逾期</label><select class="select" id="p06-overdue" data-change="p06-filter"><option value="all" ${f.overdue === 'all' ? 'selected' : ''}>全部</option><option value="overdue" ${f.overdue === 'overdue' ? 'selected' : ''}>已逾期</option><option value="not_overdue" ${f.overdue === 'not_overdue' ? 'selected' : ''}>未逾期</option></select></div>
          <div class="filter-actions"><button class="btn btn-primary btn-sm" data-action="p06-search">${icon('search', 'icon-sm')}搜索</button><button class="btn btn-sm" data-action="p06-reset">重置</button></div>
        </div>
        <div class="ar-toolbar">
          <div class="flex-center gap-8 wrap">
            <button class="btn btn-primary btn-sm" data-action="p06-manual-verify" ${canManual ? '' : 'disabled'} title="${canManual ? '对所选账单主动登记收款并核销' : '请先勾选同一分销商的未结清账单'}">主动登记收款核销${selected.length ? `（${selected.length}）` : ''}</button>
            <span class="ar-selection-hint">${selected.length ? `已选 ${selected.length} 张 · 未还合计 <b class="num" style="color:#303133;">${money(selTotal)}</b>${selectedBuyer ? ` · ${esc(App.buyerDisplayName(selectedBuyer))}` : ''}` : '勾选同一分销商 1~N 张未结清账单后激活；跨分销商勾选自动置灰'}</span>
          </div>
          <span class="ar-selection-hint">${icon('info', 'icon-sm')}支持全额或分次核销</span>
        </div>
        <div class="table-wrap">
          <table class="el-table ar-table">
            <colgroup><col style="width:34px"><col style="width:132px"><col style="width:100px"><col style="width:88px"><col style="width:72px"><col style="width:72px"><col style="width:74px"><col style="width:66px"><col style="width:78px"><col style="width:72px"><col style="width:94px"><col style="width:64px"><col style="width:128px"><col style="width:64px"></colgroup>
            <thead><tr><th class="center" style="width:38px;"></th><th>账单号</th><th>关联订单号</th><th>分销商</th><th class="num">初始应收</th><th class="num">售后扣减</th><th class="num">当前应付</th><th class="num">已核销</th><th class="num">未还余额</th><th class="num">溢收待退</th><th>到期日/逾期状态</th><th>账单状态</th><th>同步状态</th><th>操作</th></tr></thead>
            <tbody>${trs || `<tr><td colspan="14">${emptyState('暂无符合条件的应收账单')}</td></tr>`}</tbody>
          </table>
        </div>
        <div class="list-footer"><span>共 ${rows.length} 张应收账单</span></div>`;
    } else {
      const vouchers = sellerVouchers().filter(v => f.voucherStatus === 'all' || v.auditStatus === f.voucherStatus).slice().sort((a, b) => (a.auditStatus === 'PENDING_AUDIT' ? -1 : 1) - (b.auditStatus === 'PENDING_AUDIT' ? -1 : 1));
      const vtrs = vouchers.map(v => {
        const meta = VOUCHER_STATUS_META[v.auditStatus] || { label: v.auditStatus, type: 'info' };
        const pending = v.auditStatus === 'PENDING_AUDIT';
        const billNos = v.allocations.map(a => a.billNo);
        const latestCompare = v.allocations.map(a => { const b = App.bill(a.billNo); return { billNo: a.billNo, apply: a.applyAmount, unpaid: b ? b.unpaidAmount : 0 }; });
        const less = latestCompare.some(x => x.unpaid < x.apply);
        return `<tr class="${pending ? 'row-highlight' : ''}">
          <td><div class="bill-no">${v.voucherNo}</div><div class="sub-line">提交：${esc(v.submitTime)}</div></td>
          <td>${esc(App.buyerDisplayName(v.buyerId))}</td>
          <td class="center">${v.allocations.length} 张<div class="sub-line">${billNos.map(esc).join('<br>')}</div></td>
          <td class="num"><b class="num">${money(v.voucherAmount)}</b>${pending && less ? '<div class="row-refund-note">最新未还余额已变动</div>' : ''}</td>
          <td>${v.payDate}</td>
          <td class="nowrap">${esc(v.bankRefNo)}</td>
          <td><button class="receipt-thumb" data-action="p06-view-receipt" data-voucher="${v.voucherNo}" title="点击查看回单大图"><span>银行回单</span><span class="rt-line"></span><span>${v.images} 张</span></button></td>
          <td>${tag(meta.label, meta.type)}${v.auditStatus === 'APPROVED' ? `<div class="sub-line">实核 ${money(v.verifiedTotalAmount || 0)}</div>` : ''}${v.auditStatus === 'REJECTED' ? `<div class="sub-line" title="${esc(v.rejectReason)}">${esc((v.rejectReason || '').slice(0, 12))}${(v.rejectReason || '').length > 12 ? '…' : ''}</div>` : ''}</td>
          <td class="ops">${pending ? `<button class="link-btn" data-action="p06-audit-voucher" data-voucher="${v.voucherNo}">审核核销</button><button class="link-btn danger" data-action="p06-reject-voucher" data-voucher="${v.voucherNo}">驳回</button>` : `<button class="link-btn" data-action="p06-view-receipt" data-voucher="${v.voucherNo}">查看回单</button>`}</td>
        </tr>`;
      }).join('');
      bodyHtml = `
        <div class="filter-bar" style="margin-bottom:10px;">
          <div class="filter-item"><label>凭证状态</label><select class="select" id="p06-voucherStatus" data-change="p06-voucher-filter"><option value="all" ${f.voucherStatus === 'all' ? 'selected' : ''}>全部</option><option value="PENDING_AUDIT" ${f.voucherStatus === 'PENDING_AUDIT' ? 'selected' : ''}>待审核</option><option value="APPROVED" ${f.voucherStatus === 'APPROVED' ? 'selected' : ''}>已通过</option><option value="REJECTED" ${f.voucherStatus === 'REJECTED' ? 'selected' : ''}>已驳回</option><option value="CLOSED_BY_MANUAL_VERIFY" ${f.voucherStatus === 'CLOSED_BY_MANUAL_VERIFY' ? 'selected' : ''}>已由主动核销关闭</option></select></div>
        </div>
        <div class="table-wrap">
          <table class="el-table voucher-table">
            <thead><tr><th>凭证号</th><th>分销商</th><th class="center">合并账单数</th><th class="num">申报打款金额</th><th>打款日期</th><th>银行流水号</th><th>回单缩略图</th><th>状态</th><th>操作</th></tr></thead>
            <tbody>${vtrs || `<tr><td colspan="9">${emptyState('暂无符合条件的还款凭证')}</td></tr>`}</tbody>
          </table>
        </div>
        <div class="list-footer"><span>共 ${vouchers.length} 张凭证</span></div>`;
    }
    const content = `<div class="wb-card">
      <div class="flex-between mb-12 gap-12 wrap">
        <div><h2 style="font-size:17px;font-weight:600;display:flex;align-items:center;gap:8px;">${icon('order')}信用应收与核销<span class="text-sm muted" style="font-weight:400;">分销商信用账单对账、回单审核与收款核销</span></h2></div>
      </div>
      ${metrics}${tabs}${bodyHtml}
    </div>`;
    return App.wbShell('p06', content);
  };
  function collectP06() {
    const f = App.ui.p06, get = id => { const el = App.$('#' + id); return el ? el.value : null; };
    if (get('p06-buyer') != null) f.buyer = get('p06-buyer');
    if (get('p06-billNo') != null) f.billNo = get('p06-billNo');
    if (get('p06-status') != null) f.status = get('p06-status');
    if (get('p06-overdue') != null) f.overdue = get('p06-overdue');
  }
  App.actions['p06-tab'] = (d) => { App.ui.p06.tab = d.tab; App.refresh(); };
  App.actions['p06-filter'] = () => { collectP06(); App.ui.p06.selectedBills = []; App.refresh(); };
  App.actions['p06-search'] = () => { collectP06(); App.refresh(); };
  App.actions['p06-reset'] = () => { App.ui.p06 = { tab: App.ui.p06.tab, buyer: 'all', billNo: '', status: 'all', overdue: 'all', selectedBills: [], voucherNo: '', voucherStatus: 'all' }; App.refresh(); };
  App.actions['p06-voucher-filter'] = (d, el) => { App.ui.p06.voucherStatus = el.value; App.refresh(); };
  App.actions['p06-select-bill'] = (d, el) => {
    const f = App.ui.p06; const b = App.bill(d.bill); if (!b) return;
    if (el.checked) {
      const sel = f.selectedBills.map(App.bill).filter(Boolean);
      if (sel.length && sel[0].buyerId !== b.buyerId) { el.checked = false; App.toast('仅支持勾选同一分销商的账单合并核销', 'warning', 2400); return; }
      if (!f.selectedBills.includes(d.bill)) f.selectedBills.push(d.bill);
    } else f.selectedBills = f.selectedBills.filter(n => n !== d.bill);
    App.refresh();
  };
  App.actions['p06-manual-verify'] = () => {
    const f = App.ui.p06; const sel = f.selectedBills.map(App.bill).filter(b => b && b.unpaidAmount > 0);
    if (!sel.length) { App.toast('请先勾选同一分销商的未结清账单', 'warning'); return; }
    App.modals.m06({ mode: 'manual', billNos: sel.map(b => b.billNo) });
  };
  App.actions['p06-view-bill'] = (d) => App.modals.d02({ billNo: d.bill, role: 'seller' });
  App.actions['p06-resync'] = (d) => {
    const b = App.bill(d.bill); if (!b) return;
    const rec = latestFailedRecord(b); if (!rec) return;
    const acc = App.accountBy(b.supplierId, b.buyerId); const before = acc.usedCredit;
    const after = App.addLedger(acc, 'REPAY_VERIFY_RELEASE', rec.verifyNo, b.billNo, before, -rec.amount, '系统（财务重推释放联动）');
    const actual = round2(before - after);
    acc.usedCredit = after; acc.updatedAt = App.simNow();
    rec.syncStatus = 'SYNC_SUCCESS';
    b.syncStatus = (b.records || []).some(r => r.syncStatus === 'SYNC_FAILED') ? 'SYNC_FAILED' : 'SUCCESS';
    App.refresh();
    App.toast(`已按核销流水重新推送成功，释放「${App.buyerDisplayName(b.buyerId)}」信用额度 ${money(actual)}`, 'success', 3200);
  };
  App.actions['p06-audit-voucher'] = (d) => App.modals.m06({ mode: 'audit', voucherNo: d.voucher });
  App.actions['p06-reject-voucher'] = (d) => App.modals.rejectVoucher({ type: 'ar', voucherNo: d.voucher });
  App.actions['p06-view-receipt'] = (d) => { const v = App.voucher(d.voucher); if (v) App.modals.receipt({ title: '买家还款回单预览', voucher: v, kind: 'ar' }); };

  /* ============================================================
     P07 · 店铺管理 -> 平台佣金账单
     ============================================================ */
  function sellerCommissionBills() { return DB.COMMISSION_BILLS.filter(b => b.supplierId === 'yutai'); }
  App.views.p07 = function () {
    const f = App.ui.p07; const tab = f.tab || 'bills';
    const bills = sellerCommissionBills();
    const frozen = App.isSupplierFrozen('yutai');
    const effOverdue = App.activeOverdueCommissionBills('yutai');
    const overdueUnpaid = round2(effOverdue.reduce((s, b) => s + b.unpaidAmount, 0));
    const pendingVouchers = DB.COMMISSION_VOUCHERS.filter(v => v.supplierId === 'yutai' && v.auditStatus === 'PENDING_AUDIT');
    const activeExt = App.commissionBillsWithActiveExtension().filter(b => b.supplierId === 'yutai');
    const totalUnpaid = round2(bills.reduce((s, b) => s + b.unpaidAmount, 0));
    const eligible = bills.filter(b => b.unpaidAmount > 0);
    const totalUnpaidBills = eligible.length;
    const selected = App.ui.p07.selectedBills.filter(no => { const b = App.commissionBill(no); return b && b.unpaidAmount > 0; });
    App.ui.p07.selectedBills = selected;
    const selectedTotal = round2(selected.reduce((s, no) => s + App.commissionBill(no).unpaidAmount, 0));
    let banners = '';
    if (frozen) banners += `<div class="alert alert-danger alert-strong mb-12">${icon('warning')}<div class="grow"><b>您有 ${effOverdue.length} 笔月结佣金账单已逾期（未缴 ${money(overdueUnpaid)}），店铺信用收单与「我的钱包」提现权限已冻结，请尽快完成线下对公打款并上传回单</b></div><div class="alert-actions"><button class="btn btn-danger btn-sm" data-action="p07-goto-wallet">查看我的钱包冻结态 &gt;</button></div></div>`;
    if (!frozen && activeExt.length) banners += `<div class="ext-banner">${icon('info', 'icon-sm')}<div>账单 <b>${activeExt[0].commissionBillNo}</b> 已获特批展期至 <b>${activeExt[0].extendDeadline}</b>，展期内已临时解除信用收单与「我的钱包」提现冻结；展期截止日次日 00:05 仍未结清将自动重新冻结（允许再次展期并追加审计日志）。</div></div>`;
    if (pendingVouchers.length) banners += `<div class="ext-banner">${icon('upload', 'icon-sm')}<div>您有 <b>${pendingVouchers.length}</b> 张佣金缴费回单正在等待平台财务审核，<b>审核核销前仍按未缴清处理，不豁免逾期冻结</b>。${pendingVouchers.map(v => v.voucherNo).join('、')}</div></div>`;
    const trs = bills.map(b => {
      const disp = App.commissionBillDisplay(b);
      const canSelect = b.unpaidAmount > 0;
      const checked = selected.includes(b.commissionBillNo);
      const canUpload = b.unpaidAmount > 0;
      return `<tr class="${checked ? 'is-selected' : ''} ${b.unpaidAmount <= 0 ? 'row-muted' : ''}">
        <td class="center"><input type="checkbox" class="table-check" data-change="p07-toggle-bill" data-bill="${b.commissionBillNo}" ${checked ? 'checked' : ''} ${canSelect ? '' : 'disabled'} title="${canSelect ? '勾选多月欠费账单可合并上传 1 张回单' : '该账单无需缴费或已结清，无需勾选'}" aria-label="选择佣金账单"></td>
        <td class="nowrap"><b>${b.billingMonth}</b></td>
        <td><div class="bill-no">${b.commissionBillNo}</div></td>
        <td class="num">${money(b.chargeTotal)}</td>
        <td class="num ${b.refundDeductTotal > 0 ? 'text-red' : ''}">${b.refundDeductTotal > 0 ? '-' + money(b.refundDeductTotal) : money(0)}</td>
        <td class="num">${b.carryOverAmount < 0 ? `<span class="text-orange">${money(b.carryOverAmount)}</span>` : money(0)}</td>
        <td class="num"><b>${money(b.payableAmount)}</b>${b.billStatus === 'NO_PAYMENT_NEEDED' ? `<div class="carry-note">净额 -${money(b.carryToNextMonth || 0)} 结转下月</div>` : ''}</td>
        <td class="num">${money(b.paidAmount)}</td>
        <td class="num"><span class="${b.unpaidAmount > 0 ? 'amount-orange' : 'muted'}">${money(b.unpaidAmount)}</span></td>
        <td class="nowrap"><div>出账日：${b.issueDate}</div><div class="cell-sub">缴费截止日：${b.dueDate}</div></td>
        <td>${tag(disp.label, disp.type)}${b.extendDeadline && b.unpaidAmount > 0 ? `<div class="cell-sub">截止 ${b.extendDeadline}</div>` : ''}</td>
        <td class="ops"><button class="link-btn" data-action="p07-detail" data-bill="${b.commissionBillNo}">查看明细</button><button class="link-btn" data-action="p07-export-bill" data-bill="${b.commissionBillNo}">导出CSV</button>${canUpload ? `<button class="link-btn" data-action="p07-upload" data-bill="${b.commissionBillNo}">上传缴费回单</button>` : ''}</td>
      </tr>`;
    }).join('');
    const vouchersAll = DB.COMMISSION_VOUCHERS.filter(v => v.supplierId === 'yutai').slice().sort((a, b) => String(b.submitTime).localeCompare(String(a.submitTime)));
    const rejectedCount = vouchersAll.filter(v => v.auditStatus === 'REJECTED').length;
    const tabsHtml = `<div class="sub-tabs" style="margin-bottom:14px;">
      <button class="stab ${tab === 'bills' ? 'active' : ''}" data-action="p07-tab" data-tab="bills">佣金账单</button>
      <button class="stab ${tab === 'vouchers' ? 'active' : ''}" data-action="p07-tab" data-tab="vouchers">缴费凭证记录${rejectedCount ? ` <span class="badge">${rejectedCount}</span>` : ''}</button>
    </div>`;
    let bodyHtml = '';
    if (tab === 'vouchers') {
      const voucherFilter = f.voucherFilter || 'all';
      const V_META = { PENDING_AUDIT: ['待审核', 'primary'], APPROVED: ['已通过', 'success'], REJECTED: ['已驳回', 'danger'], CLOSED_BY_MANUAL_VERIFY: ['已由主动核销关闭', 'info'] };
      const vs = vouchersAll.filter(v => voucherFilter === 'all' || v.auditStatus === voucherFilter);
      const vf = [['all', '全部'], ['PENDING_AUDIT', '待审核'], ['APPROVED', '已通过'], ['REJECTED', '已驳回'], ['CLOSED_BY_MANUAL_VERIFY', '已由主动核销关闭']].map(([k, label]) => `<button class="pill-tab ${voucherFilter === k ? 'active' : ''}" data-action="p07-voucher-filter" data-val="${k}">${label}</button>`).join('');
      const vtrs = vs.map(v => {
        const [label, type] = V_META[v.auditStatus] || [v.auditStatus, 'info'];
        const reason = v.auditStatus === 'REJECTED' ? `<span class="text-red">${esc(v.rejectReason || '—')}</span>` : v.diffReason ? `<span class="text-orange">${esc(v.diffReason)}</span>` : v.auditStatus === 'CLOSED_BY_MANUAL_VERIFY' ? '<span class="muted">已由平台财务主动核销关闭，对应账单无需重复上传</span>' : v.auditStatus === 'PENDING_AUDIT' ? '<span class="muted">等待平台财务审核；待审核回单不视同已缴清</span>' : '<span class="muted">—</span>';
        const reopenable = v.allocations.map(a => App.commissionBill(a.commissionBillNo)).filter(b => b && b.unpaidAmount > 0);
        let ops = `<button class="link-btn" data-action="p07-voucher-receipt" data-voucher="${v.voucherNo}">查看回单</button>`;
        if (v.auditStatus === 'REJECTED') ops += `<button class="link-btn ${reopenable.length ? '' : 'disabled'}" data-action="p07-reupload" data-voucher="${v.voucherNo}" ${reopenable.length ? '' : 'data-disabled-tip="原凭证关联账单已结清，无需重新上传"'}>重新上传</button>`;
        return `<tr>
          <td><div class="bill-no">${v.voucherNo}</div><div class="sub-line">提交 ${esc(v.submitTime)}</div></td>
          <td class="num"><b>${money(v.voucherAmount)}</b></td>
          <td class="num">${v.verifiedTotalAmount == null ? '<span class="muted">—</span>' : money(v.verifiedTotalAmount)}</td>
          <td class="nowrap">${v.payDate}</td>
          <td class="nowrap">${esc(v.bankRefNo)}</td>
          <td>${v.allocations.map(a => `${a.commissionBillNo}（${money(a.applyAmount)}）`).join('<br>')}</td>
          <td>${tag(label, type)}${v.receiveDate ? `<div class="sub-line">收款日 ${v.receiveDate}</div>` : ''}</td>
          <td style="max-width:240px;line-height:1.5;">${reason}</td>
          <td class="ops">${ops}</td>
        </tr>`;
      }).join('');
      bodyHtml = `<div class="flex-between mb-10 wrap gap-8"><div class="pill-tabs">${vf}</div><span class="text-sm muted">${icon('info', 'icon-sm')} 被驳回的缴费回单可核对原因后一键重新上传</span></div>
        <div class="table-wrap"><table class="el-table">
          <thead><tr><th>凭证号 / 提交时间</th><th class="num">申报金额</th><th class="num">实核金额</th><th>打款日期</th><th>银行流水号</th><th>关联账单</th><th>状态</th><th>差异说明 / 驳回原因</th><th>操作</th></tr></thead>
          <tbody>${vtrs || `<tr><td colspan="9">${emptyState('暂无符合条件的缴费凭证')}</td></tr>`}</tbody>
        </table></div>
        <div class="list-footer"><span>共 ${vs.length} 张缴费凭证</span></div>`;
    } else {
      bodyHtml = `<div class="comm-rule-strip">${icon('info', 'icon-sm')}运费不参与计佣，退运费不冲佣。</div>
      <div class="comm-toolbar">
        <div class="ct-summary"><span class="ct-sum-label">待缴佣金合计<span class="ct-sum-value">${money(totalUnpaid)}</span></span><span class="ct-sub">待缴账单 ${totalUnpaidBills} 笔${selected.length ? ` · 已选 ${selected.length} 笔（未缴合计 ${money(selectedTotal)}）` : ''}</span></div>
        <div class="ct-sub">${frozen ? `<span class="text-red">店铺当前处于佣金逾期冻结态</span>` : `<span class="text-green">当前未处于佣金逾期冻结态</span>`}</div>
      </div>
      <div class="table-wrap">
        <table class="el-table comm-table">
          <colgroup><col style="width:34px"><col style="width:68px"><col style="width:128px"><col style="width:78px"><col style="width:76px"><col style="width:76px"><col style="width:84px"><col style="width:66px"><col style="width:80px"><col style="width:126px"><col style="width:94px"><col style="width:96px"></colgroup>
          <thead><tr><th class="center" style="width:38px;"></th><th>账期月份</th><th>账单号</th><th class="num">正向计提</th><th class="num">退佣冲减</th><th class="num">上月结转</th><th class="num">本月应付</th><th class="num">已核销</th><th class="num">未缴余额</th><th>出账日 / 缴费截止日</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>${trs || `<tr><td colspan="12">${emptyState('暂无月结佣金账单')}</td></tr>`}</tbody>
        </table>
      </div>
      <div class="list-footer"><span>共 ${bills.length} 张月结佣金账单 · 每月 15 日为缴费截止日</span></div>`;
    }
    const content = `<div class="wb-card">
      <div class="flex-between mb-12 gap-12 wrap">
        <div><h2 style="font-size:17px;font-weight:600;display:flex;align-items:center;gap:8px;">${icon('doc')}平台佣金账单<span class="text-sm muted" style="font-weight:400;">按月出账 · 线下对公打款 · 平台财务核销</span></h2><div class="text-13 muted mt-4">供应商：${esc(DB.SUPPLIERS.yutai.name)} · 平台服务费 ${DB.SUPPLIERS.yutai.commissionRate}% · 按折后行商品实付额（不含运费）计提</div></div>
        <div class="flex-center gap-8"><button class="btn btn-sm" data-action="p07-bank">${icon('bank', 'icon-sm')}查看平台官方对公收款账户</button>${tab === 'bills' ? `<button class="btn btn-primary btn-sm" data-action="p07-merge-pay" ${selected.length ? '' : 'disabled'} title="${selected.length ? '合并上传所选账单的缴费回单' : '请先勾选至少 1 张未结清账单'}">${icon('upload', 'icon-sm')}合并上传缴费回单${selected.length ? `（${selected.length}）` : ''}</button>` : ''}</div>
      </div>
      ${tabsHtml}
      ${banners}
      ${bodyHtml}
    </div>`;
    return App.wbShell('p07', content);
  };
  App.actions['p07-toggle-bill'] = (d, el) => {
    const f = App.ui.p07;
    if (el.checked) { if (!f.selectedBills.includes(d.bill)) f.selectedBills.push(d.bill); }
    else f.selectedBills = f.selectedBills.filter(n => n !== d.bill);
    App.refresh();
  };
  App.actions['p07-tab'] = (d) => { App.ui.p07.tab = d.tab; App.refresh(); };
  App.actions['p07-voucher-filter'] = (d) => { App.ui.p07.voucherFilter = d.val; App.refresh(); };
  App.actions['p07-voucher-receipt'] = (d) => { const v = App.commissionVoucher(d.voucher); if (v) App.modals.receipt({ title: '佣金缴费回单预览', kind: 'com', voucher: v }); };
  App.actions['p07-reupload'] = (d) => {
    const v = App.commissionVoucher(d.voucher); if (!v) return;
    const reopen = v.allocations.map(a => App.commissionBill(a.commissionBillNo)).filter(b => b && b.unpaidAmount > 0);
    if (!reopen.length) { App.toast('原凭证关联账单已结清，无需重新上传', 'info'); return; }
    if (new Set(reopen.map(b => b.supplierId)).size > 1) { App.toast('原凭证账单归属异常，请重新选择账单', 'warning'); return; }
    App.modals.m07({ billNos: reopen.map(b => b.commissionBillNo), prefill: { voucherAmount: Math.min(v.voucherAmount, round2(reopen.reduce((s, b) => s + b.unpaidAmount, 0))), bankRefNo: v.bankRefNo, payDate: v.payDate }, reuploadFrom: v.voucherNo });
  };
  App.actions['p07-bank'] = () => App.modals.platformBank({ mode: 'info' });
  App.actions['p07-merge-pay'] = () => {
    const sel = App.ui.p07.selectedBills.filter(no => { const b = App.commissionBill(no); return b && b.unpaidAmount > 0; });
    if (!sel.length) { App.toast('请先勾选至少 1 张未结清账单', 'warning'); return; }
    App.modals.m07({ billNos: sel });
  };
  App.actions['p07-upload'] = (d) => App.modals.m07({ billNos: [d.bill] });
  App.actions['p07-detail'] = (d) => App.modals.d03({ billNo: d.bill, role: 'seller' });
  App.actions['p07-goto-wallet'] = () => App.navigate('p10');
  App.actions['p07-export-bill'] = (d) => {
    const rows = App.commissionBillDetails(d.bill);
    App.downloadCSV(`月结佣金明细_${d.bill}.csv`, ['明细编号', '账期月份', '明细类型', '来源单据号', '订单行ID', '折后行实付额/计费基数', '固化佣金比例', '佣金额', '归属账期月', '出账状态', '关联账单号', '时间'], rows.map(x => [x.detailNo, x.billingMonth, x.itemType, x.sourceDocNo, x.sourceLineId, x.baseAmount == null ? '' : x.baseAmount, x.commissionRate == null ? '' : (x.commissionRate + '%'), x.commissionAmount, x.billingMonth, x.billBindStatus, x.commissionBillNo || '—', x.createdAt]));
  };

  /* ============================================================
     存量占位页（工作台）
     ============================================================ */
  App.views.placeholder = function (params) {
    const title = params.title || '功能页面';
    const content = `<div class="wb-card placeholder-card"><div class="ph-icon">${icon('doc', 'icon-xl')}</div><h3>${esc(title)}</h3><p>该功能暂未纳入演示范围。</p><div class="mt-16"><button class="btn btn-default" data-action="nav" data-view="p03">返回「我的分销商」</button></div></div>`;
    return App.wbShell(params.menuKey || 'home', content);
  };
})();
