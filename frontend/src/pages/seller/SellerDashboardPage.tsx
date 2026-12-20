import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Car,
  CheckCircle2,
  Eye,
  Heart,
  LayoutDashboard,
  MessageSquare,
  Plus,
  Trash2,
  User as UserIcon,
  Zap,
} from 'lucide-react';
import { analyticsApi, carsApi } from '@/api/endpoints';
import { DashboardShell, type SidebarLink } from '@/components/DashboardShell';
import type { SellerDashboardAnalytics, VehicleSummary } from '@/types/api';
import { FALLBACK_CAR_IMAGE, formatINR, priceRatingBadge } from '@/utils/format';

export function useSellerLinks(): SidebarLink[] {
  return [
    { label: 'Overview & Analytics', to: '/seller/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Add New Vehicle', to: '/seller/vehicles/new', icon: <Plus className="h-4 w-4" /> },
    { label: 'Negotiation Chats', to: '/buyer/chat', icon: <MessageSquare className="h-4 w-4" /> },
    { label: 'Active Deals', to: '/buyer/deals', icon: <Zap className="h-4 w-4" /> },
    { label: 'My Profile', to: '/profile', icon: <UserIcon className="h-4 w-4" /> },
  ];
}

export function SellerDashboardPage() {
  const links = useSellerLinks();
  const [analytics, setAnalytics] = useState<SellerDashboardAnalytics | null>(null);
  const [cars, setCars] = useState<VehicleSummary[]>([]);
  const [tab, setTab] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dash, list] = await Promise.all([analyticsApi.sellerDashboard(), carsApi.sellerList()]);
      setAnalytics(dash);
      setCars(list.results);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAction = async (id: number, action: 'mark-sold' | 'deactivate') => {
    await carsApi.sellerStatusAction(id, action);
    await loadAll();
  };

  const handleDelete = async (id: number) => {
    await carsApi.sellerDelete(id);
    await loadAll();
  };

  const filteredCars = tab === 'ALL' ? cars : cars.filter((c) => c.status === tab);

  const statsMap = new Map(analytics?.vehicles.map((v) => [v.vehicle_id, v]) || []);

  return (
    <DashboardShell
      title="Seller Inventory & Analytics"
      subtitle="Monitor posted cars, viewer interest rate, and buyer engagement"
      links={links}
      actions={
        <Link
          to="/seller/vehicles/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> Add Inventory
        </Link>
      }
    >
      {/* Status Tabs + Main Grid + Right Active Stats Panel matching Reference Image 11 */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-9">
          <div className="flex flex-wrap gap-2">
            {['ALL', 'ACTIVE', 'PENDING_APPROVAL', 'DRAFT', 'REJECTED', 'SOLD'].map((st) => (
              <button
                key={st}
                onClick={() => setTab(st)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  tab === st ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[1, 2].map((n) => (
                <div key={n} className="h-64 animate-pulse rounded-2xl bg-slate-200" />
              ))}
            </div>
          ) : filteredCars.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
              <Car className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <h3 className="text-base font-bold text-slate-800">No Cars in This Category</h3>
              <Link
                to="/seller/vehicles/new"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white"
              >
                <Plus className="h-4 w-4" /> Register Your First Car
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {filteredCars.map((car) => {
                const st = statsMap.get(car.id);
                const badge = priceRatingBadge(car.price_rating?.rating);
                return (
                  <div key={car.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="relative aspect-[16/9] bg-slate-100">
                      <img
                        src={car.primary_image || FALLBACK_CAR_IMAGE}
                        alt={car.model_name}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute left-3 top-3 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                        {car.status.replace('_', ' ')}
                      </span>
                      <span className={`absolute right-3 top-3 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>

                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-extrabold text-slate-900">
                            {car.manufacturing_year} {car.brand_name} {car.model_name}
                          </h3>
                          <p className="text-xs text-slate-500">{car.city || 'No location set'}</p>
                        </div>
                        <div className="text-right text-base font-extrabold text-blue-700">
                          {formatINR(car.asking_price)}
                        </div>
                      </div>

                      {/* Aggregated Buyer Interest Stats (No individual buyer identity exposed) */}
                      <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                        <div>
                          <div className="text-[10px] font-semibold text-slate-500">Views</div>
                          <div className="text-sm font-extrabold text-slate-900">{st?.views_count ?? 0}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold text-slate-500">Wishlists</div>
                          <div className="text-sm font-extrabold text-rose-600">{st?.wishlist_count ?? 0}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold text-slate-500">Chats</div>
                          <div className="text-sm font-extrabold text-blue-600">{st?.chat_enquiries_count ?? 0}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold text-slate-500">Interest %</div>
                          <div className="text-sm font-extrabold text-emerald-600">
                            {st?.viewer_interest_rate_pct ?? 0}%
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                        <Link
                          to={`/seller/vehicles/new?edit=${car.id}`}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          {car.status === 'DRAFT' || car.status === 'REJECTED' ? 'Continue / Condition Check' : 'Edit'}
                        </Link>
                        {car.status === 'ACTIVE' && (
                          <>
                            <button
                              onClick={() => handleAction(car.id, 'mark-sold')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Mark Sold
                            </button>
                            <button
                              onClick={() => handleAction(car.id, 'deactivate')}
                              className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-100"
                            >
                              Deactivate
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => handleDelete(car.id)}
                          className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right KPI Column matching Reference Image 11 */}
        <div className="space-y-4 xl:col-span-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <BarChart3 className="h-4 w-4 text-blue-600" /> Active Vehicle Stats
            </div>
            <div className="space-y-3">
              {[
                { label: 'Total Listings', val: analytics?.summary.total_listings ?? 0, icon: <Car className="h-4 w-4 text-slate-500" /> },
                { label: 'Live on Showcase', val: analytics?.summary.active_listings ?? 0, icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" /> },
                { label: 'Total Car Views', val: analytics?.summary.total_views ?? 0, icon: <Eye className="h-4 w-4 text-blue-600" /> },
                { label: 'Total Wishlists', val: analytics?.summary.total_wishlists ?? 0, icon: <Heart className="h-4 w-4 text-rose-600" /> },
                { label: 'Buyer Chat Enquiries', val: analytics?.summary.total_chats ?? 0, icon: <MessageSquare className="h-4 w-4 text-indigo-600" /> },
              ].map((stat) => (
                <div key={stat.label} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                  <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-600">
                    {stat.icon}
                    {stat.label}
                  </div>
                  <span className="text-lg font-extrabold text-slate-900">{stat.val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
