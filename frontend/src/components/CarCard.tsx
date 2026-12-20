import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Fuel, Gauge, Heart, MapPin, Scale, Settings2 } from 'lucide-react';
import type { VehicleSummary } from '@/types/api';
import { FALLBACK_CAR_IMAGE, formatINR, formatKm, priceRatingBadge } from '@/utils/format';
import { useCompare } from '@/context/CompareContext';

interface CarCardProps {
  car: VehicleSummary;
  wishlisted?: boolean;
  onToggleWishlist?: (carId: number) => void;
}

export function CarCard({ car, wishlisted = false, onToggleWishlist }: CarCardProps) {
  const { isCompared, toggleCompare } = useCompare();
  const compared = isCompared(car.id);
  const badge = priceRatingBadge(car.price_rating?.rating);

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <Link to={`/cars/${car.id}`}>
          <img
            src={car.primary_image || FALLBACK_CAR_IMAGE}
            alt={`${car.brand_name} ${car.model_name}`}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </Link>

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${badge.cls}`}>
            {badge.label}
          </span>
          {car.distance_km !== null && car.distance_km !== undefined && (
            <span className="flex items-center gap-1 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
              <MapPin className="h-3 w-3 text-emerald-400" />
              {car.distance_km} km
            </span>
          )}
        </div>

        <div className="absolute right-3 top-3 flex gap-1.5">
          {onToggleWishlist && (
            <button
              type="button"
              onClick={() => onToggleWishlist(car.id)}
              title="Save to Wishlist"
              className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:scale-105 ${
                wishlisted ? 'text-rose-500' : 'text-slate-600 hover:text-rose-500'
              }`}
            >
              <Heart className={`h-4 w-4 ${wishlisted ? 'fill-current' : ''}`} />
            </button>
          )}
          <button
            type="button"
            onClick={() => toggleCompare(car)}
            title={compared ? 'Remove from Compare' : 'Add to Compare (max 3)'}
            className={`flex h-8 w-8 items-center justify-center rounded-full shadow-sm transition hover:scale-105 ${
              compared ? 'bg-blue-600 text-white' : 'bg-white/95 text-slate-600 hover:text-blue-600'
            }`}
          >
            <Scale className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-start justify-between gap-2">
          <Link to={`/cars/${car.id}`} className="hover:text-blue-600">
            <h3 className="text-base font-bold text-slate-900 line-clamp-1">
              {car.manufacturing_year} {car.brand_name} {car.model_name}
            </h3>
          </Link>
        </div>
        <p className="mb-3 text-xs text-slate-500 line-clamp-1">
          {car.variant_name || 'Standard'} · {car.city || car.registration_state || 'India'}
        </p>

        <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center text-[11px] font-medium text-slate-600">
          <div className="flex flex-col items-center gap-1">
            <Gauge className="h-3.5 w-3.5 text-slate-400" />
            <span>{formatKm(car.kilometers_driven)}</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Fuel className="h-3.5 w-3.5 text-slate-400" />
            <span className="capitalize">{car.fuel_type}</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Settings2 className="h-3.5 w-3.5 text-slate-400" />
            <span className="capitalize">{car.transmission}</span>
          </div>
        </div>

        <div className="mt-auto flex items-end justify-between border-t border-slate-100 pt-3">
          <div>
            {car.price_rating?.estimated_market_price && (
              <div className="text-[11px] text-slate-400 line-through">
                Est. {formatINR(car.price_rating.estimated_market_price)}
              </div>
            )}
            <div className="text-lg font-extrabold text-slate-900">{formatINR(car.asking_price)}</div>
          </div>
          <Link
            to={`/cars/${car.id}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            View Details <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
