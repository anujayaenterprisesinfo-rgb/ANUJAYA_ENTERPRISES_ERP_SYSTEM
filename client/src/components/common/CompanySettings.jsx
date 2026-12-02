import React, { useState, useEffect } from 'react';
import {
  Settings,
  Building2,
  Landmark,
  ShieldCheck,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Save,
  CheckCircle2,
  AlertTriangle,
  Bell,
  Globe
} from 'lucide-react';
import { api } from '../../services/api';

function validateNewPassword(password) {
  if (!password || password.length < 8) {
    return 'Password must contain at least 8 characters.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain an uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must contain a lowercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must contain a number.';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must contain a special character.';
  }
  return '';
}

export function CompanySettings({
  currentUser,
  localConfig,
  globalConfig,
  onSettingsUpdated,
  onPasswordChanged,
  addToast
}) {
  const isAdmin = currentUser?.role === 'ADMIN';

  // Company, Bank, Alert & Global Config State
  const [companyForm, setCompanyForm] = useState({
    name: localConfig?.companyInfo?.name || localConfig?.company?.name || 'ANUJAYA ENTERPRISES',
    regNo: localConfig?.companyInfo?.regNo || localConfig?.company?.regNo || 'PV/WP/78412',
    taglineEn: localConfig?.companyInfo?.taglineEn || localConfig?.company?.taglineEn || '',
    taglineSi: localConfig?.companyInfo?.taglineSi || localConfig?.company?.taglineSi || '',
    addressEn: localConfig?.companyInfo?.addressEn || localConfig?.company?.addressEn || '',
    addressSi: localConfig?.companyInfo?.addressSi || localConfig?.company?.addressSi || '',
    hotline: localConfig?.companyInfo?.hotline || localConfig?.company?.hotline || '',
    email: localConfig?.companyInfo?.email || localConfig?.company?.email || ''
  });

  const [bankForm, setBankForm] = useState({
    bankNameEn: localConfig?.bankInfo?.bankNameEn || localConfig?.bank?.bankNameEn || 'Bank Of Ceylon',
    accountName: localConfig?.bankInfo?.accountName || localConfig?.bank?.accountName || 'Anujaya Enterprises',
    accountNo: localConfig?.bankInfo?.accountNo || localConfig?.bank?.accountNo || '94459826',
    branchEn: localConfig?.bankInfo?.branchEn || localConfig?.bank?.branchEn || 'Ruwanwella Branch'
  });

  const [alertForm, setAlertForm] = useState({
    enabled: localConfig?.alertSettings?.enabled ?? true,
    dueDayOfMonth: localConfig?.alertSettings?.dueDayOfMonth ?? 5,
    adminNotificationEmail: localConfig?.alertSettings?.adminNotificationEmail || 'anujayaenterprises.info@gmail.com',
    cronHour: localConfig?.alertSettings?.cronHour ?? 8
  });

  const [usdRateInput, setUsdRateInput] = useState(String(globalConfig?.usdRate ?? 330));
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Security & Password Management State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    async function loadSettings() {
      setLoadingSettings(true);
      const res = await api.getCompanySettings();
      if (!active) return;
      if (res.success && res.data) {
        if (res.data.company) {
          setCompanyForm(prev => ({ ...prev, ...res.data.company }));
        }
        if (res.data.bank) {
          setBankForm(prev => ({ ...prev, ...res.data.bank }));
        }
        if (res.data.alertSettings) {
          setAlertForm(prev => ({ ...prev, ...res.data.alertSettings }));
        }
        if (res.data.globalConfig?.usdRate !== undefined) {
          setUsdRateInput(String(res.data.globalConfig.usdRate));
        }
      }
      setLoadingSettings(false);
    }
    loadSettings();
    return () => { active = false; };
}, [isAdmin]);

// Strict role guard: Admin-only component
if (!isAdmin) {
  return null;
}

const handleSaveCompanySettings = async (e) => {
  e.preventDefault();
  if (savingSettings) return;
  setSavingSettings(true);
  try {
    const payload = {
      company: companyForm,
      bank: bankForm,
      alertSettings: {
        ...alertForm,
        dueDayOfMonth: Math.min(28, Math.max(1, parseInt(alertForm.dueDayOfMonth, 10) || 5)),
        cronHour: Math.min(23, Math.max(0, parseInt(alertForm.cronHour, 10) || 8))
      },
      globalConfig: {
        usdRate: parseFloat(usdRateInput) || 330
      }
    };

    const res = await api.updateCompanySettings(payload);
    if (res.success && res.data) {
      if (onSettingsUpdated) onSettingsUpdated(res.data);
      if (addToast) addToast('Company settings saved to MongoDB.', 'success');
    } else {
      if (addToast) addToast(res.message || 'Failed to update company settings.', 'error');
    }
  } catch {
    if (addToast) addToast('Failed to update company settings.', 'error');
  } finally {
    setSavingSettings(false);
  }
};

// Live password rule indicators
const passwordRules = [
  { label: 'Minimum 8 characters', met: newPassword.length >= 8 },
  { label: 'At least one uppercase letter (A-Z)', met: /[A-Z]/.test(newPassword) },
  { label: 'At least one lowercase letter (a-z)', met: /[a-z]/.test(newPassword) },
  { label: 'At least one number (0-9)', met: /[0-9]/.test(newPassword) },
  { label: 'At least one special character (e.g. @, #, $, !)', met: /[^A-Za-z0-9]/.test(newPassword) }
];

const handleChangePassword = async (e) => {
  e.preventDefault();
  if (changingPassword) return;

  setPasswordError('');
  setPasswordSuccess('');

  if (!currentPassword) {
    setPasswordError('Current password is incorrect.');
    return;
  }

  const policyMsg = validateNewPassword(newPassword);
  if (policyMsg) {
    setPasswordError(policyMsg);
    return;
  }

  if (newPassword !== confirmPassword) {
    setPasswordError('Passwords do not match.');
    return;
  }

  if (newPassword === currentPassword) {
    setPasswordError('New password must be different from the current password.');
    return;
  }

  setChangingPassword(true);
  try {
    const res = await api.changeAdminPassword({
      currentPassword,
      newPassword,
      confirmPassword
    });

    if (res && res.success) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setPasswordSuccess('Password changed successfully.');
      if (addToast) addToast('Password changed successfully.', 'success');
      if (onPasswordChanged) {
        onPasswordChanged();
      }
      return;
    }

    setPasswordError(res?.message || 'Unable to change password. Please try again.');
  } catch {
    setPasswordError('Unable to change password. Please try again.');
  } finally {
    setChangingPassword(false);
  }
};

return (
  <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto">
    {/* Header */}
    <div className="glass-card rounded-3xl p-6 border border-carbon-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-sky-500/20 border border-emerald-500/30 text-emerald-400">
          <Settings className="w-7 h-7" />
        </div>
        <div>
          <h2 className="font-display font-black text-2xl text-white tracking-tight">
            Company Settings
          </h2>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            Enterprise Profile, Bank Remittance, Alert Preferences & Admin Security Controls
          </p>
        </div>
      </div>
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-700/60 text-emerald-300 font-mono text-xs font-bold self-start sm:self-center">
        <ShieldCheck className="w-4 h-4 text-emerald-400" />
        <span>Admin Exclusive Access</span>
      </div>
    </div>

    {/* Security & Password Management Section */}
    <section className="glass-card rounded-3xl p-6 sm:p-8 border border-emerald-500/30 shadow-xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-carbon-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-black text-lg text-white">
              Security &amp; Password Management
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              Shared Administrator credential for Global Enterprises &amp; Anujaya Enterprises Local ERP portals
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-carbon-950 border border-carbon-700 text-slate-300">
          Bcrypt Encrypted • Session Invalidation Enabled
        </span>
      </div>

      <form onSubmit={handleChangePassword} className="space-y-5 max-w-2xl">
        {/* Current Password */}
        <div className="space-y-1.5">
          <label htmlFor="admin-current-password" className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-300">
            Current Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
              <Lock className="w-4 h-4" />
            </div>
            <input
              id="admin-current-password"
              type={showCurrentPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current administrator password"
              className="w-full pl-10 pr-11 py-3 rounded-xl bg-carbon-950 border border-carbon-700 text-white text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            />
            <button
              type="button"
              aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
              onClick={() => setShowCurrentPassword(!showCurrentPassword)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-emerald-400 transition"
            >
              {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* New Password */}
        <div className="space-y-2">
          <label htmlFor="admin-new-password" className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-300">
            New Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
              <Lock className="w-4 h-4" />
            </div>
            <input
              id="admin-new-password"
              type={showNewPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter strong new password"
              className="w-full pl-10 pr-11 py-3 rounded-xl bg-carbon-950 border border-carbon-700 text-white text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            />
            <button
              type="button"
              aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
              onClick={() => setShowNewPassword(!showNewPassword)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-emerald-400 transition"
            >
              {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Password Requirements */}
          <div className="p-3.5 rounded-xl bg-carbon-950/80 border border-carbon-800 space-y-1.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold mb-1">
              Password Requirements
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {passwordRules.map((rule) => (
                <div
                  key={rule.label}
                  className={`flex items-center gap-2 text-xs font-sans ${rule.met ? 'text-emerald-400 font-medium' : 'text-slate-400'
                    }`}
                >
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${rule.met ? 'text-emerald-400' : 'text-slate-600'}`} />
                  <span>{rule.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Confirm New Password */}
        <div className="space-y-1.5">
          <label htmlFor="admin-confirm-password" className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-300">
            Confirm New Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
              <Lock className="w-4 h-4" />
            </div>
            <input
              id="admin-confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full pl-10 pr-11 py-3 rounded-xl bg-carbon-950 border border-carbon-700 text-white text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            />
            <button
              type="button"
              aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-emerald-400 transition"
            >
              {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {passwordError && (
          <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-200 text-xs flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{passwordError}</span>
          </div>
        )}

        {passwordSuccess && (
          <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-xs flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{passwordSuccess}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={changingPassword}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-mono font-bold uppercase tracking-wider shadow-lg shadow-emerald-950/50 transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <KeyRound className="w-4 h-4" />
            <span>{changingPassword ? 'Updating Password...' : 'Change Password'}</span>
          </button>
          <span className="text-[11px] text-slate-400 font-mono">
            All active Admin sessions will be signed out upon password change.
          </span>
        </div>
      </form>
    </section>

    {/* Enterprise Company, Bank & Alert Settings */}
    <form onSubmit={handleSaveCompanySettings} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Company Profile */}
        <div className="glass-card rounded-3xl p-6 border border-carbon-800/80 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-carbon-800">
            <Building2 className="w-5 h-5 text-sky-400" />
            <h3 className="font-display font-bold text-base text-white">Company Profile &amp; Branding</h3>
          </div>

          {loadingSettings ? (
            <div className="text-xs font-mono text-slate-400 py-4">Loading company settings...</div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Company Name</label>
                  <input
                    type="text"
                    value={companyForm.name}
                    onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Registration No</label>
                  <input
                    type="text"
                    value={companyForm.regNo}
                    onChange={(e) => setCompanyForm({ ...companyForm, regNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Hotline</label>
                  <input
                    type="text"
                    value={companyForm.hotline}
                    onChange={(e) => setCompanyForm({ ...companyForm, hotline: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Official Email</label>
                  <input
                    type="email"
                    value={companyForm.email}
                    onChange={(e) => setCompanyForm({ ...companyForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Tagline (English)</label>
                <input
                  type="text"
                  value={companyForm.taglineEn}
                  onChange={(e) => setCompanyForm({ ...companyForm, taglineEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Address (English)</label>
                <input
                  type="text"
                  value={companyForm.addressEn}
                  onChange={(e) => setCompanyForm({ ...companyForm, addressEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* Bank & Consortium Settings */}
        <div className="space-y-6">
          <div className="glass-card rounded-3xl p-6 border border-carbon-800/80 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-carbon-800">
              <Landmark className="w-5 h-5 text-emerald-400" />
              <h3 className="font-display font-bold text-base text-white">Bank Remittance Details</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Bank Name</label>
                <input
                  type="text"
                  value={bankForm.bankNameEn}
                  onChange={(e) => setBankForm({ ...bankForm, bankNameEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Account Name</label>
                <input
                  type="text"
                  value={bankForm.accountName}
                  onChange={(e) => setBankForm({ ...bankForm, accountName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Account Number</label>
                <input
                  type="text"
                  value={bankForm.accountNo}
                  onChange={(e) => setBankForm({ ...bankForm, accountNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Branch</label>
                <input
                  type="text"
                  value={bankForm.branchEn}
                  onChange={(e) => setBankForm({ ...bankForm, branchEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-6 border border-carbon-800/80 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-carbon-800">
              <Bell className="w-5 h-5 text-amber-400" />
              <h3 className="font-display font-bold text-base text-white">Alert &amp; Global Portal Preferences</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1 flex items-center gap-1">
                  <Globe className="w-3 h-3 text-sky-400" />
                  <span>Global USD Rate (LKR)</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="1"
                  value={usdRateInput}
                  onChange={(e) => setUsdRateInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-amber-300 font-mono font-bold focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Due Day of Month</label>
                <input
                  type="number"
                  min="1"
                  max="28"
                  value={alertForm.dueDayOfMonth}
                  onChange={(e) => setAlertForm({ ...alertForm, dueDayOfMonth: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white font-mono focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Daily Alert Hour (0-23)</label>
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={alertForm.cronHour}
                  onChange={(e) => setAlertForm({ ...alertForm, cronHour: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-carbon-950 border border-carbon-700 text-white font-mono focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-xs">
              <label className="inline-flex items-center gap-2 font-mono text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!alertForm.enabled}
                  onChange={(e) => setAlertForm({ ...alertForm, enabled: e.target.checked })}
                  className="rounded bg-carbon-950 border-carbon-700 text-emerald-500"
                />
                <span>Enable Automated Rental Due Email Alerts</span>
              </label>

              <button
                type="submit"
                disabled={savingSettings || loadingSettings}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white text-xs font-mono font-bold uppercase tracking-wider shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? 'Saving...' : 'Save Company Settings'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  </div>
);
}
