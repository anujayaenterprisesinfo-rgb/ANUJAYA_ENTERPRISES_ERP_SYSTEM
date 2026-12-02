const mongoose = require('mongoose');

const ChinaShipmentItemSchema = new mongoose.Schema({
  id: { type: String, required: true },
  sku: { type: String, required: true },
  sourceSku: { type: String, default: "" },
  brand: { type: String, default: "" },
  model: { type: String, required: true },
  name: { type: String, default: "" },
  category: { type: String, default: "Sewing Machinery" },
  unit: { type: String, default: "SETS" },
  qtyOrdered: { type: Number, required: true, default: 0 },
  qtyShipped: { type: Number, default: 0 },
  qtyReceived: { type: Number, default: 0 },
  unitFobUsd: { type: Number, default: 0 },
  totalFobUsd: { type: Number, default: 0 },
  lkrBaseUnitCost: { type: Number, default: 0 },
  sourceCostOverrideLkr: { type: Number, default: 0 },
  totalSupplierCostLkr: { type: Number, default: 0 },
  taxPerUnitLkr: { type: Number, default: 0 },
  totalEstimatedTaxLkr: { type: Number, default: 0 },
  estimatedLandedUnitCostLkr: { type: Number, default: 0 },
  estimatedLandedCostLkr: { type: Number, default: 0 },
  allocatedLandedCostLkr: { type: Number, default: 0 },
  ownershipCategory: {
    type: String,
    enum: ['SHARED', 'GLOBAL_EXCLUSIVE'],
    default: 'SHARED'
  },
  anujayaCostShare: { type: Number, default: 0.5 },
  globalCostShare: { type: Number, default: 0.5 },
  anujayaProfitShare: { type: Number, default: 0.5 },
  globalProfitShare: { type: Number, default: 0.5 },
  globalMachineId: { type: String, default: "" }, // Matched GlobalMachine id (e.g. M-01, M-28)
  sourceWorksheet: { type: String, default: "" },
  sourceRow: { type: Number, default: 0 },
  mappingStatus: { type: String, default: "unmapped" },
  conflictDetails: { type: String, default: "" },
  stockIntakeStatus: { 
    type: String, 
    enum: ['pending', 'partially_received', 'received'], 
    default: 'pending' 
  }
}, { _id: false });

const PartnerAgreementSchema = new mongoose.Schema({
  partnerId: { type: String, required: true },
  partnerKey: { type: String, default: "" }, // "ANUJAYA" | "GLOBAL"
  name: { type: String, required: true }, // e.g. "Global Appearance (Pvt) Ltd" or "Anujaya Enterprises"
  role: { type: String, default: "Joint Funding Partner" },
  agreedRatio: { type: Number, required: true, default: 0.50 }, // 0.50 = 50%
  payableShareLkr: { type: Number, default: 0 },
  reportedPaidBaseLkr: { type: Number, default: 0 },
  targetLiabilityLkr: { type: Number, default: 0 },
  notes: { type: String, default: "" }
}, { _id: false });

const PartnerReceiptSchema = new mongoose.Schema({
  id: { type: String, required: true },
  receiptId: { type: String, required: true }, // e.g. "GLB-001"
  date: { type: String, required: true }, // YYYY-MM-DD
  partnerName: { type: String, required: true },
  paymentMethod: { type: String, default: "Bank Transfer" }, // Bank Transfer / Cheque / Cash
  reference: { type: String, default: "" },
  amountLkr: { type: Number, required: true, default: 0 },
  allocationStatus: { type: String, default: "Allocated" }, // Allocated / Unallocated / Partial
  notes: { type: String, default: "" },
  status: { type: String, enum: ['Confirmed', 'Pending', 'Needs Review'], default: 'Confirmed' }
}, { _id: false, timestamps: true });

const IntermediarySchema = new mongoose.Schema({
  id: { type: String, required: true },
  name: { type: String, required: true }, // e.g. "Ashen", "Friend 2 (Korea)"
  country: { type: String, default: "Overseas" },
  operatingCurrency: { type: String, default: "RMB" }, // RMB / USD / AED
  contact: { type: String, default: "" },
  notes: { type: String, default: "" }
}, { _id: false });

const IntermediaryAdvanceSchema = new mongoose.Schema({
  id: { type: String, required: true },
  intermediaryId: { type: String, required: true },
  intermediaryName: { type: String, required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  description: { type: String, default: "Cash advance for foreign supplier settlement" },
  bankReference: { type: String, default: "" }, // e.g. "BOC - Commercial Bank"
  amountLkr: { type: Number, required: true, default: 0 },
  notes: { type: String, default: "" }
}, { _id: false, timestamps: true });

const SupplierPaymentSchema = new mongoose.Schema({
  id: { type: String, required: true },
  trxId: { type: String, required: true }, // e.g. "TRX-001"
  paymentDate: { type: String, required: true }, // YYYY-MM-DD
  channel: { 
    type: String, 
    enum: ['Intermediary Remittance', 'Direct Bank TT', 'Other Channel'], 
    default: 'Intermediary Remittance' 
  },
  intermediaryId: { type: String, default: "" },
  intermediaryName: { type: String, default: "" }, // e.g. "Ashen", "Korea", "Direct TT"
  currency: { type: String, default: "RMB" }, // RMB / USD / AED
  foreignAmount: { type: Number, default: 0 },
  appliedFxRate: { type: Number, default: 0 },
  settledLkr: { type: Number, required: true, default: 0 }, // foreignAmount * appliedFxRate or fixed LKR
  sourceOfFunds: { type: String, default: "Joint Partnership" }, // Global Apparel / Our Company / Joint
  reference: { type: String, default: "" },
  status: { 
    type: String, 
    enum: ['Draft', 'Initiated', 'Pending Confirmation', 'Confirmed', 'Reversed'], 
    default: 'Confirmed' 
  },
  isNeedsReview: { type: Boolean, default: false },
  reviewNote: { type: String, default: "" },
  notes: { type: String, default: "" }
}, { _id: false, timestamps: true });

const CustomsExpenseSchema = new mongoose.Schema({
  id: { type: String, required: true },
  category: { 
    type: String, 
    enum: [
      'Customs Duty & CESS',
      'Port Clearing Charges',
      'Shipping & Ocean Freight',
      'Marine Cargo Insurance',
      'Bank LC & TT Processing Fees',
      'Local Container Transport to Yard',
      'Inspection & Demurrage Fees',
      'Other Import Expenses'
    ],
    default: 'Customs Duty & CESS' 
  },
  description: { type: String, default: "" },
  estimatedLkr: { type: Number, default: 0 },
  actualLkr: { type: Number, default: 0 },
  paymentDate: { type: String, default: "" },
  paidBy: { type: String, default: "Our Company" }, // Our Company / Global Apparel / Joint
  reference: { type: String, default: "" },
  status: { type: String, enum: ['Estimated', 'Paid', 'Pending'], default: 'Estimated' }
}, { _id: false, timestamps: true });

const GoodsReceiptSchema = new mongoose.Schema({
  id: { type: String, required: true },
  receiptDate: { type: String, required: true },
  receivedBy: { type: String, default: "Yard Manager" },
  warehouseLocation: { type: String, default: "Kosgama Central Bay 1-6" },
  totalUnitsReceived: { type: Number, default: 0 },
  itemsReceived: [{
    sku: String,
    model: String,
    qty: Number,
    globalMachineId: String
  }],
  intakeConfirmed: { type: Boolean, default: true },
  notes: { type: String, default: "" }
}, { _id: false, timestamps: true });

const AuditLogSchema = new mongoose.Schema({
  id: { type: String, required: true },
  timestamp: { type: String, required: true },
  action: { type: String, required: true },
  user: { type: String, default: "Admin" },
  details: { type: String, default: "" }
}, { _id: false });

const ChinaShipmentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true }, // e.g. "CS-001"
  shipmentNo: { type: String, required: true }, // e.g. "2025(SLLK)823"
  supplierName: { type: String, default: "China Juki Industrial Machinery Export Corp." },
  supplierCountry: { type: String, default: "China" },
  invoiceNo: { type: String, required: true },
  purchaseReference: { type: String, default: "" },
  shipmentDate: { type: String, default: "" },
  estimatedArrivalDate: { type: String, default: "" },
  actualArrivalDate: { type: String, default: "" },
  origin: { type: String, default: "Ningbo / Taizhou Port, China" },
  destination: { type: String, default: "Colombo Port / Kosgama Central Yard, Sri Lanka" },
  shippingCarrier: { type: String, default: "Maersk / CMA CGM" },
  containerNo: { type: String, default: "" },
  blNumber: { type: String, default: "" },
  status: { 
    type: String, 
    enum: ['draft', 'approved', 'in_transit', 'arrived', 'customs_clearing', 'received', 'closed'], 
    default: 'received' 
  },
  
  // Financial Budgeting, Settlement Mode & FOB
  settlementMode: {
    type: String,
    enum: ['shipment_ratio', 'item_ownership'],
    default: 'shipment_ratio'
  },
  totalUnits: { type: Number, default: 0 },
  fobUsd: { type: Number, default: 0 },
  budgetUsdRate: { type: Number, default: 330.00 },
  sourceCostAdjustmentLkr: { type: Number, default: 0 },
  totalSupplierCostLkr: { type: Number, default: 0 },
  estimatedTaxTotalLkr: { type: Number, default: 0 },
  estimatedLandedCostTotalLkr: { type: Number, default: 0 },
  budgetCustomsLkr: { type: Number, default: 0 },
  budgetTotalLiabilityLkr: { type: Number, default: 0 },

  // Reported Historical Settlement Snapshot (Excel Meeting Summary, distinct from verified ledger txns)
  reportedSettlementSnapshot: {
    asOfLabel: { type: String, default: "" },
    sourceWorksheet: { type: String, default: "" },
    anujayaReportedPaidLkr: { type: Number, default: 0 },
    anujayaReportedStatus: { type: String, default: "" },
    globalReportedPaidLkr: { type: Number, default: 0 },
    globalReportedStatus: { type: String, default: "" },
    totalReportedPaidLkr: { type: Number, default: 0 },
    reportedRemainingBalanceLkr: { type: Number, default: 0 },
    allocationRule: { type: String, default: "" }
  },
  
  // Workflows A to F Embedded Collections
  items: [ChinaShipmentItemSchema],
  partners: [PartnerAgreementSchema],
  partnerReceipts: [PartnerReceiptSchema],
  intermediaries: [IntermediarySchema],
  intermediaryAdvances: [IntermediaryAdvanceSchema],
  supplierPayments: [SupplierPaymentSchema],
  customsExpenses: [CustomsExpenseSchema],
  goodsReceipts: [GoodsReceiptSchema],
  auditLogs: [AuditLogSchema],

  // Flags & Import Metadata
  isHistorical: { type: Boolean, default: false },
  historicalSourceWorkbook: { type: String, default: "" },
  importMetadata: {
    importId: { type: String, default: "" },
    sourceFileName: { type: String, default: "" },
    workbookChecksum: { type: String, default: "" },
    importedAt: { type: String, default: "" },
    importedBy: { type: String, default: "" },
    reconciled: { type: Boolean, default: false },
    dryRunVerified: { type: Boolean, default: false },
    externalLinkWarnings: [String]
  },
  historicalReviewFlags: [{
    recordId: String,
    entityType: String,
    warning: String,
    status: { type: String, enum: ['Open', 'Resolved'], default: 'Open' }
  }],
  notes: { type: String, default: "" }
}, { timestamps: true });

module.exports = mongoose.model('ChinaShipment', ChinaShipmentSchema);
