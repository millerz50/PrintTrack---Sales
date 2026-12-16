import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  UserCheck,
  KeyRound,
  X,
  Lock,
  Users,
  UserPlus,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import { User, UserRole } from '../types';
import { storage } from '../services/storage';
import { loginStaffAction } from '@/app/actions/auth';
import {
  getUsersAction,
  createUserAction,
  updateUserAction,
  deleteUserAction
} from '@/app/actions/users';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUser: User;
  onUserChanged: (user: User) => void;
}

const AVATAR_OPTIONS = ['👑', '🧑‍💼', '👩‍🎨', '👨‍💻', '💼', '🖨️', '⚡', '🌟', '👤'];

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  activeUser,
  onUserChanged
}) => {
  const [activeTab, setActiveTab] = useState<'signin' | 'manage'>('signin');
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User>(activeUser);
  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('teller');
  const [formPin, setFormPin] = useState('');
  const [formAvatar, setFormAvatar] = useState('🧑‍💼');
  const [formEmail, setFormEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<User | null>(null);

  const reloadUsers = useCallback(async () => {
    try {
      const res = await getUsersAction();
      if (res.success && res.users) {
        setUsers(res.users);
        storage.hydrateFromDatabase({ users: res.users });
        const found = res.users.find(u => u.id === selectedUser?.id && u.active !== false);
        if (found) setSelectedUser(found);
        else {
          const firstActive = res.users.find(u => u.active !== false) || res.users[0];
          if (firstActive) setSelectedUser(firstActive);
        }
      }
    } catch {
      const cached = storage.getUsers();
      setUsers(cached);
    }
  }, [selectedUser?.id]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg('');
      setSuccessMsg('');
      setPinInput('');
      setConfirmDeleteUser(null);
      reloadUsers();
    }
  }, [isOpen, reloadUsers]);

  if (!isOpen) return null;

  const handleSelectUser = (user: User) => {
    if (user.active === false) return;
    setSelectedUser(user);
    setPinInput('');
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!pinInput.trim()) {
      setErrorMsg('Please enter your security PIN.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await loginStaffAction(selectedUser.id, pinInput.trim());
      if (res.success && res.user) {
        storage.setActiveUser(res.user);
        onUserChanged(res.user);
        onClose();
      } else {
        setErrorMsg(res.error || 'Incorrect PIN. Authentication failed.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const startCreateUser = () => {
    setEditingUserId(null);
    setFormName('');
    setFormRole('teller');
    setFormPin('');
    setFormAvatar('🧑‍💼');
    setFormEmail('');
    setIsEditing(true);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const startEditUser = (user: User) => {
    setEditingUserId(user.id);
    setFormName(user.name);
    setFormRole(user.role);
    setFormPin('');
    setFormAvatar(user.avatar || '👤');
    setFormEmail(user.email || '');
    setIsEditing(true);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setEditingUserId(null);
    setErrorMsg('');
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setErrorMsg('User name is required.');
      return;
    }

    if (!editingUserId && !/^\d{4,8}$/.test(formPin.trim())) {
      setErrorMsg('Security PIN must be 4 to 8 numeric digits.');
      return;
    }

    if (editingUserId && formPin.trim() && !/^\d{4,8}$/.test(formPin.trim())) {
      setErrorMsg('PIN must be 4 to 8 numeric digits if changing.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      if (editingUserId) {
        const res = await updateUserAction(editingUserId, {
          name: formName.trim(),
          role: formRole,
          ...(formPin.trim() ? { pin: formPin.trim() } : {}),
          avatar: formAvatar,
          email: formEmail.trim() || undefined
        });
        if (!res.success || !res.user) {
          setErrorMsg(res.error || 'Failed to update staff user.');
          return;
        }
        if (activeUser?.id === editingUserId) {
          onUserChanged(res.user);
        }
        setSuccessMsg(`Staff user "${res.user.name}" updated.`);
      } else {
        const res = await createUserAction({
          name: formName.trim(),
          role: formRole,
          pin: formPin.trim(),
          avatar: formAvatar,
          email: formEmail.trim() || undefined
        });
        if (!res.success || !res.user) {
          setErrorMsg(res.error || 'Failed to create staff user.');
          return;
        }
        setSuccessMsg(`Staff user "${res.user.name}" created.`);
      }
      setIsEditing(false);
      setEditingUserId(null);
      await reloadUsers();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Operation failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteUser) return;
    try {
      const res = await deleteUserAction(confirmDeleteUser.id);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to remove staff account.');
      } else {
        setSuccessMsg(`Removed staff account "${confirmDeleteUser.name}".`);
      }
      setConfirmDeleteUser(null);
      await reloadUsers();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to remove user.');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 my-8 text-slate-900 dark:text-white">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0C2D64] text-white flex items-center justify-center">
              <Users className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                Staff Authentication &amp; Operator Switch
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Server-Verified Terminal Sessions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1.5 rounded-lg transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center space-x-2 mt-4 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setActiveTab('signin');
              setIsEditing(false);
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer ${
              activeTab === 'signin'
                ? 'bg-[#0C2D64] dark:bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Switch Operator</span>
          </button>

          {activeUser?.role === 'admin' && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('manage');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer ${
                activeTab === 'manage'
                  ? 'bg-[#0C2D64] dark:bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Staff Management</span>
            </button>
          )}
        </div>

        {successMsg && (
          <div className="mt-3 p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center space-x-2 text-xs text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mt-3 p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl flex items-center space-x-2 text-xs text-rose-800 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {confirmDeleteUser && (
          <div className="mt-3 p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-rose-800 dark:text-rose-200">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Remove {confirmDeleteUser.name}?
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDeleteUser(null)}
                className="px-2.5 py-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        )}

        {activeTab === 'signin' && (
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                Select Staff Account:
              </label>
              <div className="grid grid-cols-1 gap-2 max-h-56 overflow-y-auto pr-1">
                {users.map(user => {
                  const isCurrent = user.id === activeUser?.id;
                  const isSelected = user.id === selectedUser?.id;
                  const isInactive = user.active === false;

                  return (
                    <button
                      type="button"
                      key={user.id}
                      disabled={isInactive}
                      onClick={() => handleSelectUser(user)}
                      className={`p-3 rounded-xl border text-left transition flex items-center justify-between ${
                        isInactive
                          ? 'opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900'
                          : isSelected
                          ? 'border-[#0C2D64] bg-blue-50/70 dark:border-indigo-500 dark:bg-indigo-950/30 cursor-pointer'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-white dark:bg-slate-900 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <span className="text-2xl">{user.avatar || '👤'}</span>
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                              {user.name}
                            </span>
                            {isCurrent && (
                              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                Active Now
                              </span>
                            )}
                            {isInactive && (
                              <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                Pending / Suspended
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 capitalize flex items-center gap-1 mt-0.5">
                            {user.role === 'admin' ? (
                              <Shield className="w-3 h-3 text-amber-500 inline" />
                            ) : (
                              <UserCheck className="w-3 h-3 text-blue-500 inline" />
                            )}
                            {user.role}
                          </span>
                        </div>
                      </div>

                      <span className="text-[10px] text-slate-400 font-mono">
                        PIN Protected
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleLogin} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Enter PIN for {selectedUser?.name}:
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    autoFocus
                    value={pinInput}
                    onChange={e => {
                      setPinInput(e.target.value.replace(/[^0-9]/g, ''));
                      setErrorMsg('');
                    }}
                    placeholder="Enter security PIN"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-[#0C2D64] focus:outline-none tracking-widest font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading || !pinInput.trim()}
                  className="px-4 py-2 bg-[#0C2D64] hover:bg-[#081e44] dark:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{isLoading ? 'Verifying...' : 'Verify & Switch'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'manage' && activeUser?.role === 'admin' && (
          <div className="mt-4 space-y-4">
            {!isEditing ? (
              <>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="tabular-nums">Registered Staff Accounts ({users.length})</span>
                  </div>
                  <button
                    type="button"
                    onClick={startCreateUser}
                    className="flex items-center space-x-1.5 px-3 py-1.5 bg-[#388E3C] hover:bg-[#2e7d32] text-white text-xs font-bold rounded-lg transition cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Add Staff</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {users.map(user => (
                    <div
                      key={user.id}
                      className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between"
                    >
                      <div className="flex items-center space-x-3">
                        <span className="text-2xl">{user.avatar || '👤'}</span>
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                              {user.name}
                            </span>
                            <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                              {user.role}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                            <span>{user.active === false ? 'Pending Approval' : 'Active'}</span>
                            {user.email && <span> &bull; {user.email}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => startEditUser(user)}
                          className="p-1.5 text-slate-500 hover:text-[#0C2D64] dark:hover:text-white rounded-lg transition cursor-pointer"
                          title="Edit staff details"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {user.id !== activeUser?.id && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUser(user)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition cursor-pointer"
                            title="Remove staff user"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <form onSubmit={handleSaveUser} className="space-y-3.5 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <h4 className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm flex items-center space-x-1.5">
                  <UserPlus className="w-4 h-4 text-emerald-600" />
                  <span>{editingUserId ? 'Edit Staff Member' : 'Register New Staff Member'}</span>
                </h4>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Staff Full Name:
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={e => setFormName(e.target.value)}
                    placeholder="e.g. Tendai Moyo"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-[#0C2D64] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Assigned Role:
                    </label>
                    <select
                      value={formRole}
                      onChange={e => setFormRole(e.target.value as UserRole)}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-[#0C2D64] focus:outline-none"
                    >
                      <option value="teller">Teller / Counter Desk</option>
                      <option value="manager">Operations Manager</option>
                      <option value="admin">System Administrator</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {editingUserId ? 'Reset PIN (Optional):' : '4–8 Digit PIN:'}
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={8}
                      value={formPin}
                      onChange={e => setFormPin(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder={editingUserId ? 'Keep existing' : 'e.g. 5432'}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-[#0C2D64] focus:outline-none font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Work Email (Optional):
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={e => setFormEmail(e.target.value)}
                    placeholder="tendai@mibs.co.zw"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-[#0C2D64] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Avatar Icon:
                  </label>
                  <div className="flex items-center space-x-2 flex-wrap">
                    {AVATAR_OPTIONS.map(av => (
                      <button
                        key={av}
                        type="button"
                        onClick={() => setFormAvatar(av)}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-base border transition cursor-pointer ${
                          formAvatar === av
                            ? 'bg-[#0C2D64] text-white border-[#0C2D64]'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {av}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-1.5 bg-[#0C2D64] hover:bg-[#081e44] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting ? 'Saving...' : editingUserId ? 'Save Changes' : 'Create User'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
