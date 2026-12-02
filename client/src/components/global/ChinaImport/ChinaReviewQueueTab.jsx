import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Clock
} from 'lucide-react';

export function ChinaReviewQueueTab({ shipment, onResolveFlag }) {
  if (!shipment) return null;

  const reviewFlags = shipment.historicalReviewFlags || [];
  const isItemOwnership = shipment.settlementMode === 'item_ownership' || shipment.financialSummary?.settlementMode === 'item_ownership';

  const reconciliationControls = isItemOwnership
    ? [
        {
          title: 'Excel Source Cost Override Detection (M-11)',
          issue: 'Row 15 (M-11 Brother DLN-6390-7) stores literal 746,028.00 LKR in G15 instead of formula 2,260 USD × 330 = 745,800.00 LKR (+228.00 LKR variance).',
          correction: 'Preserved authoritative workbook supplier cost (70,734,592.80 LKR total) while tracking +228.00 LKR sourceCostOverrideLkr transparently.'
        },
        {
          title: 'Safe GlobalMachine Catalog Mapping vs SKU Conflicts',
          issue: 'Existing GlobalMachine catalog has SKU numbering differences (e.g. Excel M-11→M-28, M-21 New HMC Motor vs catalog M-21 PEGASUS CW664-35 Left Knife).',
          correction: 'Matched items safely by normalized model & brand similarity without overwriting existing GlobalMachine stock or duplicating items.'
        },
        {
          title: 'Estimated Tax vs Supplier Balance Separation',
          issue: 'Combined per-unit tax total (5,088,000.00 LKR) must contribute to estimated landed cost (75,822,592.80 LKR) without inflating China supplier debt.',
          correction: 'Tracked estimatedTaxTotalLkr separately so supplier liability remains strictly 70,734,592.80 LKR (24,233,843.30 LKR due).'
        },
        {
          title: 'Reported Historical Totals vs Verified Ledger Entries',
          issue: 'Excel summary reported payments (Global 33,917,478.10; Anujaya 12,583,271.40) and external link B12/D12/F12 lack individual bank wire dates/receipts.',
          correction: 'Modeled as Reported Historical Snapshot without fabricating transactions, applying Global Exclusive-first priority waterfall cleanly.'
        }
      ]
    : [
        {
          title: 'Independent Partner vs Supplier Payable Accounting',
          issue: 'Master dashboard remaining liability cannot mix unallocated customs budgets with original supplier payable.',
          correction: 'Separated supplier cost obligations, customs clearing budgets, and itemized intermediary ledgers.'
        }
      ];

  return (
    <div className="space-y-6 font-mono text-xs">

      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-display font-black text-lg text-white font-sans flex flex-wrap items-center gap-2">
              <span>Workbook Import Audit & Reconciliation Queue</span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-950 border border-amber-800 text-amber-300">
                Source: {shipment.historicalSourceWorkbook || 'Direct Entry'}
              </span>
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Inspecting workbook formula overrides, GlobalMachine catalog mappings, blank fields, and external reference warnings
            </p>
          </div>
        </div>
      </div>

      {/* Flagged Items Queue */}
      <div className="p-6 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <h4 className="font-display font-black text-sm text-white font-sans flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-400" />
          <span>Active Flagged Items ({reviewFlags.length} Items)</span>
        </h4>

        <div className="space-y-3">
          {reviewFlags.map((flag, idx) => {
            const isResolved = flag.status === 'Resolved';

            return (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-carbon-950 border border-carbon-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-carbon-800 text-sky-400">
                      {flag.recordId}
                    </span>
                    <span className="text-[10px] text-slate-500 uppercase">{flag.entityType}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isResolved ? 'bg-emerald-950 text-emerald-300' : 'bg-amber-950 text-amber-300'
                    }`}>
                      {flag.status}
                    </span>
                  </div>
                  <p className="text-slate-300 text-xs font-sans font-medium">
                    {flag.warning}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onResolveFlag(flag.recordId, isResolved ? 'Open' : 'Resolved')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition text-xs flex items-center gap-1.5 ${
                      isResolved
                        ? 'bg-carbon-800 text-slate-400 hover:text-white'
                        : 'bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-800'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isResolved ? 'Re-open Review' : 'Mark as Verified'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Controls & Safeguards Applied */}
      <div className="p-6 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <h4 className="font-display font-black text-sm text-white font-sans flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Accounting & Data Integrity Controls Applied</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {reconciliationControls.map((d, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-carbon-950 border border-carbon-800 space-y-2">
              <span className="font-bold text-white font-sans block text-xs">
                {idx + 1}. {d.title}
              </span>
              <div className="text-[11px] space-y-1">
                <p className="text-rose-400">
                  <strong className="text-rose-500">Workbook Note: </strong>{d.issue}
                </p>
                <p className="text-emerald-400">
                  <strong className="text-emerald-500">ERP Control: </strong>{d.correction}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
