import React, { useEffect, useState } from 'react';
import { Car, CheckCircle2, LayoutDashboard, ShieldAlert, Users, XCircle } from 'lucide-react';
import { analyticsApi, carsApi } from '@/api/endpoints';
import { DashboardShell, type SidebarLink } from '@/components/DashboardShell';
import type { AdminOverviewAnalytics, User, VehicleDetail } from '@/types/api';
import { formatINR } from '@/utils/format';

export function AdminDashboardPage() {
  const [overview, setOverview] = useState<AdminOverviewAnalytics | null>(null);
  const [pending, setPending] = useState<VehicleDetail[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [rejectReasons, setRejectReasons] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState('');

  const links: SidebarLink[] = [
    { label: 'Admin Overview', to: '/admin/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  ];

  const loadAll = async () => {
    const [ov, pend, usr] = await Promise.all([
      analyticsApi.adminOverview(),
      carsApi.adminPending(),
      carsApi.adminUsers(),
    ]);
    setOverview(ov);
    setPending(pend.results);
    setUsers(usr.results);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleApprove = async (id: number) => {
    await carsApi.adminApprove(id);
    setMsg(`Vehicle #${id} approved and live in Buyer Showcase.`);
    await loadAll();
  };

  const handleReject = async (id: number) => {
    const reason = (rejectReasons[id] || '').trim() || 'Incomplete details or photos.';
    await carsApi.adminReject(id, reason);
    setMsg(`Vehicle #${id} rejected.`);
    await loadAll();
  };

  return (
    <DashboardShell title="Admin Moderation & Analytics" subtitle="Hidden owner dashboard for listing approvals & user oversight" links={links}>
      {msg && <div className="mb-4 rounded-xl bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-800">{msg}</div>}

      {/* Top KPI Strip matching Reference Image 6 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Users', val: overview?.users.total ?? 0, sub: `${overview?.users.sellers ?? 0} sellers`, icon: <Users className="h-5 w-5 text-blue-600" /> },
          { label: 'Pending Approvals', val: overview?.vehicles.pending_approval ?? 0, sub: 'Awaiting review', icon: <Car className="h-5 w-5 text-amber-600" /> },
          { label: 'Active Listings', val: overview?.vehicles.active ?? 0, sub: `${overview?.vehicles.sold ?? 0} sold`, icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" /> },
          { label: 'Blocked PII Chats', val: overview?.chat.blocked_pii_messages ?? 0, sub: `${overview?.chat.total_rooms ?? 0} rooms`, icon: <ShieldAlert className="h-5 w-5 text-rose-600" /> },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-500">{kpi.label}</span>
              {kpi.icon}
            </div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">{kpi.val}</div>
            <div className="mt-1 text-xs text-slate-500">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Pending Listings Approval Registry */}
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-extrabold text-slate-900">Pending Approval Queue ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-slate-500">All submitted vehicles have been reviewed.</p>
        ) : (
          <div className="space-y-4">
            {pending.map((car) => (
              <div key={car.id} className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 lg:flex-row lg:items-center">
                <div>
                  <div className="text-base font-bold text-slate-900">
                    #{car.id} · {car.manufacturing_year} {car.brand_name} {car.model_name}
                  </div>
                  <div className="text-xs text-slate-600">
                    Seller: <strong>{car.seller_info?.username}</strong> · Price: <strong>{formatINR(car.asking_price)}</strong> · City: {car.city}
                  </div>
                  {car.condition_report && (
                    <div className="mt-1.5 inline-flex rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                      Condition Score: {car.condition_report.overall_score}/100 (Engine: {car.condition_report.engine_condition})
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Rejection reason..."
                    value={rejectReasons[car.id] || ''}
                    onChange={(e) => setRejectReasons((prev) => ({ ...prev, [car.id]: e.target.value }))}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <button
                    onClick={() => handleApprove(car.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => handleReject(car.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Users Registry Table */}
      <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-extrabold text-slate-900">Registered Users</h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <th className="py-2.5">Username</th>
              <th className="py-2.5">Email</th>
              <th className="py-2.5">Phone</th>
              <th className="py-2.5">Role</th>
              <th className="py-2.5">City</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-2.5 font-bold text-slate-900">{u.username}</td>
                <td className="py-2.5 text-slate-600">{u.email}</td>
                <td className="py-2.5 text-slate-600">{u.phone}</td>
                <td className="py-2.5">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold uppercase text-slate-700">
                    {u.role}
                  </span>
                </td>
                <td className="py-2.5 text-slate-600">{u.location_summary?.city || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardShell>
  );
}
