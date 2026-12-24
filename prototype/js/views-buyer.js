/* ============================================================
   views-buyer.js：买家工作台 P08 我的订单 / P09 我的信用与账单 / P09 我的供应商联动 / P10 我的钱包 / 三端共用订单详情
   ============================================================ */
(function () {
  const App = window.App, DB = window.JMT_DATA;
  const { esc, money, num, icon, tag, emptyState, round2, dateOnly, today, daysBetween, addDays } = App;

  /* ---------------- 共用业务动作：取消、确认收货、生成应收账单 ---------------- */
  function addLedger(acc, bizType, sourceDocNo, relatedBillNo, beforeUsed, changeAmount, operator) {
    const afterUsed = Math.max(0, round2(beforeUsed + changeAmount));
    DB.LEDGERS[acc.id] = DB.LEDGERS[acc.id] || [];
    DB.LEDGERS[acc.id].push({ ledgerNo: App.genNo('CRD', 6), bizType, sourceDocNo, relatedBillNo: relatedBillNo || '', beforeUsed, changeAmount: round2(changeAmount), afterUsed, operator: operator || '系统', createdAt: App.simNow() });
    return afterUsed;
  }
  App.addLedger = addLedger;
  function restockOrder(order) {
    (order.goods || []).forEach(g => { if (g.skuId && DB.SKUS[g.skuId]) DB.SKUS[g.skuId].stock += g.qty; });
  }
  App.restockOrder = restockOrder;

  App.cancelOrderByBuyer = function (orderNo, reason) {
    const o = App.order(orderNo); if (!o) return false;
    if (o.status !== 'WAIT_SHIP') { App.toast('订单状态已变更，请刷新后重试', 'error', 2600); App.refresh(); return false; }
    const acc = App.accountBy(o.supplierId, o.buyerId); const before = acc.usedCredit;
    const release = round2(o.totalAmount - (o.creditReleased || 0));
    const after = App.addLedger(acc, 'ORDER_CANCEL_RELEASE', o.orderNo, '', before, -release, '系统（买家秒取消联动）');
    const actual = round2(before - after);
    acc.usedCredit = after; acc.updatedAt = App.simNow();
    restockOrder(o);
    o.status = 'CANCELLED'; o.cancelReason = reason || '买家未发货前取消订单'; o.cancelTime = App.simNow(); o.creditReleased = round2((o.creditReleased || 0) + release);
    App.refresh();
    App.toast(`订单已取消：已释放信用额度 ${money(actual)}，并回补 SKU 可售库存（无需供应商审核）`, 'success', 3200);
    return true;
  };

  App.cancelBuyerRefund = function (refundNo) {
    const r = App.refund(refundNo); if (!r) return false;
    if (!['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status)) { App.toast('该售后申请已处理，无法撤销', 'info', 2400); App.refresh(); return false; }
    const o = App.order(r.orderNo);
    r.status = 'BUYER_CANCELLED'; r.auditTime = App.simNow(); r.cancelTime = App.simNow();
    r.auditRemark = '买家主动撤销售后申请';
    let extended = false;
    if (r.stage === 'PRE_CONFIRM' && o && o.status === 'WAIT_RECEIVE') {
      const dl = dateOnly(o.autoConfirmDeadline); const minDl = addDays(today(), 2);
      if (dl < minDl && (o.autoConfirmDelayCount || 0) < 2) {
        o.autoConfirmDeadline = minDl + ' ' + App.simNow().slice(11);
        o.autoConfirmDelayCount = (o.autoConfirmDelayCount || 0) + 1;
        extended = true;
      }
    }
    App.refresh();
    App.toast(extended ? `已撤销售后申请；自动确认收货已顺延至 ${o.autoConfirmDeadline}（补足至少 48 小时）` : '已撤销售后申请；信用额度、账单余额与商品可售数量均不变，订单恢复自动收货计时', 'success', 3400);
    return true;
  };

  App.confirmOrderReceipt = function (orderNo, source) {
    const o = App.order(orderNo); if (!o) return false;
    const pend = DB.REFUNDS.find(r => r.orderNo === orderNo && ['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status));
    if (o.status !== 'WAIT_RECEIVE') { App.toast('订单状态已变更，请刷新后重试', 'error', 2400); App.refresh(); return false; }
    if (pend) { App.toast('售后处理中，已暂停自动确认收货，请等待供应商审核完成后再确认收货', 'warning', 3200); return false; }
    o.status = 'COMPLETED'; o.confirmedAt = App.simNow(); o.afterSaleDeadline = addDays(today(), 15) + ' ' + App.simNow().slice(11);
    o.arBillNo = null;
    App.refresh();
    App.toast('确认收货成功，信用应收账单正在生成中，请稍后刷新', 'success', 3000);
    const targetNo = o.orderNo;
    setTimeout(() => {
      const cur = App.order(targetNo);
      if (cur && cur.status === 'COMPLETED' && !cur.arBillNo) {
        const b = App.generateBillForOrder(targetNo);
        if (b) {
          const overlayOpen = !!(document.querySelector('#overlay-root') && document.querySelector('#overlay-root').firstElementChild);
          if (!overlayOpen) App.refresh();
          App.toast(`信用应收账单 ${b.billNo} 已生成，可点击「去还款 / 查看账单」`, 'success', 3200);
        }
      }
    }, 1800);
    return true;
  };

  App.generateBillForOrder = function (orderNo) {
    const o = App.order(orderNo); if (!o) return null;
    if (o.arBillNo) return App.bill(o.arBillNo);
    if (o.status !== 'COMPLETED') return null;
    const origin = Math.max(0, round2(o.totalAmount - (o.creditReleased || 0)));
    if (origin <= 0.004) return null;
    const billNo = App.genNo('AR', 6);
    const confirmedDate = dateOnly(o.confirmedAt);
    const b = {
      billNo, supplierId: o.supplierId, buyerId: o.buyerId, orderNo: o.orderNo, originBillAmount: origin, refundDeductAmount: 0, paidAmount: 0, overflowAmount: 0,
      confirmedAt: o.confirmedAt, paymentTermDays: o.paymentTermDaysSnapshot, dueDate: addDays(confirmedDate, o.paymentTermDaysSnapshot), billStatus: 'UNPAID', isOverdue: false,
      syncStatus: 'SUCCESS', refundCreditReleaseStatus: null, refundRecords: [], creditReleaseAmount: 0, records: [],
      snapshotAccountNo: o.supplierBankSnapshot ? o.supplierBankSnapshot.accountNo : DB.SUPPLIERS[o.supplierId].bank.accountNo
    };
    DB.BILLS.unshift(b); App.recalcBill(b);
    o.arBillNo = billNo;
    // 确认收货即逐行计提正向佣金（与货款回收解耦）
    const month = App.resolveBillingMonth(o.supplierId, String(o.confirmedAt).slice(0, 7));
    (o.goods || []).forEach((g, idx) => {
      const base = round2(g.payAmount - (g.preConfirmRefundAmount || 0));
      if (base <= 0) return;
      const exist = DB.COMMISSION_DETAILS.some(d => d.itemType === 'CHARGE' && d.sourceDocNo === o.orderNo && d.billingMonth === month && d.orderNo === o.orderNo && d.sourceLineId === App.orderLineId(idx));
      if (exist) return;
      DB.COMMISSION_DETAILS.unshift({ detailNo: App.genNo('CDT'), supplierId: o.supplierId, billingMonth: month, itemType: 'CHARGE', sourceDocNo: o.orderNo, sourceLineId: App.orderLineId(idx), orderNo: o.orderNo, baseAmount: base, commissionRate: o.commissionRateSnapshot, commissionAmount: round2(base * o.commissionRateSnapshot / 100), billBindStatus: 'UNBILLED', commissionBillNo: '', createdAt: App.simNow(), desc: `${g.name} ×${g.qty}` });
    });
    App.refreshOverdue(o.buyerId, o.supplierId);
    return b;
  };

  /* ============================================================
     P08 · 个人中心 -> 我的订单
     ============================================================ */
  const BUYER_TABS = [{ key: 'all', label: '全部' }, { key: 'wait_pay', label: '待付款' }, { key: 'wait_ship', label: '待发货' }, { key: 'wait_receive', label: '待收货' }, { key: 'completed', label: '已完成' }, { key: 'cancelled', label: '已取消' }, { key: 'aftersale', label: '售后中' }];
  const PAY_LABEL = { WAIT_PAY: '待付款', WAIT_SHIP: '待发货', WAIT_RECEIVE: '待收货', COMPLETED: '已完成', CANCELLED: '已取消' };
  function buyerOrdersAll(buyerId) { return DB.ORDERS.filter(o => o.buyerId === buyerId); }
  function buyerOrderTab(o, tab) {
    if (tab === 'all') return true;
    if (tab === 'wait_pay') return o.status === 'WAIT_PAY';
    if (tab === 'wait_ship') return o.status === 'WAIT_SHIP';
    if (tab === 'wait_receive') return o.status === 'WAIT_RECEIVE';
    if (tab === 'completed') return o.status === 'COMPLETED';
    if (tab === 'cancelled') return o.status === 'CANCELLED';
    if (tab === 'aftersale') return DB.REFUNDS.some(r => r.orderNo === o.orderNo && ['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status));
    return true;
  }
  function buyerPendingRefund(orderNo) { return DB.REFUNDS.find(r => r.orderNo === orderNo && ['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status)); }
  function buyerLatestRefund(orderNo) { return DB.REFUNDS.filter(r => r.orderNo === orderNo).slice().sort((a, b) => String(b.applyTime).localeCompare(String(a.applyTime)))[0]; }
  function buyerRefundActionsHtml(o, detail) {
    if (o.payType !== 'CREDIT') return '';
    const r = buyerLatestRefund(o.orderNo); if (!r) return '';
    const mk = (action, label, danger) => detail
      ? `<button class="btn btn-sm ${danger ? 'btn-danger-plain' : ''}" data-action="${action}" data-refund="${r.refundNo}">${label}</button>`
      : `<button class="link-btn${danger ? ' danger' : ''}" data-action="${action}" data-refund="${r.refundNo}">${label}</button>`;
    let html = mk('p08-refund-detail', '售后进度', false);
    if (r.status === 'WAIT_RETURN' && r.refundType === 'RETURN_REFUND') html += mk('p08-return-logistics', r.returnLogistics ? '修改退货单号' : '填写退货单号', false);
    if (['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status)) html += mk('p08-refund-cancel', '撤销售后', true);
    return html;
  }
  function afterSaleExpired(o) { return o.status === 'COMPLETED' && dateOnly(o.afterSaleDeadline) < today(); }
  function filteredBuyerOrders() {
    const f = App.ui.p08;
    return buyerOrdersAll(f.buyer).filter(o => {
      if (!buyerOrderTab(o, f.tab)) return false;
      if (f.payType === 'credit' && o.payType !== 'CREDIT') return false;
      if (f.payType === 'tt' && o.payType !== 'TT') return false;
      if (f.orderNo && !o.orderNo.toLowerCase().includes(f.orderNo.trim().toLowerCase())) return false;
      return true;
    });
  }
  function buyerCountdownHtml(o) {
    const left = Math.max(0, daysBetween(today(), dateOnly(o.autoConfirmDeadline)));
    const pending = buyerPendingRefund(o.orderNo);
    const paused = pending || o.autoConfirmFrozenByCS;
    return `<div class="flex-center gap-4 wrap">${tag('待收货', 'primary')}<span class="countdown ${paused ? 'paused' : ''}">${icon('clock', 'icon-sm')}剩${left}天自动收货</span></div>${pending ? '<div class="row-note warn">售后处理中，已暂停自动收货</div>' : o.autoConfirmFrozenByCS ? '<div class="row-note warn">客服已介入冻结自动收货</div>' : ''}`;
  }
  function buyerOpsHtml(o) {
    const detail = `<button class="link-btn" data-action="p08-detail" data-order="${o.orderNo}">查看详情</button>`;
    if (o.payType === 'TT') {
      if (o.status === 'WAIT_PAY') return `<div class="buyer-order-ops">${detail}<button class="link-btn" data-action="p08-view-tt-voucher" data-order="${o.orderNo}">查看凭证</button></div>`;
      return `<div class="buyer-order-ops">${detail}<button class="link-btn" data-action="p08-invoice" data-order="${o.orderNo}">查看发票</button></div>`;
    }
    const pending = buyerPendingRefund(o.orderNo);
    const ops = [detail];
    const refundOps = buyerRefundActionsHtml(o, false);
    if (refundOps) ops.push(refundOps);
    if (o.status === 'WAIT_SHIP') {
      ops.push(`<button class="link-btn danger" data-action="p08-cancel" data-order="${o.orderNo}">取消订单</button>`);
    } else if (o.status === 'WAIT_RECEIVE') {
      ops.push(`<button class="link-btn" data-action="p08-logistics" data-order="${o.orderNo}">查看物流</button>`);
      if (pending) ops.push(`<button class="link-btn disabled" data-action="p08-confirm-receive" data-order="${o.orderNo}" data-disabled-tip="售后处理中，已暂停自动确认收货，请等待供应商审核完成">确认收货</button>`);
      else ops.push(`<button class="link-btn" data-action="p08-confirm-receive" data-order="${o.orderNo}">确认收货</button>`);
      if (pending) ops.push(`<button class="link-btn disabled" data-action="p08-aftersale" data-order="${o.orderNo}" data-disabled-tip="该订单已有处理中的售后申请，请等待供应商审核">申请售后</button>`);
      else if (o.preConfirmAfterSaleCount >= 3) ops.push(`<button class="link-btn disabled" data-action="p08-aftersale" data-order="${o.orderNo}" data-disabled-tip="本订单收货前售后次数已达上限，到期将自动确认收货">申请售后</button>`);
      else ops.push(`<button class="link-btn" data-action="p08-aftersale" data-order="${o.orderNo}">申请售后</button>`);
    } else if (o.status === 'COMPLETED') {
      ops.push(`<button class="link-btn" data-action="p08-repay" data-order="${o.orderNo}">去还款 / 查看账单</button>`);
      if (pending) ops.push(`<button class="link-btn disabled" data-action="p08-aftersale" data-order="${o.orderNo}" data-disabled-tip="该订单已有处理中的售后申请，请等待供应商审核">申请售后</button>`);
      else if (afterSaleExpired(o)) ops.push(`<button class="link-btn disabled" data-action="p08-aftersale" data-order="${o.orderNo}" data-disabled-tip="已超过确认收货后 15 天售后期，如需售后请联系供应商线下协商">申请售后</button>`);
      else if (!o.arBillNo) ops.push(`<button class="link-btn disabled" data-action="p08-aftersale" data-order="${o.orderNo}" data-disabled-tip="信用账单正在生成中，请稍后刷新重试">申请售后</button>`);
      else ops.push(`<button class="link-btn" data-action="p08-aftersale" data-order="${o.orderNo}">申请售后</button>`);
    }
    return `<div class="buyer-order-ops">${ops.join('')}</div>`;
  }
  function buyerOrderRow(o) {
    const g = o.goods[0] || {}; const isCredit = o.payType === 'CREDIT';
    const totalQty = o.goods.reduce((s, x) => s + (x.qty || 1), 0);
    let statusHtml;
    if (isCredit && o.status === 'WAIT_RECEIVE') statusHtml = buyerCountdownHtml(o);
    else statusHtml = tag(PAY_LABEL[o.status] || o.status, o.status === 'COMPLETED' ? 'success' : o.status === 'CANCELLED' ? 'info' : o.status === 'WAIT_PAY' ? 'warning' : 'primary');
    if (isCredit) {
      if (o.status === 'COMPLETED' && !o.arBillNo) statusHtml += '<div class="row-note warn">信用账单生成中</div>';
      if (o.status === 'CANCELLED') statusHtml += `<div class="row-note">${esc(o.cancelReason || '已取消')}</div>`;
    }
    const payHtml = isCredit ? `<div class="pay-cell"><span class="tag tag-primary">信用下单</span><div class="pc-sub blue">收货后${o.paymentTermDaysSnapshot}天</div></div>` : `<div class="pay-cell"><span class="tag tt-tag">对公转账</span><div class="pc-sub">T/T 预付</div></div>`;
    const voucherHtml = isCredit ? '<span class="voucher-dash">—</span>' : `<button class="link-btn" data-action="p08-view-tt-voucher" data-order="${o.orderNo}">查看凭证</button>`;
    const amount = isCredit ? money(o.totalAmount) : '$' + num(o.totalAmount);
    return `<tr>
      <td><div class="order-no">${o.orderNo}</div><div class="order-time">${esc(o.orderTime)}</div><div class="row-note">${esc(App.supplierName(o.supplierId))}</div></td>
      <td><div class="order-goods-cell"><span class="thumb ${g.thumb || 'thumb-gift'}" style="width:38px;height:38px;font-size:13px;">${g.thumbChar || '货'}</span><div><div class="og-name" title="${esc(g.name)}${o.goods.length > 1 ? ` 等 ${o.goods.length} 种商品` : ''}">${esc(g.name)}${o.goods.length > 1 ? ` ${tag(`等 ${o.goods.length} 种商品`, 'info')}` : ''}</div><div class="og-spec">${esc(g.spec || '')} · ${o.goods.length > 1 ? `共 ${totalQty} 件` : `×${g.qty || 1}`}</div></div></div></td>
      <td class="nowrap">${isCredit ? '人民币(¥)' : '美元($)'}</td>
      <td class="num">${amount}</td>
      <td>${payHtml}</td>
      <td>${voucherHtml}</td>
      <td>${isCredit ? '<span class="voucher-dash">—</span>' : (o.oldTt && o.oldTt.voucherStatus === 'PENDING_AUDIT' ? tag('待审核', 'warning') : tag('已通过', 'success'))}</td>
      <td>${statusHtml}</td>
      <td>${buyerOpsHtml(o)}</td>
    </tr>`;
  }
  App.views.p08 = function () {
    const f = App.ui.p08; const all = buyerOrdersAll(f.buyer);
    const tabsHtml = BUYER_TABS.map(t => {
      const cnt = all.filter(o => buyerOrderTab(o, t.key)).length;
      return `<button class="status-tab ${f.tab === t.key ? 'active' : ''}" data-action="p08-tab" data-tab="${t.key}">${t.label}(${cnt})</button>`;
    }).join('');
    const rows = filteredBuyerOrders();
    const content = `<div class="wb-card">
      <div class="flex-between mb-12 wrap gap-8">
        <div><h2 style="font-size:17px;font-weight:600;display:flex;align-items:center;gap:8px;">${icon('order')}我的订单<span class="text-sm muted" style="font-weight:400;">下单、收货、还款与售后入口</span></h2><div class="text-13 muted mt-4">信用订单跳过「待付款」直接进入「待发货」。</div></div>
        <div class="buyer-switch">当前买家：<div class="seg-tabs"><button class="seg-tab ${f.buyer === 'zhangsan' ? 'active' : ''}" data-action="p08-buyer" data-buyer="zhangsan">张三（河北诚达商贸）</button><button class="seg-tab ${f.buyer === 'lisi' ? 'active' : ''}" data-action="p08-buyer" data-buyer="lisi">李四商贸有限公司</button></div></div>
      </div>
      <div class="buyer-filter-bar">
        <div class="filter-item"><label>支付方式：</label><select class="select" id="p08-payType" data-change="p08-filter"><option value="all" ${f.payType === 'all' ? 'selected' : ''}>全部</option><option value="credit" ${f.payType === 'credit' ? 'selected' : ''}>信用额度支付</option><option value="tt" ${f.payType === 'tt' ? 'selected' : ''}>对公转账（旧 T/T）</option></select></div>
        <div class="filter-item"><label>订单编号：</label><input class="input" id="p08-orderNo" placeholder="请输入订单编号" value="${esc(f.orderNo)}" data-enter="p08-search"></div>
        <div class="filter-actions"><button class="btn btn-primary btn-sm" data-action="p08-search">${icon('search', 'icon-sm')}搜索</button><button class="btn btn-sm" data-action="p08-reset">重置</button></div>
        <div class="status-tabs" style="margin-left:auto;">${tabsHtml}</div>
      </div>
      <div class="table-wrap">
        <table class="el-table buyer-order-table">
          <thead><tr><th>订单编号 / 供应商</th><th>商品信息</th><th>交易币种</th><th class="num">订单金额</th><th>支付方式</th><th>付款凭证</th><th>凭证审核状态</th><th>订单状态 / 倒计时</th><th>操作</th></tr></thead>
          <tbody>${rows.map(buyerOrderRow).join('') || `<tr><td colspan="9">${emptyState('暂无符合条件的订单')}</td></tr>`}</tbody>
        </table>
      </div>
      <div class="list-footer"><span>共 ${rows.length} 条订单</span></div>
    </div>`;
    return App.wbShell('p08', content);
  };
  function collectP08() {
    const f = App.ui.p08; const pay = App.$('#p08-payType'), no = App.$('#p08-orderNo');
    if (pay) f.payType = pay.value; if (no) f.orderNo = no.value;
  }
  App.actions['p08-buyer'] = (d) => {
    App.ui.p08.buyer = d.buyer; App.ui.p08.tab = 'all'; App.ui.p08.payType = 'all'; App.ui.p08.orderNo = '';
    App.refresh(); App.toast(`已切换买家视角：${App.buyerDisplayName(d.buyer)}`, 'info', 2000);
  };
  App.actions['p08-tab'] = (d) => { App.ui.p08.tab = d.tab; App.refresh(); };
  App.actions['p08-filter'] = () => { collectP08(); App.refresh(); };
  App.actions['p08-search'] = () => { collectP08(); App.refresh(); };
  App.actions['p08-reset'] = () => { App.ui.p08.tab = 'all'; App.ui.p08.payType = 'all'; App.ui.p08.orderNo = ''; App.refresh(); };
  App.actions['p08-detail'] = (d) => App.navigate('orderDetail', { side: 'buyer', orderNo: d.order });
  App.actions['p08-logistics'] = (d) => App.modals.logistics({ orderNo: d.order });
  App.actions['p08-cancel'] = (d) => {
    const o = App.order(d.order); if (!o) return;
    if (o.status !== 'WAIT_SHIP') { App.toast('订单状态已变更，请刷新后重试', 'error', 2400); App.refresh(); return; }
    const release = round2(o.totalAmount - (o.creditReleased || 0));
    App.confirmModal({
      title: '取消订单', type: 'warning', okText: '确认取消订单', cancelText: '再想想',
      body: `确认取消订单 <b>${o.orderNo}</b> 吗？<br>未发货阶段买家取消<span class="bold">无需供应商审核，提交后立即生效</span>：将释放已占用信用额度 <b class="text-orange">${money(release)}</b>，并恢复商品可售数量。取消后不可恢复。`,
      onOk() { App.cancelOrderByBuyer(o.orderNo, '买家未发货前取消订单（无需供应商审核）'); }
    });
  };
  App.actions['p08-confirm-receive'] = (d) => {
    const o = App.order(d.order); if (!o) return;
    const pend = buyerPendingRefund(o.orderNo);
    if (pend) { App.toast('售后处理中，已暂停自动确认收货，请等待供应商审核完成', 'warning', 3000); return; }
    const due = addDays(today(), o.paymentTermDaysSnapshot);
    App.confirmModal({
      title: '确认收货', type: 'warning', okText: '确认已收到货',
      body: `确认订单 <b>${o.orderNo}</b> 已收到全部货物吗？<br>确认收货后将立即生成信用应收账单，账期自确认收货日起算（本单 ${o.paymentTermDaysSnapshot} 天），到期日 <b>${due}</b>；同时开启确认收货后 15 天售后期。`,
      onOk() { App.confirmOrderReceipt(o.orderNo, 'buyer'); }
    });
  };
  App.actions['p08-aftersale'] = (d) => {
    const o = App.order(d.order); if (!o) return;
    const pend = buyerPendingRefund(o.orderNo);
    if (pend) { App.toast('该订单已有处理中的售后申请，请等待供应商审核', 'warning'); return; }
    if (o.status === 'COMPLETED' && afterSaleExpired(o)) { App.toast('已超过确认收货后 15 天售后期，如需售后请联系供应商线下协商', 'warning', 3200); return; }
    if (o.status === 'WAIT_RECEIVE' && o.preConfirmAfterSaleCount >= 3) { App.toast('本订单收货前售后次数已达上限，到期将自动确认收货', 'warning', 3000); return; }
    if (o.status === 'COMPLETED' && !o.arBillNo) { App.toast('信用账单正在生成中，请稍后刷新重试', 'warning', 3000); return; }
    if (o.payType !== 'CREDIT') { App.toast('旧 T/T 外贸订单售后服务请与供应商线下协商', 'info'); return; }
    App.modals.m08({ orderNo: o.orderNo });
  };
  App.actions['p08-refund-detail'] = (d) => App.modals.refundDetail({ refundNo: d.refund, viewer: 'buyer' });
  App.actions['p08-return-logistics'] = (d) => App.modals.returnLogistics({ refundNo: d.refund });
  App.actions['p08-refund-cancel'] = (d) => {
    const r = App.refund(d.refund); if (!r) return;
    if (!['PENDING_AUDIT', 'WAIT_RETURN'].includes(r.status)) { App.toast('该售后申请已处理，无法撤销', 'info', 2400); return; }
    const o = App.order(r.orderNo);
    const extNote = r.stage === 'PRE_CONFIRM' && o && o.status === 'WAIT_RECEIVE' ? '；若当前距自动确认收货不足 48 小时，将补足至少 48 小时收货窗口' : '';
    App.confirmModal({
      title: '撤销售后申请', type: 'warning', okText: '确认撤销', cancelText: '再想想',
      body: `确认撤销售后申请 <b>${r.refundNo}</b> 吗？<br>撤销后将结束本次售后流程，信用额度、账单余额与商品可售数量均不变${extNote}。`,
      onOk() { App.cancelBuyerRefund(r.refundNo); }
    });
  };
  App.actions['p08-repay'] = (d) => {
    const o = App.order(d.order); if (!o) return;
    if (o.payType !== 'CREDIT') { App.toast('旧 T/T 外贸订单请查看付款凭证，不生成信用应收账单', 'info', 2400); return; }
    if (!o.arBillNo) { App.toast('信用账单正在生成中，请稍后刷新重试', 'warning', 3200); return; }
    const b = App.bill(o.arBillNo);
    App.ui.p09.buyer = o.buyerId; App.ui.p09.tab = 'bills'; App.ui.p09.billSupplier = o.supplierId; App.ui.p09.billSub = b && b.unpaidAmount > 0 ? 'unpaid' : 'paid'; App.ui.p09.selectedBills = []; App.ui.p09.highlightBill = o.arBillNo;
    App.navigate('p09');
    App.toast(`已定位到信用账单 ${o.arBillNo}`, 'info', 2200);
  };
  App.actions['p08-view-tt-voucher'] = (d) => { const o = App.order(d.order); if (o) App.modals.receipt({ title: 'T/T 付款凭证预览（旧外贸流程）', kind: 'tt', order: o }); };
  App.actions['p08-invoice'] = () => App.toast('查看发票功能暂未开放', 'info', 2000);

  /* ============================================================
     P09 · 个人中心 -> 我的信用与账单（3-Tab）
     ============================================================ */
  function buyerAccountsOf(buyerId) { return DB.ACCOUNTS.filter(a => a.buyerId === buyerId); }
  function billPendingAmount(billNo) {
    return round2(DB.VOUCHERS.filter(v => v.auditStatus === 'PENDING_AUDIT').reduce((s, v) => { const a = v.allocations.find(x => x.billNo === billNo); return s + (a ? a.applyAmount : 0); }, 0));
  }
  function billHasPendingVoucher(billNo) { return DB.VOUCHERS.some(v => v.auditStatus === 'PENDING_AUDIT' && v.allocations.some(x => x.billNo === billNo)); }
  App.billPendingAmount = billPendingAmount;

  App.views.p09 = function () {
    const f = App.ui.p09; const buyer = DB.BUYERS[f.buyer] || DB.BUYERS.zhangsan;
    const buyerBills = DB.BILLS.filter(b => b.buyerId === f.buyer);
    const unpaidCount = buyerBills.filter(b => b.unpaidAmount > 0).length;
    const pendingV = DB.VOUCHERS.filter(v => v.buyerId === f.buyer && v.auditStatus === 'PENDING_AUDIT').length;
    const switchHtml = `<div class="buyer-switch">当前买家：<div class="seg-tabs"><button class="seg-tab ${f.buyer === 'zhangsan' ? 'active' : ''}" data-action="p09-buyer" data-buyer="zhangsan">张三（河北诚达商贸）</button><button class="seg-tab ${f.buyer === 'lisi' ? 'active' : ''}" data-action="p09-buyer" data-buyer="lisi">李四商贸有限公司</button></div></div>`;
    const mainTabs = `<div class="p09-main-tabs">
      <button class="p09-main-tab ${f.tab === 'credit' ? 'active' : ''}" data-action="p09-tab" data-tab="credit">我的信用额度</button>
      <button class="p09-main-tab ${f.tab === 'bills' ? 'active' : ''}" data-action="p09-tab" data-tab="bills">我的信用账单${unpaidCount ? ` <span class="badge blue">${unpaidCount}</span>` : ''}</button>
      <button class="p09-main-tab ${f.tab === 'vouchers' ? 'active' : ''}" data-action="p09-tab" data-tab="vouchers">我的还款凭证${pendingV ? ` <span class="badge blue">${pendingV}</span>` : ''}</button>
    </div>`;
    let body = '';
    if (f.tab === 'credit') {
      const allAcc = buyerAccountsOf(f.buyer);
      const cards = allAcc.map(acc => {
        const info = App.buyerCreditInfo(acc);
        const unpaid = buyerBills.filter(b => b.supplierId === acc.supplierId && b.unpaidAmount > 0);
        const hidden = info.key === 'unopened' && info.group === 'frozen' && acc.usedCredit <= 0 && unpaid.length === 0;
        return { acc, info, unpaid, hidden };
      }).filter(x => !x.hidden);
      const availCount = cards.filter(c => c.info.group === 'available').length;
      const frozenCount = cards.filter(c => c.info.group === 'frozen').length;
      let group = f.creditGroup;
      if (group === 'available' && availCount === 0 && frozenCount > 0) group = 'frozen';
      App.ui.p09.creditGroup = group;
      const visible = cards.filter(c => c.info.group === group).sort((a, b) => (a.info.group === b.info.group ? 0 : 0));
      const cardHtml = visible.map(({ acc, info, unpaid }) => {
        const sup = DB.SUPPLIERS[acc.supplierId];
        const over = App.overAmountOf(acc); const avail = App.availableOf(acc);
        const usable = info.key === 'normal' && info.group === 'available';
        const canRepay = unpaid.length > 0;
        const reasonCls = info.tagType === 'danger' || info.tagType === 'warning' ? 'red' : info.tagType === 'info' ? 'grey' : '';
        const reasonText = info.key === 'normal' ? '额度充足，支持信用下单' : info.reasons.join('；');
        const availHtml = over > 0 ? `<div class="cm-value red">${money(0)}</div><div class="cm-sub">超额 ${money(over)}</div>` : `<div class="cm-value ${usable ? 'blue' : 'grey'}">${money(avail)}</div>${!usable ? '<div class="cm-sub" style="color:#98A4B4;">当前冻结不可用</div>' : ''}`;
        return `<div class="credit-card ${info.group === 'frozen' ? 'frozen' : ''} ${info.key === 'unopened' ? 'disabled' : ''}">
          <div class="cc-head"><div class="cc-shop"><div class="cc-logo">${esc(sup.logoChar)}</div><div><div class="cc-name">${esc(sup.name)}</div><div class="cc-type">${esc(acc.category)} · 分销等级：${esc(acc.level)}</div></div></div><div class="cc-status-wrap">${tag(info.label, info.tagType)}<div class="cc-reason ${reasonCls}">${esc(reasonText)}</div></div></div>
          <div class="cc-metrics">
            <div class="cc-metric"><div class="cm-label">授信总额度</div><div class="cm-value">${money(acc.creditLimit)}</div></div>
            <div class="cc-metric"><div class="cm-label">已用额度</div><div class="cm-value ${acc.usedCredit > 0 ? 'orange' : ''}">${money(acc.usedCredit)}</div></div>
            <div class="cc-metric"><div class="cm-label">可用额度</div>${availHtml}</div>
          </div>
          <div class="cc-term-row"><span class="term-txt">${icon('clock', 'icon-sm')}账期规则：确认收货后 <b>${acc.paymentTermDays} 天</b> 到期</span>${unpaid.length ? `<button class="link-btn cc-overdue-link" data-action="p09-go-repay" data-supplier="${acc.supplierId}">${unpaid.length} 笔账单待还，去还款 &gt;</button>` : `<span>当前无未结清账单</span>`}</div>
          <div class="cc-actions">
            <button class="btn btn-sm" data-action="p09-view-bank" data-supplier="${acc.supplierId}">${icon('bank', 'icon-sm')}查看对公账户</button>
            <button class="btn btn-text btn-sm" data-action="p09-ledger" data-acc="${acc.id}">额度流水</button>
            <button class="btn btn-sm ${usable ? 'btn-primary' : ''}" ${usable ? 'data-action="p09-go-shop" data-supplier="' + acc.supplierId + '"' : 'disabled title="当前店铺信用支付不可用（' + esc(reasonText) + '），仍可使用在线支付采购"'}>去采购</button>
            <button class="btn btn-sm ${canRepay ? 'btn-primary' : ''}" ${canRepay ? 'data-action="p09-go-repay" data-supplier="' + acc.supplierId + '"' : 'disabled title="该店铺当前无未结清账单"'}>去还款</button>
          </div>
        </div>`;
      }).join('');
      body = `<div class="p09-group-row"><div class="pill-tabs">
          <button class="pill-tab ${group === 'available' ? 'active' : ''}" data-action="p09-credit-group" data-group="available">可用授信店铺(${availCount})</button>
          <button class="pill-tab ${group === 'frozen' ? 'active' : ''}" data-action="p09-credit-group" data-group="frozen">冻结 / 待结清店铺(${frozenCount})</button>
        </div><div class="text-sm muted">${f.buyer === 'zhangsan' ? '按店独立隔离：A 店逾期不会影响 B 店额度；关闭授信且无欠款的店铺已自动隐藏。' : '该买家当前可用授信店铺为 0，冻结 / 待结清店铺仍保留对公账户查看与还款入口。'}</div></div>
        ${visible.length ? `<div class="credit-cards">${cardHtml}</div>` : `<div class="empty-cards">${group === 'available' ? '暂无可用授信店铺' : '暂无冻结 / 待结清店铺'}<div class="text-sm muted mt-8">${f.buyer === 'zhangsan' ? '可切换上方分组查看其他店铺，或前往进货车使用在线支付采购。' : '可切换至「张三」查看多店铺额度隔离与跨店合并还款拦截效果。'}</div></div>`}
`;
    } else if (f.tab === 'bills') {
      const suppliers = Array.from(new Set(buyerBills.map(b => b.supplierId)));
      const supplierId = f.billSupplier;
      const sub = f.billSub;
      const filtered = buyerBills.filter(b => {
        if (supplierId !== 'all' && b.supplierId !== supplierId) return false;
        if (sub === 'unpaid') return b.unpaidAmount > 0;
        if (sub === 'overdue') return b.unpaidAmount > 0 && b.isOverdue;
        if (sub === 'paid') return b.unpaidAmount <= 0;
        return true;
      }).sort((a, b) => {
        if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
        return String(a.dueDate).localeCompare(String(b.dueDate));
      });
      const selected = f.selectedBills.map(App.bill).filter(b => b && b.buyerId === f.buyer && b.unpaidAmount > 0 && (supplierId === 'all' || b.supplierId === supplierId) && filtered.includes(b));
      App.ui.p09.selectedBills = selected.map(b => b.billNo);
      const selSupplier = selected.length ? selected[0].supplierId : null;
      const crossExist = selSupplier && filtered.some(b => b.unpaidAmount > 0 && b.supplierId !== selSupplier);
      const selTotal = round2(selected.reduce((s, b) => s + b.unpaidAmount, 0));
      const counts = {
        unpaid: buyerBills.filter(b => b.unpaidAmount > 0).length,
        overdue: buyerBills.filter(b => b.unpaidAmount > 0 && b.isOverdue).length,
        paid: buyerBills.filter(b => b.unpaidAmount <= 0).length,
        all: buyerBills.length
      };
      const supOptions = `<option value="all" ${supplierId === 'all' ? 'selected' : ''}>全部供应商</option>` + suppliers.map(s => `<option value="${s}" ${supplierId === s ? 'selected' : ''}>${esc(App.supplierName(s))}</option>`).join('');
      const subTabs = [['unpaid', '待还款'], ['overdue', '已逾期'], ['paid', '已结清'], ['all', '全部']].map(([k, label]) => `<button class="pill-tab ${sub === k ? 'active' : ''}" data-action="p09-bill-sub" data-sub="${k}">${label}（${counts[k]}）</button>`).join('');
      const trs = filtered.map(b => {
        const canSelect = b.unpaidAmount > 0;
        const cross = selSupplier && b.supplierId !== selSupplier;
        const checked = selected.some(x => x.billNo === b.billNo);
        const disabled = !canSelect || (cross && !checked);
        const tip = !canSelect ? '该账单已结清，无需选择' : cross ? '仅支持同一供应商的账单合并还款' : '';
        const pend = billPendingAmount(b.billNo);
        const highlight = f.highlightBill === b.billNo;
        return `<tr class="${checked ? 'is-selected' : ''} ${highlight ? 'row-highlight' : ''}">
          <td class="center"><span class="ck-wrap" title="${esc(tip)}"><input type="checkbox" class="table-check" data-change="p09-select-bill" data-bill="${b.billNo}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} aria-label="选择账单"></span></td>
          <td><div class="bill-no">${b.billNo}</div>${pend > 0 ? `<div class="pending-chip">${icon('clock', 'icon-sm')}有 ${money(pend)} 待审核</div>` : ''}${b.overflowAmount > 0 ? `<div class="overflow-chip">溢收 ${money(b.overflowAmount)} 待线下退还</div>` : ''}</td>
          <td><div>${esc(App.supplierName(b.supplierId))}</div><div class="cell-sub">订单 ${b.orderNo}</div></td>
          <td class="num">${money(b.payableAmount)}${b.refundDeductAmount > 0 ? `<div class="cell-sub">售后扣减 -${money(b.refundDeductAmount)}</div>` : ''}</td>
          <td class="num">${money(b.paidAmount)}</td>
          <td class="num"><span class="${b.unpaidAmount > 0 ? 'amount-orange' : 'muted'}">${money(b.unpaidAmount)}</span></td>
          <td><div class="nowrap">${b.dueDate}</div><div class="mt-4">${App.billOverdueTag(b)}</div></td>
          <td>${App.billStatusTag(b)}</td>
          <td><button class="link-btn" data-action="p09-view-bill" data-bill="${b.billNo}">查看详情</button></td>
        </tr>`;
      }).join('');
      body = `
        <div class="alert alert-info p09-notice">${icon('info')}<div><b>待审核凭证不豁免到期逾期冻结：</b>待审核凭证不视为已还款、不豁免到期后的逾期冻结，以供应商财务核销入账为准；如临近到期请及时与供应商财务确认核销进度。</div></div>
        <div class="p09-bill-filter">
          <div class="filter-left"><select class="select" id="p09-billSupplier" data-change="p09-bill-filter" aria-label="按供应商筛选">${supOptions}</select><div class="pill-tabs">${subTabs}</div></div>
          <div class="flex-center gap-8">${crossExist ? `<span class="text-sm" style="color:#C7831D;">${icon('warning', 'icon-sm')} 仅支持同一供应商的账单合并还款，其他店铺账单已置灰</span>` : '<span class="text-sm muted">勾选同一供应商的多张账单可合并上传 1 张回单</span>'}</div>
        </div>
        <div class="table-wrap">
          <table class="el-table p09-table">
            <thead><tr><th class="center" style="width:38px;"></th><th>账单号</th><th>供应商 / 关联订单</th><th class="num">当前应付</th><th class="num">已核销</th><th class="num">未还余额</th><th>到期日 / 逾期状态</th><th>账单状态</th><th>操作</th></tr></thead>
            <tbody>${trs || `<tr><td colspan="9">${emptyState(sub === 'overdue' ? '当前没有已逾期的信用账单' : '暂无符合条件的信用账单')}</td></tr>`}</tbody>
          </table>
        </div>
        <div class="p09-repay-bar">
          <div class="rb-info"><span>已选 <b>${selected.length}</b> 笔账单</span><span>未还合计 <b class="blue">${money(selTotal)}</b></span>${selSupplier ? `<span class="muted">${esc(App.supplierName(selSupplier))}</span>` : ''}${crossExist ? '<span class="rb-warn">仅支持同一供应商账单合并还款</span>' : ''}</div>
          <button class="btn btn-primary" data-action="p09-merge-pay" ${selected.length ? '' : 'disabled'} title="${selected.length ? '合并上传线下还款回单' : '请先勾选同一供应商的未结清账单'}">合并去还款${selected.length ? `（${selected.length}）` : ''}</button>
        </div>`;
    } else {
      const vs = DB.VOUCHERS.filter(v => v.buyerId === f.buyer).filter(v => f.voucherFilter === 'all' || v.auditStatus === f.voucherFilter).slice().sort((a, b) => String(b.submitTime).localeCompare(String(a.submitTime)));
      const vf = [['all', '全部'], ['PENDING_AUDIT', '待审核'], ['APPROVED', '已通过'], ['REJECTED', '已驳回'], ['CLOSED_BY_MANUAL_VERIFY', '已由主动核销关闭']].map(([k, label]) => `<button class="pill-tab ${f.voucherFilter === k ? 'active' : ''}" data-action="p09-voucher-filter" data-val="${k}">${label}</button>`).join('');
      const trs = vs.map(v => {
        const meta = App.VOUCHER_STATUS_META[v.auditStatus] || { label: v.auditStatus, type: 'info' };
        const reason = v.auditStatus === 'REJECTED' ? `<div class="text-red">${esc(v.rejectReason || '')}</div>` : v.auditStatus === 'APPROVED' && v.diffReason ? `<div class="text-orange">${esc(v.diffReason)}</div>` : v.auditStatus === 'CLOSED_BY_MANUAL_VERIFY' ? `<div class="muted">供应商财务已主动登记核销，对应待审凭证自动关闭并通知买家</div>` : v.auditStatus === 'APPROVED' ? `<span class="muted">—</span>` : (billHasPendingVoucherBrief(v) ? '<span class="muted">等待供应商财务审核，审核前仍按未结清处理</span>' : '<span class="muted">—</span>');
        const reopenable = v.allocations.map(a => App.bill(a.billNo)).filter(b => b && b.unpaidAmount > 0);
        let ops = `<button class="link-btn" data-action="p09-voucher-receipt" data-voucher="${v.voucherNo}">查看回单</button>`;
        if (v.auditStatus === 'REJECTED') ops += `<button class="link-btn ${reopenable.length ? '' : 'disabled'}" data-action="p09-reupload" data-voucher="${v.voucherNo}" ${reopenable.length ? '' : 'data-disabled-tip="原凭证关联账单已结清，无需重新上传"'}>重新上传</button>`;
        return `<tr>
          <td><div class="bill-no">${v.voucherNo}</div><div class="sub-line">提交：${esc(v.submitTime)}</div></td>
          <td>${esc(App.supplierName(v.supplierId))}</td>
          <td class="center">${v.allocations.length} 张<div class="sub-line">${v.allocations.map(a => a.billNo).join('<br>')}</div></td>
          <td class="num">${money(v.voucherAmount)}</td>
          <td class="num">${v.verifiedTotalAmount == null ? '<span class="muted">—</span>' : money(v.verifiedTotalAmount)}</td>
          <td>${v.payDate}</td>
          <td class="nowrap">${esc(v.bankRefNo)}</td>
          <td>${tag(meta.label, meta.type)}${v.receiveDate ? `<div class="sub-line">收款日 ${v.receiveDate}</div>` : ''}</td>
          <td style="max-width:220px;line-height:1.55;">${reason}</td>
          <td class="ops">${ops}</td>
        </tr>`;
      }).join('');
      body = `
        <div class="flex-between mb-10 wrap gap-8"><div class="pill-tabs">${vf}</div><span class="text-sm muted">${icon('info', 'icon-sm')} 待审核凭证不视为已还款，不豁免到期后的逾期冻结；实核额与申报额不一致时，供应商财务必填差异说明并透传至此。</span></div>
        <div class="table-wrap">
          <table class="el-table p09-voucher-table">
            <thead><tr><th>凭证号</th><th>供应商</th><th class="center">合并账单数</th><th class="num">申报额</th><th class="num">实核额</th><th>打款日期</th><th>银行流水号</th><th>状态</th><th>财务差异说明 / 驳回原因</th><th>操作</th></tr></thead>
            <tbody>${trs || `<tr><td colspan="10">${emptyState('暂无符合条件的还款凭证')}</td></tr>`}</tbody>
          </table>
        </div>
        <div class="list-footer"><span>共 ${vs.length} 张还款凭证</span></div>`;
    }
    const content = `<div class="wb-card">
      <div class="p09-top"><div><h2>${icon('credit')}我的信用与账单</h2><div class="p09-tip">按供应商维度独立授信、独立账单、独立还款；跨店额度互不通用，A 店逾期不影响 B 店。</div></div>${switchHtml}</div>
      ${mainTabs}${body}
    </div>`;
    return App.wbShell('p09', content);
  };
  function billHasPendingVoucherBrief(v) { return DB.VOUCHERS.some(x => x.buyerId === v.buyerId && x.auditStatus === 'PENDING_AUDIT' && x.allocations.some(a => v.allocations.some(b => b.billNo === a.billNo))); }
  App.actions = App.actions || {};
  App.actions['p09-buyer'] = (d) => {
    App.ui.p09.buyer = d.buyer; App.ui.p09.creditGroup = 'available'; App.ui.p09.billSupplier = 'all'; App.ui.p09.billSub = 'unpaid'; App.ui.p09.voucherFilter = 'all'; App.ui.p09.selectedBills = []; App.ui.p09.highlightBill = '';
    App.refresh(); App.toast(`已切换买家视角：${App.buyerDisplayName(d.buyer)}`, 'info', 2200);
  };
  App.actions['p09-tab'] = (d) => { App.ui.p09.tab = d.tab; App.ui.p09.selectedBills = []; App.ui.p09.highlightBill = ''; App.refresh(); };
  App.actions['p09-credit-group'] = (d) => { App.ui.p09.creditGroup = d.group; App.refresh(); };
  App.actions['p09-view-bank'] = (d) => App.modals.bankInfo({ supplierId: d.supplier, title: '供应商对公收款账户（最新）' });
  App.actions['p09-ledger'] = (d) => App.modals.d01({ accountId: d.acc, role: 'buyer' });
  App.actions['p09-go-shop'] = (d) => { App.navigate('cart'); App.toast(`已返回前台进货车；${App.supplierName(d.supplier)} 的精选现货已分组展示`, 'info', 2400); };
  App.actions['p09-go-repay'] = (d) => {
    const supplierId = d.supplier;
    App.ui.p09.tab = 'bills'; App.ui.p09.billSupplier = supplierId || 'all'; App.ui.p09.billSub = 'unpaid'; App.ui.p09.selectedBills = []; App.ui.p09.highlightBill = '';
    App.refresh();
  };
  App.actions['p09-bill-filter'] = (d, el) => { App.ui.p09.billSupplier = el.value; App.ui.p09.selectedBills = []; App.ui.p09.highlightBill = ''; App.refresh(); };
  App.actions['p09-bill-sub'] = (d) => { App.ui.p09.billSub = d.sub; App.ui.p09.selectedBills = []; App.ui.p09.highlightBill = ''; App.refresh(); };
  App.actions['p09-select-bill'] = (d, el) => {
    const f = App.ui.p09; const b = App.bill(d.bill); if (!b) return;
    if (el.checked) {
      const selected = f.selectedBills.map(App.bill).filter(Boolean);
      if (selected.length && selected[0].supplierId !== b.supplierId) { el.checked = false; App.toast('仅支持同一供应商的账单合并上传同一笔打款回单', 'warning', 2800); return; }
      if (!f.selectedBills.includes(d.bill)) f.selectedBills.push(d.bill);
    } else f.selectedBills = f.selectedBills.filter(n => n !== d.bill);
    f.highlightBill = '';
    App.refresh();
  };
  App.actions['p09-merge-pay'] = () => {
    const f = App.ui.p09; const sel = f.selectedBills.map(App.bill).filter(b => b && b.buyerId === f.buyer && b.unpaidAmount > 0);
    if (!sel.length) { App.toast('请先勾选同一供应商的未结清账单', 'warning'); return; }
    if (new Set(sel.map(b => b.supplierId)).size > 1) { App.toast('仅支持同一供应商的账单合并上传同一笔打款回单', 'warning'); return; }
    App.modals.m09({ billNos: sel.map(b => b.billNo) });
  };
  App.actions['p09-view-bill'] = (d) => App.modals.d02({ billNo: d.bill, role: 'buyer' });
  App.actions['p09-voucher-filter'] = (d) => { App.ui.p09.voucherFilter = d.val; App.refresh(); };
  App.actions['p09-voucher-receipt'] = (d) => { const v = App.voucher(d.voucher); if (v) App.modals.receipt({ title: '还款回单预览', kind: 'ar', voucher: v }); };
  App.actions['p09-reupload'] = (d) => {
    const v = App.voucher(d.voucher); if (!v) return;
    const reopen = v.allocations.map(a => App.bill(a.billNo)).filter(b => b && b.unpaidAmount > 0);
    if (!reopen.length) { App.toast('原凭证关联账单已结清，无需重新上传', 'info'); return; }
    if (new Set(reopen.map(b => b.supplierId)).size > 1) { App.toast('原凭证账单归属异常，请重新勾选同店账单', 'warning'); return; }
    App.modals.m09({ billNos: reopen.map(b => b.billNo), prefill: { voucherAmount: Math.min(v.voucherAmount, round2(reopen.reduce((s, b) => s + b.unpaidAmount, 0))), bankRefNo: v.bankRefNo, payDate: today() }, reuploadFrom: v.voucherNo });
  };

  /* ============================================================
     个人中心 -> 我的供应商（轻度联动）
     ============================================================ */
  App.views.p09Suppliers = function () {
    const buyerId = 'zhangsan';
    const accounts = buyerAccountsOf(buyerId);
    const rows = accounts.map(acc => {
      const info = App.buyerCreditInfo(acc); const sup = DB.SUPPLIERS[acc.supplierId];
      const unpaid = DB.BILLS.filter(b => b.buyerId === buyerId && b.supplierId === acc.supplierId && b.unpaidAmount > 0).length;
      return `<tr>
        <td><div class="flex-center gap-8"><div class="thumb ${acc.supplierId === 'yutai' ? 'thumb-gift' : acc.supplierId === 'huaxin' ? 'thumb-mortar' : 'thumb-grain'}" style="width:34px;height:34px;font-size:13px;">${esc(sup.logoChar)}</div><div><div class="dist-name">${esc(sup.name)}</div><div class="dist-sub">${esc(sup.bank.bank)} · 尾号 ${App.tail4(sup.bank.accountNo)}</div></div></div></td>
        <td>${esc(acc.category)}</td>
        <td>${esc(acc.level)}<div class="cell-sub">${acc.discount < 1 ? (acc.discount * 10) + ' 折' : '无折扣'}</div></td>
        <td>${acc.relationStatus === 'ACTIVE' ? tag('合作中', 'success') : tag('已解绑', 'info')}</td>
        <td>${tag(info.label, info.tagType)}<div class="cc-reason ${info.group === 'frozen' ? 'red' : ''}" style="text-align:left;max-width:none;">${esc(info.key === 'normal' ? '额度充足' : info.reasons.join('；'))}</div></td>
        <td class="num"><div class="avail-strong ${info.group === 'frozen' ? '' : ''}" style="${info.group === 'frozen' ? 'color:#909399;' : ''}">${money(App.availableOf(acc))}</div>${App.overAmountOf(acc) > 0 ? `<div class="over-line num">超额 ${money(App.overAmountOf(acc))}</div>` : ''}</td>
        <td class="ops"><button class="link-btn" data-action="p09s-view-credit" data-acc="${acc.id}" data-supplier="${acc.supplierId}">查看额度</button><button class="link-btn" data-action="p09s-repay" data-supplier="${acc.supplierId}" ${unpaid ? '' : 'disabled title="当前无未结清账单"'}>去还款${unpaid ? `（${unpaid}）` : ''}</button></td>
      </tr>`;
    }).join('');
    const content = `<div class="wb-card">
      <div class="flex-between mb-12 wrap gap-8"><div><h2 style="font-size:17px;font-weight:600;display:flex;align-items:center;gap:8px;">${icon('share')}我的供应商</h2><div class="text-13 muted mt-4">当前买家：张三（河北诚达商贸） · 仅在已建立合作关系的供应商店铺展示授信入口</div></div><button class="btn btn-primary btn-sm" data-action="p09s-open-credit">前往「我的信用与账单」 &gt;</button></div>
      <div class="table-wrap"><table class="el-table">
        <thead><tr><th>供应商名称</th><th>经营类目</th><th>分销等级</th><th>合作状态</th><th>授信状态</th><th class="num">可用额度</th><th>操作</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <div class="list-footer"><span>共 ${accounts.length} 家合作供应商</span></div>
    </div>`;
    return App.wbShell('p09Suppliers', content);
  };
  App.actions['p09s-view-credit'] = (d) => {
    const acc = App.account(d.acc);
    App.ui.p09.buyer = 'zhangsan'; App.ui.p09.tab = 'credit';
    App.ui.p09.creditGroup = acc ? App.buyerCreditInfo(acc).group : 'available';
    App.ui.p09.highlightBill = '';
    App.navigate('p09');
  };
  App.actions['p09s-repay'] = (d) => { App.ui.p09.buyer = 'zhangsan'; App.ui.p09.tab = 'bills'; App.ui.p09.billSupplier = d.supplier || 'all'; App.ui.p09.billSub = 'unpaid'; App.ui.p09.selectedBills = []; App.navigate('p09'); };
  App.actions['p09s-open-credit'] = () => { App.ui.p09.buyer = 'zhangsan'; App.ui.p09.tab = 'credit'; App.navigate('p09'); };

  /* ============================================================
     P10 · 个人中心 -> 我的钱包（对齐图四）
     ============================================================ */
  function walletOverdueInfo() {
    const eff = App.activeOverdueCommissionBills('yutai');
    const unpaid = round2(eff.reduce((s, b) => s + b.unpaidAmount, 0));
    return { bills: eff, count: eff.length, unpaid };
  }
  App.views.p10 = function () {
    const w = DB.WALLET, f = App.ui.p10, frozen = App.isSupplierFrozen('yutai');
    const od = walletOverdueInfo();
    const first = od.bills[0];
    const freezeTip = first ? `因平台月结佣金逾期（账单号：${first.commissionBillNo}，未缴 ${money(first.unpaidAmount)}），提现权限已临时冻结，结清佣金后自动解冻` : '';
    const banner = frozen && first ? `<div class="alert alert-danger alert-strong wallet-frozen-banner">${icon('warning')}<div class="grow"><b>您有 ${od.count} 笔逾期未结清的平台月结佣金账单（未缴 ${money(od.unpaid)}），店铺信用收单与钱包提现权限已临时冻结</b></div><div class="alert-actions"><button class="btn btn-danger btn-sm" data-action="p10-goto-pay">前往缴纳佣金 &gt;</button></div></div>` : '';
    const withdrawBtn = frozen
      ? `<span title="${esc(freezeTip)}" style="display:inline-flex;"><button class="wallet-withdraw-btn" type="button" disabled aria-disabled="true" title="${esc(freezeTip)}">立即提现</button></span>`
      : `<button class="wallet-withdraw-btn" type="button" data-action="p10-withdraw">立即提现</button>`;
    const leftAsset = `<div class="wallet-asset">
      <div class="wa-row"><span class="wa-label">可提现余额</span><span class="wa-amount">${num(w.withdrawable)}</span><span class="wa-unit">元</span>${withdrawBtn}</div>
      ${frozen ? `<div class="wallet-freeze-tip" title="${esc(freezeTip)}">${icon('warning', 'icon-sm')}${esc(freezeTip)}</div>` : ''}
      <div class="wa-sub">${icon('shield', 'icon-sm')}国家央行及认证机构资金安全保管</div>
    </div>`;
    const rightAsset = `<div class="wallet-asset"><div class="wa-row"><span class="wa-label">待结算金额</span><span class="wa-amount">${num(w.pendingSettle)}</span><span class="wa-unit">元</span></div><div class="wa-sub" style="color:#A3ADBA;">提示：统计付款订单和确认收货后未到余额中的订单金额</div></div>`;
    const tabs = `<div class="wallet-tabs"><button class="wallet-tab ${f.tab === 'income' ? 'active' : ''}" data-action="p10-tab" data-tab="income">收益明细</button><button class="wallet-tab ${f.tab === 'withdraw' ? 'active' : ''}" data-action="p10-tab" data-tab="withdraw">收益提现记录</button></div>`;
    let bodyHtml = '';
    if (f.tab === 'income') {
      const rows = w.incomeRows.filter(r => {
        if (f.q && !`${r.id} ${r.name} ${r.sector}`.toLowerCase().includes(f.q.trim().toLowerCase())) return false;
        if (f.sector !== 'all' && r.sector !== f.sector) return false;
        const d = dateOnly(r.settleTime);
        if (f.start && d < f.start) return false;
        if (f.end && d > f.end) return false;
        return true;
      });
      const trs = rows.map(r => `<tr>
        <td><span class="bill-no">${r.id}</span></td><td class="nowrap">${esc(r.settleTime)}</td><td><span class="tag ${r.sector === '知识' ? 'tag-primary' : r.sector === '好货' ? 'tag-success' : 'tag-warning'}" style="height:20px;line-height:18px;font-size:11px;">${esc(r.sector)}</span></td><td>${esc(r.name)}</td><td class="num">${num(r.orderAmount)}</td><td class="num"><b class="num" style="${r.status === '待结算' ? 'color:#3D9BFF;' : ''}">${num(r.income)}</b></td><td>${esc(r.status === '待结算' ? '待结算' : r.remark)}</td>
      </tr>`).join('');
      const totalIncome = round2(rows.reduce((s, r) => s + r.income, 0));
      bodyHtml = `<div class="wallet-filter">
          <input class="input wf-input" id="p10-q" placeholder="请输入订单编号或商品/服务名称查找" value="${esc(f.q)}" data-enter="p10-search">
          <label class="wf-label">订单结算完成时间：</label><input type="date" class="input wf-date" id="p10-start" value="${esc(f.start)}" data-enter="p10-search"><span class="wf-sep">至</span><input type="date" class="input wf-date" id="p10-end" value="${esc(f.end)}" data-enter="p10-search">
          <label class="wf-label">归属板块：</label><select class="select wf-select" id="p10-sector" data-change="p10-filter"><option value="all" ${f.sector === 'all' ? 'selected' : ''}>请选择</option><option value="知识" ${f.sector === '知识' ? 'selected' : ''}>知识</option><option value="好货" ${f.sector === '好货' ? 'selected' : ''}>好货</option><option value="服务" ${f.sector === '服务' ? 'selected' : ''}>服务</option></select>
          <button class="btn btn-primary btn-sm" data-action="p10-search">搜索</button><button class="btn btn-sm" data-action="p10-reset">重置</button><button class="btn btn-primary btn-sm" data-action="p10-export">${icon('download', 'icon-sm')}导出</button>
        </div>
        <div class="table-wrap"><table class="el-table wallet-table">
          <thead><tr><th>订单编号</th><th>订单结算完成时间</th><th>归属板块</th><th>商品/服务名称</th><th class="num">订单金额/元</th><th class="num">实际收益金额/元</th><th>备注</th></tr></thead>
          <tbody>${trs || `<tr><td colspan="7">${emptyState('暂无符合条件的收益明细')}</td></tr>`}</tbody>
        </table></div>
        <div class="wallet-debit-note">当前筛选结果 ${rows.length} 条，实际收益合计 <b class="num" style="color:#303133;">${num(totalIncome)}</b> 元。</div>`;
    } else {
      const wr = w.withdrawRecords.filter(r => {
        if (f.wStatus && f.wStatus !== 'all' && r.status !== f.wStatus) return false;
        if (f.wQ && !`${r.id} ${r.method} ${r.status}`.toLowerCase().includes(f.wQ.trim().toLowerCase())) return false;
        return true;
      });
      const trs = wr.map(r => {
        const inTransit = r.status.includes('在途');
        return `<tr><td><span class="bill-no">${r.id}</span></td><td class="nowrap">${esc(r.applyTime)}</td><td>${esc(r.method)}</td><td class="num">${num(r.amount)}</td><td><span class="tag ${inTransit ? 'tag-primary' : 'tag-success'}">${inTransit ? icon('clock', 'icon-sm') : icon('check', 'icon-sm')}${esc(r.status)}</span></td><td class="nowrap">${esc(r.finishTime)}</td><td style="max-width:260px;line-height:1.55;">${esc(r.remark)}</td></tr>`;
      }).join('');
      bodyHtml = `${frozen ? `<div class="info-box blue mb-12">${icon('info', 'icon-sm')} 当前仅冻结新发起的「立即提现」申请；冻结前已提交至连连支付通道处理中的在途提现记录继续正常展示与打款，不受本次冻结影响。</div>` : ''}
        <div class="wallet-filter"><input class="input wf-input" id="p10-wq" placeholder="请输入提现单号 / 状态查找" value="${esc(f.wQ || '')}" data-enter="p10-wsearch"><label class="wf-label">提现状态：</label><select class="select wf-select" id="p10-wstatus" data-change="p10-wfilter"><option value="all" ${(!f.wStatus || f.wStatus === 'all') ? 'selected' : ''}>全部</option><option value="连连打款处理中（在途）" ${f.wStatus === '连连打款处理中（在途）' ? 'selected' : ''}>连连打款处理中（在途）</option><option value="已到账" ${f.wStatus === '已到账' ? 'selected' : ''}>已到账</option></select><button class="btn btn-primary btn-sm" data-action="p10-wsearch">搜索</button><button class="btn btn-sm" data-action="p10-wreset">重置</button><button class="btn btn-primary btn-sm" data-action="p10-wexport">${icon('download', 'icon-sm')}导出</button></div>
        <div class="table-wrap"><table class="el-table wallet-table"><thead><tr><th>提现单号</th><th>申请时间</th><th>提现方式</th><th class="num">提现金额/元</th><th>状态</th><th>到账时间</th><th>备注</th></tr></thead><tbody>${trs || `<tr><td colspan="7">${emptyState('暂无符合条件的提现记录')}</td></tr>`}</tbody></table></div>
`;
    }
    const content = `<div class="wb-card wallet-card">
      ${banner}
      <div class="wallet-assets ${banner ? 'has-banner' : ''}">${leftAsset}${rightAsset}</div>
      ${tabs}
      <div class="wallet-body">${bodyHtml}</div>
    </div>`;
    return App.wbShell('p10', content);
  };
  App.actions['p10-goto-pay'] = () => App.navigate('p07');
  App.actions['p10-tab'] = (d) => { App.ui.p10.tab = d.tab; App.refresh(); };
  App.actions['p10-withdraw'] = () => { if (App.isSupplierFrozen('yutai')) return; App.modals.withdraw(); };
  App.actions['p10-filter'] = () => { const sec = App.$('#p10-sector'); if (sec) App.ui.p10.sector = sec.value; collectP10Income(); App.refresh(); };
  function collectP10Income() {
    const f = App.ui.p10; const get = id => { const el = App.$('#' + id); return el ? el.value : ''; };
    if (App.$('#p10-q')) f.q = get('p10-q');
    if (App.$('#p10-start')) f.start = get('p10-start');
    if (App.$('#p10-end')) f.end = get('p10-end');
    if (App.$('#p10-sector')) f.sector = get('p10-sector');
  }
  App.actions['p10-search'] = () => { collectP10Income(); App.refresh(); };
  App.actions['p10-reset'] = () => { const f = App.ui.p10; f.q = ''; f.start = ''; f.end = ''; f.sector = 'all'; App.refresh(); };
  App.actions['p10-export'] = () => {
    const f = App.ui.p10;
    const rows = DB.WALLET.incomeRows.filter(r => (!f.q || `${r.id} ${r.name} ${r.sector}`.toLowerCase().includes(f.q.trim().toLowerCase())) && (f.sector === 'all' || r.sector === f.sector) && (!f.start || dateOnly(r.settleTime) >= f.start) && (!f.end || dateOnly(r.settleTime) <= f.end));
    App.downloadCSV('我的钱包_收益明细.csv', ['订单编号', '订单结算完成时间', '归属板块', '商品/服务名称', '订单金额/元', '实际收益金额/元', '备注'], rows.map(r => [r.id, r.settleTime, r.sector, r.name, r.orderAmount.toFixed(2), r.income.toFixed(2), r.status === '待结算' ? '待结算' : r.remark]));
  };
  App.actions['p10-wfilter'] = () => { const el = App.$('#p10-wstatus'); if (el) App.ui.p10.wStatus = el.value; const q = App.$('#p10-wq'); if (q) App.ui.p10.wQ = q.value; App.refresh(); };
  App.actions['p10-wsearch'] = () => { const q = App.$('#p10-wq'); if (q) App.ui.p10.wQ = q.value; const el = App.$('#p10-wstatus'); if (el) App.ui.p10.wStatus = el.value; App.refresh(); };
  App.actions['p10-wreset'] = () => { App.ui.p10.wQ = ''; App.ui.p10.wStatus = 'all'; App.refresh(); };
  App.actions['p10-wexport'] = () => {
    const f = App.ui.p10;
    const rows = DB.WALLET.withdrawRecords.filter(r => (!f.wStatus || f.wStatus === 'all' || r.status === f.wStatus) && (!f.wQ || `${r.id} ${r.method} ${r.status}`.toLowerCase().includes(f.wQ.trim().toLowerCase())));
    App.downloadCSV('我的钱包_收益提现记录.csv', ['提现单号', '申请时间', '提现方式', '提现金额/元', '状态', '到账时间', '备注'], rows.map(r => [r.id, r.applyTime, r.method, r.amount.toFixed(2), r.status, r.finishTime, r.remark]));
  };

  /* ============================================================
     三端共用 · 订单详情（信用订单视图 / 旧 T/T 视图）
     ============================================================ */
  function detailMoney(o, n) { return o.payType === 'TT' ? '$' + num(n) : money(n); }
  function statusDescription(o, side) {
    const buyerSide = side === 'buyer';
    if (o.payType === 'TT') {
      return o.status === 'WAIT_PAY' ? '旧 T/T 外贸订单：等待买家完成线下对公转账并上传付款凭证，由供应商审核。' : '旧 T/T 外贸订单：已完成付款凭证审核与履约流程。';
    }
    if (o.status === 'WAIT_SHIP') return buyerSide ? '等待供应商发货。未发货前您可取消订单，系统将立即释放信用额度并恢复商品库存。' : '等待您录入发货信息并提交发货；未发货前买家可取消订单，您也可拒单取消（将释放已占用额度并恢复商品库存）。';
    if (o.status === 'WAIT_RECEIVE') {
      const pend = buyerPendingRefund(o.orderNo); const left = Math.max(0, daysBetween(today(), dateOnly(o.autoConfirmDeadline)));
      if (pend) return '售后处理中，已暂停自动确认收货。' + (buyerSide ? '请等待供应商审核完成后再确认收货。' : '请处理待审核售后申请；拒绝或撤销后不足 48 小时将补足至 48 小时。');
      if (o.autoConfirmFrozenByCS) return '平台客服已介入冻结自动确认收货，解除后将补足至少 48 小时收货窗口。';
      return `供应商已提交发货，发货后 15 天自动确认收货，当前剩余 ${left} 天（每日 00:15 扫描）。`;
    }
    if (o.status === 'COMPLETED') {
      if (!o.arBillNo) return '交易已完成，信用应收账单正在生成，请稍后刷新。';
      return buyerSide ? '交易已完成，信用应收账单已生成，请按账期完成线下对公打款并上传回单。' : '交易已完成，信用应收账单已生成；佣金按行固化费率计提。';
    }
    return `订单已取消：${o.cancelReason || '—'}；已占用信用额度与商品库存已释放。`;
  }
  function logisticsRows(o) {
    if (!o.logistics) return [];
    const shipped = o.shippedAt || o.orderTime;
    const d1 = addDays(dateOnly(shipped), 1);
    return [
      { text: `【石家庄市】快件已离开石家庄转运中心，发往 ${o.receiver.address.split(' ').slice(1, 3).join(' ') || '收货地'}`, time: `${d1} 08:30` },
      { text: `【石家庄市】${o.logistics.company} 已揽收，准备发往目的地`, time: shipped },
      { text: '供应商已录入发货信息并提交发货，订单进入待收货状态', time: shipped }
    ];
  }
  function commissionStatusText(o) {
    if (o.payType !== 'CREDIT') return '';
    if (o.status === 'WAIT_SHIP' || o.status === 'WAIT_RECEIVE') return '待确认收货计提（与货款回收解耦，确认收货即计提）';
    if (o.status === 'CANCELLED') return '订单已取消，不计提佣金';
    const chargeRows = DB.COMMISSION_DETAILS.filter(d => d.itemType === 'CHARGE' && d.orderNo === o.orderNo);
    if (chargeRows.length) {
      const months = Array.from(new Set(chargeRows.map(d => d.billingMonth))).sort().join('、');
      const billed = chargeRows.filter(d => d.billBindStatus === 'BILLED').length;
      if (billed === chargeRows.length) return `已计入 ${months} 月结佣金账单`;
      if (billed > 0) return `已计入 ${months} 月结佣金（部分已出账，余下待次月 1 日 02:00 出账）`;
      return `已计入 ${months} 月结佣金（待次月 1 日 02:00 出账）`;
    }
    const month = o.confirmedAt ? App.resolveBillingMonth(o.supplierId, String(o.confirmedAt).slice(0, 7)) : '';
    if (!o.arBillNo) return `已确认收货，佣金计提处理中（账单生成后归属 ${month} 月结）`;
    const issued = DB.COMMISSION_BILLS.some(b => b.supplierId === o.supplierId && b.billingMonth === month);
    return issued ? `已计入 ${month} 月结佣金账单` : `已计入 ${month} 月结佣金（待次月 1 日 02:00 出账）`;
  }
  function buildDetailSections(o, side) {
    const isCredit = o.payType === 'CREDIT';
    const g = o.goods[0] || {};
    const orderedQty = o.goods.reduce((s, x) => s + x.qty, 0);
    const orderInfo = `<div class="detail-section">
      <div class="detail-section-head"><h3>${icon('doc', 'icon-sm')}订单信息</h3><span class="text-sm muted">订单号 ${o.orderNo}</span></div>
      <div class="detail-section-body">
        <div class="detail-info-grid">
          <div class="di-item"><div class="di-label">订单编号</div><div class="di-value">${o.orderNo}</div></div>
          <div class="di-item"><div class="di-label">下单时间</div><div class="di-value">${esc(o.orderTime)}</div></div>
          <div class="di-item"><div class="di-label">支付方式</div><div class="di-value">${isCredit ? tag('信用下单', 'primary') + ' 信用额度支付' : tag('对公转账', 'info') + ' 旧 T/T 外贸'}</div></div>
          <div class="di-item"><div class="di-label">${side === 'buyer' ? '供应商' : '买家 / 分销商'}</div><div class="di-value">${esc(side === 'buyer' ? App.supplierName(o.supplierId) : App.buyerDisplayName(o.buyerId))}</div></div>
          <div class="di-item"><div class="di-label">交易币种</div><div class="di-value">${isCredit ? '人民币(¥)' : '美元($)'}</div></div>
          <div class="di-item"><div class="di-label">商品总价</div><div class="di-value num">${detailMoney(o, o.goodsAmount)}</div></div>
          <div class="di-item"><div class="di-label">运费</div><div class="di-value num">${detailMoney(o, o.freightAmount)}</div></div>
          <div class="di-item"><div class="di-label">订单应付总额</div><div class="di-value num" style="color:#FF4D4F;font-weight:700;">${detailMoney(o, o.totalAmount)}</div></div>
          <div class="di-item"><div class="di-label">优惠折扣</div><div class="di-value num">-${detailMoney(o, o.discountAmount || 0)}</div></div>
          <div class="di-item"><div class="di-label">价格条款</div><div class="di-value">${isCredit ? '—（信用订单下单后禁改价）' : esc(o.priceTerm)}</div></div>
          <div class="di-item"><div class="di-label">付款条款</div><div class="di-value">${isCredit ? `信用账期 ${o.paymentTermDaysSnapshot} 天` : esc(o.paymentTerm)}</div></div>
          <div class="di-item"><div class="di-label">配送方式</div><div class="di-value">${esc(o.delivery || '快递配送')}</div></div>
          ${o.remark ? `<div class="di-item" style="grid-column:1/-1;"><div class="di-label">留言备注</div><div class="di-value">${esc(o.remark)}</div></div>` : ''}
          <div class="di-item"><div class="di-label">订单状态</div><div class="di-value">${tag(PAY_LABEL[o.status] || o.status, o.status === 'COMPLETED' ? 'success' : o.status === 'CANCELLED' ? 'info' : 'primary')}</div></div>
        </div>
        <div class="table-wrap mt-12">
          <table class="el-table compact detail-goods-table">
            <thead><tr><th>商品 / 规格</th><th class="num">折后单价</th><th class="num">数量</th><th class="num">行实付额</th>${isCredit ? '<th class="num">收货前累计商品退款额</th>' : ''}</tr></thead>
            <tbody>${o.goods.map(x => `<tr><td><div class="flex-center gap-8"><span class="thumb ${x.thumb}" style="width:34px;height:34px;font-size:12px;">${x.thumbChar}</span><div><div class="cell-main">${esc(x.name)}</div><div class="cell-sub">${esc(x.spec)}</div></div></div></td><td class="num">${detailMoney(o, x.unitPrice)}</td><td class="num">${x.qty}</td><td class="num">${detailMoney(o, x.payAmount)}</td>${isCredit ? `<td class="num">${x.preConfirmRefundAmount ? '-' + money(x.preConfirmRefundAmount) : money(0)}</td>` : ''}</tr>`).join('')}</tbody>
          </table>
        </div>
      </div>
    </div>`;
    const receiverInfo = `<div class="detail-section"><div class="detail-section-head"><h3>${icon('user', 'icon-sm')}收货信息</h3></div><div class="detail-section-body"><div class="detail-info-grid" style="grid-template-columns:1fr 1fr 2fr;"><div class="di-item"><div class="di-label">收货人</div><div class="di-value">${esc(o.receiver.name)}</div></div><div class="di-item"><div class="di-label">联系电话</div><div class="di-value">${esc(o.receiver.phone)}</div></div><div class="di-item"><div class="di-label">收货地址</div><div class="di-value">${esc(o.receiver.address)}</div></div></div></div></div>`;
    const lrows = logisticsRows(o);
    const logisticsInfo = `<div class="detail-section"><div class="detail-section-head"><h3>${icon('truck', 'icon-sm')}物流信息</h3>${o.logistics ? `<span class="text-sm muted">${esc(o.logistics.company)} · ${esc(o.logistics.trackingNo)}</span>` : ''}</div><div class="detail-section-body">${lrows.length ? `<div class="logistics-timeline">${lrows.map((r, i) => `<div class="lt-row ${i === 0 ? 'latest' : ''}"><span class="lt-dot"></span><div><div class="lt-text">${esc(r.text)}</div><div class="lt-time">${esc(r.time)}</div></div></div>`).join('')}</div>` : `<div class="empty-inline">${o.status === 'WAIT_SHIP' ? '供应商尚未发货，暂无物流信息；发货后将启动 15 天自动收货倒计时。' : o.payType === 'TT' ? '旧 T/T 外贸订单暂无平台物流信息。' : '暂无物流信息。'}</div>`}</div></div>`;

    let creditOrVoucher = '';
    if (isCredit) {
      const isBuyer = side === 'buyer';
      const chargeAll = DB.COMMISSION_DETAILS.filter(d => d.itemType === 'CHARGE' && d.orderNo === o.orderNo);
      const fallbackMonth = o.confirmedAt ? App.resolveBillingMonth(o.supplierId, String(o.confirmedAt).slice(0, 7)) : '';
      const lines = o.goods.map((x, idx) => {
        const base = round2(x.payAmount - (x.preConfirmRefundAmount || 0));
        const comm = round2(base * o.commissionRateSnapshot / 100);
        const lineId = App.orderLineId(idx);
        const charge = chargeAll.find(d => d.sourceLineId === lineId);
        const refunds = DB.COMMISSION_DETAILS.filter(d => d.itemType === 'REFUND_DEDUCT' && d.orderNo === o.orderNo && d.sourceLineId === lineId);
        const deduct = refunds.reduce((s, d) => s + (d.commissionAmount || 0), 0);
        return { x, idx, base, comm, deduct, net: round2(comm + deduct), billingMonth: charge ? charge.billingMonth : fallbackMonth, billed: !charge || charge.billBindStatus === 'BILLED', hasCharge: !!charge };
      });
      const totBase = round2(lines.reduce((s, l) => s + l.base, 0));
      const totComm = round2(lines.reduce((s, l) => s + l.comm, 0));
      const totDeduct = round2(lines.reduce((s, l) => s + l.deduct, 0));
      const totNet = round2(totComm + totDeduct);
      const month = Array.from(new Set(lines.map(l => l.billingMonth).filter(Boolean))).join('、');
      const snap = !isBuyer ? `<div class="commission-snap">
        <div class="commission-snap-head"><span class="cs-title">${icon('chart', 'icon-sm')}平台月结佣金快照</span><span>${esc(commissionStatusText(o))}</span></div>
        <div class="table-wrap"><table class="el-table">
          <thead><tr><th>商品 / 规格</th><th class="num">折后行实付额</th><th class="num">固化服务费率</th><th class="num">计提佣金</th><th class="num">退佣冲减</th><th class="num">净应缴佣金</th><th>归属账期月</th></tr></thead>
          <tbody>${lines.map(l => `<tr><td><div class="cell-main">${esc(l.x.name)}</div><div class="cell-sub">${esc(l.x.spec)} ×${l.x.qty}${l.x.preConfirmRefundAmount ? ` · 收货前退款 -${money(l.x.preConfirmRefundAmount)}` : ''}</div></td><td class="num">${money(l.base)}${l.x.preConfirmRefundAmount ? `<div class="cell-sub">原 ${money(l.x.payAmount)}</div>` : ''}</td><td class="num">${o.commissionRateSnapshot}%</td><td class="num">${money(l.comm)}</td><td class="num ${l.deduct < 0 ? 'text-red' : ''}">${l.deduct < 0 ? money(l.deduct) : money(0)}</td><td class="num"><b>${money(l.net)}</b></td><td><span class="nowrap">${l.billingMonth || '待确认收货'}</span>${o.arBillNo ? '' : '<div class="cell-sub">待账单生成</div>'}${l.hasCharge && !l.billed ? '<div class="cell-sub">待出账</div>' : ''}</td></tr>`).join('')}
            <tr class="snap-total-row"><td>合计</td><td class="num">${money(totBase)}</td><td class="num">${o.commissionRateSnapshot}%</td><td class="num">${money(totComm)}</td><td class="num ${totDeduct < 0 ? 'text-red' : ''}">${totDeduct < 0 ? money(totDeduct) : money(0)}</td><td class="num">${money(totNet)}</td><td>${month || '—'}</td></tr>
          </tbody>
        </table></div>
        <div class="info-box" style="border-radius:0;border-left:0;border-right:0;border-bottom:0;">备注：运费 ${money(o.freightAmount)} <b>不参与计佣</b>，售后退运费不冲佣；行级佣金固定取下单时服务费率快照，商品调价或后续调整费率均不影响本单；确认收货前部分退款时按 (行实付额 − 收货前累计商品退款额) × 固化费率重算。</div>
      </div>` : '';
      const accountLine = isBuyer ? '' : `<div class="cs-row"><span class="k">供应商对公账户快照</span><span class="v">${esc((o.supplierBankSnapshot || DB.SUPPLIERS[o.supplierId].bank).bank)} · 尾号 ${App.tail4((o.supplierBankSnapshot || DB.SUPPLIERS[o.supplierId].bank).accountNo)}</span></div>`;
      const billLink = o.arBillNo
        ? `<button class="link-btn" data-action="detail-open-bill" data-bill="${o.arBillNo}" data-side="${side}">${o.arBillNo} · 查看信用账单 &gt;</button>`
        : o.status === 'COMPLETED'
          ? `<span class="text-orange">账单生成中，请稍后刷新</span> <button class="link-btn" data-action="detail-refresh-bill" data-order="${o.orderNo}">${icon('refresh', 'icon-sm')}刷新</button>`
          : '<span class="muted">待确认收货后自动生成</span>';
      let timeRows = '';
      if (o.status === 'WAIT_RECEIVE') {
        const left = Math.max(0, daysBetween(today(), dateOnly(o.autoConfirmDeadline)));
        timeRows = `<div class="cs-row"><span class="k">发货时间</span><span class="v">${esc(o.shippedAt || '—')}</span></div><div class="cs-row"><span class="k">自动收货截止</span><span class="v">${esc(o.autoConfirmDeadline || '—')}</span></div><div class="cs-row"><span class="k">自动收货倒计时</span><span class="v ${buyerPendingRefund(o.orderNo) || o.autoConfirmFrozenByCS ? '' : 'blue'}">剩 ${left} 天${buyerPendingRefund(o.orderNo) ? '（售后处理中，已暂停）' : o.autoConfirmFrozenByCS ? '（客服已介入冻结）' : ''}</span></div>`;
      } else if (o.status === 'COMPLETED') {
        const expired = afterSaleExpired(o);
        timeRows = `<div class="cs-row"><span class="k">确认收货时间</span><span class="v">${esc(o.confirmedAt || '—')}</span></div><div class="cs-row"><span class="k">15 天售后期截止</span><span class="v">${esc(o.afterSaleDeadline || '—')} ${expired ? tag('已超期', 'info') : tag('售后期内', 'success')}</span></div><div class="cs-row"><span class="k">发货 / 自动收货规则</span><span class="v">发货后 15 天自动确认收货（每日 00:15 扫描）</span></div>`;
      } else if (o.status === 'CANCELLED') {
        timeRows = `<div class="cs-row"><span class="k">取消时间 / 原因</span><span class="v">${esc(o.cancelTime || '—')} · ${esc(o.cancelReason || '—')}</span></div>`;
      } else {
        timeRows = `<div class="cs-row"><span class="k">自动收货规则</span><span class="v">供应商提交发货后 15 天自动确认收货（每日 00:15 扫描）</span></div>`;
      }
      const ruleCard = isBuyer
        ? `<div class="credit-rule-card"><b>信用支付规则</b><br>· 下单时占用信用额度，仅未发货取消、售后退款或财务核销收款后释放额度；<br>· 确认收货后生成应收账单，售后退款优先冲减账单，超出未还余额部分由供应商线下退还；<br>· 运费不参与计佣、退运费不冲佣；售后退款仅限确认收货后 15 天内申请。</div>`
        : `<div class="credit-rule-card"><b>信用订单结算与佣金规则</b><br>· 下单时占用信用额度，仅未发货取消、售后退款或财务核销收款后释放额度；<br>· 确认收货后生成应收账单并按行计提平台佣金，与货款是否核销无关；<br>· 运费不参与计佣、退运费不冲佣；售后退款仅限确认收货后 15 天内申请。</div>`;
      creditOrVoucher = `<div class="detail-section">
        <div class="detail-section-head"><h3>${icon('credit', 'icon-sm')}信用支付与结算信息</h3></div>
        <div class="detail-section-body">
          <div class="credit-settle-box">
            <div class="credit-settle-left">
              <div class="cs-row"><span class="k">支付方式</span><span class="v">信用额度支付</span></div>
              <div class="cs-row"><span class="k">账期天数快照</span><span class="v">确认收货后 ${o.paymentTermDaysSnapshot} 天到期</span></div>
              ${timeRows}
              <div class="cs-row"><span class="k">已释放信用额度</span><span class="v">${o.creditReleased > 0 ? money(o.creditReleased) : money(0)}</span></div>
              <div class="cs-row"><span class="k">关联应收账单</span><span class="v">${billLink}</span></div>
              ${accountLine}
              ${o.status === 'COMPLETED' && !o.arBillNo ? `<div class="info-box amber mt-8">${icon('warning', 'icon-sm')} 信用账单正在生成中，暂不支持提交或同意收货后售后退款，请稍后刷新重试。</div>` : ''}
            </div>
            ${ruleCard}
          </div>
          ${snap}
        </div>
      </div>`;
    } else {
      const tt = o.oldTt || {}; const stMeta = tt.voucherStatus === 'PENDING_AUDIT' ? ['待审核', 'warning'] : tt.voucherStatus === 'APPROVED' ? ['已通过', 'success'] : ['已驳回', 'danger'];
      creditOrVoucher = `<div class="detail-section"><div class="detail-section-head"><h3>${icon('doc', 'icon-sm')}支付凭证（旧 T/T 外贸流程）</h3></div><div class="detail-section-body"><div class="tt-voucher-box"><div class="tt-thumb">银行回单</div><div class="grow"><div class="flex-center gap-8 wrap"><b>付款凭证号：${esc(tt.voucherNo || '—')}</b>${tag(stMeta[0], stMeta[1])}</div><div class="cell-sub mt-4">提交时间：${esc(tt.submitTime || '—')} · 已核销金额：${'$' + num(tt.paidAmount || 0)}</div></div><button class="link-btn" data-action="p08-view-tt-voucher" data-order="${o.orderNo}">查看凭证</button></div></div></div>`;
    }
    return orderInfo + receiverInfo + logisticsInfo + creditOrVoucher;
  }
  App.views.orderDetail = function (params) {
    const o = App.order(params.orderNo); const side = params.side || 'seller';
    const activeKey = side === 'seller' ? 'p05' : 'p08';
    if (!o) return App.wbShell(activeKey, `<div class="wb-card placeholder-card"><h3>订单不存在</h3><p>请返回列表重新选择订单</p></div>`);
    const isCredit = o.payType === 'CREDIT';
    const buyerSide = side === 'buyer';
    let actionsHtml = '';
    if (side === 'seller') {
      if (isCredit && o.status === 'WAIT_SHIP') actionsHtml = `<button class="btn btn-primary btn-sm" data-action="p05-ship" data-order="${o.orderNo}">${icon('truck', 'icon-sm')}录入发货信息并提交发货</button><button class="btn btn-danger-plain btn-sm" data-action="p05-reject" data-order="${o.orderNo}">拒单取消</button>`;
      else if (isCredit && o.status === 'WAIT_RECEIVE') { const pend = buyerPendingRefund(o.orderNo); actionsHtml = `<button class="btn btn-sm" data-action="p05-view-logistics" data-order="${o.orderNo}">查看物流</button><button class="btn btn-primary btn-sm" data-action="p05-aftersale" data-order="${o.orderNo}">售后审核${pend ? `（${pend.refundNo}）` : ''}</button>`; }
      else if (isCredit && o.status === 'COMPLETED') actionsHtml = `<button class="btn btn-primary btn-sm" data-action="p05-view-bill" data-order="${o.orderNo}">查看信用账单</button><button class="btn btn-sm" data-action="p05-aftersale" data-order="${o.orderNo}">售后审核</button>`;
    } else {
      if (isCredit && o.status === 'WAIT_SHIP') actionsHtml = `<button class="btn btn-danger-plain btn-sm" data-action="p08-cancel" data-order="${o.orderNo}">取消订单</button>`;
      else if (isCredit && o.status === 'WAIT_RECEIVE') {
        const pend = buyerPendingRefund(o.orderNo);
        const afterBtn = pend
          ? `<button class="btn btn-sm" disabled title="该订单已有处理中的售后申请">申请售后</button>`
          : (o.preConfirmAfterSaleCount || 0) >= 3
            ? `<button class="btn btn-sm" disabled title="本订单收货前售后次数已达上限，到期将自动确认收货">申请售后</button>`
            : `<button class="btn btn-sm" data-action="p08-aftersale" data-order="${o.orderNo}">申请售后</button>`;
        actionsHtml = `<button class="btn btn-sm" data-action="p08-logistics" data-order="${o.orderNo}">查看物流</button>${pend ? `<button class="btn btn-sm" disabled title="售后处理中，已暂停自动确认收货">确认收货</button>` : `<button class="btn btn-primary btn-sm" data-action="p08-confirm-receive" data-order="${o.orderNo}">确认收货</button>`}${afterBtn}`;
      }
      else if (isCredit && o.status === 'COMPLETED') {
        const pending = buyerPendingRefund(o.orderNo);
        let afterSaleBtn, payBillBtn = `<button class="btn btn-primary btn-sm" data-action="p08-repay" data-order="${o.orderNo}">去还款 / 查看账单</button>`;
        if (pending) afterSaleBtn = `<button class="btn btn-sm" disabled title="该订单已有处理中的售后申请，请等待供应商审核">申请售后</button>`;
        else if (afterSaleExpired(o)) afterSaleBtn = `<button class="btn btn-sm" disabled title="已超过确认收货后 15 天售后期，如需售后请联系供应商线下协商">申请售后</button>`;
        else if (!o.arBillNo) afterSaleBtn = `<button class="btn btn-sm" disabled title="信用账单正在生成中，请稍后刷新重试">申请售后</button>`;
        else afterSaleBtn = `<button class="btn btn-sm" data-action="p08-aftersale" data-order="${o.orderNo}">申请售后</button>`;
        actionsHtml = payBillBtn + afterSaleBtn;
      }
      if (isCredit) actionsHtml += buyerRefundActionsHtml(o, true);
    }
    const statusTag = tag(PAY_LABEL[o.status] || o.status, o.status === 'COMPLETED' ? 'success' : o.status === 'CANCELLED' ? 'info' : o.status === 'WAIT_PAY' ? 'warning' : 'primary');
    const content = `<div class="wb-card">
      <div class="detail-back-row"><button class="detail-back" data-action="detail-back" data-side="${side}">${icon('chevron-left', 'icon-sm')}返回${side === 'seller' ? '订单列表' : '我的订单'}</button><span class="muted text-sm">/ 订单详情</span></div>
      <div class="detail-status-bar"><div><div class="ds-title">${PAY_LABEL[o.status] || o.status} ${isCredit ? tag('信用下单', 'primary') : tag('对公转账', 'info')}${isCredit && o.status === 'WAIT_RECEIVE' ? `<span class="countdown">${icon('clock', 'icon-sm')}剩 ${Math.max(0, daysBetween(today(), dateOnly(o.autoConfirmDeadline)))} 天自动收货</span>` : ''}</div><div class="ds-desc">${esc(statusDescription(o, side))}</div></div><div class="ds-right">${actionsHtml}</div></div>
      ${buildDetailSections(o, side)}
    </div>`;
    return App.wbShell(activeKey, content);
  };
  App.actions['detail-back'] = (d) => App.navigate(d.side === 'buyer' ? 'p08' : 'p05');
  App.actions['detail-open-bill'] = (d) => App.modals.d02({ billNo: d.bill, role: d.side === 'buyer' ? 'buyer' : 'seller' });
  App.actions['detail-refresh-bill'] = (d) => {
    const o = App.order(d.order); if (!o) return;
    if (o.arBillNo) { App.refresh(); return; }
    const b = App.generateBillForOrder(o.orderNo);
    App.refresh();
    if (b) App.toast(`账单已生成：${b.billNo}`, 'success', 3200);
    else App.toast('账单生成失败或订单尚未确认收货，请稍后重试', 'warning', 2600);
  };
})();
