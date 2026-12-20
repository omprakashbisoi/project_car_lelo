import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Trash2 } from 'lucide-react';
import { engagementApi } from '@/api/endpoints';
import { DashboardShell } from '@/components/DashboardShell';
import { useBuyerLinks } from '@/pages/ProfilePage';
import type { WishlistItem } from '@/types/api';
import { FALLBACK_CAR_IMAGE, formatINR } from '@/utils/format';

export function BuyerWishlistPage() {
  const links = useBuyerLinks();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    engagementApi
      .getWishlist()
      .then(setItems)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleRemove = async (vehicleId: number) => {
    await engagementApi.removeWishlist(vehicleId);
    setItems((prev) => prev.filter((i) => i.vehicle !== vehicleId));
  };

  return (
    <DashboardShell title="My Wishlist" subtitle="Your saved second-hand vehicles" links={links}>
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-64 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <Heart className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h3 className="text-base font-bold text-slate-800">No Cars Saved Yet</h3>
          <p className="mt-1 text-sm text-slate-500">Tap the heart icon on any car listing to save it here.</p>
          <Link to="/cars" className="mt-4 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white">
            Browse Cars
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const c = item.vehicle_detail;
            return (
              <div key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="relative aspect-[16/10] bg-slate-100">
                  <img
                    src={c.primary_image || FALLBACK_CAR_IMAGE}
                    alt={c.model_name}
                    className="h-full w-full object-cover"
                  />
                  <button
                    onClick={() => handleRemove(c.id)}
                    title="Remove from wishlist"
                    className="absolute right-3 top-3 rounded-full bg-white/95 p-2 text-rose-600 shadow-sm hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="p-4">
                  <div className="text-xs font-semibold text-slate-500">
                    {c.brand_name} · {c.manufacturing_year}
                  </div>
                  <Link to={`/cars/${c.id}`} className="mt-0.5 block text-base font-bold text-slate-900 hover:text-blue-600">
                    {c.model_name} {c.variant_name}
                  </Link>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-lg font-extrabold text-slate-900">{formatINR(c.asking_price)}</span>
                    <Link to={`/cars/${c.id}`} className="text-xs font-bold text-blue-600 hover:underline">
                      View Car →
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
