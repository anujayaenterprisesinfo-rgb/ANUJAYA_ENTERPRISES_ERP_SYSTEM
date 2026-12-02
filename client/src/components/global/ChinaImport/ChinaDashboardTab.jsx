import React from 'react';
import {
  Send,
  Wallet,
  Users,
  ArrowDownRight,
  Clock,
  Scale,
  PlusCircle,
  Handshake,
  AlertCircle,
  Layers,
  ShieldCheck
} from 'lucide-react';
import { formatLKR, formatUSD } from '../../../utils/formatters';

export function ChinaDashboardTab({
  shipment,
  onOpenPartnerReceiptModal,
  onOpenSupplierPaymentModal,
  onOpenIntermediaryAdvanceModal,
  setActiveSubTab
}) {
  if (!shipment) return null;

  const summary = shipment.financialSummary || {};
  const isItemOwnership = summary.settlementMode === 'item_ownership' || shipment.settlementMode === 'item_ownership';
  const partners = summary.partnersSummary || [];
  const intermediaries = summary.intermediariesSummary || [];
  const reviewFlags = shipment.historicalReviewFlags || [];
  const openFlagsCount = reviewFlags.filter(f => f.status !== 'Resolved').length;

  const totalSupplierCostLkr = Number(summary.totalSupplierCostLkr ?? 0);
  const estimatedTaxTotalLkr = Number(summary.estimatedTaxTotalLkr ?? summary.budgetCustomsLkr ?? 0);
  const estimatedLandedCostTotalLkr = Number(summary.estimatedLandedCostTotalLkr ?? summary.totalBudgetLkr ?? 0);
  const totalSettledToChinaLkr = Number(summary.totalSettledToChinaLkr ?? 0);
  const remainingSupplierLkr = Number(summary.remainingSupplierBalanceLkr ?? summary.remainingTotalLiabilityLkr ?? 0);
  const paymentProgressPct = Number(summary.totalPaymentProgressPct ?? 0);
  const priority = summary.globalPriorityAllocation || {};

  return (
    <div className="space-y-6">

      {/* 1. Live Executive Financial Position - 5 Major KPI Cards */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <h3 className="font-display font-black text-xs uppercase tracking-wider text-slate-300">
              1. Live Executive Financial Position & Settlement Summary (LKR)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isItemOwnership && (
              <span className="text-[10px] font-mono text-indigo-300 bg-indigo-950/70 px-2.5 py-0.5 rounded-full border border-indigo-800/80">
                {summary.totalSkuCount || (shipment.items || []).length} SKUs • {summary.totalUnits || shipment.totalUnits || 0} Units
              </span>
            )}
            <span className="text-[10px] font-mono text-slate-400 bg-carbon-800/80 px-2.5 py-0.5 rounded-full border border-carbon-700">
              FOB USD {formatUSD(summary.fobUsd ?? shipment.fobUsd ?? 0)} @ {Number(summary.budgetUsdRate ?? shipment.budgetUsdRate ?? 330).toFixed(2)} LKR
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Card 1: Total China Supplier Cost (Excluding Tax) */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-carbon-900 via-carbon-900 to-carbon-950 border border-carbon-800 hover:border-slate-700 transition relative overflow-hidden group shadow-lg">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-[10px] uppercase font-bold tracking-wider">China Supplier Cost</span>
              <div className="p-1.5 rounded-lg bg-carbon-800 text-slate-300">
                <Scale className="w-4 h-4" />
              </div>
            </div>
            <div className="font-mono font-black text-lg text-white group-hover:text-sky-300 transition">
              {formatLKR(totalSupplierCostLkr)}
            </div>
            <div className="mt-2 text-[10px] text-slate-400 font-mono space-y-0.5">
              <div>Excl. Est. Tax ({formatLKR(estimatedTaxTotalLkr)})</div>
              {Number(summary.sourceCostAdjustmentLkr || 0) !== 0 && (
                <div className="text-amber-400">Source Override: +{formatLKR(summary.sourceCostAdjustmentLkr)}</div>
              )}
            </div>
          </div>

          {/* Card 2: Estimated Total Landed Cost */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950/40 via-carbon-900 to-carbon-950 border border-indigo-800/40 hover:border-indigo-600/60 transition relative overflow-hidden group shadow-lg">
            <div className="flex items-center justify-between text-indigo-400 mb-2">
              <span className="text-[10px] uppercase font-bold tracking-wider">Est. Landed Cost</span>
              <div className="p-1.5 rounded-lg bg-indigo-950/80 text-indigo-400 border border-indigo-800/60">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div className="font-mono font-black text-lg text-indigo-300">
              {formatLKR(estimatedLandedCostTotalLkr)}
            </div>
            <div className="mt-2 text-[10px] text-indigo-300/80 font-mono">
              Supplier + Est. Tax ({formatLKR(estimatedTaxTotalLkr)})
            </div>
          </div>

          {/* Card 3: Global Appearance Paid */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-sky-950/40 via-carbon-900 to-carbon-950 border border-sky-800/40 hover:border-sky-600/60 transition relative overflow-hidden group shadow-lg">
            <div className="flex items-center justify-between text-sky-400 mb-2">
              <span className="text-[10px] uppercase font-bold tracking-wider">
                {isItemOwnership ? 'Global Paid So Far' : 'Received from Global'}
              </span>
              <div className="p-1.5 rounded-lg bg-sky-950/80 text-sky-400 border border-sky-800/60">
                <ArrowDownRight className="w-4 h-4" />
              </div>
            </div>
            <div className="font-mono font-black text-lg text-sky-300">
              {formatLKR(summary.globalPaidSoFarLkr ?? summary.totalReceivedFromGlobal ?? 0)}
            </div>
            <div className="mt-2 text-[10px] text-sky-400/80 font-mono">
              {isItemOwnership
                ? `${Number(summary.globalProgressPct || 0).toFixed(2)}% of ${formatLKR(summary.globalPayableShareLkr || 0)}`
                : `Global Inflow: ${(shipment.partnerReceipts || []).length} Tranche`}
            </div>
          </div>

          {/* Card 4: Total Settled to China Supplier */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-950/40 via-carbon-900 to-carbon-950 border border-emerald-800/40 hover:border-emerald-600/60 transition relative overflow-hidden group shadow-lg">
            <div className="flex items-center justify-between text-emerald-400 mb-2">
              <span className="text-[10px] uppercase font-bold tracking-wider">Total Paid to Supplier</span>
              <div className="p-1.5 rounded-lg bg-emerald-950/80 text-emerald-400 border border-emerald-800/60">
                <Send className="w-4 h-4" />
              </div>
            </div>
            <div className="font-mono font-black text-lg text-emerald-300">
              {formatLKR(totalSettledToChinaLkr)}
            </div>
            <div className="mt-2 text-[10px] text-emerald-400/80 font-mono">
              Progress: {paymentProgressPct.toFixed(2)}% Reconciled
            </div>
          </div>

          {/* Card 5: Remaining Supplier Balance */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-rose-950/40 via-carbon-900 to-carbon-950 border border-rose-800/40 hover:border-rose-600/60 transition relative overflow-hidden group shadow-lg">
            <div className="flex items-center justify-between text-rose-400 mb-2">
              <span className="text-[10px] uppercase font-bold tracking-wider">Remaining Supplier Due</span>
              <div className="p-1.5 rounded-lg bg-rose-950/80 text-rose-400 border border-rose-800/60">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="font-mono font-black text-lg text-rose-300">
              {formatLKR(remainingSupplierLkr)}
            </div>
            <div className="mt-2 text-[10px] text-rose-400/80 font-mono">
              FOB Equiv Rem: ~${(summary.remainingSupplierFobUsd || 0).toLocaleString()} USD
            </div>
          </div>
        </div>
      </div>

      {/* Item-Level Ownership Split & Global Priority Allocation (when item_ownership mode) */}
      {isItemOwnership && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Shared vs Global Exclusive Cost Allocation */}
          <div className="p-5 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between">
              <h4 className="font-display font-black text-sm text-white font-sans flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                <span>Item Ownership & Supplier Cost Allocation</span>
              </h4>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-indigo-950 border border-indigo-800 text-indigo-300 font-bold">
                {summary.totalSkuCount} SKUs / {summary.totalUnits} Units
              </span>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-carbon-800 bg-carbon-950">
              <table className="w-full text-left divide-y divide-carbon-800">
                <thead className="bg-carbon-900 text-slate-400 text-[10px] uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-2 text-right">SKUs / Units</th>
                    <th className="py-2.5 px-3 text-right">Supplier Cost</th>
                    <th className="py-2.5 px-3 text-right">Anujaya</th>
                    <th className="py-2.5 px-3 text-right">Global</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-carbon-800 text-slate-300">
                  <tr>
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-sky-300 block">Shared (50/50)</span>
                      <span className="text-[10px] text-slate-500">M-01 to M-24</span>
                    </td>
                    <td className="py-2.5 px-2 text-right">{summary.sharedSkuCount} / {summary.sharedUnits}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-white">{formatLKR(summary.sharedSupplierCostLkr)}</td>
                    <td className="py-2.5 px-3 text-right text-emerald-300">{formatLKR((summary.sharedSupplierCostLkr || 0) * 0.5)}</td>
                    <td className="py-2.5 px-3 text-right text-sky-300">{formatLKR((summary.sharedSupplierCostLkr || 0) * 0.5)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-purple-300 block">Global Exclusive (0/100)</span>
                      <span className="text-[10px] text-slate-500">M-25 to M-30</span>
                    </td>
                    <td className="py-2.5 px-2 text-right">{summary.globalExclusiveSkuCount} / {summary.globalExclusiveUnits}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-white">{formatLKR(summary.globalExclusiveSupplierCostLkr)}</td>
                    <td className="py-2.5 px-3 text-right text-slate-500">{formatLKR(0)}</td>
                    <td className="py-2.5 px-3 text-right text-purple-300">{formatLKR(summary.globalExclusiveSupplierCostLkr)}</td>
                  </tr>
                  <tr className="bg-carbon-900/60 font-bold text-white">
                    <td className="py-2.5 px-3">Total China Supplier</td>
                    <td className="py-2.5 px-2 text-right">{summary.totalSkuCount} / {summary.totalUnits}</td>
                    <td className="py-2.5 px-3 text-right">{formatLKR(totalSupplierCostLkr)}</td>
                    <td className="py-2.5 px-3 text-right text-emerald-400">{formatLKR(summary.anujayaPayableShareLkr)}</td>
                    <td className="py-2.5 px-3 text-right text-sky-400">{formatLKR(summary.globalPayableShareLkr)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Global Appearance Priority Settlement Breakdown */}
          <div className="p-5 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between">
              <h4 className="font-display font-black text-sm text-white font-sans flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-sky-400" />
                <span>Global Appearance Priority Settlement Allocation</span>
              </h4>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-sky-950 border border-sky-800 text-sky-300 font-bold">
                Exclusive First Rule
              </span>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-carbon-800 bg-carbon-950">
              <table className="w-full text-left divide-y divide-carbon-800">
                <thead className="bg-carbon-900 text-slate-400 text-[10px] uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Priority Tier</th>
                    <th className="py-2.5 px-3 text-right">Payable</th>
                    <th className="py-2.5 px-3 text-right">Priority Paid</th>
                    <th className="py-2.5 px-3 text-right">Remaining Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-carbon-800 text-slate-300">
                  <tr>
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-purple-300 block">Priority 1: Global 100% Exclusive</span>
                      <span className="text-[10px] text-slate-500">Settled first (0% Anujaya / 100% Global)</span>
                    </td>
                    <td className="py-2.5 px-3 text-right">{formatLKR(priority.exclusivePayableLkr || 0)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-400">{formatLKR(priority.exclusivePaidLkr || 0)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-amber-300">{formatLKR(priority.exclusiveRemainingLkr || 0)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-sky-300 block">Priority 2: Global 50% Shared</span>
                      <span className="text-[10px] text-slate-500">Settled after Exclusive reaches 100%</span>
                    </td>
                    <td className="py-2.5 px-3 text-right">{formatLKR(priority.sharedPayableLkr || 0)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-400">{formatLKR(priority.sharedPaidLkr || 0)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-rose-400">{formatLKR(priority.sharedRemainingLkr || 0)}</td>
                  </tr>
                  <tr className="bg-carbon-900/60 font-bold text-white">
                    <td className="py-2.5 px-3">Total Global Obligation</td>
                    <td className="py-2.5 px-3 text-right">{formatLKR(priority.totalPayableLkr || 0)}</td>
                    <td className="py-2.5 px-3 text-right text-sky-300">{formatLKR(priority.totalPaidLkr || 0)}</td>
                    <td className="py-2.5 px-3 text-right text-rose-400">{formatLKR(priority.totalRemainingLkr || 0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {Number(priority.overpaymentLkr || 0) > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-950/50 border border-amber-800/70 text-amber-300 text-[11px] flex justify-between">
                <span>Recorded Excess / Overpayment Credit:</span>
                <strong>{formatLKR(priority.overpaymentLkr)}</strong>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Partner Liability & Settlement Share */}
      <div className="p-5 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="font-display font-black text-sm text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-400" />
              <span>2. Partner Liability & Settlement Share</span>
            </h4>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              {isItemOwnership
                ? 'Item-level ownership: 50/50 Shared (M-01..M-24) + 100% Global Exclusive (M-25..M-30)'
                : 'Shipment-ratio partnership contribution ledger'}
            </p>
          </div>
          <button
            onClick={onOpenPartnerReceiptModal}
            className="px-3.5 py-2 bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 text-white rounded-xl text-xs font-bold font-mono transition flex items-center gap-1.5 shadow-md shadow-sky-950/40"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Record Partner Funding</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {partners.map((partner, idx) => {
            const isGlobal = partner.partnerKey === 'GLOBAL' || partner.name.includes('Global');
            const pctValue = partner.progressPercentValue !== undefined
              ? partner.progressPercentValue
              : ((partner.progressPct || 0) * 100);

            return (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-carbon-950 border border-carbon-800 space-y-3 font-mono"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-2.5 h-2.5 rounded-full ${isGlobal ? 'bg-sky-400' : 'bg-emerald-400'}`}></div>
                    <span className="font-bold text-sm text-white">{partner.name}</span>
                  </div>
                  <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${
                    partner.isFullySettled
                      ? 'bg-emerald-950 border-emerald-800 text-emerald-400'
                      : 'bg-amber-950 border-amber-800 text-amber-300'
                  }`}>
                    {partner.statusLabel}
                  </span>
                </div>

                <div className="text-[11px] text-slate-400">
                  <span>Role: {partner.role}</span>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Settlement Progress</span>
                    <span className="font-bold text-white">{Number(pctValue).toFixed(2)}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-carbon-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${isGlobal ? 'bg-sky-500' : 'bg-emerald-500'}`}
                      style={{ width: `${Math.min(100, Math.max(0, Number(pctValue)))}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-carbon-800/80 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Payable Share</span>
                    <span className="font-bold text-slate-200">{formatLKR(partner.targetLiabilityLkr)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Paid So Far</span>
                    <span className={`font-bold ${isGlobal ? 'text-sky-300' : 'text-emerald-300'}`}>
                      {formatLKR(partner.actualPaidLkr)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Remaining Due</span>
                    <span className={`font-bold ${Number(partner.remainingDueLkr) > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {formatLKR(partner.remainingDueLkr)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Overseas Friends & Intermediaries Reconciliation Summary */}
      <div className="p-5 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="font-display font-black text-sm text-white flex items-center gap-2">
              <Handshake className="w-4 h-4 text-amber-400" />
              <span>3. Overseas Friends & Intermediary Reconciliation Ledger</span>
            </h4>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Verified post-import cash advances vs confirmed foreign remittances (zero fabricated entries)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenIntermediaryAdvanceModal}
              className="px-3.5 py-2 bg-carbon-800 hover:bg-carbon-700 text-slate-200 border border-carbon-700 rounded-xl text-xs font-bold font-mono transition flex items-center gap-1.5"
            >
              <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
              <span>Record Cash Advance</span>
            </button>
            <button
              onClick={onOpenSupplierPaymentModal}
              className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold font-mono transition flex items-center gap-1.5 shadow-md shadow-emerald-950/40"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Record China Outflow</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-carbon-800 bg-carbon-950 font-mono text-xs">
          <table className="w-full text-left divide-y divide-carbon-800">
            <thead className="bg-carbon-900/90 text-slate-400 text-[10px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Intermediary Name</th>
                <th className="py-3 px-3">Route / Currency</th>
                <th className="py-3 px-3 text-right">Cash Given by Us (LKR)</th>
                <th className="py-3 px-3 text-right">Foreign Settled</th>
                <th className="py-3 px-3 text-right">Settled to China (LKR)</th>
                <th className="py-3 px-3 text-right">Net Balance (LKR)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4">Audit Instruction</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-carbon-800 text-slate-300">
              {intermediaries.map((inter, idx) => {
                const isOwed = inter.netBalanceLkr < -0.01;
                const isSurplus = inter.netBalanceLkr > 0.01;

                return (
                  <tr key={idx} className="hover:bg-carbon-900/50 transition">
                    <td className="py-3 px-4 font-bold text-white flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-amber-400"></div>
                      <span>{inter.name}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-400">
                      <span>{inter.country} ({inter.operatingCurrency})</span>
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-slate-200">
                      {formatLKR(inter.totalCashGivenLkr)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-amber-300">
                      {inter.foreignAmountSettled.toLocaleString()} {inter.operatingCurrency}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-emerald-300">
                      {formatLKR(inter.totalSettledLkr)}
                    </td>
                    <td className={`py-3 px-3 text-right font-bold text-sm ${
                      isOwed ? 'text-rose-400' : (isSurplus ? 'text-sky-400' : 'text-slate-400')
                    }`}>
                      {formatLKR(inter.netBalanceLkr)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        isOwed
                          ? 'bg-rose-950/80 border-rose-800 text-rose-300'
                          : (isSurplus ? 'bg-sky-950/80 border-sky-800 text-sky-300' : 'bg-carbon-800 border-carbon-700 text-slate-400')
                      }`}>
                        {inter.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-400">
                      {inter.actionInstruction}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="p-3 bg-carbon-950 border border-carbon-800 rounded-xl flex items-center justify-between text-xs font-mono">
          <span className="text-slate-400">
            Combined Verified Amount Owed to Intermediaries:
          </span>
          <span className="font-bold text-rose-400 text-sm">
            {formatLKR(summary.totalOwedToIntermediariesLkr ?? 0)} LKR
          </span>
        </div>
      </div>

      {/* 4. Review & Audit Queue Banner */}
      {openFlagsCount > 0 && (
        <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-800/60 flex items-start gap-3 text-xs font-mono">
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-amber-300 block">
              Reconciliation Audit Queue ({openFlagsCount} Open Flags of {reviewFlags.length})
            </span>
            <p className="text-slate-300 text-[11px]">
              Workbook source overrides, GlobalMachine SKU mappings, blank brand entries, and historical settlement notes are ready for inspection.
            </p>
          </div>
          <button
            onClick={() => setActiveSubTab('review')}
            className="ml-auto px-3 py-1.5 bg-amber-900/60 hover:bg-amber-800 text-amber-200 border border-amber-700 rounded-lg text-[11px] font-bold transition shrink-0"
          >
            Open Review Queue
          </button>
        </div>
      )}

    </div>
  );
}
