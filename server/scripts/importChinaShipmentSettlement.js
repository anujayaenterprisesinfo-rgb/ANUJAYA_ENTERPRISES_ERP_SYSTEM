const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { connectDB, isMongoConnected } = require('../config/db');
const ChinaShipment = require('../models/ChinaShipment');
const GlobalMachine = require('../models/GlobalMachine');
const {
  AUTHORITATIVE_SHIPMENT_ID,
  DEFAULT_SHIPMENT_NO,
  parseAndValidateChinaWorkbook,
  buildShipmentDocument
} = require('../services/chinaWorkbookImporter');

function parseCliArgs(argv) {
  const args = {
    file: '',
    dryRun: false,
    shipmentNo: DEFAULT_SHIPMENT_NO,
    backupDir: '',
    importedBy: 'CLI Importer'
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--file' && argv[i + 1]) {
      args.file = argv[i + 1];
      i += 1;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    } else if (token === '--shipment-no' && argv[i + 1]) {
      args.shipmentNo = argv[i + 1];
      i += 1;
    } else if (token === '--backup-dir' && argv[i + 1]) {
      args.backupDir = argv[i + 1];
      i += 1;
    } else if (token === '--imported-by' && argv[i + 1]) {
      args.importedBy = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

async function runCli() {
  const args = parseCliArgs(process.argv.slice(2));
  if (!args.file) {
    console.error('Usage: node server/scripts/importChinaShipmentSettlement.js --file "<path-to-xlsx>" [--dry-run] [--backup-dir "<dir>"]');
    process.exit(1);
  }

  const resolvedFile = path.resolve(args.file);
  if (!fs.existsSync(resolvedFile)) {
    console.error(`Workbook file not found: ${resolvedFile}`);
    process.exit(1);
  }

  // Authoritative MongoDB connection required — fail closed if DB unavailable
  await connectDB();
  if (!isMongoConnected() || mongoose.connection.readyState !== 1) {
    console.error('FATAL: Authoritative MongoDB connection failed. Refusing silent local fallback.');
    process.exit(2);
  }

  try {
    const globalMachines = await GlobalMachine.find().lean();
    const existingShipment = await ChinaShipment.findOne({
      $or: [
        { id: AUTHORITATIVE_SHIPMENT_ID },
        { shipmentNo: args.shipmentNo },
        { 'importMetadata.sourceFileName': path.basename(resolvedFile) }
      ]
    }).lean();

    const parsed = parseAndValidateChinaWorkbook(resolvedFile, globalMachines);
    const docToPersist = buildShipmentDocument(parsed, existingShipment, {
      shipmentNo: args.shipmentNo,
      importedBy: args.importedBy
    });

    const summary = docToPersist.financialSummary;
    console.log('=== CHINA WORKBOOK RECONCILIATION SUMMARY ===');
    console.log(`Source Workbook   : ${parsed.sourceFileName}`);
    console.log(`SHA-256 Checksum  : ${parsed.workbookChecksum}`);
    console.log(`Mode              : ${args.dryRun ? 'DRY RUN (No DB Writes)' : 'LIVE MONGODB IMPORT'}`);
    console.log(`Existing Shipment : ${existingShipment ? `${existingShipment.id} (${existingShipment.shipmentNo})` : 'None (creating new authoritative shipment)'}`);
    console.log(`SKUs / Units      : ${summary.totalSkuCount} SKUs / ${summary.totalUnits} units`);
    console.log(`Shared            : ${summary.sharedSkuCount} SKUs / ${summary.sharedUnits} units / ${summary.sharedSupplierCostLkr.toFixed(2)} LKR`);
    console.log(`Global Exclusive  : ${summary.globalExclusiveSkuCount} SKUs / ${summary.globalExclusiveUnits} units / ${summary.globalExclusiveSupplierCostLkr.toFixed(2)} LKR`);
    console.log(`Total FOB USD     : ${summary.totalListedFobUsd.toFixed(2)} USD @ ${summary.budgetUsdRate.toFixed(2)} LKR/USD`);
    console.log(`Source Adjustment : +${summary.sourceCostAdjustmentLkr.toFixed(2)} LKR`);
    console.log(`Total Supplier    : ${summary.totalSupplierCostLkr.toFixed(2)} LKR`);
    console.log(`Estimated Tax     : ${summary.estimatedTaxTotalLkr.toFixed(2)} LKR`);
    console.log(`Estimated Landed  : ${summary.estimatedLandedCostTotalLkr.toFixed(2)} LKR`);
    console.log(`Anujaya Share/Paid: ${summary.anujayaPayableShareLkr.toFixed(2)} / ${summary.anujayaPaidSoFarLkr.toFixed(2)} (Rem: ${summary.anujayaRemainingDueLkr.toFixed(2)})`);
    console.log(`Global Share/Paid : ${summary.globalPayableShareLkr.toFixed(2)} / ${summary.globalPaidSoFarLkr.toFixed(2)} (Rem: ${summary.globalRemainingDueLkr.toFixed(2)}, ${summary.globalProgressPct}%)`);
    console.log(`Priority 1 Excl   : ${summary.globalPriorityAllocation.exclusivePaidLkr.toFixed(2)} / ${summary.globalPriorityAllocation.exclusivePayableLkr.toFixed(2)} (Rem: ${summary.globalPriorityAllocation.exclusiveRemainingLkr.toFixed(2)})`);
    console.log(`Priority 2 Shared : ${summary.globalPriorityAllocation.sharedPaidLkr.toFixed(2)} / ${summary.globalPriorityAllocation.sharedPayableLkr.toFixed(2)} (Rem: ${summary.globalPriorityAllocation.sharedRemainingLkr.toFixed(2)})`);
    console.log(`Total Settled/Rem : ${summary.totalSettledToChinaLkr.toFixed(2)} / ${summary.remainingSupplierBalanceLkr.toFixed(2)} (${summary.totalPaymentProgressPct}%)`);
    console.log(`Review Flags      : ${docToPersist.historicalReviewFlags.length}`);

    if (args.dryRun) {
      console.log('Dry-run validation passed. Exiting without database changes.');
      await mongoose.disconnect();
      return;
    }

    // Create backup before writing to MongoDB if backupDir specified
    if (args.backupDir) {
      fs.mkdirSync(args.backupDir, { recursive: true });
      const backupFile = path.join(args.backupDir, `mongodb-backup-${Date.now()}.json`);
      const allShipments = await ChinaShipment.find().lean();
      const backupData = {
        timestamp: new Date().toISOString(),
        chinaShipments: allShipments,
        globalMachinesCount: globalMachines.length,
        globalMachinesSample: globalMachines.map(g => ({ id: g.id, brand: g.brand, model: g.model, initialStock: g.initialStock }))
      };
      fs.writeFileSync(backupFile, JSON.stringify(backupData, null, 2), 'utf8');
      console.log(`Pre-import MongoDB backup saved to: ${backupFile}`);
    }

    const { financialSummary: _omitSummary, ...mongoDoc } = docToPersist;
    await ChinaShipment.findOneAndUpdate(
      { id: mongoDoc.id },
      { $set: mongoDoc },
      { upsert: true, new: true, runValidators: true }
    );

    const verified = await ChinaShipment.findOne({ id: mongoDoc.id }).lean();
    if (!verified || (verified.items || []).length !== 30) {
      throw new Error('Post-write verification failed in MongoDB');
    }
    console.log(`SUCCESS: Authoritative ChinaShipment ${verified.id} persisted in MongoDB (${verified.items.length} items).`);
  } finally {
    await mongoose.disconnect();
  }
}

runCli().catch((err) => {
  console.error('IMPORT FAILED:', err);
  process.exit(1);
});
