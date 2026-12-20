import type { PriceRating } from '@/types/api';

export function formatINR(value: string | number | undefined | null): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatKm(km: number): string {
  return `${new Intl.NumberFormat('en-IN').format(km)} km`;
}

export function priceRatingBadge(rating?: PriceRating['rating']) {
  switch (rating) {
    case 'GREAT_DEAL':
      return { label: 'Great Deal', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'FAIR_PRICE':
      return { label: 'Fair Price', cls: 'bg-blue-50 text-blue-700 border-blue-200' };
    case 'ABOVE_MARKET':
      return { label: 'Above Market', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    default:
      return { label: 'Market Price', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
}

export const FALLBACK_CAR_IMAGE =
  'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=900&q=80';
