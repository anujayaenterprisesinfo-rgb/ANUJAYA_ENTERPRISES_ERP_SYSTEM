import React from 'react';
import {
  ShieldAlert,
  PlusCircle,
  FileText,
  Pencil,
  Trash2,
  Info
} from 'lucide-react';
import { formatLKR } from '../../../utils/formatters';

export function ChinaCustomsExpensesTab({ shipment, onOpenCustomsExpenseModal, onEditCustomsExpense, onDeleteCustomsExpense }) {
  if (!shipment) return null;

  const expenses = shipment.customsExpenses || [];
  const summary = shipment.financialSummary || {};
  const isItemOwnership = summary.settlementMode === 'item_ownership' || shipment.settlementMode === 'item_ownership';

  const totalEstimatedTaxLkr = Number(summary.estimatedTaxTotalLkr ?? summary.budgetCustomsLkr ?? 0);
  const totalActualCustomsPaid = Number(summary.totalCustomsActual ?? expenses.reduce((sum, e) => sum + (Number(e.actualLkr || e.estimatedLkr) || 0), 0));
  const totalSupplierCostLkr = Number(summary.totalSupplierCostLkr ?? ((Number(shipment.fobUsd) || 0) * (Number(shipment.budgetUsdRate) || 330)));
  const estimatedLandedTotal = Number(summary.estimatedLandedCostTotalLkr ?? (totalSupplierCostLkr + totalEstimatedTaxLkr));
  const actualLandedTotal = Number(summary.actualLandedCostTotalLkr ?? (totalSupplierCostLkr + (totalActualCustomsPaid > 0 ? totalActualCustomsPaid : totalEstimatedTaxLkr)));
  const totalUnits = Number(summary.totalUnits ?? shipment.totalUnits ?? 0);
  const landedCostPerUnit = totalUnits > 0 ? Math.round(estimatedLandedTotal / totalUnits) : 0;

  return (
    <div className="space-y-6">

      {/* Top Customs & Landed Cost Header */}
      <div className="p-6 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-purple-400" />
              <span>Estimated Tax Allocation, Customs Clearing & Landed Cost</span>
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Estimated per-unit tax budget tracked separately from China supplier payable and actual clearing vouchers
            </p>
          </div>

          <button
            onClick={onOpenCustomsExpenseModal}
            className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold font-mono transition flex items-center gap-2 shadow-lg shadow-purple-950/40"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record Customs / Clearing Fee</span>
          </button>
        </div>

        {/* 4 Financial Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
          <div className="p-4 rounded-2xl bg-carbon-950 border border-carbon-800">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-bold">
              Imported Estimated Tax Budget
            </span>
            <div className="text-lg font-black text-amber-300 mt-1">
              {formatLKR(totalEstimatedTaxLkr)}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {isItemOwnership
                ? `Shared: ${formatLKR(summary.sharedEstimatedTaxLkr || 0)} • Excl: ${formatLKR(summary.globalExclusiveEstimatedTaxLkr || 0)}`
                : 'Excluded from supplier payable'}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-purple-950/40 border border-purple-800/40">
            <span className="text-[10px] text-purple-400 uppercase tracking-wider block font-bold">
              Recorded Actual Customs Paid
            </span>
            <div className="text-lg font-black text-purple-300 mt-1">
              {formatLKR(totalActualCustomsPaid)}
            </div>
            <span className="text-[10px] text-purple-400/80 block mt-0.5">
              {expenses.length} verified voucher entries
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-carbon-950 border border-carbon-800">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-bold">
              Estimated Total Landed Cost
            </span>
            <div className="text-lg font-black text-emerald-400 mt-1">
              {formatLKR(estimatedLandedTotal)}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Supplier ({formatLKR(totalSupplierCostLkr)}) + Est. Tax
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-800/40">
            <span className="text-[10px] text-indigo-400 uppercase tracking-wider block font-bold">
              Avg Est. Landed Cost / Unit
            </span>
            <div className="text-lg font-black text-indigo-300 mt-1">
              {formatLKR(landedCostPerUnit)}
            </div>
            <span className="text-[10px] text-indigo-400/80 block mt-0.5">
              Across {totalUnits} Units (Live Actual: {formatLKR(actualLandedTotal)})
            </span>
          </div>
        </div>

        {isItemOwnership && (
          <div className="p-3.5 rounded-2xl bg-carbon-950 border border-carbon-800 text-[11px] font-mono text-slate-300 flex items-start gap-2">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Per-unit tax column in workbook contributes <strong className="text-amber-300">{formatLKR(totalEstimatedTaxLkr)}</strong> to estimated landed cost (<strong className="text-indigo-300">{formatLKR(estimatedLandedTotal)}</strong>) while remaining strictly excluded from China supplier payable (<strong className="text-white">{formatLKR(totalSupplierCostLkr)}</strong>).
            </span>
          </div>
        )}
      </div>

      {/* Expenses Table */}
      <div className="p-6 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <h4 className="font-display font-black text-sm text-white flex items-center gap-2">
          <FileText className="w-4 h-4 text-purple-400" />
          <span>Itemized Customs & Port Clearing Expenses Ledger</span>
        </h4>

        <div className="overflow-x-auto rounded-2xl border border-carbon-800 bg-carbon-950 font-mono text-xs">
          <table className="w-full text-left divide-y divide-carbon-800">
            <thead className="bg-carbon-900/90 text-slate-400 text-[10px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-3">Expense ID</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-3">Paid Date</th>
                <th className="py-3 px-3">Paid By</th>
                <th className="py-3 px-3">Reference #</th>
                <th className="py-3 px-3 text-right">Estimated</th>
                <th className="py-3 px-3 text-right">Actual Paid (LKR)</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-carbon-800 text-slate-300">
              {expenses.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-500">
                    No actual customs clearing expense vouchers recorded yet. Estimated tax allocation above comes from per-unit import estimates.
                  </td>
                </tr>
              ) : (
                expenses.map((e, idx) => (
                  <tr key={idx} className="hover:bg-carbon-900/50 transition">
                    <td className="py-2.5 px-3 font-bold text-sky-400">{e.id}</td>
                    <td className="py-2.5 px-3 font-bold text-white">
                      <span className="text-[11px]">{e.category}</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-300">{e.description}</td>
                    <td className="py-2.5 px-3 text-slate-400">{e.paymentDate || '-'}</td>
                    <td className="py-2.5 px-3 text-slate-300">{e.paidBy || 'Our Company'}</td>
                    <td className="py-2.5 px-3 text-slate-400 truncate max-w-xs">{e.reference || '-'}</td>
                    <td className="py-2.5 px-3 text-right text-slate-400">{formatLKR(e.estimatedLkr)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-purple-300">{formatLKR(e.actualLkr)}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-950 border border-purple-800 text-purple-300">
                        {e.status || 'Paid'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => onEditCustomsExpense && onEditCustomsExpense(e)}
                          title="Edit Expense"
                          className="p-1.5 rounded-lg bg-sky-950/80 border border-sky-800/60 text-sky-400 hover:bg-sky-900 hover:text-sky-300 transition"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => onDeleteCustomsExpense && onDeleteCustomsExpense(e.id)}
                          title="Delete Expense"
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
      </div>

    </div>
  );
}
