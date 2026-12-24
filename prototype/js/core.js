/* ============================================================
   core.js：应用状态、业务派生计算、三端外壳、Demo Bar、路由、弹窗基础能力
   ============================================================ */
(function () {
  const DB = window.JMT_DATA;
  const App = window.App = {
    views: {}, actions: {}, modals: {},
    state: null, ui: null, _dataReady: false
  };
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------------- 基础工具 ---------------- */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function num(n, digits = 2) {
    const v = Number(n || 0);
    return v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }
  function money(n) {
    const v = round2(Number(n || 0));
    return (v < 0 ? '-¥' : '¥') + num(Math.abs(v));
  }
  function moneySigned(n) {
    const v = round2(Number(n || 0));
    if (v > 0) return '+¥' + num(v);
    if (v < 0) return '-¥' + num(Math.abs(v));
    return '¥0.00';
  }
  function icon(name, cls = '') { return `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`; }
  function tag(text, type = 'info', extra = '') { return `<span class="tag tag-${type}" ${extra}>${text}</span>`; }
  function parseDate(s) {
    const p = String(s || '').slice(0, 10).split('-').map(Number);
    return Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1);
  }
  function fmtDateUTC(ms) {
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }
  function addDays(dateStr, days) { return fmtDateUTC(parseDate(dateStr) + days * 86400000); }
  function dateOnly(s) { return String(s || '').slice(0, 10); }
  function daysBetween(a, b) { return Math.round((parseDate(b) - parseDate(a)) / 86400000); }
  function maxDate(a, b) { return parseDate(a) >= parseDate(b) ? dateOnly(a) : dateOnly(b); }
  function minDate(a, b) { return parseDate(a) <= parseDate(b) ? dateOnly(a) : dateOnly(b); }
  function today() { return DB.TODAY; }
  function simNow() { return App.state.clock; }
  function genNo(prefix, pad = 6) {
    const seqKey = prefix;
    App.state.seq[seqKey] = (App.state.seq[seqKey] || 0) + 1;
    const d = today().replace(/-/g, '');
    return prefix + d + String(App.state.seq[seqKey]).padStart(pad, '0');
  }
  function formatAcct(no) {
    const s = String(no || '').replace(/\D/g, '');
    return s.replace(/(\d{4})(?=\d)/g, '$1 ');
  }
  function tail4(no) { return String(no || '').replace(/\D/g, '').slice(-4); }
  // 订单明细行统一行 ID：第 idx 行（从 0 起）→ L-0001 / L-0002 …；计佣、退佣、快照均以此为准
  function orderLineId(idx) { return 'L-' + String(Number(idx) + 1).padStart(4, '0'); }
  function copyText(text, tip) {
    const done = () => App.toast(tip || '已复制到剪贴板', 'success', 1800);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(text)).then(done).catch(() => fallbackCopy(String(text), done));
    } else fallbackCopy(String(text), done);
  }
  function fallbackCopy(text, done) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done();
    } catch (e) { App.toast('复制失败，请手动选择文本复制', 'warning'); }
  }
  function emptyState(text = '暂无数据~') {
    return `<div class="empty"><svg width="86" height="70" viewBox="0 0 86 70" fill="none" aria-hidden="true"><rect x="19" y="10" width="46" height="50" rx="5" fill="#F2F5F9" stroke="#C9D3DF" stroke-width="1.5"/><path d="M28 23h28M28 31h20M28 39h14" stroke="#C2CDDA" stroke-width="2" stroke-linecap="round"/><circle cx="56" cy="48" r="11" fill="#fff" stroke="#B8C5D5" stroke-width="2"/><path d="m64 56 8 8" stroke="#B8C5D5" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="16" r="2" fill="#D9E2EC"/><circle cx="74" cy="24" r="2.5" fill="#E3E9F0"/></svg>${esc(text)}</div>`;
  }
  function toast(msg, type = 'info', duration = 3000) {
    const root = $('#toast-root');
    if (!root) return;
    const icons = { success: 'check', warning: 'warning', error: 'close', info: 'info' };
    const div = document.createElement('div');
    div.className = 'toast ' + type;
    div.innerHTML = `${icon(icons[type] || 'info', 'icon-sm')}<span>${esc(msg)}</span>`;
    while (root.children.length >= 4) root.removeChild(root.firstElementChild);
    root.appendChild(div);
    setTimeout(() => { div.classList.add('out'); setTimeout(() => div.remove(), 230); }, duration);
  }
  function downloadCSV(filename, headers, rows) {
    const csvEsc = v => {
      const s = String(v == null ? '' : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const content = '\uFEFF' + [headers.map(csvEsc).join(','), ...rows.map(r => r.map(csvEsc).join(','))].join('\r\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    App.toast(`已导出 ${filename}`, 'success', 2000);
  }

  Object.assign(App, { esc, round2, num, money, moneySigned, icon, tag, parseDate, addDays, dateOnly, daysBetween, maxDate, minDate, today, simNow, genNo, formatAcct, tail4, orderLineId, copyText, emptyState, toast, downloadCSV, $, $$ });

  /* ---------------- 状态初始化 ---------------- */
  App.state = {
    demo: { entryVerified: true, bankConfigured: true, commissionFreeze: 'overdue', settleMode: 'store_commission', adminRole: 'supervisor', demoCollapsed: false },
    route: { view: 'p03', params: {} },
    clock: '2027-02-05 15:30:00',
    seq: { ORD: 20, RFD: 5, VCH: 5, REC: 5, CREC: 3, CVCH: 3, PL: 5, CRD: 20, CHG: 20, CDT: 20 },
    penaltyLogs: [],
    bankAuditLogs: [],
    adminAuditLogs: [
      { id: 'AL2027020401', time: '2027-02-04 15:02:10', operator: '客服 陈晨', action: '查看售后单', target: 'RFD202702020001', detail: '核对收货前仅退款申请与凭证，订单当前物流状态：运输中' },
      { id: 'AL2026122002', time: '2026-12-20 15:31:20', operator: '供应商 王会计', action: '同意售后退款', target: 'RFD202612200001', detail: '收货后退货退款 ¥4,000.00；账单已核销，全部计入溢收待退，不释放信用额度' }
    ],
    modal: null
  };

  App.ui = {
    p03: { q: '', status: 'all', overdue: 'all' },
    p05: { tab: 'all', payType: 'all', voucherStatus: 'all', orderNo: '', trackingNo: '', receiver: '', startDate: '', endDate: '' },
    p06: { tab: 'bills', buyer: 'all', billNo: '', status: 'all', overdue: 'all', selectedBills: [], voucherNo: '', voucherStatus: 'all' },
    p07: { tab: 'bills', selectedBills: [], voucherFilter: 'all' },
    p08: { buyer: 'zhangsan', tab: 'all', payType: 'all', orderNo: '' },
    p09: { buyer: 'zhangsan', tab: 'credit', creditGroup: 'available', billSupplier: 'all', billSub: 'unpaid', voucherFilter: 'all', selectedBills: [], highlightBill: '' },
    p10: { tab: 'income', q: '', start: '', end: '', sector: 'all' },
    p11: {
      accSupplier: 'all', accBuyer: '', accStatus: 'all', accOverdue: 'all',
      billSupplier: 'all', billBuyer: '', billStatus: 'all', billOverdue: 'all', billNo: ''
    },
    p12: {
      tab: 'bills', billSupplier: 'all', billMonth: 'all', billStatus: 'all', selectedBills: [],
      voucherStatus: 'all', poolMonth: 'all', poolType: 'all', poolSupplier: 'all', poolDoc: ''
    },
    p14: { sub: 'dashboard', afsStage: 'all', afsStatus: 'all', afsNo: '', supStatus: 'all', supRisk: 'all', supQ: '', permRole: '' },
    cartStore: 'yutai',
    p02: { pay: null, addressId: null, delivery: '快递配送' }
  };
  App.state.ui = App.ui;

  /* ---------------- 数据访问与派生 ---------------- */
  function supplier(id) { return DB.SUPPLIERS[id]; }
  function buyer(id) { return DB.BUYERS[id]; }
  function account(id) { return DB.ACCOUNTS.find(a => a.id === id); }
  function accountBy(supplierId, buyerId) { return DB.ACCOUNTS.find(a => a.supplierId === supplierId && a.buyerId === buyerId); }
  function order(no) { return DB.ORDERS.find(o => o.orderNo === no); }
  function bill(no) { return DB.BILLS.find(b => b.billNo === no); }
  function voucher(no) { return DB.VOUCHERS.find(v => v.voucherNo === no); }
  function refund(no) { return DB.REFUNDS.find(r => r.refundNo === no); }
  function commissionBill(no) { return DB.COMMISSION_BILLS.find(b => b.commissionBillNo === no); }
  function commissionVoucher(no) { return DB.COMMISSION_VOUCHERS.find(v => v.voucherNo === no); }
  function buyerDisplayName(buyerId) { return (DB.BUYERS[buyerId] && DB.BUYERS[buyerId].displayName) || buyerId; }
  function buyerShortName(buyerId) { return (DB.BUYERS[buyerId] && DB.BUYERS[buyerId].short) || buyerId; }
  function supplierName(id) { return (DB.SUPPLIERS[id] && DB.SUPPLIERS[id].name) || id; }

  function recalcBill(b) {
    b.payableAmount = round2(b.originBillAmount - (b.refundDeductAmount || 0));
    b.unpaidAmount = Math.max(0, round2(b.payableAmount - (b.paidAmount || 0)));
    b.overflowAmount = Math.max(0, round2((b.paidAmount || 0) - b.payableAmount));
    if (b.payableAmount <= 0.004 && (b.paidAmount || 0) <= 0.004) b.billStatus = 'CANCELLED_BY_REFUND';
    else if ((b.paidAmount || 0) <= 0.004) b.billStatus = 'UNPAID';
    else if (b.unpaidAmount <= 0.004) b.billStatus = 'PAID';
    else b.billStatus = 'PARTIALLY_PAID';
    b.isOverdue = !!(b.dueDate < today() && (b.billStatus === 'UNPAID' || b.billStatus === 'PARTIALLY_PAID') && b.unpaidAmount > 0);
    return b;
  }
  function recalcAllBills() { DB.BILLS.forEach(recalcBill); }
  function refreshOverdue(buyerId, supplierId) {
    const acc = accountBy(supplierId, buyerId);
    if (!acc) return 0;
    const count = DB.BILLS.filter(b => b.supplierId === supplierId && b.buyerId === buyerId && b.isOverdue && b.unpaidAmount > 0).length;
    acc.overdueFrozen = count > 0;
    acc.overdueBillCount = count;
    return count;
  }
  function refreshAllOverdue() {
    DB.ACCOUNTS.forEach(a => refreshOverdue(a.buyerId, a.supplierId));
  }
  const BILL_STATUS_LABEL = { UNPAID: '未还', PARTIALLY_PAID: '部分已还', PAID: '已结清', CANCELLED_BY_REFUND: '售后全退作废' };
  function billStatusTag(b) {
    const map = { UNPAID: 'warning', PARTIALLY_PAID: 'primary', PAID: 'success', CANCELLED_BY_REFUND: 'info' };
    return tag(BILL_STATUS_LABEL[b.billStatus] || b.billStatus, map[b.billStatus] || 'info');
  }
  function billOverdueTag(b) {
    if (b.billStatus === 'PAID' || b.billStatus === 'CANCELLED_BY_REFUND') return tag('已结清', 'info');
    if (b.isOverdue) return tag('已逾期', 'danger');
    return tag('未逾期', 'success');
  }

  function creditStatusKey(acc) {
    if (!acc || acc.relationStatus !== 'ACTIVE' || !acc.creditEnabled) return 'unopened';
    const m = !!acc.manualFrozen, o = !!acc.overdueFrozen;
    if (m && o) return 'frozen';
    if (o) return 'overdue';
    if (m) return 'manual';
    return 'normal';
  }
  function creditStatusInfo(acc) {
    const key = creditStatusKey(acc);
    const overdueCount = DB.BILLS.filter(b => b.supplierId === acc.supplierId && b.buyerId === acc.buyerId && b.isOverdue && b.unpaidAmount > 0).length;
    const reasons = [];
    if (key === 'unopened') {
      if (acc.relationStatus !== 'ACTIVE') reasons.push('分销合作关系已解除，历史账单与还款入口仍保留');
      else if (acc.creditEnabled === false) reasons.push('供应商尚未开启信用下单，或已关闭授信');
      return { key, label: '未开启', tagType: 'info', reasons };
    }
    if (acc.manualFrozen) reasons.push('供应商手动冻结');
    if (acc.overdueFrozen) reasons.push(`逾期冻结（逾期账单 ${overdueCount || Math.max(1, acc.overdueBillCount || 0)} 笔）`);
    if (key === 'manual') return { key, label: '手动冻结', tagType: 'warning', reasons };
    if (key === 'overdue') return { key, label: '逾期冻结', tagType: 'danger', reasons };
    if (key === 'frozen') return { key, label: '已冻结', tagType: 'danger', reasons };
    return { key: 'normal', label: '正常', tagType: 'success', reasons };
  }
  // 买家视角有效授信状态（叠加店铺级佣金欠费冻结）
  function buyerCreditInfo(acc) {
    const base = creditStatusInfo(acc);
    const supFrozen = !!DB.SUPPLIERS[acc.supplierId].creditReceiveFrozen;
    if (base.key === 'unopened') return Object.assign({}, base, { group: 'frozen' });
    if (!supFrozen) return Object.assign({}, base, { group: base.key === 'normal' ? 'available' : 'frozen' });
    const reasons = base.reasons.slice();
    reasons.push('该店铺信用收单已暂停，暂不支持信用额度下单，店铺恢复后自动可用');
    if (base.key === 'normal') return { key: 'storeFrozen', label: '已冻结', tagType: 'danger', reasons, group: 'frozen' };
    return Object.assign({}, base, { label: base.key === 'frozen' ? '已冻结' : base.label, reasons, group: 'frozen' });
  }
  function availableOf(acc) { return Math.max(0, round2(Number(acc.creditLimit || 0) - Number(acc.usedCredit || 0))); }
  function overAmountOf(acc) { return Math.max(0, round2(Number(acc.usedCredit || 0) - Number(acc.creditLimit || 0))); }

  // 信用支付资格与提示（P02 使用）
  function creditUseInfo(supplierId, buyerId, amount, override = {}) {
    const acc = override.account || accountBy(supplierId, buyerId);
    if (!acc || acc.relationStatus !== 'ACTIVE' || (!acc.creditEnabled && !override.forceVisible)) {
      return { visible: false, usable: false, hintType: 'not_open', account: acc };
    }
    const storeFrozen = override.storeFrozen != null ? override.storeFrozen : !!DB.SUPPLIERS[supplierId].creditReceiveFrozen;
    const manualFrozen = override.manualFrozen != null ? override.manualFrozen : !!acc.manualFrozen;
    const overdueFrozen = override.overdueFrozen != null ? override.overdueFrozen : !!acc.overdueFrozen;
    const available = override.available != null ? round2(override.available) : availableOf(acc);
    const term = override.term != null ? override.term : acc.paymentTermDays;
    const base = { visible: true, account: acc, available, term, amount, remaining: Math.max(0, round2(available - amount)) };
    const storeCopy = '该店铺暂不支持信用额度下单，请使用在线支付';
    const manualCopy = '供应商已暂停您的信用额度，请联系供应商或改用在线支付';
    const overdueCopy = '您在该店有逾期未结清账单，请先完成还款核销';
    const combinedCopy = '账户信用已冻结（含逾期与供应商冻结），结清逾期后仍需供应商解冻';
    if (storeFrozen) return Object.assign(base, { usable: false, hintType: 'store', reason: storeCopy, reasonHtml: esc(storeCopy) });
    if (manualFrozen && overdueFrozen) return Object.assign(base, { usable: false, hintType: 'combined', reason: combinedCopy, reasonHtml: esc(combinedCopy) });
    if (manualFrozen) return Object.assign(base, { usable: false, hintType: 'manual', reason: manualCopy, reasonHtml: esc(manualCopy) });
    if (overdueFrozen) return Object.assign(base, { usable: false, hintType: 'overdue', reason: overdueCopy, reasonHtml: esc(overdueCopy) + '<a class="reason-link" data-action="go-repay-from-settle">去还款 &gt;</a>' });
    if (amount > available + 0.004) {
      const diff = round2(amount - available);
      const copy = `当前可用信用额度 ${money(available)} 不足支付本单（差额 ${money(diff)}），本期不支持混合支付，请减少采购量或改用在线支付`;
      return Object.assign(base, { usable: false, hintType: 'insufficient', diff, reason: copy, reasonHtml: esc(copy) });
    }
    return Object.assign(base, {
      usable: true, hintType: 'ok',
      desc: `可用 ${money(available)} · 确认收货后 ${term} 天到期`
    });
  }

  /* ---------------- 佣金场景与风控日志 ---------------- */
  const PENALTY_LABEL = {
    AUTO_OVERDUE: { label: '逾期自动双冻结', type: 'danger' },
    AUTO_PAID_RELEASE: { label: '结清自动解冻', type: 'success' },
    MANUAL_EXTEND_UNFREEZE: { label: '特批展期解冻', type: 'primary' },
    AUTO_EXTEND_REFREEZE: { label: '展期到期重冻', type: 'warning' }
  };
  function resolveBillingMonth(supplierId, billingMonth) {
    let m = billingMonth;
    for (let i = 0; i < 24; i++) {
      if (!DB.COMMISSION_BILLS.some(b => b.supplierId === supplierId && b.billingMonth === m)) break;
      const parts = m.split('-').map(Number);
      const next = new Date(parts[0], parts[1], 1);
      m = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
    }
    return m;
  }
  function commissionBillCalc(b) {
    // 口径：refundDeductTotal 为退佣冲减额（正数）；carryOverAmount 为上月负数结转额，统一按非正数存储（如 -300 表示抵扣 300 元）
    // 原始净额 rawNetAmount = 正向计提 − 退佣冲减 + 上月结转（负数结转即减少本期净额）
    b.rawNetAmount = round2((b.chargeTotal || 0) - (b.refundDeductTotal || 0) + (b.carryOverAmount || 0));
    b.payableAmount = Math.max(0, b.rawNetAmount);
    b.unpaidAmount = Math.max(0, round2(b.payableAmount - (b.paidAmount || 0)));
    if (b.payableAmount <= 0.004 && (b.paidAmount || 0) <= 0.004) b.billStatus = 'NO_PAYMENT_NEEDED';
    else if (b.paidAmount > 0 && b.unpaidAmount <= 0.004) b.billStatus = 'PAID';
    else if (b.paidAmount > 0) b.billStatus = 'PARTIALLY_PAID';
    else b.billStatus = 'UNPAID';
    b.isOverdue = !!(b.dueDate < today() && (b.billStatus === 'UNPAID' || b.billStatus === 'PARTIALLY_PAID') && b.unpaidAmount > 0);
    return b;
  }
  function recalcAllCommissionBills() { DB.COMMISSION_BILLS.forEach(commissionBillCalc); }
  function commissionBillDisplay(b) {
    if (b.billStatus === 'PAID') return { key: 'paid', label: '已结清', type: 'success' };
    if (b.billStatus === 'NO_PAYMENT_NEEDED') return { key: 'no_pay', label: '无需缴费', type: 'info' };
    if (b.extendDeadline && b.extendDeadline >= today() && b.unpaidAmount > 0) return { key: 'extended', label: `已展期(至${b.extendDeadline})`, type: 'primary' };
    if (b.isOverdue) return { key: 'overdue', label: '已逾期', type: 'danger' };
    if (b.billStatus === 'PARTIALLY_PAID') return { key: 'partial', label: '部分已缴', type: 'warning' };
    return { key: 'unpaid', label: '未缴', type: 'warning' };
  }
  function commissionBillEffectiveOverdue(b) {
    return b.unpaidAmount > 0 && b.dueDate < today() && (!b.extendDeadline || b.extendDeadline < today());
  }
  function activeOverdueCommissionBills(supplierId) {
    return DB.COMMISSION_BILLS.filter(b => (!supplierId || b.supplierId === supplierId) && commissionBillEffectiveOverdue(b));
  }
  function commissionBillsWithActiveExtension() {
    return DB.COMMISSION_BILLS.filter(b => b.unpaidAmount > 0 && b.extendDeadline && b.extendDeadline >= today());
  }
  function isSupplierFrozen(supplierId) {
    const s = supplier(supplierId);
    return !!(s && (s.creditReceiveFrozen || s.withdrawFrozen));
  }
  function commissionPendingVoucherCount(supplierId) {
    return DB.COMMISSION_VOUCHERS.filter(v => v.auditStatus === 'PENDING_AUDIT' && (!supplierId || v.supplierId === supplierId)).length;
  }
  function commissionBillDetails(billNo) {
    const b = commissionBill(billNo);
    if (!b) return [];
    return DB.COMMISSION_DETAILS.filter(d => d.billBindStatus === 'BILLED' && d.commissionBillNo === billNo);
  }
  function makePenaltyLog(source, supplierId, billNo, extendDeadline, operator, reason, createdAt) {
    return { logNo: genNo('PL'), source, supplierId, billNo, extendDeadline: extendDeadline || null, operator, reason, createdAt: createdAt || simNow() };
  }
  function ensurePenaltyBase() {
    if (!App.state.penaltyLogs || !App.state.penaltyLogs.length) {
      App.state.penaltyLogs = [{
        logNo: 'PL202701160001', source: 'AUTO_OVERDUE', supplierId: 'yutai', billNo: 'COM202612000001', extendDeadline: null,
        operator: '系统定时任务（每日 00:05）', reason: '逾期未结清（缴费截止日 2027-01-15），自动冻结信用收单与钱包提现权限', createdAt: '2027-01-16 00:05:01'
      }];
    }
  }
  function resetCommissionScenario(mode) {
    const cb = commissionBill('COM202612000001');
    const cv = commissionVoucher('CVCH202702030001');
    const sup = supplier('yutai');
    // 还原为未缴基准
    cb.paidAmount = 0; cb.unpaidAmount = 1000; cb.billStatus = 'UNPAID'; cb.isOverdue = true; cb.extendDeadline = null; cb.records = [];
    commissionBillCalc(cb);
    cv.auditStatus = 'PENDING_AUDIT'; cv.verifiedTotalAmount = null; cv.diffReason = ''; cv.rejectReason = ''; cv.auditTime = null; cv.receiveDate = null;
    cv.allocations.forEach(a => { a.verifiedAmount = null; });
    ensurePenaltyBase();
    App.state.penaltyLogs = App.state.penaltyLogs.filter(l => l.source === 'AUTO_OVERDUE');
    sup.creditReceiveFrozen = mode === 'overdue'; sup.withdrawFrozen = mode === 'overdue';
    if (mode === 'normal') {
      cb.paidAmount = 1000; cb.unpaidAmount = 0; cb.billStatus = 'PAID'; cb.isOverdue = false;
      commissionBillCalc(cb);
      cv.auditStatus = 'APPROVED'; cv.verifiedTotalAmount = 1000; cv.receiveDate = '2027-02-04'; cv.auditTime = '2027-02-04 11:20'; cv.allocations[0].verifiedAmount = 1000;
      cb.records = [{ verifyNo: 'CREC202702040001', verifySource: 'SUPPLIER_VOUCHER_AUDIT', voucherNo: 'CVCH202702030001', amount: 1000, receiveDate: '2027-02-04', bankRefNo: 'ICBC2027020300887766', operator: '平台财务 李会计', remark: '核对银行流水无误，审核通过并全额核销', createdAt: '2027-02-04 11:20' }];
      App.state.penaltyLogs.unshift({ logNo: 'PL202702040001', source: 'AUTO_PAID_RELEASE', supplierId: 'yutai', billNo: 'COM202612000001', extendDeadline: null, operator: '平台财务 李会计', reason: '审核缴费回单并核销 ¥1,000.00，有效逾期账单归零，自动解除双冻结', createdAt: '2027-02-04 11:20:05' });
    } else if (mode === 'extended') {
      cb.extendDeadline = addDays(today(), 14);
      commissionBillCalc(cb);
      App.state.penaltyLogs.unshift({ logNo: 'PL202702050001', source: 'MANUAL_EXTEND_UNFREEZE', supplierId: 'yutai', billNo: 'COM202612000001', extendDeadline: cb.extendDeadline, operator: '张主管（财务主管/超管）', reason: '供应商申请宽限，特批展期 14 天，临时解除信用收单与钱包提现冻结', createdAt: '2027-02-05 10:12:20' });
    }
    App.state.demo.commissionFreeze = mode;
    App.ui.p12.selectedBills = [];
    App.ui.p07.selectedBills = [];
  }
  // 平台核销/主动核销后，重算指定供应商双冻结状态
  function reconcileCommissionFreeze(supplierId, operatorLabel, opts) {
    const sup = supplier(supplierId);
    const eff = activeOverdueCommissionBills(supplierId);
    const activeExt = commissionBillsWithActiveExtension().filter(b => b.supplierId === supplierId);
    const hadActiveExtBefore = !!(opts && opts.hadActiveExtBefore);
    const extBill = DB.COMMISSION_BILLS.find(b => b.supplierId === supplierId && b.extendDeadline) || DB.COMMISSION_BILLS.filter(b => b.supplierId === supplierId && b.billStatus === 'PAID' && b.paidAmount > 0).slice(-1)[0];
    if (eff.length === 0) {
      const wasFrozen = !!(sup.creditReceiveFrozen || sup.withdrawFrozen);
      sup.creditReceiveFrozen = false; sup.withdrawFrozen = false;
      const closedActiveExt = hadActiveExtBefore && activeExt.length === 0;
      if (wasFrozen || closedActiveExt) {
        App.state.penaltyLogs.unshift(makePenaltyLog('AUTO_PAID_RELEASE', supplierId, extBill ? extBill.commissionBillNo : '', closedActiveExt && extBill ? extBill.extendDeadline : null, operatorLabel || '平台财务', closedActiveExt ? '展期内完成核销结清：展期截止日仅留档，信用收单与钱包提现双冻结正式解除并关闭风险事件' : (activeExt.length ? '展期内部分核销，双冻结保持解除，展期继续有效' : '核销入账后有效逾期账单归零，自动解除信用收单与钱包提现双冻结'), simNow()));
      }
      if (supplierId === 'yutai') {
        App.state.demo.commissionFreeze = activeExt.length ? 'extended' : 'normal';
        if (App.state.demo.settleMode === 'store_commission') App.state.demo.settleMode = 'normal';
      }
    } else {
      sup.creditReceiveFrozen = true; sup.withdrawFrozen = true;
      if (supplierId === 'yutai') App.state.demo.commissionFreeze = 'overdue';
    }
    return eff.length;
  }
  function recalcAllCommissionState() {
    resetCommissionScenario(App.state.demo.commissionFreeze);
  }
  Object.assign(App, {
    supplier, buyer, account, accountBy, order, bill, voucher, refund, commissionBill, commissionVoucher, buyerDisplayName, buyerShortName, supplierName,
    recalcBill, recalcAllBills, refreshOverdue, refreshAllOverdue, billStatusTag, billOverdueTag, BILL_STATUS_LABEL,
    creditStatusKey, creditStatusInfo, buyerCreditInfo, availableOf, overAmountOf, creditUseInfo,
    commissionBillCalc, recalcAllCommissionBills, commissionBillDisplay, commissionBillEffectiveOverdue, activeOverdueCommissionBills, commissionBillsWithActiveExtension, resolveBillingMonth,
    isSupplierFrozen, commissionPendingVoucherCount, commissionBillDetails, makePenaltyLog, resetCommissionScenario, reconcileCommissionFreeze, PENALTY_LABEL
  });

  App.initData = function () {
    if (App._dataReady) return;
    recalcAllBills();
    refreshAllOverdue();
    recalcAllCommissionBills();
    ensurePenaltyBase();
    resetCommissionScenario('overdue');
    App.state.demo.commissionFreeze = 'overdue';
    App.state.demo.settleMode = 'store_commission';
    App._dataReady = true;
  };

  /* ---------------- 审批前置状态 ---------------- */
  App.entryState = function () {
    const entryOk = !!App.state.demo.entryVerified;
    const bankOk = entryOk && !!App.state.demo.bankConfigured;
    let mode = 'ok';
    if (!entryOk) mode = 'no_entry';
    else if (!bankOk) mode = 'no_bank';
    return { entryOk, bankOk, bothOk: entryOk && bankOk, mode };
  };

  /* ---------------- 三端外壳 ---------------- */
  const WB_MENU = [
    { key: 'home', label: '首页', icon: 'home', leaf: true },
    {
      key: 'personal', label: '个人中心', icon: 'user', children: [
        { key: 'purchase', label: '我的采购需求' },
        { key: 'p08', label: '我的订单', view: 'p08' },
        { key: 'favorites', label: '我的收藏' },
        { key: 'p09Suppliers', label: '我的供应商', view: 'p09Suppliers' },
        { key: 'p09', label: '我的信用与账单', view: 'p09', isNew: true },
        { key: 'realname', label: '实名认证' },
        { key: 'p10', label: '我的钱包', view: 'p10' },
        { key: 'address', label: '收货地址管理' },
        { key: 'account', label: '账号设置' }
      ]
    },
    {
      key: 'shop', label: '店铺管理', icon: 'shop', children: [
        { key: 'shopOverview', label: '店铺概览' },
        { key: 'shopInfo', label: '店铺信息' },
        { key: 'p04', label: '交易资质', view: 'p04' },
        { key: 'returnAddress', label: '退货地址管理' },
        { key: 'financeFlow', label: '财务流水' },
        { key: 'p07', label: '平台佣金账单', view: 'p07', isNew: true },
        { key: 'livePlan', label: '直播预告管理' }
      ]
    },
    {
      key: 'goods', label: '商品管理', icon: 'goods', children: [
        { key: 'goodsList', label: '商品列表' }, { key: 'goodsPublish', label: '发布商品' }, { key: 'goodsBatch', label: '批量上货' },
        { key: 'goodsCategory', label: '自主分类' }, { key: 'goodsRecycle', label: '商品回收站' }, { key: 'freightTpl', label: '运费模版' }
      ]
    },
    {
      key: 'order', label: '订单管理', icon: 'order', children: [
        { key: 'p05', label: '订单列表', view: 'p05' },
        { key: 'commentList', label: '评价列表' }
      ]
    },
    {
      key: 'distribution', label: '分销中心', icon: 'share', children: [
        { key: 'p03', label: '我的分销商', view: 'p03' },
        { key: 'p06', label: '信用应收与核销', view: 'p06', isNew: true, arBadge: true },
        { key: 'recruitBook', label: '分销招募书' },
        { key: 'saleReport', label: '销售报表' }
      ]
    },
    { key: 'notes', label: '笔记管理', icon: 'note', leaf: true },
    { key: 'shopSetting', label: '店铺设置', icon: 'setting', leaf: true },
    { key: 'promotion', label: '推广管理', icon: 'megaphone', leaf: true },
    { key: 'customs', label: '关税汇管理', icon: 'shield', leaf: true }
  ];
  function pendingARCount() { return DB.VOUCHERS.filter(v => v.auditStatus === 'PENDING_AUDIT').length; }
  function wbFindParent(activeKey) {
    for (const m of WB_MENU) if (m.children && m.children.some(c => c.key === activeKey)) return m.key;
    return null;
  }
  function wbSidebar(activeKey) {
    const openParent = wbFindParent(activeKey);
    const arBadge = pendingARCount();
    return WB_MENU.map(m => {
      if (m.children) {
        const open = m.key === openParent;
        const subs = m.children.map(c => {
          const active = c.key === activeKey;
          if (c.view) {
            return `<button class="wb-sub-item ${active ? 'active' : ''}" data-action="nav" data-view="${c.view}"><span class="sub-label">${esc(c.label)}</span>${c.isNew ? '<span class="menu-new">新</span>' : ''}${c.arBadge && arBadge > 0 ? `<span class="badge">${arBadge}</span>` : ''}</button>`;
          }
          return `<button class="wb-sub-item ${active ? 'active' : ''}" data-action="nav-placeholder" data-title="${esc(c.label)}" data-menu-key="${c.key}" data-group="${esc(m.label)}" data-shell="workbench"><span class="sub-label">${esc(c.label)}</span></button>`;
        }).join('');
        return `<div class="wb-menu-group"><button class="wb-menu-item ${open ? 'open' : ''}" data-action="toggle-wb-menu">${icon(m.icon, 'mi-icon')}<span class="mi-label">${esc(m.label)}</span>${icon('chevron-right', 'mi-arrow icon-sm')}</button><div class="wb-submenu ${open ? '' : 'collapsed'}">${subs}</div></div>`;
      }
      const active = m.key === activeKey;
      return `<button class="wb-menu-item leaf ${active ? 'active' : ''}" data-action="nav-placeholder" data-title="${esc(m.label)}" data-menu-key="${m.key}" data-shell="workbench"><span class="mi-icon">${icon(m.icon, 'mi-icon')}</span><span class="mi-label">${esc(m.label)}</span></button>`;
    }).join('');
  }
  App.wbShell = function (activeKey, content) {
    return `<div class="wb-shell">
      <header class="wb-topbar">
        <div class="wb-brand">
          <div class="wb-brand-mark">冀</div>
          <div class="wb-brand-text"><div class="b1">冀贸易通</div><div class="b2">JIMAOYITONG</div></div>
        </div>
        <div class="wb-brand-divider"></div>
        <div class="wb-platform"><div class="p1">河北省内外贸一体化综合服务平台</div><div class="p2">HEBEI PROVINCIAL INTEGRATED SERVICE PLATFORM FOR DOMESTIC AND FOREIGN TRADE</div></div>
        <button class="wb-collapse" data-action="wb-toggle-sidebar" title="收起/展开菜单">${icon('menu', 'icon-sm')}</button>
        <div class="wb-top-right">
          <button class="wb-link" data-action="topbar-note">留言投诉</button>
          <div class="wb-user" data-action="topbar-user"><span class="uname">冀贸易通用户GPM1000</span>${icon('chevron-down', 'icon-sm')}<span class="avatar">冀</span></div>
        </div>
      </header>
      <aside class="wb-sidebar" aria-label="工作台导航">${wbSidebar(activeKey)}</aside>
      <main class="wb-main"><div class="wb-page">${content}</div></main>
    </div>`;
  };

  App.sfShell = function (step, content) {
    const steps = ['我的购物车', '下单支付', '等待收货', '确认收货'];
    const stepsHtml = steps.map((s, i) => {
      const n = i + 1; const cls = n === step ? 'active' : (n < step ? 'done' : '');
      return `<div class="sf-step ${cls}"><span class="step-no">${n < step ? '✓' : n}</span><span>${s}</span></div>`;
    }).join('');
    const checkedCount = DB.CART_STORES.reduce((sum, st) => sum + st.items.filter(i => i.checked).reduce((s, i) => s + i.qty, 0), 0);
    return `<div class="sf-shell">
      <header class="sf-header"><div class="sf-header-inner">
        <a class="sf-logo" data-action="nav" data-view="cart"><span class="sf-logo-mark">冀</span><div class="sf-logo-text"><div class="l1">冀贸易通商城</div><div class="l2">河北省内外贸一体化综合服务平台</div></div></a>
        <div class="sf-search"><input type="text" placeholder="搜索国内现货采购商品 / 供应商" data-action="sf-search" readonly><button data-action="sf-search-btn">${icon('search', 'icon-sm')}搜索</button></div>
        <div class="sf-header-links"><a data-action="nav" data-view="cart" class="${step === 1 ? 'active' : ''}">${icon('order', 'icon-sm')}进货车<span class="cart-count">${checkedCount}</span></a><a data-action="sf-switch-workbench">${icon('shop', 'icon-sm')}商家工作台</a><a data-action="sf-user">${icon('user', 'icon-sm')}张三（河北诚达商贸）</a></div>
      </div></header>
      <main class="sf-main">
        <div class="sf-steps">${stepsHtml}</div>
        ${content}
      </main>
      <footer class="sf-footer"><div class="sf-footer-inner"><div>© 2026 冀贸易通 · 河北省内外贸一体化综合服务平台</div><div><a data-action="nav" data-view="cart">进货车</a><a data-action="sf-footer-credit">信用支付说明</a><a data-action="sf-footer-bank">对公收款账户</a></div></div></footer>
    </div>`;
  };

  const ADM_MODULES = [
    { key: 'panel', label: '我的面板' }, { key: 'order', label: '订单管理' }, { key: 'goods', label: '商品管理' },
    { key: 'user', label: '用户管理' }, { key: 'system', label: '系统设置' }, { key: 'extension', label: '扩展管理' },
    { key: 'finance', label: '财务结算', isNew: true }
  ];
  App.ADMIN_META = {
    adminCreditAccounts: { module: 'finance', side: 'creditAccounts' },
    adminCreditBills: { module: 'finance', side: 'creditBills' },
    adminCommissionBills: { module: 'finance', side: 'commissionBills' },
    adminPlatformBank: { module: 'finance', side: 'platformBank' },
    adminRiskLog: { module: 'finance', side: 'riskLog' },
    adminPlaceholder: { moduleFromParams: true }
  };
  function adminModuleOf(view, params) {
    if (App.ADMIN_META[view]) return App.ADMIN_META[view].moduleFromParams ? params.module : App.ADMIN_META[view].module;
    if (view === 'adminP14') {
      const sub = (params && params.sub) || App.ui.p14.sub || 'dashboard';
      return { dashboard: 'panel', aftersales: 'order', suppliers: 'user', supplierEdit: 'user', roles: 'system' }[sub] || 'panel';
    }
    return 'finance';
  }
  function adminSideOf(view, params) {
    if (App.ADMIN_META[view] && !App.ADMIN_META[view].moduleFromParams) return App.ADMIN_META[view].side;
    if (view === 'adminPlaceholder') return params.sideKey || '';
    if (view === 'adminP14') {
      const sub = (params && params.sub) || App.ui.p14.sub || 'dashboard';
      return { dashboard: 'dashboard', aftersales: 'creditAftersale', suppliers: 'supplierList', supplierEdit: 'supplierList', roles: 'roles' }[sub] || '';
    }
    return '';
  }
  function adminSidebar(module, sideKey) {
    const item = (it) => {
      const active = it.key === sideKey;
      if (it.placeholder) {
        return `<button class="adm-side-item ${active ? 'active' : ''}" data-action="adm-placeholder" data-module="${module}" data-key="${it.key}" data-title="${esc(it.label)}" data-group="${esc(it.group || '')}"><span>${esc(it.label)}</span></button>`;
      }
      const subAttr = it.sub ? ` data-sub="${it.sub}"` : '';
      return `<button class="adm-side-item ${active ? 'active' : ''}" data-action="nav" data-view="${it.view}"${subAttr} data-key="${it.key}">${active ? '' : '<span style="width:0"></span>'}<span style="flex:1">${esc(it.label)}</span>${it.isNew ? '<span class="menu-new">新</span>' : ''}</button>`;
    };
    const groups = {
      panel: [{ items: [{ key: 'dashboard', label: '后台首页', view: 'adminP14', sub: 'dashboard' }, { key: 'profile', label: '个人资料', placeholder: true, group: '我的面板' }] }],
      order: [{ label: '订单', items: [{ key: 'orderList', label: '订单列表', placeholder: true, group: '订单管理' }, { key: 'creditAftersale', label: '信用订单售后管理', view: 'adminP14', sub: 'aftersales', isNew: true }, { key: 'refundList', label: '退款管理', placeholder: true, group: '订单管理' }] }],
      goods: [{ label: '商品', items: [{ key: 'goodsList', label: '商品列表', placeholder: true, group: '商品管理' }, { key: 'goodsCategory', label: '商品分类', placeholder: true, group: '商品管理' }, { key: 'goodsAudit', label: '商品审核', placeholder: true, group: '商品管理' }] }],
      user: [{ label: '用户', items: [{ key: 'supplierList', label: '供应商列表', view: 'adminP14', sub: 'suppliers' }, { key: 'distributorAdmin', label: '分销商管理', placeholder: true, group: '用户管理' }, { key: 'merchantAudit', label: '商户入驻审核', placeholder: true, group: '用户管理' }] }],
      system: [{ label: '系统', items: [{ key: 'roles', label: '角色管理', view: 'adminP14', sub: 'roles' }, { key: 'menuManage', label: '系统菜单管理', placeholder: true, group: '系统设置' }, { key: 'sysConfig', label: '系统设置', placeholder: true, group: '系统设置' }] }],
      extension: [{ label: '扩展', items: [{ key: 'plugins', label: '插件管理', placeholder: true, group: '扩展管理' }, { key: 'extList', label: '扩展列表', placeholder: true, group: '扩展管理' }] }],
      finance: [
        { label: '信用监控（只读）', items: [{ key: 'creditAccounts', label: '分销商授信监控', view: 'adminCreditAccounts' }, { key: 'creditBills', label: '信用应收账单监控', view: 'adminCreditBills' }] },
        { label: '平台月结佣金', items: [{ key: 'commissionBills', label: '月结佣金账单管理', view: 'adminCommissionBills', isNew: true }, { key: 'platformBank', label: '平台对公收款账户', view: 'adminPlatformBank' }] },
        { label: '风控与审计', items: [{ key: 'riskLog', label: '佣金风控与展期日志', view: 'adminRiskLog' }] }
      ]
    };
    const gs = groups[module] || [];
    return gs.map(g => `<div class="adm-side-group">${g.label ? `<div class="adm-side-title">${icon('chevron-down')}${esc(g.label)}</div>` : ''}${g.items.map(item).join('')}</div>`).join('');
  }
  App.admShell = function (module, sideKey, pageHtml) {
    const isSuper = App.state.demo.adminRole === 'supervisor';
    const roleLabel = isSuper ? '财务主管 / 超管' : '平台财务';
    const userName = isSuper ? '张主管' : '李会计';
    const modules = ADM_MODULES.map(m => `<button class="adm-module ${m.key === module ? 'active' : ''}" data-action="adm-module" data-module="${m.key}">${esc(m.label)}${m.isNew ? '<span class="new-dot"></span>' : ''}</button>`).join('');
    return `<div class="adm-shell">
      <header class="adm-top">
        <div class="adm-brand"><div class="ab-mark">冀</div><div class="ab-text"><div class="ab-t1">冀贸易通 · 平台后台</div><div class="ab-t2">cn.hebjit.com/admin.php</div></div></div>
        <nav class="adm-modules" aria-label="后台一级模块">${modules}</nav>
        <div class="adm-top-right">
          <span class="adm-role ${isSuper ? '' : 'finance'}"><span class="ar-dot"></span>${roleLabel}</span>
          <span class="adm-user"><span class="au-avatar">${isSuper ? '张' : '李'}</span>${userName}</span>
        </div>
      </header>
      <aside class="adm-sidebar" aria-label="后台二级菜单">${adminSidebar(module, sideKey)}</aside>
      <main class="adm-main"><div class="adm-page">${pageHtml}</div></main>
    </div>`;
  };
  App.admCrumb = function (parts) {
    return `<div class="adm-crumb">${parts.map((p, i) => i === parts.length - 1 ? `<span class="cur">${esc(p)}</span>` : `<span>${esc(p)}</span><span>/</span>`).join('')}</div>`;
  };
  App.admPageHead = function (title, desc, actionsHtml = '') {
    return `<div class="adm-page-head"><div><h1>${title}</h1>${desc ? `<div class="desc">${desc}</div>` : ''}</div><div class="head-actions">${actionsHtml}</div></div>`;
  };
  Object.assign(App, { adminModuleOf, adminSideOf });

  /* ---------------- 视角分组 ---------------- */
  App.viewGroup = function (view, params) {
    if (view === 'cart' || view === 'settle') return 'storefront';
    if (['p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p09', 'p09Suppliers', 'p10', 'orderDetail'].includes(view)) return 'workbench';
    if (['adminCreditAccounts', 'adminCreditBills', 'adminCommissionBills', 'adminPlatformBank', 'adminRiskLog', 'adminP14', 'adminPlaceholder'].includes(view)) return 'admin';
    if (view === 'placeholder') return (params && params.shell) || 'workbench';
    return 'workbench';
  };
  App.currentGroup = function () { return App.viewGroup(App.state.route.view, App.state.route.params); };

  /* ---------------- 顶部演示控制条 ---------------- */
  function selected(v, cur) { return v === cur ? 'selected' : ''; }
  App.renderDemoBar = function () {
    const root = $('#demo-bar');
    if (!root) return;
    const demo = App.state.demo;
    const collapsed = !!demo.demoCollapsed;
    document.body.classList.toggle('demo-collapsed', collapsed);
    const group = App.currentGroup();
    const roleLabel = demo.adminRole === 'supervisor' ? '财务主管/超管' : '平台财务';
    const commLabel = { overdue: '已逾期双冻结', extended: '特批展期中(已解冻)', normal: '正常' }[demo.commissionFreeze];
    const settleLabels = { normal: '正常可用', insufficient: '额度不足', manual: '手动冻结', overdue: '逾期冻结', store_commission: '店铺欠佣冻结', fx: '外贸美元单' };
    const entryLabel = demo.entryVerified ? '已认证且开户正常' : '未认证';
    const collapsedSummary = `<div class="demo-collapsed-only"><span class="demo-brand"><span class="demo-dot"></span><span class="demo-collapsed-label">评审演示控制条</span></span><span class="demo-collapsed-state">${group === 'storefront' ? '前台商城' : group === 'workbench' ? '买/卖工作台' : '平台管理端'}</span><span class="demo-collapsed-state">进件：${demo.entryVerified ? '已认证' : '未认证'}</span><span class="demo-collapsed-state">佣金：${commLabel}</span><span class="demo-collapsed-state">结算页：${settleLabels[demo.settleMode]}</span><span class="demo-collapsed-state">角色：${roleLabel}</span><button class="demo-toggle" data-action="demo-collapse">${icon('chevron-down', 'icon-sm')}展开控制条</button></div>`;
    const expanded = `
      <div class="demo-brand" title="评审演示控制条"><span class="demo-dot"></span><span>演示控制条</span><span class="demo-mini">DEMO</span></div>
      <div class="demo-seg" role="group" aria-label="视角切换">
        <button class="${group === 'storefront' ? 'active' : ''}" data-action="demo-view" data-group="storefront">前台商城</button>
        <button class="${group === 'workbench' ? 'active' : ''}" data-action="demo-view" data-group="workbench">买/卖工作台</button>
        <button class="${group === 'admin' ? 'active' : ''}" data-action="demo-view" data-group="admin">平台管理端</button>
      </div>
      <div class="demo-sep"></div>
      <div class="demo-group" title="连连进件状态"><span class="demo-label">连连进件</span>
        <select class="demo-select ${demo.entryVerified ? '' : 'demo-warn'}" data-change="demo-entry" aria-label="连连进件状态" style="width:122px">
          <option value="verified" ${selected('verified', demo.entryVerified ? 'verified' : '')}>已认证且开户正常</option>
          <option value="unverified" ${selected('unverified', demo.entryVerified ? '' : 'unverified')}>未认证</option>
        </select>
        <label class="demo-check ${demo.entryVerified ? '' : 'disabled'}" title="对公收款账户是否已配置"><input type="checkbox" data-change="demo-bank" ${demo.bankConfigured ? 'checked' : ''} ${demo.entryVerified ? '' : 'disabled'}>对公户已配</label>
      </div>
      <div class="demo-group" title="店铺佣金冻结态"><span class="demo-label">店铺佣金</span>
        <select class="demo-select ${demo.commissionFreeze === 'overdue' ? 'demo-warn' : ''}" data-change="demo-commission" aria-label="店铺佣金冻结态" style="width:152px">
          <option value="overdue" ${selected('overdue', demo.commissionFreeze)}>已逾期双冻结</option>
          <option value="extended" ${selected('extended', demo.commissionFreeze)}>特批展期中(已解冻)</option>
          <option value="normal" ${selected('normal', demo.commissionFreeze)}>正常</option>
        </select>
      </div>
      <div class="demo-group" title="结算页信用态"><span class="demo-label">结算页</span>
        <select class="demo-select" data-change="demo-settle" aria-label="结算页信用态" style="width:130px">
          ${Object.keys(settleLabels).map(k => `<option value="${k}" ${selected(k, demo.settleMode)}>${settleLabels[k]}</option>`).join('')}
        </select>
      </div>
      <div class="demo-group" title="管理端登录角色"><span class="demo-label">角色</span>
        <select class="demo-select" data-change="demo-role" aria-label="管理端登录角色" style="width:132px">
          <option value="supervisor" ${selected('supervisor', demo.adminRole)}>财务主管/超管</option>
          <option value="finance" ${selected('finance', demo.adminRole)}>平台财务</option>
        </select>
      </div>
      <div class="demo-quick">
        <select class="demo-select" data-change="demo-jump" aria-label="页面直达" title="页面直达：快速跳转到任意主页面" style="width:122px">
          <option value="">页面直达…</option>
          <optgroup label="前台交易链路"><option value="p01">P01 · 进货车</option><option value="p02">P02 · 单店结算页</option></optgroup>
          <optgroup label="商家工作台"><option value="p03">P03 · 我的分销商</option><option value="p04">P04 · 交易资质</option><option value="p05">P05 · 订单列表</option><option value="p06">P06 · 信用应收与核销</option><option value="p07">P07 · 平台佣金账单</option></optgroup>
          <optgroup label="买家工作台"><option value="p08">P08 · 我的订单</option><option value="p09">P09 · 我的信用与账单</option><option value="p09s">P09 · 我的供应商（联动）</option><option value="p10">P10 · 我的钱包</option></optgroup>
          <optgroup label="平台管理端"><option value="p11a">P11 · 分销商授信监控</option><option value="p11b">P11 · 信用应收账单监控</option><option value="p12">P12 · 月结佣金账单</option><option value="p12b">P12 · 平台对公收款账户</option><option value="p13">P13 · 风控与展期日志</option><option value="p14a">P14 · 后台首页</option><option value="p14b">P14 · 信用订单售后管理</option><option value="p14c">P14 · 供应商列表</option><option value="p14d">P14 · 角色管理</option></optgroup>
        </select>
        <button class="demo-icon-btn" data-action="demo-reset" title="重置全部演示数据并回到默认视角" aria-label="重置全部演示数据">${icon('refresh', 'icon-sm')}</button>
        <button class="demo-icon-btn" data-action="demo-collapse" title="收起评审演示控制条" aria-label="收起评审演示控制条">${icon('chevron-up', 'icon-sm')}</button>
      </div>`;
    root.innerHTML = `<div class="demo-bar-inner">${collapsedSummary}${expanded}</div>`;
  };

  /* ---------------- 弹窗 / 抽屉基础 ---------------- */
  function checkOverlay() {
    return $('#overlay-root').firstElementChild;
  }
  App.closeOverlay = function () {
    const root = $('#overlay-root');
    if (!root) return;
    const cur = root.firstElementChild;
    if (cur && cur._onClose) { try { cur._onClose(); } catch (e) { /* noop */ } }
    root.innerHTML = '';
    App.state.modal = null;
    document.documentElement.classList.remove('has-overlay');
  };
  App.openModal = function (cfg) {
    const root = $('#overlay-root');
    root.innerHTML = '';
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    const sizeCls = cfg.size ? ' modal-' + cfg.size : '';
    overlay.innerHTML = `<div class="modal${sizeCls}" role="dialog" aria-modal="true" aria-label="${esc(cfg.title || '弹窗')}">
      <div class="modal-header"><div class="modal-title">${cfg.title || ''}${cfg.subtitle ? `<span class="modal-subtitle">${cfg.subtitle}</span>` : ''}</div><button class="modal-close" type="button" data-close-btn aria-label="关闭">${icon('close', 'icon-sm')}</button></div>
      <div class="modal-body">${cfg.body || ''}</div>
      ${cfg.footer ? `<div class="modal-footer">${cfg.footer}</div>` : ''}
    </div>`;
    root.appendChild(overlay);
    document.documentElement.classList.add('has-overlay');
    overlay._onClose = cfg.onClose || null;
    const close = () => App.closeOverlay();
    overlay.querySelectorAll('[data-close-btn]').forEach(b => b.addEventListener('click', close));
    if (cfg.closeOnDim) overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(); });
    App.state.modal = { type: 'modal', title: cfg.title || '' };
    if (typeof cfg.mount === 'function') cfg.mount(overlay, close);
    const first = overlay.querySelector('input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])');
    if (first && cfg.autoFocus !== false) setTimeout(() => { try { first.focus(); } catch (e) { /* noop */ } }, 30);
    return { overlay, close };
  };
  App.openDrawer = function (cfg) {
    const root = $('#overlay-root');
    root.innerHTML = '';
    const overlay = document.createElement('div');
    overlay.className = 'drawer-overlay';
    overlay.innerHTML = `<aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(cfg.title || '抽屉')}">
      <div class="drawer-header"><div class="drawer-title-row"><div><div class="drawer-title">${cfg.title || ''}</div>${cfg.subtitle ? `<div class="drawer-sub">${cfg.subtitle}</div>` : ''}</div><button class="modal-close" type="button" data-close-btn aria-label="关闭">${icon('close', 'icon-sm')}</button></div>${cfg.tabs || ''}</div>
      <div class="drawer-body">${cfg.body || ''}</div>
    </aside>`;
    root.appendChild(overlay);
    document.documentElement.classList.add('has-overlay');
    overlay._onClose = cfg.onClose || null;
    const close = () => App.closeOverlay();
    overlay.querySelectorAll('[data-close-btn]').forEach(b => b.addEventListener('click', close));
    overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(); });
    App.state.modal = { type: 'drawer', title: cfg.title || '' };
    if (typeof cfg.mount === 'function') cfg.mount(overlay, close);
    return { overlay, close };
  };
  App.confirmModal = function (opts) {
    const type = opts.type || 'warning';
    App.openModal({
      title: opts.title || '请确认', size: opts.size || 'sm',
      body: `<div style="display:flex;gap:12px;align-items:flex-start"><div style="width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;background:${type === 'danger' ? '#FEF0F0' : '#FDF6EC'};color:${type === 'danger' ? '#F56C6C' : '#E6A23C'}">${icon(type === 'danger' ? 'warning' : 'info', 'icon-lg')}</div><div style="font-size:13.5px;line-height:1.8;color:#4A5564">${opts.body || ''}</div></div>`,
      footer: `<button class="btn" data-close-btn>${esc(opts.cancelText || '取消')}</button><button class="btn ${type === 'danger' ? 'btn-danger' : 'btn-primary'}" id="confirm-ok">${esc(opts.okText || '确认')}</button>`,
      closeOnDim: true,
      mount(overlay, close) {
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        overlay.querySelector('#confirm-ok').onclick = () => { close(); if (opts.onOk) opts.onOk(); };
      }
    });
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && checkOverlay()) App.closeOverlay();
    if (e.key === 'Enter') {
      const el = e.target && e.target.closest && e.target.closest('[data-enter]');
      if (el) { e.preventDefault(); const fn = App.actions[el.dataset.enter]; if (fn) fn(el.dataset, el, e); }
    }
  });

  /* ---------------- 路由与渲染 ---------------- */
  App.navigate = function (view, params = {}) {
    App.closeOverlay();
    if (view === 'settle') App.ui.p02 = { pay: null, addressId: null, delivery: '快递配送' };
    App.state.route = { view, params: params || {} };
    App.renderDemoBar();
    App.render();
    window.scrollTo(0, 0);
  };
  App.refresh = function () {
    App.renderDemoBar();
    App.render();
  };
  App.render = function () {
    const root = $('#app');
    const { view, params } = App.state.route;
    const fn = App.views[view];
    if (!fn) {
      root.innerHTML = App.wbShell('home', `<div class="wb-card placeholder-card"><div class="ph-icon">${icon('doc', 'icon-xl')}</div><h3>页面未找到</h3><p>视图 ${esc(view)} 尚未注册</p></div>`);
      return;
    }
    root.innerHTML = fn(params || {});
    if (typeof App.afterRender === 'function') App.afterRender(view, params || {});
  };

  /* ---------------- 通用动作 ---------------- */
  App.jumpTo = function (code) {
    const map = {
      p01: () => App.navigate('cart'),
      p02: () => App.navigate('settle', { storeId: 'yutai' }),
      p03: () => App.navigate('p03'), p04: () => App.navigate('p04'), p05: () => App.navigate('p05'), p06: () => App.navigate('p06'), p07: () => App.navigate('p07'),
      p08: () => App.navigate('p08'), p09: () => App.navigate('p09'), p09s: () => App.navigate('p09Suppliers'), p10: () => App.navigate('p10'),
      p11a: () => App.navigate('adminCreditAccounts'), p11b: () => App.navigate('adminCreditBills'),
      p12: () => { App.ui.p12.tab = 'bills'; App.navigate('adminCommissionBills', { tab: 'bills' }); },
      p12b: () => App.navigate('adminPlatformBank'),
      p13: () => App.navigate('adminRiskLog'),
      p14a: () => { App.ui.p14.sub = 'dashboard'; App.navigate('adminP14', { sub: 'dashboard' }); },
      p14b: () => { App.ui.p14.sub = 'aftersales'; App.navigate('adminP14', { sub: 'aftersales' }); },
      p14c: () => { App.ui.p14.sub = 'suppliers'; App.navigate('adminP14', { sub: 'suppliers' }); },
      p14d: () => { App.ui.p14.sub = 'roles'; App.navigate('adminP14', { sub: 'roles' }); }
    };
    if (map[code]) map[code]();
  };
  App.actions['nav'] = (d) => {
    const params = {};
    if (d.store) params.storeId = d.store;
    if (d.sub) params.sub = d.sub;
    if (d.tab) { params.tab = d.tab; if (d.view === 'adminCommissionBills') App.ui.p12.tab = d.tab; }
    if (d.key) params.key = d.key;
    if (d.orderNo) params.orderNo = d.orderNo;
    if (d.side) params.side = d.side;
    if (d.title) params.title = d.title;
    if (d.group) params.group = d.group;
    App.navigate(d.view, params);
  };
  App.actions['nav-placeholder'] = (d) => {
    App.navigate('placeholder', { title: d.title || '功能建设中', menuKey: d.menuKey || 'home', group: d.group || '', shell: d.shell || 'workbench' });
  };
  App.actions['toggle-wb-menu'] = (d, el) => {
    el.classList.toggle('open');
    const sub = el.nextElementSibling;
    if (sub) sub.classList.toggle('collapsed');
  };
  App.actions['wb-toggle-sidebar'] = () => {
    const sh = $('.wb-shell'); if (sh) sh.classList.toggle('wb-side-collapsed');
  };
  App.actions['topbar-note'] = () => App.toast('该功能暂未开放', 'info', 2000);
  App.actions['topbar-user'] = () => App.toast('当前登录：冀贸易通用户GPM1000（买/卖双角色合一演示账号）', 'info', 2400);
  App.actions['sf-switch-workbench'] = () => App.navigate('p03');
  App.actions['sf-user'] = () => App.toast('当前买家：张三（河北诚达商贸）· 金牌分销商 · 9 折进货价', 'info', 2400);
  App.actions['sf-search'] = () => App.toast('该功能暂未开放', 'info', 2000);
  App.actions['sf-search-btn'] = () => App.toast('该功能暂未开放', 'info', 2000);
  App.actions['sf-footer-credit'] = () => App.toast('信用额度支付仅支持国内人民币（CNY）现货采购商品，单笔不支持混合支付', 'info', 2600);
  App.actions['sf-footer-bank'] = () => App.toast('对公收款账户请登录后前往「分销中心 → 我的分销商 → 对公收款账户设置」查看', 'info', 2600);
  App.actions['demo-collapse'] = () => { App.state.demo.demoCollapsed = !App.state.demo.demoCollapsed; App.renderDemoBar(); };
  App.actions['demo-reset'] = () => { location.reload(); };
  App.actions['demo-view'] = (d) => {
    const g = d.group;
    if (g === 'storefront') App.navigate('cart');
    else if (g === 'workbench') {
      const cur = App.state.route.view;
      if (['p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p09', 'p09Suppliers', 'p10', 'orderDetail'].includes(cur)) { App.renderDemoBar(); return; }
      App.navigate('p03');
    } else {
      const cur = App.state.route.view;
      if (['adminCreditAccounts', 'adminCreditBills', 'adminCommissionBills', 'adminPlatformBank', 'adminRiskLog', 'adminP14'].includes(cur)) { App.renderDemoBar(); return; }
      App.navigate('adminCreditAccounts');
    }
  };
  App.actions['adm-module'] = (d) => {
    const m = d.module;
    const map = {
      panel: () => { App.ui.p14.sub = 'dashboard'; App.navigate('adminP14', { sub: 'dashboard' }); },
      order: () => { App.ui.p14.sub = 'aftersales'; App.navigate('adminP14', { sub: 'aftersales' }); },
      goods: () => App.navigate('adminPlaceholder', { module: 'goods', sideKey: 'goodsList', title: '商品列表', group: '商品管理' }),
      user: () => { App.ui.p14.sub = 'suppliers'; App.navigate('adminP14', { sub: 'suppliers' }); },
      system: () => { App.ui.p14.sub = 'roles'; App.navigate('adminP14', { sub: 'roles' }); },
      extension: () => App.navigate('adminPlaceholder', { module: 'extension', sideKey: 'plugins', title: '插件管理', group: '扩展管理' }),
      finance: () => App.navigate('adminCreditAccounts')
    };
    if (map[m]) map[m]();
  };
  App.actions['adm-placeholder'] = (d) => {
    App.navigate('adminPlaceholder', { module: d.module, sideKey: d.key, title: d.title, group: d.group || '' });
  };

  /* Demo Bar 状态变更 */
  App.actions['demo-entry'] = (d, el) => {
    App.state.demo.entryVerified = el.value === 'verified';
    if (!App.state.demo.entryVerified) { /* 对公户配置状态保留，但前端不可操作 */ }
    App.closeOverlay();
    App.toast(App.state.demo.entryVerified ? '连连进件状态：已认证且开户正常' : '连连进件状态：未认证（授信开关与对公账户配置被锁定）', App.state.demo.entryVerified ? 'success' : 'warning', 2600);
    App.refresh();
  };
  App.actions['demo-bank'] = (d, el) => {
    if (!App.state.demo.entryVerified) { el.checked = !el.checked; return; }
    App.state.demo.bankConfigured = !!el.checked;
    App.closeOverlay();
    App.toast(App.state.demo.bankConfigured ? '信用交易对公收款账户：已配置' : '信用交易对公收款账户：未配置（将阻断开启授信）', App.state.demo.bankConfigured ? 'success' : 'warning', 2600);
    App.refresh();
  };
  App.actions['demo-commission'] = (d, el) => {
    const mode = el.value;
    App.closeOverlay();
    App.resetCommissionScenario(mode);
    if (mode === 'overdue') App.state.demo.settleMode = 'store_commission';
    else if (App.state.demo.settleMode === 'store_commission') App.state.demo.settleMode = 'normal';
    const label = { overdue: '已逾期双冻结（信用收单 + 钱包提现）', extended: '特批展期中（已临时解冻）', normal: '正常（账单已结清）' }[mode];
    App.toast('店铺佣金状态已切换：' + label, mode === 'overdue' ? 'warning' : 'success', 2800);
    App.refresh();
  };
  App.actions['demo-settle'] = (d, el) => {
    const mode = el.value;
    App.state.demo.settleMode = mode;
    App.closeOverlay();
    if (mode === 'store_commission') {
      App.resetCommissionScenario('overdue');
      App.state.demo.settleMode = 'store_commission';
      App.toast('结算页信用态：店铺欠佣冻结（同步置为已逾期双冻结）', 'warning', 2800);
    } else if (mode === 'normal' && App.state.demo.commissionFreeze === 'overdue') {
      App.resetCommissionScenario('normal');
      App.toast('结算页信用态：正常可用（已同步解除店铺佣金冻结）', 'success', 2800);
    } else {
      const labels = { normal: '正常可用', insufficient: '额度不足', manual: '手动冻结', overdue: '逾期冻结', fx: '外贸美元单' };
      App.toast('结算页信用态已切换：' + (labels[mode] || mode), 'info', 2400);
    }
    App.refresh();
  };
  App.actions['demo-role'] = (d, el) => {
    const role = el.value;
    App.state.demo.adminRole = role;
    App.closeOverlay();
    App.toast(role === 'supervisor' ? '管理端登录角色：财务主管 / 超管（可执行特批展期）' : '管理端登录角色：平台财务（无特批展期权限）', role === 'supervisor' ? 'info' : 'warning', 3000);
    App.refresh();
  };
  App.actions['demo-jump'] = (d, el) => {
    const v = el.value;
    if (v) App.jumpTo(v);
  };

  /* 通用文件模拟 */
  App.simUpload = function (inputEl, stateObj, max = 5) {
    const files = Array.from(inputEl.files || []);
    if (!files.length) return;
    stateObj.files = stateObj.files || [];
    files.forEach(f => {
      if (stateObj.files.length < max) stateObj.files.push({ name: f.name || '回单图片.jpg', size: f.size || 0 });
    });
    if (stateObj.onChange) stateObj.onChange();
  };
})();
