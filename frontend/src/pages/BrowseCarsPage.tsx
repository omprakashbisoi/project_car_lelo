import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Filter, MapPin, RotateCcw, Scale, Search } from 'lucide-react';
import { carsApi, catalogApi, engagementApi } from '@/api/endpoints';
import { CarCard } from '@/components/CarCard';
import { LocationModal } from '@/components/LocationModal';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/context/AuthContext';
import { useCompare } from '@/context/CompareContext';
import type { DynamicFilterOptions, VehicleSummary } from '@/types/api';

export function BrowseCarsPage() {
  const { user, guestLocation } = useAuth();
  const { items: compareItems } = useCompare();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [filterMeta, setFilterMeta] = useState<DynamicFilterOptions | null>(null);
  const [cars, setCars] = useState<VehicleSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [nearbyPopup, setNearbyPopup] = useState<string | null>(null);
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set());
  const [locModalOpen, setLocModalOpen] = useState(false);

  const brand = searchParams.get('brand') || '';
  const carModel = searchParams.get('car_model') || '';
  const variant = searchParams.get('variant') || '';
  const fuelType = searchParams.get('fuel_type') || '';
  const transmission = searchParams.get('transmission') || '';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';
  const minYear = searchParams.get('min_year') || '';
  const city = searchParams.get('city') || '';
  const search = searchParams.get('search') || '';
  const ordering = searchParams.get('ordering') || '-created_at';
  const radiusKm = searchParams.get('radius_km') || '';

  const activeLocation = user?.location_summary || guestLocation;

  // Dynamic cascading filters from backend
  useEffect(() => {
    catalogApi.filters(brand, carModel).then(setFilterMeta).catch(() => {});
  }, [brand, carModel]);

  useEffect(() => {
    if (!user) return;
    engagementApi
      .getWishlist()
      .then((res) => setWishlistIds(new Set(res.map((w) => w.vehicle))))
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    const fetchCars = async () => {
      setLoading(true);
      try {
        const params: Record<string, string | number> = {
          brand,
          car_model: carModel,
          variant,
          fuel_type: fuelType,
          transmission,
          min_price: minPrice,
          max_price: maxPrice,
          min_year: minYear,
          city,
          search,
          ordering,
        };

        if (radiusKm && activeLocation?.latitude != null && activeLocation?.longitude != null) {
          const res = user
            ? await carsApi.nearby({
                ...params,
                lat: activeLocation.latitude,
                lon: activeLocation.longitude,
                radius_km: radiusKm,
              })
            : await carsApi.nearbyGuest({
                ...params,
                lat: activeLocation.latitude,
                lon: activeLocation.longitude,
                radius_km: radiusKm,
              });
          setCars(res.results);
          setTotalCount(res.count);
          setNearbyPopup(res.has_nearby_cars ? null : res.popup_message);
        } else {
          const res = await carsApi.listPublic({ ...params, page });
          setCars(res.results);
          setTotalCount(res.count);
          setNearbyPopup(null);
        }
      } catch {
        setCars([]);
        setTotalCount(0);
      } finally {
        setLoading(false);
      }
    };
    fetchCars();
  }, [
    brand,
    carModel,
    variant,
    fuelType,
    transmission,
    minPrice,
    maxPrice,
    minYear,
    city,
    search,
    ordering,
    radiusKm,
    page,
    activeLocation?.latitude,
    activeLocation?.longitude,
  ]);

  const updateFilter = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    if (key === 'brand') {
      next.delete('car_model');
      next.delete('variant');
    }
    if (key === 'car_model') {
      next.delete('variant');
    }
    setPage(1);
    setSearchParams(next);
  };

  const clearAll = () => {
    setPage(1);
    setSearchParams({});
  };

  const handleToggleWishlist = async (carId: number) => {
    if (!user) {
      navigate('/login');
      return;
    }
    const res = await engagementApi.toggleWishlist(carId);
    setWishlistIds((prev) => {
      const next = new Set(prev);
      if (res.wishlisted) next.add(carId);
      else next.delete(carId);
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar onOpenLocation={() => setLocModalOpen(true)} />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Browse Used Cars</h1>
            <p className="text-sm text-slate-500">
              Showing {cars.length} of {totalCount} verified listings
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {compareItems.length > 0 && (
              <Link
                to="/compare"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                <Scale className="h-4 w-4" /> Compare ({compareItems.length})
              </Link>
            )}
            <select
              value={ordering}
              onChange={(e) => updateFilter('ordering', e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="-created_at">Sort: Newest First</option>
              <option value="asking_price">Price: Low to High</option>
              <option value="-asking_price">Price: High to Low</option>
              <option value="-manufacturing_year">Year: Newest</option>
              <option value="kilometers_driven">Lowest Kilometers</option>
            </select>
          </div>
        </div>

        {nearbyPopup && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertCircle className="h-5 w-5 text-amber-600" />
            <span>{nearbyPopup}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Cascading Filter Sidebar */}
          <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3 lg:self-start">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Filter className="h-4 w-4 text-blue-600" />
                Filters
              </div>
              <button
                onClick={clearAll}
                className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                <RotateCcw className="h-3 w-3" /> Clear all
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Keyword Search</label>
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => updateFilter('search', e.target.value)}
                    placeholder="Swift, Creta, Pune..."
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => updateFilter('city', e.target.value)}
                  placeholder="Enter city..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Nearby Radius</label>
                <div className="flex gap-2">
                  <select
                    value={radiusKm}
                    onChange={(e) => updateFilter('radius_km', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">All India</option>
                    <option value="25">Within 25 km</option>
                    <option value="50">Within 50 km</option>
                    <option value="100">Within 100 km</option>
                    <option value="300">Within 300 km</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setLocModalOpen(true)}
                    title="Change location"
                    className="rounded-xl border border-slate-200 px-3 text-blue-600 hover:bg-blue-50"
                  >
                    <MapPin className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Cascading Brand -> Model -> Variant */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Brand</label>
                <select
                  value={brand}
                  onChange={(e) => updateFilter('brand', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="">All Brands</option>
                  {filterMeta?.brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Model</label>
                <select
                  value={carModel}
                  disabled={!brand}
                  onChange={(e) => updateFilter('car_model', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">{brand ? 'All Models' : 'Select Brand First'}</option>
                  {filterMeta?.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              {carModel && filterMeta && filterMeta.variants.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Variant</label>
                  <select
                    value={variant}
                    onChange={(e) => updateFilter('variant', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">All Variants</option>
                    {filterMeta.variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.fuel_type})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Fuel</label>
                  <select
                    value={fuelType}
                    onChange={(e) => updateFilter('fuel_type', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">Any</option>
                    {filterMeta?.fuel_types.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Transmission</label>
                  <select
                    value={transmission}
                    onChange={(e) => updateFilter('transmission', e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">Any</option>
                    {filterMeta?.transmissions.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Min Price (₹)</label>
                  <input
                    type="number"
                    value={minPrice}
                    onChange={(e) => updateFilter('min_price', e.target.value)}
                    placeholder="200000"
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Max Price (₹)</label>
                  <input
                    type="number"
                    value={maxPrice}
                    onChange={(e) => updateFilter('max_price', e.target.value)}
                    placeholder="1500000"
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Min Year</label>
                <select
                  value={minYear}
                  onChange={(e) => updateFilter('min_year', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Any Year</option>
                  {filterMeta?.years.map((y) => (
                    <option key={y} value={y}>
                      {y} & newer
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </aside>

          {/* Results Grid */}
          <div className="lg:col-span-9">
            {loading ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-80 animate-pulse rounded-2xl bg-slate-200" />
                ))}
              </div>
            ) : cars.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
                <h3 className="text-lg font-bold text-slate-800">No Matching Cars Found</h3>
                <p className="mt-1 text-sm text-slate-500">Try clearing a few filters or expanding your search radius.</p>
                <button
                  onClick={clearAll}
                  className="mt-4 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  {cars.map((car) => (
                    <CarCard
                      key={car.id}
                      car={car}
                      wishlisted={wishlistIds.has(car.id)}
                      onToggleWishlist={handleToggleWishlist}
                    />
                  ))}
                </div>

                {!radiusKm && totalCount > 12 && (
                  <div className="mt-8 flex items-center justify-center gap-3">
                    <button
                      disabled={page === 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="text-sm font-medium text-slate-600">Page {page}</span>
                    <button
                      disabled={cars.length < 12}
                      onClick={() => setPage((p) => p + 1)}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <LocationModal open={locModalOpen} onClose={() => setLocModalOpen(false)} />
    </div>
  );
}
