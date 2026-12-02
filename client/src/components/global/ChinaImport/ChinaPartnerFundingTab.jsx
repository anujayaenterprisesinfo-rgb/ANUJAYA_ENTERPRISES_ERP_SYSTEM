import React from 'react';
import {
  Users,
  PlusCircle,
  FileText,
  AlertCircle,
  Pencil,
  Trash2,
  ShieldCheck,
  Info
} from 'lucide-react';
import { formatLKR } from '../../../utils/formatters';

export function ChinaPartnerFundingTab({ shipment, onOpenPartnerReceiptModal, onEditPartnerReceipt, onDeletePartnerReceipt }) {
  if (!shipment) return null;

  const receipts = shipment.partnerReceipts || [];
  const summary = shipment.financialSummary || {};
  const isItemOwnership = summary.settlementMode === 'item_ownership' || shipment.settlementMode === 'item_ownership';
  const partners = summary.partnersSummary || [];
  const snapshot = summary.reportedSnapshot || shipment.reportedSettlementSnapshot || {};
  const priority = summary.globalPriorityAllocation || {};

  const globalPartner = partners.find(p => p.partnerKey === 'GLOBAL' || (p.name || '').includes('Global')) || {};
  const anujayaPartner = partners.find(p => p.partnerKey === 'ANUJAYA' || (p.name || '').toLowerCase().includes('anujaya')) || {};

  const globalTargetLkr = Number(globalPartner.targetLiabilityLkr ?? summary.globalPayableShareLkr ?? 0);
  const globalPaidLkr = Number(globalPartner.actualPaidLkr ?? summary.globalPaidSoFarLkr ?? 0);
  const globalRemainingDue = Number(globalPartner.remainingDueLkr ?? summary.globalRemainingDueLkr ?? Math.max(0, globalTargetLkr - globalPaidLkr));
  const globalProgress = Number(globalPartner.progressPercentValue ?? summary.globalProgressPct ?? (globalTargetLkr > 0 ? (globalPaidLkr / globalTargetLkr) * 100 : 0));

  return (
    <div className="space-y-6">

      {/* Top Funding Summary Header */}
      <div className="p-6 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-400" />
              <span>Partner Settlement & Global Priority Allocation</span>
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Tracking partner payable obligations, reported historical snapshot, and post-import inward receipts for {shipment.shipmentNo}
            </p>
          </div>

          <button
            onClick={onOpenPartnerReceiptModal}
            className="px-4 py-2.5 bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 text-white rounded-xl text-xs font-bold font-mono transition flex items-center gap-2 shadow-lg shadow-sky-950/40"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record Inward Funding Receipt</span>
          </button>
        </div>

        {/* Side-by-Side Partner Settlement Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 font-mono">
          {/* Global Appearance */}
          <div className="p-4 rounded-2xl bg-carbon-950 border border-sky-800/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-sky-300">
                {globalPartner.name || 'Global Appearance (Pvt) Ltd'}
              </span>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-950 border border-amber-800 text-amber-300 font-bold">
                {globalRemainingDue <= 0 ? '✓ Fully Settled' : `${globalProgress.toFixed(2)}% Paid`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <span className="text-[10px] text-slate-500 block">Payable Share</span>
                <strong className="text-white">{formatLKR(globalTargetLkr)}</strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Paid So Far</span>
                <strong className="text-sky-300">{formatLKR(globalPaidLkr)}</strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Remaining Due</span>
                <strong className={globalRemainingDue > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                  {formatLKR(globalRemainingDue)}
                </strong>
              </div>
            </div>
            <div className="w-full h-2 rounded-full bg-carbon-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-500 transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, globalProgress))}%` }}
              />
            </div>
            <div className="text-[10px] text-slate-400 flex justify-between">
              <span>Historical Reported: {formatLKR(snapshot.globalReportedPaidLkr ?? 0)}</span>
              <span>Verified New Receipts: {formatLKR(summary.verifiedNewGlobalReceiptsLkr ?? 0)}</span>
            </div>
          </div>

          {/* Anujaya Enterprises */}
          <div className="p-4 rounded-2xl bg-carbon-950 border border-emerald-800/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-emerald-300">
                {anujayaPartner.name || 'Anujaya Enterprises'}
              </span>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-800 text-emerald-300 font-bold">
                {anujayaPartner.statusLabel || '✓ Settled'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <span className="text-[10px] text-slate-500 block">Payable Share (50% Shared)</span>
                <strong className="text-white">{formatLKR(anujayaPartner.targetLiabilityLkr ?? summary.anujayaPayableShareLkr ?? 0)}</strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Paid So Far</span>
                <strong className="text-emerald-300">{formatLKR(anujayaPartner.actualPaidLkr ?? summary.anujayaPaidSoFarLkr ?? 0)}</strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Remaining Due</span>
                <strong className="text-emerald-400">{formatLKR(anujayaPartner.remainingDueLkr ?? summary.anujayaRemainingDueLkr ?? 0)}</strong>
              </div>
            </div>
            <div className="w-full h-2 rounded-full bg-carbon-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, Number(anujayaPartner.progressPercentValue ?? summary.anujayaProgressPct ?? 0)))}%` }}
              />
            </div>
            <div className="text-[10px] text-slate-400 flex justify-between">
              <span>Historical Reported: {formatLKR(snapshot.anujayaReportedPaidLkr ?? 0)}</span>
              <span>Verified New Receipts: {formatLKR(summary.verifiedNewAnujayaReceiptsLkr ?? 0)}</span>
            </div>
          </div>
        </div>

        {/* Global Priority Allocation Breakdown (Item Ownership mode) */}
        {isItemOwnership && (
          <div className="p-4 rounded-2xl bg-carbon-950 border border-carbon-800 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-purple-400" />
                <span>Global Appearance Priority Allocation (Exclusive First, Shared Second)</span>
              </span>
              <span className="text-[10px] text-slate-400">Priority waterfall applied automatically</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-carbon-900 border border-purple-800/40 space-y-1">
                <div className="flex justify-between font-bold">
                  <span className="text-purple-300">Priority 1: Global 100% Exclusive</span>
                  <span className="text-white">{formatLKR(priority.exclusivePayableLkr ?? 0)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Priority Allocated Paid: <strong className="text-emerald-400">{formatLKR(priority.exclusivePaidLkr ?? 0)}</strong></span>
                  <span>Remaining: <strong className="text-amber-300">{formatLKR(priority.exclusiveRemainingLkr ?? 0)}</strong></span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-carbon-900 border border-sky-800/40 space-y-1">
                <div className="flex justify-between font-bold">
                  <span className="text-sky-300">Priority 2: Global 50% Share of Shared</span>
                  <span className="text-white">{formatLKR(priority.sharedPayableLkr ?? 0)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Priority Allocated Paid: <strong className="text-emerald-400">{formatLKR(priority.sharedPaidLkr ?? 0)}</strong></span>
                  <span>Remaining: <strong className="text-rose-400">{formatLKR(priority.sharedRemainingLkr ?? 0)}</strong></span>
                </div>
              </div>
            </div>
            {Number(priority.overpaymentLkr || 0) > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-950/50 border border-amber-800 text-amber-300 text-[11px] flex justify-between">
                <span>Excess Overpayment Balance (Above Combined Global Payable):</span>
                <strong>{formatLKR(priority.overpaymentLkr)}</strong>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reported Historical Settlement Snapshot Banner */}
      {Number(snapshot.totalReportedPaidLkr || 0) > 0 && (
        <div className="p-5 rounded-3xl bg-amber-950/20 border border-amber-800/50 space-y-2 font-mono text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-amber-300 flex items-center gap-2">
              <Info className="w-4 h-4" />
              <span>{snapshot.asOfLabel || 'Reported Historical Settlement — Excel Meeting Summary'}</span>
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950 border border-amber-800 text-amber-300">
              Source Summary (No Fabricated Receipts)
            </span>
          </div>
          <p className="text-[11px] text-slate-300">
            Historical paid figures imported directly from sheet <strong className="text-white">{snapshot.sourceWorksheet || 'China Payment & Settlement'}</strong>:
            Global Appearance <strong className="text-sky-300">{formatLKR(snapshot.globalReportedPaidLkr)}</strong> +
            Anujaya Enterprises <strong className="text-emerald-300">{formatLKR(snapshot.anujayaReportedPaidLkr)}</strong> =
            Total <strong className="text-white">{formatLKR(snapshot.totalReportedPaidLkr)}</strong>. Individual bank slips should only be logged below for new verified receipts without double-counting historical totals.
          </p>
        </div>
      )}

      {/* Official Post-Import Inward Receipts Table */}
      <div className="p-6 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-display font-black text-sm text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-400" />
            <span>Verified Partner Receipts Log (New Post-Import Tranches)</span>
          </h4>
          <span className="text-xs text-slate-400 font-mono">
            {receipts.length} Verified Receipt Entries
          </span>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-carbon-800 bg-carbon-950 font-mono text-xs">
          <table className="w-full text-left divide-y divide-carbon-800">
            <thead className="bg-carbon-900/90 text-slate-400 text-[10px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-3">Receipt ID</th>
                <th className="py-3 px-3">Date Received</th>
                <th className="py-3 px-4">Partner Entity</th>
                <th className="py-3 px-3">Payment Method</th>
                <th className="py-3 px-4">Bank Reference / Account Details</th>
                <th className="py-3 px-3 text-right">Amount (LKR)</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4">Notes</th>
                <th className="py-3 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-carbon-800 text-slate-300">
              {receipts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    No individual post-import partner receipts recorded yet. Historical summary payments are tracked in the Reported Snapshot banner above.
                  </td>
                </tr>
              ) : (
                receipts.map((r, idx) => (
                  <tr key={idx} className="hover:bg-carbon-900/50 transition">
                    <td className="py-3 px-3 font-bold text-sky-400">{r.receiptId}</td>
                    <td className="py-3 px-3 text-slate-300">{r.date}</td>
                    <td className="py-3 px-4 font-bold text-white">{r.partnerName}</td>
                    <td className="py-3 px-3 text-slate-300">{r.paymentMethod}</td>
                    <td className="py-3 px-4 text-slate-400 truncate max-w-xs">{r.reference || 'Bank Transfer'}</td>
                    <td className="py-3 px-3 text-right font-bold text-emerald-400 text-sm">
                      {formatLKR(r.amountLkr)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 border border-emerald-800 text-emerald-300">
                        {r.status || 'Confirmed'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-[11px] truncate max-w-xs">{r.notes}</td>
                    <td className="py-3 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => onEditPartnerReceipt && onEditPartnerReceipt(r)}
                          title="Edit Receipt"
                          className="p-1.5 rounded-lg bg-sky-950/80 border border-sky-800/60 text-sky-400 hover:bg-sky-900 hover:text-sky-300 transition"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => onDeletePartnerReceipt && onDeletePartnerReceipt(r.id)}
                          title="Delete Receipt"
                          className="p-1.5 rounded-lg bg-rose-950/80 border border-rose-800/60 text-rose-400 hover:bg-rose-900 hover:text-rose-300 transition"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="p-3.5 bg-carbon-950 border border-carbon-800 rounded-xl text-xs font-mono text-slate-400 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            <strong>Financial Control Rule:</strong> Historical reported totals and newly recorded partner receipts are reconciled strictly without double-counting, and supplier remittances must be recorded independently in Supplier Outflows.
          </span>
        </div>
      </div>

    </div>
  );
}
