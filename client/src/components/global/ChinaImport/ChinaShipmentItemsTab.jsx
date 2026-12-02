import React, { useState } from 'react';
import {
  Boxes,
  Search,
  Ship,
  MapPin,
  Truck,
  CheckCircle2,
  ChevronRight,
  Warehouse,
  Download,
  AlertTriangle
} from 'lucide-react';
import { formatLKR, formatUSD } from '../../../utils/formatters';

export function ChinaShipmentItemsTab({ shipment, onUpdateShipmentStatus, onOpenIntakeTab }) {
  if (!shipment) return null;

  const [searchTerm, setSearchTerm] = useState('');
  const [filterBrand, setFilterBrand] = useState('ALL');
  const [filterOwnership, setFilterOwnership] = useState('ALL');

  const items = shipment.items || [];
  const summary = shipment.financialSummary || {};
  const isItemOwnership = summary.settlementMode === 'item_ownership' || shipment.settlementMode === 'item_ownership';
  const statusList = ['draft', 'approved', 'in_transit', 'arrived', 'customs_clearing', 'received', 'closed'];

  const filteredItems = items.filter(item => {
    const brandLabel = (item.brand || 'Not Specified');
    const matchesSearch =
      (item.sourceSku || item.sku || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.globalMachineId || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.model || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      brandLabel.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesBrand = filterBrand === 'ALL' || brandLabel === filterBrand;
    const itemOwnership = item.ownershipCategory || 'SHARED';
    const matchesOwnership = filterOwnership === 'ALL' || itemOwnership === filterOwnership;
    return matchesSearch && matchesBrand && matchesOwnership;
  });

  const brands = ['ALL', ...new Set(items.map(i => i.brand || 'Not Specified'))];

  // Dynamic filter totals matching backend item fields cleanly
  const filterTotals = filteredItems.reduce(
    (acc, item) => {
      const qty = Number(item.qtyOrdered) || 0;
      const supplierCost = Number(item.totalSupplierCostLkr ?? ((Number(item.unitFobUsd) || 0) * (Number(shipment.budgetUsdRate) || 330) * qty));
      const tax = Number(item.totalEstimatedTaxLkr ?? ((Number(item.taxPerUnitLkr) || 0) * qty));
      const landed = Number(item.estimatedLandedCostLkr ?? item.allocatedLandedCostLkr ?? (supplierCost + tax));
      const isExcl = item.ownershipCategory === 'GLOBAL_EXCLUSIVE';
      const anujayaRatio = isExcl ? 0 : (item.anujayaCostShare ?? 0.5);
      const globalRatio = isExcl ? 1 : (item.globalCostShare ?? 0.5);

      return {
        skus: acc.skus + 1,
        units: acc.units + qty,
        fobUsd: acc.fobUsd + (Number(item.totalFobUsd) || 0),
        supplierLkr: acc.supplierLkr + supplierCost,
        taxLkr: acc.taxLkr + tax,
        landedLkr: acc.landedLkr + landed,
        anujayaLkr: acc.anujayaLkr + (supplierCost * anujayaRatio),
        globalLkr: acc.globalLkr + (supplierCost * globalRatio)
      };
    },
    { skus: 0, units: 0, fobUsd: 0, supplierLkr: 0, taxLkr: 0, landedLkr: 0, anujayaLkr: 0, globalLkr: 0 }
  );

  const exportCsv = () => {
    const headers = [
      'Source SKU', 'Matched GlobalMachine ID', 'Mapping Status', 'Brand', 'Model', 'Unit',
      'Qty', 'Unit USD Price', 'Total USD', 'LKR Base Unit Cost', 'Source Override LKR',
      'Supplier Cost LKR', 'Est Tax/Unit LKR', 'Total Est Tax LKR',
      'Est Landed Unit Cost LKR', 'Total Est Landed Cost LKR',
      'Ownership Category', 'Anujaya Cost Share LKR', 'Global Cost Share LKR',
      'Source Worksheet', 'Source Row'
    ];
    const escapeCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredItems.map(item => {
      const qty = Number(item.qtyOrdered) || 0;
      const supplier = Number(item.totalSupplierCostLkr ?? 0);
      const isExcl = item.ownershipCategory === 'GLOBAL_EXCLUSIVE';
      return [
        item.sourceSku || item.sku,
        item.globalMachineId || '',
        item.mappingStatus || '',
        item.brand || 'Not Specified',
        item.model,
        item.unit || 'SETS',
        qty,
        item.unitFobUsd || 0,
        item.totalFobUsd || 0,
        item.lkrBaseUnitCost || 0,
        item.sourceCostOverrideLkr || 0,
        supplier.toFixed(2),
        item.taxPerUnitLkr || 0,
        (item.totalEstimatedTaxLkr || 0).toFixed(2),
        item.estimatedLandedUnitCostLkr || 0,
        (item.estimatedLandedCostLkr || item.allocatedLandedCostLkr || 0).toFixed(2),
        item.ownershipCategory || 'SHARED',
        (supplier * (isExcl ? 0 : (item.anujayaCostShare ?? 0.5))).toFixed(2),
        (supplier * (isExcl ? 1 : (item.globalCostShare ?? 0.5))).toFixed(2),
        item.sourceWorksheet || '',
        item.sourceRow || ''
      ].map(escapeCell).join(',');
    });

    const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `China_Shipment_${shipment.shipmentNo || shipment.id}_${filterOwnership}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">

      {/* Shipment Master Dossier Card */}
      <div className="p-6 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
              <Ship className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-black text-lg text-white">
                  Shipment {shipment.shipmentNo}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase bg-indigo-950 border border-indigo-800 text-indigo-300">
                  Status: {shipment.status}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Supplier: <strong className="text-white">{shipment.supplierName}</strong> ({shipment.supplierCountry || 'China'})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={exportCsv}
              className="px-4 py-2 bg-carbon-800 hover:bg-carbon-700 border border-carbon-700 text-slate-200 rounded-xl text-xs font-bold font-mono transition flex items-center gap-2"
            >
              <Download className="w-4 h-4 text-sky-400" />
              <span>Export CSV ({filteredItems.length})</span>
            </button>
            <button
              onClick={onOpenIntakeTab}
              className="px-4 py-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white rounded-xl text-xs font-bold font-mono transition flex items-center gap-2 shadow-lg shadow-emerald-950/40"
            >
              <Warehouse className="w-4 h-4" />
              <span>Physical Stock Intake</span>
            </button>
          </div>
        </div>

        {/* Status Lifecycle Transition Stepper */}
        <div className="pt-2 border-t border-carbon-800/80">
          <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-bold font-mono mb-2">
            Shipment Operational Workflow Lifecycle
          </span>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            {statusList.map((st, idx) => {
              const isCurrent = shipment.status === st;
              const isPast = statusList.indexOf(shipment.status) >= idx;

              return (
                <button
                  key={st}
                  onClick={() => onUpdateShipmentStatus(st)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 ${
                    isCurrent
                      ? 'bg-gradient-to-r from-indigo-600 to-sky-600 text-white shadow-md shadow-indigo-950'
                      : (isPast
                          ? 'bg-carbon-950 text-emerald-400 border border-emerald-900/60'
                          : 'bg-carbon-950 text-slate-500 border border-carbon-800 hover:text-slate-300')
                  }`}
                >
                  {isPast ? <CheckCircle2 className="w-3 h-3" /> : <span className="w-1.5 h-1.5 rounded-full bg-slate-600" />}
                  <span className="capitalize">{st.replace('_', ' ')}</span>
                  {idx < statusList.length - 1 && <ChevronRight className="w-3 h-3 text-slate-600 ml-0.5" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-carbon-950 rounded-2xl border border-carbon-800 font-mono text-xs">
          <div>
            <span className="text-[10px] text-slate-500 block">Origin Port</span>
            <span className="font-bold text-white flex items-center gap-1 mt-0.5">
              <MapPin className="w-3 h-3 text-rose-400" />
              <span>{shipment.origin || 'Ningbo Port, China'}</span>
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block">Destination</span>
            <span className="font-bold text-white flex items-center gap-1 mt-0.5">
              <MapPin className="w-3 h-3 text-emerald-400" />
              <span>{shipment.destination || 'Kosgama Central Yard'}</span>
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block">Shipping Carrier</span>
            <span className="font-bold text-white flex items-center gap-1 mt-0.5">
              <Truck className="w-3 h-3 text-sky-400" />
              <span>{shipment.shippingCarrier || 'Maersk Line'}</span>
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-500 block">Source Workbook</span>
            <span className="font-bold text-amber-300 truncate block mt-0.5">
              {shipment.historicalSourceWorkbook || 'Direct Entry'}
            </span>
          </div>
        </div>
      </div>

      {/* Machinery Packing List Section */}
      <div className="p-6 rounded-3xl bg-carbon-900/90 border border-carbon-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h4 className="font-display font-black text-sm text-white flex items-center gap-2">
              <Boxes className="w-4 h-4 text-emerald-400" />
              <span>Itemized Machinery Master, Supplier Cost & Ownership Allocation</span>
            </h4>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              {items.length} SKUs • {summary.totalUnits ?? shipment.totalUnits ?? 0} Units • Supplier Cost {formatLKR(summary.totalSupplierCostLkr ?? 0)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Ownership Filter Buttons */}
            {isItemOwnership && (
              <div className="flex items-center gap-1 bg-carbon-950 p-1 rounded-xl border border-carbon-800 font-mono text-[11px]">
                {[
                  { key: 'ALL', label: `All (${items.length})` },
                  { key: 'SHARED', label: `Shared 50/50 (${summary.sharedSkuCount || 0})` },
                  { key: 'GLOBAL_EXCLUSIVE', label: `Global 100% (${summary.globalExclusiveSkuCount || 0})` }
                ].map(opt => (
                  <button
                    key={opt.key}
                    onClick={() => setFilterOwnership(opt.key)}
                    className={`px-2.5 py-1.5 rounded-lg font-bold transition ${
                      filterOwnership === opt.key
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-500" />
              <input
                type="text"
                placeholder="Search SKU / Model..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-xs text-white font-mono placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <select
              value={filterBrand}
              onChange={(e) => setFilterBrand(e.target.value)}
              className="px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-xs text-slate-300 font-mono font-bold"
            >
              {brands.map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Filter Totals Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 p-3 rounded-2xl bg-carbon-950 border border-carbon-800 font-mono text-[11px]">
          <div>
            <span className="text-slate-500 block text-[10px]">Filtered SKUs / Units</span>
            <strong className="text-white">{filterTotals.skus} / {filterTotals.units}</strong>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">Total USD</span>
            <strong className="text-emerald-400">${formatUSD(filterTotals.fobUsd)}</strong>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">Supplier Cost (LKR)</span>
            <strong className="text-white">{formatLKR(filterTotals.supplierLkr)}</strong>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">Est. Tax (LKR)</span>
            <strong className="text-amber-300">{formatLKR(filterTotals.taxLkr)}</strong>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">Est. Landed Cost</span>
            <strong className="text-indigo-300">{formatLKR(filterTotals.landedLkr)}</strong>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px]">Anujaya / Global Split</span>
            <strong className="text-sky-300">{formatLKR(filterTotals.anujayaLkr)} / {formatLKR(filterTotals.globalLkr)}</strong>
          </div>
        </div>

        {/* Machinery Table */}
        <div className="overflow-x-auto rounded-2xl border border-carbon-800 bg-carbon-950 font-mono text-xs">
          <table className="w-full text-left divide-y divide-carbon-800">
            <thead className="bg-carbon-900/90 text-slate-400 text-[10px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-3">Source SKU</th>
                <th className="py-3 px-3">Brand</th>
                <th className="py-3 px-3">Model Description</th>
                <th className="py-3 px-2 text-right">Qty</th>
                <th className="py-3 px-3 text-right">USD Price</th>
                <th className="py-3 px-3 text-right">LKR Base Unit</th>
                <th className="py-3 px-3 text-right">Supplier Cost (LKR)</th>
                <th className="py-3 px-3 text-right">Est. Tax (Unit / Total)</th>
                <th className="py-3 px-3 text-right">Est. Landed Cost</th>
                <th className="py-3 px-3 text-center">Ownership & Split</th>
                <th className="py-3 px-3">Catalog Mapping</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-carbon-800 text-slate-300">
              {filteredItems.map((item, idx) => {
                const isExclusive = item.ownershipCategory === 'GLOBAL_EXCLUSIVE';
                const hasOverride = Math.abs(Number(item.sourceCostOverrideLkr || 0)) > 0.001;
                const qty = Number(item.qtyOrdered) || 0;
                const supplierCost = Number(item.totalSupplierCostLkr ?? ((Number(item.unitFobUsd) || 0) * (Number(shipment.budgetUsdRate) || 330) * qty));
                const anujayaLkr = supplierCost * (isExclusive ? 0 : (item.anujayaCostShare ?? 0.5));
                const globalLkr = supplierCost * (isExclusive ? 1 : (item.globalCostShare ?? 0.5));
                const sourceSku = item.sourceSku || item.sku;
                const isRemapped = item.globalMachineId && item.globalMachineId !== sourceSku;

                return (
                  <tr key={idx} className="hover:bg-carbon-900/50 transition">
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-sky-400 block">{sourceSku}</span>
                      {item.sourceRow > 0 && (
                        <span className="text-[10px] text-slate-500">Row {item.sourceRow}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {item.brand ? (
                        <span className="font-bold text-white">{item.brand}</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-carbon-800 text-slate-400 border border-carbon-700 text-[10px]">
                          Not Specified
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-slate-200 block">{item.model}</span>
                      <span className="text-[10px] text-slate-500">{item.unit || 'SETS'}</span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-bold text-white">{qty}</td>
                    <td className="py-2.5 px-3 text-right text-emerald-400">${(item.unitFobUsd || 0).toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right">
                      <span className="text-slate-200 block">{formatLKR(item.lkrBaseUnitCost ?? ((item.unitFobUsd || 0) * (shipment.budgetUsdRate || 330)))}</span>
                      {hasOverride && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800 inline-block mt-0.5">
                          +{formatLKR(item.sourceCostOverrideLkr)} override
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-white">{formatLKR(supplierCost)}</td>
                    <td className="py-2.5 px-3 text-right text-amber-300">
                      <span className="block">{formatLKR(item.totalEstimatedTaxLkr || 0)}</span>
                      <span className="text-[10px] text-slate-500">{formatLKR(item.taxPerUnitLkr || 0)}/u</span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-indigo-300 font-bold">
                      <span className="block">{formatLKR(item.estimatedLandedCostLkr ?? item.allocatedLandedCostLkr ?? 0)}</span>
                      <span className="text-[10px] text-slate-500">{formatLKR(item.estimatedLandedUnitCostLkr || 0)}/u</span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border inline-block ${
                        isExclusive
                          ? 'bg-purple-950/80 border-purple-800 text-purple-300'
                          : 'bg-sky-950/80 border-sky-800 text-sky-300'
                      }`}>
                        {isExclusive ? 'GLOBAL 100%' : 'SHARED 50/50'}
                      </span>
                      <div className="text-[10px] text-slate-400 mt-1">
                        A: {formatLKR(anujayaLkr)} • G: {formatLKR(globalLkr)}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      {item.globalMachineId ? (
                        <div>
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold inline-flex items-center gap-1 ${
                            isRemapped || item.mappingStatus?.startsWith('conflict')
                              ? 'bg-amber-950/80 border border-amber-800 text-amber-300'
                              : 'bg-emerald-950/80 border border-emerald-800 text-emerald-300'
                          }`}>
                            {isRemapped && <AlertTriangle className="w-3 h-3" />}
                            <span>{sourceSku} → {item.globalMachineId}</span>
                          </span>
                          {item.conflictDetails && (
                            <span className="text-[9px] text-slate-500 block mt-0.5 max-w-[180px] truncate" title={item.conflictDetails}>
                              {item.conflictDetails}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-500">Unmapped</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
