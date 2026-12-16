'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  ShieldCheck,
  UserPlus,
  Trash2,
  Edit2,
  Shield,
  RefreshCw,
  Search,
  AlertTriangle,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { User, UserRole } from '@/types';
import { CompanyInfo, storage } from '@/services/storage';
import {
  createUserAction,
  updateUserAction,
  deleteUserAction,
  getUsersAction,
  grantTellerAccessAction
} from '@/app/actions/users';

interface ActorsManagerProps {
  company: CompanyInfo;
  activeUser: User;
  onUserChanged?: (user: User) => void;
}

const AVATAR_OPTIONS = ['👑', '💼', '🧑‍💼', '👩‍🎨', '👨‍💻', '⚡', '📊', '🛠️'];

export function ActorsManager({
  activeUser,
  onUserChanged
}: ActorsManagerProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [showPermissionsMatrix, setShowPermissionsMatrix] = useState(false);

  const [bannerError, setBannerError] = useState('');
  const [bannerSuccess, setBannerSuccess] = useState('');
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<User | null>(null);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  const [formName, setFormName] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('teller');
  const [formPin, setFormPin] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formAvatar, setFormAvatar] = useState('🧑‍💼');
  const [formActive, setFormActive] = useState(true);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isAdmin = activeUser.role === 'admin';
  const isManager = activeUser.role === 'manager';

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getUsersAction();
      if (res.success && res.users) {
        setUsers(res.users);
        storage.hydrateFromDatabase({ users: res.users });
      } else if (res.error) {
        setBannerError(res.error);
      }
    } catch (err: any) {
      setBannerError(err?.message || 'Failed to load staff roster.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openAddModal = () => {
    setFormName('');
    setFormRole('teller');
    setFormPin('');
    setFormEmail('');
    setFormAvatar('🧑‍💼');
    setFormActive(true);
    setFormError('');
    setIsAddModalOpen(true);
  };

  const openEditModal = (user: User) => {
    setEditingUser(user);
    setFormName(user.name);
    setFormRole(user.role);
    setFormPin('');
    setFormEmail(user.email || '');
    setFormAvatar(user.avatar || (user.role === 'admin' ? '👑' : user.role === 'manager' ? '💼' : '🧑‍💼'));
    setFormActive(user.active !== false);
    setFormError('');
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError('');
    setBannerSuccess('');

    if (!formName.trim()) {
      setFormError('Staff name is required.');
      return;
    }
    if (!/^\d{4,8}$/.test(formPin.trim())) {
      setFormError('Security PIN must be 4 to 8 numeric digits.');
      return;
    }

    setIsSubmitting(true);
    setFormError('');

    try {
      const serverRes = await createUserAction({
        name: formName.trim(),
        role: formRole,
        pin: formPin.trim(),
        email: formEmail.trim() || undefined,
        avatar: formAvatar
      });

      if (!serverRes.success || !serverRes.user) {
        setFormError(serverRes.error || 'Failed to create staff member.');
        return;
      }

      setIsAddModalOpen(false);
      setBannerSuccess(`Created account for ${serverRes.user.name}.`);
      await loadUsers();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to create staff member.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setBannerError('');
    setBannerSuccess('');

    if (!formName.trim()) {
      setFormError('Staff name is required.');
      return;
    }
    if (formPin.trim() && !/^\d{4,8}$/.test(formPin.trim())) {
      setFormError('New PIN must be 4 to 8 numeric digits.');
      return;
    }

    setIsSubmitting(true);
    setFormError('');

    try {
      const serverRes = await updateUserAction(editingUser.id, {
        name: formName.trim(),
        role: formRole,
        ...(formPin.trim() ? { pin: formPin.trim() } : {}),
        email: formEmail.trim() || undefined,
        avatar: formAvatar,
        active: formActive
      });

      if (!serverRes.success || !serverRes.user) {
        setFormError(serverRes.error || 'Server rejected update.');
        return;
      }

      if (editingUser.id === activeUser.id && onUserChanged) {
        onUserChanged(serverRes.user);
      }

      setEditingUser(null);
      setBannerSuccess(`Updated account for ${serverRes.user.name}.`);
      await loadUsers();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to update staff member.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGrantAccess = async (user: User) => {
    setBannerError('');
    setBannerSuccess('');
    const res = await grantTellerAccessAction(user.id, true, user.role);
    if (!res.success) {
      setBannerError(res.error || 'Failed to approve staff account.');
      return;
    }
    setBannerSuccess(`Approved POS access for ${user.name}.`);
    await loadUsers();
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteUser) return;
    setBannerError('');
    setBannerSuccess('');
    try {
      const res = await deleteUserAction(confirmDeleteUser.id);
      if (!res.success) {
        setBannerError(res.error || 'Failed to delete staff member.');
      } else {
        setBannerSuccess(`Removed ${confirmDeleteUser.name} from staff roster.`);
      }
      setConfirmDeleteUser(null);
      await loadUsers();
    } catch (err: any) {
      setBannerError(err?.message || 'Failed to delete staff member.');
    }
  };

  const filteredUsers = users.filter(u => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      u.name.toLowerCase().includes(q) ||
      (u.email && u.email.toLowerCase().includes(q)) ||
      u.role.toLowerCase().includes(q);

    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const adminCount = users.filter(u => u.role === 'admin').length;
  const managerCount = users.filter(u => u.role === 'manager').length;
  const tellerCount = users.filter(u => u.role === 'teller').length;

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Staff &amp; Role Management
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Manage staff credentials, approval status, and terminal permissions. All PINs are encrypted server-side.
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowPermissionsMatrix(!showPermissionsMatrix)}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Shield className="w-3.5 h-3.5 text-indigo-500" />
            <span>{showPermissionsMatrix ? 'Hide Matrix' : 'Permissions Matrix'}</span>
          </button>

          <button
            type="button"
            onClick={loadUsers}
            disabled={isLoading}
            className="p-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 transition cursor-pointer"
            title="Refresh from database"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-indigo-500' : ''}`} />
          </button>

          {(isAdmin || isManager) && (
            <button
              type="button"
              onClick={openAddModal}
              className="px-3.5 py-2 text-xs font-bold rounded-lg bg-[#0C2D64] hover:bg-[#081e44] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Staff Member</span>
            </button>
          )}
        </div>
      </div>

      {bannerError && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{bannerError}</span>
        </div>
      )}

      {bannerSuccess && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{bannerSuccess}</span>
        </div>
      )}

      {confirmDeleteUser && (
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold text-rose-900 dark:text-rose-200">
                Remove {confirmDeleteUser.name} ({confirmDeleteUser.role})?
              </p>
              <p className="text-rose-700 dark:text-rose-300 mt-0.5">
                This permanently removes the account and revokes any active terminal sessions.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDeleteUser(null)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer"
            >
              Confirm Remove
            </button>
          </div>
        </div>
      )}

      {/* Role Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Total Staff</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{users.length}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">Administrators</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{adminCount}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">Managers</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{managerCount}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Front Tellers</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{tellerCount}</p>
        </div>
      </div>

      {/* Permissions Matrix Drawer */}
      {showPermissionsMatrix && (
        <div className="bg-slate-900 text-white rounded-xl border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold">Role-Based Access Control (RBAC) Matrix</h3>
            </div>
            <button
              type="button"
              onClick={() => setShowPermissionsMatrix(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 px-3 font-semibold">Capability</th>
                  <th className="py-2 px-3 font-bold text-amber-400">Admin</th>
                  <th className="py-2 px-3 font-bold text-blue-400">Manager</th>
                  <th className="py-2 px-3 font-bold text-emerald-400">Teller</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                <tr>
                  <td className="py-2 px-3">Sales POS &amp; Thermal Receipts</td>
                  <td className="py-2 px-3 text-emerald-400">Full</td>
                  <td className="py-2 px-3 text-emerald-400">Full</td>
                  <td className="py-2 px-3 text-emerald-400">Full</td>
                </tr>
                <tr>
                  <td className="py-2 px-3">Daily Workshop Expenses</td>
                  <td className="py-2 px-3 text-emerald-400">Full</td>
                  <td className="py-2 px-3 text-emerald-400">Full</td>
                  <td className="py-2 px-3 text-emerald-400">Create</td>
                </tr>
                <tr>
                  <td className="py-2 px-3">Quotations Conversion &amp; Status</td>
                  <td className="py-2 px-3 text-emerald-400">Full</td>
                  <td className="py-2 px-3 text-emerald-400">Full</td>
                  <td className="py-2 px-3 text-amber-400">Convert Only</td>
                </tr>
                <tr>
                  <td className="py-2 px-3">Inventory &amp; Services Catalog</td>
                  <td className="py-2 px-3 text-emerald-400">Full</td>
                  <td className="py-2 px-3 text-emerald-400">Full</td>
                  <td className="py-2 px-3 text-slate-500">View Only</td>
                </tr>
                <tr>
                  <td className="py-2 px-3">Staff Management &amp; Security Audit</td>
                  <td className="py-2 px-3 text-emerald-400">Full</td>
                  <td className="py-2 px-3 text-blue-400">Tellers + Audit</td>
                  <td className="py-2 px-3 text-slate-500">Restricted</td>
                </tr>
                <tr>
                  <td className="py-2 px-3">Company &amp; Tax Configuration</td>
                  <td className="py-2 px-3 text-emerald-400">Full</td>
                  <td className="py-2 px-3 text-slate-500">Restricted</td>
                  <td className="py-2 px-3 text-slate-500">Restricted</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search staff by name, email, or role..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto overflow-x-auto w-full sm:w-auto">
          {(['all', 'admin', 'manager', 'teller'] as const).map(rf => (
            <button
              key={rf}
              type="button"
              onClick={() => setRoleFilter(rf)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition capitalize cursor-pointer shrink-0 ${
                roleFilter === rf
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800'
              }`}
            >
              {rf}
            </button>
          ))}
        </div>
      </div>

      {/* Staff Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredUsers.map(user => {
          const isMe = user.id === activeUser.id;
          const canEditThisUser = isAdmin || (isManager && user.role === 'teller');

          return (
            <div
              key={user.id}
              className={`bg-white dark:bg-slate-900 border rounded-xl p-5 transition space-y-4 ${
                user.active === false
                  ? 'border-amber-200 dark:border-amber-900/50 bg-amber-50/20 dark:bg-slate-900'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xl shrink-0">
                    {user.avatar || '🧑‍💼'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {user.name}
                      </h4>
                      {isMe && (
                        <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                          (You)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate">
                      {user.email || `${user.id}@mibs.co.zw`}
                    </p>
                  </div>
                </div>

                <span
                  className={`text-[11px] font-bold uppercase tracking-wider shrink-0 ${
                    user.role === 'admin'
                      ? 'text-amber-600 dark:text-amber-400'
                      : user.role === 'manager'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {user.role}
                </span>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 rounded-lg p-3 border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold uppercase">Security PIN</span>
                  <span className="font-mono text-slate-500 dark:text-slate-300 text-xs">
                    scrypt hashed
                  </span>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block font-semibold uppercase">Status</span>
                  <span
                    className={`font-bold text-xs ${
                      user.active !== false
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {user.active !== false ? 'Active' : 'Pending Approval'}
                  </span>
                </div>
              </div>

              {(isAdmin || isManager) && (
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {isAdmin && user.active === false && (
                    <button
                      type="button"
                      onClick={() => handleGrantAccess(user)}
                      className="px-2.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition flex items-center gap-1 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Approve Access</span>
                    </button>
                  )}

                  {canEditThisUser && (
                    <button
                      type="button"
                      onClick={() => openEditModal(user)}
                      className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}

                  {isAdmin && !isMe && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteUser(user)}
                      className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filteredUsers.length === 0 && (
        <div className="text-center py-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <p className="text-sm font-bold text-slate-600 dark:text-slate-300">No staff members found</p>
          <p className="text-xs text-slate-400 mt-1">Clear your search filter to view all accounts.</p>
        </div>
      )}

      {/* ADD STAFF MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4 text-slate-900 dark:text-white">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-indigo-500" />
                <h3 className="font-bold text-base">Add Staff Member</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  placeholder="e.g. Tariro Gondo"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    System Role *
                  </label>
                  <select
                    value={formRole}
                    onChange={e => {
                      const r = e.target.value as UserRole;
                      setFormRole(r);
                      if (r === 'admin') setFormAvatar('👑');
                      else if (r === 'manager') setFormAvatar('💼');
                      else setFormAvatar('🧑‍💼');
                    }}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                  >
                    <option value="teller">Front Teller</option>
                    {isAdmin && <option value="manager">Operations Manager</option>}
                    {isAdmin && <option value="admin">Administrator</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    4–8 Digit PIN *
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    required
                    value={formPin}
                    onChange={e => setFormPin(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="e.g. 5678"
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={e => setFormEmail(e.target.value)}
                  placeholder="staff@mibs.co.zw"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Avatar Icon
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {AVATAR_OPTIONS.map(av => (
                    <button
                      key={av}
                      type="button"
                      onClick={() => setFormAvatar(av)}
                      className={`w-9 h-9 rounded-lg text-base flex items-center justify-center border transition cursor-pointer ${
                        formAvatar === av
                          ? 'border-indigo-500 bg-indigo-500/15'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      {av}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-bold rounded-lg bg-[#0C2D64] hover:bg-[#081e44] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white transition cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Creating...' : 'Create Staff Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT STAFF MODAL */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4 text-slate-900 dark:text-white">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-indigo-500" />
                <h3 className="font-bold text-base">Edit Staff Member</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    System Role *
                  </label>
                  <select
                    value={formRole}
                    disabled={!isAdmin}
                    onChange={e => setFormRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white disabled:opacity-60"
                  >
                    <option value="teller">Front Teller</option>
                    {isAdmin && <option value="manager">Operations Manager</option>}
                    {isAdmin && <option value="admin">Administrator</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Rotate PIN (Optional)
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={formPin}
                    onChange={e => setFormPin(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="Leave blank to keep"
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={e => setFormEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Avatar Icon
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {AVATAR_OPTIONS.map(av => (
                    <button
                      key={av}
                      type="button"
                      onClick={() => setFormAvatar(av)}
                      className={`w-9 h-9 rounded-lg text-base flex items-center justify-center border transition cursor-pointer ${
                        formAvatar === av
                          ? 'border-indigo-500 bg-indigo-500/15'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      {av}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                <div>
                  <p className="text-xs font-bold">Account Active Status</p>
                  <p className="text-[11px] text-slate-400">Suspended accounts cannot log in to POS terminal</p>
                </div>
                <input
                  type="checkbox"
                  checked={formActive}
                  onChange={e => setFormActive(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-bold rounded-lg bg-[#0C2D64] hover:bg-[#081e44] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white transition cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
