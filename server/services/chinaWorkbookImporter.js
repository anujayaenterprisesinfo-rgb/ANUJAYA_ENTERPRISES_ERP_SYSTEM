const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { readXlsxWorkbook } = require('./xlsxReader');
const { calculateShipmentFinancialSummary, round2 } = require('./chinaImportService');

const AUTHORITATIVE_SHIPMENT_ID = 'CS-2025-SLLK-823';
const DEFAULT_SHIPMENT_NO = '2025(SLLK)823';

function normalizeToken(value) {
  return String(value || '')
    .toUpperCase()
    .replace(/\bCOPY\b/g, '')
    .replace(/\bMACHINE\b/g, '')
    .replace(/[^A-Z0-9]/g, '');
}

function diceSimilarity(a, b) {
  const s1 = normalizeToken(a);
  const s2 = normalizeToken(b);
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  if (s1.includes(s2) || s2.includes(s1)) {
    return Math.min(s1.length, s2.length) / Math.max(s1.length, s2.length);
  }
  const bigrams = (s) => {
    const map = new Map();
    for (let i = 0; i < s.length - 1; i += 1) {
      const bg = s.slice(i, i + 2);
      map.set(bg, (map.get(bg) || 0) + 1);
    }
    return map;
  };
  const m1 = bigrams(s1);
  const m2 = bigrams(s2);
  let overlap = 0;
  for (const [bg, count] of m1.entries()) {
    if (m2.has(bg)) overlap += Math.min(count, m2.get(bg));
  }
  const total = Math.max(1, (s1.length - 1) + (s2.length - 1));
  return (2 * overlap) / total;
}

/**
 * Safely match an Excel SKU row against existing GlobalMachine catalog by model & brand similarity
 * (never blindly matching by SKU alone when model descriptions conflict).
 */
function matchGlobalMachine(rowItem, globalMachines = []) {
  if (!globalMachines.length) {
    return {
      globalMachineId: '',
      mappingStatus: 'unmapped',
      conflictDetails: 'No GlobalMachine records present in catalog.',
      conflicts: []
    };
  }

  let best = null;
  let bestScore = -1;

  for (const gm of globalMachines) {
    const modelScore = diceSimilarity(rowItem.model, gm.model);
    const nameScore = diceSimilarity(rowItem.model, gm.name);
    const maxTextScore = Math.max(modelScore, nameScore * 0.9);
    const brandMatch =
      rowItem.brand && gm.brand && normalizeToken(rowItem.brand) === normalizeToken(gm.brand)
        ? 0.08
        : 0;
    const skuMatch = rowItem.sourceSku === gm.id ? 0.05 : 0;
    const stockMatch = Number(rowItem.qtyOrdered) === Number(gm.initialStock) ? 0.03 : 0;
    const totalScore = maxTextScore + brandMatch + skuMatch + stockMatch;

    if (totalScore > bestScore) {
      bestScore = totalScore;
      best = { gm, modelScore, totalScore };
    }
  }

  if (!best || best.modelScore < 0.55) {
    return {
      globalMachineId: '',
      mappingStatus: 'unmapped',
      conflictDetails: `No confident model match in GlobalMachine for ${rowItem.sourceSku} (${rowItem.brand || 'Unbranded'} ${rowItem.model}).`,
      conflicts: ['UNMAPPED_MODEL']
    };
  }

  const { gm } = best;
  const conflicts = [];
  if (rowItem.sourceSku !== gm.id) {
    conflicts.push(`SKU_REMAP:${rowItem.sourceSku}->${gm.id}`);
  }
  const excelBrand = normalizeToken(rowItem.brand);
  const gmBrand = normalizeToken(gm.brand);
  if (!excelBrand && gmBrand) {
    conflicts.push(`BLANK_BRAND_IN_EXCEL:GlobalMachine=${gm.brand}`);
  } else if (excelBrand && gmBrand && excelBrand !== gmBrand && gmBrand !== 'OTHER') {
    conflicts.push(`BRAND_DIFF:Excel=${rowItem.brand},GlobalMachine=${gm.brand}`);
  }
  if (Number(gm.taxLKR) !== Number(rowItem.taxPerUnitLkr)) {
    conflicts.push(`TAX_DIFF:Excel=${rowItem.taxPerUnitLkr},GlobalMachine=${gm.taxLKR}`);
  }
  if (Number(gm.initialStock) !== Number(rowItem.qtyOrdered)) {
    conflicts.push(`STOCK_DIFF:Excel=${rowItem.qtyOrdered},GlobalMachine=${gm.initialStock}`);
  }

  let mappingStatus = 'exact_match';
  if (rowItem.sourceSku !== gm.id) {
    mappingStatus = 'conflict_sku_mismatch';
  } else if (conflicts.length > 0) {
    mappingStatus = 'conflict_brand_or_tax_mismatch';
  }

  return {
    globalMachineId: gm.id,
    mappingStatus,
    conflictDetails: conflicts.join(' | '),
    conflicts
  };
}

/**
 * Determine ownership row boundaries from 'China Payment & Settlement' formulas (C7/C8 or D7/D8)
 * such as =SUM('Machine Master & Stock'!E5:E28) and =SUM('Machine Master & Stock'!E29:E34).
 */
function parseRowRangeFromFormula(formula, fallbackStart, fallbackEnd) {
  if (typeof formula === 'string') {
    const m = formula.match(/[A-Z]+(\d+):[A-Z]+(\d+)/i);
    if (m) {
      return { start: parseInt(m[1], 10), end: parseInt(m[2], 10) };
    }
  }
  return { start: fallbackStart, end: fallbackEnd };
}

/**
 * Parse and independently verify both sheets of China_Shipment_Partnership_Settlement_v2.
 */
function parseAndValidateChinaWorkbook(filePath, globalMachines = []) {
  const buffer = fs.readFileSync(filePath);
  const workbookChecksum = crypto.createHash('sha256').update(buffer).digest('hex');
  const sourceFileName = path.basename(filePath);

  const wb = readXlsxWorkbook(filePath);
  const settlementSheet = wb.sheets['China Payment & Settlement'];
  const masterSheet = wb.sheets['Machine Master & Stock'];

  if (!settlementSheet) {
    throw new Error('Required worksheet "China Payment & Settlement" not found in workbook');
  }
  if (!masterSheet) {
    throw new Error('Required worksheet "Machine Master & Stock" not found in workbook');
  }

  // Extract external link warnings (e.g. ='[1]Global Inflow Log'!D503 in row 12)
  const externalLinkWarnings = [];
  for (const [, cell] of settlementSheet.cells.entries()) {
    if (cell.formula && /\[\d+\]/.test(cell.formula)) {
      externalLinkWarnings.push(
        `Cell ${cell.ref} references external workbook formula (${cell.formula}) resolving cached ${cell.value}`
      );
    }
  }

  // Derive shared vs exclusive row ranges from Settlement sheet formulas
  const sharedRange = parseRowRangeFromFormula(
    settlementSheet.getCellFormula('C7') || settlementSheet.getCellFormula('D7'),
    5,
    28
  );
  const exclusiveRange = parseRowRangeFromFormula(
    settlementSheet.getCellFormula('C8') || settlementSheet.getCellFormula('D8'),
    29,
    34
  );

  // Determine exchange rate from G5 formula (=F5*330) or G5/F5
  let exchangeRate = 330;
  const g5Formula = masterSheet.getCellFormula('G5');
  const rateMatch = typeof g5Formula === 'string' && g5Formula.match(/\*(\d+(?:\.\d+)?)/);
  if (rateMatch) {
    exchangeRate = Number(rateMatch[1]);
  } else {
    const f5 = Number(masterSheet.getCellValue('F5', 0));
    const g5 = Number(masterSheet.getCellValue('G5', 0));
    if (f5 > 0 && g5 > 0) exchangeRate = round2(g5 / f5);
  }

  // Extract 30 rows A5:J34 (only valid SKU rows matching /^M-\d+$/i)
  const rawRows = masterSheet.getRowRange('A', 'J', sharedRange.start, exclusiveRange.end);
  const items = [];
  const reviewFlags = [];

  for (const row of rawRows) {
    const rowNo = row.rowNumber;
    const skuRaw = row.A?.value ? String(row.A.value).trim() : '';
    if (!/^M-\d+$/i.test(skuRaw)) {
      continue;
    }

    const brand = row.B?.value !== undefined && row.B?.value !== null ? String(row.B.value).trim() : '';
    const model = row.C?.value !== undefined && row.C?.value !== null ? String(row.C.value).trim() : '';
    const unit = row.D?.value ? String(row.D.value).trim() : 'SETS';
    const qtyOrdered = Number(row.E?.value) || 0;
    const unitFobUsd = Number(row.F?.value) || 0;
    const totalFobUsd = round2(unitFobUsd * qtyOrdered);

    const calculatedUnitLkr = round2(unitFobUsd * exchangeRate);
    const excelBaseUnitLkr = Number(row.G?.value);
    const lkrBaseUnitCost = Number.isFinite(excelBaseUnitLkr) ? round2(excelBaseUnitLkr) : calculatedUnitLkr;

    const excelTotalCost = Number(row.H?.value);
    const totalSupplierCostLkr = Number.isFinite(excelTotalCost)
      ? round2(excelTotalCost)
      : round2(lkrBaseUnitCost * qtyOrdered);

    const computedSupplierCostLkr = round2(calculatedUnitLkr * qtyOrdered);
    const sourceCostOverrideLkr = round2(totalSupplierCostLkr - computedSupplierCostLkr);

    const taxPerUnitLkr = round2(Number(row.I?.value) || 0);
    const totalEstimatedTaxLkr = round2(taxPerUnitLkr * qtyOrdered);

    const excelLandedUnit = Number(row.J?.value);
    const estimatedLandedUnitCostLkr = Number.isFinite(excelLandedUnit)
      ? round2(excelLandedUnit)
      : round2(lkrBaseUnitCost + taxPerUnitLkr);
    const estimatedLandedCostLkr = round2(totalSupplierCostLkr + totalEstimatedTaxLkr);

    const isExclusive = rowNo >= exclusiveRange.start && rowNo <= exclusiveRange.end;
    const ownershipCategory = isExclusive ? 'GLOBAL_EXCLUSIVE' : 'SHARED';
    const anujayaCostShare = isExclusive ? 0 : 0.5;
    const globalCostShare = isExclusive ? 1 : 0.5;
    const anujayaProfitShare = isExclusive ? 0 : 0.5;
    const globalProfitShare = isExclusive ? 1 : 0.5;

    const gmMatch = matchGlobalMachine(
      { sourceSku: skuRaw, brand, model, qtyOrdered, taxPerUnitLkr },
      globalMachines
    );

    if (Math.abs(sourceCostOverrideLkr) > 0.001) {
      reviewFlags.push({
        recordId: `SOURCE_COST_OVERRIDE_${skuRaw}`,
        entityType: 'ChinaShipmentItem',
        warning: `Row ${rowNo} (${skuRaw} ${brand} ${model}): Excel cell G${rowNo} has hardcoded literal ${lkrBaseUnitCost.toLocaleString('en-US', { minimumFractionDigits: 2 })} LKR instead of formula (${unitFobUsd} * ${exchangeRate} = ${calculatedUnitLkr.toLocaleString('en-US', { minimumFractionDigits: 2 })}), adding +${sourceCostOverrideLkr.toFixed(2)} LKR source cost adjustment.`,
        status: 'Open'
      });
    }

    if (!brand) {
      reviewFlags.push({
        recordId: `BLANK_BRAND_${skuRaw}`,
        entityType: 'ChinaShipmentItem',
        warning: `Row ${rowNo} (${skuRaw} ${model}): Brand column B${rowNo} is blank in workbook; preserved as "Not Specified" without fabrication.`,
        status: 'Open'
      });
    }

    if (gmMatch.conflicts.length > 0) {
      reviewFlags.push({
        recordId: `CATALOG_MAPPING_${skuRaw}`,
        entityType: 'GlobalMachineMapping',
        warning: `Excel ${skuRaw} (${brand || 'Not Specified'} ${model}) mapped to GlobalMachine ${gmMatch.globalMachineId || 'UNMAPPED'} by model similarity [${gmMatch.conflictDetails}]. Existing GlobalMachine catalog preserved unchanged.`,
        status: 'Open'
      });
    }

    items.push({
      id: `CSI-${skuRaw}`,
      sku: gmMatch.globalMachineId || skuRaw,
      sourceSku: skuRaw,
      brand,
      model,
      name: brand ? `${brand} ${model}` : model,
      category: 'Industrial Sewing Machinery',
      unit,
      qtyOrdered,
      qtyShipped: qtyOrdered,
      qtyReceived: 0,
      unitFobUsd,
      totalFobUsd,
      lkrBaseUnitCost,
      sourceCostOverrideLkr,
      totalSupplierCostLkr,
      taxPerUnitLkr,
      totalEstimatedTaxLkr,
      estimatedLandedUnitCostLkr,
      estimatedLandedCostLkr,
      allocatedLandedCostLkr: estimatedLandedCostLkr,
      ownershipCategory,
      anujayaCostShare,
      globalCostShare,
      anujayaProfitShare,
      globalProfitShare,
      globalMachineId: gmMatch.globalMachineId,
      sourceWorksheet: 'Machine Master & Stock',
      sourceRow: rowNo,
      mappingStatus: gmMatch.mappingStatus,
      conflictDetails: gmMatch.conflictDetails,
      stockIntakeStatus: 'pending'
    });
  }

  // Independent reconciliation against 'China Payment & Settlement' cells
  const reportedGlobalPaidLkr = round2(Number(settlementSheet.getCellValue('D14', 0)));
  const reportedAnujayaPaidLkr = round2(Number(settlementSheet.getCellValue('D15', 0)));
  const reportedTotalPaidLkr = round2(reportedGlobalPaidLkr + reportedAnujayaPaidLkr);

  const excelSheetTotalUnits = Number(settlementSheet.getCellValue('C9', 0));
  const excelMasterTotalUnits = Number(masterSheet.getCellValue('E35', 0));
  const excelSheetTotalCost = round2(Number(settlementSheet.getCellValue('D9', 0)));
  const excelMasterTotalCost = round2(Number(masterSheet.getCellValue('H35', 0)));
  const excelSharedCost = round2(Number(settlementSheet.getCellValue('D7', 0)));
  const excelExclusiveCost = round2(Number(settlementSheet.getCellValue('D8', 0)));
  const excelGlobalRemaining = round2(Number(settlementSheet.getCellValue('E14', 0)));
  const excelTotalRemaining = round2(Number(settlementSheet.getCellValue('E16', 0)));

  const computedTotalUnits = items.reduce((s, i) => s + i.qtyOrdered, 0);
  const computedTotalCost = round2(items.reduce((s, i) => s + i.totalSupplierCostLkr, 0));
  const computedSharedCost = round2(
    items.filter(i => i.ownershipCategory === 'SHARED').reduce((s, i) => s + i.totalSupplierCostLkr, 0)
  );
  const computedExclusiveCost = round2(
    items.filter(i => i.ownershipCategory === 'GLOBAL_EXCLUSIVE').reduce((s, i) => s + i.totalSupplierCostLkr, 0)
  );

  if (computedTotalUnits !== excelMasterTotalUnits || computedTotalUnits !== excelSheetTotalUnits) {
    throw new Error(
      `Unit count reconciliation mismatch: items=${computedTotalUnits}, Master=${excelMasterTotalUnits}, Settlement=${excelSheetTotalUnits}`
    );
  }
  if (Math.abs(computedTotalCost - excelMasterTotalCost) > 0.01 || Math.abs(computedTotalCost - excelSheetTotalCost) > 0.01) {
    throw new Error(
      `Supplier cost reconciliation mismatch: items=${computedTotalCost}, Master=${excelMasterTotalCost}, Settlement=${excelSheetTotalCost}`
    );
  }
  if (Math.abs(computedSharedCost - excelSharedCost) > 0.01 || Math.abs(computedExclusiveCost - excelExclusiveCost) > 0.01) {
    throw new Error(
      `Ownership split mismatch: shared=${computedSharedCost}/${excelSharedCost}, exclusive=${computedExclusiveCost}/${excelExclusiveCost}`
    );
  }

  for (const warn of externalLinkWarnings) {
    reviewFlags.push({
      recordId: 'EXTERNAL_WORKBOOK_LINK',
      entityType: 'WorkbookIntegrity',
      warning: warn,
      status: 'Open'
    });
  }

  reviewFlags.push({
    recordId: 'REPORTED_HISTORICAL_SNAPSHOT',
    entityType: 'SettlementSnapshot',
    warning: `Historical reported paid totals (Anujaya ${reportedAnujayaPaidLkr.toLocaleString('en-US', { minimumFractionDigits: 2 })} LKR, Global ${reportedGlobalPaidLkr.toLocaleString('en-US', { minimumFractionDigits: 2 })} LKR) were imported from meeting summary without individual dated bank receipts. Record new post-import receipts separately.`,
    status: 'Open'
  });

  const sharedAnujayaShare = round2(computedSharedCost * 0.5);
  const sharedGlobalShare = round2(computedSharedCost * 0.5);
  const anujayaTotalShare = sharedAnujayaShare;
  const globalTotalShare = round2(sharedGlobalShare + computedExclusiveCost);
  const estimatedTaxTotalLkr = round2(items.reduce((s, i) => s + i.totalEstimatedTaxLkr, 0));
  const totalFobUsd = round2(items.reduce((s, i) => s + i.totalFobUsd, 0));
  const sourceCostAdjustmentLkr = round2(items.reduce((s, i) => s + i.sourceCostOverrideLkr, 0));

  return {
    workbookChecksum,
    sourceFileName,
    exchangeRate,
    items,
    reviewFlags,
    externalLinkWarnings,
    reconciliation: {
      totalSkuCount: items.length,
      totalUnits: computedTotalUnits,
      sharedSkuCount: items.filter(i => i.ownershipCategory === 'SHARED').length,
      sharedUnits: items.filter(i => i.ownershipCategory === 'SHARED').reduce((s, i) => s + i.qtyOrdered, 0),
      globalExclusiveSkuCount: items.filter(i => i.ownershipCategory === 'GLOBAL_EXCLUSIVE').length,
      globalExclusiveUnits: items.filter(i => i.ownershipCategory === 'GLOBAL_EXCLUSIVE').reduce((s, i) => s + i.qtyOrdered, 0),
      totalFobUsd,
      sharedSupplierCostLkr: computedSharedCost,
      globalExclusiveSupplierCostLkr: computedExclusiveCost,
      totalSupplierCostLkr: computedTotalCost,
      sourceCostAdjustmentLkr,
      estimatedTaxTotalLkr,
      estimatedLandedCostTotalLkr: round2(computedTotalCost + estimatedTaxTotalLkr),
      anujayaTotalShare,
      globalTotalShare,
      reportedAnujayaPaidLkr,
      reportedGlobalPaidLkr,
      reportedTotalPaidLkr,
      reportedRemainingBalanceLkr: round2(computedTotalCost - reportedTotalPaidLkr),
      excelGlobalRemaining,
      excelTotalRemaining
    }
  };
}

/**
 * Build a complete ChinaShipment payload from parsed workbook data,
 * merging idempotently with any existing shipment record so verified ledger entries are preserved.
 */
function buildShipmentDocument(parsed, existingShipment = null, options = {}) {
  const {
    shipmentNo = DEFAULT_SHIPMENT_NO,
    importedBy = 'System Importer'
  } = options;

  const r = parsed.reconciliation;
  const nowIso = new Date().toISOString();

  // Preserve resolved review flag states on re-import
  const existingFlagStatusMap = new Map(
    (existingShipment?.historicalReviewFlags || []).map(f => [f.recordId, f.status])
  );
  const mergedFlags = parsed.reviewFlags.map(f => ({
    ...f,
    status: existingFlagStatusMap.get(f.recordId) || f.status
  }));

  // Preserve verified post-import ledger arrays if shipment already existed
  const partnerReceipts = existingShipment?.partnerReceipts || [];
  const intermediaryAdvances = existingShipment?.intermediaryAdvances || [];
  const supplierPayments = existingShipment?.supplierPayments || [];
  const customsExpenses = existingShipment?.customsExpenses || [];
  const goodsReceipts = existingShipment?.goodsReceipts || [];
  const existingAuditLogs = existingShipment?.auditLogs || [];
  const intermediaries = existingShipment?.intermediaries?.length
    ? existingShipment.intermediaries
    : [
        { id: 'INT-01', name: 'Ashen', country: 'China / Sri Lanka', operatingCurrency: 'RMB', notes: 'China supplier remittance channel' },
        { id: 'INT-02', name: 'Friend 2 (Korea / Dubai)', country: 'Korea / Dubai Route', operatingCurrency: 'RMB', notes: 'Overseas remittance intermediary' },
        { id: 'INT-03', name: 'Direct Bank TT (Sri Lanka)', country: 'Sri Lanka to China', operatingCurrency: 'USD', notes: 'Direct bank telegraphic transfer' }
      ];

  const payload = {
    id: existingShipment?.id || AUTHORITATIVE_SHIPMENT_ID,
    shipmentNo: existingShipment?.shipmentNo || shipmentNo,
    supplierName: existingShipment?.supplierName || 'China Industrial Sewing Machinery Export Consortium',
    supplierCountry: 'China',
    invoiceNo: existingShipment?.invoiceNo || `INV-CN-${DEFAULT_SHIPMENT_NO}`,
    purchaseReference: existingShipment?.purchaseReference || 'PO-CHINA-SETTLEMENT-V2',
    shipmentDate: existingShipment?.shipmentDate || '2025-10-06',
    estimatedArrivalDate: existingShipment?.estimatedArrivalDate || '2025-11-15',
    actualArrivalDate: existingShipment?.actualArrivalDate || '',
    origin: existingShipment?.origin || 'Ningbo / Taizhou Port, China',
    destination: existingShipment?.destination || 'Colombo Port / Kosgama Central Yard, Sri Lanka',
    shippingCarrier: existingShipment?.shippingCarrier || 'Maersk / CMA CGM',
    containerNo: existingShipment?.containerNo || '',
    blNumber: existingShipment?.blNumber || '',
    status: existingShipment?.status || 'in_transit',
    settlementMode: 'item_ownership',
    totalUnits: r.totalUnits,
    fobUsd: r.totalFobUsd,
    budgetUsdRate: parsed.exchangeRate,
    sourceCostAdjustmentLkr: r.sourceCostAdjustmentLkr,
    totalSupplierCostLkr: r.totalSupplierCostLkr,
    estimatedTaxTotalLkr: r.estimatedTaxTotalLkr,
    estimatedLandedCostTotalLkr: r.estimatedLandedCostTotalLkr,
    budgetCustomsLkr: r.estimatedTaxTotalLkr,
    budgetTotalLiabilityLkr: r.estimatedLandedCostTotalLkr,
    reportedSettlementSnapshot: {
      asOfLabel: 'Reported Historical Settlement — Excel Meeting Summary',
      sourceWorksheet: 'China Payment & Settlement',
      anujayaReportedPaidLkr: r.reportedAnujayaPaidLkr,
      anujayaReportedStatus: 'Settled',
      globalReportedPaidLkr: r.reportedGlobalPaidLkr,
      globalReportedStatus: 'Global to pay remaining balance',
      totalReportedPaidLkr: r.reportedTotalPaidLkr,
      reportedRemainingBalanceLkr: r.reportedRemainingBalanceLkr,
      allocationRule: 'GLOBAL_EXCLUSIVE_FIRST'
    },
    items: parsed.items,
    partners: [
      {
        partnerId: 'PTR-GLOBAL',
        partnerKey: 'GLOBAL',
        name: 'Global Appearance (Pvt) Ltd',
        role: '100% Exclusive + 50% Shared Partner',
        agreedRatio: round2((r.globalTotalShare / r.totalSupplierCostLkr) * 10000) / 10000,
        payableShareLkr: r.globalTotalShare,
        reportedPaidBaseLkr: r.reportedGlobalPaidLkr,
        targetLiabilityLkr: r.globalTotalShare,
        notes: 'Priority 1 settles 100% Global Exclusive machines first, then Priority 2 50% Shared machines.'
      },
      {
        partnerId: 'PTR-ANUJAYA',
        partnerKey: 'ANUJAYA',
        name: 'Anujaya Enterprises',
        role: '50% Shared Partner & Yard Operator',
        agreedRatio: round2((r.anujayaTotalShare / r.totalSupplierCostLkr) * 10000) / 10000,
        payableShareLkr: r.anujayaTotalShare,
        reportedPaidBaseLkr: r.reportedAnujayaPaidLkr,
        targetLiabilityLkr: r.anujayaTotalShare,
        notes: '50% cost & profit on M-01..M-24 shared machines; 0% on M-25..M-30 Global Exclusive.'
      }
    ],
    partnerReceipts,
    intermediaries,
    intermediaryAdvances,
    supplierPayments,
    customsExpenses,
    goodsReceipts,
    isHistorical: true,
    historicalSourceWorkbook: parsed.sourceFileName,
    importMetadata: {
      importId: `IMP-${parsed.workbookChecksum.slice(0, 12).toUpperCase()}`,
      sourceFileName: parsed.sourceFileName,
      workbookChecksum: parsed.workbookChecksum,
      importedAt: nowIso,
      importedBy,
      reconciled: true,
      dryRunVerified: true,
      externalLinkWarnings: parsed.externalLinkWarnings
    },
    historicalReviewFlags: mergedFlags,
    notes: existingShipment?.notes || 'Imported from China_Shipment_Partnership_Settlement_v2 workbook with item-level ownership (24 Shared / 6 Global Exclusive) and verified supplier reconciliation.',
    auditLogs: [
      ...existingAuditLogs,
      {
        id: `LOG-${Date.now().toString().slice(-6)}`,
        timestamp: nowIso.replace('T', ' ').slice(0, 19),
        action: existingShipment ? 'Workbook Reconciliation Sync' : 'Workbook Authoritative Import',
        user: importedBy,
        details: `${r.totalSkuCount} SKUs (${r.totalUnits} units), Supplier Cost ${r.totalSupplierCostLkr.toLocaleString('en-US', { minimumFractionDigits: 2 })} LKR, Reported Paid ${r.reportedTotalPaidLkr.toLocaleString('en-US', { minimumFractionDigits: 2 })} LKR`
      }
    ]
  };

  payload.financialSummary = calculateShipmentFinancialSummary(payload);
  return payload;
}

module.exports = {
  AUTHORITATIVE_SHIPMENT_ID,
  DEFAULT_SHIPMENT_NO,
  normalizeToken,
  diceSimilarity,
  matchGlobalMachine,
  parseAndValidateChinaWorkbook,
  buildShipmentDocument
};
