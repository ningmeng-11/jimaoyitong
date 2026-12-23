/* ============================================================
   views-admin.js：平台后台管理中心 P11–P14
   ============================================================ */
(function () {
  const App = window.App, DB = window.JMT_DATA;
  const { esc, money, num, icon, tag, emptyState, round2, today, dateOnly, addDays } = App;

  function rateText(r) { return Number(r || 0).toFixed(2) + '%'; }
  function isComFrozen(sup) { return !!(sup.creditReceiveFrozen || sup.withdrawFrozen); }
  function pendingRefundList() { return DB.REFUNDS.filter(r => ['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status)); }
  function overdueCreditBillsAll() { return DB.BILLS.filter(b => b.isOverdue && b.unpaidAmount > 0); }
  function overdueFrozenAccounts() { return DB.ACCOUNTS.filter(a => a.overdueFrozen && a.creditEnabled); }
  function pendingComVouchersAll() { return DB.COMMISSION_VOUCHERS.filter(v => v.auditStatus === 'PENDING_AUDIT'); }
  function frozenSuppliersAll() { return Object.values(DB.SUPPLIERS).filter(isComFrozen); }
  function activeExtBillsAll() { return App.commissionBillsWithActiveExtension(); }
  function adminHead(title, desc, actionsHtml) { return App.admPageHead(title, desc, actionsHtml || ''); }
  function readonlyTag(text) { return `<span class="adm-readonly-note">${icon('lock', 'icon-sm')}${text || '只读视图'}</span>`; }
  function exportBtn(action, extra = '') { return `<button class="btn btn-primary btn-sm" data-action="${action}" ${extra}>${icon('download', 'icon-sm')}导出</button>`; }

  /* ============================================================
     P11-A · 财务结算 -> 信用监控（只读）-> 分销商授信监控
     ============================================================ */
  function filteredAdminAccounts() {
    const f = App.ui.p11;
    return DB.ACCOUNTS.filter(a => {
      const st = App.creditStatusInfo(a);
      const sup = DB.SUPPLIERS[a.supplierId];
      const hasOverdue = a.overdueFrozen || DB.BILLS.some(b => b.supplierId === a.supplierId && b.buyerId === a.buyerId && b.isOverdue && b.unpaidAmount > 0);
      if (f.accSupplier !== 'all' && a.supplierId !== f.accSupplier) return false;
      if (f.accBuyer && !`${a.displayName} ${a.buyerName} ${a.buyerCompany} ${a.phone}`.toLowerCase().includes(f.accBuyer.trim().toLowerCase())) return false;
      if (f.accStatus !== 'all' && st.key !== f.accStatus) return false;
      if (f.accOverdue === 'yes' && !hasOverdue) return false;
      if (f.accOverdue === 'no' && hasOverdue) return false;
      return !!sup;
    });
  }
  App.views.adminCreditAccounts = function () {
    const f = App.ui.p11, rows = filteredAdminAccounts();
    const all = DB.ACCOUNTS;
    const totalLimit = round2(all.filter(a => a.creditEnabled).reduce((s, a) => s + a.creditLimit, 0));
    const totalUsed = round2(all.reduce((s, a) => s + a.usedCredit, 0));
    const totalAvail = round2(all.filter(a => a.creditEnabled).reduce((s, a) => s + Math.max(0, a.creditLimit - a.usedCredit), 0));
    const overAcc = all.filter(a => a.usedCredit > a.creditLimit && a.creditLimit > 0);
    const overdueAcc = overdueFrozenAccounts();
    const strip = `<div class="adm-stat-strip">
      <div class="adm-stat"><div class="as-label">授信账户数</div><div class="as-value">${all.length}<span style="font-size:12px;font-weight:500;color:#8C99A8;"> 户</span></div><div class="as-sub">覆盖 ${new Set(all.map(a => a.supplierId)).size} 家供应商 · 按店隔离</div></div>
      <div class="adm-stat"><div class="as-label">全平台授信总额度</div><div class="as-value">${money(totalLimit)}</div><div class="as-sub">已开启授信账户总额度合计</div></div>
      <div class="adm-stat"><div class="as-label">全平台已用额度</div><div class="as-value blue">${money(totalUsed)}</div><div class="as-sub">下单占用 − 合法出口释放</div></div>
      <div class="adm-stat"><div class="as-label">全平台可用额度</div><div class="as-value">${money(totalAvail)}</div><div class="as-sub">Σ MAX(0, 总额度 − 已用额度)</div></div>
      <div class="adm-stat"><div class="as-label">逾期冻结 / 超额账户</div><div class="as-value red">${overdueAcc.length} <span style="font-size:12px;font-weight:500;color:#C56A6A;">/ ${overAcc.length} 户超额</span></div><div class="as-sub">逾期冻结仅影响归属门店信用下单</div></div>
    </div>`;
    const trs = rows.map(a => {
      const st = App.creditStatusInfo(a); const sup = DB.SUPPLIERS[a.supplierId];
      const over = App.overAmountOf(a); const av = App.availableOf(a);
      const odCount = DB.BILLS.filter(b => b.supplierId === a.supplierId && b.buyerId === a.buyerId && b.isOverdue && b.unpaidAmount > 0).length;
      return `<tr>
        <td><div class="supplier-name">${esc(sup.name)}</div><div class="sub-line">store[commission_rate] = ${rateText(sup.commissionRate)}</div></td>
        <td><div class="supplier-name" style="font-weight:500;">${esc(a.displayName)}</div><div class="sub-line">${esc(a.username)} / ${esc(a.phone)}</div></td>
        <td>${esc(a.level)}<div class="sub-line">${a.discount < 1 ? (a.discount * 10) + ' 折' : '无折扣'}</div></td>
        <td>${tag(st.label, st.tagType, `title="${esc(st.reasons.join('；') || '授信正常')}"`)}</td>
        <td class="num">${a.creditEnabled ? money(a.creditLimit) : '<span class="muted">—</span>'}</td>
        <td class="num"><span class="${a.usedCredit > 0 ? 'amount-orange' : ''}">${money(a.usedCredit)}</span></td>
        <td class="num"><span class="${over > 0 ? 'amount-red' : 'amount-blue'}">${money(av)}</span>${over > 0 ? `<div class="sub-line" style="color:#E15252;">超额 ${money(over)}</div>` : ''}</td>
        <td class="nowrap">${a.creditEnabled ? `收货后${a.paymentTermDays}天` : '—'}</td>
        <td class="center">${odCount > 0 ? `<span class="amount-red">${odCount} 笔</span>` : '0'}</td>
        <td class="nowrap">${esc(a.updatedAt || '—')}</td>
        <td class="ops"><button class="link-btn" data-action="p11-acc-view" data-acc="${a.id}">查看流水</button></td>
      </tr>`;
    }).join('');
    const supOpts = `<option value="all" ${f.accSupplier === 'all' ? 'selected' : ''}>全部供应商</option>` + Object.values(DB.SUPPLIERS).map(s => `<option value="${s.id}" ${f.accSupplier === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
    const page = `${App.admCrumb(['财务结算', '信用监控（只读）', '分销商授信监控'])}
      ${adminHead('分销商授信监控', '全平台供应商独立授信规模、已用额度与逾期冻结监控。平台端仅只读查询与导出，<b>不提供调额、冻结、解绑等代改操作</b>，亦不与「用户管理 → 分销商管理」的「是否锁定」开关混用。', readonlyTag('纯只读 · 平台不代改授信'))}
      ${strip}
      <div class="adm-card">
        <div class="adm-filter-bar">
          <div class="filter-item"><label>供应商：</label><select class="select" id="p11-accSupplier" data-change="p11-acc-filter">${supOpts}</select></div>
          <div class="filter-item"><label>分销商：</label><input class="input input-wide" id="p11-accBuyer" placeholder="企业主体名 / 用户名 / 手机号" value="${esc(f.accBuyer)}" data-enter="p11-acc-search"></div>
          <div class="filter-item"><label>授信状态：</label><select class="select" id="p11-accStatus" data-change="p11-acc-filter"><option value="all" ${f.accStatus === 'all' ? 'selected' : ''}>全部</option><option value="unopened" ${f.accStatus === 'unopened' ? 'selected' : ''}>未开启</option><option value="normal" ${f.accStatus === 'normal' ? 'selected' : ''}>正常</option><option value="manual" ${f.accStatus === 'manual' ? 'selected' : ''}>手动冻结</option><option value="overdue" ${f.accStatus === 'overdue' ? 'selected' : ''}>逾期冻结</option><option value="frozen" ${f.accStatus === 'frozen' ? 'selected' : ''}>已冻结</option></select></div>
          <div class="filter-item"><label>是否逾期：</label><select class="select" id="p11-accOverdue" data-change="p11-acc-filter"><option value="all" ${f.accOverdue === 'all' ? 'selected' : ''}>全部</option><option value="yes" ${f.accOverdue === 'yes' ? 'selected' : ''}>有逾期</option><option value="no" ${f.accOverdue === 'no' ? 'selected' : ''}>无逾期</option></select></div>
          <div class="filter-item"><button class="btn btn-primary btn-sm" data-action="p11-acc-search">${icon('search', 'icon-sm')}搜索</button><button class="btn btn-sm" data-action="p11-acc-reset">重置</button></div>
          <div style="margin-left:auto;">${exportBtn('p11-acc-export')}</div>
        </div>
        <div class="adm-toolbar"><div class="at-left"><span class="at-hint">${icon('info', 'icon-sm')}共 ${rows.length} 个授信账户 · 供应商独立授信、坏账自担；A 店逾期冻结绝不影响 B 店额度与在线支付</span></div><div class="at-right">${readonlyTag('无编辑 / 无调额 / 无冻结按钮')}</div></div>
        <div class="table-wrap"><table class="el-table compact adm-table">
          <thead><tr><th>供应商</th><th>分销商</th><th>等级</th><th>授信状态</th><th class="num">授信总额度</th><th class="num">已用额度</th><th class="num">可用额度</th><th>账期</th><th class="center">逾期账单</th><th>最近更新</th><th>操作</th></tr></thead>
          <tbody>${trs || `<tr><td colspan="11">${emptyState('暂无符合条件的授信账户')}</td></tr>`}</tbody>
        </table></div>
        <div class="list-footer"><span>数据口径：availableCredit = MAX(0, creditLimit − usedCredit)；授信总额度仅统计已开启授信账户</span><span>平台财务 / 运营仅可查看流水（D01 只读态）与导出</span></div>
      </div>`;
    return App.admShell('finance', 'creditAccounts', page);
  };
  function collectP11Acc() {
    const f = App.ui.p11, g = id => { const el = App.$('#' + id); return el ? el.value : null; };
    if (g('p11-accSupplier') != null) f.accSupplier = g('p11-accSupplier');
    if (g('p11-accBuyer') != null) f.accBuyer = g('p11-accBuyer');
    if (g('p11-accStatus') != null) f.accStatus = g('p11-accStatus');
    if (g('p11-accOverdue') != null) f.accOverdue = g('p11-accOverdue');
  }
  App.actions['p11-acc-filter'] = () => { collectP11Acc(); App.refresh(); };
  App.actions['p11-acc-search'] = () => { collectP11Acc(); App.refresh(); };
  App.actions['p11-acc-reset'] = () => { Object.assign(App.ui.p11, { accSupplier: 'all', accBuyer: '', accStatus: 'all', accOverdue: 'all' }); App.refresh(); };
  App.actions['p11-acc-export'] = () => {
    const rows = filteredAdminAccounts();
    App.downloadCSV('全平台分销商授信监控.csv', ['供应商', '分销商', '分销商等级', '授信状态', '授信总额度', '已用额度', '可用额度', '账期天数', '逾期账单数', '最近更新'], rows.map(a => { const st = App.creditStatusInfo(a); return [App.supplierName(a.supplierId), a.displayName, a.level, st.label, a.creditLimit, a.usedCredit, App.availableOf(a), a.paymentTermDays, DB.BILLS.filter(b => b.supplierId === a.supplierId && b.buyerId === a.buyerId && b.isOverdue && b.unpaidAmount > 0).length, a.updatedAt]; }));
  };
  App.actions['p11-acc-view'] = (d) => App.modals.d01({ accountId: d.acc, role: 'platform' });

  /* ============================================================
     P11-B · 信用应收账单监控（只读）
     ============================================================ */
  function filteredAdminBills() {
    const f = App.ui.p11;
    return DB.BILLS.filter(b => {
      if (f.billSupplier !== 'all' && b.supplierId !== f.billSupplier) return false;
      if (f.billBuyer && !`${App.buyerDisplayName(b.buyerId)} ${b.buyerId}`.toLowerCase().includes(f.billBuyer.trim().toLowerCase())) return false;
      if (f.billStatus !== 'all' && b.billStatus !== f.billStatus) return false;
      if (f.billOverdue === 'overdue' && !b.isOverdue) return false;
      if (f.billOverdue === 'not_overdue' && b.isOverdue) return false;
      if (f.billNo && !`${b.billNo} ${b.orderNo}`.toLowerCase().includes(f.billNo.trim().toLowerCase())) return false;
      return true;
    });
  }
  App.views.adminCreditBills = function () {
    const f = App.ui.p11, rows = filteredAdminBills(), all = DB.BILLS;
    const totalUnpaid = round2(all.reduce((s, b) => s + b.unpaidAmount, 0));
    const totalOverdue = round2(all.filter(b => b.isOverdue).reduce((s, b) => s + b.unpaidAmount, 0));
    const odCount = all.filter(b => b.isOverdue && b.unpaidAmount > 0).length;
    const overflowCount = all.filter(b => b.overflowAmount > 0).length;
    const strip = `<div class="adm-stat-strip">
      <div class="adm-stat"><div class="as-label">应收账单总数</div><div class="as-value">${all.length}<span style="font-size:12px;font-weight:500;color:#8C99A8;"> 张</span></div><div class="as-sub">确认收货逐单生成 · 按 orderNo 幂等</div></div>
      <div class="adm-stat"><div class="as-label">应收未结清总额</div><div class="as-value blue">${money(totalUnpaid)}</div><div class="as-sub">全部未结清账单当前未还余额</div></div>
      <div class="adm-stat"><div class="as-label">已逾期总额</div><div class="as-value red">${money(totalOverdue)}</div><div class="as-sub">${odCount} 张账单逾期 · 仅冻结归属门店</div></div>
      <div class="adm-stat"><div class="as-label">本月已核销回款</div><div class="as-value">${money(round2(all.reduce((s, b) => s + (b.records || []).filter(r => String(r.receiveDate || '').startsWith('2027-02')).reduce((ss, r) => ss + r.amount, 0), 0)))}</div><div class="as-sub">全平台供应商审核核销入账</div></div>
      <div class="adm-stat"><div class="as-label">溢收待线下退款</div><div class="as-value orange">${overflowCount}<span style="font-size:12px;font-weight:500;color:#C28A3A;"> 笔</span></div><div class="as-sub">溢收部分不释放信用额度</div></div>
    </div>`;
    const trs = rows.map(b => {
      const failed = App.latestFailedRecord(b);
      const supOptsHtml = '';
      return `<tr class="${b.isOverdue ? 'row-warn' : ''}">
        <td><div class="bill-no">${b.billNo}</div><div class="sub-line">订单 ${b.orderNo}</div></td>
        <td><div class="supplier-name" style="font-weight:500;">${esc(App.supplierName(b.supplierId))}</div></td>
        <td><div style="font-weight:500;color:#2B3D52;">${esc(App.buyerDisplayName(b.buyerId))}</div><div class="sub-line">确权 ${esc(b.confirmedAt)}</div></td>
        <td class="num">${money(b.originBillAmount)}</td>
        <td class="num ${b.refundDeductAmount > 0 ? 'text-orange' : ''}">${b.refundDeductAmount > 0 ? '-' + money(b.refundDeductAmount) : money(0)}</td>
        <td class="num">${money(b.payableAmount)}</td>
        <td class="num">${money(b.paidAmount)}</td>
        <td class="num"><span class="${b.unpaidAmount > 0 ? 'amount-orange' : 'muted'}">${money(b.unpaidAmount)}</span>${failed ? '<div class="sub-line" style="color:#C47C18;">信用释放待重推</div>' : ''}</td>
        <td class="num">${b.overflowAmount > 0 ? `<span class="amount-orange">${money(b.overflowAmount)}</span>` : '<span class="muted">¥0.00</span>'}</td>
        <td><div class="nowrap">${b.dueDate}</div><div class="mt-4">${App.billOverdueTag(b)}</div></td>
        <td>${App.billStatusTag(b)}</td>
        <td class="ops"><button class="link-btn" data-action="p11-bill-view" data-bill="${b.billNo}">查看详情</button></td>
      </tr>`;
    }).join('');
    const supOpts = `<option value="all" ${f.billSupplier === 'all' ? 'selected' : ''}>全部供应商</option>` + Object.values(DB.SUPPLIERS).map(s => `<option value="${s.id}" ${f.billSupplier === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
    const page = `${App.admCrumb(['财务结算', '信用监控（只读）', '信用应收账单监控'])}
      ${adminHead('信用应收账单监控', '全平台信用应收账单规模、逾期率与异常核销纠纷排查。平台端仅只读查询与导出，<b>严禁代供应商审核凭证或核销货款</b>；异常核销请线下联系归属供应商处理。', readonlyTag('纯只读 · 无核销入口'))}
      ${strip}
      <div class="adm-card">
        <div class="adm-filter-bar">
          <div class="filter-item"><label>供应商：</label><select class="select" id="p11-billSupplier" data-change="p11-bill-filter">${supOpts}</select></div>
          <div class="filter-item"><label>分销商：</label><input class="input" id="p11-billBuyer" placeholder="企业主体名 / 买家" value="${esc(f.billBuyer)}" data-enter="p11-bill-search"></div>
          <div class="filter-item"><label>账单状态：</label><select class="select" id="p11-billStatus" data-change="p11-bill-filter"><option value="all" ${f.billStatus === 'all' ? 'selected' : ''}>全部</option><option value="UNPAID" ${f.billStatus === 'UNPAID' ? 'selected' : ''}>未还</option><option value="PARTIALLY_PAID" ${f.billStatus === 'PARTIALLY_PAID' ? 'selected' : ''}>部分已还</option><option value="PAID" ${f.billStatus === 'PAID' ? 'selected' : ''}>已结清</option><option value="CANCELLED_BY_REFUND" ${f.billStatus === 'CANCELLED_BY_REFUND' ? 'selected' : ''}>售后全退作废</option></select></div>
          <div class="filter-item"><label>是否逾期：</label><select class="select" id="p11-billOverdue" data-change="p11-bill-filter"><option value="all" ${f.billOverdue === 'all' ? 'selected' : ''}>全部</option><option value="overdue" ${f.billOverdue === 'overdue' ? 'selected' : ''}>已逾期</option><option value="not_overdue" ${f.billOverdue === 'not_overdue' ? 'selected' : ''}>未逾期</option></select></div>
          <div class="filter-item"><label>账单号/订单号：</label><input class="input input-wide" id="p11-billNo" placeholder="请输入账单号或订单号" value="${esc(f.billNo)}" data-enter="p11-bill-search"></div>
          <div class="filter-item"><button class="btn btn-primary btn-sm" data-action="p11-bill-search">${icon('search', 'icon-sm')}搜索</button><button class="btn btn-sm" data-action="p11-bill-reset">重置</button></div>
          <div style="margin-left:auto;">${exportBtn('p11-bill-export')}</div>
        </div>
        <div class="adm-toolbar"><div class="at-left"><span class="at-hint">${icon('info', 'icon-sm')}共 ${rows.length} 张账单 · 逾期判定以资金核销入账为准，待审核凭证不豁免逾期冻结；核销流水只插不改</span></div><div class="at-right">${readonlyTag('平台不代核销 · 无审核 / 无核销按钮')}</div></div>
        <div class="table-wrap"><table class="el-table compact adm-table adm-bill-monitor-table">
          <colgroup><col style="width:118px"><col style="width:104px"><col style="width:116px"><col style="width:76px"><col style="width:74px"><col style="width:76px"><col style="width:70px"><col style="width:82px"><col style="width:74px"><col style="width:96px"><col style="width:64px"><col style="width:68px"></colgroup>
          <thead><tr><th>账单号 / 关联订单</th><th>供应商</th><th>分销商 / 确权时间</th><th class="num">初始应收</th><th class="num">售后扣减</th><th class="num">当前应付</th><th class="num">已核销</th><th class="num">未还余额</th><th class="num">溢收待退</th><th>到期日 / 逾期状态</th><th>账单状态</th><th>操作</th></tr></thead>
          <tbody>${trs || `<tr><td colspan="12">${emptyState('暂无符合条件的应收账单')}</td></tr>`}</tbody>
        </table></div>
        <div class="list-footer"><span>应收未结清总额 = Σ 未还余额；已逾期总额 = Σ 逾期账单未还余额</span><span>数据更新时间：${App.simNow()}</span></div>
      </div>`;
    return App.admShell('finance', 'creditBills', page);
  };
  function collectP11Bill() {
    const f = App.ui.p11, g = id => { const el = App.$('#' + id); return el ? el.value : null; };
    if (g('p11-billSupplier') != null) f.billSupplier = g('p11-billSupplier');
    if (g('p11-billBuyer') != null) f.billBuyer = g('p11-billBuyer');
    if (g('p11-billStatus') != null) f.billStatus = g('p11-billStatus');
    if (g('p11-billOverdue') != null) f.billOverdue = g('p11-billOverdue');
    if (g('p11-billNo') != null) f.billNo = g('p11-billNo');
  }
  App.actions['p11-bill-filter'] = () => { collectP11Bill(); App.refresh(); };
  App.actions['p11-bill-search'] = () => { collectP11Bill(); App.refresh(); };
  App.actions['p11-bill-reset'] = () => { Object.assign(App.ui.p11, { billSupplier: 'all', billBuyer: '', billStatus: 'all', billOverdue: 'all', billNo: '' }); App.refresh(); };
  App.actions['p11-bill-export'] = () => {
    const rows = filteredAdminBills();
    App.downloadCSV('全平台信用应收账单监控.csv', ['账单号', '关联订单号', '供应商', '分销商', '初始应收', '售后扣减', '当前应付', '已核销', '未还余额', '溢收待退', '到期日', '是否逾期', '账单状态', '信用释放同步状态'], rows.map(b => [b.billNo, b.orderNo, App.supplierName(b.supplierId), App.buyerDisplayName(b.buyerId), b.originBillAmount, b.refundDeductAmount, b.payableAmount, b.paidAmount, b.unpaidAmount, b.overflowAmount, b.dueDate, b.isOverdue ? '已逾期' : '未逾期', App.BILL_STATUS_LABEL[b.billStatus], b.syncStatus]));
  };
  App.actions['p11-bill-view'] = (d) => App.modals.d02({ billNo: d.bill, role: 'platform' });

  /* ============================================================
     P12 · 财务结算 -> 平台月结佣金 -> 月结佣金账单管理（3 Tab）
     ============================================================ */
  function filteredCommissionBills() {
    const f = App.ui.p12;
    return DB.COMMISSION_BILLS.filter(b => {
      const disp = App.commissionBillDisplay(b);
      if (f.billSupplier !== 'all' && b.supplierId !== f.billSupplier) return false;
      if (f.billMonth !== 'all' && b.billingMonth !== f.billMonth) return false;
      if (f.billStatus !== 'all' && disp.key !== f.billStatus) return false;
      return true;
    });
  }
  function p12Head(title, desc) {
    return App.admCrumb(['财务结算', '平台月结佣金', title]) + adminHead(title, desc, readonlyTag('按账期月出账 · 只插不改'));
  }
  App.views.adminCommissionBills = function () {
    const f = App.ui.p12; const tab = f.tab || 'bills';
    const pendingV = pendingComVouchersAll().length;
    const tabsHtml = `<div class="adm-tabs-row"><div class="adm-tabs">
      <button class="adm-tab ${tab === 'bills' ? 'active' : ''}" data-action="p12-tab" data-tab="bills">月结佣金账单列表</button>
      <button class="adm-tab ${tab === 'vouchers' ? 'active' : ''}" data-action="p12-tab" data-tab="vouchers">供应商缴费凭证审核<span class="tb-count">（待审 ${pendingV}）</span></button>
      <button class="adm-tab ${tab === 'pool' ? 'active' : ''}" data-action="p12-tab" data-tab="pool">佣金明细流水池</button>
    </div><span class="at-hint text-sm muted">${icon('lock', 'icon-sm')} 佣金明细、核销流水与风控日志均 Append-Only，不支持编辑或删除</span></div>`;
    let body = '';
    if (tab === 'bills') {
      const rows = filteredCommissionBills();
      const eligible = DB.COMMISSION_BILLS.filter(b => b.unpaidAmount > 0);
      const selected = f.selectedBills.filter(no => { const b = App.commissionBill(no); return b && b.unpaidAmount > 0; });
      const selSup = selected.length ? App.commissionBill(selected[0]).supplierId : null;
      const crossExists = selected.length && eligible.some(b => b.supplierId !== selSup);
      f.selectedBills = selected;
      const selTotal = round2(selected.reduce((s, no) => s + App.commissionBill(no).unpaidAmount, 0));
      const isSuper = App.state.demo.adminRole === 'supervisor';
      const trs = rows.map(b => {
        const disp = App.commissionBillDisplay(b); const sup = DB.SUPPLIERS[b.supplierId];
        const canSelect = b.unpaidAmount > 0; const cross = selSup && b.supplierId !== selSup; const checked = selected.includes(b.commissionBillNo);
        const disabled = !canSelect || (cross && !checked);
        const tip = !canSelect ? '该账单无需缴费或已结清，无需核销' : cross ? '仅支持勾选同一供应商的未结清账单合并核销' : '';
        let extendOp = '';
        if (isSuper && b.unpaidAmount > 0) {
          const eligibleExt = (disp.key === 'overdue' || disp.key === 'extended');
          extendOp = eligibleExt
            ? `<button class="link-btn orange" data-action="p12-extend" data-bill="${b.commissionBillNo}">解除冻结(特批展期)</button>`
            : `<button class="link-btn disabled" data-action="p12-extend" data-bill="${b.commissionBillNo}" data-disabled-tip="仅已逾期或已展期的未结清账单可执行特批展期">解除冻结(特批展期)</button>`;
        }
        const manualOp = b.unpaidAmount > 0
          ? `<button class="link-btn" data-action="p12-manual-one" data-bill="${b.commissionBillNo}">主动核销</button>`
          : `<button class="link-btn disabled" data-action="p12-manual-one" data-bill="${b.commissionBillNo}" data-disabled-tip="该账单${disp.key === 'no_pay' ? '无需缴费' : '已结清'}，无需核销">主动核销</button>`;
        return `<tr class="${checked ? 'selected' : ''} ${disp.key === 'overdue' ? 'row-warn' : ''}">
          <td class="center"><input type="checkbox" class="table-check" data-change="p12-select-bill" data-bill="${b.commissionBillNo}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} title="${esc(tip)}" aria-label="选择佣金账单"></td>
          <td><div class="bill-no">${b.commissionBillNo}</div><div class="sub-line">${b.billingMonth} 账期 · 已出账</div></td>
          <td><div class="supplier-name">${esc(sup.name)}</div><div class="sub-line">${esc(sup.short)} · 服务费 ${rateText(sup.commissionRate)}</div></td>
          <td class="nowrap"><b>${b.billingMonth}</b></td>
          <td class="num">${money(b.chargeTotal)}</td>
          <td class="num ${b.refundDeductTotal > 0 ? 'text-red' : ''}">${b.refundDeductTotal > 0 ? '-' + money(b.refundDeductTotal) : money(0)}</td>
          <td class="num">${b.carryOverAmount < 0 ? `<span class="text-orange">${money(b.carryOverAmount)}</span>` : money(0)}</td>
          <td class="num"><b>${money(b.payableAmount)}</b>${b.billStatus === 'NO_PAYMENT_NEEDED' ? `<div class="sub-line" style="color:#C47C18;">净额 -${money(b.carryToNextMonth || 0)} 结转下月</div>` : ''}</td>
          <td class="num">${money(b.paidAmount)}</td>
          <td class="num"><span class="${b.unpaidAmount > 0 ? 'amount-orange' : 'muted'}">${money(b.unpaidAmount)}</span></td>
          <td class="nowrap"><div>出账 ${b.issueDate}</div><div class="sub-line">截止 ${b.dueDate}</div></td>
          <td>${tag(disp.label, disp.type)}${b.extendDeadline && b.unpaidAmount > 0 ? `<div class="sub-line">展期至 ${b.extendDeadline}</div>` : ''}${disp.key === 'overdue' && isComFrozen(sup) ? '<div class="sub-line" style="color:#D05252;">已触发双冻结</div>' : ''}</td>
          <td class="ops"><button class="link-btn" data-action="p12-view-detail" data-bill="${b.commissionBillNo}">查看明细</button>${manualOp}${extendOp}</td>
        </tr>`;
      }).join('');
      const supOpts = `<option value="all" ${f.billSupplier === 'all' ? 'selected' : ''}>全部供应商</option>` + Object.values(DB.SUPPLIERS).map(s => `<option value="${s.id}" ${f.billSupplier === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
      const monthOpts = ['all', '2026-12', '2027-01', '2027-02'].map(m => `<option value="${m}" ${f.billMonth === m ? 'selected' : ''}>${m === 'all' ? '全部账期' : m}</option>`).join('');
      const statusOpts = [['all', '全部状态'], ['overdue', '已逾期'], ['extended', '已展期'], ['unpaid', '未缴'], ['partial', '部分已缴'], ['paid', '已结清'], ['no_pay', '无需缴费']].map(([v, l]) => `<option value="${v}" ${f.billStatus === v ? 'selected' : ''}>${l}</option>`).join('');
      body = `<div class="adm-risk-strip">${icon('info', 'icon-sm')}<div><b>风控机制说明：</b>每月 16 日 00:05 首次执行、每日 00:05 幂等补扫，逾期未结清自动冻结店铺「信用收单」与「个人中心 → 我的钱包」整体提现权限（结清或特批展期后解冻）——该机制为<b>系统常驻默认，不提供全局风控处罚开关</b>。${App.state.demo.adminRole === 'finance' ? '<b class="text-red">当前角色「平台财务」仅显示核销操作，特批展期按钮已按 RBAC 权限隐藏。</b>' : '<b>当前角色「财务主管 / 超管」可对逾期账单执行解除冻结（特批展期）。</b>'}</div></div>
        <div class="adm-filter-bar">
          <div class="filter-item"><label>供应商：</label><select class="select" id="p12-billSupplier" data-change="p12-bill-filter">${supOpts}</select></div>
          <div class="filter-item"><label>账期月份：</label><select class="select" id="p12-billMonth" data-change="p12-bill-filter">${monthOpts}</select></div>
          <div class="filter-item"><label>账单状态：</label><select class="select" id="p12-billStatus" data-change="p12-bill-filter">${statusOpts}</select></div>
          <div class="filter-item"><button class="btn btn-primary btn-sm" data-action="p12-bill-search">${icon('search', 'icon-sm')}搜索</button><button class="btn btn-sm" data-action="p12-bill-reset">重置</button></div>
          <div style="margin-left:auto;">${exportBtn('p12-bills-export')}</div>
        </div>
        <div class="adm-toolbar">
          <div class="at-left"><button class="btn btn-primary btn-sm" data-action="p12-manual-batch" ${selected.length ? '' : 'disabled'} title="${selected.length ? '对所选同供应商未结清账单主动登记核销' : '请先勾选同一供应商的未结清账单'}">主动登记收款核销${selected.length ? `（${selected.length}）` : ''}</button><span class="at-hint">${selected.length ? `已选 ${selected.length} 张 · 未缴合计 <b class="text-strong num">${money(selTotal)}</b>` : '勾选同一供应商未结清账单可批量主动登记核销；跨供应商自动置灰'}${crossExists ? ' · <span class="text-orange">仅支持同一供应商账单合并核销</span>' : ''}</span></div>
          <div class="at-right"><span class="at-hint">${icon('info', 'icon-sm')}待审核回单不视同已缴清、不豁免 16 日 00:05 自动冻结</span></div>
        </div>
        <div class="table-wrap"><table class="el-table compact adm-table adm-com-bills-table">
          <colgroup><col style="width:34px"><col style="width:134px"><col style="width:124px"><col style="width:76px"><col style="width:70px"><col style="width:68px"><col style="width:76px"><col style="width:80px"><col style="width:60px"><col style="width:74px"><col style="width:104px"><col style="width:106px"><col style="width:116px"></colgroup>
          <thead><tr><th class="center" style="width:34px;"></th><th>佣金账单号 / 出账日</th><th>供应商</th><th>账期月份</th><th class="num">正向计提</th><th class="num">退佣冲减</th><th class="num">上月结转</th><th class="num">本月应付</th><th class="num">已核销</th><th class="num">未缴余额</th><th>出账日 / 截止日</th><th>状态 / 风控</th><th>操作</th></tr></thead>
          <tbody>${trs || `<tr><td colspan="13">${emptyState('暂无符合条件的月结佣金账单')}</td></tr>`}</tbody>
        </table></div>
        <div class="list-footer"><span>共 ${rows.length} 张月结佣金账单 · 本月应付 = MAX(0, 正向计提 − 退佣冲减 + 上月结转)；净额 ≤ 0 自动置「无需缴费」并结转下月</span><span>缴费截止日 = 次月 15 日；展期截止日须满足 MAX(TODAY(), dueDate) &lt; extendDeadline ≤ TODAY()+30 天</span></div>`;
    } else if (tab === 'vouchers') {
      const rows = DB.COMMISSION_VOUCHERS.filter(v => f.voucherStatus === 'all' || v.auditStatus === f.voucherStatus).slice().sort((a, b) => (a.auditStatus === 'PENDING_AUDIT' ? -1 : 1) - (b.auditStatus === 'PENDING_AUDIT' ? -1 : 1));
      const metaMap = { PENDING_AUDIT: ['待审核', 'primary'], APPROVED: ['已通过', 'success'], REJECTED: ['已驳回', 'danger'], CLOSED_BY_MANUAL_VERIFY: ['已由主动核销关闭', 'info'] };
      const trs = rows.map(v => {
        const [label, type] = metaMap[v.auditStatus] || [v.auditStatus, 'info'];
        const pending = v.auditStatus === 'PENDING_AUDIT';
        const reason = v.auditStatus === 'REJECTED' ? `<span class="text-red">${esc(v.rejectReason || '')}</span>` : v.diffReason ? `<span class="text-orange">${esc(v.diffReason)}</span>` : '<span class="muted">—</span>';
        let ops;
        if (pending) ops = `<button class="link-btn" data-action="p12-audit-voucher" data-voucher="${v.voucherNo}">审核核销</button><button class="link-btn danger" data-action="p12-reject-voucher" data-voucher="${v.voucherNo}">驳回</button>`;
        else ops = `<button class="link-btn" data-action="p12-view-com-receipt" data-voucher="${v.voucherNo}">查看回单</button>`;
        return `<tr class="${pending ? 'row-warn' : ''}">
          <td><div class="bill-no">${v.voucherNo}</div><div class="sub-line">提交 ${esc(v.submitTime)}</div></td>
          <td><div class="supplier-name">${esc(App.supplierName(v.supplierId))}</div><div class="sub-line">${v.allocations.length} 张账单合并</div></td>
          <td class="center">${v.allocations.length} 张<div class="sub-line">${v.allocations.map(a => a.commissionBillNo).join('<br>')}</div></td>
          <td class="num"><b>${money(v.voucherAmount)}</b></td>
          <td class="num">${v.verifiedTotalAmount == null ? '<span class="muted">—</span>' : money(v.verifiedTotalAmount)}</td>
          <td class="nowrap">${v.payDate}</td>
          <td class="nowrap">${esc(v.bankRefNo)}</td>
          <td><button class="receipt-thumb" data-action="p12-view-com-receipt" data-voucher="${v.voucherNo}" title="查看回单"><span>银行回单</span><span class="rt-line"></span><span>${v.images} 张</span></button></td>
          <td>${tag(label, type)}${v.receiveDate ? `<div class="sub-line">收款日 ${v.receiveDate}</div>` : ''}</td>
          <td style="max-width:220px;line-height:1.5;">${reason}</td>
          <td class="ops">${ops}</td>
        </tr>`;
      }).join('');
      body = `<div class="adm-filter-bar">
          <div class="filter-item"><label>凭证状态：</label><select class="select" id="p12-voucherStatus" data-change="p12-voucher-filter"><option value="all" ${f.voucherStatus === 'all' ? 'selected' : ''}>全部</option><option value="PENDING_AUDIT" ${f.voucherStatus === 'PENDING_AUDIT' ? 'selected' : ''}>待审核</option><option value="APPROVED" ${f.voucherStatus === 'APPROVED' ? 'selected' : ''}>已通过</option><option value="REJECTED" ${f.voucherStatus === 'REJECTED' ? 'selected' : ''}>已驳回</option><option value="CLOSED_BY_MANUAL_VERIFY" ${f.voucherStatus === 'CLOSED_BY_MANUAL_VERIFY' ? 'selected' : ''}>已由主动核销关闭</option></select></div>
          <div class="filter-item"><span class="at-hint">${icon('info', 'icon-sm')}审核弹窗默认带出供应商 payDate 作为收款日期，可微调；合并多月改额、单行 0.00、差异必填说明</span></div>
        </div>
        <div class="table-wrap"><table class="el-table compact adm-table">
          <thead><tr><th>缴费凭证号</th><th>供应商</th><th class="center">合并账单数</th><th class="num">申报金额</th><th class="num">实核金额</th><th>打款日期</th><th>银行流水号</th><th>回单</th><th>状态</th><th>差异说明 / 驳回原因</th><th>操作</th></tr></thead>
          <tbody>${trs || `<tr><td colspan="11">${emptyState('暂无符合条件的佣金缴费凭证')}</td></tr>`}</tbody>
        </table></div>
        <div class="list-footer"><span>共 ${rows.length} 张缴费凭证 · 当前待审 ${pendingV} 张（待审核回单不视同已缴清，不豁免 16 日 00:05 双冻结）</span><span>收款日期校验：MAX(所选账单出账日) ≤ receiveDate ≤ 今天（${today()}）</span></div>`;
    } else {
      const details = DB.COMMISSION_DETAILS.filter(d => {
        if (f.poolMonth !== 'all' && d.billingMonth !== f.poolMonth) return false;
        if (f.poolType !== 'all' && d.itemType !== f.poolType) return false;
        if (f.poolSupplier !== 'all' && d.supplierId !== f.poolSupplier) return false;
        if (f.poolDoc && !`${d.sourceDocNo} ${d.orderNo} ${d.detailNo}`.toLowerCase().includes(f.poolDoc.trim().toLowerCase())) return false;
        return true;
      }).slice().sort((a, b) => String(b.billingMonth).localeCompare(String(a.billingMonth)) || String(b.createdAt).localeCompare(String(a.createdAt)));
      const typeMeta = { CHARGE: ['正向计提', 'CHARGE', 'detail-type-charge'], REFUND_DEDUCT: ['退佣冲减', 'REFUND_DEDUCT', 'detail-type-refund'], CARRY_OVER: ['负数结转', 'CARRY_OVER', 'detail-type-carry'] };
      const trs = details.map(d => {
        const meta = typeMeta[d.itemType] || [d.itemType, d.itemType, 'tag-info'];
        const [zh, code, cls] = meta;
        return `<tr>
          <td><div class="bill-no">${d.detailNo}</div><div class="sub-line">${esc(d.createdAt)}</div></td>
          <td><div class="supplier-name" style="font-weight:500;">${esc(DB.SUPPLIERS[d.supplierId].short)}</div><div class="sub-line">${Number(DB.SUPPLIERS[d.supplierId].commissionRate).toFixed(2)}%</div></td>
          <td class="nowrap"><b>${d.billingMonth}</b>${d.itemType === 'CARRY_OVER' ? '<div class="sub-line">结转下期</div>' : ''}</td>
          <td><span class="tag ${cls}" style="height:auto;line-height:1.3;padding:2px 6px;white-space:normal;flex-direction:column;align-items:flex-start;gap:0;font-size:11px;">${zh}<span style="font-size:9px;opacity:.8;">${code}</span></span></td>
          <td><div>${esc(d.sourceDocNo)}</div><div class="sub-line" style="white-space:normal;line-height:1.4;">${esc(d.desc || '')}</div></td>
          <td class="nowrap">${esc(d.sourceLineId)}</td>
          <td class="num">${d.baseAmount == null ? '<span class="muted">—</span>' : money(d.baseAmount)}</td>
          <td class="num">${d.commissionRate == null ? '<span class="muted">—</span>' : rateText(d.commissionRate)}</td>
          <td class="num"><b class="${d.commissionAmount < 0 ? 'text-red' : ''}">${App.moneySigned(d.commissionAmount)}</b></td>
          <td>${d.billBindStatus === 'BILLED' ? tag('已出账 BILLED', 'success') : tag('未出账 UNBILLED', 'warning')}<div class="sub-line">${d.commissionBillNo ? '账单 ' + d.commissionBillNo : '待次月 1 日出账汇总'}</div></td>
        </tr>`;
      }).join('');
      const supOpts = `<option value="all" ${f.poolSupplier === 'all' ? 'selected' : ''}>全部供应商</option>` + Object.values(DB.SUPPLIERS).map(s => `<option value="${s.id}" ${f.poolSupplier === s.id ? 'selected' : ''}>${esc(s.short)} · ${esc(s.name)}</option>`).join('');
      body = `<div class="adm-risk-strip">${icon('info', 'icon-sm')}<div><b>计提口径：</b><code>baseAmount</code> 为折后行商品实付净额（已计入分销商等级折扣、<b>不含运费</b>），<code>commissionRate</code> 取自下单时固化的 <code>store[commission_rate]</code> 行级快照；确认收货或退款完成时间所属月份已出账时，<code>billingMonth</code> 自动顺延至当前未出账的下月，避免孤儿漏账。</div></div>
        <div class="adm-filter-bar">
          <div class="filter-item"><label>账期月份：</label><select class="select" id="p12-poolMonth" data-change="p12-pool-filter"><option value="all" ${f.poolMonth === 'all' ? 'selected' : ''}>全部账期</option><option value="2026-12" ${f.poolMonth === '2026-12' ? 'selected' : ''}>2026-12</option><option value="2027-01" ${f.poolMonth === '2027-01' ? 'selected' : ''}>2027-01</option><option value="2027-02" ${f.poolMonth === '2027-02' ? 'selected' : ''}>2027-02</option></select></div>
          <div class="filter-item"><label>明细类型：</label><select class="select" id="p12-poolType" data-change="p12-pool-filter"><option value="all" ${f.poolType === 'all' ? 'selected' : ''}>全部</option><option value="CHARGE" ${f.poolType === 'CHARGE' ? 'selected' : ''}>CHARGE 正向计提</option><option value="REFUND_DEDUCT" ${f.poolType === 'REFUND_DEDUCT' ? 'selected' : ''}>REFUND_DEDUCT 退佣冲减</option><option value="CARRY_OVER" ${f.poolType === 'CARRY_OVER' ? 'selected' : ''}>CARRY_OVER 负数结转</option></select></div>
          <div class="filter-item"><label>供应商：</label><select class="select" id="p12-poolSupplier" data-change="p12-pool-filter">${supOpts}</select></div>
          <div class="filter-item"><label>来源单据号：</label><input class="input input-wide" id="p12-poolDoc" placeholder="订单号 / 退款单号 / 账单号" value="${esc(f.poolDoc)}" data-enter="p12-pool-search"></div>
          <div class="filter-item"><button class="btn btn-primary btn-sm" data-action="p12-pool-search">${icon('search', 'icon-sm')}搜索</button><button class="btn btn-sm" data-action="p12-pool-reset">重置</button></div>
          <div style="margin-left:auto;">${exportBtn('p12-pool-export')}</div>
        </div>
        <div class="table-wrap"><table class="el-table compact adm-table adm-pool-table">
          <colgroup><col style="width:132px"><col style="width:78px"><col style="width:66px"><col style="width:112px"><col><col style="width:66px"><col style="width:94px"><col style="width:76px"><col style="width:90px"><col style="width:136px"></colgroup>
          <thead><tr><th>明细编号 / 时间</th><th>供应商</th><th>归属账期月</th><th>明细类型</th><th>来源单据号 / 说明</th><th>订单行ID</th><th class="num">折后行实付额/计费基数</th><th class="num">固化佣金比例</th><th class="num">佣金变动金额</th><th>出账状态 / 关联账单号</th></tr></thead>
          <tbody>${trs || `<tr><td colspan="10">${emptyState('暂无符合条件的佣金明细')}</td></tr>`}</tbody>
        </table></div>
        <div class="list-footer"><span>共 ${details.length} 条明细 · 佣金明细池只插不改（Append-Only）；同一订单行多次部分退款时，单行累计退佣不超过该行正向计提总额</span><span>运费不计佣 · 退运费不冲佣 · CARRY_OVER 由系统自动结转</span></div>`;
    }
    const page = `${p12Head('月结佣金账单管理', '平台月结佣金账单查看、供应商缴费回单审核核销、主动登记核销与全平台佣金明细查询。逾期双冻结为系统常驻机制，仅支持按账单特批展期。')}
      <div class="adm-card">${tabsHtml}${body}</div>`;
    return App.admShell('finance', 'commissionBills', page);
  };
  App.actions['p12-tab'] = (d) => { App.ui.p12.tab = d.tab; App.ui.p12.selectedBills = []; App.refresh(); };
  function collectP12Bills() {
    const f = App.ui.p12, g = id => { const el = App.$('#' + id); return el ? el.value : null; };
    if (g('p12-billSupplier') != null) f.billSupplier = g('p12-billSupplier');
    if (g('p12-billMonth') != null) f.billMonth = g('p12-billMonth');
    if (g('p12-billStatus') != null) f.billStatus = g('p12-billStatus');
  }
  App.actions['p12-bill-filter'] = () => { collectP12Bills(); App.ui.p12.selectedBills = []; App.refresh(); };
  App.actions['p12-bill-search'] = () => { collectP12Bills(); App.refresh(); };
  App.actions['p12-bill-reset'] = () => { Object.assign(App.ui.p12, { billSupplier: 'all', billMonth: 'all', billStatus: 'all', selectedBills: [] }); App.refresh(); };
  App.actions['p12-select-bill'] = (d, el) => {
    const f = App.ui.p12; const b = App.commissionBill(d.bill); if (!b) return;
    if (el.checked) {
      const sel = f.selectedBills.map(App.commissionBill).filter(Boolean);
      if (sel.length && sel[0].supplierId !== b.supplierId) { el.checked = false; App.toast('仅支持勾选同一供应商的未结清佣金账单合并核销', 'warning', 2600); return; }
      if (!f.selectedBills.includes(d.bill)) f.selectedBills.push(d.bill);
    } else f.selectedBills = f.selectedBills.filter(n => n !== d.bill);
    App.refresh();
  };
  App.actions['p12-manual-batch'] = () => {
    const sel = App.ui.p12.selectedBills.map(App.commissionBill).filter(b => b && b.unpaidAmount > 0);
    if (!sel.length) { App.toast('请先勾选同一供应商的未结清佣金账单', 'warning'); return; }
    App.modals.m10({ mode: 'manual', billNos: sel.map(b => b.commissionBillNo) });
  };
  App.actions['p12-manual-one'] = (d) => { const b = App.commissionBill(d.bill); if (!b || b.unpaidAmount <= 0) return; App.modals.m10({ mode: 'manual', billNos: [d.bill] }); };
  App.actions['p12-view-detail'] = (d) => App.modals.d03({ billNo: d.bill, role: 'platform' });
  App.actions['p12-extend'] = (d) => App.modals.m11({ billNo: d.bill });
  App.actions['p12-bills-export'] = () => {
    const rows = filteredCommissionBills();
    App.downloadCSV('平台月结佣金账单列表.csv', ['佣金账单号', '供应商', '账期月份', '正向计提', '退佣冲减', '上月结转', '本月应付', '已核销', '未缴余额', '出账日', '缴费截止日', '状态', '展期截止日'], rows.map(b => { const disp = App.commissionBillDisplay(b); return [b.commissionBillNo, App.supplierName(b.supplierId), b.billingMonth, b.chargeTotal, b.refundDeductTotal, b.carryOverAmount, b.payableAmount, b.paidAmount, b.unpaidAmount, b.issueDate, b.dueDate, disp.label, b.extendDeadline || '—']; }));
  };
  App.actions['p12-voucher-filter'] = (d, el) => { App.ui.p12.voucherStatus = el.value; App.refresh(); };
  App.actions['p12-audit-voucher'] = (d) => App.modals.m10({ mode: 'audit', voucherNo: d.voucher });
  App.actions['p12-reject-voucher'] = (d) => App.modals.rejectVoucher({ type: 'com', voucherNo: d.voucher });
  App.actions['p12-view-com-receipt'] = (d) => { const v = App.commissionVoucher(d.voucher); if (v) App.modals.receipt({ title: '佣金缴费回单预览', kind: 'com', voucher: v }); };
  function collectP12Pool() {
    const f = App.ui.p12, g = id => { const el = App.$('#' + id); return el ? el.value : null; };
    if (g('p12-poolMonth') != null) f.poolMonth = g('p12-poolMonth');
    if (g('p12-poolType') != null) f.poolType = g('p12-poolType');
    if (g('p12-poolSupplier') != null) f.poolSupplier = g('p12-poolSupplier');
    if (g('p12-poolDoc') != null) f.poolDoc = g('p12-poolDoc');
  }
  function filteredPoolDetails() {
    const f = App.ui.p12;
    return DB.COMMISSION_DETAILS.filter(d => (f.poolMonth === 'all' || d.billingMonth === f.poolMonth) && (f.poolType === 'all' || d.itemType === f.poolType) && (f.poolSupplier === 'all' || d.supplierId === f.poolSupplier) && (!f.poolDoc || `${d.sourceDocNo} ${d.orderNo} ${d.detailNo}`.toLowerCase().includes(f.poolDoc.trim().toLowerCase())));
  }
  App.actions['p12-pool-filter'] = () => { collectP12Pool(); App.refresh(); };
  App.actions['p12-pool-search'] = () => { collectP12Pool(); App.refresh(); };
  App.actions['p12-pool-reset'] = () => { Object.assign(App.ui.p12, { poolMonth: 'all', poolType: 'all', poolSupplier: 'all', poolDoc: '' }); App.refresh(); };
  App.actions['p12-pool-export'] = () => {
    const rows = filteredPoolDetails();
    App.downloadCSV('全平台佣金明细流水池.csv', ['明细编号', '供应商', '归属账期月', '明细类型', '来源单据号', '订单行ID', '折后行实付额/计费基数', '固化佣金比例', '佣金变动金额', '出账状态', '关联月结账单号', '时间', '说明'], rows.map(d => [d.detailNo, App.supplierName(d.supplierId), d.billingMonth, d.itemType, d.sourceDocNo, d.sourceLineId, d.baseAmount == null ? '' : d.baseAmount, d.commissionRate == null ? '' : d.commissionRate + '%', d.commissionAmount, d.billBindStatus, d.commissionBillNo || '—', d.createdAt, d.desc || '']));
  };

  /* ============================================================
     P12 子页 · 平台对公收款账户
     ============================================================ */
  App.views.adminPlatformBank = function () {
    const b = DB.PLATFORM_BANK;
    const page = `${App.admCrumb(['财务结算', '平台月结佣金', '平台对公收款账户'])}
      ${adminHead('平台对公收款账户', '维护平台接收供应商月结佣金线下对公打款的官方账户。保存后实时生效于供应商「平台佣金账单 → 查看官方对公账户 / 上传缴费回单」弹窗与月结佣金账单详情抽屉。', readonlyTag('平台财务 / 财务主管均可配置'))}
      <div class="adm-card adm-form-card">
        <div class="adm-section-title">官方对公收款账户信息</div>
        <div class="adm-risk-strip">${icon('info', 'icon-sm')}<div>平台上线前必须完成官方对公账户初始化；未配置时供应商缴费页展示「平台对公收款账户未配置，请联系平台财务客服」并触发运维告警（EX-COM-09）。</div></div>
        <div class="form-item"><label class="form-label"><span class="req">*</span>收款户名</label><input class="input" id="pb-name" value="${esc(b.accountName)}" placeholder="请输入平台官方对公收款户名" maxlength="60"><div class="form-error hidden" id="pb-name-err"></div></div>
        <div class="form-item"><label class="form-label"><span class="req">*</span>开户银行及支行</label><input class="input" id="pb-bank" value="${esc(b.bank)}" placeholder="请填写完整开户行及支行名称，如：中国建设银行石家庄裕华支行" maxlength="100"><div class="form-help">须补全至具体支行 / 分行营业部，便于供应商网银转账核对。</div><div class="form-error hidden" id="pb-bank-err"></div></div>
        <div class="form-row">
          <div class="form-item"><label class="form-label"><span class="req">*</span>对公银行账号</label><input class="input" id="pb-acct" value="${esc(App.formatAcct(b.accountNo))}" placeholder="8~32 位纯数字，按每 4 位分组" data-input="pb-acct-input" inputmode="numeric" maxlength="40"><div class="form-help">仅允许 8~32 位纯数字；保存时自动去除空格。</div><div class="form-error hidden" id="pb-acct-err"></div></div>
          <div class="form-item"><label class="form-label"><span class="req">*</span>财务联系电话</label><input class="input" id="pb-phone" value="${esc(b.phone)}" placeholder="手机号或座机（如 0311-66668888）" maxlength="20"><div class="form-help">供供应商线下打款核对与回单咨询。</div><div class="form-error hidden" id="pb-phone-err"></div></div>
        </div>
        <div class="info-box blue" style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;"><span>账号格式预览：<b class="num">${esc(App.formatAcct(b.accountNo))}</b>（尾号 ${App.tail4(b.accountNo)}）</span><span>最近保存：${esc(b.updatedAt || '2027-02-01 09:00:00')} · 操作人：${esc(b.updatedBy || '平台财务 李会计')}</span></div>
        <div class="flex-center gap-8 mt-16"><button class="btn btn-primary" data-action="p12-save-bank">${icon('check', 'icon-sm')}保存平台对公收款账户</button><button class="btn" data-action="p12-reset-bank">重置为已保存值</button></div>
      </div>`;
    return App.admShell('finance', 'platformBank', page);
  };
  App.actions['pb-acct-input'] = (d, el) => { const digits = el.value.replace(/\D/g, '').slice(0, 32); el.value = App.formatAcct(digits); };
  App.actions['p12-save-bank'] = () => {
    const g = id => App.$('#' + id); const nameEl = g('pb-name'), bankEl = g('pb-bank'), acctEl = g('pb-acct'), phoneEl = g('pb-phone');
    const setErr = (id, msg) => { const e = g(id + '-err'); const input = g(id); if (e) { e.classList.toggle('hidden', !msg); e.innerHTML = msg ? icon('warning', 'icon-sm') + esc(msg) : ''; } if (input) input.classList.toggle('is-error', !!msg); };
    const name = nameEl.value.trim(), bank = bankEl.value.trim(), acct = acctEl.value.replace(/\D/g, ''), phone = phoneEl.value.trim();
    let ok = true;
    if (name.length < 2) { setErr('pb-name', '请填写收款户名（不少于 2 个字符）'); ok = false; } else setErr('pb-name', '');
    if (bank.length < 6 || !/(支行|分行|营业部|分理处)/.test(bank)) { setErr('pb-bank', '请补全至具体支行 / 分行营业部名称（如：中国建设银行石家庄裕华支行）'); ok = false; } else setErr('pb-bank', '');
    if (!/^\d{8,32}$/.test(acct)) { setErr('pb-acct', '对公银行账号须为 8~32 位纯数字'); ok = false; } else setErr('pb-acct', '');
    if (!/^(1[3-9]\d{9}|0\d{2,3}-?\d{7,8})$/.test(phone)) { setErr('pb-phone', '请填写正确的手机号或座机号码（如 0311-66668888）'); ok = false; } else setErr('pb-phone', '');
    if (!ok) { App.toast('请先修正表单中的错误项', 'warning', 2400); return; }
    Object.assign(DB.PLATFORM_BANK, { accountName: name, bank, accountNo: acct, phone, updatedAt: App.simNow(), updatedBy: App.state.demo.adminRole === 'supervisor' ? '财务主管 张主管' : '平台财务 李会计' });
    App.refresh(); App.toast('平台官方对公收款账户已保存；供应商缴费页与回单弹窗已实时生效', 'success', 3000);
  };
  App.actions['p12-reset-bank'] = () => { App.refresh(); App.toast('已重置为最近一次保存的账户信息', 'info', 2000); };

  /* ============================================================
     P13 · 财务结算 -> 风控与审计 -> 佣金风控与展期日志
     ============================================================ */
  App.views.adminRiskLog = function () {
    const logs = App.state.penaltyLogs || [];
    const frozen = frozenSuppliersAll(); const ext = activeExtBillsAll(); const eff = App.activeOverdueCommissionBills();
    const isSuper = App.state.demo.adminRole === 'supervisor';
    const strip = `<div class="adm-stat-strip" style="grid-template-columns:repeat(4,1fr);">
      <div class="adm-stat"><div class="as-label">当前被冻结店铺数</div><div class="as-value red">${frozen.length}<span style="font-size:12px;font-weight:500;color:#B85E5E;"> 家</span></div><div class="as-sub">佣金逾期导致信用收单 + 钱包提现双冻结</div></div>
      <div class="adm-stat"><div class="as-label">展期中账单数</div><div class="as-value blue">${ext.length}<span style="font-size:12px;font-weight:500;color:#5C82B5;"> 张</span></div><div class="as-sub">展期截止日 ≥ 今天（${today()}），展期内跳过扫描</div></div>
      <div class="adm-stat"><div class="as-label">当前有效逾期佣金账单</div><div class="as-value orange">${eff.length}<span style="font-size:12px;font-weight:500;color:#C28A3A;"> 张</span></div><div class="as-sub">未结清且未处于有效展期</div></div>
      <div class="adm-stat"><div class="as-label">处罚 / 解冻审计日志</div><div class="as-value">${logs.length}<span style="font-size:12px;font-weight:500;color:#8C99A8;"> 条</span></div><div class="as-sub">SUPPLIER_PENALTY_LOG 只插不改</div></div>
    </div>`;
    const trs = logs.map(l => {
      const meta = App.PENALTY_LABEL[l.source] || { label: l.source, type: 'info' };
      const sup = DB.SUPPLIERS[l.supplierId];
      return `<tr class="${l.source === 'AUTO_OVERDUE' || l.source === 'AUTO_EXTEND_REFREEZE' ? 'row-warn' : ''}">
        <td><div class="bill-no">${l.logNo}</div></td>
        <td>${tag(meta.label, meta.type)}<div class="sub-line">${l.source}</div></td>
        <td><div class="supplier-name">${esc(sup ? sup.name : l.supplierId)}</div><div class="sub-line">store[commission_rate] = ${rateText(sup ? sup.commissionRate : 0)}</div></td>
        <td><div class="bill-no">${esc(l.billNo || '—')}</div></td>
        <td class="nowrap">${l.extendDeadline || '<span class="muted">—</span>'}</td>
        <td>${esc(l.operator || '—')}</td>
        <td style="max-width:320px;line-height:1.55;">${esc(l.reason || '—')}</td>
        <td class="nowrap">${esc(l.createdAt || '—')}</td>
      </tr>`;
    }).join('');
    const roleBox = isSuper
      ? `<div class="adm-risk-strip">${icon('shield', 'icon-sm')}<div><b>当前角色：财务主管 / 超管。</b>如需解除逾期账单引发的双冻结，请前往「月结佣金账单管理」对指定逾期账单执行「解除冻结（特批展期）」，必填展期截止日与不少于 5 字原因，并追加 <code>MANUAL_EXTEND_UNFREEZE</code> 审计日志。</div><button class="btn btn-primary btn-sm" style="margin-left:auto;white-space:nowrap;" data-action="p13-go-bills">前往月结佣金账单管理 &gt;</button></div>`
      : `<div class="adm-deny-box">${icon('lock')}<div><b>当前角色：平台财务。</b>仅可查看风控与展期日志；「解除冻结（特批展期）」仅财务主管 / 超管可操作，当前角色下该功能入口已隐藏，后端接口同步拒绝越权调用（TC-COM-09）。</div></div>`;
    const page = `${App.admCrumb(['财务结算', '风控与审计', '佣金风控与展期日志'])}
      ${adminHead('佣金风控与展期日志', '只读展示 SUPPLIER_PENALTY_LOG（只插不改）：系统按账单自动双冻结/解冻与超管特批展期全量留痕。每月 16 日 00:05 首次执行逾期扫描，此后每日 00:05 幂等补扫；展期到期日次日 00:05 仍未结清将自动重新纳入并重新冻结（AUTO_EXTEND_REFREEZE）。', readonlyTag('只读审计日志'))}
      ${strip}
      ${roleBox}
      <div class="adm-card">
        <div class="adm-tabs-row"><div class="adm-section-title" style="margin-bottom:0;">处罚与解冻审计日志</div><span class="at-hint">${icon('info', 'icon-sm')} 日志按最新操作倒序展示 · 共 ${logs.length} 条</span></div>
        <div class="table-wrap"><table class="el-table compact adm-table">
          <thead><tr><th>日志编号</th><th>触发源</th><th>供应商</th><th>关联账单号</th><th>展期截止日</th><th>操作人</th><th>原因</th><th>时间</th></tr></thead>
          <tbody>${trs || `<tr><td colspan="8">${emptyState('暂无风控处罚与展期日志')}</td></tr>`}</tbody>
        </table></div>
        <div class="list-footer"><span>触发源说明：AUTO_OVERDUE 逾期自动双冻结 · AUTO_PAID_RELEASE 结清自动解冻 · MANUAL_EXTEND_UNFREEZE 特批展期解冻 · AUTO_EXTEND_REFREEZE 展期到期重冻</span><span>系统时区：Asia/Shanghai（东八区）</span></div>
      </div>`;
    return App.admShell('finance', 'riskLog', page);
  };
  App.actions['p13-go-bills'] = () => { App.ui.p12.tab = 'bills'; App.navigate('adminCommissionBills'); };

  /* ============================================================
     P14 · 管理端存量页面增强（后台首页 / 信用订单售后管理 / 供应商列表与编辑 / 角色管理）
     ============================================================ */
  App.views.adminP14 = function (params) {
    const sub = (params && params.sub) || App.ui.p14.sub || 'dashboard';
    App.ui.p14.sub = sub;
    if (sub === 'aftersales') return renderAdminAftersales();
    if (sub === 'suppliers') return renderAdminSuppliers();
    if (sub === 'supplierEdit') return renderAdminSupplierEdit();
    if (sub === 'roles') return renderAdminRoles();
    return renderAdminDashboard();
  };
  function adminP14Shell(kind) {
    const map = { dashboard: ['panel', 'dashboard'], aftersales: ['order', 'creditAftersale'], suppliers: ['user', 'supplierList'], supplierEdit: ['user', 'supplierList'], roles: ['system', 'roles'] };
    return map[kind] || ['panel', 'dashboard'];
  }

  /* ---- P14-3 后台首页 ---- */
  function renderAdminDashboard() {
    const [module, side] = adminP14Shell('dashboard');
    const isSuper = App.state.demo.adminRole === 'supervisor';
    const roleLabel = isSuper ? '财务主管 / 超管' : '平台财务';
    const userName = isSuper ? '张主管' : '李会计';
    const pendingCom = pendingComVouchersAll().length;
    const frozen = frozenSuppliersAll().length;
    const pendingAfs = pendingRefundList().length;
    const overdueBills = overdueCreditBillsAll().length;
    const overdueAccs = overdueFrozenAccounts().length;
    const extCount = activeExtBillsAll().length;
    const creditWaitShip = DB.ORDERS.filter(o => o.payType === 'CREDIT' && o.status === 'WAIT_SHIP').length;
    const creditWaitReceive = DB.ORDERS.filter(o => o.payType === 'CREDIT' && o.status === 'WAIT_RECEIVE').length;
    const todos = [
      { key: 'vouchers', label: '待审核佣金凭证', num: pendingCom, icon: 'doc', cls: pendingCom ? 'warn' : '', sub: '供应商已上传、等待平台财务审核核销' },
      { key: 'risk', label: '佣金逾期冻结店铺', num: frozen, icon: 'lock', cls: frozen ? 'danger' : '', sub: '信用收单 + 我的钱包提现双冻结' },
      { key: 'aftersales', label: '处理中的信用售后', num: pendingAfs, icon: 'refresh', cls: pendingAfs ? 'warn' : '', sub: '待供应商审核 / 客服介入冻结自动收货' },
      { key: 'creditBills', label: '信用应收逾期账单', num: overdueBills, icon: 'order', cls: overdueBills ? 'warn' : '', sub: '平台只读监控，不代供应商核销货款' },
      { key: 'creditAccounts', label: '授信逾期冻结账户', num: overdueAccs, icon: 'user', cls: overdueAccs ? 'danger' : '', sub: '仅冻结归属门店信用下单，不影响其他店' },
      { key: 'commission', label: '展期中佣金账单', num: extCount, icon: 'clock', cls: extCount ? '' : '', sub: '展期内跳过逾期扫描，到期次日自动重冻' },
      { key: 'creditOrders', label: '信用订单待发货', num: creditWaitShip, icon: 'truck', cls: '', sub: '待供应商录入发货信息并提交发货' },
      { key: 'creditReceive', label: '信用订单待收货', num: creditWaitReceive, icon: 'truck', cls: '', sub: '发货后 15 天自动确认收货（每日 00:15）' }
    ].map(t => `<button class="dash-todo ${t.cls}" data-action="p14-todo" data-todo="${t.key}" title="${esc(t.sub)}"><span class="dt-icon">${icon(t.icon, 'icon-lg')}</span><span class="dt-body"><span class="dt-label">${t.label}</span><span class="dt-num" style="display:block;">${t.num}</span></span><span class="dt-arrow">${icon('chevron-right', 'icon-sm')}</span></button>`).join('');
    const logs = (App.state.penaltyLogs || []).map(l => { const meta = App.PENALTY_LABEL[l.source] || { label: l.source, type: 'info' }; return `<div class="dash-list-row"><div><b>${meta.label}</b> · ${esc(l.billNo || '')}<div class="dl-time">${esc(l.reason || '')}</div></div><div class="dl-time nowrap">${esc(l.createdAt)}</div></div>`; }).join('');
    const pendingV = pendingComVouchersAll().map(v => `<div class="dash-list-row"><div><b>${v.voucherNo}</b> · ${esc(DB.SUPPLIERS[v.supplierId].short)}<div class="dl-time">申报 ${money(v.voucherAmount)} · 打款 ${v.payDate} · 待审核</div></div><button class="link-btn text-sm" data-action="p14-todo" data-todo="vouchers">去审核 &gt;</button></div>`).join('');
    const quick = `<div class="dash-quick-links">${[['财务结算 · 月结佣金账单', 'commission'], ['风控与展期日志', 'risk'], ['信用监控 · 授信监控', 'creditAccounts'], ['信用监控 · 应收账单', 'creditBills'], ['信用订单售后管理', 'aftersales'], ['供应商列表', 'suppliers'], ['角色管理 · 权限隔离', 'roles']].map(([label, key]) => `<button class="dash-quick" data-action="p14-todo" data-todo="${key}">${icon('arrow-right', 'icon-sm')}${label}</button>`).join('')}</div>`;
    const page = `${App.admCrumb(['我的面板', '后台首页'])}
      ${adminHead('后台首页', '冀贸易通平台后台管理中心 · 我的待办与经营概览', readonlyTag('演示业务日：' + today()))}
      <div class="dash-welcome"><div><div class="dw-title">下午好，${userName}（${roleLabel}）</div><div class="dw-sub">当前业务演示日 ${today()}（东八区）· 系统运行正常 · 定时任务：每日 00:05 逾期补扫 / 每日 00:15 自动确认收货 / 每月 1 日 02:00 月结出账</div></div><div class="flex-center gap-8"><span class="tag ${isSuper ? 'tag-primary' : 'tag-warning'}">${isSuper ? '可核销 · 可特批展期' : '可核销 · 无特批展期权限'}</span></div></div>
      <div class="adm-card"><div class="adm-section-title">我的待办</div><div class="dash-todo-grid">${todos}</div></div>
      <div class="dash-two-col">
        <div class="adm-card"><div class="adm-section-title">最近风控与核销动态</div>${logs || '<div class="muted text-sm">暂无动态</div>'}</div>
        <div class="adm-card"><div class="adm-section-title">待审核佣金凭证</div>${pendingV || '<div class="muted text-sm">当前没有待审核的佣金缴费凭证</div>'}<div class="adm-section-title" style="margin-top:14px;">快捷入口</div>${quick}</div>
      </div>`;
    return App.admShell(module, side, page);
  }
  App.actions['p14-todo'] = (d) => {
    const k = d.todo;
    if (k === 'vouchers') { App.ui.p12.tab = 'vouchers'; App.ui.p12.voucherStatus = 'all'; App.navigate('adminCommissionBills'); }
    else if (k === 'risk') App.navigate('adminRiskLog');
    else if (k === 'aftersales') { App.ui.p14.sub = 'aftersales'; App.navigate('adminP14', { sub: 'aftersales' }); }
    else if (k === 'creditBills') App.navigate('adminCreditBills');
    else if (k === 'creditAccounts') App.navigate('adminCreditAccounts');
    else if (k === 'commission') { App.ui.p12.tab = 'bills'; App.navigate('adminCommissionBills'); }
    else if (k === 'creditOrders') App.navigate('adminPlaceholder', { module: 'order', sideKey: 'orderList', title: '订单列表（存量 · 信用订单筛选）', group: '订单管理' });
    else if (k === 'creditReceive') App.navigate('adminPlaceholder', { module: 'order', sideKey: 'orderList', title: '订单列表（存量 · 信用订单筛选）', group: '订单管理' });
    else if (k === 'suppliers') { App.ui.p14.sub = 'suppliers'; App.navigate('adminP14', { sub: 'suppliers' }); }
    else if (k === 'roles') { App.ui.p14.sub = 'roles'; App.navigate('adminP14', { sub: 'roles' }); }
  };

  /* ---- P14-1 订单管理 -> 信用订单售后管理 ---- */
  function filteredRefunds() {
    const f = App.ui.p14;
    return DB.REFUNDS.filter(r => {
      const o = App.order(r.orderNo) || {};
      if (f.afsStage !== 'all' && r.stage !== f.afsStage) return false;
      if (f.afsStatus !== 'all' && r.status !== f.afsStatus) return false;
      if (f.afsNo && !`${r.refundNo} ${r.orderNo}`.toLowerCase().includes(f.afsNo.trim().toLowerCase())) return false;
      return true;
    }).slice().sort((a, b) => String(b.applyTime).localeCompare(String(a.applyTime)));
  }
  function refundStatusTag(status) {
    const map = { PENDING_AUDIT: ['待供应商审核', 'primary'], WAIT_RETURN: ['待买家寄回', 'warning'], APPROVED: ['已同意退款', 'success'], REJECTED: ['已驳回', 'danger'], BUYER_CANCELLED: ['买家已撤销', 'info'] };
    const [l, t] = map[status] || [status, 'info']; return tag(l, t);
  }
  function renderAdminAftersales() {
    const [module, side] = adminP14Shell('aftersales');
    const f = App.ui.p14, rows = filteredRefunds();
    const trs = rows.map(r => {
      const o = App.order(r.orderNo) || {};
      const canFreeze = r.stage === 'PRE_CONFIRM' && o.status === 'WAIT_RECEIVE';
      const pending = ['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status);
      let freezeHtml = '<span class="muted">—</span>';
      if (canFreeze) freezeHtml = o.autoConfirmFrozenByCS
        ? `<button class="link-btn orange" data-action="p14-afs-toggle-freeze" data-refund="${r.refundNo}">解除冻结</button><div class="sub-line">客服已介入冻结</div>`
        : `<button class="link-btn" data-action="p14-afs-toggle-freeze" data-refund="${r.refundNo}">冻结自动确认收货</button>`;
      return `<tr class="${pending ? 'row-warn' : ''}">
        <td><div class="bill-no">${r.refundNo}</div><div class="sub-line">申请 ${esc(r.applyTime)}</div></td>
        <td><div class="bill-no">${r.orderNo}</div><div class="sub-line">${esc(App.supplierName(r.supplierId))}</div></td>
        <td>${esc(App.buyerDisplayName(r.buyerId))}</td>
        <td>${r.stage === 'PRE_CONFIRM' ? tag('收货前 PRE_CONFIRM', 'primary') : tag('收货后 POST_CONFIRM', 'warning')}</td>
        <td>${r.refundType === 'REFUND_ONLY' ? '仅退款' : '退货退款'}</td>
        <td class="num">${money(r.goodsRefundAmount)}</td>
        <td class="num">${money(r.freightRefundAmount || 0)}</td>
        <td class="num"><b>${money(r.refundTotalAmount)}</b></td>
        <td>${refundStatusTag(r.status)}${r.status === 'APPROVED' ? `<div class="sub-line">信用释放 ${money(r.creditReleaseAmount || 0)}${r.overflowDelta > 0 ? ` · 溢收 ${money(r.overflowDelta)}` : ''}</div>` : ''}</td>
        <td style="max-width:230px;line-height:1.5;">${esc(r.reason || '—')}${r.auditRemark ? `<div class="sub-line">审核：${esc(r.auditRemark)}</div>` : ''}</td>
        <td>${freezeHtml}</td>
        <td class="ops"><button class="link-btn" data-action="p14-afs-detail" data-refund="${r.refundNo}">查看详情</button></td>
      </tr>`;
    }).join('');
    const auditRows = App.state.adminAuditLogs.map(l => `<tr><td class="nowrap">${l.id}</td><td class="nowrap">${esc(l.time)}</td><td>${esc(l.operator)}</td><td>${esc(l.action)}</td><td><span class="bill-no">${esc(l.target)}</span></td><td>${esc(l.detail)}</td></tr>`).join('');
    const page = `${App.admCrumb(['订单管理', '信用订单售后管理'])}
      ${adminHead('信用订单售后管理', '一期必建 · 信用订单专属售后退款单（ORDER_REFUND）查询与客服介入。可对「待收货 + 收货前售后」订单冻结 / 解除冻结自动确认收货（写审计日志）；收货后售后仅在确认收货后 15 天售后期内可申请。', `<span class="read-tag">客服介入 · 写审计日志</span>`)}
      <div class="adm-card">
        <div class="adm-filter-bar">
          <div class="filter-item"><label>售后单号/订单号：</label><input class="input input-wide" id="p14-afsNo" placeholder="RFD... / ORD..." value="${esc(f.afsNo)}" data-enter="p14-afs-search"></div>
          <div class="filter-item"><label>归属阶段：</label><select class="select" id="p14-afsStage" data-change="p14-afs-filter"><option value="all" ${f.afsStage === 'all' ? 'selected' : ''}>全部</option><option value="PRE_CONFIRM" ${f.afsStage === 'PRE_CONFIRM' ? 'selected' : ''}>收货前 PRE_CONFIRM</option><option value="POST_CONFIRM" ${f.afsStage === 'POST_CONFIRM' ? 'selected' : ''}>收货后 POST_CONFIRM</option></select></div>
          <div class="filter-item"><label>售后状态：</label><select class="select" id="p14-afsStatus" data-change="p14-afs-filter"><option value="all" ${f.afsStatus === 'all' ? 'selected' : ''}>全部</option><option value="PENDING_AUDIT" ${f.afsStatus === 'PENDING_AUDIT' ? 'selected' : ''}>待供应商审核</option><option value="APPROVED" ${f.afsStatus === 'APPROVED' ? 'selected' : ''}>已同意退款</option><option value="REJECTED" ${f.afsStatus === 'REJECTED' ? 'selected' : ''}>已驳回</option><option value="WAIT_RETURN" ${f.afsStatus === 'WAIT_RETURN' ? 'selected' : ''}>待买家寄回</option></select></div>
          <div class="filter-item"><button class="btn btn-primary btn-sm" data-action="p14-afs-search">${icon('search', 'icon-sm')}搜索</button><button class="btn btn-sm" data-action="p14-afs-reset">重置</button></div>
        </div>
        <div class="adm-toolbar"><div class="at-left"><span class="at-hint">${icon('info', 'icon-sm')}共 ${rows.length} 张信用售后单 · 同一订单同一时刻仅允许 1 张处理中售后单；收货前最多发起 3 次，最多顺延 2 次（每次 48 小时）</span></div><div class="at-right">${readonlyTag('售后审核由供应商完成 · 平台仅查看与客服介入冻结自动收货')}</div></div>
        <div class="table-wrap"><table class="el-table compact adm-table">
          <thead><tr><th>售后单号</th><th>关联订单号</th><th>分销商</th><th>归属阶段</th><th>售后类型</th><th class="num">商品退款额</th><th class="num">退运费额</th><th class="num">退款总计</th><th>状态</th><th>申请原因 / 审核意见</th><th>客服冻结自动收货</th><th>操作</th></tr></thead>
          <tbody>${trs || `<tr><td colspan="12">${emptyState('暂无符合条件的信用售后单')}</td></tr>`}</tbody>
        </table></div>
        <div class="list-footer"><span>客服介入冻结后，每日 00:15 自动确认收货任务将跳过本单；解除冻结后补足至少 48 小时收货窗口并写审计日志。</span><span>数据更新时间：${App.simNow()}</span></div>
      </div>
      <div class="adm-card">
        <div class="adm-tabs-row"><div class="adm-section-title" style="margin-bottom:0;">客服介入审计日志（只插不改）</div><span class="at-hint">${icon('lock', 'icon-sm')} 共 ${App.state.adminAuditLogs.length} 条 · 不支持编辑 / 删除</span></div>
        <div class="table-wrap"><table class="el-table compact adm-table"><thead><tr><th>日志编号</th><th>时间</th><th>操作人</th><th>操作</th><th>目标单据</th><th>说明</th></tr></thead><tbody>${auditRows}</tbody></table></div>
      </div>`;
    return App.admShell(module, side, page);
  }
  function collectP14Afs() { const f = App.ui.p14, g = id => { const el = App.$('#' + id); return el ? el.value : null; }; if (g('p14-afsNo') != null) f.afsNo = g('p14-afsNo'); if (g('p14-afsStage') != null) f.afsStage = g('p14-afsStage'); if (g('p14-afsStatus') != null) f.afsStatus = g('p14-afsStatus'); }
  App.actions['p14-afs-filter'] = () => { collectP14Afs(); App.refresh(); };
  App.actions['p14-afs-search'] = () => { collectP14Afs(); App.refresh(); };
  App.actions['p14-afs-reset'] = () => { Object.assign(App.ui.p14, { afsNo: '', afsStage: 'all', afsStatus: 'all' }); App.refresh(); };
  App.actions['p14-afs-detail'] = (d) => App.modals.refundDetail({ refundNo: d.refund });
  App.actions['p14-afs-toggle-freeze'] = (d) => {
    const r = App.refund(d.refund); if (!r) return; const o = App.order(r.orderNo); if (!o || o.status !== 'WAIT_RECEIVE') { App.toast('仅待收货且收货前售后的订单可冻结/解除冻结自动确认收货', 'warning', 2600); return; }
    const willFreeze = !o.autoConfirmFrozenByCS;
    App.confirmModal({
      title: willFreeze ? '冻结自动确认收货' : '解除冻结自动确认收货', type: 'warning', okText: willFreeze ? '确认冻结' : '确认解除冻结',
      body: willFreeze ? `确认对订单 <b>${o.orderNo}</b>（售后单 <b>${r.refundNo}</b>）执行客服介入，冻结 15 天自动确认收货吗？<br>冻结后每日 00:15 自动确认收货任务将跳过本单，避免售后未处理完即自动收货；本次操作将写入管理端审计日志。` : `确认解除订单 <b>${o.orderNo}</b> 的自动收货冻结吗？<br>解除后系统将补足至少 48 小时收货窗口（原自动收货截止日：${o.autoConfirmDeadline} 或之后），本次操作将写入管理端审计日志。`,
      onOk() {
        o.autoConfirmFrozenByCS = willFreeze;
        if (!willFreeze) {
          const minDl = addDays(today(), 2);
          if (dateOnly(o.autoConfirmDeadline) < minDl) o.autoConfirmDeadline = minDl + ' 15:30:00';
        }
        App.state.adminAuditLogs.unshift({ id: 'AL' + today().replace(/-/g, '') + String(App.state.adminAuditLogs.length + 1).padStart(4, '0'), time: App.simNow(), operator: App.state.demo.adminRole === 'supervisor' ? '客服主管 / 超管 张主管' : '客服 陈晨', action: willFreeze ? '客服介入 · 冻结自动确认收货' : '客服解除冻结自动确认收货', target: r.refundNo, detail: willFreeze ? `订单 ${o.orderNo} 已暂停每日 00:15 自动确认收货扫描；原因：收货前售后 ${r.refundNo} 尚在处理中，需客服介入保障买家权益。` : `订单 ${o.orderNo} 已解除自动收货冻结，自动收货截止时间更新为 ${o.autoConfirmDeadline}（补足至少 48 小时收货窗口）。` });
        App.refresh(); App.toast(willFreeze ? '已冻结自动确认收货，并写入客服介入审计日志' : '已解除自动收货冻结，已补足至少 48 小时窗口并写入审计日志', 'success', 3200);
      }
    });
  };

  /* ---- P14-2 用户管理 -> 供应商列表 & 编辑 ---- */
  function filteredAdminSuppliers() {
    const f = App.ui.p14;
    return Object.values(DB.SUPPLIERS).filter(s => {
      if (f.supQ && !`${s.name} ${s.contact}`.toLowerCase().includes(f.supQ.trim().toLowerCase())) return false;
      if (f.supStatus !== 'all' && s.shopStatus !== f.supStatus) return false;
      const risk = isComFrozen(s) ? 'frozen' : 'normal';
      if (f.supRisk !== 'all' && f.supRisk !== risk) return false;
      return true;
    });
  }
  function renderAdminSuppliers() {
    const [module, side] = adminP14Shell('suppliers'); const f = App.ui.p14; const rows = filteredAdminSuppliers();
    const trs = rows.map(s => {
      const frozen = isComFrozen(s);
      const accCount = DB.ACCOUNTS.filter(a => a.supplierId === s.id).length;
      return `<tr class="${frozen ? 'row-warn' : ''}">
        <td><div class="flex-center gap-8"><span class="thumb ${s.id === 'yutai' ? 'thumb-gift' : s.id === 'huaxin' ? 'thumb-mortar' : 'thumb-grain'}" style="width:32px;height:32px;font-size:13px;">${esc(s.logoChar)}</span><div><div class="supplier-name">${esc(s.name)}</div><div class="sub-line">${esc(s.subjectType)}主体 · 联系人 ${esc(s.contact)} ${esc(s.phone)}</div></div></div></td>
        <td>${s.shopStatus === '正常' ? tag('正常', 'success') : tag('下线', 'info')}<div class="sub-line">店铺状态（存量字段）</div></td>
        <td>${frozen ? tag('佣金逾期冻结', 'danger') : tag('正常', 'success')}<div class="sub-line" style="${frozen ? 'color:#D05252;' : ''}">${frozen ? '信用收单 · 我的钱包提现双冻结' : '未触发佣金逾期风控'}</div></td>
        <td class="num"><b class="num">${rateText(s.commissionRate)}</b><div class="sub-line">store[commission_rate]</div></td>
        <td class="center">${accCount} 户</td>
        <td class="ops"><button class="link-btn" data-action="p14-sup-edit" data-sup="${s.id}">编辑</button></td>
      </tr>`;
    }).join('');
    const page = `${App.admCrumb(['用户管理', '供应商列表'])}
      ${adminHead('供应商列表', '存量页面增强：新增只读列「信用/提现风控状态」，与原有「店铺状态：正常/下线」分列展示；编辑页「平台服务费（store[commission_rate]）」旁增加快照口径提示。', `<span class="read-tag">${icon('lock', 'icon-sm')}信用/提现风控状态只读 · 由佣金逾期机制维护</span>`)}
      <div class="adm-card">
        <div class="adm-filter-bar">
          <div class="filter-item"><label>供应商名称：</label><input class="input input-wide" id="p14-supQ" placeholder="企业名称 / 联系人" value="${esc(f.supQ)}" data-enter="p14-sup-search"></div>
          <div class="filter-item"><label>店铺状态：</label><select class="select" id="p14-supStatus" data-change="p14-sup-filter"><option value="all" ${f.supStatus === 'all' ? 'selected' : ''}>全部</option><option value="正常" ${f.supStatus === '正常' ? 'selected' : ''}>正常</option><option value="下线" ${f.supStatus === '下线' ? 'selected' : ''}>下线</option></select></div>
          <div class="filter-item"><label>信用/提现风控状态：</label><select class="select" id="p14-supRisk" data-change="p14-sup-filter"><option value="all" ${f.supRisk === 'all' ? 'selected' : ''}>全部</option><option value="normal" ${f.supRisk === 'normal' ? 'selected' : ''}>正常</option><option value="frozen" ${f.supRisk === 'frozen' ? 'selected' : ''}>佣金逾期冻结</option></select></div>
          <div class="filter-item"><button class="btn btn-primary btn-sm" data-action="p14-sup-search">${icon('search', 'icon-sm')}搜索</button><button class="btn btn-sm" data-action="p14-sup-reset">重置</button></div>
          <div style="margin-left:auto;">${exportBtn('p14-sup-export')}</div>
        </div>
        <div class="adm-risk-strip amber">${icon('info', 'icon-sm')}<div><b>字段隔离提醒：</b>「店铺状态：正常/下线」为存量运营开关；「信用/提现风控状态」为月结佣金逾期自动双冻结/解冻结果（只读），二者分列展示、互不替代。修改平台服务费仅对后续新单生效，不回刷历史信用单。</div></div>
        <div class="table-wrap"><table class="el-table compact adm-table">
          <thead><tr><th>供应商名称</th><th>店铺状态（存量）</th><th>信用/提现风控状态（只读）</th><th class="num">平台服务费</th><th class="center">授信账户数</th><th>操作</th></tr></thead>
          <tbody>${trs || `<tr><td colspan="6">${emptyState('暂无符合条件的供应商')}</td></tr>`}</tbody>
        </table></div>
        <div class="list-footer"><span>共 ${rows.length} 家供应商 · 风控状态变更记录见「财务结算 → 风控与审计 → 佣金风控与展期日志」</span><span>数据更新时间：${App.simNow()}</span></div>
      </div>`;
    return App.admShell(module, side, page);
  }
  function collectP14Sup() { const f = App.ui.p14, g = id => { const el = App.$('#' + id); return el ? el.value : null; }; if (g('p14-supQ') != null) f.supQ = g('p14-supQ'); if (g('p14-supStatus') != null) f.supStatus = g('p14-supStatus'); if (g('p14-supRisk') != null) f.supRisk = g('p14-supRisk'); }
  App.actions['p14-sup-filter'] = () => { collectP14Sup(); App.refresh(); };
  App.actions['p14-sup-search'] = () => { collectP14Sup(); App.refresh(); };
  App.actions['p14-sup-reset'] = () => { Object.assign(App.ui.p14, { supQ: '', supStatus: 'all', supRisk: 'all' }); App.refresh(); };
  App.actions['p14-sup-export'] = () => {
    const rows = filteredAdminSuppliers();
    App.downloadCSV('供应商列表_含信用风控状态.csv', ['供应商名称', '主体类型', '店铺状态', '信用/提现风控状态', '平台服务费率', '授信账户数', '联系人', '联系电话'], rows.map(s => [s.name, s.subjectType, s.shopStatus, isComFrozen(s) ? '佣金逾期冻结' : '正常', s.commissionRate + '%', DB.ACCOUNTS.filter(a => a.supplierId === s.id).length, s.contact, s.phone]));
  };
  App.actions['p14-sup-edit'] = (d) => { App.ui.p14.editSupplierId = d.sup; App.ui.p14.sub = 'supplierEdit'; App.navigate('adminP14', { sub: 'supplierEdit' }); };
  function renderAdminSupplierEdit() {
    const [module, side] = adminP14Shell('supplierEdit');
    const s = DB.SUPPLIERS[App.ui.p14.editSupplierId || 'yutai'] || DB.SUPPLIERS.yutai;
    const frozen = isComFrozen(s);
    const page = `${App.admCrumb(['用户管理', '供应商列表', '编辑供应商'])}
      ${adminHead('编辑供应商', `存量编辑页增强 · ${esc(s.name)}`, `<button class="btn btn-sm" data-action="p14-sup-edit-back">${icon('chevron-left', 'icon-sm')}返回供应商列表</button>`)}
      <div class="adm-card adm-form-card">
        <div class="adm-section-title">基础信息</div>
        <div class="form-row">
          <div class="form-item"><label class="form-label">供应商名称</label><input class="input" value="${esc(s.name)}" disabled></div>
          <div class="form-item"><label class="form-label">主体类型</label><input class="input" value="${esc(s.subjectType)}（企业认证主体）" disabled></div>
        </div>
        <div class="form-row">
          <div class="form-item"><label class="form-label">联系人</label><input class="input" value="${esc(s.contact)}" disabled></div>
          <div class="form-item"><label class="form-label">联系电话</label><input class="input" value="${esc(s.phone)}" disabled></div>
        </div>
        <div class="divider"></div>
        <div class="adm-section-title">经营与费率配置</div>
        <div class="form-item"><label class="form-label">店铺状态</label><div class="flex-center gap-16"><label class="radio"><input type="radio" name="supShopStatus" value="正常" ${s.shopStatus === '正常' ? 'checked' : ''}>正常</label><label class="radio"><input type="radio" name="supShopStatus" value="下线" ${s.shopStatus === '下线' ? 'checked' : ''}>下线</label><span class="form-help" style="margin-top:0;">存量运营开关，独立于右侧信用/提现风控状态</span></div></div>
        <div class="form-item">
          <label class="form-label"><span class="req">*</span>平台服务费（store[commission_rate]）</label>
          <div class="input-group" style="width:220px;"><input class="input" id="sup-rate" type="number" min="0.01" max="60" step="0.01" value="${Number(s.commissionRate).toFixed(2)}" style="border-radius:4px 0 0 4px;text-align:right;"><span class="addon" style="border-left:0;border-right:1px solid #DCDFE6;border-radius:0 4px 4px 0;order:2;">%</span></div>
          <div class="form-alert-note info-box amber mt-8" style="max-width:620px;">${icon('info', 'icon-sm')} <b>修改仅对后续新单生效，不回刷历史信用单。</b>确认收货计提统一取下单瞬间固化的行级 <code>commissionRateSnapshot</code>（下单时读取本配置并锁定），后续调整不影响历史订单的应收金额、到期日与佣金金额（EX-ORD-06）。当前有效范围：0% &lt; 佣金 ≤ 60%。</div>
          <div class="form-error hidden" id="sup-rate-err"></div>
        </div>
        <div class="form-item"><label class="form-label">信用/提现风控状态（只读）</label><div style="padding:9px 12px;border:1px solid #E5EAF0;border-radius:4px;background:#FAFBFD;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">${frozen ? tag('佣金逾期冻结', 'danger') : tag('正常', 'success')}<span class="text-sm muted">${frozen ? '当前店铺因月结佣金逾期被系统自动双冻结（信用收单 + 我的钱包提现）；结清核销或财务主管特批展期后自动解除。' : '当前未触发佣金逾期双冻结。'}</span></div><div class="form-help">该状态由平台月结佣金逾期自动双冻结/解冻机制维护，不在供应商编辑页手工修改；与店铺状态「正常/下线」严格分列。</div></div>
        <div class="flex-center gap-8 mt-16"><button class="btn btn-primary" data-action="p14-sup-save" data-sup="${s.id}">${icon('check', 'icon-sm')}保存供应商配置</button><button class="btn" data-action="p14-sup-edit-back">取消</button></div>
      </div>`;
    return App.admShell(module, side, page);
  }
  App.actions['p14-sup-edit-back'] = () => { App.ui.p14.sub = 'suppliers'; App.navigate('adminP14', { sub: 'suppliers' }); };
  App.actions['p14-sup-save'] = (d) => {
    const s = DB.SUPPLIERS[d.sup]; if (!s) return;
    const rateEl = App.$('#sup-rate'); const val = Number(rateEl.value); const err = App.$('#sup-rate-err');
    if (!isFinite(val) || val <= 0 || val > 60) { if (err) { err.classList.remove('hidden'); err.innerHTML = icon('warning', 'icon-sm') + '平台服务费须满足 0% < 佣金 ≤ 60%（最多两位小数）'; } rateEl.classList.add('is-error'); return; }
    if (err) err.classList.add('hidden'); rateEl.classList.remove('is-error');
    const checked = document.querySelector('input[name="supShopStatus"]:checked');
    const oldRate = s.commissionRate;
    s.commissionRate = round2(val); s.shopStatus = checked ? checked.value : s.shopStatus;
    App.ui.p14.sub = 'suppliers';
    App.navigate('adminP14', { sub: 'suppliers' });
    App.toast(`已保存「${s.name}」：平台服务费 ${oldRate}% → ${s.commissionRate}%，仅对后续新单生效，历史信用单不回刷`, 'success', 3400);
  };

  /* ---- P14-4 系统设置 -> 角色管理 ---- */
  function renderAdminRoles() {
    const [module, side] = adminP14Shell('roles');
    const rows = DB.ROLES.map(r => `<tr class="${r.newRole ? 'row-warn' : ''}">
      <td><span class="role-name">${r.newRole ? `<span class="badge blue" style="min-width:30px;height:18px;font-size:10px;">新增</span>` : ''}${esc(r.name)}</span>${r.builtin ? '<span class="sub-line" style="display:inline;margin-left:6px;">内置</span>' : ''}</td>
      <td><span class="role-code">${esc(r.code)}</span></td>
      <td class="center">${r.users}</td>
      <td>${esc(r.count)}<div class="sub-line">${esc(r.desc)}</div></td>
      <td>${r.canVerify ? `<span class="perm-badge-yes">${icon('check', 'icon-sm')}已授权</span>` : `<span class="perm-badge-no">${icon('close', 'icon-sm')}未授权</span>`}</td>
      <td>${r.canExtend ? `<span class="perm-badge-yes">${icon('check', 'icon-sm')}已授权</span>` : `<span class="perm-badge-no">${icon('close', 'icon-sm')}未授权</span>`}</td>
      <td>${r.active ? tag('启用', 'success') : tag('停用', 'info')}</td>
      <td class="ops"><button class="link-btn" data-action="p14-role-perm" data-role="${r.id}">权限设置</button></td>
    </tr>`).join('');
    const page = `${App.admCrumb(['系统设置', '角色管理'])}
      ${adminHead('角色管理', '存量 RBAC 角色树新增「平台财务」「财务主管」两个财务结算角色。点击「权限设置」可预览菜单树中「月结佣金核销」与「解除冻结（特批展期）」的勾选隔离差异。', `<button class="btn btn-primary btn-sm" data-action="p14-role-perm" data-role="finance">${icon('eye', 'icon-sm')}预览「平台财务」权限设置</button>`)}
      <div class="adm-card">
        <div class="adm-risk-strip">${icon('info', 'icon-sm')}<div><b>角色隔离要点：</b>「平台财务」可查看全平台佣金账单、配置平台对公账户、审核核销缴费回单与主动登记核销，但<b>不可执行特批展期</b>；「财务主管 / 超管」额外拥有「解除冻结（特批展期）」权限，每次操作必填展期截止日与不少于 5 字原因并强留痕。</div></div>
        <div class="table-wrap"><table class="el-table compact adm-table">
          <thead><tr><th>角色名称</th><th>角色标识</th><th class="center">用户数</th><th>权限范围</th><th>月结佣金核销 / 主动核销</th><th>解除冻结（特批展期）</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        <div class="list-footer"><span>共 ${DB.ROLES.length} 个角色 · 角色权限与后台菜单树、接口鉴权同源；点击「权限设置」为只读预览，不修改真实权限</span><span>财务结算模块于本一期新增为第 7 个顶级模块</span></div>
      </div>`;
    return App.admShell(module, side, page);
  }
  App.actions['p14-role-perm'] = (d) => App.modals.rolePerm({ roleId: d.role });

  /* ---- 管理端存量占位页 ---- */
  App.views.adminPlaceholder = function (params) {
    const module = params.module || 'goods'; const side = params.sideKey || ''; const title = params.title || '存量页面'; const group = params.group || '';
    const page = `${App.admCrumb([group || '系统', title])}
      ${adminHead(title, '管理端存量页面占位 · 不在本期信用交易改造范围内')}
      <div class="adm-card"><div class="placeholder-card" style="padding:56px 20px;"><div class="ph-icon">${icon('doc', 'icon-xl')}</div><h3>${esc(title)}</h3><p>${group ? esc(group) + ' · ' : ''}该页面为平台后台存量功能，本原型保留菜单骨架与页面占位，便于评审确认「财务结算」第 7 模块及信用订单售后管理等新增入口的落位。</p><div class="mt-16"><button class="btn btn-sm" data-action="adm-module" data-module="finance">前往财务结算 · 信用监控（只读）</button></div></div></div>`;
    return App.admShell(module, side, page);
  };
})();
