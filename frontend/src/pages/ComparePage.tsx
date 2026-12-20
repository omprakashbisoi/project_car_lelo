import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Scale, Trash2 } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useCompare } from '@/context/CompareContext';
import { FALLBACK_CAR_IMAGE, formatINR, formatKm } from '@/utils/format';

export function ComparePage() {
  const { items, removeCompare, clearCompare } = useCompare();

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Compare Vehicles</h1>
            <p className="text-sm text-slate-500">Compare up to 3 used cars side-by-side</p>
          </div>
          {items.length > 0 && (
            <button
              onClick={clearCompare}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Clear All
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
            <Scale className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <h3 className="text-base font-bold text-slate-800">No Cars Selected for Comparison</h3>
            <p className="mt-1 text-sm text-slate-500">Click the scale icon on any car card to compare specs and prices.</p>
            <Link
              to="/cars"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" /> Browse Cars
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="w-48 p-4 text-xs font-bold uppercase text-slate-500">Specification</th>
                  {items.map((car) => (
                    <th key={car.id} className="p-4 align-top">
                      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-3">
                        <button
                          onClick={() => removeCompare(car.id)}
                          className="absolute right-2 top-2 rounded-lg bg-white/90 p-1.5 text-slate-500 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        <img
                          src={car.primary_image || FALLBACK_CAR_IMAGE}
                          alt={car.model_name}
                          className="mb-2 h-32 w-full rounded-lg object-cover"
                        />
                        <Link to={`/cars/${car.id}`} className="text-sm font-bold text-slate-900 hover:text-blue-600">
                          {car.manufacturing_year} {car.brand_name} {car.model_name}
                        </Link>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {[
                  ['Asking Price', (c: any) => formatINR(c.asking_price)],
                  ['Est. Market Value', (c: any) => formatINR(c.price_rating?.estimated_market_price)],
                  ['Price Rating', (c: any) => c.price_rating?.rating?.replace('_', ' ') || 'N/A'],
                  ['Variant', (c: any) => c.variant_name || 'Standard'],
                  ['Fuel Type', (c: any) => c.fuel_type.toUpperCase()],
                  ['Transmission', (c: any) => c.transmission.toUpperCase()],
                  ['Kilometers', (c: any) => formatKm(c.kilometers_driven)],
                  ['City / State', (c: any) => `${c.city || ''}, ${c.registration_state || ''}`],
                ].map(([label, getter]: any) => (
                  <tr key={label}>
                    <td className="p-4 font-semibold text-slate-500">{label}</td>
                    {items.map((car) => (
                      <td key={car.id} className="p-4 font-bold text-slate-900">
                        {getter(car)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
