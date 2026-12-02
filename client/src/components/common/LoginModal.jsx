import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  UserCheck,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  Warehouse,
  Globe2,
  Cpu,
  AlertTriangle,
  CheckCircle2
} from 'lucide-react';
import { CompanyLogo } from './BrandAssets';
import { api } from '../../services/api';

export function LoginModal({ currentPath, authNotice, onClearNotice, onLoginSuccess }) {
  const [role, setRole] = useState('ADMIN');
  const [credential, setCredential] = useState('');
  const [showCredential, setShowCredential] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isAdmin = role === 'ADMIN';

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole);
    setCredential('');
    setShowCredential(false);
    setError('');
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setError('');
    if (onClearNotice) onClearNotice();

    if (isAdmin) {
      if (!credential) {
        setError('Please enter your administrator password.');
        return;
      }
    } else {
      if (!credential.trim()) {
        setError('Please enter your Partner Access PIN.');
        return;
      }
    }

    setLoading(true);
    try {
      const targetPath = isAdmin ? (currentPath || 'global') : 'global';
      const submittedSecret = isAdmin ? credential : credential.trim();
      const res = await api.login(targetPath, role, submittedSecret);

      if (res && res.success && res.user && res.token) {
        setCredential('');
        onLoginSuccess(res.user, res.token);
        return;
      }

      setError(
        res?.message ||
        res?.error ||
        (isAdmin ? 'Invalid administrator password.' : 'Invalid Access PIN for Partner View.')
      );
      setCredential('');
    } catch {
      setError('Unable to reach authentication server. Please try again.');
      setCredential('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-2xl flex items-center justify-center p-4 overflow-y-auto selection:bg-emerald-500 selection:text-white">
      {/* Ambient background glows */}
      <div className="absolute w-[500px] h-[500px] bg-emerald-600/10 rounded-full blur-[130px] pointer-events-none -top-20 -left-20 animate-pulse" />
      <div className="absolute w-[450px] h-[450px] bg-sky-600/10 rounded-full blur-[130px] pointer-events-none -bottom-20 -right-20 animate-pulse" />

      {/* Main Unified Login Card */}
      <div className="relative w-full max-w-md bg-carbon-900/90 backdrop-blur-xl border border-carbon-700/80 rounded-3xl p-7 sm:p-9 shadow-2xl shadow-black/80 space-y-6 my-auto">

        {/* Top Header Badge */}
        <div className="flex items-center justify-between pb-1">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-bold">
              Secure Terminal Gateway
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-400 bg-carbon-800/80 px-2.5 py-0.5 rounded-full border border-carbon-700">
            v3.8 Production
          </span>
        </div>

        {/* Corporate Brand & Logo */}
        <div className="text-center space-y-3">
          <div className="relative inline-block">
            <div className="p-1 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-sky-400 shadow-xl shadow-emerald-950/40">
              <div className="bg-carbon-950 rounded-xl p-2.5 flex items-center justify-center">
                <CompanyLogo className="w-16 h-16 drop-shadow-md" />
              </div>
            </div>
            <div className="absolute -bottom-1 -right-1 p-1 bg-carbon-900 rounded-lg border border-carbon-700 text-slate-300 shadow-md">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            </div>
          </div>

          <div>
            <h2 className="font-display font-black text-2xl sm:text-3xl text-white tracking-wide">
              ANUJAYA ENTERPRISES
            </h2>
            <p className="text-xs text-slate-400 mt-1 font-mono">
              Industrial Apparel Machinery Consortium & Fleet Rental ERP
            </p>
          </div>
        </div>

        {authNotice && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 font-sans font-medium ${
              authNotice.type === 'success'
                ? 'bg-emerald-950/70 border-emerald-700/80 text-emerald-200'
                : 'bg-amber-950/70 border-amber-700/80 text-amber-200'
            }`}
          >
            <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${authNotice.type === 'success' ? 'text-emerald-400' : 'text-amber-400'}`} />
            <span>{authNotice.message}</span>
          </div>
        )}

        {/* Operating Role Selector */}
        <div className="space-y-1.5 font-mono">
          <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block px-1">
            Select Terminal Role
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 bg-carbon-950/90 rounded-2xl border border-carbon-800">
            <button
              type="button"
              onClick={() => handleRoleSwitch('ADMIN')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition ${
                isAdmin
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-950'
                  : 'text-slate-400 hover:text-white hover:bg-carbon-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Administrator</span>
            </button>

            <button
              type="button"
              onClick={() => handleRoleSwitch('PARTNER')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition ${
                !isAdmin
                  ? 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-md shadow-sky-950'
                  : 'text-slate-400 hover:text-white hover:bg-carbon-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Partner View</span>
            </button>
          </div>

          {/* Role Scope Info Pill */}
          <div className="p-2.5 bg-carbon-950/80 rounded-xl border border-carbon-800/80 flex items-center gap-2.5 text-left font-mono mt-1">
            {isAdmin ? (
              <>
                <Warehouse className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="text-[11px] text-slate-300">
                  <span className="font-bold text-white">Full Access: </span>
                  Yard Fleet Operations, Ledgers & Global Sales
                </div>
              </>
            ) : (
              <>
                <Globe2 className="w-4 h-4 text-sky-400 shrink-0" />
                <div className="text-[11px] text-slate-300">
                  <span className="font-bold text-white">Partner Portal: </span>
                  China Machinery Import & 50/50 Equity Audit
                </div>
              </>
            )}
          </div>
        </div>

        {/* Credential Entry Form */}
        <form onSubmit={handleSubmit} className="space-y-4 font-mono">
          <div className="space-y-1.5">
            <div className="flex justify-between items-center px-1">
              <label htmlFor="erp-login-credential" className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                {isAdmin ? 'Administrator Password' : 'Partner Access PIN'}
              </label>
              <button
                type="button"
                onClick={() => setShowCredential(!showCredential)}
                className="text-[10px] text-slate-400 hover:text-emerald-400 transition flex items-center gap-1"
              >
                {showCredential ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showCredential ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                <Lock className="w-4 h-4" />
              </div>
              {isAdmin ? (
                <input
                  id="erp-login-credential"
                  type={showCredential ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={credential}
                  autoFocus
                  onChange={(e) => setCredential(e.target.value)}
                  placeholder="Enter administrator password"
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-carbon-950 border border-carbon-700/80 text-white font-sans text-sm font-medium focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 shadow-inner placeholder:text-slate-500"
                />
              ) : (
                <input
                  id="erp-login-credential"
                  type={showCredential ? 'text' : 'password'}
                  maxLength={6}
                  autoComplete="one-time-code"
                  value={credential}
                  autoFocus
                  onChange={(e) => setCredential(e.target.value)}
                  placeholder="Enter 4-digit PIN"
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-carbon-950 border border-carbon-700/80 text-white font-mono text-center tracking-[0.3em] font-bold text-lg focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 shadow-inner"
                />
              )}
              <button
                type="button"
                aria-label={showCredential ? (isAdmin ? 'Hide password' : 'Hide PIN') : (isAdmin ? 'Show password' : 'Show PIN')}
                onClick={() => setShowCredential(!showCredential)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-emerald-400 transition"
              >
                {showCredential ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-950/80 border border-rose-800/80 text-rose-300 text-xs flex items-center gap-2 mt-2 font-sans font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-gradient-to-r from-emerald-500 via-teal-600 to-sky-600 hover:from-emerald-400 hover:to-sky-500 font-bold text-xs uppercase tracking-wider rounded-xl text-white shadow-xl shadow-emerald-950/60 transition flex items-center justify-center gap-2 mt-2 disabled:opacity-60"
          >
            {loading ? (
              <span>Verifying Terminal Clearance...</span>
            ) : (
              <>
                <KeyRound className="w-4 h-4" />
                <span>Authenticate & Enter ERP</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </>
            )}
          </button>
        </form>

        {/* Footer Security Note */}
        <div className="pt-3 border-t border-carbon-800/80 text-[10px] text-slate-500 font-mono flex items-center justify-between">
          <span className="flex items-center gap-1">
            <Cpu className="w-3 h-3 text-slate-600" />
            256-Bit Hardware Encryption
          </span>
          <span className="text-emerald-400/90 font-medium">Online Sync Active</span>
        </div>
      </div>
    </div>
  );
}
