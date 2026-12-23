/* ============================================================
   modals-finance.js：D03 月结佣金账单详情、M10 平台佣金核销、M11 特批展期、角色权限预览
   ============================================================ */
(function () {
  const App = window.App, DB = window.JMT_DATA;
  const { esc, money, num, icon, tag, emptyState, round2, dateOnly, today, addDays, maxDate } = App;
  const { receiptPaper, errBox, setErr, bankAccountHtml, bindCopy, bindFileUpload, chipsHtml, bindChipRemove } = App._ui;

  /* ============================================================
     D03 · 月结佣金账单详情抽屉（供应商与平台共用，三 Tab）
     ============================================================ */
  function d03TabsActive() { return 'overview'; }
  function platformBillRiskBox(b, role) {
    const disp = App.commissionBillDisplay(b); const sup = DB.SUPPLIERS[b.supplierId];
    if (b.billStatus === 'PAID') return `<div class="risk-state-box ok">${icon('check', 'icon-lg')}<div class="grow"><div class="rsb-title">已结清 · 未触发或已解除双冻结</div><div class="rsb-desc">账单已全额核销，不再纳入逾期扫描；若该供应商无其他有效逾期账单，信用收单与钱包提现已自动恢复。</div></div>${tag('已结清', 'success')}</div>`;
    if (b.billStatus === 'NO_PAYMENT_NEEDED') return `<div class="risk-state-box ok">${icon('check', 'icon-lg')}<div class="grow"><div class="rsb-title">无需缴费 · 负数净额已结转下月</div><div class="rsb-desc">本期净额 ${money(b.rawNetAmount)} ≤ ¥0.00，自动免缴且不触发催收、逾期或冻结；剩余负数 -${money(b.carryToNextMonth || Math.abs(b.rawNetAmount))} 生成 <code>CARRY_OVER</code> 明细自动结转至下月抵扣。</div></div>${tag('无需缴费', 'info')}</div>`;
    const extActive = b.extendDeadline && b.extendDeadline >= today();
    if (extActive) return `<div class="risk-state-box ext">${icon('clock', 'icon-lg')}<div class="grow"><div class="rsb-title">已展期（至 ${b.extendDeadline}）· 展期内已临时解除双冻结</div><div class="rsb-desc">展期截止日当天 23:59:59 前每日 00:05 扫描任务均跳过本账单；到期日次日 00:05 仍未结清将自动重新冻结信用收单与钱包提现（AUTO_EXTEND_REFREEZE），允许再次展期并追加审计日志。</div></div>${tag(disp.label, 'primary')}</div>`;
    if (App.commissionBillEffectiveOverdue(b)) return `<div class="risk-state-box">${icon('warning', 'icon-lg')}<div class="grow"><div class="rsb-title">已逾期未结清 · 已触发双冻结</div><div class="rsb-desc">每月 16 日 00:05 首次扫描、每日 00:05 补扫：该账单未结清且未处于有效展期，已冻结店铺「信用收单」与「个人中心 → 我的钱包」整体提现权限（仅拦截新提现，不影响冻结前已提交至连连的在途提现）。</div></div>${tag('已逾期', 'danger')}</div>`;
    return `<div class="risk-state-box ok">${icon('clock', 'icon-lg')}<div class="grow"><div class="rsb-title">${disp.label} · 尚未到期</div><div class="rsb-desc">当前未缴余额 ${money(b.unpaidAmount)}，缴费截止日 ${b.dueDate}；请在截止日前完成线下对公打款并由平台财务核销入账，待审核回单不视同已缴清。</div></div>${tag(disp.label, disp.type)}</div>`;
  }
  App.modals.d03 = function ({ billNo, role }) {
    const b = App.commissionBill(billNo); if (!b) { App.toast('佣金账单不存在', 'warning'); return; }
    const sup = DB.SUPPLIERS[b.supplierId], pb = DB.PLATFORM_BANK; const disp = App.commissionBillDisplay(b);
    const details = App.commissionBillDetails(billNo);
    const carryRows = DB.COMMISSION_DETAILS.filter(d => d.itemType === 'CARRY_OVER' && d.sourceDocNo === billNo);
    const allRows = details.concat(carryRows);
    const vouchers = DB.COMMISSION_VOUCHERS.filter(v => v.allocations.some(a => a.commissionBillNo === billNo)).slice().sort((a, c) => String(c.submitTime).localeCompare(String(a.submitTime)));
    const metrics = `<div class="d03-metrics">
      <div class="d03-metric"><div class="dm-label">正向计提</div><div class="dm-value">${money(b.chargeTotal)}</div></div>
      <div class="d03-metric"><div class="dm-label">退佣冲减</div><div class="dm-value ${b.refundDeductTotal > 0 ? 'red' : ''}">${b.refundDeductTotal > 0 ? '-' + money(b.refundDeductTotal) : money(0)}</div></div>
      <div class="d03-metric"><div class="dm-label">上月结转</div><div class="dm-value ${b.carryOverAmount < 0 ? 'orange' : ''}">${b.carryOverAmount < 0 ? money(b.carryOverAmount) : money(0)}</div></div>
      <div class="d03-metric"><div class="dm-label">本月应付佣金</div><div class="dm-value blue">${money(b.payableAmount)}</div></div>
      <div class="d03-metric"><div class="dm-label">累计已核销</div><div class="dm-value green">${money(b.paidAmount)}</div></div>
      <div class="d03-metric"><div class="dm-label">当前未缴余额</div><div class="dm-value ${b.unpaidAmount > 0 ? 'orange' : ''}">${money(b.unpaidAmount)}</div></div>
    </div>`;
    const voucherBadge = (v) => { const map = { PENDING_AUDIT: ['待审核', 'primary'], APPROVED: ['已通过', 'success'], REJECTED: ['已驳回', 'danger'], CLOSED_BY_MANUAL_VERIFY: ['已由主动核销关闭', 'info'] }; const x = map[v.auditStatus] || [v.auditStatus, 'info']; return tag(x[0], x[1]); };
    const overview = `${metrics}
      ${platformBillRiskBox(b, role)}
      <div class="drawer-section"><div class="drawer-section-title">账单基础信息</div>
        <div class="kv-grid" style="font-size:12.5px;">
          <div class="kv-item"><span class="k">佣金账单号</span><span class="v bold">${b.commissionBillNo}</span></div>
          <div class="kv-item"><span class="k">供应商</span><span class="v">${esc(sup.name)}</span></div>
          <div class="kv-item"><span class="k">账期月份</span><span class="v">${b.billingMonth}</span></div>
          <div class="kv-item"><span class="k">店铺平台服务费率</span><span class="v">${Number(sup.commissionRate).toFixed(2)}%（仅影响后续新单）</span></div>
          <div class="kv-item"><span class="k">出账日期</span><span class="v">${b.issueDate}（次月 1 日 02:00 出账）</span></div>
          <div class="kv-item"><span class="k">缴费截止日</span><span class="v">${b.dueDate}（当月 15 日）</span></div>
          <div class="kv-item"><span class="k">账单状态</span><span class="v">${tag(disp.label, disp.type)}</span></div>
          <div class="kv-item"><span class="k">是否逾期（账单标记）</span><span class="v">${b.isOverdue ? '<span class="text-red">是（isOverdue = true）</span>' : '否'}</span></div>
          <div class="kv-item"><span class="k">特批展期截止日</span><span class="v">${b.extendDeadline ? `${b.extendDeadline}${b.extendDeadline >= today() ? '（有效展期）' : '（已过期）'}` : '—'}</span></div>
          <div class="kv-item"><span class="k">原始净额</span><span class="v">${App.moneySigned(b.rawNetAmount)}</span></div>
          ${b.billStatus === 'NO_PAYMENT_NEEDED' ? `<div class="kv-item" style="grid-column:1/-1;"><span class="k">结转下月</span><span class="v text-orange">已生成 CARRY_OVER 明细 -${money(b.carryToNextMonth || 300)}，归属 2027-02 账期，出账时自动抵扣；若后续无新信用订单则按月滚存，平台线下退佣后由财务登记清零。</span></div>` : ''}
        </div>
      </div>
      <div class="drawer-section"><div class="drawer-section-title">平台官方对公收款账户</div>
        <div class="m07-account-card" style="margin-bottom:0;"><div class="ma-head"><div class="ma-title">${icon('bank', 'icon-sm')}月结佣金缴费专用账户</div><button type="button" class="copy-text" data-copy="${App.formatAcct(pb.accountNo)}" data-copy-tip="已复制平台收款账号">${icon('copy', 'icon-sm')}一键复制账号</button></div><div class="ma-body" style="font-size:12px;line-height:1.8;"><b>${esc(pb.accountName)}</b>　·　${esc(pb.bank)}<br>对公账号：<b class="num">${esc(App.formatAcct(pb.accountNo))}</b>　·　财务联系电话：${esc(pb.phone)}</div></div>
        <div class="form-help">${icon('info', 'icon-sm')} 供应商线下对公打款后，由平台财务审核回单或主动登记核销；核销流水 <code>CREC...</code> 只插不改。${role === 'seller' ? ' 可在「平台佣金账单」页上传缴费回单或合并多月欠费缴费。' : ''}</div>
      </div>`;
    const typeMeta = { CHARGE: ['正向计提', 'CHARGE', 'detail-type-charge'], REFUND_DEDUCT: ['退佣冲减', 'REFUND_DEDUCT', 'detail-type-refund'], CARRY_OVER: ['负数结转', 'CARRY_OVER', 'detail-type-carry'] };
    const detailPanel = `<div class="drawer-section">
        <div class="flex-between mb-8 gap-8 wrap"><div class="drawer-section-title" style="margin-bottom:0;">${b.billingMonth} 账期佣金明细<span class="text-sm muted" style="font-weight:400;margin-left:6px;">按订单明细行 orderLineId 粒度 · 只插不改</span></div><button type="button" class="btn btn-sm" id="d03-export-detail">${icon('download', 'icon-sm')}导出本月明细 CSV</button></div>
        ${allRows.length ? `<div class="table-wrap"><table class="el-table compact d03-detail-table">
          <colgroup><col style="width:122px"><col><col style="width:74px"><col style="width:48px"><col style="width:78px"><col style="width:64px"><col style="width:92px"></colgroup>
          <thead><tr><th>明细编号 / 类型 / 时间</th><th>来源单据号 / 说明 / 订单行ID</th><th class="num">计费基数</th><th class="num">费率</th><th class="num">佣金额</th><th>归属账期月</th><th>出账状态 / 关联账单</th></tr></thead>
          <tbody>${allRows.map(d => { const meta = typeMeta[d.itemType] || [d.itemType, d.itemType, 'tag-info']; const carryNext = d.itemType === 'CARRY_OVER' && d.billingMonth !== b.billingMonth; return `<tr class="${carryNext ? 'row-highlight' : ''}">
            <td><div class="bill-no" style="font-size:11px;">${d.detailNo}</div><div class="mt-4"><span class="tag ${meta[2]}" style="height:auto;line-height:1.25;padding:2px 5px;font-size:10px;display:inline-flex;flex-direction:column;align-items:flex-start;white-space:normal;">${meta[0]}<span style="font-size:8px;opacity:.8;">${meta[1]}</span></span></div><div class="sub-line">${esc(d.createdAt)}</div></td>
            <td><div class="cell-main" style="font-weight:500;">${esc(d.sourceDocNo)}</div><div class="sub-line" style="white-space:normal;line-height:1.45;">${esc(d.desc || '')}</div><div class="sub-line">订单行ID：${esc(d.sourceLineId)}</div></td>
            <td class="num">${d.baseAmount == null ? '<span class="muted">—</span>' : money(d.baseAmount)}</td>
            <td class="num">${d.commissionRate == null ? '<span class="muted">—</span>' : Number(d.commissionRate).toFixed(2) + '%'}</td>
            <td class="num"><b class="${d.commissionAmount < 0 ? 'text-red' : ''}">${App.moneySigned(d.commissionAmount)}</b></td>
            <td><b class="nowrap">${d.billingMonth}</b>${carryNext ? '<div class="sub-line" style="color:#C47C18;">结转下期</div>' : ''}</td>
            <td>${d.billBindStatus === 'BILLED' ? tag('已出账', 'success') : tag('未出账', 'warning')}<div class="sub-line" style="white-space:normal;line-height:1.4;">${d.commissionBillNo || (d.itemType === 'CARRY_OVER' ? '结转下期，不归本账单' : '未出账 UNBILLED')}</div></td>
          </tr>`; }).join('')}</tbody>
        </table></div>` : emptyState('该账期暂无佣金明细')}
        <div class="info-box mt-8" style="line-height:1.8;">${icon('info', 'icon-sm')} <b>口径：</b>正向计提取确认收货所属月份，退佣取退款完成所属月份；若所属月份已出账则自动顺延至当前未出账的下月。退佣金额 = <code>-MIN(ROUND(行商品退款额 × 固化费率, 2), 该行剩余可退佣金)</code>；<b>运费不参与计佣、退运费不冲佣</b>，单行累计退佣不超过该行正向计提总额。</div>
      </div>`;
    const recRows = (b.records || []).length ? (b.records || []).slice().sort((a, c) => String(c.createdAt).localeCompare(String(a.createdAt))).map(r => `<tr>
        <td><div class="bill-no" style="font-size:11px;">${r.verifyNo}</div><div class="sub-line">${r.verifySource === 'SUPPLIER_VOUCHER_AUDIT' ? '供应商回单审核' : '平台财务主动登记'}</div><div class="sub-line">${esc(r.operator || '—')}</div><div class="sub-line">${esc(r.createdAt)}</div></td>
        <td style="word-break:break-all;line-height:1.35;">${r.voucherNo ? esc(r.voucherNo) : '<span class="muted">—（主动登记）</span>'}</td>
        <td class="num"><b>${money(r.amount)}</b></td>
        <td class="nowrap">${r.receiveDate}</td>
        <td class="nowrap">${esc(r.bankRefNo)}</td>
        <td style="white-space:normal;line-height:1.5;">${esc(r.remark || '—')}</td>
      </tr>`).join('') : '';
    const historyPanel = `<div class="drawer-section"><div class="drawer-section-title">平台核销流水（只插不改 CREC...）</div>${(b.records || []).length ? `<div class="table-wrap"><table class="el-table compact d03-detail-table">
        <colgroup><col style="width:112px"><col style="width:78px"><col style="width:74px"><col style="width:74px"><col style="width:140px"><col></colgroup>
        <thead><tr><th>核销流水号 / 来源 / 核销人</th><th>关联凭证号</th><th class="num">本次核销金额</th><th>收款日期</th><th>银行流水号</th><th>备注</th></tr></thead><tbody>${recRows}</tbody></table></div>` : emptyState('暂无缴费核销流水')}
        <div class="info-box mt-8">${icon('lock', 'icon-sm')} 核销流水、缴费凭证与罚金日志均 Append-Only；核销成功后按 <code>(supplierId, 有效逾期账单数)</code> 即时重算双冻结位，归零则自动解冻并追加 <code>AUTO_PAID_RELEASE</code> 日志。</div></div>
      <div class="drawer-section"><div class="drawer-section-title">供应商缴费凭证历史（CVCH...）</div>${vouchers.length ? vouchers.map(v => `<div class="info-box mb-8" style="font-size:12.5px;line-height:1.8;">
          <div class="flex-between gap-8 wrap"><b>${v.voucherNo} ${voucherBadge(v)}</b><span class="muted">提交 ${esc(v.submitTime)}</span></div>
          申报金额：<b>${money(v.voucherAmount)}</b>　实核总额：<b>${v.verifiedTotalAmount == null ? '—' : money(v.verifiedTotalAmount)}</b>　打款日期：${v.payDate}${v.receiveDate ? `　收款日期：${v.receiveDate}` : ''}<br>
          银行流水号：${esc(v.bankRefNo)}　回单：${v.images} 张　合并账单：${v.allocations.map(a => `${a.commissionBillNo}（申报 ${money(a.applyAmount)}${a.verifiedAmount == null ? '' : ' / 实核 ' + money(a.verifiedAmount)}）`).join('；')}<br>
          ${v.auditStatus === 'REJECTED' ? `<span class="text-red">驳回原因：${esc(v.rejectReason || '—')}</span>` : v.diffReason ? `<span class="text-orange">财务差异说明：${esc(v.diffReason)}</span>` : v.auditStatus === 'PENDING_AUDIT' ? '<span class="muted">待平台财务审核；待审核回单不视同已缴清、不豁免逾期冻结。</span>' : v.auditStatus === 'CLOSED_BY_MANUAL_VERIFY' ? '<span class="muted">已由平台财务主动核销关闭并通知供应商。</span>' : '<span class="muted">审核通过，无差异。</span>'}
          <div class="mt-8"><button type="button" class="link-btn" data-d03-vtoggle="${v.voucherNo}">${icon('eye', 'icon-sm')}查看回单 / 收起</button></div>
          <div class="mt-8 hidden" data-d03-vreceipt="${v.voucherNo}">${receiptPaper({ title: '网上银行电子回单', bank: pb.bank + ' · 演示占位', amount: v.voucherAmount, payer: sup.name, payee: pb.accountName, payeeAccount: App.formatAcct(pb.accountNo), bankRefNo: v.bankRefNo, payDate: v.payDate, purpose: '平台月结佣金缴费' })}</div>
        </div>`).join('') : `<div class="empty-inline">暂无缴费凭证记录</div>`}</div>`;
    const body = `<div class="sub-tabs" data-d03-tabs><button class="stab active" data-d03-tab="overview">账单概览与风控状态</button><button class="stab" data-d03-tab="detail">本月佣金明细${allRows.length ? `（${allRows.length}）` : ''}</button><button class="stab" data-d03-tab="history">缴费凭证与核销流水${(b.records || []).length || vouchers.length ? `（${(b.records || []).length + vouchers.length}）` : ''}</button></div>
      <div data-d03-panel="overview">${overview}</div><div data-d03-panel="detail" class="hidden">${detailPanel}</div><div data-d03-panel="history" class="hidden">${historyPanel}</div>`;
    App.openDrawer({
      title: `月结佣金账单详情 · ${b.commissionBillNo}`, subtitle: `${esc(sup.name)} · ${b.billingMonth} 账期 · ${role === 'platform' ? '平台视图' : '供应商视图'}`,
      body,
      mount(overlay, close) {
        bindCopy(overlay);
        overlay.querySelectorAll('[data-d03-tab]').forEach(btn => btn.addEventListener('click', () => {
          const key = btn.dataset.d03Tab;
          overlay.querySelectorAll('[data-d03-tab]').forEach(x => x.classList.toggle('active', x.dataset.d03Tab === key));
          overlay.querySelectorAll('[data-d03-panel]').forEach(p => p.classList.toggle('hidden', p.dataset.d03Panel !== key));
        }));
        overlay.querySelectorAll('[data-d03-vtoggle]').forEach(btn => btn.addEventListener('click', () => { const el = overlay.querySelector(`[data-d03-vreceipt="${btn.dataset.d03Vtoggle}"]`); if (el) el.classList.toggle('hidden'); }));
        const exportBtn = overlay.querySelector('#d03-export-detail');
        if (exportBtn) exportBtn.addEventListener('click', () => {
          App.downloadCSV(`月结佣金明细_${b.commissionBillNo}.csv`, ['明细编号', '供应商', '归属账期月', '明细类型', '来源单据号', '订单行ID', '折后行实付额/计费基数', '固化佣金比例', '佣金额', '出账状态', '关联账单号', '时间', '说明'], allRows.map(d => [d.detailNo, sup.name, d.billingMonth, d.itemType, d.sourceDocNo, d.sourceLineId, d.baseAmount == null ? '' : d.baseAmount, d.commissionRate == null ? '' : d.commissionRate + '%', d.commissionAmount, d.billBindStatus, d.commissionBillNo || '—', d.createdAt, d.desc || '']));
        });
      }
    });
  };

  /* ============================================================
     M10 · 平台佣金核销 / 主动登记核销
     ============================================================ */
  function processCommissionVerify({ voucher, rows, receiveDate, diffReason, remark, opts }) {
    const beforeFrozen = {}; const autoClosed = [];
    rows.forEach(row => {
      const b = row.bill; const amt = round2(row.verifiedAmount); if (amt <= 0.004) return;
      if (!(b.supplierId in beforeFrozen)) beforeFrozen[b.supplierId] = App.isSupplierFrozen(b.supplierId);
      const operator = App.state.demo.adminRole === 'supervisor' ? '财务主管 张主管' : '平台财务 李会计';
      const rec = { verifyNo: App.genNo('CREC', 6), verifySource: opts.manual ? 'PLATFORM_MANUAL' : 'SUPPLIER_VOUCHER_AUDIT', voucherNo: voucher ? voucher.voucherNo : '', amount: amt, receiveDate, bankRefNo: opts.bankRefNo || (voucher ? voucher.bankRefNo : ''), operator, remark: remark || (opts.manual ? '平台财务主动登记收款核销' : '审核供应商缴费回单并核销'), createdAt: App.simNow() };
      b.records = b.records || []; b.records.push(rec); b.paidAmount = round2(b.paidAmount + amt); App.commissionBillCalc(b);
    });
    const verifiedTotal = round2(rows.reduce((s, r) => s + round2(r.verifiedAmount), 0));
    const count = rows.filter(r => r.verifiedAmount > 0.004).length;
    if (voucher) {
      voucher.auditStatus = 'APPROVED'; voucher.verifiedTotalAmount = verifiedTotal; voucher.diffReason = diffReason || ''; voucher.receiveDate = receiveDate; voucher.auditTime = App.simNow();
      voucher.allocations.forEach(a => { const row = rows.find(x => x.bill.commissionBillNo === a.commissionBillNo); a.verifiedAmount = row ? round2(row.verifiedAmount) : 0; });
    }
    if (opts.manual) {
      rows.filter(r => r.bill.unpaidAmount <= 0.004).forEach(r => {
        DB.COMMISSION_VOUCHERS.filter(v => v.auditStatus === 'PENDING_AUDIT' && v.allocations.some(a => a.commissionBillNo === r.bill.commissionBillNo)).forEach(v => {
          if (!autoClosed.includes(v.voucherNo)) {
            autoClosed.push(v.voucherNo); v.auditStatus = 'CLOSED_BY_MANUAL_VERIFY'; v.verifiedTotalAmount = 0; v.receiveDate = null; v.auditTime = App.simNow(); v.diffReason = ''; v.rejectReason = '';
            v.allocations.forEach(a => { a.verifiedAmount = 0; });
          }
        });
      });
    }
    const unfrozen = [];
    const operator = App.state.demo.adminRole === 'supervisor' ? '财务主管 张主管' : '平台财务 李会计';
    Object.keys(beforeFrozen).forEach(sid => {
      const effBefore = beforeFrozen[sid];
      const remaining = App.reconcileCommissionFreeze(sid, operator);
      if (effBefore && remaining === 0) unfrozen.push(sid);
    });
    return { verifiedTotal, count, autoClosed, unfrozen };
  }
  App.processCommissionVerify = processCommissionVerify;

  App.modals.m10 = function ({ mode, voucherNo, billNos }) {
    const isAudit = mode === 'audit'; const isSuper = App.state.demo.adminRole === 'supervisor';
    let voucher = null, rows = [], supplierId, supplier;
    if (isAudit) {
      voucher = App.commissionVoucher(voucherNo); if (!voucher || voucher.auditStatus !== 'PENDING_AUDIT') { App.toast('该缴费凭证已处理或不存在，请刷新后重试', 'warning'); return; }
      supplierId = voucher.supplierId; rows = voucher.allocations.map(a => ({ bill: App.commissionBill(a.commissionBillNo), applyAmount: a.applyAmount }));
    } else {
      rows = (billNos || []).map(App.commissionBill).filter(b => b && b.unpaidAmount > 0).map(b => ({ bill: b, applyAmount: null }));
      if (!rows.length) { App.toast('所选佣金账单已结清或无需缴费', 'warning'); return; }
      if (new Set(rows.map(r => r.bill.supplierId)).size > 1) { App.toast('仅支持同一供应商的未结清佣金账单合并核销', 'warning'); return; }
      supplierId = rows[0].bill.supplierId;
    }
    supplier = DB.SUPPLIERS[supplierId]; const pb = DB.PLATFORM_BANK;
    const latestIssueDate = rows.reduce((mx, r) => maxDate(mx, r.bill.issueDate), '0000-01-01');
    const allZero = rows.every(r => r.bill.unpaidAmount <= 0.004);
    const state = { amounts: {}, receiveDate: isAudit ? voucher.payDate : today(), diffReason: '', remark: '', bankRefNo: '', files: [] };
    rows.forEach(r => { state.amounts[r.bill.commissionBillNo] = isAudit ? round2(Math.min(r.applyAmount, r.bill.unpaidAmount)) : round2(r.bill.unpaidAmount); });
    const pendingVouchers = !isAudit ? DB.COMMISSION_VOUCHERS.filter(v => v.auditStatus === 'PENDING_AUDIT' && v.allocations.some(a => rows.some(r => r.bill.commissionBillNo === a.commissionBillNo))) : [];
    let topHtml = '';
    if (isAudit) {
      topHtml = `<div class="m06-receipt-layout">
          <div class="receipt-preview">${receiptPaper({ title: '网上银行电子回单', bank: pb.bank + ' · 电子回单（演示占位）', amount: voucher.voucherAmount, payer: supplier.name, payee: pb.accountName, payeeAccount: App.formatAcct(pb.accountNo), bankRefNo: voucher.bankRefNo, payDate: voucher.payDate, purpose: '平台月结佣金缴费' })}<div class="text-sm muted mt-8" style="text-align:center;">回单共 ${voucher.images} 张 · 请核对银行流水号、金额与到账日期</div></div>
          <div class="m06-meta-list">
            <div><span class="ml-k">缴费凭证号</span><b>${voucher.voucherNo}</b></div>
            <div><span class="ml-k">提交时间</span>${esc(voucher.submitTime)}</div>
            <div><span class="ml-k">供应商</span>${esc(supplier.name)}</div>
            <div><span class="ml-k">合并账单数</span>${voucher.allocations.length} 张</div>
            <div><span class="ml-k">申报总额</span><b class="num" style="color:#FF4D4F;">${money(voucher.voucherAmount)}</b></div>
            <div><span class="ml-k">银行流水号</span><span class="num">${esc(voucher.bankRefNo)}</span></div>
            <div><span class="ml-k">打款日期</span>${voucher.payDate}（审核默认带出为收款日期）</div>
            <div><span class="ml-k">当前最新未缴合计</span><span class="num">${money(round2(rows.reduce((s, r) => s + r.bill.unpaidAmount, 0)))}</span></div>
            <div class="info-box mt-8" style="font-size:11.5px;">${icon('info', 'icon-sm')} 平台财务可在不超最新未缴余额的前提下改额；合并多月凭证允许单行改为 0.00（该行不生成核销流水）；最终实核总额与申报总额不一致时，强制填写差异说明并透传供应商。</div>
          </div>
        </div>`;
    } else {
      topHtml = `${pendingVouchers.length ? `<div class="alert alert-warning mb-12">${icon('warning')}<div><b>所选账单存在供应商已上传的待审核缴费凭证，建议优先审核：</b>${pendingVouchers.map(v => `${v.voucherNo}（${money(v.voucherAmount)}）`).join('、')}。<br>若财务仍确认主动登记核销，且核销后对应账单未缴余额归零，系统将自动关闭对应待审凭证（状态置为「已由主动核销关闭」CLOSED_BY_MANUAL_VERIFY）并通知供应商，避免僵尸待审单。</div></div>` : ''}
        <div class="info-box blue mb-12">${icon('info', 'icon-sm')} 平台财务主动登记收款核销：核对平台官方账户银行到账后，直接登记实收金额、收款日期与银行流水号，一步完成核销与状态流转；支持全额或分次部分核销，免供应商传图。</div>`;
    }
    const allocRowsHtml = rows.map(r => {
      const b = r.bill; const unpaid = b.unpaidAmount; const val = state.amounts[b.commissionBillNo]; const key = b.commissionBillNo;
      let hint = '', hintCls = 'cell-sub';
      if (isAudit) {
        if (unpaid <= 0.004) { hint = '该账单已无未缴余额（已结清 / 无需缴费），本次核销额只能为 0.00，不生成核销流水；请驳回或线下退还供应商'; hintCls = 'row-danger-text'; }
        else if (unpaid < r.applyAmount - 0.004) { hint = `最新未缴余额低于申报额，请按最新未缴余额 ${money(unpaid)} 核销，超出部分 ${money(round2(r.applyAmount - unpaid))} 线下退还供应商`; hintCls = 'row-warn-text'; }
        else hint = '申报额未超过最新未缴余额；可按申报额核销，也可按实际到账改额（支持改为 0.00，该行不生成 CREC 流水）';
      } else hint = '可修改为部分核销：须 0.01 ≤ 本次核销额 ≤ 最新未缴余额；0 元行不生成核销流水';
      return `<tr data-com-row="${key}">
        <td><div class="bill-no" style="font-size:12px;">${key}</div><div class="cell-sub">${b.billingMonth} 账期 · 出账 ${b.issueDate} · 截止 ${b.dueDate}</div></td>
        ${isAudit ? `<td class="num">${money(r.applyAmount)}</td>` : ''}
        <td class="num"><b class="${unpaid > 0 ? 'amount-orange' : 'muted'}">${money(unpaid)}</b></td>
        <td><input type="number" class="amount-input" data-com-input="${key}" min="0" max="${unpaid}" step="0.01" value="${Number(val).toFixed(2)}" ${unpaid <= 0.004 ? 'disabled' : ''} aria-label="本次核销额"><div class="row-danger-text" data-com-rowerr="${key}" style="display:none;"></div></td>
        <td><div class="${hintCls}" style="max-width:280px;">${hint}</div></td>
      </tr>`;
    }).join('');
    const body = `
      ${topHtml}
      <div class="m06-allocation-wrap"><div class="table-wrap"><table class="el-table allocation-table">
        <thead><tr><th>佣金账单号 / 账期</th>${isAudit ? '<th class="num">供应商申报额</th>' : ''}<th class="num">账单最新未缴余额</th><th style="width:144px;">本次核销额（可改）</th><th>提示</th></tr></thead><tbody>${allocRowsHtml}</tbody></table></div></div>
      <div class="calc-bar">
        ${isAudit ? `<span class="cb-item">申报总额 <strong>${money(voucher.voucherAmount)}</strong></span><span class="cb-item">本次实核总额 <strong class="blue" id="m10-total">¥0.00</strong></span><span class="cb-item">差异额 <strong id="m10-diff">¥0.00</strong></span>` : `<span class="cb-item">账单张数 <strong>${rows.length} 张</strong></span><span class="cb-item">本次实核总额 <strong class="blue" id="m10-total">¥0.00</strong></span><span class="cb-item">预计解除逾期 <strong id="m10-release">¥0.00</strong></span>`}
      </div>
      <div class="form-row mt-12">
        <div class="form-item"><label class="form-label"><span class="req">*</span>${isAudit ? '收款日期（默认带出供应商 payDate）' : '收款日期'}</label><input type="date" class="input" id="m10-receiveDate" min="${latestIssueDate}" max="${today()}" value="${state.receiveDate}"><div class="form-help">自然日校验：MAX(所选账单出账日 ${latestIssueDate}) ≤ 收款日期 ≤ 今天（${today()}），可按实际银行到账日微调。</div><div class="form-error hidden" id="m10-date-err"></div></div>
        ${isAudit ? `<div class="form-item"><label class="form-label">银行流水号（凭证带出）</label><input class="input" value="${esc(voucher.bankRefNo)}" readonly><div class="form-help">核销后将写入只插不改流水 <code>CREC...</code>，并按 <code>verifyNo</code> 记录核销来源与操作人。</div></div>`
          : `<div class="form-item"><label class="form-label"><span class="req">*</span>银行流水号</label><input class="input" id="m10-bankRef" maxlength="40" placeholder="请填写平台对公账户到账流水号（6~40 位字母/数字/短横线）"><div class="form-error hidden" id="m10-bank-err"></div></div>`}
      </div>
      ${isAudit ? `<div id="m10-diff-box" class="m06-diff-box hidden"><div class="form-item" style="margin-bottom:10px;"><label class="form-label"><span class="req">*</span>差异说明（实核总额与申报总额不一致时必填，5~200 字）<span class="char-count"><span id="m10-diff-count">0</span>/200</span></label><textarea class="textarea" id="m10-diffReason" maxlength="200" rows="2" placeholder="请说明差异原因，将透传给供应商端查看，例如：本次按最新未缴余额核销，单行改为 0.00，多收差额已协商线下退还"></textarea><div class="form-error hidden" id="m10-diff-err"></div></div></div>` : ''}
      <div class="form-item" style="margin-bottom:6px;"><label class="form-label">备注（选填，最多 100 字）</label><input class="input" id="m10-remark" maxlength="100" placeholder="选填，例如：核对平台官方账户到账流水无误" value="${esc(state.remark)}"></div>
      ${!isAudit ? `<div class="form-item" style="margin-bottom:6px;"><label class="form-label">上传银行回单（选填）</label><div class="flex-center gap-8 wrap"><input type="file" id="m10-file" accept="image/*,.pdf" style="display:none;"><button type="button" class="btn btn-sm" id="m10-file-demo-btn">${icon('upload', 'icon-sm')}使用示例回单（演示）</button><span class="text-sm muted">主动登记免传图；可选上传银行回单留档（最多 3 张）</span></div><div id="m10-chips"></div></div>` : ''}
      <div id="m10-summary-err" class="form-error hidden" style="margin-top:8px;"></div>`;
    App.openModal({
      title: isAudit ? '审核佣金缴费凭证并核销' : '主动登记收款核销（平台佣金）', subtitle: `${esc(supplier.name)} · ${isAudit ? voucher.voucherNo : rows.map(r => r.bill.commissionBillNo).join('、')}`, size: 'xl', body,
      footer: `<span class="footer-left">整张凭证 Σ 核销额须 ≥ ¥0.01 且至少 1 笔 &gt; 0；0.00 元行不生成 CREC 流水；核销后自动重算有效逾期账单与双冻结</span><button class="btn" data-close-btn>取消</button>${isAudit ? `<button class="btn btn-danger-plain" id="m10-reject">驳回凭证</button>` : ''}<button class="btn btn-primary" id="m10-confirm">${isAudit ? '确认核销' : '确认主动登记核销'}</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        bindCopy(overlay);
        const confirmBtn = q('#m10-confirm'), dateEl = q('#m10-receiveDate');
        const diffReasonEl = q('#m10-diffReason') || null; const bankRefEl = q('#m10-bankRef') || null;
        const allocInputs = Array.from(overlay.querySelectorAll('[data-com-input]'));
        const operatorLabel = isSuper ? '财务主管 张主管' : '平台财务 李会计';
        function renderChips() { const box = q('#m10-chips'); if (box) { box.innerHTML = chipsHtml(state.files, 'm10'); bindChipRemove(overlay, state, () => { renderChips(); validate(false); }); } }
        if (!isAudit) bindFileUpload(overlay, { inputId: 'm10-file', addBtnId: 'm10-file-demo-btn', demoName: '佣金到账回单_示例.jpg', max: 3, state, onChange: renderChips });
        function validate(showAll = false) {
          let invalid = false; let total = 0;
          rows.forEach(r => {
            const b = r.bill; const key = b.commissionBillNo; const inp = allocInputs.find(i => i.dataset.comInput === key); const errEl = overlay.querySelector(`[data-com-rowerr="${key}"]`);
            if (b.unpaidAmount <= 0.004) { state.amounts[key] = 0; if (errEl) errEl.style.display = 'none'; return; }
            const raw = inp.value.trim(); const val = raw === '' ? NaN : Number(raw); let e = '';
            if (!isFinite(val)) e = '请输入有效金额'; else if (val < -0.004) e = '本次核销额不能为负数';
            else if (!isAudit && val < 0.01 - 0.004) e = '主动登记核销每笔金额须 ≥ ¥0.01';
            else if (val > b.unpaidAmount + 0.004) e = `账单「${key}」本次核销金额不能超过当前未缴余额（${money(b.unpaidAmount)}）`;
            state.amounts[key] = isFinite(val) ? round2(Math.max(0, val)) : NaN;
            if (e) { invalid = true; errEl.textContent = e; errEl.style.display = ''; inp.classList.add('is-error'); } else { errEl.style.display = 'none'; inp.classList.remove('is-error'); }
          });
          total = round2(rows.reduce((s, r) => s + (isFinite(state.amounts[r.bill.commissionBillNo]) ? state.amounts[r.bill.commissionBillNo] : 0), 0));
          const positive = rows.filter(r => (state.amounts[r.bill.commissionBillNo] || 0) > 0.004).length;
          q('#m10-total').textContent = money(total);
          const diff = isAudit ? round2(total - voucher.voucherAmount) : 0;
          if (isAudit) { const el = q('#m10-diff'); el.textContent = App.moneySigned(diff); el.className = Math.abs(diff) > 0.004 ? 'text-red' : ''; }
          else { const el = q('#m10-release'); if (el) el.textContent = money(total); }
          let dateErr = ''; const dv = dateEl.value;
          if (!dv || dv < latestIssueDate || dv > today()) dateErr = `收款日期不能早于所选账单最晚出账日（${latestIssueDate}）且不能晚于今天（${today()}）`;
          setErr(q, 'm10-date-err', '#m10-receiveDate', dateErr);
          let brErr = '';
          if (!isAudit && bankRefEl) { if (!/^[A-Za-z0-9-]{6,40}$/.test(bankRefEl.value.trim())) brErr = '请填写正确的银行流水号（6~40 位字母、数字或短横线）'; setErr(q, 'm10-bank-err', '#m10-bankRef', brErr); }
          let diffErr = ''; let diffInvalid = false;
          if (isAudit) {
            const needDiff = Math.abs(diff) > 0.004; const box = q('#m10-diff-box'); box.classList.toggle('hidden', !needDiff);
            if (needDiff) {
              const dr = (diffReasonEl.value || '').trim();
              if (dr.length < 5 || dr.length > 200) {
                diffInvalid = true; invalid = true;
                diffErr = `本次实核总额与供应商申报总额不一致（${diff > 0 ? '多核销' : '少核销'} ${money(Math.abs(diff))}），须填写 5~200 字差异说明并透传供应商`;
                if (showAll || dr.length > 0) setErr(q, 'm10-diff-err', '#m10-diffReason', diffErr); else { setErr(q, 'm10-diff-err', null, ''); diffReasonEl.classList.remove('is-error'); }
              } else setErr(q, 'm10-diff-err', null, '');
            } else { setErr(q, 'm10-diff-err', null, ''); if (diffReasonEl) diffReasonEl.classList.remove('is-error'); }
          }
          let sumErr = '';
          if (allZero) sumErr = '所选账单最新未缴余额均为 ¥0.00：已禁用确认核销，仅允许驳回凭证并由线下退还供应商';
          else if (positive === 0 || total < 0.01 - 0.004) sumErr = '整张凭证核销总额须大于 0（单笔可为 0.00，但至少 1 笔 > 0 且合计 ≥ ¥0.01）';
          else if (dateErr) sumErr = dateErr; else if (brErr) sumErr = brErr;
          else if (isAudit && diffInvalid) sumErr = `本次实核总额与供应商申报总额不一致（${diff > 0 ? '多核销' : '少核销'} ${money(Math.abs(diff))}），请填写 5~200 字差异说明后再确认核销`;
          const sumEl = q('#m10-summary-err');
          if (sumErr) { sumEl.classList.remove('hidden'); sumEl.innerHTML = icon('warning', 'icon-sm') + '<span>' + sumErr + '</span>'; invalid = true; } else sumEl.classList.add('hidden');
          if (dateErr || brErr) invalid = true;
          confirmBtn.disabled = !!invalid;
        }
        allocInputs.forEach(inp => inp.addEventListener('input', () => validate(false)));
        dateEl.addEventListener('change', () => validate(false)); dateEl.addEventListener('input', () => validate(false));
        if (bankRefEl) bankRefEl.addEventListener('input', () => validate(false));
        if (diffReasonEl) diffReasonEl.addEventListener('input', () => { q('#m10-diff-count').textContent = diffReasonEl.value.length; validate(false); });
        const remarkEl = q('#m10-remark'); if (remarkEl) remarkEl.addEventListener('input', () => { state.remark = remarkEl.value; });
        confirmBtn.addEventListener('click', () => {
          if (confirmBtn.disabled) { validate(true); return; }
          const actualRows = rows.map(r => ({ bill: r.bill, verifiedAmount: round2(state.amounts[r.bill.commissionBillNo] || 0) }));
          const total = round2(actualRows.reduce((s, r) => s + r.verifiedAmount, 0));
          const diff = isAudit ? round2(total - voucher.voucherAmount) : 0;
          const diffReason = Math.abs(diff) > 0.004 ? (diffReasonEl.value || '').trim() : '';
          const res = processCommissionVerify({ voucher: isAudit ? voucher : null, rows: actualRows, receiveDate: dateEl.value, diffReason, remark: state.remark || '', opts: { manual: !isAudit, bankRefNo: bankRefEl ? bankRefEl.value.trim() : '' } });
          close(); App.refresh();
          let msg = `核销成功（${operatorLabel}）：本次实核 ${money(res.verifiedTotal)}，生成 ${res.count} 条平台核销流水 CREC`;
          if (res.autoClosed.length) msg += `；已自动关闭待审凭证 ${res.autoClosed.join('、')}（CLOSED_BY_MANUAL_VERIFY）`;
          App.toast(msg, 'success', 4200);
          if (res.unfrozen.length) setTimeout(() => App.toast(`${res.unfrozen.map(id => App.supplierName(id)).join('、')} 有效逾期账单归零，已自动解除信用收单与钱包提现双冻结（AUTO_PAID_RELEASE）`, 'success', 4000), 420);
        });
        const rejectBtn = q('#m10-reject');
        if (rejectBtn) rejectBtn.addEventListener('click', () => { close(); App.modals.rejectVoucher({ type: 'com', voucherNo: voucher.voucherNo }); });
        validate();
      }
    });
  };

  /* ============================================================
     M11 · 解除冻结（特批展期）— 仅财务主管 / 超管
     ============================================================ */
  App.modals.m11 = function ({ billNo }) {
    if (App.state.demo.adminRole !== 'supervisor') { App.toast('仅财务主管 / 超管可执行「解除冻结（特批展期）」；当前角色为平台财务，操作已拒绝', 'error', 3400); return; }
    const b = App.commissionBill(billNo); if (!b) { App.toast('佣金账单不存在', 'warning'); return; }
    const disp = App.commissionBillDisplay(b);
    if (b.unpaidAmount <= 0.004 || !(disp.key === 'overdue' || disp.key === 'extended')) { App.toast('仅已逾期或已展期的未结清佣金账单可执行特批展期', 'warning', 3000); return; }
    const baseDate = maxDate(today(), b.dueDate); const maxDeadline = addDays(today(), 30); const minDeadline = addDays(baseDate, 1);
    const quick = [7, 15, 30].map(n => ({ n, date: addDays(baseDate, n) }));
    const state = { deadline: '', reason: '' };
    const body = `
      <div class="readonly-band mb-12" style="grid-template-columns:repeat(4,1fr);">
        <div class="rb-item"><div class="rb-label">供应商名称</div><div class="rb-value" style="font-size:13px;">${esc(DB.SUPPLIERS[b.supplierId].name)}</div></div>
        <div class="rb-item"><div class="rb-label">逾期账单号</div><div class="rb-value">${b.commissionBillNo}</div></div>
        <div class="rb-item"><div class="rb-label">未缴金额</div><div class="rb-value" style="color:#E6A23C;">${money(b.unpaidAmount)}</div></div>
        <div class="rb-item"><div class="rb-label">原缴费截止日</div><div class="rb-value">${b.dueDate}</div></div>
      </div>
      ${b.extendDeadline && b.extendDeadline >= today() ? `<div class="alert alert-info mb-12">${icon('info')}<div><b>该账单当前已展期至 ${b.extendDeadline}，本次为再次展期。</b>每次展期均须重新选择满足区间的截止日、填写不少于 5 字原因并追加 <code>SUPPLIER_PENALTY_LOG</code> 审计日志；原展期记录永久保留。</div></div>` : `<div class="alert alert-warning mb-12">${icon('warning')}<div><b>该账单已逾期未结清（当前状态：${esc(disp.label)}）。</b>特批展期将临时解除该账单引发的信用收单与钱包提现双冻结；展期到期次日 00:05 仍未结清将自动重新冻结（AUTO_EXTEND_REFREEZE）。</div></div>`}
      <div class="form-item">
        <div class="form-label"><span class="req">*</span>展期截止日</div>
        <div class="term-chips" id="m11-chips" style="margin-left:0;margin-bottom:8px;flex-wrap:wrap;">${quick.map(x => `<button type="button" class="term-chip" data-deadline="${x.date}">${x.n}天（${x.date}）</button>`).join('')}</div>
        <input type="date" class="input" id="m11-deadline" min="${minDeadline}" max="${maxDeadline}" value="" style="max-width:260px;">
        <div class="form-help">校验公式：<code>MAX(TODAY(), dueDate) &lt; extendDeadline ≤ TODAY() + 30 天</code>。当前 TODAY = ${today()}，原缴费截止日 = ${b.dueDate}，因此须满足 <b>${minDeadline} ≤ 展期截止日 ≤ ${maxDeadline}</b>；快捷天数基于 ${baseDate} 计算。</div>
        <div class="form-error hidden" id="m11-deadline-err"></div>
      </div>
      <div class="form-item">
        <label class="form-label"><span class="req">*</span>展期原因 <span class="char-count"><span id="m11-count">0</span>/200</span></label>
        <textarea class="textarea" id="m11-reason" maxlength="200" placeholder="请填写展期原因（5~200 字），例如：供应商已线下打款并提交回单，平台财务复核中，申请宽限至本周五"></textarea>
        <div class="form-error hidden" id="m11-reason-err"></div>
      </div>
      <div class="info-box amber">${icon('info', 'icon-sm')} <b>展期内将临时解除该账单引发的信用收单与我的钱包提现冻结，到期日次日 00:05 仍未结清将自动重新冻结（允许再次展期并追加审计日志）。</b>展期仅解除佣金逾期导致的两个冻结位，不影响因其他违规原因产生的冻结；展期内若结清核销，按「结清自动解冻」处理并留档。</div>
      <div id="m11-summary-err" class="form-error hidden" style="margin-top:8px;"></div>`;
    App.openModal({
      title: '解除冻结（特批展期）', subtitle: `${b.commissionBillNo} · 仅财务主管 / 超管可操作`, size: 'lg', body,
      footer: `<span class="footer-left">${icon('lock', 'icon-sm')} 当前角色：财务主管 / 超管 · 操作强留痕</span><button class="btn" data-close-btn>取消</button><button class="btn btn-primary" id="m11-submit">${icon('clock', 'icon-sm')}确认解除冻结（特批展期）</button>`,
      closeOnDim: false,
      mount(overlay, close) {
        const q = s => overlay.querySelector(s);
        overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close);
        const dlEl = q('#m11-deadline'), reasonEl = q('#m11-reason'), submitBtn = q('#m11-submit');
        function validate(showAll = false) {
          const dl = state.deadline.trim(); const reason = state.reason.trim();
          let dlErr = '', rErr = '';
          if (!dl) dlErr = '请选择展期截止日';
          else if (showAll || dl !== '') { if (dl <= baseDate) dlErr = `展期截止日须晚于原缴费截止日且晚于今天（须 ≥ ${minDeadline}）`; else if (dl > maxDeadline) dlErr = `展期截止日须在未来 30 天内（不得晚于 ${maxDeadline}）`; }
          if (reason.length < 5 || reason.length > 200) { rErr = '请填写不少于 5 字的展期原因（5~200 字）'; if (!(showAll || reason.length > 0)) rErr = ''; }
          setErr(q, 'm11-deadline-err', '#m11-deadline', dlErr); setErr(q, 'm11-reason-err', '#m11-reason', rErr);
          const invalid = !!dlErr || !dl || !!rErr || reason.length < 5;
          const sumEl = q('#m11-summary-err');
          if (invalid && showAll) { sumEl.classList.remove('hidden'); sumEl.innerHTML = icon('warning', 'icon-sm') + '<span>展期截止日须晚于原缴费截止日且晚于今天，并在未来 30 天内，请填写不少于 5 字的原因</span>'; } else sumEl.classList.add('hidden');
          overlay.querySelectorAll('.term-chip').forEach(c => c.classList.toggle('active', c.dataset.deadline === dl));
          submitBtn.disabled = invalid;
        }
        overlay.querySelectorAll('.term-chip').forEach(c => c.addEventListener('click', () => { state.deadline = c.dataset.deadline; dlEl.value = state.deadline; validate(false); }));
        dlEl.addEventListener('change', () => { state.deadline = dlEl.value; validate(false); }); dlEl.addEventListener('input', () => { state.deadline = dlEl.value; validate(false); });
        reasonEl.addEventListener('input', () => { state.reason = reasonEl.value.slice(0, 200); q('#m11-count').textContent = state.reason.length; validate(false); });
        submitBtn.addEventListener('click', () => {
          if (submitBtn.disabled) { validate(true); return; }
          if (App.state.demo.adminRole !== 'supervisor') { close(); App.toast('仅财务主管 / 超管可执行特批展期，操作已拒绝', 'error', 3000); return; }
          const cur = App.commissionBill(billNo); if (!cur) { close(); return; }
          const deadline = state.deadline.trim(); const reason = state.reason.trim();
          cur.extendDeadline = deadline; App.commissionBillCalc(cur);
          App.state.penaltyLogs.unshift(App.makePenaltyLog('MANUAL_EXTEND_UNFREEZE', cur.supplierId, cur.commissionBillNo, deadline, '张主管（财务主管 / 超管）', reason, App.simNow()));
          const eff = App.activeOverdueCommissionBills(cur.supplierId); const sup = DB.SUPPLIERS[cur.supplierId];
          let note;
          if (eff.length === 0) {
            sup.creditReceiveFrozen = false; sup.withdrawFrozen = false;
            if (cur.supplierId === 'yutai') App.state.demo.commissionFreeze = 'extended';
            note = '展期内已临时解除信用收单与钱包提现双冻结';
          } else {
            sup.creditReceiveFrozen = true; sup.withdrawFrozen = true;
            if (cur.supplierId === 'yutai') App.state.demo.commissionFreeze = 'overdue';
            note = `该供应商仍有 ${eff.length} 张其他有效逾期账单，双冻结保持`;
          }
          close(); App.refresh();
          App.toast(`已解除冻结并特批展期至 ${deadline}，已追加 MANUAL_EXTEND_UNFREEZE 审计日志；${note}`, eff.length === 0 ? 'success' : 'warning', 4200);
        });
        validate();
      }
    });
  };

  /* ============================================================
     角色管理 · 权限设置预览（只读）
     ============================================================ */
  App.modals.rolePerm = function ({ roleId }) {
    const role = DB.ROLES.find(r => r.id === roleId) || DB.ROLES[0];
    const financeAccess = role.canVerify || role.canExtend || role.isSuper;
    const node = (lvl, label, key, checked, disabled = true, keyTag = '') => `<div class="perm-node lvl-${lvl}"><input type="checkbox" ${checked ? 'checked' : ''} disabled><span>${label}</span>${keyTag ? `<span class="perm-key-tag ${keyTag.cls}">${keyTag.text}</span>` : ''}</div>`;
    const verifyTag = role.canVerify ? { cls: 'allow', text: icon('check', 'icon-sm') + '已授权 · 可审核核销 / 主动核销' } : { cls: 'deny', text: icon('close', 'icon-sm') + '未授权' };
    const extendTag = role.canExtend ? { cls: 'allow', text: icon('check', 'icon-sm') + '已授权 · 仅财务主管 / 超管' } : { cls: 'deny', text: icon('lock', 'icon-sm') + '未授权 · 仅财务主管 / 超管可操作' };
    const tree = `<div class="perm-tree">
      ${node(0, '财务结算（第 7 顶级模块 · 本期新增）', '', financeAccess)}
      ${node(1, '信用监控（只读）', '', financeAccess)}
      ${node(2, '分销商授信监控（仅查看 / 导出）', '', financeAccess)}
      ${node(2, '信用应收账单监控（仅查看 / 导出，无核销入口）', '', financeAccess)}
      ${node(1, '平台月结佣金', '', financeAccess)}
      ${node(2, '月结佣金账单列表 / 佣金明细流水池（查看、导出）', '', financeAccess)}
      ${node(2, '月结佣金核销（审核缴费回单、主动登记核销）', 'monthly_commission_verify', !!role.canVerify, true, verifyTag)}
      ${node(2, '平台对公收款账户配置', '', financeAccess)}
      ${node(2, '解除冻结（特批展期）', 'commission_extend_unfreeze', !!role.canExtend, true, extendTag)}
      ${node(1, '风控与审计', '', financeAccess)}
      ${node(2, '佣金风控与展期日志（只读）', '', financeAccess)}
      ${node(2, '特批展期操作（须填写展期截止日与原因）', 'commission_extend_operate', !!role.canExtend, true, role.canExtend ? { cls: 'only', text: '仅财务主管 / 超管' } : { cls: 'deny', text: icon('lock', 'icon-sm') + '未授权' })}
      ${node(0, '订单管理', '', role.isSuper || role.id === 'service')}
      ${node(1, '信用订单售后管理（查看 / 客服介入冻结自动收货）', '', role.isSuper || role.id === 'service')}
      ${node(0, '用户管理', '', role.isSuper || role.id === 'operator')}
      ${node(1, '供应商列表 / 编辑（平台服务费 store[commission_rate]）', '', role.isSuper || role.id === 'operator')}
    </div>`;
    let notice = '';
    if (role.id === 'finance') notice = `<div class="alert alert-warning mb-12">${icon('warning')}<div><b>角色隔离差异（平台财务）：</b>「月结佣金核销 / 主动核销」<b>已勾选</b>，可正常审核缴费回单、主动登记核销并配置平台对公账户；<b>「解除冻结（特批展期）」未勾选且置灰不可用</b>，菜单隐藏、后端接口同步拒绝越权调用。</div></div>`;
    else if (role.id === 'finance_supervisor') notice = `<div class="alert alert-info mb-12">${icon('shield')}<div><b>角色隔离差异（财务主管）：</b>在「平台财务」全部核销权限基础上，额外勾选 <b>「解除冻结（特批展期）」</b> 与 <b>「特批展期操作」</b>，可对逾期 / 已展期账单按账单维度临时解冻并追加审计日志。</div></div>`;
    else if (role.isSuper) notice = `<div class="alert alert-info mb-12">${icon('shield')}<div><b>超级管理员：</b>拥有全部菜单与操作权限，包含月结佣金核销与解除冻结（特批展期）。</div></div>`;
    else notice = `<div class="alert alert-warning mb-12">${icon('lock')}<div><b>${esc(role.name)}：</b>未授予财务结算核销与特批展期权限；仅可访问其职责范围内的订单、商品、用户或客服菜单。</div></div>`;
    const body = `${notice}
      <div class="perm-role-desc"><b>${esc(role.name)}</b>　<span class="role-code">${esc(role.code)}</span>　·　用户数 ${role.users}　·　${esc(role.desc)}<br>权限范围：${esc(role.count)}。当前为只读预览，不修改真实权限配置；角色与菜单树、接口鉴权同源（RBAC）。</div>
      ${tree}
      <div class="perm-legend"><span>${icon('info', 'icon-sm')} 勾选项 = 当前角色已授权菜单 / 操作；灰色不可点击项表示原型只读预览</span><span><span class="perm-key-tag allow">已授权</span> <span class="perm-key-tag deny">未授权</span> <span class="perm-key-tag only">仅财务主管 / 超管</span></span></div>`;
    App.openModal({
      title: `权限设置预览 · ${esc(role.name)}`, subtitle: '系统设置 → 角色管理 → 权限设置', size: 'lg', body,
      footer: `<span class="footer-left">只读预览 · 正式环境由超级管理员在角色管理中保存</span><button class="btn btn-primary" data-close-btn>关闭</button>`,
      mount(ov, close) { ov.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close); }
    });
  };
})();
