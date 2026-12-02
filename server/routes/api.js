const express = require('express');
const router = express.Router();
const store = require('../data/store');
const { getDbStatus } = require('../config/db');
const {
  getAlertsOverview,
  triggerAlertEmailForCustomer,
  triggerBatchAlerts
} = require('../services/alertService');
const {
  authenticateAdmin,
  authenticatePartner,
  changeAdminPassword,
  requireAuth,
  requireAdmin,
  loginRateLimiter,
  passwordChangeRateLimiter
} = require('../services/authService');

// ================= AUTHENTICATION =================
router.post('/auth/login', loginRateLimiter, async (req, res) => {
  try {
    const { path: portalPath, role, password, pin } = req.body || {};
    const normalizedPath = portalPath === 'local' ? 'local' : 'global';

    if (role === 'PARTNER') {
      const partnerCredential = typeof pin === 'string' ? pin : password;
      const result = await authenticatePartner(partnerCredential, normalizedPath);
      if (!result.ok) {
        if (result.status === 401 && req.recordRateLimitAttempt) req.recordRateLimitAttempt();
        return res.status(result.status).json({ success: false, message: result.message });
      }
      if (req.resetRateLimitAttempts) req.resetRateLimitAttempts();
      return res.json({ success: true, token: result.token, user: result.user });
    }

    if (role === 'ADMIN' || (!role && normalizedPath === 'local')) {
      const adminPassword = typeof password === 'string' ? password : pin;
      const result = await authenticateAdmin(adminPassword, normalizedPath);
      if (!result.ok) {
        if (result.status === 401 && req.recordRateLimitAttempt) req.recordRateLimitAttempt();
        return res.status(result.status).json({ success: false, message: result.message });
      }
      if (req.resetRateLimitAttempts) req.resetRateLimitAttempts();
      return res.json({ success: true, token: result.token, user: result.user });
    }

    return res.status(400).json({ success: false, message: 'Invalid login role specified.' });
  } catch (err) {
    console.error('[Auth] Login error:', err.message);
    return res.status(500).json({ success: false, message: 'Authentication error. Please try again.' });
  }
});

router.get('/auth/session', requireAuth, (req, res) => {
  return res.json({ success: true, user: req.user });
});

router.post('/auth/logout', (req, res) => {
  return res.json({ success: true, message: 'Logged out successfully.' });
});

router.post('/auth/change-password', passwordChangeRateLimiter, requireAuth, requireAdmin, async (req, res) => {
  try {
    if (req.recordRateLimitAttempt) req.recordRateLimitAttempt();
    const { currentPassword, newPassword, confirmPassword } = req.body || {};
    const result = await changeAdminPassword({
      currentPassword,
      newPassword,
      confirmPassword
    });
    if (result.ok && req.resetRateLimitAttempts) {
      req.resetRateLimitAttempts();
    }
    return res.status(result.status).json({ success: result.ok, message: result.message });
  } catch (err) {
    console.error('[Auth] Password change error:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to change password. Please try again.' });
  }
});

// ================= ADMIN-ONLY COMPANY SETTINGS =================
router.get('/admin/company-settings', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [localCfg, globalCfg] = await Promise.all([
      store.getLocalConfig(),
      store.getGlobalConfig()
    ]);
    res.json({
      success: true,
      data: {
        company: localCfg?.company || {},
        bank: localCfg?.bank || {},
        alertSettings: localCfg?.alertSettings || {},
        globalConfig: {
          usdRate: globalCfg?.usdRate ?? 330,
          lang: globalCfg?.lang || 'en'
        }
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/admin/company-settings', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { company, bank, alertSettings, globalConfig } = req.body || {};
    const localUpdates = {};
    if (company && typeof company === 'object') localUpdates.company = company;
    if (bank && typeof bank === 'object') localUpdates.bank = bank;
    if (alertSettings && typeof alertSettings === 'object') localUpdates.alertSettings = alertSettings;

    let updatedLocal = null;
    if (Object.keys(localUpdates).length > 0) {
      updatedLocal = await store.updateLocalConfig(localUpdates);
    } else {
      updatedLocal = await store.getLocalConfig();
    }

    let updatedGlobal = null;
    if (globalConfig && typeof globalConfig === 'object') {
      const globalUpdates = {};
      if (globalConfig.usdRate !== undefined) globalUpdates.usdRate = Number(globalConfig.usdRate) || 330;
      if (globalConfig.lang) globalUpdates.lang = globalConfig.lang;
      if (Object.keys(globalUpdates).length > 0) {
        updatedGlobal = await store.updateGlobalConfig(globalUpdates);
      }
    }
    if (!updatedGlobal) updatedGlobal = await store.getGlobalConfig();

    res.json({
      success: true,
      data: {
        company: updatedLocal?.company || {},
        bank: updatedLocal?.bank || {},
        alertSettings: updatedLocal?.alertSettings || {},
        globalConfig: {
          usdRate: updatedGlobal?.usdRate ?? 330,
          lang: updatedGlobal?.lang || 'en'
        },
        localConfig: updatedLocal
      }
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ================= SYSTEM / DB STATUS =================
router.get('/system/status', (req, res) => {
  res.json({
    version: '2.1.0-mongo-exclusive',
    timestamp: new Date().toISOString(),
    db: getDbStatus()
  });
});

// ================= GLOBAL PATH: MACHINERY MASTER (GLOBAL WAREHOUSE) =================
router.get('/global/machines', requireAuth, async (req, res) => {
  try {
    const machines = await store.getGlobalMachines();
    res.json(machines);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/global/machines', requireAuth, async (req, res) => {
  try {
    const created = await store.addGlobalMachine(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/global/machines/:id', requireAuth, async (req, res) => {
  try {
    const updated = await store.updateGlobalMachine(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/global/machines/:id', requireAuth, async (req, res) => {
  try {
    await store.deleteGlobalMachine(req.params.id);
    res.json({ success: true, message: `SKU ${req.params.id} removed.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/global/reset-baseline', requireAuth, requireAdmin, async (req, res) => {
  try {
    await store.resetGlobalBaseline();
    res.json({ success: true, message: 'System restored to 26-model baseline fleet.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= GLOBAL PATH: APPAREL CLIENTS =================
router.get('/global/clients', requireAuth, async (req, res) => {
  try {
    const clients = await store.getGlobalClients();
    res.json(clients);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/global/clients', requireAuth, async (req, res) => {
  try {
    const created = await store.addGlobalClient(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/global/clients/:id', requireAuth, async (req, res) => {
  try {
    const updated = await store.updateGlobalClient(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/global/clients/:id', requireAuth, async (req, res) => {
  try {
    await store.deleteGlobalClient(req.params.id);
    res.json({ success: true, message: `Client ${req.params.id} removed.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Non-confidential profit allocation metadata linked from China Shipment items (for Global Sales creation)
router.get('/global/machine-ownership-rules', requireAuth, async (req, res) => {
  try {
    const rules = await store.getMachineOwnershipRules();
    res.json(rules);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= GLOBAL PATH: SALES & AUDIT LEDGER =================
router.get('/global/sales', requireAuth, async (req, res) => {
  try {
    const sales = await store.getGlobalSales();
    res.json(sales);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/global/sales', requireAuth, async (req, res) => {
  try {
    const saleBody = { ...req.body };
    // Apply item-level ownership profit rule automatically for newly linked sales if not explicitly overridden
    if (!saleBody.ownershipCategory && saleBody.machineId) {
      const rules = await store.getMachineOwnershipRules();
      const matchedRule = rules.find(
        r => r.globalMachineId === saleBody.machineId || r.sourceSku === saleBody.machineId
      );
      if (matchedRule) {
        saleBody.ownershipCategory = matchedRule.ownershipCategory;
        saleBody.sourceShipmentId = matchedRule.sourceShipmentId;
        saleBody.sourceShipmentItemId = matchedRule.sourceShipmentItemId;
        saleBody.sourceSku = matchedRule.sourceSku;
        if (!req.body.profitAllocation) {
          saleBody.profitAllocation =
            matchedRule.ownershipCategory === 'GLOBAL_EXCLUSIVE' ? 'GLOBAL_100' : 'CONSORTIUM_50_50';
          saleBody.anujayaProfitShare = matchedRule.anujayaProfitShare;
          saleBody.globalProfitShare = matchedRule.globalProfitShare;
        }
      }
    }
    const created = await store.addGlobalSale(saleBody);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/global/sales/:id', requireAuth, async (req, res) => {
  try {
    const updated = await store.updateGlobalSale(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/global/sales/:id', requireAuth, async (req, res) => {
  try {
    await store.deleteGlobalSale(req.params.id);
    res.json({ success: true, message: `Sale #${req.params.id} permanently removed.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= GLOBAL PATH: PARTNER DISBURSEMENTS & SETTLEMENT =================
router.get('/global/disbursements', requireAuth, async (req, res) => {
  try {
    const disbs = await store.getGlobalDisbursements();
    res.json(disbs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/global/disbursements', requireAuth, async (req, res) => {
  try {
    const created = await store.addGlobalDisbursement(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/global/disbursements/:id', requireAuth, async (req, res) => {
  try {
    const updated = await store.updateGlobalDisbursement(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/global/disbursements/:id', requireAuth, async (req, res) => {
  try {
    await store.deleteGlobalDisbursement(req.params.id);
    res.json({ success: true, message: `Disbursement #${req.params.id} deleted.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= GLOBAL PATH: CONFIG (USD RATE & LANGUAGE) =================
router.get('/global/config', requireAuth, async (req, res) => {
  try {
    const cfg = await store.getGlobalConfig();
    res.json(cfg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/global/config', requireAuth, async (req, res) => {
  try {
    const updated = await store.updateGlobalConfig(req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ================= LOCAL PATH: MACHINERY MASTER (LOCAL YARD WAREHOUSE) =================
router.get('/local/machines', requireAuth, requireAdmin, async (req, res) => {
  try {
    const machines = await store.getLocalMachines();
    res.json(machines);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/local/machines', requireAuth, requireAdmin, async (req, res) => {
  try {
    const created = await store.addLocalMachine(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/local/machines/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const updated = await store.updateLocalMachine(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/local/machines/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await store.deleteLocalMachine(req.params.id);
    res.json({ success: true, message: `Local machine ${req.params.id} removed.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= LOCAL PATH: MASTER CUSTOMERS & FLEET AGREEMENTS =================
router.get('/local/customers', requireAuth, requireAdmin, async (req, res) => {
  try {
    const customers = await store.getLocalCustomers();
    res.json(customers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/local/customers', requireAuth, requireAdmin, async (req, res) => {
  try {
    const created = await store.addLocalCustomer(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/local/customers/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const updated = await store.updateLocalCustomer(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/local/customers/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await store.deleteLocalCustomer(req.params.id);
    res.json({ success: true, message: `Customer ${req.params.id} deleted.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= LOCAL PATH: PAYMENTS =================
router.get('/local/payments', requireAuth, requireAdmin, async (req, res) => {
  try {
    const payments = await store.getLocalPayments();
    res.json(payments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/local/payments', requireAuth, requireAdmin, async (req, res) => {
  try {
    const created = await store.addLocalPayment(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/local/payments/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const updated = await store.updateLocalPayment(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/local/payments/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await store.deleteLocalPayment(req.params.id);
    res.json({ success: true, message: `Payment ${req.params.id} removed.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= LOCAL PATH: SOURCING PARTNERS =================
router.get('/local/partners', requireAuth, requireAdmin, async (req, res) => {
  try {
    const partners = await store.getLocalPartners();
    res.json(partners);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/local/partners', requireAuth, requireAdmin, async (req, res) => {
  try {
    const created = await store.addLocalPartner(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/local/partners/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const updated = await store.updateLocalPartner(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/local/partners/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await store.deleteLocalPartner(req.params.id);
    res.json({ success: true, message: `Partner ${req.params.id} removed.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= LOCAL PATH: EXPENSES =================
router.get('/local/expenses', requireAuth, requireAdmin, async (req, res) => {
  try {
    const expenses = await store.getLocalExpenses();
    res.json(expenses);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/local/expenses', requireAuth, requireAdmin, async (req, res) => {
  try {
    const created = await store.addLocalExpense(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/local/expenses/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const updated = await store.updateLocalExpense(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/local/expenses/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await store.deleteLocalExpense(req.params.id);
    res.json({ success: true, message: `Expense ${req.params.id} removed.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= LOCAL PATH: CONFIG =================
router.get('/local/config', requireAuth, requireAdmin, async (req, res) => {
  try {
    const cfg = await store.getLocalConfig();
    res.json(cfg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/local/config', requireAuth, requireAdmin, async (req, res) => {
  try {
    const updated = await store.updateLocalConfig(req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ================= AUTOMATED DUE DATES & ALERTS ENGINE =================
router.get('/alerts/overview', requireAuth, requireAdmin, async (req, res) => {
  try {
    const overview = await getAlertsOverview();
    res.json(overview);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/alerts/send/:customerId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await triggerAlertEmailForCustomer(req.params.customerId);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/alerts/send-batch', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await triggerBatchAlerts();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/alerts/logs', requireAuth, requireAdmin, async (req, res) => {
  try {
    const logs = await store.getAlertLogs(50);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Export Master Audit Data (Admin-Only; strictly excludes AdminAuth credentials/hashes)
router.get('/system/export-audit', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [
      globalMachines, globalSales, globalDisbursements, globalConfig,
      localMachines, localCustomers, localPayments, localPartners, localExpenses, localConfig
    ] = await Promise.all([
      store.getGlobalMachines(), store.getGlobalSales(), store.getGlobalDisbursements(), store.getGlobalConfig(),
      store.getLocalMachines(), store.getLocalCustomers(), store.getLocalPayments(), store.getLocalPartners(),
      store.getLocalExpenses(), store.getLocalConfig()
    ]);

    res.json({
      application: "ANUJAYA & GLOBAL ENTERPRISES ERP",
      version: "8.0-ENTERPRISE",
      exportTimestamp: new Date().toISOString(),
      globalModule: {
        machines: globalMachines,
        sales: globalSales,
        disbursements: globalDisbursements,
        config: globalConfig
      },
      localRentalModule: {
        machines: localMachines,
        customers: localCustomers,
        payments: localPayments,
        partners: localPartners,
        expenses: localExpenses,
        config: localConfig
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= GLOBAL PATH: CHINA IMPORT & FINANCIAL SETTLEMENTS =================
router.get('/global/china-shipments', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipments = await store.getChinaShipments();
    res.json(shipments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/global/china-shipments/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: "China Shipment not found" });
    res.json(shipment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/global/china-shipments', requireAuth, requireAdmin, async (req, res) => {
  try {
    const created = await store.addChinaShipment(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/global/china-shipments/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const updated = await store.updateChinaShipment(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: "Shipment not found" });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/global/china-shipments/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await store.deleteChinaShipment(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Inventory Goods Receipt & Stock Intake
router.post('/global/china-shipments/:id/goods-receipt', requireAuth, requireAdmin, async (req, res) => {
  try {
    const updated = await store.receiveChinaShipmentStock(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Record Partner Payment Receipt (Global Inflow)
router.post('/global/china-shipments/:id/partner-receipts', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: "Shipment not found" });

    const receipt = {
      id: `PR-${Date.now().toString().slice(-6)}`,
      receiptId: req.body.receiptId || `GLB-${String((shipment.partnerReceipts || []).length + 1).padStart(3, '0')}`,
      date: req.body.date || new Date().toISOString().slice(0, 10),
      partnerName: req.body.partnerName || "Global Apparel Solutions",
      paymentMethod: req.body.paymentMethod || "Bank Transfer",
      reference: req.body.reference || "",
      amountLkr: Number(req.body.amountLkr) || 0,
      allocationStatus: req.body.allocationStatus || "Allocated",
      notes: req.body.notes || "",
      status: req.body.status || "Confirmed"
    };

    const newAuditLog = {
      id: `LOG-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      action: "Partner Receipt Recorded",
      user: req.body.recordedBy || "Admin",
      details: `Received LKR ${receipt.amountLkr.toLocaleString()} from ${receipt.partnerName} (${receipt.receiptId})`
    };

    const updated = await store.updateChinaShipment(req.params.id, {
      partnerReceipts: [...(shipment.partnerReceipts || []), receipt],
      auditLogs: [...(shipment.auditLogs || []), newAuditLog]
    });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Record Supplier Settlement to China (Outflow)
router.post('/global/china-shipments/:id/supplier-payments', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: "Shipment not found" });

    const foreignAmount = Number(req.body.foreignAmount) || 0;
    const appliedFxRate = Number(req.body.appliedFxRate) || 0;
    const settledLkr = Number(req.body.settledLkr) || (foreignAmount * appliedFxRate);

    const payment = {
      id: `SP-${Date.now().toString().slice(-6)}`,
      trxId: req.body.trxId || `TRX-${String((shipment.supplierPayments || []).length + 1).padStart(3, '0')}`,
      paymentDate: req.body.paymentDate || new Date().toISOString().slice(0, 10),
      channel: req.body.channel || "Intermediary Remittance",
      intermediaryId: req.body.intermediaryId || "",
      intermediaryName: req.body.intermediaryName || "",
      currency: req.body.currency || "RMB",
      foreignAmount: foreignAmount,
      appliedFxRate: appliedFxRate,
      settledLkr: settledLkr,
      sourceOfFunds: req.body.sourceOfFunds || "Joint Partnership",
      reference: req.body.reference || "",
      status: req.body.status || "Confirmed",
      isNeedsReview: !!req.body.isNeedsReview,
      reviewNote: req.body.reviewNote || "",
      notes: req.body.notes || ""
    };

    const newAuditLog = {
      id: `LOG-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      action: "Supplier Settlement Recorded",
      user: req.body.recordedBy || "Admin",
      details: `Settled ${payment.foreignAmount} ${payment.currency} (LKR ${payment.settledLkr.toLocaleString()}) via ${payment.intermediaryName || payment.channel}`
    };

    const updated = await store.updateChinaShipment(req.params.id, {
      supplierPayments: [...(shipment.supplierPayments || []), payment],
      auditLogs: [...(shipment.auditLogs || []), newAuditLog]
    });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Record Cash Given to Intermediary (Advance)
router.post('/global/china-shipments/:id/intermediary-advances', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: "Shipment not found" });

    const advance = {
      id: `ADV-${Date.now().toString().slice(-6)}`,
      intermediaryId: req.body.intermediaryId || "",
      intermediaryName: req.body.intermediaryName || "",
      date: req.body.date || new Date().toISOString().slice(0, 10),
      description: req.body.description || "Cash advance for foreign supplier remittance",
      bankReference: req.body.bankReference || "",
      amountLkr: Number(req.body.amountLkr) || 0,
      notes: req.body.notes || ""
    };

    const newAuditLog = {
      id: `LOG-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      action: "Intermediary Cash Advance",
      user: req.body.recordedBy || "Admin",
      details: `Handed over LKR ${advance.amountLkr.toLocaleString()} to ${advance.intermediaryName} (Ref: ${advance.bankReference})`
    };

    const updated = await store.updateChinaShipment(req.params.id, {
      intermediaryAdvances: [...(shipment.intermediaryAdvances || []), advance],
      auditLogs: [...(shipment.auditLogs || []), newAuditLog]
    });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Record Customs / Clearing Expense
router.post('/global/china-shipments/:id/customs-expenses', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: "Shipment not found" });

    const expense = {
      id: `CE-${Date.now().toString().slice(-6)}`,
      category: req.body.category || "Customs Duty & CESS",
      description: req.body.description || "",
      estimatedLkr: Number(req.body.estimatedLkr) || 0,
      actualLkr: Number(req.body.actualLkr) || 0,
      paymentDate: req.body.paymentDate || new Date().toISOString().slice(0, 10),
      paidBy: req.body.paidBy || "Our Company",
      reference: req.body.reference || "",
      status: req.body.status || "Paid"
    };

    const updated = await store.updateChinaShipment(req.params.id, {
      customsExpenses: [...(shipment.customsExpenses || []), expense]
    });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── Partner Receipt: Delete by record id ───────────────────────────────────
router.delete('/global/china-shipments/:id/partner-receipts/:recordId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
    const updated = await store.updateChinaShipment(req.params.id, {
      partnerReceipts: (shipment.partnerReceipts || []).filter(r => r.id !== req.params.recordId)
    });
    res.json(updated);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Partner Receipt: Edit by record id ─────────────────────────────────────
router.put('/global/china-shipments/:id/partner-receipts/:recordId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
    const updated = await store.updateChinaShipment(req.params.id, {
      partnerReceipts: (shipment.partnerReceipts || []).map(r =>
        r.id === req.params.recordId ? { ...r, ...req.body } : r
      )
    });
    res.json(updated);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// ─── Supplier Payment: Delete by record id ───────────────────────────────────
router.delete('/global/china-shipments/:id/supplier-payments/:recordId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
    const updated = await store.updateChinaShipment(req.params.id, {
      supplierPayments: (shipment.supplierPayments || []).filter(p => p.id !== req.params.recordId)
    });
    res.json(updated);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Supplier Payment: Edit by record id ────────────────────────────────────
router.put('/global/china-shipments/:id/supplier-payments/:recordId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
    const updated = await store.updateChinaShipment(req.params.id, {
      supplierPayments: (shipment.supplierPayments || []).map(p =>
        p.id === req.params.recordId ? { ...p, ...req.body } : p
      )
    });
    res.json(updated);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// ─── Intermediary Advance: Delete by record id ───────────────────────────────
router.delete('/global/china-shipments/:id/intermediary-advances/:recordId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
    const updated = await store.updateChinaShipment(req.params.id, {
      intermediaryAdvances: (shipment.intermediaryAdvances || []).filter(a => a.id !== req.params.recordId)
    });
    res.json(updated);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Intermediary Advance: Edit by record id ─────────────────────────────────
router.put('/global/china-shipments/:id/intermediary-advances/:recordId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
    const updated = await store.updateChinaShipment(req.params.id, {
      intermediaryAdvances: (shipment.intermediaryAdvances || []).map(a =>
        a.id === req.params.recordId ? { ...a, ...req.body } : a
      )
    });
    res.json(updated);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// ─── Customs Expense: Delete by record id ────────────────────────────────────
router.delete('/global/china-shipments/:id/customs-expenses/:recordId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
    const updated = await store.updateChinaShipment(req.params.id, {
      customsExpenses: (shipment.customsExpenses || []).filter(e => e.id !== req.params.recordId)
    });
    res.json(updated);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Customs Expense: Edit by record id ──────────────────────────────────────
router.put('/global/china-shipments/:id/customs-expenses/:recordId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const shipment = await store.getChinaShipment(req.params.id);
    if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
    const updated = await store.updateChinaShipment(req.params.id, {
      customsExpenses: (shipment.customsExpenses || []).map(e =>
        e.id === req.params.recordId ? { ...e, ...req.body } : e
      )
    });
    res.json(updated);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

module.exports = router;
