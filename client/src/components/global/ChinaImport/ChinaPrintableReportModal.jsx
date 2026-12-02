import React from 'react';
import { X, Printer, FileSpreadsheet } from 'lucide-react';
import { CompanyLogo, OfficialSealStamp, MockBarcode } from '../../common/BrandAssets';
import { formatLKR, formatUSD } from '../../../utils/formatters';

export function ChinaPrintableReportModal({ isOpen, shipment, onClose }) {
  if (!isOpen || !shipment) return null;

  const summary = shipment.financialSummary || {};
  const isItemOwnership = summary.settlementMode === 'item_ownership' || shipment.settlementMode === 'item_ownership';
  const partners = summary.partnersSummary || [];
  const intermediaries = summary.intermediariesSummary || [];
  const items = shipment.items || [];
  const priority = summary.globalPriorityAllocation || {};
  const reviewFlags = shipment.historicalReviewFlags || [];

  const totalSupplierCostLkr = Number(summary.totalSupplierCostLkr ?? 0);
  const estimatedTaxTotalLkr = Number(summary.estimatedTaxTotalLkr ?? summary.budgetCustomsLkr ?? 0);
  const estimatedLandedTotalLkr = Number(summary.estimatedLandedCostTotalLkr ?? summary.totalBudgetLkr ?? 0);
  const totalSettledToChinaLkr = Number(summary.totalSettledToChinaLkr ?? 0);
  const remainingSupplierBalanceLkr = Number(summary.remainingSupplierBalanceLkr ?? summary.remainingTotalLiabilityLkr ?? 0);
  const totalUnits = Number(summary.totalUnits ?? shipment.totalUnits ?? 0);

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    let csv = `\uFEFFANUJAYA ENTERPRISES - CHINA IMPORT & FINANCIAL SETTLEMENT STATEMENT\r\n`;
    csv += `Shipment / Invoice No:,${esc(shipment.shipmentNo)}\r\n`;
    csv += `Supplier:,${esc(shipment.supplierName)}\r\n`;
    csv += `Source Workbook:,${esc(shipment.historicalSourceWorkbook || 'Direct Entry')}\r\n`;
    csv += `Report Generated Date:,${esc(new Date().toLocaleString())}\r\n\r\n`;

    csv += `EXECUTIVE FINANCIAL SUMMARY\r\n`;
    csv += `Metric,Value\r\n`;
    csv += `Total SKU Records,${summary.totalSkuCount ?? items.length}\r\n`;
    csv += `Total Shipment Units,${totalUnits}\r\n`;
    csv += `Total Listed FOB USD,${summary.totalListedFobUsd ?? shipment.fobUsd ?? 0}\r\n`;
    csv += `Budget USD Rate (LKR/USD),${summary.budgetUsdRate ?? shipment.budgetUsdRate ?? 330}\r\n`;
    csv += `Source Cost Adjustment LKR,${summary.sourceCostAdjustmentLkr ?? 0}\r\n`;
    csv += `TOTAL CHINA SUPPLIER COST (LKR, excl tax),${totalSupplierCostLkr.toFixed(2)}\r\n`;
    csv += `Estimated Per-Unit Tax Total (LKR),${estimatedTaxTotalLkr.toFixed(2)}\r\n`;
    csv += `Estimated Landed Cost Total (LKR),${estimatedLandedTotalLkr.toFixed(2)}\r\n`;
    csv += `Total Paid to Supplier So Far (LKR),${totalSettledToChinaLkr.toFixed(2)}\r\n`;
    csv += `Remaining Supplier Balance (LKR),${remainingSupplierBalanceLkr.toFixed(2)}\r\n`;
    csv += `Total Payment Progress (%),${Number(summary.totalPaymentProgressPct ?? 0).toFixed(2)}%\r\n\r\n`;

    if (isItemOwnership) {
      csv += `OWNERSHIP & SUPPLIER COST BREAKDOWN\r\n`;
      csv += `Category,SKUs,Units,Supplier Cost LKR,Est Tax LKR,Est Landed Cost LKR\r\n`;
      csv += `Shared (50% Anujaya / 50% Global),${summary.sharedSkuCount || 0},${summary.sharedUnits || 0},${Number(summary.sharedSupplierCostLkr || 0).toFixed(2)},${Number(summary.sharedEstimatedTaxLkr || 0).toFixed(2)},${Number(summary.sharedEstimatedLandedCostLkr || 0).toFixed(2)}\r\n`;
      csv += `Global Exclusive (0% Anujaya / 100% Global),${summary.globalExclusiveSkuCount || 0},${summary.globalExclusiveUnits || 0},${Number(summary.globalExclusiveSupplierCostLkr || 0).toFixed(2)},${Number(summary.globalExclusiveEstimatedTaxLkr || 0).toFixed(2)},${Number(summary.globalExclusiveEstimatedLandedCostLkr || 0).toFixed(2)}\r\n\r\n`;

      csv += `GLOBAL APPEARANCE PRIORITY SETTLEMENT WATERFALL\r\n`;
      csv += `Component,Payable (LKR),Priority Paid (LKR),Remaining Due (LKR)\r\n`;
      csv += `Priority 1 - Global 100% Exclusive,${Number(priority.exclusivePayableLkr || 0).toFixed(2)},${Number(priority.exclusivePaidLkr || 0).toFixed(2)},${Number(priority.exclusiveRemainingLkr || 0).toFixed(2)}\r\n`;
      csv += `Priority 2 - Global 50% Share of Shared,${Number(priority.sharedPayableLkr || 0).toFixed(2)},${Number(priority.sharedPaidLkr || 0).toFixed(2)},${Number(priority.sharedRemainingLkr || 0).toFixed(2)}\r\n`;
      csv += `Global Overpayment Credit,${Number(priority.overpaymentLkr || 0).toFixed(2)}\r\n\r\n`;
    }

    csv += `PARTNER LIABILITY & SETTLEMENT SHARE\r\n`;
    csv += `Partner,Payable Share (LKR),Paid So Far (LKR),Remaining Due (LKR),Progress %,Status\r\n`;
    partners.forEach(p => {
      const pct = p.progressPercentValue ?? ((p.progressPct || 0) * 100);
      csv += `${esc(p.name)},${Number(p.targetLiabilityLkr || 0).toFixed(2)},${Number(p.actualPaidLkr || 0).toFixed(2)},${Number(p.remainingDueLkr || 0).toFixed(2)},${Number(pct).toFixed(2)}%,${esc(p.statusLabel)}\r\n`;
    });
    csv += `\r\n`;

    csv += `ITEMIZED MACHINERY MASTER & OWNERSHIP SCHEDULE (${items.length} SKUs)\r\n`;
    csv += `Source SKU,Mapped Global ID,Brand,Model,Unit,Qty,Unit USD,LKR Base Unit,Source Override LKR,Supplier Cost LKR,Est Tax LKR,Est Landed Cost LKR,Ownership,Mapping Status\r\n`;
    items.forEach(item => {
      csv += [
        item.sourceSku || item.sku,
        item.globalMachineId || '',
        item.brand || 'Not Specified',
        item.model,
        item.unit || 'SETS',
        item.qtyOrdered || 0,
        item.unitFobUsd || 0,
        item.lkrBaseUnitCost || 0,
        item.sourceCostOverrideLkr || 0,
        Number(item.totalSupplierCostLkr || 0).toFixed(2),
        Number(item.totalEstimatedTaxLkr || 0).toFixed(2),
        Number(item.estimatedLandedCostLkr || item.allocatedLandedCostLkr || 0).toFixed(2),
        item.ownershipCategory || 'SHARED',
        item.mappingStatus || ''
      ].map(esc).join(',') + '\r\n';
    });
    csv += `\r\n`;

    csv += `OVERSEAS INTERMEDIARY RECONCILIATION (VERIFIED LEDGER)\r\n`;
    csv += `Intermediary,Route,Cash Given (LKR),Foreign Settled,LKR Settled,Net Balance (LKR),Status\r\n`;
    intermediaries.forEach(i => {
      csv += `${esc(i.name)},${esc(i.country)},${i.totalCashGivenLkr},${i.foreignAmountSettled} ${i.operatingCurrency},${i.totalSettledLkr},${i.netBalanceLkr},${esc(i.status)}\r\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `China_Import_Settlement_${(shipment.shipmentNo || shipment.id).replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-carbon-900 border border-carbon-700 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">

        {/* Top Modal Controls */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-carbon-800 bg-carbon-950/90 print:hidden shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">
                Official China Import & Settlement Statement
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                Shipment {shipment.shipmentNo} • A4 Executive Audit & Full Schedule
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2 bg-carbon-800 hover:bg-carbon-700 text-slate-200 border border-carbon-700 rounded-xl text-xs font-bold transition flex items-center gap-2"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>Export Complete CSV</span>
            </button>

            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-indigo-950/40"
            >
              <Printer className="w-4 h-4" />
              <span>Print A4 Document</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-carbon-800 rounded-xl transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-900/60 print:p-0 print:bg-white print:overflow-visible">
          <div
            id="printable-document"
            className="w-full max-w-[210mm] mx-auto bg-white text-slate-900 p-8 sm:p-10 rounded-2xl shadow-2xl print:shadow-none print:rounded-none print:p-6 print:m-0 border border-slate-200 print:border-none font-sans text-sm"
          >
            {/* Header / Brand */}
            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-5">
              <div className="flex items-center gap-4">
                <CompanyLogo className="w-16 h-16 flex-shrink-0" />
                <div>
                  <h1 className="font-display font-black text-3xl tracking-tight text-slate-950 uppercase">
                    ANUJAYA ENTERPRISES
                  </h1>
                  <p className="text-xs font-semibold text-slate-600 tracking-wide">
                    INDUSTRIAL APPAREL MACHINERY CONSORTIUM & GLOBAL IMPORT LOGISTICS
                  </p>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    200/2B/1, Pahala Kosgama, Kosgama, Sri Lanka • Hotline: 077 412 7702 • Reg: PV/WP/78412
                  </p>
                </div>
              </div>

              <div className="text-right flex flex-col items-end">
                <span className="px-2.5 py-1 bg-slate-950 text-white font-mono font-bold text-xs uppercase rounded">
                  FINANCIAL AUDIT STATEMENT
                </span>
                <span className="font-mono text-sm font-bold text-slate-800 mt-1">
                  REF: {shipment.shipmentNo}
                </span>
                <MockBarcode code={shipment.shipmentNo} />
              </div>
            </div>

            {/* Subject Banner */}
            <div className="my-5 p-4 bg-slate-100 rounded-xl border border-slate-300 flex items-center justify-between">
              <div>
                <span className="text-xs uppercase tracking-wider font-bold text-slate-500 block">
                  Subject Document
                </span>
                <span className="font-bold text-lg text-slate-950">
                  China Import & Partnership Settlement Reconciliation
                </span>
              </div>
              <div className="text-right font-mono text-sm text-slate-700">
                <span>Date: <strong>{new Date().toISOString().slice(0, 10)}</strong></span>
                <span className="block text-xs text-slate-500">
                  SKUs: {summary.totalSkuCount ?? items.length} • Units: {totalUnits}
                </span>
              </div>
            </div>

            {/* Shipment Metadata */}
            <div className="grid grid-cols-4 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm mb-5 font-mono">
              <div>
                <span className="text-xs text-slate-500 block">Shipment No:</span>
                <strong className="text-slate-900 text-base">{shipment.shipmentNo}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Total Units / SKUs:</span>
                <strong className="text-slate-900 text-base">{totalUnits} / {summary.totalSkuCount ?? items.length}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Total FOB USD:</span>
                <strong className="text-slate-900 text-base">${formatUSD(summary.totalListedFobUsd ?? shipment.fobUsd ?? 0)}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Exchange Rate:</span>
                <strong className="text-slate-900 text-base">{Number(summary.budgetUsdRate ?? shipment.budgetUsdRate ?? 330).toFixed(2)} LKR</strong>
              </div>
            </div>

            {/* 1. Executive Financial Position */}
            <div className="mb-6">
              <h4 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
                1. Executive Financial Position (Supplier Cost vs Estimated Tax vs Balance)
              </h4>
              <div className="grid grid-cols-5 gap-2 text-center font-mono">
                <div className="p-2.5 bg-slate-100 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-500 uppercase block font-bold">Supplier Cost</span>
                  <strong className="text-sm text-slate-950 font-bold block mt-1">
                    {formatLKR(totalSupplierCostLkr)}
                  </strong>
                  <span className="text-[11px] text-slate-500 block mt-0.5">Excl. Est. Tax</span>
                </div>

                <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-200">
                  <span className="text-[11px] text-amber-800 uppercase block font-bold">Est. Tax Total</span>
                  <strong className="text-sm text-amber-950 font-bold block mt-1">
                    {formatLKR(estimatedTaxTotalLkr)}
                  </strong>
                  <span className="text-[11px] text-amber-600 block mt-0.5">Per-Unit Estimates</span>
                </div>

                <div className="p-2.5 bg-indigo-50 rounded-lg border border-indigo-200">
                  <span className="text-[11px] text-indigo-800 uppercase block font-bold">Est. Landed Cost</span>
                  <strong className="text-sm text-indigo-950 font-bold block mt-1">
                    {formatLKR(estimatedLandedTotalLkr)}
                  </strong>
                  <span className="text-[11px] text-indigo-600 block mt-0.5">Supplier + Tax</span>
                </div>

                <div className="p-2.5 bg-emerald-50 rounded-lg border border-emerald-200">
                  <span className="text-[11px] text-emerald-800 uppercase block font-bold">Paid to Supplier</span>
                  <strong className="text-sm text-emerald-950 font-bold block mt-1">
                    {formatLKR(totalSettledToChinaLkr)}
                  </strong>
                  <span className="text-[11px] text-emerald-700 block mt-0.5">{Number(summary.totalPaymentProgressPct ?? 0).toFixed(2)}% Paid</span>
                </div>

                <div className="p-2.5 bg-rose-50 rounded-lg border border-rose-200">
                  <span className="text-[11px] text-rose-800 uppercase block font-bold">Remaining Due</span>
                  <strong className="text-sm text-rose-950 font-bold block mt-1">
                    {formatLKR(remainingSupplierBalanceLkr)}
                  </strong>
                  <span className="text-[11px] text-rose-600 block mt-0.5">Supplier Payable</span>
                </div>
              </div>
            </div>

            {/* 2. Ownership & Partner Allocation */}
            <div className="mb-6 space-y-4">
              {isItemOwnership && (
                <div>
                  <h4 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
                    2. Item Ownership Allocation (Shared 50/50 vs Global 100% Exclusive)
                  </h4>
                  <table className="w-full text-[13px] border border-slate-300 font-mono">
                    <thead className="bg-slate-100 border-b border-slate-300 text-slate-700 text-xs">
                      <tr>
                        <th className="py-2 px-2 text-left">Category</th>
                        <th className="py-2 px-2 text-right">SKUs</th>
                        <th className="py-2 px-2 text-right">Units</th>
                        <th className="py-2 px-2 text-right">Supplier Cost (LKR)</th>
                        <th className="py-2 px-2 text-right">Anujaya Share</th>
                        <th className="py-2 px-2 text-right">Global Share</th>
                        <th className="py-2 px-2 text-right">Est. Tax</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      <tr>
                        <td className="py-2 px-2 font-bold">Shared Machines (50/50)</td>
                        <td className="py-2 px-2 text-right">{summary.sharedSkuCount || 0}</td>
                        <td className="py-2 px-2 text-right">{summary.sharedUnits || 0}</td>
                        <td className="py-2 px-2 text-right font-bold">{formatLKR(summary.sharedSupplierCostLkr || 0)}</td>
                        <td className="py-2 px-2 text-right">{formatLKR((summary.sharedSupplierCostLkr || 0) * 0.5)}</td>
                        <td className="py-2 px-2 text-right">{formatLKR((summary.sharedSupplierCostLkr || 0) * 0.5)}</td>
                        <td className="py-2 px-2 text-right">{formatLKR(summary.sharedEstimatedTaxLkr || 0)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 px-2 font-bold">Global Exclusive (0/100)</td>
                        <td className="py-2 px-2 text-right">{summary.globalExclusiveSkuCount || 0}</td>
                        <td className="py-2 px-2 text-right">{summary.globalExclusiveUnits || 0}</td>
                        <td className="py-2 px-2 text-right font-bold">{formatLKR(summary.globalExclusiveSupplierCostLkr || 0)}</td>
                        <td className="py-2 px-2 text-right">{formatLKR(0)}</td>
                        <td className="py-2 px-2 text-right">{formatLKR(summary.globalExclusiveSupplierCostLkr || 0)}</td>
                        <td className="py-2 px-2 text-right">{formatLKR(summary.globalExclusiveEstimatedTaxLkr || 0)}</td>
                      </tr>
                      <tr className="bg-slate-100 font-bold">
                        <td className="py-2 px-2">COMBINED TOTAL</td>
                        <td className="py-2 px-2 text-right">{summary.totalSkuCount ?? items.length}</td>
                        <td className="py-2 px-2 text-right">{totalUnits}</td>
                        <td className="py-2 px-2 text-right">{formatLKR(totalSupplierCostLkr)}</td>
                        <td className="py-2 px-2 text-right">{formatLKR(summary.anujayaPayableShareLkr || 0)}</td>
                        <td className="py-2 px-2 text-right">{formatLKR(summary.globalPayableShareLkr || 0)}</td>
                        <td className="py-2 px-2 text-right">{formatLKR(estimatedTaxTotalLkr)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              <div>
                <h4 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
                  3. Partner Settlement Status & Global Priority Waterfall
                </h4>
                <table className="w-full text-[13px] border border-slate-300 font-mono mb-3">
                  <thead className="bg-slate-100 border-b border-slate-300 text-slate-700 text-xs">
                    <tr>
                      <th className="py-2 px-2 text-left">Partner Entity</th>
                      <th className="py-2 px-2 text-right">Payable Share (LKR)</th>
                      <th className="py-2 px-2 text-right">Paid So Far (LKR)</th>
                      <th className="py-2 px-2 text-right">Remaining Due (LKR)</th>
                      <th className="py-2 px-2 text-right">Progress %</th>
                      <th className="py-2 px-2 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {partners.map((p, idx) => {
                      const pct = p.progressPercentValue ?? ((p.progressPct || 0) * 100);
                      return (
                        <tr key={idx}>
                          <td className="py-2 px-2 font-bold text-slate-900">{p.name}</td>
                          <td className="py-2 px-2 text-right">{formatLKR(p.targetLiabilityLkr)}</td>
                          <td className="py-2 px-2 text-right font-bold text-emerald-700">{formatLKR(p.actualPaidLkr)}</td>
                          <td className="py-2 px-2 text-right font-bold text-rose-700">{formatLKR(p.remainingDueLkr)}</td>
                          <td className="py-2 px-2 text-right font-bold">{Number(pct).toFixed(2)}%</td>
                          <td className="py-2 px-2 text-center">
                            <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                              p.isFullySettled ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {p.statusLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {isItemOwnership && (
                  <table className="w-full text-[12px] border border-slate-300 font-mono">
                    <thead className="bg-slate-100 border-b border-slate-300 text-slate-700">
                      <tr>
                        <th className="py-1.5 px-2 text-left">Global Appearance Priority Allocation</th>
                        <th className="py-1.5 px-2 text-right">Payable (LKR)</th>
                        <th className="py-1.5 px-2 text-right">Priority Paid</th>
                        <th className="py-1.5 px-2 text-right">Remaining Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      <tr>
                        <td className="py-1.5 px-2 font-bold">1. Global 100% Exclusive Machines</td>
                        <td className="py-1.5 px-2 text-right">{formatLKR(priority.exclusivePayableLkr || 0)}</td>
                        <td className="py-1.5 px-2 text-right text-emerald-700 font-bold">{formatLKR(priority.exclusivePaidLkr || 0)}</td>
                        <td className="py-1.5 px-2 text-right text-rose-700 font-bold">{formatLKR(priority.exclusiveRemainingLkr || 0)}</td>
                      </tr>
                      <tr>
                        <td className="py-1.5 px-2 font-bold">2. Global 50% Share of Shared Machines</td>
                        <td className="py-1.5 px-2 text-right">{formatLKR(priority.sharedPayableLkr || 0)}</td>
                        <td className="py-1.5 px-2 text-right text-emerald-700 font-bold">{formatLKR(priority.sharedPaidLkr || 0)}</td>
                        <td className="py-1.5 px-2 text-right text-rose-700 font-bold">{formatLKR(priority.sharedRemainingLkr || 0)}</td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* 4. Itemized 30-SKU Schedule */}
            <div className="mb-6">
              <h4 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
                4. Imported Machinery Master & Cost Schedule ({items.length} SKUs / {totalUnits} Units)
              </h4>
              <table className="w-full text-[11px] border border-slate-300 font-mono">
                <thead className="bg-slate-100 border-b border-slate-300 text-slate-700">
                  <tr>
                    <th className="py-1.5 px-2 text-left">SKU</th>
                    <th className="py-1.5 px-2 text-left">Brand / Model</th>
                    <th className="py-1.5 px-1.5 text-right">Qty</th>
                    <th className="py-1.5 px-2 text-right">USD</th>
                    <th className="py-1.5 px-2 text-right">Supplier LKR</th>
                    <th className="py-1.5 px-2 text-right">Est. Tax</th>
                    <th className="py-1.5 px-2 text-right">Est. Landed</th>
                    <th className="py-1.5 px-2 text-center">Ownership</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-1 px-2 font-bold">
                        {item.sourceSku || item.sku}
                        {item.globalMachineId && item.globalMachineId !== (item.sourceSku || item.sku) && (
                          <span className="block text-[9px] text-amber-700">→ {item.globalMachineId}</span>
                        )}
                      </td>
                      <td className="py-1 px-2">
                        <strong>{item.brand || 'Not Specified'}</strong> {item.model}
                      </td>
                      <td className="py-1 px-1.5 text-right font-bold">{item.qtyOrdered}</td>
                      <td className="py-1 px-2 text-right">${item.unitFobUsd}</td>
                      <td className="py-1 px-2 text-right font-bold">{formatLKR(item.totalSupplierCostLkr ?? 0)}</td>
                      <td className="py-1 px-2 text-right">{formatLKR(item.totalEstimatedTaxLkr ?? 0)}</td>
                      <td className="py-1 px-2 text-right font-bold">{formatLKR(item.estimatedLandedCostLkr ?? item.allocatedLandedCostLkr ?? 0)}</td>
                      <td className="py-1 px-2 text-center">{item.ownershipCategory || 'SHARED'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 5. Intermediaries & Audit Summary */}
            <div className="mb-6">
              <h4 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2 border-b border-slate-300 pb-1">
                5. Intermediaries & Audit Reconciliation Notes
              </h4>
              <div className="text-xs font-mono text-slate-700 flex justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <span>Verified Intermediary Payable: <strong>{formatLKR(summary.totalOwedToIntermediariesLkr ?? 0)} LKR</strong></span>
                <span>Open Audit Review Flags: <strong>{reviewFlags.filter(f => f.status !== 'Resolved').length} / {reviewFlags.length}</strong></span>
              </div>
            </div>

            {/* Signatures Block */}
            <div className="pt-8 border-t border-slate-300 mt-6 grid grid-cols-3 gap-6 text-center text-sm">
              <div>
                <div className="h-14 border-b border-dashed border-slate-400 flex items-end justify-center pb-1">
                  <span className="font-script text-lg text-slate-700">H.M.K. Anujaya</span>
                </div>
                <span className="font-bold text-slate-900 block mt-1">Prepared By</span>
                <span className="text-xs text-slate-500 font-mono">Senior Accountant / Finance Lead</span>
              </div>

              <div>
                <div className="h-14 border-b border-dashed border-slate-400 flex items-center justify-center">
                  <OfficialSealStamp text="ANUJAYA ENTERPRISES AUDITED" className="w-16 h-16 opacity-85" />
                </div>
                <span className="font-bold text-slate-900 block mt-1">Internal Audit Certification</span>
                <span className="text-xs text-slate-500 font-mono">Consortium Compliance Desk</span>
              </div>

              <div>
                <div className="h-14 border-b border-dashed border-slate-400 flex items-end justify-center pb-1">
                  <span className="font-script text-lg text-slate-700">K.A. Anujaya</span>
                </div>
                <span className="font-bold text-slate-900 block mt-1">Authorized Director</span>
                <span className="text-xs text-slate-500 font-mono">Managing Director, Anujaya Enterprises</span>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-slate-200 text-xs text-slate-400 font-mono flex items-center justify-between">
              <span>Checksum: {shipment.importMetadata?.workbookChecksum?.slice(0, 16) || shipment.shipmentNo}</span>
              <span>Generated via Anujaya ERP • Confidential Financial Document</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
