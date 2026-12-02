// Production Backend URL (Render)
const PRODUCTION_BACKEND_URL = 'https://anujaya-enterprises-erp-system.onrender.com';

// Resolves backend URL from environment variables with fallback to Render in production
const RAW_BACKEND_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '' : PRODUCTION_BACKEND_URL);
export const BACKEND_URL = RAW_BACKEND_URL ? RAW_BACKEND_URL.replace(/\/+$/, '') : '';
export const API_BASE = BACKEND_URL ? `${BACKEND_URL}/api` : '/api';

const TOKEN_STORAGE_KEY = 'consortium_erp_token';
let unauthorizedHandler = null;

export function getAuthToken() {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthToken() {
  setAuthToken('');
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

// Normalises ALL backend responses into { success: bool, data: any, status?: number }
// so App.jsx can safely do `if (res.success) setState(res.data)`.
async function req(url, options = {}) {
  try {
    const token = getAuthToken();
    const headers = {
      ...(options.headers || {})
    };
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(url, { ...options, headers });
    let json = null;
    try {
      json = await response.json();
    } catch {
      json = null;
    }

    if (response.status === 401 && !url.includes('/auth/login')) {
      if (unauthorizedHandler) {
        unauthorizedHandler(json || { message: 'Session expired or invalidated. Please log in again.' });
      }
      return {
        success: false,
        status: 401,
        code: json?.code,
        message: json?.message || 'Authentication required.',
        error: json?.error || json?.message || 'Authentication required.'
      };
    }

    if (json && typeof json.success === 'boolean') {
      return { ...json, status: response.status };
    }
    if (!response.ok) {
      return {
        success: false,
        status: response.status,
        message: json?.message || json?.error || `HTTP ${response.status}`,
        error: json?.error || json?.message || `HTTP ${response.status}`
      };
    }
    return { success: true, status: response.status, data: json };
  } catch (err) {
    return { success: false, error: err.message, message: err.message };
  }
}

function ensureArray(res) {
  if (res.success && !Array.isArray(res.data)) res.data = [];
  return res;
}

function ensureObject(res, fallback = {}) {
  if (res.success && (res.data === null || typeof res.data !== 'object' || Array.isArray(res.data))) {
    res.data = fallback;
  }
  return res;
}

const J = { 'Content-Type': 'application/json' };

export const api = {
  getAuthToken,
  setAuthToken,
  clearAuthToken,
  setUnauthorizedHandler,

  async getSystemStatus() { return req(`${API_BASE}/system/status`); },

  async login(path, role, credential) {
    const payload = role === 'PARTNER'
      ? { path, role, pin: credential }
      : { path, role, password: credential };
    return req(`${API_BASE}/auth/login`, { method: 'POST', headers: J, body: JSON.stringify(payload) });
  },

  async verifySession() {
    return req(`${API_BASE}/auth/session`);
  },

  async logout() {
    return req(`${API_BASE}/auth/logout`, { method: 'POST' });
  },

  async changeAdminPassword({ currentPassword, newPassword, confirmPassword }) {
    return req(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      headers: J,
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
    });
  },

  async getCompanySettings() {
    return req(`${API_BASE}/admin/company-settings`);
  },

  async updateCompanySettings(data) {
    return req(`${API_BASE}/admin/company-settings`, {
      method: 'PUT',
      headers: J,
      body: JSON.stringify(data)
    });
  },

  // Global: Machines
  async getGlobalMachines() { return ensureArray(await req(`${API_BASE}/global/machines`)); },
  async getMachineOwnershipRules() { return ensureArray(await req(`${API_BASE}/global/machine-ownership-rules`)); },
  async addGlobalMachine(data) { return req(`${API_BASE}/global/machines`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async updateGlobalMachine(id, data) { return req(`${API_BASE}/global/machines/${id}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteGlobalMachine(id) { return req(`${API_BASE}/global/machines/${id}`, { method: 'DELETE' }); },
  async resetGlobalBaseline() { return ensureArray(await req(`${API_BASE}/global/reset-baseline`, { method: 'POST' })); },

  // Global: Clients (Apparel Manufacturers)
  async getGlobalClients() { return ensureArray(await req(`${API_BASE}/global/clients`)); },
  async addGlobalClient(data) { return req(`${API_BASE}/global/clients`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async updateGlobalClient(id, data) { return req(`${API_BASE}/global/clients/${id}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteGlobalClient(id) { return req(`${API_BASE}/global/clients/${id}`, { method: 'DELETE' }); },

  // Global: Sales
  async getGlobalSales() { return ensureArray(await req(`${API_BASE}/global/sales`)); },
  async addGlobalSale(sale) { return req(`${API_BASE}/global/sales`, { method: 'POST', headers: J, body: JSON.stringify(sale) }); },
  async updateGlobalSale(id, data) { return req(`${API_BASE}/global/sales/${id}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteGlobalSale(id) { return req(`${API_BASE}/global/sales/${id}`, { method: 'DELETE' }); },

  // Global: Disbursements
  async getGlobalDisbursements() { return ensureArray(await req(`${API_BASE}/global/disbursements`)); },
  async addGlobalDisbursement(data) { return req(`${API_BASE}/global/disbursements`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async updateGlobalDisbursement(id, data) { return req(`${API_BASE}/global/disbursements/${id}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteGlobalDisbursement(id) { return req(`${API_BASE}/global/disbursements/${id}`, { method: 'DELETE' }); },

  // Global: Config
  async getGlobalConfig() { return ensureObject(await req(`${API_BASE}/global/config`), { usdRate: 330, openingCapitalReserve: 15000000 }); },
  async updateGlobalConfig(data) { return req(`${API_BASE}/global/config`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },

  // Global: China Import & Settlements
  async getChinaShipments() { return ensureArray(await req(`${API_BASE}/global/china-shipments`)); },
  async getChinaShipment(id) { return req(`${API_BASE}/global/china-shipments/${id}`); },
  async addChinaShipment(data) { return req(`${API_BASE}/global/china-shipments`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async updateChinaShipment(id, data) { return req(`${API_BASE}/global/china-shipments/${id}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteChinaShipment(id) { return req(`${API_BASE}/global/china-shipments/${id}`, { method: 'DELETE' }); },
  async receiveChinaShipmentStock(id, data) { return req(`${API_BASE}/global/china-shipments/${id}/goods-receipt`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async addPartnerReceipt(id, data) { return req(`${API_BASE}/global/china-shipments/${id}/partner-receipts`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async addSupplierPayment(id, data) { return req(`${API_BASE}/global/china-shipments/${id}/supplier-payments`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async addIntermediaryAdvance(id, data) { return req(`${API_BASE}/global/china-shipments/${id}/intermediary-advances`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async addCustomsExpense(id, data) { return req(`${API_BASE}/global/china-shipments/${id}/customs-expenses`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },

  // China: Sub-record Edit & Delete
  async deletePartnerReceipt(shipId, recordId) { return req(`${API_BASE}/global/china-shipments/${shipId}/partner-receipts/${recordId}`, { method: 'DELETE' }); },
  async updatePartnerReceipt(shipId, recordId, data) { return req(`${API_BASE}/global/china-shipments/${shipId}/partner-receipts/${recordId}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteSupplierPayment(shipId, recordId) { return req(`${API_BASE}/global/china-shipments/${shipId}/supplier-payments/${recordId}`, { method: 'DELETE' }); },
  async updateSupplierPayment(shipId, recordId, data) { return req(`${API_BASE}/global/china-shipments/${shipId}/supplier-payments/${recordId}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteIntermediaryAdvance(shipId, recordId) { return req(`${API_BASE}/global/china-shipments/${shipId}/intermediary-advances/${recordId}`, { method: 'DELETE' }); },
  async updateIntermediaryAdvance(shipId, recordId, data) { return req(`${API_BASE}/global/china-shipments/${shipId}/intermediary-advances/${recordId}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteCustomsExpense(shipId, recordId) { return req(`${API_BASE}/global/china-shipments/${shipId}/customs-expenses/${recordId}`, { method: 'DELETE' }); },
  async updateCustomsExpense(shipId, recordId, data) { return req(`${API_BASE}/global/china-shipments/${shipId}/customs-expenses/${recordId}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },

  // Local: Machines
  async getLocalMachines() { return ensureArray(await req(`${API_BASE}/local/machines`)); },
  async addLocalMachine(data) { return req(`${API_BASE}/local/machines`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async updateLocalMachine(id, data) { return req(`${API_BASE}/local/machines/${id}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteLocalMachine(id) { return req(`${API_BASE}/local/machines/${id}`, { method: 'DELETE' }); },

  // Local: Customers
  async getLocalCustomers() { return ensureArray(await req(`${API_BASE}/local/customers`)); },
  async addLocalCustomer(data) { return req(`${API_BASE}/local/customers`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async updateLocalCustomer(id, data) { return req(`${API_BASE}/local/customers/${id}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteLocalCustomer(id) { return req(`${API_BASE}/local/customers/${id}`, { method: 'DELETE' }); },

  // Local: Payments
  async getLocalPayments() { return ensureArray(await req(`${API_BASE}/local/payments`)); },
  async addLocalPayment(data) { return req(`${API_BASE}/local/payments`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async updateLocalPayment(id, data) { return req(`${API_BASE}/local/payments/${id}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteLocalPayment(id) { return req(`${API_BASE}/local/payments/${id}`, { method: 'DELETE' }); },

  // Local: Partners
  async getLocalPartners() { return ensureArray(await req(`${API_BASE}/local/partners`)); },
  async addLocalPartner(data) { return req(`${API_BASE}/local/partners`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async updateLocalPartner(id, data) { return req(`${API_BASE}/local/partners/${id}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteLocalPartner(id) { return req(`${API_BASE}/local/partners/${id}`, { method: 'DELETE' }); },

  // Local: Expenses
  async getLocalExpenses() { return ensureArray(await req(`${API_BASE}/local/expenses`)); },
  async addLocalExpense(data) { return req(`${API_BASE}/local/expenses`, { method: 'POST', headers: J, body: JSON.stringify(data) }); },
  async updateLocalExpense(id, data) { return req(`${API_BASE}/local/expenses/${id}`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },
  async deleteLocalExpense(id) { return req(`${API_BASE}/local/expenses/${id}`, { method: 'DELETE' }); },

  // Local: Config
  async getLocalConfig() {
    return ensureObject(await req(`${API_BASE}/local/config`), {
      activeMonth: '2026-03', allMonths: ['2026-01', '2026-02', '2026-03'],
    });
  },
  async updateLocalConfig(data) { return req(`${API_BASE}/local/config`, { method: 'PUT', headers: J, body: JSON.stringify(data) }); },

  // Alerts
  async getAlertsOverview() {
    return ensureObject(await req(`${API_BASE}/alerts/overview`), {
      activeAlerts: [], counts: { total: 0, sevenDays: 0, threeDays: 0, dueToday: 0, overdue: 0 },
    });
  },
  async sendCustomerAlert(customerId) { return req(`${API_BASE}/alerts/send/${customerId}`, { method: 'POST' }); },
  async sendBatchAlerts() { return req(`${API_BASE}/alerts/send-batch`, { method: 'POST' }); },
  async getAlertLogs() { return ensureArray(await req(`${API_BASE}/alerts/logs`)); },

  // Audit Export
  async exportFullAudit() { return req(`${API_BASE}/system/export-audit`); },
};
