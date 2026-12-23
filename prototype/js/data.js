/* ============================================================
   data.js：贯通全链路的仿真数据（业务演示日 TODAY = 2027-02-05）
   说明：所有金额单位为人民币元（除明确标注 USD 的旧 T/T 外贸单）
   ============================================================ */
(function () {
  const TODAY = '2027-02-05';

  const SUPPLIERS = {
    yutai: {
      id: 'yutai', name: '河北誉泰食品有限公司', short: '誉泰', logoChar: '誉',
      commissionRate: 5, subjectType: '企业', shopStatus: '正常', contact: '刘敏', phone: '0311-85661288',
      bank: { accountName: '河北誉泰食品有限公司', bank: '中国工商银行石家庄高新区支行', accountNo: '62220204020012348821', contact: '刘敏', phone: '0311-85661288' },
      creditReceiveFrozen: true, withdrawFrozen: true
    },
    huaxin: {
      id: 'huaxin', name: '石家庄华信建材有限公司', short: '华信', logoChar: '华',
      commissionRate: 3, subjectType: '企业', shopStatus: '正常', contact: '张伟', phone: '0311-87005566',
      bank: { accountName: '石家庄华信建材有限公司', bank: '中国建设银行石家庄新华支行', accountNo: '13000161008050001234', contact: '张伟', phone: '0311-87005566' },
      creditReceiveFrozen: false, withdrawFrozen: false
    },
    jinong: {
      id: 'jinong', name: '河北冀农供应链有限公司', short: '冀农', logoChar: '冀',
      commissionRate: 4, subjectType: '企业', shopStatus: '正常', contact: '孙丽', phone: '0311-85880099',
      bank: { accountName: '河北冀农供应链有限公司', bank: '中国农业银行石家庄裕华支行', accountNo: '6228480012345678901', contact: '孙丽', phone: '0311-85880099' },
      creditReceiveFrozen: false, withdrawFrozen: false
    }
  };

  const PLATFORM_BANK = {
    accountName: '冀贸易通平台运营有限公司',
    bank: '中国建设银行石家庄裕华支行',
    accountNo: '13000178008050006688',
    phone: '0311-66668888'
  };

  const ACCOUNTS = [
    {
      id: 'acc_yt_zs', supplierId: 'yutai', buyerId: 'zhangsan', buyerName: '张三', buyerCompany: '河北诚达商贸', displayName: '张三（河北诚达商贸）',
      username: 'zhangsan', phone: '13803110001', realNameTag: '已实名', level: '金牌', discount: 0.9,
      relationStatus: 'ACTIVE', creditEnabled: true, creditLimit: 100000, usedCredit: 40000, paymentTermDays: 30,
      manualFrozen: false, overdueFrozen: false, category: '食品酒水 / 预包装食品', developer: '王经理', applyTime: '2026-09-12 10:20', updatedAt: '2026-12-05 14:10'
    },
    {
      id: 'acc_yt_ls', supplierId: 'yutai', buyerId: 'lisi', buyerName: '李四', buyerCompany: '李四商贸有限公司', displayName: '李四商贸有限公司',
      username: 'lisitrade', phone: '13903110002', realNameTag: '企业已认证', level: '银牌', discount: 0.95,
      relationStatus: 'ACTIVE', creditEnabled: true, creditLimit: 30000, usedCredit: 60000, paymentTermDays: 15,
      manualFrozen: false, overdueFrozen: true, category: '食品酒水 / 粮油副食', developer: '王经理', applyTime: '2026-10-08 14:35', updatedAt: '2027-01-16 00:05'
    },
    {
      id: 'acc_yt_ww', supplierId: 'yutai', buyerId: 'wangwu', buyerName: '王五', buyerCompany: '', displayName: '王五（个人实名）',
      username: 'wangwu', phone: '13703110003', realNameTag: '个人已实名', level: '普通', discount: 1,
      relationStatus: 'ACTIVE', creditEnabled: false, creditLimit: 0, usedCredit: 0, paymentTermDays: 30,
      manualFrozen: false, overdueFrozen: false, category: '食品酒水 / 休闲零食', developer: '李主管', applyTime: '2026-11-20 09:10', updatedAt: '2026-11-20 09:10'
    },
    {
      id: 'acc_hx_zs', supplierId: 'huaxin', buyerId: 'zhangsan', buyerName: '张三', buyerCompany: '河北诚达商贸', displayName: '张三（河北诚达商贸）',
      username: 'zhangsan', phone: '13803110001', realNameTag: '已实名', level: '金牌', discount: 0.9,
      relationStatus: 'ACTIVE', creditEnabled: true, creditLimit: 50000, usedCredit: 8000, paymentTermDays: 30,
      manualFrozen: false, overdueFrozen: false, category: '建材五金 / 防水辅材', developer: '赵经理', applyTime: '2026-08-18 11:00', updatedAt: '2027-01-08 10:00'
    },
    {
      id: 'acc_jn_zs', supplierId: 'jinong', buyerId: 'zhangsan', buyerName: '张三', buyerCompany: '河北诚达商贸', displayName: '张三（河北诚达商贸）',
      username: 'zhangsan', phone: '13803110001', realNameTag: '已实名', level: '银牌', discount: 0.95,
      relationStatus: 'ACTIVE', creditEnabled: true, creditLimit: 20000, usedCredit: 10000, paymentTermDays: 15,
      manualFrozen: false, overdueFrozen: true, category: '农副产品 / 米面粮油', developer: '孙经理', applyTime: '2026-09-25 10:10', updatedAt: '2026-12-21 00:05'
    }
  ];

  const BUYERS = {
    zhangsan: { id: 'zhangsan', name: '张三', company: '河北诚达商贸', displayName: '张三（河北诚达商贸）', short: '张三', phone: '13803110001' },
    lisi: { id: 'lisi', name: '李四', company: '李四商贸有限公司', displayName: '李四商贸有限公司', short: '李四', phone: '13903110002' }
  };

  const SKUS = {
    'SKU-YT-001': { skuId: 'SKU-YT-001', supplierId: 'yutai', name: '冀泰甄选·年货坚果礼盒（金装）', spec: '1.5kg/盒（坚果+果干 8 袋装）', originPrice: 11000, unitPrice: 9900, stock: 500, type: '现货采购', thumb: 'thumb-gift', thumbChar: '礼' },
    'SKU-YT-002': { skuId: 'SKU-YT-002', supplierId: 'yutai', name: '冀泰甄选·有机红枣礼盒', spec: '2kg/盒（特级灰枣）', originPrice: 7600, unitPrice: 6800, stock: 260, type: '现货采购', thumb: 'thumb-nut', thumbChar: '枣' },
    'SKU-HX-001': { skuId: 'SKU-HX-001', supplierId: 'huaxin', name: '华信·环保防水砂浆 20kg/袋', spec: '聚合物防水砂浆 / 灰色', originPrice: 230, unitPrice: 200, stock: 1200, type: '现货采购', thumb: 'thumb-mortar', thumbChar: '砂' },
    'SKU-JN-001': { skuId: 'SKU-JN-001', supplierId: 'jinong', name: '冀农·一级压榨花生油 5L', spec: '物理压榨 / 浓香型', originPrice: 2200, unitPrice: 2000, stock: 300, type: '现货采购', thumb: 'thumb-grain', thumbChar: '油' }
  };

  const CART_STORES = [
    {
      supplierId: 'yutai', freight: 100,
      items: [
        { id: 'cart-yt-1', skuId: 'SKU-YT-001', qty: 1, checked: true },
        { id: 'cart-yt-2', skuId: 'SKU-YT-002', qty: 1, checked: false }
      ]
    },
    {
      supplierId: 'huaxin', freight: 100,
      items: [{ id: 'cart-hx-1', skuId: 'SKU-HX-001', qty: 40, checked: true }]
    },
    {
      supplierId: 'jinong', freight: 100,
      items: [{ id: 'cart-jn-1', skuId: 'SKU-JN-001', qty: 5, checked: true }]
    }
  ];

  const ADDRESSES = {
    zhangsan: [
      { id: 'addr-zs-1', name: '张三', phone: '13803110001', region: '河北省 石家庄市 长安区', detail: '中山东路 188 号 河北诚达商贸有限公司 仓储配送中心', default: true },
      { id: 'addr-zs-2', name: '张三', phone: '13803110001', region: '河北省 保定市 莲池区', detail: '七一东路 66 号 诚达商贸保定分仓', default: false }
    ],
    lisi: [
      { id: 'addr-ls-1', name: '李四', phone: '13903110002', region: '河北省 石家庄市 桥西区', detail: '槐安西路 260 号 李四商贸有限公司 收货仓', default: true }
    ]
  };

  const RECEIVERS = {
    zhangsan: { name: '张三', phone: '13803110001', address: '河北省 石家庄市 长安区 中山东路 188 号 河北诚达商贸有限公司 仓储配送中心' },
    lisi: { name: '李四', phone: '13903110002', address: '河北省 石家庄市 桥西区 槐安西路 260 号 李四商贸有限公司 收货仓' }
  };

  function creditOrder(o) {
    return Object.assign({
      payType: 'CREDIT', currency: 'CNY', priceTerm: '—', paymentTerm: '信用下单',
      goodsAmount: 0, freightAmount: 0, totalAmount: 0, discountAmount: 0,
      paymentTermDaysSnapshot: 30, commissionRateSnapshot: 5, commissionAmountSnapshot: 0,
      goods: [], orderTime: '', shippedAt: null, autoConfirmDeadline: null, confirmedAt: null, afterSaleDeadline: null,
      autoConfirmFrozenByCS: false, arBillNo: null, creditReleased: 0, cancelReason: '', cancelTime: null,
      logistics: null, preConfirmAfterSaleCount: 0, autoConfirmDelayCount: 0, oldTt: null
    }, o);
  }

  const ORDERS = [
    creditOrder({
      orderNo: 'ORD20261220001', supplierId: 'yutai', buyerId: 'zhangsan', status: 'WAIT_SHIP',
      goodsAmount: 9900, freightAmount: 100, totalAmount: 10000, paymentTermDaysSnapshot: 30, commissionRateSnapshot: 5, commissionAmountSnapshot: 495,
      goods: [{ skuId: 'SKU-YT-001', name: '冀泰甄选·年货坚果礼盒（金装）', spec: '1.5kg/盒（坚果+果干 8 袋装）', originPrice: 11000, unitPrice: 9900, qty: 1, payAmount: 9900, preConfirmRefundAmount: 0, thumb: 'thumb-gift', thumbChar: '礼' }],
      receiver: RECEIVERS.zhangsan, orderTime: '2026-12-20 10:15', logistics: null
    }),
    creditOrder({
      orderNo: 'ORD20261210002', supplierId: 'yutai', buyerId: 'zhangsan', status: 'WAIT_RECEIVE',
      goodsAmount: 9900, freightAmount: 100, totalAmount: 10000, paymentTermDaysSnapshot: 30, commissionRateSnapshot: 5, commissionAmountSnapshot: 495,
      goods: [{ skuId: 'SKU-YT-002', name: '冀泰甄选·有机红枣礼盒', spec: '2kg/盒（特级灰枣）', originPrice: 11000, unitPrice: 9900, qty: 1, payAmount: 9900, preConfirmRefundAmount: 0, thumb: 'thumb-nut', thumbChar: '枣' }],
      receiver: RECEIVERS.zhangsan, orderTime: '2027-01-30 09:20', shippedAt: '2027-02-02 11:00', autoConfirmDeadline: '2027-02-17 11:00',
      logistics: { company: '顺丰速运', trackingNo: 'SF1380013800012' }, preConfirmAfterSaleCount: 1
    }),
    creditOrder({
      orderNo: 'ORD20261210003', supplierId: 'yutai', buyerId: 'zhangsan', status: 'COMPLETED',
      goodsAmount: 10000, freightAmount: 0, totalAmount: 10000, paymentTermDaysSnapshot: 60, commissionRateSnapshot: 5, commissionAmountSnapshot: 500,
      goods: [{ skuId: 'SKU-YT-001', name: '冀泰甄选·企业年货定制礼箱', spec: '2.0kg/箱（企业团购定制款）', originPrice: 11100, unitPrice: 10000, qty: 1, payAmount: 10000, preConfirmRefundAmount: 0, thumb: 'thumb-gift', thumbChar: '年' }],
      receiver: RECEIVERS.zhangsan, orderTime: '2026-12-08 10:00', shippedAt: '2026-12-09 09:00', autoConfirmDeadline: '2026-12-24 09:00',
      confirmedAt: '2026-12-10 09:00', afterSaleDeadline: '2026-12-25 09:00', arBillNo: 'AR202612100001',
      logistics: { company: '顺丰速运', trackingNo: 'SF1380013800023' }
    }),
    creditOrder({
      orderNo: 'ORD20261215004', supplierId: 'yutai', buyerId: 'zhangsan', status: 'COMPLETED',
      goodsAmount: 8000, freightAmount: 0, totalAmount: 8000, paymentTermDaysSnapshot: 60, commissionRateSnapshot: 5, commissionAmountSnapshot: 400,
      goods: [{ skuId: 'SKU-YT-001', name: '冀泰甄选·坚果每日装礼盒（30 包）', spec: '750g/盒（混合坚果）', originPrice: 8900, unitPrice: 8000, qty: 1, payAmount: 8000, preConfirmRefundAmount: 0, thumb: 'thumb-nut', thumbChar: '果' }],
      receiver: RECEIVERS.zhangsan, orderTime: '2026-12-13 11:20', shippedAt: '2026-12-14 09:20', autoConfirmDeadline: '2026-12-29 09:20',
      confirmedAt: '2026-12-15 10:30', afterSaleDeadline: '2026-12-30 10:30', arBillNo: 'AR202612150002',
      logistics: { company: '顺丰速运', trackingNo: 'SF1380013800034' }
    }),
    creditOrder({
      orderNo: 'ORD20261205006', supplierId: 'yutai', buyerId: 'zhangsan', status: 'COMPLETED',
      goodsAmount: 6000, freightAmount: 0, totalAmount: 6000, paymentTermDaysSnapshot: 30, commissionRateSnapshot: 5, commissionAmountSnapshot: 300,
      goods: [{ skuId: 'SKU-YT-002', name: '冀泰甄选·红枣枸杞养生礼盒', spec: '1.2kg/盒（六罐装）', originPrice: 6600, unitPrice: 6000, qty: 1, payAmount: 6000, preConfirmRefundAmount: 0, thumb: 'thumb-red', thumbChar: '养' }],
      receiver: RECEIVERS.zhangsan, orderTime: '2026-12-04 15:00', shippedAt: '2026-12-05 08:00', autoConfirmDeadline: '2026-12-20 08:00',
      confirmedAt: '2026-12-05 16:00', afterSaleDeadline: '2026-12-20 16:00', arBillNo: 'AR202612050004',
      logistics: { company: '京东物流', trackingNo: 'JDVA0020261205001' }
    }),
    creditOrder({
      orderNo: 'ORD20270204009', supplierId: 'yutai', buyerId: 'zhangsan', status: 'COMPLETED',
      goodsAmount: 1900, freightAmount: 100, totalAmount: 2000, paymentTermDaysSnapshot: 30, commissionRateSnapshot: 5, commissionAmountSnapshot: 95,
      goods: [{ skuId: 'SKU-YT-001', name: '冀泰甄选·坚果尝鲜小礼包', spec: '500g/袋（试吃装）', originPrice: 2200, unitPrice: 1900, qty: 1, payAmount: 1900, preConfirmRefundAmount: 0, thumb: 'thumb-nut', thumbChar: '尝' }],
      receiver: RECEIVERS.zhangsan, orderTime: '2027-02-01 16:05', shippedAt: '2027-02-02 09:00', autoConfirmDeadline: '2027-02-17 09:00',
      confirmedAt: '2027-02-04 10:20', afterSaleDeadline: '2027-02-19 10:20', arBillNo: null,
      logistics: { company: '顺丰速运', trackingNo: 'SF1380013800045' }
    }),
    creditOrder({
      orderNo: 'ORD20270128005', supplierId: 'yutai', buyerId: 'lisi', status: 'WAIT_SHIP',
      goodsAmount: 9900, freightAmount: 100, totalAmount: 10000, paymentTermDaysSnapshot: 15, commissionRateSnapshot: 5, commissionAmountSnapshot: 495,
      goods: [{ skuId: 'SKU-YT-001', name: '冀泰甄选·年货坚果礼盒（金装）', spec: '1.5kg/盒（坚果+果干 8 袋装）', originPrice: 11000, unitPrice: 9900, qty: 1, payAmount: 9900, preConfirmRefundAmount: 0, thumb: 'thumb-gift', thumbChar: '礼' }],
      receiver: RECEIVERS.lisi, orderTime: '2027-01-28 13:20'
    }),
    creditOrder({
      orderNo: 'ORD20270130006', supplierId: 'yutai', buyerId: 'lisi', status: 'WAIT_RECEIVE',
      goodsAmount: 9900, freightAmount: 100, totalAmount: 10000, paymentTermDaysSnapshot: 15, commissionRateSnapshot: 5, commissionAmountSnapshot: 495,
      goods: [{ skuId: 'SKU-YT-001', name: '冀泰甄选·坚果年货礼盒（银装）', spec: '1.2kg/盒（六袋装）', originPrice: 11000, unitPrice: 9900, qty: 1, payAmount: 9900, preConfirmRefundAmount: 0, thumb: 'thumb-gift', thumbChar: '银' }],
      receiver: RECEIVERS.lisi, orderTime: '2027-01-30 14:10', shippedAt: '2027-02-02 09:40', autoConfirmDeadline: '2027-02-17 09:40',
      logistics: { company: '中通快递', trackingNo: 'ZTO7788990011' }
    }),
    creditOrder({
      orderNo: 'ORD20261205002', supplierId: 'yutai', buyerId: 'lisi', status: 'COMPLETED',
      goodsAmount: 8000, freightAmount: 0, totalAmount: 8000, paymentTermDaysSnapshot: 30, commissionRateSnapshot: 5, commissionAmountSnapshot: 400,
      goods: [{ skuId: 'SKU-YT-001', name: '冀泰甄选·企业福利坚果礼箱', spec: '2.5kg/箱（团购福利款）', originPrice: 8900, unitPrice: 8000, qty: 1, payAmount: 8000, preConfirmRefundAmount: 0, thumb: 'thumb-gift', thumbChar: '福' }],
      receiver: RECEIVERS.lisi, orderTime: '2027-01-22 10:00', shippedAt: '2027-01-23 09:00', autoConfirmDeadline: '2027-02-07 09:00',
      confirmedAt: '2027-01-25 11:00', afterSaleDeadline: '2027-02-09 11:00', arBillNo: 'AR202612050002',
      logistics: { company: '顺丰速运', trackingNo: 'SF1380013800099' }
    }),
    {
      orderNo: 'ORD20261218001T', supplierId: 'yutai', buyerId: 'zhangsan', status: 'WAIT_PAY', payType: 'TT', currency: 'USD', priceTerm: 'FOB', paymentTerm: '100% T/T预付',
      goodsAmount: 200, freightAmount: 0, totalAmount: 200, discountAmount: 0, paymentTermDaysSnapshot: 0, commissionRateSnapshot: 0, commissionAmountSnapshot: 0,
      goods: [{ skuId: '', name: '测试商品（外贸·美元）', spec: 'FOB 天津港 / 订单贸易商品', originPrice: 0, unitPrice: 100, qty: 2, payAmount: 200, preConfirmRefundAmount: 0, thumb: 'thumb-export', thumbChar: '出' }],
      receiver: RECEIVERS.zhangsan, orderTime: '2026-12-18 11:20', shippedAt: null, autoConfirmDeadline: null, confirmedAt: null, afterSaleDeadline: null,
      autoConfirmFrozenByCS: false, arBillNo: null, creditReleased: 0, cancelReason: '', cancelTime: null, logistics: null, preConfirmAfterSaleCount: 0, autoConfirmDelayCount: 0,
      oldTt: { voucherNo: 'TTV20261218001', voucherStatus: 'PENDING_AUDIT', paidAmount: 0, submitTime: '2026-12-18 14:10' }
    },
    {
      orderNo: 'ORD20261215002T', supplierId: 'yutai', buyerId: 'zhangsan', status: 'COMPLETED', payType: 'TT', currency: 'USD', priceTerm: 'FOB', paymentTerm: '100% T/T预付',
      goodsAmount: 100000, freightAmount: 0, totalAmount: 100000, discountAmount: 0, paymentTermDaysSnapshot: 0, commissionRateSnapshot: 0, commissionAmountSnapshot: 0,
      goods: [{ skuId: '', name: '测试商品（外贸·美元）', spec: 'FOB / 订单贸易商品', originPrice: 0, unitPrice: 100000, qty: 1, payAmount: 100000, preConfirmRefundAmount: 0, thumb: 'thumb-export', thumbChar: '出' }],
      receiver: RECEIVERS.zhangsan, orderTime: '2026-12-15 09:35', shippedAt: null, autoConfirmDeadline: null, confirmedAt: '2026-12-28 10:00', afterSaleDeadline: null,
      autoConfirmFrozenByCS: false, arBillNo: null, creditReleased: 0, cancelReason: '', cancelTime: null, logistics: null, preConfirmAfterSaleCount: 0, autoConfirmDelayCount: 0,
      oldTt: { voucherNo: 'TTV20261215002', voucherStatus: 'APPROVED', paidAmount: 100000, submitTime: '2026-12-16 10:20' }
    }
  ];

  function bill(o) {
    return Object.assign({
      billStatus: 'UNPAID', isOverdue: false, refundDeductAmount: 0, paidAmount: 0, overflowAmount: 0,
      syncStatus: 'SUCCESS', refundCreditReleaseStatus: null, refundRecords: [], creditReleaseAmount: 0, records: []
    }, o);
  }

  const BILLS = [
    bill({ billNo: 'AR202612100001', supplierId: 'yutai', buyerId: 'zhangsan', orderNo: 'ORD20261210003', originBillAmount: 10000, confirmedAt: '2026-12-10 09:00', paymentTermDays: 60, dueDate: '2027-02-08', snapshotAccountNo: '62220204020012348821' }),
    bill({ billNo: 'AR202612150002', supplierId: 'yutai', buyerId: 'zhangsan', orderNo: 'ORD20261215004', originBillAmount: 8000, confirmedAt: '2026-12-15 10:30', paymentTermDays: 60, dueDate: '2027-02-13', snapshotAccountNo: '62220204020012348821' }),
    bill({
      billNo: 'AR202612050004', supplierId: 'yutai', buyerId: 'zhangsan', orderNo: 'ORD20261205006', originBillAmount: 6000, refundDeductAmount: 4000, paidAmount: 6000, overflowAmount: 4000,
      confirmedAt: '2026-12-05 16:00', paymentTermDays: 30, dueDate: '2027-01-04', billStatus: 'PAID', snapshotAccountNo: '62220204020012348821',
      refundCreditReleaseStatus: 'SYNC_SUCCESS', refundRecords: [
        { refundNo: 'RFD202612200001', refundAmount: 4000, refundType: 'RETURN_REFUND', finishTime: '2026-12-20 15:30', creditReleaseAmount: 0, overflowDelta: 4000, note: '账单已全额核销，退款全部计入溢收待退；溢收不释放信用额度' }
      ],
      records: [
        { verifyNo: 'REC202612180001', verifySource: 'BUYER_VOUCHER_AUDIT', voucherNo: 'VCH202612180001', amount: 6000, receiveDate: '2026-12-18', bankRefNo: 'ICBC2026121800007777', syncStatus: 'SYNC_SUCCESS', operator: '河北誉泰食品有限公司（财务 王会计）', remark: '审核通过买家还款回单，全额核销', createdAt: '2026-12-18 15:20' }
      ]
    }),
    bill({ billNo: 'AR202611250001', supplierId: 'yutai', buyerId: 'lisi', orderNo: 'ORD20261110001', originBillAmount: 10000, confirmedAt: '2026-11-10 10:00', paymentTermDays: 15, dueDate: '2026-11-25', isOverdue: true, snapshotAccountNo: '62220204020012346600' }),
    bill({
      billNo: 'AR202612050002', supplierId: 'yutai', buyerId: 'lisi', orderNo: 'ORD20261205002', originBillAmount: 8000, paidAmount: 5000,
      confirmedAt: '2027-01-25 11:00', paymentTermDays: 30, dueDate: '2027-02-24', billStatus: 'PARTIALLY_PAID', snapshotAccountNo: '62220204020012348821', syncStatus: 'SYNC_FAILED',
      records: [
        { verifyNo: 'REC202702020001', verifySource: 'BUYER_VOUCHER_AUDIT', voucherNo: 'VCH202702010001', amount: 5000, receiveDate: '2027-02-02', bankRefNo: 'ICBC2027020100112233', syncStatus: 'SYNC_FAILED', operator: '河北誉泰食品有限公司（财务 王会计）', remark: '审核买家还款回单，分次核销 ¥5,000.00；释放信用额度同步超时，待重推', createdAt: '2027-02-02 10:15' }
      ]
    }),
    bill({ billNo: 'AR202701220004', supplierId: 'yutai', buyerId: 'lisi', orderNo: 'ORD20270122004', originBillAmount: 22000, confirmedAt: '2027-01-22 14:00', paymentTermDays: 30, dueDate: '2027-02-21', snapshotAccountNo: '62220204020012348821' }),
    bill({ billNo: 'AR202701080001', supplierId: 'huaxin', buyerId: 'zhangsan', orderNo: 'ORD20270108001', originBillAmount: 8000, confirmedAt: '2027-01-08 10:00', paymentTermDays: 30, dueDate: '2027-02-07', snapshotAccountNo: '13000161008050001234' }),
    bill({ billNo: 'AR202612200009', supplierId: 'jinong', buyerId: 'zhangsan', orderNo: 'ORD20261205009', originBillAmount: 10000, confirmedAt: '2026-12-05 09:00', paymentTermDays: 15, dueDate: '2026-12-20', isOverdue: true, snapshotAccountNo: '6228480012345678901' })
  ];

  const REFUNDS = [
    {
      refundNo: 'RFD202702020001', orderNo: 'ORD20261210002', supplierId: 'yutai', buyerId: 'zhangsan', stage: 'PRE_CONFIRM', refundType: 'REFUND_ONLY',
      lines: [{ lineIndex: 0, goodsName: '冀泰甄选·有机红枣礼盒', spec: '2kg/盒（特级灰枣）', payAmount: 9900, refundLineAmount: 2000 }],
      goodsRefundAmount: 2000, freightRefundAmount: 0, refundTotalAmount: 2000,
      reason: '礼盒外包装运输破损，与供应商协商后退回 2 盒，申请仅退款 ¥2,000.00。', evidenceCount: 2, status: 'PENDING_AUDIT',
      applyTime: '2027-02-04 14:20', auditTime: null, auditRemark: '', creditReleaseAmount: 0, overflowDelta: 0
    },
    {
      refundNo: 'RFD202612200001', orderNo: 'ORD20261205006', supplierId: 'yutai', buyerId: 'zhangsan', stage: 'POST_CONFIRM', refundType: 'RETURN_REFUND',
      lines: [{ lineIndex: 0, goodsName: '冀泰甄选·红枣枸杞养生礼盒', spec: '1.2kg/盒（六罐装）', payAmount: 6000, refundLineAmount: 4000 }],
      goodsRefundAmount: 4000, freightRefundAmount: 0, refundTotalAmount: 4000,
      reason: '部分商品临期，协商退货退款 ¥4,000.00。', evidenceCount: 3, status: 'APPROVED',
      applyTime: '2026-12-20 10:00', auditTime: '2026-12-20 15:30', auditRemark: '同意退货退款，货物已线下验收；因账单已全额核销，溢收 ¥4,000.00 由供应商线下对公退还买家。', creditReleaseAmount: 0, overflowDelta: 4000
    }
  ];

  const VOUCHERS = [
    {
      voucherNo: 'VCH202702030001', supplierId: 'yutai', buyerId: 'zhangsan', voucherAmount: 15000, verifiedTotalAmount: null,
      bankRefNo: 'ICBC2027020300123456', payDate: '2027-02-03', images: 2, auditStatus: 'PENDING_AUDIT', rejectReason: '', diffReason: '',
      submitTime: '2027-02-03 16:40', auditTime: null, receiveDate: null,
      allocations: [{ billNo: 'AR202612100001', applyAmount: 10000, verifiedAmount: null }, { billNo: 'AR202612150002', applyAmount: 5000, verifiedAmount: null }]
    },
    {
      voucherNo: 'VCH202702040002', supplierId: 'yutai', buyerId: 'lisi', voucherAmount: 13000, verifiedTotalAmount: null,
      bankRefNo: 'ICBC2027020400987654', payDate: '2027-02-04', images: 2, auditStatus: 'PENDING_AUDIT', rejectReason: '', diffReason: '',
      submitTime: '2027-02-04 10:25', auditTime: null, receiveDate: null,
      allocations: [{ billNo: 'AR202611250001', applyAmount: 10000, verifiedAmount: null }, { billNo: 'AR202612050002', applyAmount: 3000, verifiedAmount: null }]
    },
    {
      voucherNo: 'VCH202702010001', supplierId: 'yutai', buyerId: 'lisi', voucherAmount: 5000, verifiedTotalAmount: 5000,
      bankRefNo: 'ICBC2027020100112233', payDate: '2027-02-01', images: 1, auditStatus: 'APPROVED', rejectReason: '', diffReason: '',
      submitTime: '2027-02-01 16:20', auditTime: '2027-02-02 10:15', receiveDate: '2027-02-02',
      allocations: [{ billNo: 'AR202612050002', applyAmount: 5000, verifiedAmount: 5000 }]
    },
    {
      voucherNo: 'VCH202612180001', supplierId: 'yutai', buyerId: 'zhangsan', voucherAmount: 6000, verifiedTotalAmount: 6000,
      bankRefNo: 'ICBC2026121800007777', payDate: '2026-12-18', images: 1, auditStatus: 'APPROVED', rejectReason: '', diffReason: '',
      submitTime: '2026-12-18 11:10', auditTime: '2026-12-18 15:20', receiveDate: '2026-12-18',
      allocations: [{ billNo: 'AR202612050004', applyAmount: 6000, verifiedAmount: 6000 }]
    },
    {
      voucherNo: 'VCH202701180001', supplierId: 'yutai', buyerId: 'zhangsan', voucherAmount: 10000, verifiedTotalAmount: 0,
      bankRefNo: 'ICBC2027011800009999', payDate: '2027-01-18', images: 1, auditStatus: 'REJECTED', rejectReason: '银行流水未查到该笔入账，请核对回单后重新上传', diffReason: '',
      submitTime: '2027-01-18 11:05', auditTime: '2027-01-18 16:40', receiveDate: null,
      allocations: [{ billNo: 'AR202612100001', applyAmount: 10000, verifiedAmount: 0 }]
    }
  ];

  // carryOverAmount 统一按非正数存储（如 -300 表示上月负数结转抵扣 300 元）；refundDeductTotal 为退佣冲减额（正数）
  const COMMISSION_BILLS = [
    {
      commissionBillNo: 'COM202612000001', supplierId: 'yutai', billingMonth: '2026-12', chargeTotal: 1200, refundDeductTotal: 200, carryOverAmount: 0,
      rawNetAmount: 1000, payableAmount: 1000, paidAmount: 0, unpaidAmount: 1000, issueDate: '2027-01-01', dueDate: '2027-01-15',
      billStatus: 'UNPAID', isOverdue: true, extendDeadline: null, records: []
    },
    {
      commissionBillNo: 'COM202701000002', supplierId: 'yutai', billingMonth: '2027-01', chargeTotal: 200, refundDeductTotal: 500, carryOverAmount: 0,
      rawNetAmount: -300, payableAmount: 0, paidAmount: 0, unpaidAmount: 0, issueDate: '2027-02-01', dueDate: '2027-02-15',
      billStatus: 'NO_PAYMENT_NEEDED', isOverdue: false, extendDeadline: null, carryToNextMonth: 300, records: []
    },
    {
      commissionBillNo: 'COM202701000003', supplierId: 'huaxin', billingMonth: '2027-01', chargeTotal: 600, refundDeductTotal: 150, carryOverAmount: 0,
      rawNetAmount: 450, payableAmount: 450, paidAmount: 0, unpaidAmount: 450, issueDate: '2027-02-01', dueDate: '2027-02-15',
      billStatus: 'UNPAID', isOverdue: false, extendDeadline: null, records: []
    }
  ];

  // sourceLineId 统一采用 L-0001 / L-0002 … 格式（与 App.orderLineId 对齐），确保退佣上限与订单详情按行隔离
  const COMMISSION_DETAILS = [
    { detailNo: 'CDT202612100001', supplierId: 'yutai', billingMonth: '2026-12', itemType: 'CHARGE', sourceDocNo: 'ORD20261210003', sourceLineId: 'L-0001', orderNo: 'ORD20261210003', baseAmount: 10000, commissionRate: 5, commissionAmount: 500, billBindStatus: 'BILLED', commissionBillNo: 'COM202612000001', createdAt: '2026-12-10 09:00', desc: '冀泰甄选·企业年货定制礼箱 ×1' },
    { detailNo: 'CDT202612150002', supplierId: 'yutai', billingMonth: '2026-12', itemType: 'CHARGE', sourceDocNo: 'ORD20261215004', sourceLineId: 'L-0001', orderNo: 'ORD20261215004', baseAmount: 8000, commissionRate: 5, commissionAmount: 400, billBindStatus: 'BILLED', commissionBillNo: 'COM202612000001', createdAt: '2026-12-15 10:30', desc: '冀泰甄选·坚果每日装礼盒 ×1' },
    { detailNo: 'CDT202612050003', supplierId: 'yutai', billingMonth: '2026-12', itemType: 'CHARGE', sourceDocNo: 'ORD20261205006', sourceLineId: 'L-0001', orderNo: 'ORD20261205006', baseAmount: 6000, commissionRate: 5, commissionAmount: 300, billBindStatus: 'BILLED', commissionBillNo: 'COM202612000001', createdAt: '2026-12-05 16:00', desc: '冀泰甄选·红枣枸杞养生礼盒 ×1' },
    { detailNo: 'CDT202612200004', supplierId: 'yutai', billingMonth: '2026-12', itemType: 'REFUND_DEDUCT', sourceDocNo: 'RFD202612200001', sourceLineId: 'L-0001', orderNo: 'ORD20261205006', baseAmount: 4000, commissionRate: 5, commissionAmount: -200, billBindStatus: 'BILLED', commissionBillNo: 'COM202612000001', createdAt: '2026-12-20 15:30', desc: '售后退货冲减（行商品退款额 ¥4,000.00 × 5%，运费不冲佣）' },
    { detailNo: 'CDT202701050005', supplierId: 'yutai', billingMonth: '2027-01', itemType: 'CHARGE', sourceDocNo: 'ORD20270105007', sourceLineId: 'L-0001', orderNo: 'ORD20270105007', baseAmount: 4000, commissionRate: 5, commissionAmount: 200, billBindStatus: 'BILLED', commissionBillNo: 'COM202701000002', createdAt: '2027-01-05 11:00', desc: '冀泰甄选·坚果尝鲜礼包 ×2' },
    { detailNo: 'CDT202701100006', supplierId: 'yutai', billingMonth: '2027-01', itemType: 'REFUND_DEDUCT', sourceDocNo: 'RFD202701100001', sourceLineId: 'L-0001', orderNo: 'ORD20261228010', baseAmount: 10000, commissionRate: 5, commissionAmount: -500, billBindStatus: 'BILLED', commissionBillNo: 'COM202701000002', createdAt: '2027-01-10 14:20', desc: '跨月售后退货冲减（负数自动归入当前未出账月 2027-01）' },
    { detailNo: 'CDT202702010007', supplierId: 'yutai', billingMonth: '2027-02', itemType: 'CARRY_OVER', sourceDocNo: 'COM202701000002', sourceLineId: '0', orderNo: '', baseAmount: null, commissionRate: null, commissionAmount: -300, billBindStatus: 'UNBILLED', commissionBillNo: '', createdAt: '2027-02-01 02:00', desc: '2027-01 月结账单净额 -¥300.00 自动结转下月抵扣' },
    { detailNo: 'CDT202701100008', supplierId: 'huaxin', billingMonth: '2027-01', itemType: 'CHARGE', sourceDocNo: 'ORD20270110011', sourceLineId: 'L-0001', orderNo: 'ORD20270110011', baseAmount: 20000, commissionRate: 3, commissionAmount: 600, billBindStatus: 'BILLED', commissionBillNo: 'COM202701000003', createdAt: '2027-01-10 10:00', desc: '华信·环保防水砂浆 ×100 袋' },
    { detailNo: 'CDT202701180009', supplierId: 'huaxin', billingMonth: '2027-01', itemType: 'REFUND_DEDUCT', sourceDocNo: 'RFD202701180001', sourceLineId: 'L-0001', orderNo: 'ORD20270110011', baseAmount: 5000, commissionRate: 3, commissionAmount: -150, billBindStatus: 'BILLED', commissionBillNo: 'COM202701000003', createdAt: '2027-01-18 14:00', desc: '部分退货冲减（行商品退款额 ¥5,000.00 × 3%）' }
  ];

  const COMMISSION_VOUCHERS = [
    {
      voucherNo: 'CVCH202702030001', supplierId: 'yutai', voucherAmount: 1000, verifiedTotalAmount: null, bankRefNo: 'ICBC2027020300887766',
      payDate: '2027-02-03', images: 2, auditStatus: 'PENDING_AUDIT', rejectReason: '', diffReason: '', submitTime: '2027-02-03 17:05',
      auditTime: null, receiveDate: null, allocations: [{ commissionBillNo: 'COM202612000001', applyAmount: 1000, verifiedAmount: null }]
    },
    {
      voucherNo: 'CVCH202702040003', supplierId: 'huaxin', voucherAmount: 450, verifiedTotalAmount: null, bankRefNo: 'CCB2027020400776655',
      payDate: '2027-02-04', images: 1, auditStatus: 'PENDING_AUDIT', rejectReason: '', diffReason: '', submitTime: '2027-02-04 09:40',
      auditTime: null, receiveDate: null, allocations: [{ commissionBillNo: 'COM202701000003', applyAmount: 450, verifiedAmount: null }]
    },
    {
      voucherNo: 'CVCH202701140001', supplierId: 'yutai', voucherAmount: 1000, verifiedTotalAmount: 0, bankRefNo: 'ICBC2027011400112233',
      payDate: '2027-01-14', images: 1, auditStatus: 'REJECTED', rejectReason: '回单金额与申报金额不一致且未填写差异说明，请核对后重新上传', diffReason: '', submitTime: '2027-01-14 15:20',
      auditTime: '2027-01-14 17:05', receiveDate: null, allocations: [{ commissionBillNo: 'COM202612000001', applyAmount: 1000, verifiedAmount: 0 }]
    }
  ];

  const LEDGERS = {
    acc_yt_zs: [
      { ledgerNo: 'CRD202612050001', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20261205006', relatedBillNo: '', beforeUsed: 0, changeAmount: 6000, afterUsed: 6000, operator: '系统', createdAt: '2026-12-05 16:00' },
      { ledgerNo: 'CRD202612180002', bizType: 'REPAY_VERIFY_RELEASE', sourceDocNo: 'REC202612180001', relatedBillNo: 'AR202612050004', beforeUsed: 6000, changeAmount: -6000, afterUsed: 0, operator: '系统（财务核销联动）', createdAt: '2026-12-18 15:20' },
      { ledgerNo: 'CRD202612100003', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20261210003', relatedBillNo: '', beforeUsed: 0, changeAmount: 10000, afterUsed: 10000, operator: '系统', createdAt: '2026-12-10 09:10' },
      { ledgerNo: 'CRD202612150004', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20261215004', relatedBillNo: '', beforeUsed: 10000, changeAmount: 8000, afterUsed: 18000, operator: '系统', createdAt: '2026-12-15 10:40' },
      { ledgerNo: 'CRD202612200005', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20261220001', relatedBillNo: '', beforeUsed: 18000, changeAmount: 10000, afterUsed: 28000, operator: '系统', createdAt: '2026-12-20 10:15' },
      { ledgerNo: 'CRD202701300006', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20261210002', relatedBillNo: '', beforeUsed: 28000, changeAmount: 10000, afterUsed: 38000, operator: '系统', createdAt: '2027-01-30 09:20' },
      { ledgerNo: 'CRD202702010007', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20270204009', relatedBillNo: '', beforeUsed: 38000, changeAmount: 2000, afterUsed: 40000, operator: '系统', createdAt: '2027-02-01 16:05' }
    ],
    acc_yt_ls: [
      { ledgerNo: 'CRD202611100001', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20261110001', relatedBillNo: '', beforeUsed: 0, changeAmount: 10000, afterUsed: 10000, operator: '系统', createdAt: '2026-11-10 10:00' },
      { ledgerNo: 'CRD202612050002', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20261205002', relatedBillNo: '', beforeUsed: 10000, changeAmount: 8000, afterUsed: 18000, operator: '系统', createdAt: '2027-01-22 10:00' },
      { ledgerNo: 'CRD202701220003', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20270122004', relatedBillNo: '', beforeUsed: 18000, changeAmount: 22000, afterUsed: 40000, operator: '系统', createdAt: '2027-01-22 14:00' },
      { ledgerNo: 'CRD202701280004', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20270128005', relatedBillNo: '', beforeUsed: 40000, changeAmount: 10000, afterUsed: 50000, operator: '系统', createdAt: '2027-01-28 13:20' },
      { ledgerNo: 'CRD202701300005', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20270130006', relatedBillNo: '', beforeUsed: 50000, changeAmount: 10000, afterUsed: 60000, operator: '系统', createdAt: '2027-01-30 14:10' }
    ],
    acc_hx_zs: [
      { ledgerNo: 'CRD202701080001', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20270108001', relatedBillNo: '', beforeUsed: 0, changeAmount: 8000, afterUsed: 8000, operator: '系统', createdAt: '2027-01-08 10:00' }
    ],
    acc_jn_zs: [
      { ledgerNo: 'CRD202612050001', bizType: 'ORDER_OCCUPY', sourceDocNo: 'ORD20261205009', relatedBillNo: '', beforeUsed: 0, changeAmount: 10000, afterUsed: 10000, operator: '系统', createdAt: '2026-12-05 09:00' }
    ],
    acc_yt_ww: []
  };

  const CHANGE_LOGS = {
    acc_yt_zs: [
      { logNo: 'CHG202612050002', changeType: 'LIMIT_ADJUST', beforeSnapshot: 'creditLimit: ¥80,000.00', afterSnapshot: 'creditLimit: ¥100,000.00', remark: '年终备货旺季，临时上调授信 20,000 元', operator: '河北誉泰食品有限公司（主账号）', createdAt: '2026-12-05 14:10' },
      { logNo: 'CHG202612010001', changeType: 'ENABLE', beforeSnapshot: 'creditEnabled: false；creditLimit: ¥0.00；paymentTermDays: 30', afterSnapshot: 'creditEnabled: true；creditLimit: ¥80,000.00；paymentTermDays: 30', remark: '首次开通信用授信，已线下收取保证金 ¥20,000.00', operator: '河北誉泰食品有限公司（主账号）', createdAt: '2026-12-01 09:30' }
    ],
    acc_yt_ls: [
      { logNo: 'CHG202610080001', changeType: 'ENABLE', beforeSnapshot: 'creditEnabled: false；creditLimit: ¥0.00；paymentTermDays: 30', afterSnapshot: 'creditEnabled: true；creditLimit: ¥30,000.00；paymentTermDays: 15', remark: '李四商贸长期合作，首批授信 ¥30,000.00，账期 15 天', operator: '河北誉泰食品有限公司（主账号）', createdAt: '2026-10-08 15:00' }
    ],
    acc_yt_ww: [],
    acc_hx_zs: [
      { logNo: 'CHG202608180001', changeType: 'ENABLE', beforeSnapshot: 'creditEnabled: false；creditLimit: ¥0.00；paymentTermDays: 30', afterSnapshot: 'creditEnabled: true；creditLimit: ¥50,000.00；paymentTermDays: 30', remark: '华信建材首批授信，用于防水辅材常规备货', operator: '石家庄华信建材有限公司（主账号）', createdAt: '2026-08-18 14:00' }
    ],
    acc_jn_zs: [
      { logNo: 'CHG202609250001', changeType: 'ENABLE', beforeSnapshot: 'creditEnabled: false；creditLimit: ¥0.00；paymentTermDays: 30', afterSnapshot: 'creditEnabled: true；creditLimit: ¥20,000.00；paymentTermDays: 15', remark: '冀农供应链首批授信，账期 15 天', operator: '河北冀农供应链有限公司（主账号）', createdAt: '2026-09-25 14:30' }
    ]
  };

  const WALLET = {
    withdrawable: 12500.00,
    pendingSettle: 3200.00,
    incomeRows: [
      { id: 'YS202702010001', settleTime: '2027-02-01 10:20', sector: '好货', name: '冀泰甄选·年货坚果礼盒分销收益', orderAmount: 10000.00, income: 800.00, status: '已结算', remark: '—' },
      { id: 'YS202702020002', settleTime: '2027-02-02 15:40', sector: '知识', name: '外贸合规与信用证实务课程', orderAmount: 299.00, income: 210.00, status: '已结算', remark: '—' },
      { id: 'YS202702030003', settleTime: '2027-02-03 09:15', sector: '服务', name: '跨境物流报关代办服务', orderAmount: 1200.00, income: 360.00, status: '已结算', remark: '—' },
      { id: 'YS202702040008', settleTime: '2027-02-04 17:00', sector: '好货', name: '冀泰甄选·新春坚果礼盒分销收益', orderAmount: 9000.00, income: 1060.00, status: '待结算', remark: '待订单确认收货后结算' },
      { id: 'YS202702050009', settleTime: '2027-02-05 08:40', sector: '服务', name: '石家庄—天津港专线物流服务', orderAmount: 8000.00, income: 1600.00, status: '待结算', remark: '待结算' },
      { id: 'YS202701260004', settleTime: '2027-01-26 16:05', sector: '好货', name: '冀泰甄选·有机红枣礼盒分销收益', orderAmount: 6800.00, income: 540.00, status: '待结算', remark: '待结算' },
      { id: 'YS202701240005', settleTime: '2027-01-24 11:30', sector: '好货', name: '冀泰甄选·进口坚果礼盒分销收益', orderAmount: 15000.00, income: 1280.00, status: '已结算', remark: '—' },
      { id: 'YS202701180006', settleTime: '2027-01-18 14:10', sector: '服务', name: '年度跨境结汇顾问服务', orderAmount: 28000.00, income: 6850.00, status: '已结算', remark: '—' },
      { id: 'YS202701120007', settleTime: '2027-01-12 09:50', sector: '知识', name: '外贸企业财税合规训练营', orderAmount: 12000.00, income: 3000.00, status: '已结算', remark: '—' }
    ],
    withdrawRecords: [
      { id: 'TX202702040001', applyTime: '2027-02-04 16:30', method: '连连支付', amount: 3000.00, status: '连连打款处理中（在途）', finishTime: '—', remark: '冻结前已提交至连连支付通道，在途打款不受本次冻结影响' },
      { id: 'TX202701280002', applyTime: '2027-01-28 10:05', method: '连连支付', amount: 5000.00, status: '已到账', finishTime: '2027-01-29 14:22', remark: '—' },
      { id: 'TX202701150003', applyTime: '2027-01-15 09:40', method: '连连支付', amount: 2000.00, status: '已到账', finishTime: '2027-01-16 11:05', remark: '—' }
    ]
  };

  const ROLES = [
    { id: 'superadmin', name: '超级管理员', code: 'super_admin', users: 2, count: '全部菜单权限', desc: '拥有平台后台全部菜单与操作权限，含财务结算、月结佣金核销与特批展期。', isSuper: true, canVerify: true, canExtend: true, builtin: true, active: true, newRole: false },
    { id: 'finance_supervisor', name: '财务主管', code: 'finance_supervisor', users: 2, count: '财务结算全部 + 特批展期', desc: '负责平台财务复核与风险处置，可核销佣金回单并执行「解除冻结（特批展期）」。', isSuper: false, canVerify: true, canExtend: true, builtin: false, active: true, newRole: true },
    { id: 'finance', name: '平台财务', code: 'platform_finance', users: 3, count: '月结佣金核销，不含特批展期', desc: '负责平台月结佣金账单查看、回单审核核销、主动登记核销与对公账户配置；不可执行特批展期。', isSuper: false, canVerify: true, canExtend: false, builtin: false, active: true, newRole: true },
    { id: 'operator', name: '运营专员', code: 'operator', users: 5, count: '订单、商品、用户只读与运营', desc: '负责日常运营与基础资料维护，不参与财务核销与风控解冻。', isSuper: false, canVerify: false, canExtend: false, builtin: true, active: true, newRole: false },
    { id: 'service', name: '客服专员', code: 'customer_service', users: 4, count: '订单售后与客服介入', desc: '负责信用订单售后查询与客服介入冻结自动确认收货，不含财务结算权限。', isSuper: false, canVerify: false, canExtend: false, builtin: true, active: true, newRole: false }
  ];

  window.JMT_DATA = {
    TODAY, SUPPLIERS, PLATFORM_BANK, ACCOUNTS, BUYERS, SKUS, CART_STORES, ADDRESSES, RECEIVERS,
    ORDERS, BILLS, REFUNDS, VOUCHERS, COMMISSION_BILLS, COMMISSION_DETAILS, COMMISSION_VOUCHERS,
    LEDGERS, CHANGE_LOGS, WALLET, ROLES
  };
})();
