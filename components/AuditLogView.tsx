'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  LogOut,
  Search,
  AlertTriangle,
  Info,
  Clock
} from 'lucide-react';
import { User } from '@/types';
import { getAuditLogsAction, revokeOtherSessionsAction } from '@/app/actions/auth';

interface AuditRecord {
  id: string;
  action: string;
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  targetId?: string | null;
  details?: string | null;
  severity: string;
  createdAt: string;
}

interface AuditLogViewProps {
  activeUser: User;
}

export function AuditLogView({ activeUser }: AuditLogViewProps) {
  const [logs, setLogs] = useState<AuditRecord[]>([]);
  const [activeSessionsCount, setActiveSessionsCount] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'warning' | 'info'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);

  const isAdmin = activeUser.role === 'admin';
  const isManagerOrAdmin = activeUser.role === 'admin' || activeUser.role === 'manager';

  const loadAuditLogs = useCallback(async () => {
    if (!isManagerOrAdmin) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const res = await getAuditLogsAction();
      if (res.success && res.logs) {
        setLogs(res.logs);
        setActiveSessionsCount(res.activeSessionsCount ?? 1);
      } else {
        setError(res.error || 'Unable to load security audit ledger.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load security audit ledger.');
    } finally {
      setIsLoading(false);
    }
  }, [isManagerOrAdmin]);

  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  const handleRevokeSessions = async () => {
    setIsRevoking(true);
    setError('');
    setFeedback('');
    try {
      const res = await revokeOtherSessionsAction();
      if (res.success) {
        setFeedback(`Signed out ${res.revokedCount ?? 0} other active terminal session(s).`);
        setConfirmRevoke(false);
        await loadAuditLogs();
      } else {
        setError(res.error || 'Failed to revoke sessions.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to revoke sessions.');
    } finally {
      setIsRevoking(false);
    }
  };

  if (!isManagerOrAdmin) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
        <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto mb-3" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Restricted Security Area</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Only Administrators and Operations Managers can inspect the audit ledger.
        </p>
      </div>
    );
  }

  const filteredLogs = logs.filter(log => {
    const matchesSeverity = severityFilter === 'all' || log.severity === severityFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      log.action.toLowerCase().includes(q) ||
      log.actorName.toLowerCase().includes(q) ||
      (log.details && log.details.toLowerCase().includes(q));
    return matchesSeverity && matchesQuery;
  });

  const criticalCount = logs.filter(l => l.severity === 'critical').length;
  const warningCount = logs.filter(l => l.severity === 'warning').length;

  return (
    <div className="space-y-5">
      {/* Header Panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Security &amp; Audit Ledger
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Immutable terminal event log for authentication, PIN rotations, inventory updates, and financial actions.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadAuditLogs}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh Ledger</span>
          </button>

          {isAdmin && !confirmRevoke && (
            <button
              type="button"
              onClick={() => setConfirmRevoke(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Revoke Other Shifts</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Session Revocation Confirmation */}
      {isAdmin && confirmRevoke && (
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
            <div className="text-xs">
              <p className="font-bold text-rose-900 dark:text-rose-200">
                Sign out all other active POS sessions?
              </p>
              <p className="text-rose-700 dark:text-rose-300 mt-0.5">
                Any other tellers or managers currently unlocked will be forced back to the PIN lock screen.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmRevoke(false)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleRevokeSessions}
              disabled={isRevoking}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer disabled:opacity-50"
            >
              {isRevoking ? 'Revoking...' : 'Confirm Revoke'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Active Sessions</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{activeSessionsCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Recent Events</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{logs.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">Security Warnings</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{warningCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">Critical Events</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{criticalCount}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by action, staff name, or event details..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(['all', 'critical', 'warning', 'info'] as const).map(level => (
            <button
              key={level}
              type="button"
              onClick={() => setSeverityFilter(level)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition cursor-pointer whitespace-nowrap ${
                severityFilter === level
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      {/* Audit Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Event</th>
                <th className="py-3 px-4">Staff / Actor</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredLogs.map(log => (
                <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                  <td className="py-3 px-4 whitespace-nowrap text-slate-500 dark:text-slate-400 font-mono text-[11px] tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] font-semibold text-slate-900 dark:text-white">
                    {log.action}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{log.actorName}</span>
                    <span className="text-slate-400 ml-1.5 capitalize">({log.actorRole})</span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold capitalize ${
                        log.severity === 'critical'
                          ? 'text-rose-600 dark:text-rose-400'
                          : log.severity === 'warning'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {log.severity === 'critical' ? (
                        <ShieldAlert className="w-3.5 h-3.5" />
                      ) : log.severity === 'warning' ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <Info className="w-3.5 h-3.5" />
                      )}
                      {log.severity}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-md">
                    {log.details || '—'}
                  </td>
                </tr>
              ))}
              {!isLoading && filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    No security audit events match your current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
