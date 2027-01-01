import React, { useEffect, useState } from 'react';
import { Shield, Database, Download, Megaphone, CheckCircle2, AlertCircle, Lock, RefreshCw } from 'lucide-react';
import { apiRequest, formatDate, formatPhp } from '../lib/api.ts';
import type { AuthUser, BackupArtifactSummary, DatabaseHealthStatus, IntegrationStatus } from '../shared/types.ts';
import { InlineMeta, StatusLabel } from '../components/BrandElements.tsx';

interface ExecutiveAdminPortalProps {
  user: AuthUser;
  onRefreshPublic: () => void;
}

export const ExecutiveAdminPortal: React.FC<ExecutiveAdminPortalProps> = ({ user, onRefreshPublic }) => {
  const [tab, setTab] = useState<'dashboard' | 'roles' | 'settings' | 'announcements' | 'compliance' | 'audit'>('dashboard');
  const [metrics, setMetrics] = useState<any>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [dbHealth, setDbHealth] = useState<DatabaseHealthStatus | null>(null);
  const [usersData, setUsersData] = useState<{ users: any[]; allRoles: any[] }>({ users: [], allRoles: [] });
  const [settingsRows, setSettingsRows] = useState<any[]>([]);
  const [settingsDraft, setSettingsDraft] = useState<Record<string, string>>({});
  const [compliance, setCompliance] = useState<any>({ records: [], inquiries: [], emailLogs: [] });
  const [auditData, setAuditData] = useState<any>({ auditLogs: [], securityEvents: [] });
  const [backupArtifacts, setBackupArtifacts] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Role Assignment Form
  const [targetUserId, setTargetUserId] = useState('');
  const [targetRole, setTargetRole] = useState('TRUSTEE');
  const [apptRef, setApptRef] = useState('');

  // Announcement Publisher
  const [annTitle, setAnnTitle] = useState('');
  const [annCat, setAnnCat] = useState('ANNOUNCEMENT');
  const [annSummary, setAnnSummary] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annEventDate, setAnnEventDate] = useState('');
  const [annEventLoc, setAnnEventLoc] = useState('');

  const canAssignRoles = user.permissions.includes('system:assign_roles');
  const canConfigure = user.permissions.includes('system:configure') || user.permissions.includes('compliance:manage');
  const canPublish = user.permissions.includes('content:publish');
  const canAudit = user.permissions.includes('audit:view');
  const canCompliance = user.permissions.includes('compliance:manage') || canAudit;
  const canExportSanitized = user.permissions.includes('backup:export_sanitized');
  const canExportFull = user.permissions.includes('backup:export_encrypted_full');

  const loadDashboard = async () => {
    setError('');
    try {
      const dash = await apiRequest<{ metrics: any; integrations: IntegrationStatus }>('/admin/dashboard');
      setMetrics(dash.metrics);
      setIntegrations(dash.integrations);

      const sRes = await apiRequest<{ settings: any[] }>('/admin/settings');
      setSettingsRows(sRes.settings || []);
      const draft: Record<string, string> = {};
      for (const row of sRes.settings || []) draft[row.setting_key] = row.setting_value;
      setSettingsDraft(draft);

      if (canAssignRoles || canAudit) {
        const uRes = await apiRequest<{ users: any[]; allRoles: any[] }>('/admin/users');
        setUsersData(uRes);
      }
      if (canCompliance) {
        const cRes = await apiRequest<any>('/admin/compliance');
        setCompliance(cRes);
      }
      if (canAudit) {
        const [aRes, healthRes] = await Promise.all([
          apiRequest<any>('/admin/audit-logs'),
          apiRequest<DatabaseHealthStatus>('/admin/db-health').catch(() => null),
        ]);
        setAuditData(aRes);
        if (healthRes) setDbHealth(healthRes);
      }
      if (canExportSanitized || canExportFull) {
        const artRes = await apiRequest<{ artifacts: any[] }>('/admin/backup/artifacts').catch(
          () => ({ artifacts: [] })
        );
        setBackupArtifacts(artRes.artifacts || []);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load administrative data.');
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [user.id]);

  const handleAssignRole = async (e: React.FormEvent, action: 'GRANT' | 'REVOKE') => {
    e.preventDefault();
    if (!targetUserId) return;
    setError('');
    try {
      await apiRequest(`/admin/users/${targetUserId}/roles`, {
        method: 'POST',
        body: { roleCode: targetRole, action, appointmentReference: apptRef || 'REVOKED_BY_OFFICER' },
      });
      setNotice(`Role ${targetRole} ${action === 'GRANT' ? 'granted' : 'revoked'} and logged in audit trail.`);
      setApptRef('');
      await loadDashboard();
    } catch (err: any) { setError(err.message); }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ updatedKeys: string[] }>('/admin/settings', {
        method: 'PATCH',
        body: { updates: settingsDraft },
      });
      setNotice(`Updated ${res.updatedKeys.length} institutional configuration fields.`);
      await loadDashboard();
      onRefreshPublic();
    } catch (err: any) { setError(err.message); }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/admin/announcements', {
        method: 'POST',
        body: {
          title: annTitle,
          category: annCat,
          summary: annSummary,
          body: annBody,
          eventDate: annEventDate || undefined,
          eventLocation: annEventLoc || undefined,
          isPublic: true,
        },
      });
      setNotice(`${annCat} "${annTitle}" published to the official PPLA website.`);
      setAnnTitle('');
      setAnnSummary('');
      setAnnBody('');
      setAnnEventDate('');
      setAnnEventLoc('');
      onRefreshPublic();
    } catch (err: any) { setError(err.message); }
  };

  const handleComplianceStatus = async (id: string, status: string) => {
    setError('');
    try {
      await apiRequest(`/admin/compliance/${id}`, {
        method: 'PATCH',
        body: { status, notes: `Updated to ${status} by authorized officer.` },
      });
      setNotice(`Compliance item updated to ${status}.`);
      await loadDashboard();
    } catch (err: any) { setError(err.message); }
  };

  const handleToggleUserStatus = async (targetId: string, nextActive: boolean) => {
    setError('');
    try {
      await apiRequest(`/admin/users/${targetId}/status`, {
        method: 'PATCH',
        body: {
          isActive: nextActive,
          reason: nextActive ? 'Account reactivated by authorized administrator' : 'Account deactivated by authorized administrator',
        },
      });
      setNotice(
        nextActive
          ? 'Account reactivated and logged in audit trail.'
          : 'Account deactivated and all active sessions revoked immediately.'
      );
      await loadDashboard();
    } catch (err: any) { setError(err.message); }
  };

  const handleExportBackup = async () => {
    setError('');
    try {
      const res = await apiRequest<any>('/admin/backup/export');
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ppla-sanitized-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(`Privacy-sanitized backup exported (SQLite Integrity Check: ${res.integrityCheck}).`);
      await loadDashboard();
    } catch (err: any) { setError(err.message); }
  };

  const handleCreateCustodianBackup = async (mode: 'SANITIZED_JSON' | 'ENCRYPTED_FULL_CUSTODIAN') => {
    setError('');
    try {
      const res = await apiRequest<{ id: string; backupType: string; sha256Checksum: string; isEncrypted: boolean }>(
        '/admin/backup/create',
        { method: 'POST', body: { mode } }
      );
      setNotice(
        `${res.backupType} snapshot created (${res.isEncrypted ? 'AES-256-GCM encrypted' : 'RA 10173 sanitized'}, SHA-256: ${res.sha256Checksum.slice(0, 16)}…).`
      );
      await loadDashboard();
    } catch (err: any) { setError(err.message); }
  };

  const handleVerifyBackupRestore = async (backupId: string) => {
    setError('');
    try {
      const res = await apiRequest<{
        verified: boolean;
        isolatedRestoreStatus: string;
        restorePerformed: boolean;
        verifiedTables: number;
      }>(`/admin/backup/${backupId}/verify-restore`, {
        method: 'POST',
      });
      setNotice(
        `Backup integrity check ${res.verified ? 'PASSED' : 'FAILED'}: ${res.isolatedRestoreStatus} across ${res.verifiedTables} table manifests. Full database restore performed: ${res.restorePerformed ? 'YES' : 'NO'}.`
      );
      await loadDashboard();
    } catch (err: any) { setError(err.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#C6A15B]/45">
        <div>
          <p className="text-xs tracking-[0.18em] text-[#79533C] uppercase font-medium">Platform F · Executive Administration &amp; Compliance</p>
          <h1 className="font-heading text-2xl text-[#390B19]">Institutional Command Center</h1>
        </div>
        <div className="flex flex-wrap gap-1 bg-[#F2E8D5] p-1 border border-[#C6A15B]/45 text-xs font-medium">
          {[
            ['dashboard', 'Live Overview'],
            ...(canAssignRoles || canAudit ? [['roles', 'RBAC & Roles']] : []),
            ...(canConfigure ? [['settings', 'Charter & Config']] : []),
            ...(canPublish ? [['announcements', 'Publish Updates']] : []),
            ...(canCompliance ? [['compliance', 'SEC & RA 10173']] : []),
            ...(canAudit ? [['audit', 'Audit & Backup']] : []),
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as any)}
              className={`px-3 py-1.5 whitespace-nowrap transition-colors ${
                tab === id ? 'bg-[#5A1026] text-[#F2E8D5]' : 'text-[#390B19] hover:bg-[#FAF6EE]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 bg-[#991B1B]/10 border border-[#991B1B]/30 text-xs text-[#991B1B] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      {notice && (
        <div className="p-3 bg-[#166534]/10 border border-[#166534]/30 text-xs text-[#166534] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}

      {/* TAB 1: LIVE DATABASE-COMPUTED EXECUTIVE COMMAND CENTER */}
      {tab === 'dashboard' && metrics && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              ['Registered Accounts', metrics.totalRegisteredUsers],
              ['Active Members', `${metrics.activeMembers} / ${metrics.totalMembers}`],
              ['Pending Applications', metrics.pendingApplications],
              ['Board Composition', `${metrics.boardFilledSeats} / ${metrics.boardTotalSeats}`],
              ['Active Committees', metrics.activeCommittees],
              ['Upcoming Meetings', metrics.upcomingMeetings],
              ['Upcoming Elections', metrics.upcomingElections],
              ['Community Programs', metrics.communityPrograms],
              ['Heritage Archive Items', metrics.heritageArchiveItems],
              ['Ancestor Profiles', metrics.ancestorProfiles],
              ['Pending Approvals', metrics.pendingApprovals],
              ['Open Compliance Items', metrics.pendingCompliance],
              ['Security Events Logged', metrics.recentSecurityEvents],
              ['Total Donations', metrics.totalDonations !== null ? formatPhp(metrics.totalDonations) : 'Restricted'],
              ['Total Disbursed', metrics.totalDisbursed !== null ? formatPhp(metrics.totalDisbursed) : 'Restricted'],
            ].map(([label, val]) => (
              <div key={String(label)} className="p-4 bg-white border border-[#79533C]/20">
                <div className="text-[11px] text-[#79533C]">{label}</div>
                <div className="font-mono text-lg font-semibold text-[#390B19] mt-1 tabular-nums">{val}</div>
              </div>
            ))}
          </div>

          {integrations && (
            <div className="p-5 bg-[#F2E8D5] border border-[#C6A15B]/45 space-y-4">
              <h2 className="font-heading text-base text-[#5A1026] flex items-center gap-2">
                <Database className="w-4 h-4 text-[#C6A15B]" />
                External Service Integration Readiness (Environment-Verified)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                {[
                  ['Primary Database Engine', integrations.databaseState || 'OPERATIONAL', 'SQLite FK + WAL active'],
                  ['Supabase / PostgreSQL', integrations.supabaseState || (integrations.supabaseConfigured ? 'CONFIGURED' : 'NOT CONFIGURED'), 'Migrations 001–003 ready'],
                  ['Resend Transactional Email', integrations.resendState || (integrations.resendConfigured ? 'CONFIGURED' : 'NOT CONFIGURED'), 'Logs locally when unconfigured'],
                  ['Custodian Backup Encryption', integrations.backupEncryptionState || 'NOT CONFIGURED', 'AES-256-GCM fail-closed'],
                  ['Live Payment Withdrawals', integrations.paymentGatewayState || 'NOT CONFIGURED', 'Safely disabled pending banking'],
                ].map(([title, state, hint]) => {
                  const isGood = state === 'OPERATIONAL' || state === 'CONNECTED' || state === 'CONFIGURED';
                  return (
                    <div key={title} className="p-3 bg-white border border-[#79533C]/15">
                      <div className="text-[#79533C]">{title}</div>
                      <div className={`font-semibold mt-0.5 ${isGood ? 'text-[#166534]' : 'text-[#92400E]'}`}>
                        {state}
                      </div>
                      <div className="text-[11px] text-[#79533C] mt-0.5">{hint}</div>
                    </div>
                  );
                })}
              </div>

              {dbHealth && (
                <div className="p-3.5 bg-white border border-[#79533C]/20 text-xs flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <strong className="text-[#5A1026]">Database Health:</strong>{' '}
                    SQLite Integrity <span className="font-mono">{dbHealth.sqliteIntegrity}</span> ·{' '}
                    Schema Migrations Applied: <span className="font-mono">{dbHealth.appliedMigrations.length}</span> ·{' '}
                    PostgreSQL:{' '}
                    <span className="font-mono">
                      {dbHealth.postgresConfigured
                        ? dbHealth.postgresConnected
                          ? 'CONNECTED'
                          : 'FAILED'
                        : 'NOT CONFIGURED'}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#79533C] font-mono">
                    {dbHealth.appliedMigrations.map((m) => m.version).join(', ')}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: 17-ROLE RBAC & STRICT SYSADMIN SEPARATION */}
      {tab === 'roles' && (
        <div className="space-y-6">
          <div className="p-4 bg-[#390B19] text-[#F2E8D5] border border-[#C6A15B]/50 text-xs leading-relaxed">
            <strong>Part 11 Separation of Authority:</strong> System Administrators never automatically hold voting privileges, financial disbursement authorization, Trustee resolution votes, confidential ethics access, or private member PII. All governance roles require documented Board or institutional appointment references.
          </div>

          {canAssignRoles && (
            <form onSubmit={(e) => handleAssignRole(e, 'GRANT')} className="p-5 bg-white border border-[#79533C]/20 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium mb-1">Account</label>
                <select required value={targetUserId} onChange={(e) => setTargetUserId(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
                  <option value="">Select user</option>
                  {usersData.users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.email})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Institutional Role (17 Roles)</label>
                <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
                  {usersData.allRoles.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Board / Appointment Reference</label>
                <input required value={apptRef} onChange={(e) => setApptRef(e.target.value)} placeholder="e.g. PPLA-RES-2027-001" className="w-full px-2.5 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              </div>
              <div className="flex gap-2">
                <button type="submit" className="flex-1 py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Grant Role</button>
                <button type="button" onClick={(e) => handleAssignRole(e, 'REVOKE')} className="px-3 py-2 border border-[#991B1B]/40 text-[#991B1B] text-xs">Revoke</button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#79533C]/20 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F2E8D5] text-[#390B19] border-b border-[#79533C]/20">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email (Masked if no PII Role)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">MFA</th>
                  <th className="py-3 px-4">Assigned Institutional Roles</th>
                  {canAssignRoles && <th className="py-3 px-4 text-right">Session Control</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#79533C]/15">
                {usersData.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4 font-medium">{u.firstName} {u.lastName}</td>
                    <td className="py-3 px-4 font-mono text-[11px]">{u.email}</td>
                    <td className="py-3 px-4">
                      <StatusLabel status={u.isActive ? 'ACTIVE' : 'SUSPENDED'} />
                    </td>
                    <td className="py-3 px-4">{u.mfaEnabled ? 'Active' : 'Off'}</td>
                    <td className="py-3 px-4 text-[#5A1026]">
                      {(u.roles || []).map((r: any) => r.code).join(' · ') || 'None'}
                    </td>
                    {canAssignRoles && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {u.id !== user.id && (
                          <button
                            type="button"
                            onClick={() => handleToggleUserStatus(u.id, !u.isActive)}
                            className={`text-xs font-medium hover:underline ${
                              u.isActive ? 'text-[#991B1B]' : 'text-[#166534]'
                            }`}
                          >
                            {u.isActive ? 'Deactivate' : 'Reactivate'}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CONFIGURABLE BYLAWS, INCORPORATION & SECRETARIAT SETTINGS */}
      {tab === 'settings' && canConfigure && (
        <form onSubmit={handleSaveSettings} className="p-6 bg-white border border-[#79533C]/20 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg text-[#390B19]">Configurable Institutional Parameters</h2>
            <button type="submit" className="px-5 py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Save Configuration</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {settingsRows.map((row) => (
              <div key={row.setting_key} className="space-y-1">
                <label className="block text-xs font-semibold text-[#5A1026]">{row.setting_key.replaceAll('_', ' ')}</label>
                <input
                  value={settingsDraft[row.setting_key] ?? ''}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, [row.setting_key]: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30"
                />
                <p className="text-[11px] text-[#79533C]">{row.description}</p>
              </div>
            ))}
          </div>
        </form>
      )}

      {/* TAB 4: PUBLISH PUBLIC ANNOUNCEMENTS, NEWS, PUBLICATIONS & EVENTS */}
      {tab === 'announcements' && canPublish && (
        <form onSubmit={handlePublishAnnouncement} className="p-6 bg-white border border-[#79533C]/20 space-y-4 max-w-3xl">
          <h2 className="font-heading text-lg text-[#390B19] flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#C6A15B]" /> Publish Official Website Bulletin
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Bulletin / Event Title" className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            <select value={annCat} onChange={(e) => setAnnCat(e.target.value)} className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30">
              <option value="ANNOUNCEMENT">Announcement</option>
              <option value="NEWS">News</option>
              <option value="PUBLICATION">Publication</option>
              <option value="EVENT">Upcoming Event</option>
            </select>
          </div>
          {annCat === 'EVENT' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input type="date" value={annEventDate} onChange={(e) => setAnnEventDate(e.target.value)} className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
              <input value={annEventLoc} onChange={(e) => setAnnEventLoc(e.target.value)} placeholder="Event Location" className="px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
            </div>
          )}
          <input required value={annSummary} onChange={(e) => setAnnSummary(e.target.value)} placeholder="Concise executive summary" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
          <textarea required rows={4} value={annBody} onChange={(e) => setAnnBody(e.target.value)} placeholder="Full approved public text (never include private member information)" className="w-full px-3 py-2 text-xs bg-[#FAF6EE] border border-[#79533C]/30" />
          <button type="submit" className="px-5 py-2.5 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium">Publish to Institutional Website</button>
        </form>
      )}

      {/* TAB 5: SEC (RA 11232) & DATA PRIVACY (RA 10173) COMPLIANCE */}
      {tab === 'compliance' && canCompliance && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="font-heading text-lg text-[#390B19]">Philippine Statutory Compliance Registry</h2>
            {(compliance.records || []).map((c: any) => (
              <div key={c.id} className="p-5 bg-white border border-[#79533C]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <InlineMeta items={[c.regulatory_body, c.statutory_basis, c.due_date ? `Due: ${formatDate(c.due_date)}` : null]} />
                  <h3 className="font-heading text-base text-[#390B19]">{c.requirement_title}</h3>
                  <p className="text-xs text-[#242020]/80">{c.notes}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusLabel status={c.status} />
                  {user.permissions.includes('compliance:manage') && (
                    <select
                      value={c.status}
                      onChange={(e) => handleComplianceStatus(c.id, e.target.value)}
                      className="px-2 py-1 text-xs bg-[#FAF6EE] border border-[#79533C]/30"
                    >
                      <option value="PENDING">Pending</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="COMPLIANT">Compliant</option>
                      <option value="OVERDUE">Overdue</option>
                    </select>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <h3 className="font-heading text-base text-[#390B19]">Secretariat Public Inquiries ({(compliance.inquiries || []).length})</h3>
            <div className="bg-white border border-[#79533C]/20 divide-y divide-[#79533C]/15 text-xs">
              {(compliance.inquiries || []).length === 0 ? (
                <div className="p-4 text-[#79533C]">No public inquiries received yet.</div>
              ) : (
                (compliance.inquiries || []).map((inq: any) => (
                  <div key={inq.id} className="p-4 space-y-1">
                    <InlineMeta items={[inq.sender_name, inq.sender_email, formatDate(inq.created_at), inq.status]} />
                    <div className="font-semibold text-[#390B19]">{inq.subject}</div>
                    <div className="text-[#242020]/80">{inq.message}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: IMMUTABLE AUDIT TRAIL, SECURITY EVENTS & VERIFIED BACKUP */}
      {tab === 'audit' && canAudit && (
        <div className="space-y-6">
          <div className="p-5 bg-[#F2E8D5] border border-[#C6A15B]/45 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="text-xs text-[#242020] max-w-2xl space-y-1">
                <div className="font-semibold text-[#5A1026]">
                  RA 10173 Privacy-Separated Institutional Backups &amp; Isolated Restore Verification
                </div>
                <p className="leading-relaxed text-[#242020]/85">
                  Backup export is strictly separated from technical System Administration. Sanitized backups mask unconsented living ancestors and exclude confidential archival drafts. Full custodian backups require President or Data Protection Officer authorization and AES-256-GCM encryption via <code className="font-mono">PPLA_BACKUP_ENCRYPTION_KEY</code>.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {canExportSanitized && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="px-3.5 py-2 bg-[#5A1026] text-[#F2E8D5] text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> Download Sanitized Backup
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateCustodianBackup('SANITIZED_JSON')}
                      className="px-3.5 py-2 border border-[#5A1026] text-[#5A1026] bg-white text-xs font-medium"
                    >
                      Store Sanitized Snapshot
                    </button>
                  </>
                )}
                {canExportFull && (
                  <button
                    type="button"
                    onClick={() => handleCreateCustodianBackup('ENCRYPTED_FULL_CUSTODIAN')}
                    className="px-3.5 py-2 bg-[#390B19] text-[#DFC389] border border-[#C6A15B] text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" /> Create Encrypted Custodian Backup
                  </button>
                )}
              </div>
            </div>

            {!canExportSanitized && !canExportFull && (
              <div className="p-3 bg-white border border-[#79533C]/20 text-xs text-[#79533C]">
                Your current role grants audit-log read visibility only. Institutional backup export is restricted to authorized Data Custodians (President, Data Protection Officer, or Audit Committee).
              </div>
            )}

            {backupArtifacts.length > 0 && (
              <div className="bg-white border border-[#79533C]/20 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF6EE] text-[#390B19] border-b border-[#79533C]/20">
                      <th className="py-2.5 px-3">Mode</th>
                      <th className="py-2.5 px-3">Integrity &amp; Checksum</th>
                      <th className="py-2.5 px-3">Restore Verification</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#79533C]/15">
                    {backupArtifacts.map((b) => (
                      <tr key={b.id}>
                        <td className="py-2.5 px-3 font-medium">
                          {b.backup_type} {b.is_encrypted ? '(AES-256-GCM)' : '(Sanitized JSON)'}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#79533C]">
                          {b.integrity_status} · {String(b.sha256_checksum || '').slice(0, 14)}…
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusLabel status={b.last_verify_result || 'PENDING'} />
                          {b.last_verified_at && (
                            <span className="text-[11px] text-[#79533C] ml-2">{formatDate(b.last_verified_at)}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleVerifyBackupRestore(b.id)}
                            className="text-xs text-[#5A1026] hover:underline inline-flex items-center gap-1"
                          >
                            <RefreshCw className="w-3 h-3" /> Verify Restore
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#79533C]/20">
              <div className="px-4 py-3 bg-[#F2E8D5] border-b border-[#79533C]/20 font-heading text-sm text-[#390B19]">
                Institutional Audit Log ({(auditData.auditLogs || []).length})
              </div>
              <div className="divide-y divide-[#79533C]/15 max-h-[420px] overflow-y-auto text-xs">
                {(auditData.auditLogs || []).map((a: any) => (
                  <div key={a.id} className="p-3 space-y-0.5">
                    <div className="flex justify-between">
                      <strong className="text-[#5A1026]">{a.action}</strong>
                      <span className="text-[11px] text-[#79533C] font-mono">{formatDate(a.created_at)}</span>
                    </div>
                    <div className="text-[#242020]/80">{a.details}</div>
                    <div className="text-[11px] text-[#79533C]">{a.actor_email || 'System'} · {a.entity_type}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#79533C]/20">
              <div className="px-4 py-3 bg-[#F2E8D5] border-b border-[#79533C]/20 font-heading text-sm text-[#390B19] flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-[#C6A15B]" /> Security Events ({(auditData.securityEvents || []).length})
              </div>
              <div className="divide-y divide-[#79533C]/15 max-h-[420px] overflow-y-auto text-xs">
                {(auditData.securityEvents || []).length === 0 ? (
                  <div className="p-4 text-[#79533C]">No security alerts recorded.</div>
                ) : (
                  (auditData.securityEvents || []).map((s: any) => (
                    <div key={s.id} className="p-3 space-y-0.5">
                      <div className="flex justify-between">
                        <strong className="text-[#390B19]">{s.event_type}</strong>
                        <StatusLabel status={s.severity} />
                      </div>
                      <div className="text-[#242020]/80">{s.description}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
