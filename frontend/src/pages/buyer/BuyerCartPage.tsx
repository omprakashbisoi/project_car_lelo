import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, Trash2, Zap } from 'lucide-react';
import { dealsApi, engagementApi } from '@/api/endpoints';
import { DashboardShell } from '@/components/DashboardShell';
import { useBuyerLinks } from '@/pages/ProfilePage';
import type { CartItem } from '@/types/api';
import { FALLBACK_CAR_IMAGE, formatINR } from '@/utils/format';

export function BuyerCartPage() {
  const links = useBuyerLinks();
  const navigate = useNavigate();
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    engagementApi
      .getCart()
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

  const handleRemove = async (vehicleId: number) => {
    await engagementApi.removeFromCart(vehicleId);
    setItems((prev) => prev.filter((i) => i.vehicle !== vehicleId));
  };

  const handleInstantBuy = async (vehicleId: number) => {
    const deal = await dealsApi.create({ vehicle_id: vehicleId, deal_type: 'INSTANT_BUY' });
    navigate(`/buyer/deals?deal=${deal.id}`);
  };

  return (
    <DashboardShell title="My Cart" subtitle="Ready-to-buy vehicles in your shortlist" links={links}>
      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <ShoppingCart className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h3 className="text-base font-bold text-slate-800">Your Cart is Empty</h3>
          <Link to="/cars" className="mt-4 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white">
            Explore Cars
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const c = item.vehicle_detail;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={c.primary_image || FALLBACK_CAR_IMAGE}
                    alt={c.model_name}
                    className="h-20 w-28 rounded-xl object-cover"
                  />
                  <div>
                    <Link to={`/cars/${c.id}`} className="text-base font-bold text-slate-900 hover:text-blue-600">
                      {c.manufacturing_year} {c.brand_name} {c.model_name}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {c.fuel_type} · {c.transmission} · {c.city}
                    </div>
                    <div className="mt-1 text-base font-extrabold text-slate-900">{formatINR(c.asking_price)}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleInstantBuy(c.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    <Zap className="h-3.5 w-3.5" /> Instant Buy
                  </button>
                  <button
                    onClick={() => handleRemove(c.id)}
                    className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
