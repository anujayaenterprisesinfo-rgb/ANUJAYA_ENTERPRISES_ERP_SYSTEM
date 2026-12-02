import React, { useState } from 'react';
import {
  Send,
  PlusCircle,
  FileText,
  AlertTriangle,
  Search,
  Pencil,
  Trash2,
  Info
} from 'lucide-react';
import { formatLKR } from '../../../utils/formatters';

export function ChinaSupplierPaymentsTab({ shipment, onOpenSupplierPaymentModal, onEditSupplierPayment, onDeleteSupplierPayment }) {
  if (!shipment) return null;

  const [searchTerm, setSearchTerm] = useState('');
  const payments = shipment.supplierPayments || [];
  const summary = shipment.financialSummary || {};
  const snapshot = summary.reportedSnapshot || shipment.reportedSettlementSnapshot || {};

  const filteredPayments = payments.filter(p => {
    return (
      (p.trxId || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.intermediaryName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.reference || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.channel || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const totalSupplierCostLkr = Number(summary.totalSupplierCostLkr ?? summary.totalBudgetLkr ?? 0);
  const totalSettledToChinaLkr = Number(summary.totalSettledToChinaLkr ?? 0);
  const remainingSupplierBalanceLkr = Number(summary.remainingSupplierBalanceLkr ?? summary.remainingTotalLiabilityLkr ?? 0);
  const progressPct = Number(
    summary.totalPaymentProgressPct ??
    (totalSupplierCostLkr > 0 ? (totalSettledToChinaLkr / totalSupplierCostLkr) * 100 : 0)
  );

  return (
    <div className="space-y-6">

      {/* Top Outflow Performance Header */}
      <div className="p-6 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
              <Send className="w-5 h-5 text-emerald-400" />
              <span>China Outflow Log — Supplier Settlements</span>
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Supplier settlement tracking reconciled to total China supplier cost (excluding separate estimated tax)
            </p>
          </div>

          <button
            onClick={onOpenSupplierPaymentModal}
            className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold font-mono transition flex items-center gap-2 shadow-lg shadow-emerald-950/40"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record China Supplier Payment</span>
          </button>
        </div>

        {/* 4 Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
          <div className="p-4 rounded-2xl bg-carbon-950 border border-carbon-800">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-bold">
              Total Settled to China
            </span>
            <div className="text-lg font-black text-emerald-400 mt-1">
              {formatLKR(totalSettledToChinaLkr)}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {progressPct.toFixed(2)}% of {formatLKR(totalSupplierCostLkr)} supplier cost
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-800/40">
            <span className="text-[10px] text-rose-400 uppercase tracking-wider block font-bold">
              Remaining Supplier Balance
            </span>
            <div className="text-lg font-black text-rose-300 mt-1">
              {formatLKR(remainingSupplierBalanceLkr)}
            </div>
            <span className="text-[10px] text-rose-400/80 block mt-0.5">
              ~${(summary.remainingSupplierFobUsd || 0).toLocaleString()} USD Equiv
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-800/40">
            <span className="text-[10px] text-amber-400 uppercase tracking-wider block font-bold">
              Verified RMB Settled (New)
            </span>
            <div className="text-lg font-black text-amber-300 mt-1">
              {(summary.rmbSettledTotal || 0).toLocaleString()} RMB
            </div>
            <span className="text-[10px] text-amber-400/80 block mt-0.5">
              Recorded via itemized remittance log
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-sky-950/40 border border-sky-800/40">
            <span className="text-[10px] text-sky-400 uppercase tracking-wider block font-bold">
              Verified USD Wire (New)
            </span>
            <div className="text-lg font-black text-sky-300 mt-1">
              ${(summary.usdSettledTotal || 0).toLocaleString()} USD
            </div>
            <span className="text-[10px] text-sky-400/80 block mt-0.5">
              {formatLKR(summary.verifiedNewSupplierPaymentsLkr ?? 0)} post-import LKR
            </span>
          </div>
        </div>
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
              Historical Aggregate: {formatLKR(snapshot.totalReportedPaidLkr)}
            </span>
          </div>
          <p className="text-[11px] text-slate-300">
            Historical reported payments of <strong className="text-white">{formatLKR(snapshot.totalReportedPaidLkr)}</strong> (Global {formatLKR(snapshot.globalReportedPaidLkr)} + Anujaya {formatLKR(snapshot.anujayaReportedPaidLkr)}) reduce the supplier balance to <strong className="text-rose-300">{formatLKR(snapshot.reportedRemainingBalanceLkr)}</strong> without fabricating undated wire slips. New payments recorded below are added on top of this baseline.
          </p>
        </div>
      )}

      {/* Outflows Table */}
      <div className="p-6 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h4 className="font-display font-black text-sm text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-400" />
            <span>Verified Post-Import Supplier Payment Transactions</span>
          </h4>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-500" />
            <input
              type="text"
              placeholder="Search Trx ID, Intermediary..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 pr-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-xs text-white font-mono placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-carbon-800 bg-carbon-950 font-mono text-xs">
          <table className="w-full text-left divide-y divide-carbon-800">
            <thead className="bg-carbon-900/90 text-slate-400 text-[10px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-3">Trx ID</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Channel</th>
                <th className="py-3 px-4">Intermediary / Bank</th>
                <th className="py-3 px-3 text-center">Currency</th>
                <th className="py-3 px-3 text-right">Foreign Amount</th>
                <th className="py-3 px-3 text-right">Applied FX Rate</th>
                <th className="py-3 px-3 text-right">Total Settled (LKR)</th>
                <th className="py-3 px-3">Source of Funds</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4">Proof / Reference</th>
                <th className="py-3 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-carbon-800 text-slate-300">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-slate-500">
                    No post-import itemized supplier remittances recorded yet. Historical aggregate settled amount is tracked cleanly in the snapshot above.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p, idx) => (
                  <tr key={idx} className="hover:bg-carbon-900/50 transition">
                    <td className="py-2.5 px-3 font-bold text-sky-400">{p.trxId}</td>
                    <td className="py-2.5 px-3 text-slate-300">{p.paymentDate}</td>
                    <td className="py-2.5 px-3 text-slate-300">
                      <span className="text-[11px] font-medium">{p.channel}</span>
                    </td>
                    <td className="py-2.5 px-4 font-bold text-white">
                      {p.intermediaryName || 'Direct TT'}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-carbon-800 text-amber-300">
                        {p.currency}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-white">
                      {(p.foreignAmount || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right text-amber-300 font-bold">
                      {p.appliedFxRate || 0}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-300 text-sm">
                      {formatLKR(p.settledLkr)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-400 text-[11px]">
                      {p.sourceOfFunds}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 border border-emerald-800 text-emerald-300">
                        {p.status || 'Confirmed'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-400 text-[11px] truncate max-w-xs">
                      {p.isNeedsReview && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-amber-400 bg-amber-950/80 px-1.5 py-0.5 rounded mr-1">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Review</span>
                        </span>
                      )}
                      <span>{p.reference || p.notes}</span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => onEditSupplierPayment && onEditSupplierPayment(p)}
                          title="Edit Payment"
                          className="p-1.5 rounded-lg bg-sky-950/80 border border-sky-800/60 text-sky-400 hover:bg-sky-900 hover:text-sky-300 transition"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => onDeleteSupplierPayment && onDeleteSupplierPayment(p.id)}
                          title="Delete Payment"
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

        <div className="p-3 bg-carbon-950 border border-carbon-800 rounded-2xl flex items-center justify-between text-xs font-mono">
          <span className="text-slate-400">New Post-Import Remittances: {filteredPayments.length}</span>
          <span className="text-slate-300 font-bold">
            Combined Supplier Paid: <strong className="text-emerald-400 text-sm">{formatLKR(totalSettledToChinaLkr)} LKR</strong>
          </span>
        </div>
      </div>

    </div>
  );
}
