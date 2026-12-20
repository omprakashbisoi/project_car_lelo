import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Car,
  CheckCircle2,
  Crosshair,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { carsApi, catalogApi, engagementApi, locationsApi } from '@/api/endpoints';
import { CarCard } from '@/components/CarCard';
import { LocationModal } from '@/components/LocationModal';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/context/AuthContext';
import type { Brand, CarModel, VehicleSummary } from '@/types/api';

export function HomePage() {
  const { user, guestLocation, setGuestLocation, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [brands, setBrands] = useState<Brand[]>([]);
  const [models, setModels] = useState<CarModel[]>([]);
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedModel, setSelectedModel] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [radiusKm, setRadiusKm] = useState('50');
  const [cityQuery, setCityQuery] = useState('');

  const [cars, setCars] = useState<VehicleSummary[]>([]);
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set());
  const [nearbyPopup, setNearbyPopup] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const activeLocation = user?.location_summary || guestLocation;

  useEffect(() => {
    catalogApi.brands().then(setBrands).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedBrand) {
      setModels([]);
      setSelectedModel('');
      return;
    }
    catalogApi.modelsByBrand(selectedBrand).then(setModels).catch(() => {});
  }, [selectedBrand]);

  const loadCars = async () => {
    setLoading(true);
    try {
      if (activeLocation?.latitude != null && activeLocation?.longitude != null) {
        const res = user
          ? await carsApi.nearby({
              lat: activeLocation.latitude,
              lon: activeLocation.longitude,
              radius_km: radiusKm,
            })
          : await carsApi.nearbyGuest({
              lat: activeLocation.latitude,
              lon: activeLocation.longitude,
              radius_km: radiusKm,
            });
        setCars(res.results);
        setNearbyPopup(res.has_nearby_cars ? null : res.popup_message);
      } else {
        const res = await carsApi.listPublic({ page_size: 8 });
        setCars(res.results);
        setNearbyPopup(null);
      }
    } catch {
      setCars([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCars();
  }, [activeLocation?.latitude, activeLocation?.longitude, radiusKm, user?.id]);

  useEffect(() => {
    if (!user) {
      setWishlistIds(new Set());
      return;
    }
    engagementApi
      .getWishlist()
      .then((items) => setWishlistIds(new Set(items.map((i) => i.vehicle))))
      .catch(() => {});
  }, [user?.id]);

  const handleHeroSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedBrand) params.set('brand', selectedBrand);
    if (selectedModel) params.set('car_model', selectedModel);
    if (selectedYear) params.set('min_year', selectedYear);
    if (cityQuery.trim()) params.set('city', cityQuery.trim());
    if (radiusKm) params.set('radius_km', radiusKm);
    navigate(`/cars?${params.toString()}`);
  };

  const handleAutoDetect = () => {
    if (!navigator.geolocation) {
      setLocationModalOpen(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const payload = { mode: 'auto' as const, latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          if (user) {
            await locationsApi.setMyLocation(payload);
            await refreshUser();
          } else {
            const loc = await locationsApi.resolveGuestLocation(payload);
            setGuestLocation(loc);
          }
        } catch {
          setLocationModalOpen(true);
        }
      },
      () => setLocationModalOpen(true),
      { timeout: 6000 }
    );
  };

  const handleToggleWishlist = async (carId: number) => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      const res = await engagementApi.toggleWishlist(carId);
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (res.wishlisted) next.add(carId);
        else next.delete(carId);
        return next;
      });
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar onOpenLocation={() => setLocationModalOpen(true)} />

      {/* Hero Section inspired by reference Image 1 */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <img
          src="https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1800&q=80"
          alt="Luxury used cars"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/70 via-slate-950/50 to-slate-950/90" />

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              Verified Sellers · Fair Price Ratings · ML-Protected Chat
            </span>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Better Car Deals, Together
            </h1>
            <p className="mt-4 text-base text-slate-200 sm:text-lg">
              Discover verified second-hand cars near your exact location, compare fair market value, and negotiate safely with sellers.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleAutoDetect}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-slate-900 shadow-sm transition hover:bg-blue-50"
              >
                <Crosshair className="h-3.5 w-3.5 text-blue-600" />
                {activeLocation?.city ? `Near ${activeLocation.city}` : 'Use My GPS Location'}
              </button>
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
              >
                <MapPin className="h-3.5 w-3.5" />
                Enter Location Manually
              </button>
            </div>
          </div>

          {/* Floating Pill Search Bar */}
          <form
            onSubmit={handleHeroSearch}
            className="mx-auto mt-10 max-w-5xl rounded-2xl bg-white p-2 shadow-2xl md:rounded-full"
          >
            <div className="grid grid-cols-1 gap-2 md:grid-cols-12 md:items-center md:gap-0">
              <div className="md:col-span-2 md:border-r md:border-slate-200 md:px-2">
                <select
                  value={selectedBrand}
                  onChange={(e) => setSelectedBrand(e.target.value)}
                  className="w-full rounded-xl bg-transparent px-3 py-2.5 text-sm font-medium text-slate-800 focus:outline-none"
                >
                  <option value="">All Brands</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 md:border-r md:border-slate-200 md:px-2">
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  disabled={!selectedBrand}
                  className="w-full rounded-xl bg-transparent px-3 py-2.5 text-sm font-medium text-slate-800 focus:outline-none disabled:text-slate-400"
                >
                  <option value="">{selectedBrand ? 'All Models' : 'Select Brand First'}</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 md:border-r md:border-slate-200 md:px-2">
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="w-full rounded-xl bg-transparent px-3 py-2.5 text-sm font-medium text-slate-800 focus:outline-none"
                >
                  <option value="">Any Year</option>
                  {[2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018].map((y) => (
                    <option key={y} value={y}>
                      {y}+
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 md:border-r md:border-slate-200 md:px-2">
                <input
                  type="text"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="City or State"
                  className="w-full rounded-xl bg-transparent px-3 py-2.5 text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 md:col-span-3 md:pl-2">
                <select
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(e.target.value)}
                  className="w-24 flex-shrink-0 whitespace-nowrap rounded-xl bg-slate-50 px-2 py-2.5 text-xs font-semibold text-slate-700 focus:outline-none md:bg-transparent"
                >
                  <option value="25">25 km</option>
                  <option value="50">50 km</option>
                  <option value="100">100 km</option>
                  <option value="500">500 km</option>
                </select>
                <button
                  type="submit"
                  className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-emerald-600 md:rounded-full"
                >
                  <Search className="h-4 w-4" />
                  Search
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* No Nearby Cars Popup Banner */}
      {nearbyPopup && (
        <div className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-amber-900 shadow-sm">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 flex-shrink-0 text-amber-600" />
              <div>
                <p className="text-sm font-bold">No Cars in Your Local Area</p>
                <p className="text-xs text-amber-800">{nearbyPopup}</p>
              </div>
            </div>
            <button onClick={() => setNearbyPopup(null)} className="rounded-lg p-1 hover:bg-amber-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Popular Brands Strip */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-slate-900">Browse by Popular Brands</h2>
          <Link to="/cars" className="text-sm font-semibold text-blue-600 hover:text-blue-700">
            View All Inventory →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {brands.map((b) => (
            <Link
              key={b.id}
              to={`/cars?brand=${b.id}`}
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 font-bold text-slate-800 shadow-sm transition hover:border-blue-300 hover:text-blue-600"
            >
              <span className="text-sm">{b.name}</span>
              <Car className="h-4 w-4 text-slate-400" />
            </Link>
          ))}
        </div>
      </section>

      {/* Latest / Nearby Vehicles */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              {activeLocation?.city ? `Recommended Near ${activeLocation.city}` : 'Featured Verified Cars'}
            </h2>
            <p className="text-sm text-slate-500">Every vehicle passes condition inspection & admin approval</p>
          </div>
          <Link
            to="/cars"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Explore All Cars
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : cars.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Car className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <h3 className="text-base font-bold text-slate-800">No Active Listings Yet</h3>
            <p className="mt-1 text-sm text-slate-500">
              Sellers can list a car, complete the condition check, and publish once approved by Admin.
            </p>
            <Link
              to={user?.role === 'seller' ? '/seller/vehicles/new' : '/register'}
              className="mt-4 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              List Your Car
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {cars.slice(0, 8).map((car) => (
              <CarCard
                key={car.id}
                car={car}
                wishlisted={wishlistIds.has(car.id)}
                onToggleWishlist={handleToggleWishlist}
              />
            ))}
          </div>
        )}
      </section>

      {/* Why Choose CarLelo */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 sm:px-6 md:grid-cols-3 lg:px-8">
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-6">
            <ShieldCheck className="mb-3 h-8 w-8 text-blue-600" />
            <h3 className="text-base font-bold text-slate-900">Condition Checked & Admin Verified</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Every listing undergoes a structured engine, exterior, tyre, and RC inspection before going live.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-6">
            <MessageSquare className="mb-3 h-8 w-8 text-emerald-600" />
            <h3 className="text-base font-bold text-slate-900">Safe ML-Guarded Negotiation</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Chat directly with sellers without exposing personal phone numbers or addresses until the deal is confirmed.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-6">
            <CheckCircle2 className="mb-3 h-8 w-8 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">Fair Market Price Ratings</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Instant Great Deal / Fair Price indicators benchmarked on model, year, and kilometers driven.
            </p>
          </div>
        </div>
      </section>

      <LocationModal open={locationModalOpen} onClose={() => setLocationModalOpen(false)} />
    </div>
  );
}
