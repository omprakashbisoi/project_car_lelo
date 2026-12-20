import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Heart,
  Lock,
  MapPin,
  MessageSquare,
  ShieldCheck,
  ShoppingCart,
  Star,
  Zap,
} from 'lucide-react';
import { carsApi, chatApi, dealsApi, engagementApi } from '@/api/endpoints';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/context/AuthContext';
import type { SellerReview, VehicleDetail } from '@/types/api';
import { FALLBACK_CAR_IMAGE, formatINR, formatKm, priceRatingBadge } from '@/utils/format';

export function CarDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [car, setCar] = useState<VehicleDetail | null>(null);
  const [reviews, setReviews] = useState<SellerReview[]>([]);
  const [activeImage, setActiveImage] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Seller review form
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (!id) return;
    if (!user) {
      setAuthRequired(true);
      setLoading(false);
      return;
    }
    setAuthRequired(false);
    setLoading(true);
    carsApi
      .detail(id)
      .then((data) => {
        setCar(data);
        setActiveImage(data.images?.[0]?.image || data.primary_image || FALLBACK_CAR_IMAGE);
        return engagementApi.getSellerReviews(data.seller_info.seller_id);
      })
      .then((revRes) => setReviews(revRes.reviews))
      .catch((err: any) => {
        if (err.status === 401) setAuthRequired(true);
        else setError(err.message || 'Could not load car details.');
      })
      .finally(() => setLoading(false));
  }, [id, user?.id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="mx-auto max-w-6xl p-8">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      </div>
    );
  }

  // Unregistered guest prompt
  if (authRequired) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="mx-auto mt-16 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Lock className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Sign In to View Full Car Details</h2>
          <p className="mt-2 text-sm text-slate-600">
            Registered buyers can view full inspection reports, seller ratings, wishlist, cart, instant buy, and negotiate in chat.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/login" className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
              Sign In
            </Link>
            <Link to="/register" className="rounded-xl border border-slate-300 px-6 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (error || !car) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="mx-auto mt-16 max-w-lg rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-semibold text-rose-600">{error || 'Vehicle not found.'}</p>
          <Link to="/cars" className="mt-4 inline-block text-sm font-bold text-blue-600">
            ← Back to Cars
          </Link>
        </div>
      </div>
    );
  }

  const badge = priceRatingBadge(car.price_rating?.rating);

  const handleWishlist = async () => {
    try {
      const res = await engagementApi.toggleWishlist(car.id);
      setActionMsg(res.detail);
    } catch (err: any) {
      setActionMsg(err.message);
    }
  };

  const handleAddToCart = async () => {
    try {
      await engagementApi.addToCart(car.id);
      setActionMsg('Added to your cart.');
    } catch (err: any) {
      setActionMsg(err.message);
    }
  };

  const handleStartChat = async () => {
    try {
      const room = await chatApi.openRoom(car.id);
      navigate(`/buyer/chat?room=${room.id}`);
    } catch (err: any) {
      setActionMsg(err.message);
    }
  };

  const handleInstantBuy = async () => {
    try {
      const deal = await dealsApi.create({ vehicle_id: car.id, deal_type: 'INSTANT_BUY' });
      navigate(`/buyer/deals?deal=${deal.id}`);
    } catch (err: any) {
      setActionMsg(err.message);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const rev = await engagementApi.postSellerReview(car.seller_info.seller_id, {
        vehicle: car.id,
        rating,
        comment,
      });
      setReviews((prev) => [rev, ...prev.filter((r) => r.id !== rev.id)]);
      setComment('');
      setActionMsg('Thank you for rating this seller!');
    } catch (err: any) {
      setActionMsg(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {actionMsg && (
          <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-800">
            {actionMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Gallery + Specs + Condition Report */}
          <div className="space-y-6 lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="aspect-[16/10] overflow-hidden rounded-xl bg-slate-100">
                <img src={activeImage || FALLBACK_CAR_IMAGE} alt={car.model_name} className="h-full w-full object-cover" />
              </div>
              {car.images.length > 1 && (
                <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
                  {car.images.map((img) => (
                    <button
                      key={img.id}
                      onClick={() => setActiveImage(img.image)}
                      className={`h-16 w-24 flex-shrink-0 overflow-hidden rounded-lg border-2 ${
                        activeImage === img.image ? 'border-blue-600' : 'border-transparent'
                      }`}
                    >
                      <img src={img.image} alt={img.img_type} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Key Specifications */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-extrabold text-slate-900">Vehicle Specifications</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {[
                  ['Brand', car.brand_name],
                  ['Model', car.model_name],
                  ['Variant', car.variant_name || 'Standard'],
                  ['Mfg. Year', String(car.manufacturing_year)],
                  ['Reg. Year', String(car.registration_year)],
                  ['Fuel Type', car.fuel_type.toUpperCase()],
                  ['Transmission', car.transmission.toUpperCase()],
                  ['Kilometers', formatKm(car.kilometers_driven)],
                  ['Owners', `${car.ownership_count} Owner(s)`],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">{label}</div>
                    <div className="mt-0.5 text-sm font-bold text-slate-900">{value}</div>
                  </div>
                ))}
              </div>
              {car.description && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-bold uppercase text-slate-500">Seller Notes</h3>
                  <p className="mt-1 text-sm text-slate-700">{car.description}</p>
                </div>
              )}
            </div>

            {/* Condition Report */}
            {car.condition_report && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-emerald-600" />
                    <h2 className="text-lg font-extrabold text-slate-900">Inspection & Condition Report</h2>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">
                    Score: {car.condition_report.overall_score}/100
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ['Engine', car.condition_report.engine_condition],
                    ['Exterior', car.condition_report.exterior_condition],
                    ['Interior', car.condition_report.interior_condition],
                    ['Tyres', car.condition_report.tyre_condition],
                  ].map(([part, grade]) => (
                    <div key={part} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-center">
                      <div className="text-xs text-slate-500">{part}</div>
                      <div className="mt-1 text-sm font-bold capitalize text-slate-900">{grade}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
                  <span className="rounded-lg bg-slate-100 px-3 py-1.5">
                    Accident History: {car.condition_report.has_accident_history ? 'Yes' : 'None Reported'}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-3 py-1.5">
                    RC Verified: {car.condition_report.rc_verified ? 'Yes' : 'No'}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-3 py-1.5">
                    Insurance Valid: {car.condition_report.insurance_valid ? 'Yes' : 'No'}
                  </span>
                </div>
              </div>
            )}

            {/* Seller Reviews */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-extrabold text-slate-900">Seller Ratings & Reviews</h2>
              <form onSubmit={handleSubmitReview} className="mb-6 rounded-xl bg-slate-50 p-4">
                <div className="mb-2 flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-700">Your Rating:</span>
                  <select
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} ★
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share your experience with this seller..."
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    Submit Review
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {reviews.length === 0 ? (
                  <p className="text-sm text-slate-500">No reviews for this seller yet.</p>
                ) : (
                  reviews.map((rev) => (
                    <div key={rev.id} className="rounded-xl border border-slate-100 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-900">{rev.reviewer_username}</span>
                        <span className="flex items-center gap-1 text-xs font-bold text-amber-600">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {rev.rating}/5
                        </span>
                      </div>
                      {rev.comment && <p className="mt-1 text-sm text-slate-600">{rev.comment}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Sticky Pricing & Action Card */}
          <div className="space-y-5 lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className={`inline-block rounded-full border px-3 py-0.5 text-xs font-bold ${badge.cls}`}>
                {badge.label}
              </span>
              <h1 className="mt-3 text-2xl font-extrabold text-slate-900">
                {car.manufacturing_year} {car.brand_name} {car.model_name}
              </h1>
              <p className="text-sm text-slate-500">{car.variant_name || 'Standard Edition'}</p>

              <div className="mt-5 rounded-xl bg-slate-50 p-4">
                <div className="text-xs font-medium text-slate-500">Asking Price</div>
                <div className="text-3xl font-extrabold text-slate-900">{formatINR(car.asking_price)}</div>
                {car.price_rating?.estimated_market_price && (
                  <div className="mt-1 text-xs text-slate-600">
                    Approx. Market Value: <strong>{formatINR(car.price_rating.estimated_market_price)}</strong> (
                    {car.price_rating.difference_percent > 0 ? '+' : ''}
                    {car.price_rating.difference_percent}%)
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center gap-2 text-xs text-slate-600">
                <MapPin className="h-4 w-4 text-blue-600" />
                <span>
                  {car.location_city_only?.city || car.city}, {car.location_city_only?.state || car.registration_state}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Exact address & phone unlock automatically once Seller accepts your deal.
              </p>

              <div className="mt-6 space-y-2.5">
                <button
                  onClick={handleInstantBuy}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
                >
                  <Zap className="h-4 w-4" /> Instant Buy / Make Deal
                </button>
                <button
                  onClick={handleStartChat}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
                >
                  <MessageSquare className="h-4 w-4" /> Negotiate with Seller
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={handleWishlist}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Heart className="h-4 w-4" /> Wishlist
                  </button>
                  <button
                    onClick={handleAddToCart}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-600"
                  >
                    <ShoppingCart className="h-4 w-4" /> Add to Cart
                  </button>
                </div>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-slate-500">Seller</div>
                    <div className="text-sm font-bold text-slate-900">
                      {car.seller_info.first_name || car.seller_info.username}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {car.seller_info.average_rating ?? 'New'} ({car.seller_info.review_count})
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Identity & Email/Phone Verified
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
