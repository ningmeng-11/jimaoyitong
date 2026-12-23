/* ============================================================
   views-storefront.js：P01 进货车 / P02 单店确认订单结算页
   ============================================================ */
(function () {
  const App = window.App, DB = window.JMT_DATA;
  const { esc, money, num, icon, round2, tag, emptyState } = App;

  function cartStoreOf(supplierId) { return DB.CART_STORES.find(s => s.supplierId === supplierId); }
  function cartLine(st, item) {
    const sku = DB.SKUS[item.skuId];
    return { item, sku, lineTotal: round2(sku.unitPrice * item.qty) };
  }
  function cartCalc(st) {
    const lines = st.items.map(it => cartLine(st, it));
    const checked = lines.filter(l => l.item.checked);
    const goodsAmount = round2(checked.reduce((s, l) => s + l.lineTotal, 0));
    return { lines, checked, checkedCount: checked.length, goodsAmount, freight: checked.length ? round2(st.freight) : 0, total: round2(goodsAmount + (checked.length ? st.freight : 0)) };
  }
  App.cartCalc = cartCalc;
  function discountFoldText(acc) {
    const d = Number(acc && acc.discount);
    const fold = round2((isFinite(d) && d > 0 ? d : 1) * 10);
    return `${fold} 折`;
  }
  function discountTagText(acc) {
    if (!acc) return '分销价';
    return Number(acc.discount) < 1 ? `分销价 ${discountFoldText(acc)}` : `分销价（${acc.level}）`;
  }
  function buyerDiscountDesc(acc) {
    if (!acc) return '';
    return Number(acc.discount) < 1 ? `${acc.level} ${discountFoldText(acc)}` : `${acc.level}（无折扣）`;
  }

  function cartCreditBadge(supplierId) {
    const sup = DB.SUPPLIERS[supplierId];
    const acc = App.accountBy(supplierId, 'zhangsan');
    if (sup.creditReceiveFrozen) return `<span class="credit-pill frozen">${icon('lock', 'icon-sm')}信用已冻结</span>`;
    if (!acc || acc.relationStatus !== 'ACTIVE' || !acc.creditEnabled) return `<span class="credit-pill plain">未开通信用支付</span>`;
    if (acc.manualFrozen || acc.overdueFrozen) return `<span class="credit-pill frozen">${icon('lock', 'icon-sm')}信用已冻结</span>`;
    return `<span class="credit-pill">${icon('credit', 'icon-sm')}已授信 · 可用 ${money(App.availableOf(acc))}</span>`;
  }

  App.views.cart = function () {
    const groupsHtml = DB.CART_STORES.map(st => {
      const sup = DB.SUPPLIERS[st.supplierId];
      const buyerAcc = App.accountBy(st.supplierId, 'zhangsan');
      const calc = cartCalc(st);
      const allChecked = st.items.length > 0 && st.items.every(it => it.checked);
      const rows = calc.lines.map(({ item, sku, lineTotal }) => `
        <tr>
          <td class="center"><input class="table-check" type="checkbox" data-change="cart-toggle-item" data-store="${st.supplierId}" data-item="${item.id}" ${item.checked ? 'checked' : ''} aria-label="选择商品"></td>
          <td><div class="cart-goods"><div class="thumb ${sku.thumb}">${sku.thumbChar}</div><div><div class="cg-name">${esc(sku.name)}</div><div class="cg-spec">${esc(sku.spec)}</div><div class="cg-tags"><span class="tag tag-primary" style="height:19px;line-height:17px;font-size:11px;padding:0 5px;">现货采购</span><span class="tag tag-success" style="height:19px;line-height:17px;font-size:11px;padding:0 5px;">${esc(discountTagText(buyerAcc))}</span></div></div></div></td>
          <td class="num"><span class="cart-unit">${money(sku.unitPrice)}</span><div class="cell-sub" style="text-decoration:line-through;">${money(sku.originPrice)}</div></td>
          <td class="center"><div class="qty-box"><button type="button" data-action="cart-qty" data-store="${st.supplierId}" data-item="${item.id}" data-step="-1" ${item.qty <= 1 ? 'disabled' : ''}>−</button><span>${item.qty}</span><button type="button" data-action="cart-qty" data-store="${st.supplierId}" data-item="${item.id}" data-step="1" ${item.qty >= sku.stock ? 'disabled' : ''}>+</button></div></td>
          <td class="num"><span class="amount-red num">${money(lineTotal)}</span></td>
          <td class="center"><button class="link-btn" data-action="cart-remove" data-store="${st.supplierId}" data-item="${item.id}">删除</button></td>
        </tr>`).join('');
      const body = st.items.length ? `<table class="cart-table"><thead><tr><th class="center" style="width:44px;"><input class="table-check" type="checkbox" data-change="cart-toggle-store" data-store="${st.supplierId}" ${allChecked ? 'checked' : ''} aria-label="全选本店商品"></th><th>商品信息</th><th class="num" style="width:130px;">单价</th><th class="center" style="width:130px;">数量</th><th class="num" style="width:130px;">小计</th><th class="center" style="width:80px;">操作</th></tr></thead><tbody>${rows}</tbody></table>` : `<div class="cart-empty-mini">该店铺进货车已清空，可前往商品列表继续选购（原型演示：点击顶部重置可恢复初始进货车）</div>`;
      return `<section class="cart-shop" data-cart-store="${st.supplierId}">
        <div class="cart-shop-head">
          <input class="table-check" type="checkbox" data-change="cart-toggle-store" data-store="${st.supplierId}" ${allChecked ? 'checked' : ''} ${st.items.length ? '' : 'disabled'} aria-label="全选本店商品">
          ${icon('shop', 'icon')}
          <span class="shop-name">${esc(sup.name)}</span>
          ${cartCreditBadge(st.supplierId)}
          <div class="shop-extra"><span>国内人民币现货 · 支持单店独立结算</span><button class="link-btn" data-action="cart-shop-link" data-store="${st.supplierId}">进入店铺</button></div>
        </div>
        ${body}
        <div class="cart-shop-foot">
          <span class="cart-manage-link"><button class="link-btn" data-action="cart-remove-checked" data-store="${st.supplierId}" ${calc.checkedCount ? '' : 'disabled'}>删除选中</button></span>
          <span class="cs-count">已选商品种类 <b>${calc.checkedCount}</b> 种</span>
          <span class="cs-total">总计（不含运费）：<strong class="num">${money(calc.goodsAmount)}</strong></span>
          <button class="btn btn-primary" data-action="cart-checkout" data-store="${st.supplierId}" ${calc.checkedCount ? '' : 'disabled'} title="${calc.checkedCount ? '仅结算本店选中商品' : '请先勾选本店商品'}">下单支付</button>
        </div>
      </section>`;
    }).join('');
    const content = `
      <div class="sf-page-title"><h1>${icon('order', 'icon-lg')}我的进货车</h1><span class="sub">按店铺分组独立结算 · 每家店铺单独提交</span></div>
      <div class="sf-tip-line">${icon('info', 'icon-sm')}进货车按供应商拆分为独立店铺卡片，每家店铺需单独点击「下单支付」进入单店结算页；一期不支持跨店合并勾选提交。已授信店铺会在店名旁展示可用信用额度。</div>
      ${groupsHtml}
      <div class="cart-rule-note">${icon('shield', 'icon-sm')}信用额度支付仅支持国内人民币（CNY）现货采购商品；外贸多币种及订单贸易商品不展示信用支付，继续沿用现有支付方式。</div>`;
    return App.sfShell(1, content);
  };

  App.actions['cart-toggle-store'] = (d, el) => {
    const st = cartStoreOf(d.store); if (!st) return;
    const val = !!el.checked; st.items.forEach(it => { it.checked = val; });
    App.refresh();
  };
  App.actions['cart-toggle-item'] = (d, el) => {
    const st = cartStoreOf(d.store); if (!st) return;
    const it = st.items.find(i => i.id === d.item); if (!it) return;
    it.checked = !!el.checked; App.refresh();
  };
  App.actions['cart-qty'] = (d) => {
    const st = cartStoreOf(d.store); if (!st) return;
    const it = st.items.find(i => i.id === d.item); if (!it) return;
    const sku = DB.SKUS[it.skuId]; const next = it.qty + Number(d.step);
    if (next < 1) return;
    if (next > sku.stock) { App.toast(`商品「${sku.name}」库存不足（当前可售 ${sku.stock} 件）`, 'warning'); return; }
    it.qty = next; App.refresh();
  };
  App.actions['cart-remove'] = (d) => {
    App.confirmModal({
      title: '移除商品', okText: '确认移除', cancelText: '取消', type: 'warning',
      body: `确认将所选商品移出进货车吗？`,
      onOk() {
        const st = cartStoreOf(d.store); if (!st) return;
        st.items = st.items.filter(i => i.id !== d.item); App.refresh();
      }
    });
  };
  App.actions['cart-remove-checked'] = (d) => {
    const st = cartStoreOf(d.store); if (!st) return;
    const n = st.items.filter(i => i.checked).length; if (!n) return;
    App.confirmModal({
      title: '删除选中商品', okText: '确认删除', type: 'warning',
      body: `确认删除本店进货车中已勾选的 ${n} 种商品吗？`,
      onOk() { st.items = st.items.filter(i => !i.checked); App.refresh(); }
    });
  };
  App.actions['cart-shop-link'] = (d) => App.toast(`已进入「${App.supplierName(d.store)}」店铺（存量店铺页，本原型聚焦进货车与单店结算）`, 'info', 2200);
  App.actions['cart-checkout'] = (d) => {
    const st = cartStoreOf(d.store); if (!st) return;
    if (!cartCalc(st).checkedCount) { App.toast('请先勾选本店商品', 'warning'); return; }
    App.navigate('settle', { storeId: d.store });
  };

  /* ---------------- P02 单店确认订单结算页 ---------------- */
  function settleData(storeId) {
    const demo = App.state.demo;
    const useDemo = storeId === 'yutai';
    const st = cartStoreOf(storeId) || DB.CART_STORES[0];
    const sup = DB.SUPPLIERS[storeId];
    const mode = useDemo ? demo.settleMode : 'normal';
    let currency = 'CNY';
    let items = [];
    let freight = st.freight;
    let isFx = false;
    let hint = '';
    if (useDemo && mode === 'fx') {
      isFx = true; currency = 'USD';
      items = [{ skuId: '', name: '冀泰甄选·年货坚果礼盒（出口装）', spec: 'FOB 天津港 / 订单贸易商品（非现货采购）', originPrice: 0, unitPrice: 1390, qty: 1, payAmount: 1390, thumb: 'thumb-export', thumbChar: '出', type: '订单贸易商品', fake: true }];
      freight = 100; hint = '外贸美元单 / 订单贸易商品：不渲染「信用额度支付」选项，仅保留存量支付方式';
    } else if (useDemo && mode === 'insufficient') {
      const sku = DB.SKUS['SKU-YT-001'];
      items = [{ skuId: sku.skuId, name: sku.name, spec: sku.spec, originPrice: sku.originPrice, unitPrice: sku.unitPrice, qty: 5, payAmount: round2(sku.unitPrice * 5), thumb: sku.thumb, thumbChar: sku.thumbChar, type: '现货采购' }];
      freight = 500; hint = '额度不足演示：订单金额 ¥50,000.00、可用额度 ¥30,000.00，差额 ¥20,000.00（演示参数已按规范组装）';
    } else {
      items = cartCalc(st).checked.map(l => ({ skuId: l.sku.skuId, name: l.sku.name, spec: l.sku.spec, originPrice: l.sku.originPrice, unitPrice: l.sku.unitPrice, qty: l.item.qty, payAmount: l.lineTotal, thumb: l.sku.thumb, thumbChar: l.sku.thumbChar, type: '现货采购' }));
      if (useDemo && ['manual', 'overdue', 'store_commission'].includes(mode)) hint = { manual: '手动冻结演示', overdue: '买家逾期冻结演示', store_commission: '店铺信用收单暂停演示' }[mode] + '：信用额度支付置灰不可选' + (mode === 'store_commission' ? '（与该店铺信用状态联动）' : '');
    }
    const goodsAmount = round2(items.reduce((s, it) => s + it.payAmount, 0));
    const total = round2(goodsAmount + freight);
    const discount = round2(items.reduce((s, it) => s + Math.max(0, ((it.originPrice || 0) - it.unitPrice) * it.qty), 0));
    let creditInfo;
    if (isFx) {
      creditInfo = { visible: false, usable: false, hintType: 'fx' };
    } else if (useDemo) {
      const acc = App.accountBy('yutai', 'zhangsan');
      const actualAvail = App.availableOf(acc);
      const baseOverride = { term: acc.paymentTermDays, available: actualAvail, storeFrozen: false, manualFrozen: false, overdueFrozen: false };
      if (mode === 'normal') creditInfo = App.creditUseInfo('yutai', 'zhangsan', total);
      else if (mode === 'insufficient') creditInfo = App.creditUseInfo('yutai', 'zhangsan', total, Object.assign({}, baseOverride, { available: 30000, term: 30 }));
      else if (mode === 'manual') creditInfo = App.creditUseInfo('yutai', 'zhangsan', total, Object.assign({}, baseOverride, { manualFrozen: true }));
      else if (mode === 'overdue') creditInfo = App.creditUseInfo('yutai', 'zhangsan', total, Object.assign({}, baseOverride, { overdueFrozen: true }));
      else creditInfo = App.creditUseInfo('yutai', 'zhangsan', total, Object.assign({}, baseOverride, { storeFrozen: true }));
    } else {
      creditInfo = App.creditUseInfo(storeId, 'zhangsan', total);
    }
    const buyer = DB.BUYERS.zhangsan;
    const buyerAcc = App.accountBy(storeId, 'zhangsan');
    const addresses = DB.ADDRESSES.zhangsan;
    const p02 = App.state.ui.p02 || {};
    const addrId = p02.addressId || (addresses.find(a => a.default) || addresses[0]).id;
    const address = addresses.find(a => a.id === addrId) || addresses[0];
    let pay = p02.pay || null;
    if (!pay) pay = creditInfo.usable ? 'credit' : (isFx ? 'offline' : 'alipay');
    if (pay === 'credit' && !creditInfo.usable) pay = isFx ? 'offline' : 'alipay';
    return { storeId, sup, st, useDemo, mode, currency, isFx, items, goodsAmount, freight, total, discount, creditInfo, buyer, buyerAcc, addresses, address, pay, hint, delivery: p02.delivery || '快递配送' };
  }
  App.settleData = settleData;

  function demoHintText(storeId) {
    if (storeId !== 'yutai') return '';
    const mode = App.state.demo.settleMode;
    if (mode === 'fx') return '外贸美元单：不渲染信用额度支付';
    if (mode === 'insufficient') return '额度不足：可用 ¥30,000.00 / 本单 ¥50,000.00';
    if (mode === 'manual') return '供应商手动冻结';
    if (mode === 'overdue') return '买家逾期冻结';
    if (mode === 'store_commission') return '店铺信用收单暂停';
    return '正常可用';
  }

  App.views.settle = function (params) {
    const storeId = (params && params.storeId) || App.ui.cartStore || 'yutai';
    App.ui.cartStore = storeId;
    const d = settleData(storeId);
    if (!d.isFx && !d.items.length) {
      const content = `<div class="sf-page-title"><h1>确认订单</h1><span class="sub">单店独立结算</span></div><div class="sf-card" style="padding:46px 20px;text-align:center;">${emptyState('本店进货车中没有已勾选的商品，请返回进货车选择商品后再结算')}<div class="mt-12"><button class="btn btn-primary" data-action="nav" data-view="cart">返回进货车</button></div></div>`;
      return App.sfShell(2, content);
    }
    const paid = d.isFx ? '$' : '¥';
    const payTitle = d.isFx ? '线下支付（T/T 对公转账）' : '线下支付';
    const payDesc = d.isFx ? '凭付款凭证审核，存量外贸流程' : '银行转账 / 对公汇款（存量）';
    const creditOpt = d.creditInfo.visible ? (() => {
      const ci = d.creditInfo; const usable = ci.usable;
      return `<div class="pay-option credit-wide ${usable ? '' : 'disabled'} ${d.pay === 'credit' && usable ? 'selected' : ''}" ${usable ? 'data-action="settle-pay" data-pay="credit" role="radio" aria-checked="' + (d.pay === 'credit') + '"' : `title="${esc(ci.reason || '')}"`}>
        <span class="po-radio"></span><span class="po-icon credit">${icon('credit', 'icon-sm')}</span>
        <div class="po-text"><div class="po-title">信用额度支付${usable ? `（可用 ${money(ci.available)} · 确认收货后 ${ci.term} 天到期）` : '（当前不可用）'}</div><div class="po-desc">${usable ? '供应商授信额度先行下单，跳过待付款直接进入待发货，确认收货后按账期线下对公打款' : '仅支持国内人民币现货采购商品，单笔订单不支持混合支付'}</div></div>
        <div class="po-right">${usable ? `<div class="pr-main">本单占用 ${money(ci.amount)}</div><div class="pr-sub">下单后可用 ${money(ci.remaining)}</div>` : `<div class="pr-main">${icon('lock', 'icon-sm')} 不可选</div><div class="pr-sub">${ci.hintType === 'insufficient' ? '差额 ' + money(ci.diff) : '查看下方原因'}</div>`}</div>
      </div>`;
    })() : '';
    const reasonBox = (() => {
      if (!d.creditInfo.visible) {
        if (d.isFx) return `<div class="pay-credit-unavailable">${icon('info', 'icon-sm')}当前为外贸美元单 / 订单贸易商品，仅支持国内人民币（CNY）现货采购商品使用信用额度支付，本单不展示该支付方式。</div>`;
        return `<div class="pay-credit-unavailable">${icon('info', 'icon-sm')}本店铺暂未向当前买家开通信用额度支付，继续使用存量支付方式下单。</div>`;
      }
      if (d.creditInfo.usable) return '';
      const ci = d.creditInfo;
      const iconName = ci.hintType === 'insufficient' ? 'warning' : 'lock';
      return `<div class="pay-reason" id="credit-reason">${icon(iconName, 'icon-sm')}<div>${ci.reasonHtml || esc(ci.reason || '')}</div></div>`;
    })();
    const payOption = (key, iconCls, iconChar, title, desc) => `<div class="pay-option ${d.pay === key ? 'selected' : ''}" data-action="settle-pay" data-pay="${key}" role="radio" aria-checked="${d.pay === key}"><span class="po-radio"></span><span class="po-icon ${iconCls}">${iconChar}</span><div class="po-text"><div class="po-title">${title}</div><div class="po-desc">${desc}</div></div></div>`;
    const rows = d.items.map((it, idx) => `<tr>
      <td><div class="goods-cell"><div class="thumb ${it.thumb}">${it.thumbChar}</div><div><div class="gc-name">${esc(it.name)}</div><div class="gc-spec">${esc(it.spec)} · ${d.currency === 'USD' ? '美元($)' : '人民币(¥)'} · ${esc(it.type || '现货采购')}</div></div></div></td>
      <td class="num">${it.originPrice ? `<span class="price-origin">${paid}${num(it.originPrice)}</span>` : ''}<span class="price-discount">${paid}${num(it.unitPrice)}</span></td>
      <td class="center num">× ${it.qty}</td>
      <td class="num"><span class="amount-red">${paid}${num(it.payAmount)}</span></td>
      <td><div class="msg-wrap"><input class="input msg-input" maxlength="200" placeholder="选填，如规格/交期" data-input="settle-msg-input"><span class="msg-count">0/200</span></div></td>
    </tr>`).join('');
    const addrOthers = d.addresses.filter(a => a.id !== d.address.id);
    const addrHtml = `<div class="sf-card">
      <div class="sf-card-head">${icon('user', 'icon-sm')}收货信息<span class="sub">单店配送至以下地址</span></div>
      <div class="addr-box current">
        <div class="addr-icon">${icon('truck', 'icon')}</div>
        <div class="addr-main"><div class="addr-line1"><span>${esc(d.address.name)}</span><span>${esc(d.address.phone)}</span>${tag('默认地址', 'primary')}</div><div class="addr-line2">${esc(d.address.region)} ${esc(d.address.detail)}</div></div>
        <div class="addr-ops"><button class="link-btn" data-action="settle-edit-address">修改</button><button class="link-btn" data-action="settle-toggle-more">更多地址 ${icon('chevron-down', 'icon-sm')}</button></div>
      </div>
      <div class="other-addr">
        ${addrOthers.map(a => `<div class="oa-row"><div class="grow"><b>${esc(a.name)} ${esc(a.phone)}</b>　${esc(a.region)} ${esc(a.detail)}</div><button class="link-btn" data-action="settle-pick-address" data-addr="${a.id}">配送至该地址</button></div>`).join('') || '<div class="oa-row">暂无其他收货地址</div>'}
      </div>
    </div>`;
    const deliveryHtml = `<div class="sf-card">
      <div class="sf-card-head">${icon('truck', 'icon-sm')}配送方式<span class="sub">运费按店铺运费模板带出，信用订单下单后不可修改</span></div>
      <div class="delivery-row">
        ${[['快递配送', '默认 · 陆运快递'], ['陆运', '整车/零担陆运（运费到付）'], ['海运', '海运集装箱（运费到付）']].map(([name, desc]) => `<label class="delivery-opt"><input type="radio" name="delivery" value="${name}" data-change="settle-delivery" ${d.delivery === name ? 'checked' : ''}><span>${name}</span><span class="fee">${desc}</span></label>`).join('')}
      </div>
    </div>`;
    const goodsHtml = `<div class="sf-card">
      <div class="sf-card-head">${icon('goods', 'icon-sm')}${esc(d.sup.name)} · 货品清单<span class="sub">共 ${d.items.reduce((s, it) => s + it.qty, 0)} 件 · 分销商：${esc(d.buyer.displayName)}${d.buyerAcc ? `（${esc(buyerDiscountDesc(d.buyerAcc))}）` : ''}</span></div>
      <div style="overflow-x:auto;"><table class="settle-goods-table"><thead><tr><th>商品</th><th class="num">折后分销单价</th><th class="center">数量</th><th class="num">小计</th><th>留言备注</th></tr></thead><tbody>${rows}</tbody></table></div>
    </div>`;
    const paymentHtml = `<div class="sf-card" id="payment-card">
      <div class="sf-card-head">${icon('credit', 'icon-sm')}支付方式${d.hint ? `<span class="demo-state-hint" title="来自顶部评审演示控制条">演示态 · ${esc(d.hint)}</span>` : ''}</div>
      <div class="pay-group" role="radiogroup" aria-label="支付方式">
        ${payOption('alipay', 'alipay', '支', '支付宝支付', '推荐有支付宝账号的用户使用')}
        ${payOption('wechat', 'wechat', '微', '微信支付', '推荐已开通微信支付的用户使用')}
        ${payOption('offline', 'offline', '银', payTitle, payDesc)}
        ${creditOpt}
      </div>
      ${reasonBox}
    </div>`;
    const canCredit = d.creditInfo.usable && d.pay === 'credit';
    const submitText = canCredit ? '使用信用额度提交订单' : '提交订单';
    const creditLine = d.creditInfo.visible
      ? `<div class="credit-line ${d.creditInfo.usable ? '' : 'disabled'}"><span>${d.creditInfo.usable ? '本店可用信用额度' : '信用额度支付'}</span><b>${d.creditInfo.usable ? money(d.creditInfo.available) : '暂不可用'}</b></div>`
      : '';
    const aside = `<aside class="settle-aside">
      <div class="summary-card">
        <h3>价格汇总</h3>
        ${creditLine}
        <div class="sum-row"><span>订单总价</span><span class="val">${paid}${num(d.goodsAmount)}</span></div>
        <div class="sum-row"><span>运费</span><span class="val">${paid}${num(d.freight)}</span></div>
        <div class="sum-row discount"><span>优惠折扣</span><span class="val">-${paid}${num(d.discount)}</span></div>
        <div class="sum-total"><span class="st-label">实付款</span><span class="st-value">${paid}${num(d.total)}</span></div>
        <button class="btn btn-primary btn-submit" data-action="settle-submit" data-store="${d.storeId}">${submitText}</button>
        <div class="submit-note">${canCredit ? '提交后将校验授信资格、原子占用额度并扣减 SKU 可售库存' : '提交即表示同意《冀贸易通交易服务协议》'}</div>
      </div>
      ${(!d.isFx && d.creditInfo.visible) ? `<div class="sf-card" style="padding:13px 15px;">
        <div class="sf-card-head" style="margin-bottom:8px;">${icon('bank', 'icon-sm')}供应商对公收款账户<span class="sub">下单快照</span></div>
        <div style="font-size:12px;line-height:1.9;color:#607086;"><div><b style="color:#3D4C5E;">${esc(d.sup.bank.accountName)}</b></div><div>${esc(d.sup.bank.bank)}</div><div class="num">${esc(App.formatAcct(d.sup.bank.accountNo))}</div><div class="muted">财务联系人：${esc(d.sup.bank.contact)} ${esc(d.sup.bank.phone)}</div></div>
      </div>` : ''}
    </aside>`;
    const hintBanner = d.hint ? `<div class="sf-tip-line" style="background:#FFF9EE;border-color:#F7E4C3;color:#946719;">${icon('info', 'icon-sm')}<span><b>评审演示态：</b>${esc(d.hint)}${d.storeId === 'yutai' && App.state.demo.settleMode !== 'normal' ? '。可在顶部演示控制条切换「结算页信用态」查看 6 种状态。' : ''}</span></div>` : `<div class="sf-tip-line">${icon('shield', 'icon-sm')}当前为单店独立结算（${esc(d.sup.name)}）。${d.creditInfo.visible && d.creditInfo.usable ? '选择信用额度支付后，提交订单将跳过「待付款」直接进入「待发货」。' : d.isFx ? '外贸美元单仅支持存量支付方式。' : '本单信用额度支付当前不可用，请查看支付方式下方说明。'}</div>`;
    const content = `
      <div class="sf-page-title"><h1>确认订单<span class="sf-currency-note">${d.currency === 'USD' ? '外贸美元单 · 存量流程' : '单店独立结算'}</span></h1><span class="sub">供应商：${esc(d.sup.name)} · ${d.currency === 'USD' ? '美元($)' : '人民币(¥)'}</span></div>
      ${hintBanner}
      <div class="settle-layout">
        <div class="settle-left">${addrHtml}${deliveryHtml}${goodsHtml}${paymentHtml}</div>
        ${aside}
      </div>`;
    return App.sfShell(2, content);
  };

  App.actions['settle-pay'] = (d) => {
    const storeId = App.ui.cartStore || 'yutai';
    const sd = settleData(storeId);
    if (d.pay === 'credit' && !sd.creditInfo.usable) { App.toast(sd.creditInfo.reason || '信用额度支付当前不可用', 'warning', 3000); return; }
    App.state.ui.p02 = Object.assign({}, App.state.ui.p02 || {}, { pay: d.pay });
    App.refresh();
  };
  App.actions['settle-toggle-more'] = (d, el) => {
    const box = el.closest('.sf-card').querySelector('.other-addr');
    if (box) box.classList.toggle('show');
  };
  App.actions['settle-pick-address'] = (d) => {
    App.state.ui.p02 = Object.assign({}, App.state.ui.p02 || {}, { addressId: d.addr });
    App.refresh();
  };
  App.actions['settle-edit-address'] = () => App.toast('收货地址修改为存量功能（原型保留默认地址展示）', 'info', 2200);
  App.actions['settle-delivery'] = (d, el) => {
    App.state.ui.p02 = Object.assign({}, App.state.ui.p02 || {}, { delivery: el.value });
    App.toast(`配送方式已选择：${el.value}（运费按运费模板带出，演示不改价）`, 'info', 2000);
    App.refresh();
  };
  App.actions['settle-msg-input'] = (d, el) => {
    const c = el.parentElement.querySelector('.msg-count'); if (c) c.textContent = `${el.value.length}/200`;
  };
  App.actions['go-repay-from-settle'] = () => {
    App.ui.p09.buyer = 'zhangsan'; App.ui.p09.tab = 'bills'; App.ui.p09.billSupplier = 'all'; App.ui.p09.billSub = 'overdue';
    App.ui.p09.selectedBills = []; App.ui.p09.highlightBill = '';
    App.navigate('p09');
    App.toast('已为您筛选「已逾期」信用账单，请优先结清逾期账单以恢复该店信用下单', 'info', 3000);
  };
  App.actions['settle-submit'] = (d) => {
    const storeId = d.store || 'yutai';
    const sd = settleData(storeId);
    if (sd.pay !== 'credit' || !sd.creditInfo.usable) {
      App.openModal({
        title: '存量支付方式提示', size: 'sm',
        body: `<div class="info-box blue" style="line-height:1.85;">当前选择的是存量支付方式（${sd.isFx ? '外贸美元单 / T/T 对公转账' : '支付宝 / 微信 / 线下支付'}）。本原型重点演示信用额度下单与额度释放闭环，存量收银台不在本期改造范围。</div>`,
        footer: `<button class="btn btn-primary" data-close-btn>知道了</button>`,
        mount(overlay, close) { overlay.querySelectorAll('[data-close-btn]').forEach(b => b.onclick = close); }
      });
      return;
    }
    App.state.pendingSettlement = sd;
    if (App.modals.m01) App.modals.m01();
  };

  // 真正落单：原子占额度 + 扣轻库存 + 固快照
  App.placeCreditOrder = function () {
    const sd = App.state.pendingSettlement;
    if (!sd) return null;
    const sup = DB.SUPPLIERS[sd.storeId];
    // 提交瞬间再次校验（模拟 EX-ORD-02 停留期间冻结）
    const fresh = settleData(sd.storeId);
    if (!fresh.creditInfo.usable) { App.toast(fresh.creditInfo.reason || '该店铺信用支付当前不可用，请改用在线支付', 'error', 3200); App.closeOverlay(); App.refresh(); return null; }
    if (fresh.total !== sd.total) { /* 以最新数据为准 */ }
    for (const it of sd.items) {
      if (it.skuId && DB.SKUS[it.skuId] && DB.SKUS[it.skuId].stock < it.qty) {
        App.toast(`商品「${it.name}」库存不足（当前剩余 ${DB.SKUS[it.skuId].stock} 件），请调整采购数量后重试`, 'error', 3200); return null;
      }
    }
    const acc = App.accountBy(sd.storeId, 'zhangsan');
    const beforeUsed = acc.usedCredit;
    const orderNo = App.genNo('ORD', 3);
    const rate = sup.commissionRate;
    const goodsAmount = sd.goodsAmount, freight = sd.freight, total = sd.total;
    const commissionAmount = round2(goodsAmount * rate / 100);
    const newOrder = {
      orderNo, supplierId: sd.storeId, buyerId: 'zhangsan', status: 'WAIT_SHIP', payType: 'CREDIT', currency: 'CNY', priceTerm: '—', paymentTerm: '信用下单',
      goodsAmount, freightAmount: freight, totalAmount: total, discountAmount: sd.discount,
      paymentTermDaysSnapshot: sd.creditInfo.term, commissionRateSnapshot: rate, commissionAmountSnapshot: commissionAmount,
      goods: sd.items.map(it => ({ skuId: it.skuId, name: it.name, spec: it.spec, originPrice: it.originPrice || 0, unitPrice: it.unitPrice, qty: it.qty, payAmount: it.payAmount, preConfirmRefundAmount: 0, thumb: it.thumb, thumbChar: it.thumbChar })),
      receiver: { name: sd.address.name, phone: sd.address.phone, address: `${sd.address.region} ${sd.address.detail}` },
      orderTime: App.simNow(), shippedAt: null, autoConfirmDeadline: null, confirmedAt: null, afterSaleDeadline: null,
      autoConfirmFrozenByCS: false, arBillNo: null, creditReleased: 0, cancelReason: '', cancelTime: null, logistics: null,
      preConfirmAfterSaleCount: 0, autoConfirmDelayCount: 0, oldTt: null,
      supplierBankSnapshot: JSON.parse(JSON.stringify(sup.bank))
    };
    DB.ORDERS.unshift(newOrder);
    sd.items.forEach(it => { if (it.skuId && DB.SKUS[it.skuId]) DB.SKUS[it.skuId].stock -= it.qty; });
    acc.usedCredit = round2(beforeUsed + total);
    acc.updatedAt = App.simNow();
    if (!DB.LEDGERS[acc.id]) DB.LEDGERS[acc.id] = [];
    DB.LEDGERS[acc.id].push({ ledgerNo: App.genNo('CRD', 6), bizType: 'ORDER_OCCUPY', sourceDocNo: orderNo, relatedBillNo: '', beforeUsed, changeAmount: total, afterUsed: acc.usedCredit, operator: '系统', createdAt: App.simNow() });
    // 清空已结算的进货车商品
    const st = cartStoreOf(sd.storeId);
    if (st) st.items = st.items.filter(it => !it.checked);
    App.state.pendingSettlement = null;
    App.ui.p08.buyer = 'zhangsan'; App.ui.p08.tab = 'all'; App.ui.p08.payType = 'all'; App.ui.p08.orderNo = '';
    return newOrder;
  };
})();
