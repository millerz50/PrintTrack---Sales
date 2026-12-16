'use client';

import React, { useState, useEffect } from 'react';
import {
  Lock,
  ShieldCheck,
  ArrowLeft,
  KeyRound,
  AlertCircle,
  Globe,
  UserPlus,
  Shield,
  Check,
  CheckCircle2,
  X
} from 'lucide-react';
import { User, UserRole } from '@/types';
import { CompanyInfo } from '@/services/storage';
import { MagenLogo } from '@/components/MagenLogo';
import {
  AuthGateState,
  claimAdminAccessAction,
  getAuthGateStateAction,
  loginStaffAction,
  requestTellerRegistrationAction
} from '@/app/actions/auth';
import { quickAdminGrantAction } from '@/app/actions/users';

interface StaffLockScreenProps {
  company: CompanyInfo;
  initialGateState?: AuthGateState;
  onUnlock: (user: User) => void;
  onBackToWebsite: () => void;
}

const AVATAR_OPTIONS = ['🧑‍💼', '👩‍🎨', '👨‍💻', '💼', '🖨️', '👑', '⚡', '🌟'];

export function StaffLockScreen({
  company,
  initialGateState,
  onUnlock,
  onBackToWebsite
}: StaffLockScreenProps) {
  const [gateState, setGateState] = useState<AuthGateState | null>(initialGateState || null);
  const [selectedUserId, setSelectedUserId] = useState<string>(() => {
    const list = initialGateState?.staffProfiles || [];
    const firstActive = list.find(u => u.active && u.hasPinConfigured) || list[0];
    return firstActive?.id || '';
  });
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // First-Run Admin Claim Form
  const [claimName, setClaimName] = useState('Farai Smoko');
  const [claimEmail, setClaimEmail] = useState('magenmediahub@gmail.com');
  const [claimPin, setClaimPin] = useState('');
  const [claimConfirmPin, setClaimConfirmPin] = useState('');

  // Drawer modals: request teller access or admin approval
  const [modalMode, setModalMode] = useState<'none' | 'register' | 'grant'>('none');

  const [regName, setRegName] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAvatar, setRegAvatar] = useState('🧑‍💼');

  const [adminPinInput, setAdminPinInput] = useState('');
  const [grantTargetId, setGrantTargetId] = useState('');
  const [grantRole, setGrantRole] = useState<UserRole>('teller');

  const refreshGateState = async () => {
    try {
      const state = await getAuthGateStateAction();
      setGateState(state);
      if (!selectedUserId && state.staffProfiles.length > 0) {
        const firstActive =
          state.staffProfiles.find(u => u.active && u.hasPinConfigured) || state.staffProfiles[0];
        setSelectedUserId(firstActive.id);
      }
      const firstPending = state.staffProfiles.find(u => !u.active);
      if (firstPending && !grantTargetId) {
        setGrantTargetId(firstPending.id);
      }
    } catch {
      setError('Unable to reach server authentication service.');
    }
  };

  useEffect(() => {
    if (!initialGateState) {
      refreshGateState();
    }
  }, [initialGateState]);

  const staffProfiles = gateState?.staffProfiles || [];
  const selectedUser = staffProfiles.find(u => u.id === selectedUserId) || null;
  const pendingCount = staffProfiles.filter(u => !u.active).length;

  const handleKeyPress = (digit: string) => {
    if (pin.length < 8) {
      setPin(prev => prev + digit);
      setError('');
    }
  };

  const handleBackspace = () => {
    setPin(prev => prev.slice(0, -1));
    setError('');
  };

  const handleClear = () => {
    setPin('');
    setError('');
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (claimPin.trim() !== claimConfirmPin.trim()) {
      setError('Confirmation PIN does not match.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await claimAdminAccessAction({
        name: claimName.trim(),
        pin: claimPin.trim(),
        email: claimEmail.trim() || undefined
      });
      if (res.success && res.user) {
        onUnlock(res.user);
      } else {
        setError(res.error || 'Could not configure administrator access.');
      }
    } catch {
      setError('Failed to configure administrator access.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUnlock = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedUser) {
      setError('Please choose a staff account.');
      return;
    }
    if (pin.length < 4) {
      setError('Please enter your 4 to 8 digit security PIN.');
      return;
    }

    setIsLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await loginStaffAction(selectedUser.id, pin);
      if (res.success && res.user) {
        onUnlock(res.user);
      } else {
        setError(res.error || 'Authentication denied.');
        setPin('');
      }
    } catch {
      setError('Authentication failure. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestTeller = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    setIsLoading(true);
    try {
      const res = await requestTellerRegistrationAction({
        name: regName.trim(),
        pin: regPin.trim(),
        email: regEmail.trim() || undefined,
        avatar: regAvatar
      });
      if (res.success && res.user) {
        await refreshGateState();
        setSelectedUserId(res.user.id);
        setGrantTargetId(res.user.id);
        setRegName('');
        setRegPin('');
        setRegEmail('');
        setModalMode('none');
        setSuccess(
          `Request submitted for ${res.user.name}. An Administrator must grant approval before login.`
        );
      } else {
        setError(res.error || 'Failed to submit teller request.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to submit registration.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantTargetId || !adminPinInput.trim()) {
      setError('Select a staff account and enter an Administrator PIN.');
      return;
    }

    setIsLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await quickAdminGrantAction(adminPinInput.trim(), grantTargetId, grantRole);
      if (res.success && res.user) {
        await refreshGateState();
        setSelectedUserId(res.user.id);
        setAdminPinInput('');
        setModalMode('none');
        setSuccess(`Approved ${res.user.name} (${res.user.role}). They may now sign in with their PIN.`);
      } else {
        setError(res.error || 'Administrator authorization failed.');
      }
    } catch {
      setError('Failed to authorize staff access.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (modalMode !== 'none' || !gateState?.isAdminClaimed) return;
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (ev.key >= '0' && ev.key <= '9') {
        handleKeyPress(ev.key);
      } else if (ev.key === 'Backspace') {
        handleBackspace();
      } else if (ev.key === 'Enter') {
        handleUnlock();
      } else if (ev.key === 'Escape') {
        handleClear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, selectedUser, modalMode, gateState?.isAdminClaimed]);

  return (
    <div className="min-h-screen bg-[#071426] text-slate-100 flex flex-col justify-between p-4 sm:p-6">
      <header className="max-w-5xl mx-auto w-full flex items-center justify-between py-2">
        <button
          type="button"
          onClick={onBackToWebsite}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white transition px-3 py-2 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-slate-800 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-emerald-400" />
          <span>Public Showcase</span>
        </button>

        <div className="text-xs text-slate-400 font-medium hidden sm:block">
          {company.name} · Mount Darwin Terminal
        </div>
      </header>

      <main className="max-w-5xl mx-auto w-full my-auto py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Context Panel */}
        <div className="lg:col-span-5 space-y-6 text-left">
          <MagenLogo variant="full" size="md" lightText />

          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
              Authorized Staff Access
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-snug">
              Teller POS &amp; Workshop Control Gate
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Every counter terminal session is verified against SQLite credentials and logged in the business security audit ledger.
            </p>
          </div>

          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-2.5 text-xs text-slate-300">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Scrypt-hashed PIN verification &amp; 5-attempt lockout</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>HttpOnly signed session cookies · 8-hour shift expiry</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Role-based separation for Tellers, Managers &amp; Admins</span>
            </div>
          </div>
        </div>

        {/* Right Interactive Terminal Card */}
        <div className="lg:col-span-7">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5">
            {error && (
              <div className="flex items-start gap-2 text-xs text-rose-200 bg-rose-950/60 border border-rose-800/80 px-3.5 py-2.5 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="flex items-start gap-2 text-xs text-emerald-200 bg-emerald-950/60 border border-emerald-800/80 px-3.5 py-2.5 rounded-xl">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                <span>{success}</span>
              </div>
            )}

            {!gateState ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Initializing terminal security check...
              </div>
            ) : !gateState.isAdminClaimed ? (
              /* FIRST-RUN ADMIN CLAIM FLOW */
              <form onSubmit={handleClaimAdmin} className="space-y-4">
                <div className="border-b border-slate-800 pb-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 block">
                    First-Run Security Setup
                  </span>
                  <h2 className="text-lg font-bold text-white mt-0.5">
                    Claim Initial Administrator Access
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Set the Administrator PIN once to unlock the POS and manage staff credentials.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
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
                    <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                      Create Admin PIN (4–8 digits)
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={8}
                      required
                      value={claimPin}
                      onChange={e => setClaimPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••"
                      className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-center font-mono tracking-widest text-base focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 uppercase mb-1">
                      Confirm Admin PIN
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={8}
                      required
                      value={claimConfirmPin}
                      onChange={e => setClaimConfirmPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••"
                      className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-center font-mono tracking-widest text-base focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || claimPin.length < 4 || claimConfirmPin.length < 4}
                  className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-sm rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isLoading ? 'Securing Terminal...' : 'Set Admin PIN & Unlock POS'}</span>
                </button>
              </form>
            ) : (
              /* STANDARD AUTHENTICATION PAD */
              <>
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-white">Sign In to Counter Terminal</h2>
                    <p className="text-xs text-slate-400">
                      Select your staff profile and enter your personal PIN.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setModalMode('register');
                        setError('');
                        setSuccess('');
                      }}
                      className="py-1.5 px-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Request Access</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModalMode('grant');
                        setError('');
                        setSuccess('');
                      }}
                      className="py-1.5 px-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 rounded-lg text-xs font-semibold transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>Approve{pendingCount > 0 ? ` (${pendingCount})` : ''}</span>
                    </button>
                  </div>
                </div>

                {/* Staff Selector Grid (Zero PIN exposure) */}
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
                        className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2.5 cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-950/50 border-emerald-500 text-white'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800/80'
                        }`}
                      >
                        <span className="text-xl shrink-0">{u.avatar || '🧑‍💼'}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">{u.name}</p>
                          <p className="text-[10px] text-slate-400 capitalize mt-0.5">
                            {u.role} ·{' '}
                            <span
                              className={
                                isLocked
                                  ? 'text-rose-400 font-semibold'
                                  : !u.active
                                  ? 'text-amber-400 font-semibold'
                                  : u.hasPinConfigured
                                  ? 'text-emerald-400'
                                  : 'text-slate-400'
                              }
                            >
                              {isLocked ? 'Locked' : !u.active ? 'Pending' : u.hasPinConfigured ? 'Active' : 'PIN Unset'}
                            </span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Masked PIN Display */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-[11px] text-slate-400">
                    <span className="font-semibold uppercase tracking-wider">Security PIN</span>
                    {selectedUser && (
                      <span>
                        Operator: <strong className="text-slate-200">{selectedUser.name}</strong>
                      </span>
                    )}
                  </div>
                  <div className="h-12 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-center gap-3 px-4">
                    {[0, 1, 2, 3, 4, 5].slice(0, Math.max(4, pin.length)).map(index => {
                      const isFilled = pin.length > index;
                      return (
                        <div
                          key={index}
                          className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                            isFilled
                              ? 'bg-emerald-400 scale-110 ring-2 ring-emerald-400/30'
                              : 'bg-slate-800 border border-slate-700'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Numeric Keypad */}
                <div className="grid grid-cols-3 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(digit => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => handleKeyPress(digit)}
                      className="h-11 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-xl text-base font-bold text-white transition cursor-pointer"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleClear}
                    className="h-11 bg-slate-950 hover:bg-slate-800 text-rose-400 border border-slate-800 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKeyPress('0')}
                    className="h-11 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-xl text-base font-bold text-white transition cursor-pointer"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={handleBackspace}
                    className="h-11 bg-slate-950 hover:bg-slate-800 text-amber-400 border border-slate-800 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    ⌫ Back
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleUnlock()}
                  disabled={isLoading || pin.length < 4 || !selectedUser}
                  className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-sm rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{isLoading ? 'Verifying Credentials...' : 'Unlock POS Workspace'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </main>

      {/* REQUEST TELLER ACCESS MODAL */}
      {modalMode === 'register' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-400" />
                <span>Request Teller Access</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalMode('none')}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRequestTeller} className="space-y-3.5">
              <p className="text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-xl p-3">
                New teller accounts start in <strong className="text-amber-300">Pending Approval</strong> status until an Administrator authorizes them.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Farai Moyo"
                  value={regName}
                  onChange={e => setRegName(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Personal PIN (4–8 digits)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  required
                  placeholder="••••"
                  value={regPin}
                  onChange={e => setRegPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-center text-lg font-mono tracking-widest focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Email / Phone (Optional)
                </label>
                <input
                  type="text"
                  placeholder="farai@mibs.co.zw"
                  value={regEmail}
                  onChange={e => setRegEmail(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Avatar
                </label>
                <div className="flex gap-1.5 flex-wrap">
                  {AVATAR_OPTIONS.map(av => (
                    <button
                      key={av}
                      type="button"
                      onClick={() => setRegAvatar(av)}
                      className={`text-lg w-9 h-9 rounded-lg border cursor-pointer ${
                        regAvatar === av
                          ? 'bg-emerald-950 border-emerald-500'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      {av}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || !regName.trim() || regPin.length < 4}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Submit Request for Admin Approval</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ADMIN GRANT MODAL */}
      {modalMode === 'grant' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-amber-400" />
                <span>Administrator Approval</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalMode('none')}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleQuickGrant} className="space-y-3.5">
              <p className="text-xs text-slate-300">
                Enter a verified Administrator PIN to activate a pending staff account.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Staff Account
                </label>
                <select
                  value={grantTargetId}
                  onChange={e => setGrantTargetId(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:border-emerald-500 focus:outline-none"
                >
                  <option value="">Choose Staff Account</option>
                  {staffProfiles.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role}) · {u.active ? 'Active' : 'Pending'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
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
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Administrator PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  placeholder="••••"
                  value={adminPinInput}
                  onChange={e => setAdminPinInput(e.target.value.replace(/\D/g, ''))}
                  className="w-full py-2.5 px-3 bg-slate-950 border border-slate-800 rounded-xl text-white text-center font-mono tracking-widest text-base focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || !grantTargetId || adminPinInput.length < 4}
                className="w-full py-3 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Grant Terminal Access</span>
              </button>
            </form>
          </div>
        </div>
      )}

      <footer className="max-w-5xl mx-auto w-full text-center py-2 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>&copy; {new Date().getFullYear()} {company.name}</span>
        <button
          type="button"
          onClick={onBackToWebsite}
          className="text-emerald-400 hover:underline flex items-center gap-1.5 cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Return to Customer Showcase</span>
        </button>
      </footer>
    </div>
  );
}
