const { GLOBAL_MACHINES_BASELINE } = require('../data/seeds');

// Generate initial historical seed for Shipment 2025(SLLK)823 from China.xlsx
function getHistoricalChinaShipmentSeed() {
  // Map 26 baseline machines into shipment line items (totaling 472 units)
  const items = GLOBAL_MACHINES_BASELINE.map((m, idx) => {
    const qty = m.initialStock || 0;
    const unitFobUsd = m.usdPrice || 0;
    const totalFobUsd = Math.round(qty * unitFobUsd * 100) / 100;
    // Landed cost budget share per item
    const fobRatio = totalFobUsd / 206316.96;
    const allocatedLandedCostLkr = Math.round(73076096.80 * fobRatio * 100) / 100;

    return {
      id: `CSI-${String(idx + 1).padStart(3, '0')}`,
      sku: m.id,
      brand: m.brand,
      model: m.model,
      name: m.name,
      category: "Industrial Sewing Machines",
      unit: m.unit || "SETS",
      qtyOrdered: qty,
      qtyShipped: qty,
      qtyReceived: qty,
      unitFobUsd: unitFobUsd,
      totalFobUsd: totalFobUsd,
      allocatedLandedCostLkr: allocatedLandedCostLkr,
      globalMachineId: m.id,
      stockIntakeStatus: "received"
    };
  });

  return {
    id: "CS-2025-823",
    shipmentNo: "2025(SLLK)823",
    supplierName: "China Juki Industrial Machinery Export Corp.",
    supplierCountry: "China",
    invoiceNo: "2025(SLLK)823",
    purchaseReference: "PO-JUKI-CN-2025-08",
    shipmentDate: "2026-08-01",
    estimatedArrivalDate: "2026-09-15",
    actualArrivalDate: "2026-09-14",
    origin: "Ningbo / Taizhou Port, China",
    destination: "Colombo Port / Kosgama Central Yard, Sri Lanka",
    shippingCarrier: "Maersk Line (Vessel: MAERSK MC-KINNEY)",
    containerNo: "MSKU-9823410 / 40HC High Cube",
    blNumber: "MAEU-2025-SLLK823",
    status: "received",

    totalUnits: 472,
    fobUsd: 206316.96,
    budgetUsdRate: 330.00,
    budgetCustomsLkr: 4991500.00,
    budgetTotalLiabilityLkr: 73076096.80,

    items: items,

    // Workflow B: 50% / 50% Funding Partners
    partners: [
      {
        partnerId: "PTR-GLOBAL",
        name: "Global Apparel Solutions",
        role: "Joint Funding Partner (Inward Funds Contributor)",
        agreedRatio: 0.50,
        targetLiabilityLkr: 36538048.40,
        notes: "Co-funder responsible for 50% of Total China Liability (LKR 36,538,048.40)"
      },
      {
        partnerId: "PTR-OURCO",
        name: "Our Company (Anujaya Enterprises)",
        role: "Operational Lead & Direct Outflow Execution",
        agreedRatio: 0.50,
        targetLiabilityLkr: 36538048.40,
        notes: "Managing operational import execution, intermediary routing & yard receiving"
      }
    ],

    // Workflow B: Partner Inward Receipts Log (Global Inflow Log)
    partnerReceipts: [],

    // Workflow C: Intermediaries / Overseas Friends
    intermediaries: [
      {
        id: "INT-01",
        name: "Ashen",
        country: "China / Sri Lanka",
        operatingCurrency: "RMB",
        contact: "+86 138-0000-1122",
        notes: "Overseas trading liaison for RMB foreign wire settlements"
      },
      {
        id: "INT-02",
        name: "Friend 2 (Korea / Dubai)",
        country: "Korea / Dubai Route",
        operatingCurrency: "RMB",
        contact: "+82 10-5555-8899",
        notes: "Intermediary channel executing foreign RMB payments into China"
      },
      {
        id: "INT-03",
        name: "Direct Bank TT (Sri Lanka)",
        country: "Sri Lanka to China",
        operatingCurrency: "USD",
        contact: "Bank LC Desk",
        notes: "Official commercial banking channel (Commercial / BOC / Sampath)"
      }
    ],

    // Workflow C: Cash Given to Intermediaries by Us (LKR)
    intermediaryAdvances: [],

    // Workflow D: China Outflow Log (Payments to China Supplier)
    supplierPayments: [],

    // Workflow E: Customs, Tax & Clearing Expenses
    customsExpenses: [],

    goodsReceipts: [
      {
        id: "GR-001",
        receiptDate: "2026-09-14",
        receivedBy: "Kosgama Yard Operations Team",
        warehouseLocation: "Kosgama Central Machinery Fleet Yard Bays 1-6",
        totalUnitsReceived: 472,
        intakeConfirmed: true,
        notes: "Complete shipment 472 units unloaded, inspected, and verified against packing list"
      }
    ],

    auditLogs: [
      {
        id: "LOG-001",
        timestamp: "2026-08-01 10:00:00",
        action: "Shipment Created",
        user: "Consortium Admin",
        details: "Shipment 2025(SLLK)823 initiated with 472 units, FOB $206,316.96"
      },
      {
        id: "LOG-002",
        timestamp: "2026-09-14 16:30:00",
        action: "Physical Goods Received",
        user: "Yard Operations",
        details: "472 units received and synced to Global Machinery Warehouse"
      }
    ],

    isHistorical: true,
    historicalSourceWorkbook: "China.xlsx",
    historicalReviewFlags: [],
    notes: "Historical reference shipment imported from China.xlsx ready for fresh financial settlement entries."
  };
}

function round2(value) {
  return Math.round(((Number(value) || 0) + Number.EPSILON) * 100) / 100;
}

function roundPct(ratio) {
  return Math.round((((Number(ratio) || 0) * 100) + Number.EPSILON) * 100) / 100;
}

function isAnujayaPartnerName(name = '', partnerKey = '') {
  if (String(partnerKey || '').toUpperCase() === 'ANUJAYA') return true;
  const lower = String(name || '').toLowerCase();
  return lower.includes('anujaya') || lower.includes('our company');
}

function calculateItemOwnershipSummary(shipment) {
  const budgetUsdRate = Number(shipment.budgetUsdRate) || 330;
  const items = shipment.items || [];

  let totalSkuCount = items.length;
  let totalUnits = 0;
  let sharedSkuCount = 0;
  let sharedUnits = 0;
  let sharedSupplierCostLkr = 0;
  let sharedEstimatedTaxLkr = 0;

  let globalExclusiveSkuCount = 0;
  let globalExclusiveUnits = 0;
  let globalExclusiveSupplierCostLkr = 0;
  let globalExclusiveEstimatedTaxLkr = 0;

  let totalListedFobUsd = 0;
  let calculatedFobLkr = 0;
  let sourceCostAdjustmentLkr = 0;
  let anujayaPayableShareLkr = 0;
  let globalPayableShareLkr = 0;

  for (const item of items) {
    const qty = Number(item.qtyOrdered) || 0;
    const unitFobUsd = Number(item.unitFobUsd) || 0;
    const itemFobUsd = round2(unitFobUsd * qty);
    const calcBaseLineLkr = round2(unitFobUsd * budgetUsdRate * qty);
    const lkrBaseUnitCost = item.lkrBaseUnitCost !== undefined && item.lkrBaseUnitCost !== null && item.lkrBaseUnitCost > 0
      ? Number(item.lkrBaseUnitCost)
      : round2(unitFobUsd * budgetUsdRate);

    const supplierCostLineLkr = item.totalSupplierCostLkr !== undefined && item.totalSupplierCostLkr !== null && item.totalSupplierCostLkr > 0
      ? round2(item.totalSupplierCostLkr)
      : round2(lkrBaseUnitCost * qty);

    const lineOverrideLkr = item.sourceCostOverrideLkr !== undefined && item.sourceCostOverrideLkr !== null
      ? round2(item.sourceCostOverrideLkr)
      : round2(supplierCostLineLkr - calcBaseLineLkr);

    const taxPerUnitLkr = Number(item.taxPerUnitLkr) || 0;
    const lineTaxLkr = item.totalEstimatedTaxLkr !== undefined && item.totalEstimatedTaxLkr !== null && (item.totalEstimatedTaxLkr > 0 || taxPerUnitLkr === 0)
      ? round2(item.totalEstimatedTaxLkr)
      : round2(taxPerUnitLkr * qty);

    const isExclusive = item.ownershipCategory === 'GLOBAL_EXCLUSIVE';
    const anujayaRatio = isExclusive ? 0 : (item.anujayaCostShare !== undefined && item.anujayaCostShare !== null ? Number(item.anujayaCostShare) : 0.5);
    const globalRatio = isExclusive ? 1 : (item.globalCostShare !== undefined && item.globalCostShare !== null ? Number(item.globalCostShare) : 0.5);

    totalUnits += qty;
    totalListedFobUsd = round2(totalListedFobUsd + itemFobUsd);
    calculatedFobLkr = round2(calculatedFobLkr + calcBaseLineLkr);
    sourceCostAdjustmentLkr = round2(sourceCostAdjustmentLkr + lineOverrideLkr);

    anujayaPayableShareLkr = round2(anujayaPayableShareLkr + (supplierCostLineLkr * anujayaRatio));
    globalPayableShareLkr = round2(globalPayableShareLkr + (supplierCostLineLkr * globalRatio));

    if (isExclusive) {
      globalExclusiveSkuCount += 1;
      globalExclusiveUnits += qty;
      globalExclusiveSupplierCostLkr = round2(globalExclusiveSupplierCostLkr + supplierCostLineLkr);
      globalExclusiveEstimatedTaxLkr = round2(globalExclusiveEstimatedTaxLkr + lineTaxLkr);
    } else {
      sharedSkuCount += 1;
      sharedUnits += qty;
      sharedSupplierCostLkr = round2(sharedSupplierCostLkr + supplierCostLineLkr);
      sharedEstimatedTaxLkr = round2(sharedEstimatedTaxLkr + lineTaxLkr);
    }
  }

  const sharedEstimatedLandedCostLkr = round2(sharedSupplierCostLkr + sharedEstimatedTaxLkr);
  const globalExclusiveEstimatedLandedCostLkr = round2(globalExclusiveSupplierCostLkr + globalExclusiveEstimatedTaxLkr);
  const totalSupplierCostLkr = round2(sharedSupplierCostLkr + globalExclusiveSupplierCostLkr);
  const estimatedTaxTotalLkr = round2(sharedEstimatedTaxLkr + globalExclusiveEstimatedTaxLkr);
  const estimatedLandedCostTotalLkr = round2(totalSupplierCostLkr + estimatedTaxTotalLkr);

  // Historical Reported Snapshot (kept strictly separate from verified new ledger entries)
  const snapshot = shipment.reportedSettlementSnapshot || {};
  const reportedAnujayaPaidLkr = round2(snapshot.anujayaReportedPaidLkr || 0);
  const reportedGlobalPaidLkr = round2(snapshot.globalReportedPaidLkr || 0);
  const reportedTotalPaidLkr = round2(reportedAnujayaPaidLkr + reportedGlobalPaidLkr);

  // Verified Post-Import Transactions (no double counting against snapshot)
  const confirmedPartnerReceipts = (shipment.partnerReceipts || []).filter(r => r.status === 'Confirmed');
  const verifiedNewAnujayaReceiptsLkr = round2(
    confirmedPartnerReceipts
      .filter(r => isAnujayaPartnerName(r.partnerName, r.partnerKey))
      .reduce((sum, r) => sum + (Number(r.amountLkr) || 0), 0)
  );
  const verifiedNewGlobalReceiptsLkr = round2(
    confirmedPartnerReceipts
      .filter(r => !isAnujayaPartnerName(r.partnerName, r.partnerKey))
      .reduce((sum, r) => sum + (Number(r.amountLkr) || 0), 0)
  );
  const verifiedNewPartnerReceiptsTotalLkr = round2(verifiedNewAnujayaReceiptsLkr + verifiedNewGlobalReceiptsLkr);

  const confirmedPayments = (shipment.supplierPayments || []).filter(p => p.status === 'Confirmed');
  const verifiedNewSupplierPaymentsLkr = round2(
    confirmedPayments.reduce((sum, p) => sum + (Number(p.settledLkr) || 0), 0)
  );

  // Partner Paid & Remaining Due
  const anujayaPaidSoFarLkr = round2(reportedAnujayaPaidLkr + verifiedNewAnujayaReceiptsLkr);
  const anujayaRemainingDueLkr = round2(Math.max(0, anujayaPayableShareLkr - anujayaPaidSoFarLkr));
  const anujayaOverpaymentLkr = round2(Math.max(0, anujayaPaidSoFarLkr - anujayaPayableShareLkr));
  const anujayaProgressPct = anujayaPayableShareLkr > 0 ? roundPct(anujayaPaidSoFarLkr / anujayaPayableShareLkr) : 0;

  const globalPaidSoFarLkr = round2(reportedGlobalPaidLkr + verifiedNewGlobalReceiptsLkr);
  const globalRemainingDueLkr = round2(Math.max(0, globalPayableShareLkr - globalPaidSoFarLkr));
  const globalOverpaymentLkr = round2(Math.max(0, globalPaidSoFarLkr - globalPayableShareLkr));
  const globalProgressPct = globalPayableShareLkr > 0 ? roundPct(globalPaidSoFarLkr / globalPayableShareLkr) : 0;

  // Global Appearance Priority Allocation (1. Exclusive first, 2. Shared 50% second, excess tracked as overpayment)
  const globalExclusivePayableLkr = globalExclusiveSupplierCostLkr;
  const globalExclusivePaidLkr = round2(Math.min(globalPaidSoFarLkr, globalExclusivePayableLkr));
  const globalExclusiveRemainingLkr = round2(globalExclusivePayableLkr - globalExclusivePaidLkr);

  const globalSharedPayableLkr = round2(globalPayableShareLkr - globalExclusivePayableLkr);
  const globalSharedPaidLkr = round2(
    Math.min(Math.max(0, globalPaidSoFarLkr - globalExclusivePayableLkr), globalSharedPayableLkr)
  );
  const globalSharedRemainingLkr = round2(globalSharedPayableLkr - globalSharedPaidLkr);

  // Combined Supplier Account Reconciliation
  // Reported historical payments (46,500,749.50) + newly recorded verified supplier wires
  const totalSettledToChinaLkr = round2(reportedTotalPaidLkr + verifiedNewSupplierPaymentsLkr);
  const totalPartnerFundingReceivedLkr = round2(reportedTotalPaidLkr + verifiedNewPartnerReceiptsTotalLkr);
  const remainingSupplierBalanceLkr = round2(Math.max(0, totalSupplierCostLkr - totalSettledToChinaLkr));
  const supplierOverpaymentLkr = round2(Math.max(0, totalSettledToChinaLkr - totalSupplierCostLkr));
  const totalPaymentProgressPct = totalSupplierCostLkr > 0 ? roundPct(totalSettledToChinaLkr / totalSupplierCostLkr) : 0;

  // Foreign currency verified settlements
  const rmbSettledTotal = round2(
    confirmedPayments
      .filter(p => (p.currency || '').toUpperCase() === 'RMB')
      .reduce((sum, p) => sum + (Number(p.foreignAmount) || 0), 0)
  );
  const usdSettledTotal = round2(
    confirmedPayments
      .filter(p => (p.currency || '').toUpperCase() === 'USD')
      .reduce((sum, p) => sum + (Number(p.foreignAmount) || 0), 0)
  );

  // Intermediaries reconciliation (only verified ledger advances & payments)
  const totalIntermediaryCashGiven = round2(
    (shipment.intermediaryAdvances || []).reduce((sum, a) => sum + (Number(a.amountLkr) || 0), 0)
  );
  const totalCustomsPaidByUs = round2(
    (shipment.customsExpenses || [])
      .filter(c => c.status === 'Paid' && (c.paidBy === 'Our Company' || !c.paidBy))
      .reduce((sum, c) => sum + (Number(c.actualLkr || c.estimatedLkr) || 0), 0)
  );
  const ourTotalDirectCashOutlay = round2(totalIntermediaryCashGiven + totalCustomsPaidByUs);

  const intermediariesSummary = (shipment.intermediaries || []).map(inter => {
    const advances = (shipment.intermediaryAdvances || []).filter(
      a => a.intermediaryId === inter.id || (a.intermediaryName && a.intermediaryName.toLowerCase().includes(inter.name.toLowerCase()))
    );
    const totalCashGivenLkr = round2(advances.reduce((sum, a) => sum + (Number(a.amountLkr) || 0), 0));
    const payments = confirmedPayments.filter(
      p => p.intermediaryId === inter.id || (p.intermediaryName && p.intermediaryName.toLowerCase().includes(inter.name.toLowerCase()))
    );
    const totalSettledLkr = round2(payments.reduce((sum, p) => sum + (Number(p.settledLkr) || 0), 0));
    const foreignAmountSettled = round2(payments.reduce((sum, p) => sum + (Number(p.foreignAmount) || 0), 0));
    const netBalanceLkr = round2(totalCashGivenLkr - totalSettledLkr);

    let status = "Balanced";
    let actionInstruction = "Account is balanced and reconciled.";
    if (netBalanceLkr < -0.01) {
      status = "We Owe Intermediary";
      actionInstruction = `Company must pay outstanding balance of LKR ${Math.abs(netBalanceLkr).toLocaleString('en-US', { minimumFractionDigits: 2 })} to ${inter.name}`;
    } else if (netBalanceLkr > 0.01) {
      status = "Intermediary Holds Surplus";
      actionInstruction = `Surplus of LKR ${netBalanceLkr.toLocaleString('en-US', { minimumFractionDigits: 2 })} held by ${inter.name} for upcoming tranches`;
    }

    return {
      id: inter.id,
      name: inter.name,
      country: inter.country,
      operatingCurrency: inter.operatingCurrency,
      totalCashGivenLkr,
      foreignAmountSettled,
      totalSettledLkr,
      netBalanceLkr,
      status,
      actionInstruction,
      advancesCount: advances.length,
      settlementsCount: payments.length
    };
  });

  const totalOwedToIntermediariesLkr = round2(
    intermediariesSummary.reduce((sum, i) => sum + (i.netBalanceLkr < 0 ? Math.abs(i.netBalanceLkr) : 0), 0)
  );

  // Partners summary aligned to UI & report tables
  const partnersSummary = (shipment.partners || []).map(p => {
    const isAnujaya = isAnujayaPartnerName(p.name, p.partnerKey);
    const targetLkr = isAnujaya ? anujayaPayableShareLkr : globalPayableShareLkr;
    const paidLkr = isAnujaya ? anujayaPaidSoFarLkr : globalPaidSoFarLkr;
    const reportedBaseLkr = isAnujaya ? reportedAnujayaPaidLkr : reportedGlobalPaidLkr;
    const verifiedNewLkr = isAnujaya ? verifiedNewAnujayaReceiptsLkr : verifiedNewGlobalReceiptsLkr;
    const remainingLkr = isAnujaya ? anujayaRemainingDueLkr : globalRemainingDueLkr;
    const overpaymentLkr = isAnujaya ? anujayaOverpaymentLkr : globalOverpaymentLkr;
    const pct = isAnujaya ? anujayaProgressPct : globalProgressPct;
    const isFullySettled = remainingLkr <= 0;
    const effectiveRatio = totalSupplierCostLkr > 0 ? Math.round((targetLkr / totalSupplierCostLkr) * 10000) / 10000 : (Number(p.agreedRatio) || 0.5);

    return {
      partnerId: p.partnerId,
      partnerKey: isAnujaya ? 'ANUJAYA' : 'GLOBAL',
      name: p.name,
      role: p.role,
      agreedRatio: effectiveRatio,
      targetLiabilityLkr: targetLkr,
      reportedPaidBaseLkr: reportedBaseLkr,
      verifiedNewPaidLkr: verifiedNewLkr,
      actualPaidLkr: paidLkr,
      remainingDueLkr: remainingLkr,
      overpaymentLkr,
      progressPct: Math.min(1, paidLkr > 0 && targetLkr > 0 ? paidLkr / targetLkr : 0),
      progressPercentValue: pct,
      isFullySettled,
      statusLabel: isFullySettled
        ? (overpaymentLkr > 0 ? `Overpaid by ${overpaymentLkr.toLocaleString('en-US', { minimumFractionDigits: 2 })}` : "✓ Settled")
        : `Remaining: ${remainingLkr.toLocaleString('en-US', { minimumFractionDigits: 2 })} LKR`
    };
  });

  // Customs Expenses vs Estimated Tax Separation
  const totalCustomsEstimated = round2(
    (shipment.customsExpenses || []).reduce((sum, c) => sum + (Number(c.estimatedLkr) || 0), 0)
  );
  const totalCustomsActual = round2(
    (shipment.customsExpenses || []).reduce((sum, c) => sum + (Number(c.actualLkr || c.estimatedLkr) || 0), 0)
  );
  const actualLandedCostTotalLkr = round2(
    totalSupplierCostLkr + (totalCustomsActual > 0 ? totalCustomsActual : estimatedTaxTotalLkr)
  );
  const landedCostPerUnitAvgLkr = totalUnits > 0 ? Math.round(estimatedLandedCostTotalLkr / totalUnits) : 0;

  // Inventory Stock Intake Progress
  const totalItemsOrdered = totalUnits;
  const totalItemsReceived = items.reduce((sum, i) => sum + (Number(i.qtyReceived) || 0), 0);
  const isInventoryFullySynced = totalItemsReceived >= totalItemsOrdered && totalItemsOrdered > 0;

  const remainingSupplierFobUsd = round2(Math.max(0, remainingSupplierBalanceLkr / budgetUsdRate));

  return {
    settlementMode: 'item_ownership',
    totalSkuCount,
    totalUnits,
    sharedSkuCount,
    sharedUnits,
    sharedSupplierCostLkr,
    sharedEstimatedTaxLkr,
    sharedEstimatedLandedCostLkr,
    globalExclusiveSkuCount,
    globalExclusiveUnits,
    globalExclusiveSupplierCostLkr,
    globalExclusiveEstimatedTaxLkr,
    globalExclusiveEstimatedLandedCostLkr,
    fobUsd: totalListedFobUsd,
    totalListedFobUsd,
    budgetUsdRate,
    calculatedFobLkr,
    sourceCostAdjustmentLkr,
    totalSupplierCostLkr,
    estimatedTaxTotalLkr,
    estimatedLandedCostTotalLkr,
    budgetCustomsLkr: estimatedTaxTotalLkr,
    totalBudgetLkr: estimatedLandedCostTotalLkr,
    anujayaPayableShareLkr,
    anujayaPaidSoFarLkr,
    anujayaRemainingDueLkr,
    anujayaOverpaymentLkr,
    anujayaProgressPct,
    globalPayableShareLkr,
    globalPaidSoFarLkr,
    globalRemainingDueLkr,
    globalOverpaymentLkr,
    globalProgressPct,
    globalPriorityAllocation: {
      exclusivePayableLkr: globalExclusivePayableLkr,
      exclusivePaidLkr: globalExclusivePaidLkr,
      exclusiveRemainingLkr: globalExclusiveRemainingLkr,
      sharedPayableLkr: globalSharedPayableLkr,
      sharedPaidLkr: globalSharedPaidLkr,
      sharedRemainingLkr: globalSharedRemainingLkr,
      totalPayableLkr: globalPayableShareLkr,
      totalPaidLkr: globalPaidSoFarLkr,
      totalRemainingLkr: globalRemainingDueLkr,
      overpaymentLkr: globalOverpaymentLkr
    },
    reportedSnapshot: {
      asOfLabel: snapshot.asOfLabel || 'Reported Historical Settlement — Excel Meeting Summary',
      sourceWorksheet: snapshot.sourceWorksheet || 'China Payment & Settlement',
      anujayaReportedPaidLkr: reportedAnujayaPaidLkr,
      anujayaReportedStatus: snapshot.anujayaReportedStatus || '',
      globalReportedPaidLkr: reportedGlobalPaidLkr,
      globalReportedStatus: snapshot.globalReportedStatus || '',
      totalReportedPaidLkr: reportedTotalPaidLkr,
      reportedRemainingBalanceLkr: round2(snapshot.reportedRemainingBalanceLkr || Math.max(0, totalSupplierCostLkr - reportedTotalPaidLkr))
    },
    verifiedNewAnujayaReceiptsLkr,
    verifiedNewGlobalReceiptsLkr,
    verifiedNewPartnerReceiptsTotalLkr,
    verifiedNewSupplierPaymentsLkr,
    totalReceivedFromGlobal: globalPaidSoFarLkr,
    totalPartnerFundingReceivedLkr,
    totalSettledToChinaLkr,
    remainingSupplierBalanceLkr,
    supplierOverpaymentLkr,
    totalPaymentProgressPct,
    remainingTotalLiabilityLkr: remainingSupplierBalanceLkr,
    remainingSupplierFobUsd,
    rmbSettledTotal,
    usdSettledTotal,
    ourNetCashContributedLkr: anujayaPaidSoFarLkr,
    ourTotalDirectCashOutlay,
    partnersSummary,
    intermediariesSummary,
    totalOwedToIntermediariesLkr,
    totalCustomsEstimated,
    totalCustomsActual,
    actualLandedCostTotalLkr,
    landedCostPerUnitAvgLkr,
    totalItemsOrdered,
    totalItemsReceived,
    isInventoryFullySynced,
    reviewFlagsCount: (shipment.historicalReviewFlags || []).filter(f => f.status === 'Open').length
  };
}

// Financial reconciliation calculator for any ChinaShipment object
function calculateShipmentFinancialSummary(shipment) {
  if (!shipment) return null;

  if (shipment.settlementMode === 'item_ownership') {
    return calculateItemOwnershipSummary(shipment);
  }

  const fobUsd = Number(shipment.fobUsd) || 0;
  const budgetUsdRate = Number(shipment.budgetUsdRate) || 330;
  const budgetCustomsLkr = Number(shipment.budgetCustomsLkr) || 0;
  const totalBudgetLkr = round2((fobUsd * budgetUsdRate) + budgetCustomsLkr);

  // 1. Inward Receipts from Partners
  const confirmedPartnerReceipts = (shipment.partnerReceipts || []).filter(r => r.status === 'Confirmed');
  const totalReceivedFromGlobal = round2(confirmedPartnerReceipts.reduce((sum, r) => sum + (Number(r.amountLkr) || 0), 0));

  // 2. Confirmed Supplier Settlements to China
  const confirmedPayments = (shipment.supplierPayments || []).filter(p => p.status === 'Confirmed');
  const totalSettledToChinaLkr = round2(confirmedPayments.reduce((sum, p) => sum + (Number(p.settledLkr) || 0), 0));

  // Foreign currencies breakdown
  const rmbSettledTotal = round2(confirmedPayments
    .filter(p => (p.currency || '').toUpperCase() === 'RMB')
    .reduce((sum, p) => sum + (Number(p.foreignAmount) || 0), 0));
  const usdSettledTotal = round2(confirmedPayments
    .filter(p => (p.currency || '').toUpperCase() === 'USD')
    .reduce((sum, p) => sum + (Number(p.foreignAmount) || 0), 0));

  // 3. Our Net Cash Contributed
  const totalIntermediaryCashGiven = round2((shipment.intermediaryAdvances || []).reduce((sum, a) => sum + (Number(a.amountLkr) || 0), 0));
  const totalCustomsPaidByUs = round2((shipment.customsExpenses || [])
    .filter(c => c.status === 'Paid' && (c.paidBy === 'Our Company' || !c.paidBy))
    .reduce((sum, c) => sum + (Number(c.actualLkr || c.estimatedLkr) || 0), 0));

  const ourTotalDirectCashOutlay = round2(totalIntermediaryCashGiven + totalCustomsPaidByUs);
  const ourNetCashContributedLkr = round2(Math.max(0, totalSettledToChinaLkr - totalReceivedFromGlobal));
  const remainingTotalLiabilityLkr = round2(Math.max(0, totalBudgetLkr - totalSettledToChinaLkr));

  const supplierPaidEquivalentUsd = confirmedPayments.reduce((sum, p) => {
    if ((p.currency || '').toUpperCase() === 'USD') return sum + (Number(p.foreignAmount) || 0);
    return sum + ((Number(p.settledLkr) || 0) / budgetUsdRate);
  }, 0);
  const remainingSupplierFobUsd = Math.max(0, round2(fobUsd - supplierPaidEquivalentUsd));

  // 4. Partner 50/50 Breakdown
  const partnersSummary = (shipment.partners || []).map(p => {
    const ratio = Number(p.agreedRatio) || 0.50;
    const targetLkr = round2(totalBudgetLkr * ratio);
    const actualPaidLkr = p.name.includes("Global") ? totalReceivedFromGlobal : ourNetCashContributedLkr;
    const remainingLkr = round2(Math.max(0, targetLkr - actualPaidLkr));
    const progressPct = targetLkr > 0 ? Math.min(1, actualPaidLkr / targetLkr) : 0;
    const isFullySettled = remainingLkr <= 0;

    return {
      partnerId: p.partnerId,
      name: p.name,
      role: p.role,
      agreedRatio: ratio,
      targetLiabilityLkr: targetLkr,
      actualPaidLkr,
      remainingDueLkr: remainingLkr,
      progressPct,
      progressPercentValue: roundPct(progressPct),
      isFullySettled,
      statusLabel: isFullySettled
        ? "✓ Fully Settled"
        : `Pending: ${remainingLkr.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} LKR`
    };
  });

  // 5. Intermediaries Reconciliation
  const intermediariesSummary = (shipment.intermediaries || []).map(inter => {
    const advances = (shipment.intermediaryAdvances || []).filter(a => a.intermediaryId === inter.id || (a.intermediaryName && a.intermediaryName.toLowerCase().includes(inter.name.toLowerCase())));
    const totalCashGivenLkr = round2(advances.reduce((sum, a) => sum + (Number(a.amountLkr) || 0), 0));

    const payments = confirmedPayments.filter(p => p.intermediaryId === inter.id || (p.intermediaryName && p.intermediaryName.toLowerCase().includes(inter.name.toLowerCase())));
    const totalSettledLkr = round2(payments.reduce((sum, p) => sum + (Number(p.settledLkr) || 0), 0));
    const foreignAmountSettled = round2(payments.reduce((sum, p) => sum + (Number(p.foreignAmount) || 0), 0));
    const netBalanceLkr = round2(totalCashGivenLkr - totalSettledLkr);

    let status = "Balanced";
    let actionInstruction = "Account is balanced and reconciled.";
    if (netBalanceLkr < -0.01) {
      status = "We Owe Intermediary";
      actionInstruction = `Company must pay outstanding balance of LKR ${Math.abs(netBalanceLkr).toLocaleString('en-US', { minimumFractionDigits: 2 })} to ${inter.name}`;
    } else if (netBalanceLkr > 0.01) {
      status = "Intermediary Holds Surplus";
      actionInstruction = `Surplus of LKR ${netBalanceLkr.toLocaleString('en-US', { minimumFractionDigits: 2 })} held by ${inter.name} for upcoming tranches`;
    }

    return {
      id: inter.id,
      name: inter.name,
      country: inter.country,
      operatingCurrency: inter.operatingCurrency,
      totalCashGivenLkr,
      foreignAmountSettled,
      totalSettledLkr,
      netBalanceLkr,
      status,
      actionInstruction,
      advancesCount: advances.length,
      settlementsCount: payments.length
    };
  });

  const totalOwedToIntermediariesLkr = round2(intermediariesSummary.reduce((sum, i) => {
    return sum + (i.netBalanceLkr < 0 ? Math.abs(i.netBalanceLkr) : 0);
  }, 0));

  // 6. Customs & Actual Landed Cost
  const totalCustomsEstimated = round2((shipment.customsExpenses || []).reduce((sum, c) => sum + (Number(c.estimatedLkr) || 0), 0));
  const totalCustomsActual = round2((shipment.customsExpenses || []).reduce((sum, c) => sum + (Number(c.actualLkr || c.estimatedLkr) || 0), 0));
  const actualLandedCostTotalLkr = round2((fobUsd * budgetUsdRate) + totalCustomsActual);
  const landedCostPerUnitAvgLkr = shipment.totalUnits > 0 ? Math.round(actualLandedCostTotalLkr / shipment.totalUnits) : 0;

  // 7. Inventory Stock Intake Progress
  const totalItemsOrdered = (shipment.items || []).reduce((sum, i) => sum + (Number(i.qtyOrdered) || 0), 0);
  const totalItemsReceived = (shipment.items || []).reduce((sum, i) => sum + (Number(i.qtyReceived) || 0), 0);
  const isInventoryFullySynced = totalItemsReceived >= totalItemsOrdered && totalItemsOrdered > 0;

  return {
    settlementMode: shipment.settlementMode || 'shipment_ratio',
    totalBudgetLkr,
    fobUsd,
    budgetUsdRate,
    budgetCustomsLkr,
    totalSupplierCostLkr: round2(fobUsd * budgetUsdRate),
    estimatedTaxTotalLkr: budgetCustomsLkr,
    estimatedLandedCostTotalLkr: totalBudgetLkr,
    totalReceivedFromGlobal,
    totalSettledToChinaLkr,
    remainingSupplierBalanceLkr: round2(Math.max(0, (fobUsd * budgetUsdRate) - totalSettledToChinaLkr)),
    totalPaymentProgressPct: totalBudgetLkr > 0 ? roundPct(totalSettledToChinaLkr / totalBudgetLkr) : 0,
    rmbSettledTotal,
    usdSettledTotal,
    ourNetCashContributedLkr,
    ourTotalDirectCashOutlay,
    remainingTotalLiabilityLkr,
    remainingSupplierFobUsd,
    partnersSummary,
    intermediariesSummary,
    totalOwedToIntermediariesLkr,
    totalCustomsEstimated,
    totalCustomsActual,
    actualLandedCostTotalLkr,
    landedCostPerUnitAvgLkr,
    totalItemsOrdered,
    totalItemsReceived,
    isInventoryFullySynced,
    reviewFlagsCount: (shipment.historicalReviewFlags || []).filter(f => f.status === 'Open').length
  };
}

module.exports = {
  getHistoricalChinaShipmentSeed,
  calculateShipmentFinancialSummary,
  round2,
  roundPct
};
