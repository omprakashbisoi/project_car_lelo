import React, { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, LayoutDashboard, Lock, Mail, MapPin, Phone, Unlock, Zap } from 'lucide-react';
import { dealsApi } from '@/api/endpoints';
import { DashboardShell, type SidebarLink } from '@/components/DashboardShell';
import { useAuth } from '@/context/AuthContext';
import { useBuyerLinks } from '@/pages/ProfilePage';
import type { Deal } from '@/types/api';
import { formatINR } from '@/utils/format';

export function DealsPage() {
  const { user } = useAuth();
  const buyerLinks = useBuyerLinks();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const links: SidebarLink[] =
    user?.role === 'seller'
      ? [{ label: 'Seller Dashboard', to: '/seller/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> }, ...buyerLinks]
      : buyerLinks;

  const load = () => {
    setLoading(true);
    dealsApi
      .list()
      .then(setDeals)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAccept = async (id: number) => {
    const updated = await dealsApi.accept(id);
    setDeals((prev) => prev.map((d) => (d.id === id ? updated : d)));
    setMsg('Deal accepted! Seller contact & exact location are now unlocked.');
  };

  const handlePayFee = async (id: number) => {
    const updated = await dealsApi.payPlatformFee(id);
    setDeals((prev) => prev.map((d) => (d.id === id ? updated : d)));
  };

  const handleComplete = async (id: number) => {
    const updated = await dealsApi.complete(id);
    setDeals((prev) => prev.map((d) => (d.id === id ? updated : d)));
    setMsg('Deal marked COMPLETED and vehicle marked SOLD.');
  };

  return (
    <DashboardShell title="My Deals" subtitle="Instant Buy & Negotiated deal status with unlocked seller details" links={links}>
      {msg && <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{msg}</div>}

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : deals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <Zap className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h3 className="text-base font-bold text-slate-800">No Deals Yet</h3>
          <p className="mt-1 text-sm text-slate-500">Use Instant Buy or Negotiate in Chat to start a vehicle deal.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {deals.map((d) => {
            const isSeller = d.seller === user?.id;
            return (
              <div key={d.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                        {d.deal_type}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                        {d.status}
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg font-extrabold text-slate-900">{d.vehicle_title}</h3>
                    <div className="text-sm font-bold text-emerald-700">Offered Price: {formatINR(d.offered_price)}</div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {isSeller && d.status === 'REQUESTED' && (
                      <button
                        onClick={() => handleAccept(d.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <Unlock className="h-3.5 w-3.5" /> Accept & Unlock Location
                      </button>
                    )}
                    {d.status === 'PLATFORM_FEE_PENDING' && (
                      <button
                        onClick={() => handlePayFee(d.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
                      >
                        <CreditCard className="h-3.5 w-3.5" /> Pay Platform Fee
                      </button>
                    )}
                    {isSeller && (d.status === 'UNLOCKED' || d.status === 'REQUESTED') && (
                      <button
                        onClick={() => handleComplete(d.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Sold & Complete
                      </button>
                    )}
                  </div>
                </div>

                {/* Unlocked Seller Contact & Exact Location Card */}
                {d.seller_contact_unlocked && d.unlocked_seller_details ? (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase text-emerald-800">
                      <Unlock className="h-3.5 w-3.5" /> Seller Contact & Pickup Location Unlocked
                    </div>
                    <div className="grid grid-cols-1 gap-2 text-sm text-slate-800 sm:grid-cols-3">
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-emerald-700" />
                        <span className="font-bold">{d.unlocked_seller_details.phone}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-emerald-700" />
                        <span className="font-medium">{d.unlocked_seller_details.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-emerald-700" />
                        <span>
                          {d.unlocked_seller_details.car_location?.address ||
                            `${d.unlocked_seller_details.car_location?.city || ''}, ${d.unlocked_seller_details.car_location?.state || ''}`}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
                    <Lock className="h-3.5 w-3.5" />
                    Seller exact phone number & street address remain hidden until Seller accepts this deal.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
