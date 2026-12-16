'use client';

import React, { useState, useEffect } from 'react';
import {
  Lock,
  ShieldCheck,
  X,
  UserCheck,
  AlertCircle,
  KeyRound,
  ArrowRight,
  UserPlus,
  Shield,
  CheckCircle2,
  Check
} from 'lucide-react';
import { User, UserRole } from '@/types';
import {
  AuthGateState,
  claimAdminAccessAction,
  getAuthGateStateAction,
  loginStaffAction,
  requestTellerRegistrationAction
} from '@/app/actions/auth';
import { quickAdminGrantAction } from '@/app/actions/users';

interface StaffLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
}

const AVATAR_OPTIONS = ['🧑‍💼', '👩‍🎨', '👨‍💻', '💼', '🖨️', '👑', '⚡', '🌟'];

export function StaffLoginModal({ isOpen, onClose, onSuccess }: StaffLoginModalProps) {
  const [gateState, setGateState] = useState<AuthGateState | null>(null);
  const [activeTab, setActiveTab] = useState<'signin' | 'register' | 'grant'>('signin');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // First-Run Admin Claim State
  const [claimName, setClaimName] = useState('Farai Smoko');
  const [claimEmail, setClaimEmail] = useState('magenmediahub@gmail.com');
  const [claimPin, setClaimPin] = useState('');
  const [claimConfirmPin, setClaimConfirmPin] = useState('');

  // Teller Access Request State (Always requires Admin approval)
  const [regName, setRegName] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAvatar, setRegAvatar] = useState('🧑‍💼');

  // Admin Grant State
  const [adminPinInput, setAdminPinInput] = useState('');
  const [grantTargetId, setGrantTargetId] = useState('');
  const [grantRole, setGrantRole] = useState<UserRole>('teller');

  const refreshGateState = async () => {
    try {
      const state = await getAuthGateStateAction();
      setGateState(state);
      if (!selectedUserId && state.staffProfiles.length > 0) {
        const firstActive = state.staffProfiles.find(u => u.active) || state.staffProfiles[0];
        setSelectedUserId(firstActive.id);
      }
      const firstPending = state.staffProfiles.find(u => !u.active);
      if (firstPending && !grantTargetId) {
        setGrantTargetId(firstPending.id);
      }
    } catch {
      setError('Unable to reach authentication server.');
    }
  };

  useEffect(() => {
    if (isOpen) {
      setError('');
      setSuccess('');
      setPin('');
      refreshGateState();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const staffProfiles = gateState?.staffProfiles || [];
  const selectedUser = staffProfiles.find(u => u.id === selectedUserId) || null;
  const pendingStaff = staffProfiles.filter(u => !u.active);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (claimPin.trim() !== claimConfirmPin.trim()) {
      setError('Confirmation PIN does not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await claimAdminAccessAction({
        name: claimName.trim(),
        pin: claimPin.trim(),
        email: claimEmail.trim() || undefined
      });
      if (res.success && res.user) {
        onSuccess(res.user);
        onClose();
      } else {
        setError(res.error || 'Failed to configure administrator PIN.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to complete administrator setup.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedUser) {
      setError('Please select your staff profile.');
      return;
    }
    if (!pin.trim()) {
      setError('Please enter your security PIN.');
      return;
    }

    setLoading(true);
    try {
      const res = await loginStaffAction(selectedUser.id, pin.trim());
      if (res.success && res.user) {
        onSuccess(res.user);
        onClose();
      } else {
        setError(res.error || 'Authentication failed.');
        setPin('');
      }
    } catch {
      setError('Authentication service unavailable. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestTeller = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    setLoading(true);
    try {
      const res = await requestTellerRegistrationAction({
        name: regName.trim(),
        pin: regPin.trim(),
        email: regEmail.trim() || undefined,
        avatar: regAvatar
      });

      if (res.success && res.user) {
        setSuccess(
          `Request submitted for ${res.user.name}. An Administrator must approve your account before you can enter the POS.`
        );
        setRegName('');
        setRegPin('');
        setRegEmail('');
        await refreshGateState();
        setGrantTargetId(res.user.id);
      } else {
        setError(res.error || 'Could not submit teller request.');
      }
    } catch (err: any) {
      setError(err?.message || 'Error submitting registration.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantTargetId || !adminPinInput.trim()) {
      setError('Select a pending staff account and enter an Administrator PIN.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await quickAdminGrantAction(adminPinInput.trim(), grantTargetId, grantRole);
      if (res.success && res.user) {
        setSuccess(`${res.user.name} is now approved as ${res.user.role} and can sign in.`);
        setAdminPinInput('');
        await refreshGateState();
        setSelectedUserId(res.user.id);
        setActiveTab('signin');
      } else {
        setError(res.error || 'Administrator authorization failed.');
      }
    } catch {
      setError('Authorization failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      id="staff-login-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
    >
      <div
        id="staff-login-modal"
        className="w-full max-w-md bg-slate-900 border border-slate-800 text-slate-100 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-4 bg-[#0A2240] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Staff POS Gateway</h2>
              <p className="text-[11px] text-slate-300">
                Mount Darwin Hub · Server-Verified Session
              </p>
            </div>
          </div>
          <button
            id="close-staff-login-btn"
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {gateState && gateState.isAdminClaimed && (
          <div className="flex border-b border-slate-800 bg-slate-950/60 p-1.5 gap-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setActiveTab('signin');
                setError('');
                setSuccess('');
              }}
              className={`flex-1 py-2 px-2.5 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'signin'
                  ? 'bg-slate-800 text-emerald-400 border border-slate-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('register');
                setError('');
                setSuccess('');
              }}
              className={`flex-1 py-2 px-2.5 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'register'
                  ? 'bg-slate-800 text-emerald-400 border border-slate-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Request Access</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('grant');
                setError('');
                setSuccess('');
              }}
              className={`flex-1 py-2 px-2.5 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'grant'
                  ? 'bg-slate-800 text-amber-300 border border-slate-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Approve{pendingStaff.length > 0 ? ` (${pendingStaff.length})` : ''}</span>
            </button>
          </div>
        )}

        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 bg-rose-950/50 border border-rose-800/80 rounded-xl flex items-start gap-2 text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 bg-emerald-950/50 border border-emerald-800/80 rounded-xl flex items-start gap-2 text-emerald-200 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {!gateState ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Checking terminal authorization status...
            </div>
          ) : !gateState.isAdminClaimed ? (
            <form onSubmit={handleClaimAdmin} className="space-y-3.5">
              <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-700/40 text-xs text-amber-100 space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-amber-300">
                  <ShieldCheck className="w-4 h-4" />
                  <span>First-Run Terminal Claim</span>
                </p>
                <p className="text-[11px] text-amber-200/80 leading-relaxed">
                  No Administrator PIN is configured yet. Claim this terminal by setting the initial Administrator PIN below.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Administrator Name
                </label>
                <input
                  type="text"
                  required
                  value={claimName}
                  onChange={e => setClaimName(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Work Email (Optional)
                </label>
                <input
                  type="email"
                  value={claimEmail}
                  onChange={e => setClaimEmail(e.target.value)}
                  placeholder="admin@mibs.co.zw"
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    New PIN (4–8 digits)
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    required
                    value={claimPin}
                    onChange={e => setClaimPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-center font-mono tracking-widest focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Confirm PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    required
                    value={claimConfirmPin}
                    onChange={e => setClaimConfirmPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-center font-mono tracking-widest focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || claimPin.length < 4 || claimConfirmPin.length < 4}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? 'Securing Terminal...' : 'Claim Admin Access & Open POS'}</span>
              </button>
            </form>
          ) : activeTab === 'signin' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Select Staff Account
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                  {staffProfiles.map(u => {
                    const isSelected = selectedUserId === u.id;
                    const isLocked = u.lockedUntil && new Date(u.lockedUntil) > new Date();
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setSelectedUserId(u.id);
                          setPin('');
                          setError('');
                        }}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-950/50 border-emerald-500 text-white'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <span className="text-xl shrink-0">{u.avatar || '🧑‍💼'}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">{u.name}</p>
                          <p className="text-[10px] text-slate-400 capitalize truncate">
                            {u.role} · {isLocked ? 'Locked' : !u.active ? 'Pending' : u.hasPinConfigured ? 'Active' : 'No PIN'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Security PIN for {selectedUser?.name || 'Staff'}
                </label>
                <div className="relative">
                  <input
                    id="staff-pin-input"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={pin}
                    onChange={e => {
                      setPin(e.target.value.replace(/\D/g, ''));
                      setError('');
                    }}
                    placeholder="••••"
                    autoFocus
                    className="w-full text-center tracking-[0.5em] text-xl font-mono py-3 px-4 bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl text-white outline-none"
                  />
                  <KeyRound className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', '⌫'].map(btn => (
                  <button
                    key={btn}
                    type="button"
                    onClick={() => {
                      if (btn === 'Clear') setPin('');
                      else if (btn === '⌫') setPin(p => p.slice(0, -1));
                      else if (pin.length < 8) setPin(p => p + btn);
                      setError('');
                    }}
                    className="py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-200 font-semibold text-sm transition cursor-pointer"
                  >
                    {btn}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                id="submit-staff-login-btn"
                disabled={loading || pin.length < 4 || !selectedUser}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>{loading ? 'Verifying Credentials...' : 'Sign In to POS Terminal'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : activeTab === 'register' ? (
            <form onSubmit={handleRequestTeller} className="space-y-3.5">
              <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 border border-slate-800 rounded-xl p-3">
                Submit your teller profile request. New accounts remain <strong className="text-amber-300">Pending</strong> until an Administrator approves access.
              </p>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={e => setRegName(e.target.value)}
                  placeholder="e.g. Tendai Moyo"
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                  Personal PIN (4–8 digits)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  required
                  value={regPin}
                  onChange={e => setRegPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-center font-mono tracking-widest focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                  Work Email or Phone (Optional)
                </label>
                <input
                  type="text"
                  value={regEmail}
                  onChange={e => setRegEmail(e.target.value)}
                  placeholder="tendai@mibs.co.zw"
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1.5">
                  Profile Icon
                </label>
                <div className="flex gap-1.5 flex-wrap">
                  {AVATAR_OPTIONS.map(av => (
                    <button
                      key={av}
                      type="button"
                      onClick={() => setRegAvatar(av)}
                      className={`text-lg w-9 h-9 rounded-lg border transition cursor-pointer ${
                        regAvatar === av
                          ? 'bg-emerald-950 border-emerald-500'
                          : 'bg-slate-950 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      {av}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !regName.trim() || regPin.length < 4}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{loading ? 'Submitting Request...' : 'Submit Access Request'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminGrant} className="space-y-3.5">
              <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 border border-slate-800 rounded-xl p-3">
                Administrators can activate pending teller requests or assign manager permissions by verifying their Admin PIN.
              </p>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                  Staff Account
                </label>
                <select
                  value={grantTargetId}
                  onChange={e => setGrantTargetId(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:border-emerald-500 focus:outline-none"
                >
                  <option value="">Select staff account</option>
                  {staffProfiles.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role}) · {u.active ? 'Active' : 'Pending'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                  Assign Role
                </label>
                <select
                  value={grantRole}
                  onChange={e => setGrantRole(e.target.value as UserRole)}
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:border-emerald-500 focus:outline-none"
                >
                  <option value="teller">Front Teller</option>
                  <option value="manager">Operations Manager</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                  Administrator PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={adminPinInput}
                  onChange={e => setAdminPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter Admin PIN"
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-center font-mono tracking-widest focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !grantTargetId || adminPinInput.length < 4}
                className="w-full py-3 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? 'Authorizing...' : 'Authorize & Activate Account'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
