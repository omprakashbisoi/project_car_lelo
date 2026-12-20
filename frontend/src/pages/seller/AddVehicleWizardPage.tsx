import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Crosshair, ImagePlus, MapPin, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { carsApi, catalogApi } from '@/api/endpoints';
import { DashboardShell } from '@/components/DashboardShell';
import { useSellerLinks } from '@/pages/seller/SellerDashboardPage';
import type { Brand, CarModel, CarVariant, VehicleImage } from '@/types/api';

type WizardStep = 1 | 2 | 3 | 4;

export function AddVehicleWizardPage() {
  const links = useSellerLinks();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');

  const [step, setStep] = useState<WizardStep>(1);
  const [vehicleId, setVehicleId] = useState<number | null>(editId ? Number(editId) : null);

  // Cascading Catalog
  const [brands, setBrands] = useState<Brand[]>([]);
  const [models, setModels] = useState<CarModel[]>([]);
  const [variants, setVariants] = useState<CarVariant[]>([]);

  const [brandId, setBrandId] = useState('');
  const [modelId, setModelId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [mfgYear, setMfgYear] = useState('2022');
  const [regYear, setRegYear] = useState('2022');
  const [askingPrice, setAskingPrice] = useState('');
  const [fuelType, setFuelType] = useState('petrol');
  const [transmission, setTransmission] = useState('manual');
  const [kmDriven, setKmDriven] = useState('25000');
  const [owners, setOwners] = useState('1');
  const [regState, setRegState] = useState('');
  const [city, setCity] = useState('');
  const [description, setDescription] = useState('');

  // Step 2: Location
  const [locMode, setLocMode] = useState<'use_my' | 'auto' | 'manual'>('manual');
  const [pin, setPin] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lon, setLon] = useState<number | null>(null);

  // Step 3: Images
  const [images, setImages] = useState<VehicleImage[]>([]);
  const [imgType, setImgType] = useState('front');
  const [isPrimary, setIsPrimary] = useState(true);

  // Step 4: Condition Check
  const [engineCond, setEngineCond] = useState<'excellent' | 'good' | 'fair' | 'poor'>('good');
  const [extCond, setExtCond] = useState<'excellent' | 'good' | 'fair' | 'poor'>('good');
  const [intCond, setIntCond] = useState<'excellent' | 'good' | 'fair' | 'poor'>('good');
  const [tyreCond, setTyreCond] = useState<'excellent' | 'good' | 'fair' | 'poor'>('good');
  const [hasAccident, setHasAccident] = useState(false);
  const [serviceHistory, setServiceHistory] = useState(true);
  const [rcVerified, setRcVerified] = useState(true);
  const [insValid, setInsValid] = useState(true);
  const [condNotes, setCondNotes] = useState('');

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    catalogApi.brands().then(setBrands).catch(() => {});
  }, []);

  useEffect(() => {
    if (!brandId) {
      setModels([]);
      return;
    }
    catalogApi.modelsByBrand(brandId).then(setModels).catch(() => {});
  }, [brandId]);

  useEffect(() => {
    if (!modelId) {
      setVariants([]);
      return;
    }
    catalogApi.variantsByModel(modelId).then(setVariants).catch(() => {});
  }, [modelId]);

  useEffect(() => {
    if (!editId) return;
    carsApi.sellerGet(editId).then((v) => {
      setVehicleId(v.id);
      setBrandId(String(v.brand));
      setModelId(String(v.car_model));
      if (v.variant) setVariantId(String(v.variant));
      setMfgYear(String(v.manufacturing_year));
      setRegYear(String(v.registration_year));
      setAskingPrice(v.asking_price);
      setFuelType(v.fuel_type);
      setTransmission(v.transmission);
      setKmDriven(String(v.kilometers_driven));
      setOwners(String(v.ownership_count));
      setRegState(v.registration_state);
      setCity(v.city);
      setDescription(v.description);
      setImages(v.images || []);
    });
  }, [editId]);

  const handleSaveStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const payload = {
        brand: Number(brandId),
        car_model: Number(modelId),
        variant: variantId ? Number(variantId) : null,
        manufacturing_year: Number(mfgYear),
        registration_year: Number(regYear),
        asking_price: askingPrice,
        fuel_type: fuelType,
        transmission,
        kilometers_driven: Number(kmDriven),
        ownership_count: Number(owners),
        registration_state: regState,
        city,
        description,
      };
      const saved = vehicleId
        ? await carsApi.sellerUpdate(vehicleId, payload)
        : await carsApi.sellerCreate(payload);
      setVehicleId(saved.id);
      setStep(2);
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) return setErr('Geolocation unavailable.');
    navigator.geolocation.getCurrentPosition((pos) => {
      setLat(pos.coords.latitude);
      setLon(pos.coords.longitude);
      setLocMode('auto');
      setMsg('GPS coordinates captured!');
    });
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleId) return;
    setErr('');
    setBusy(true);
    try {
      const payload =
        locMode === 'use_my'
          ? { use_my_location: true }
          : locMode === 'auto'
          ? { mode: 'auto', latitude: lat, longitude: lon, city, state: regState, pin, address }
          : { mode: 'manual', city, state: regState, pin, address };
      await carsApi.sellerSetLocation(vehicleId, payload);
      setStep(3);
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !vehicleId) return;
    setErr('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('img_type', imgType);
      fd.append('is_primary', String(isPrimary));
      const uploaded = await carsApi.sellerUploadImage(vehicleId, fd);
      setImages((prev) => [...prev, uploaded]);
      setIsPrimary(false);
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteImage = async (imgId: number) => {
    if (!vehicleId) return;
    await carsApi.sellerDeleteImage(vehicleId, imgId);
    setImages((prev) => prev.filter((i) => i.id !== imgId));
  };

  const handleSubmitCondition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleId) return;
    setErr('');
    setBusy(true);
    try {
      await carsApi.sellerSubmitCondition(vehicleId, {
        engine_condition: engineCond,
        exterior_condition: extCond,
        interior_condition: intCond,
        tyre_condition: tyreCond,
        has_accident_history: hasAccident,
        service_history_available: serviceHistory,
        rc_verified: rcVerified,
        insurance_valid: insValid,
        notes: condNotes,
      });
      navigate('/seller/dashboard');
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell
      title={vehicleId ? `Listing #${vehicleId}` : 'Add New Vehicle'}
      subtitle="Complete specifications, location, photos, and condition check for Admin approval"
      links={links}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Vertical Stepper matching Reference Image 5 */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3 lg:self-start">
          <div className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Step {step} of 4
          </div>
          <div className="space-y-2">
            {[
              { s: 1, title: 'Vehicle Information' },
              { s: 2, title: 'Car Location' },
              { s: 3, title: 'Upload Photos' },
              { s: 4, title: 'Condition & Submit' },
            ].map((item) => (
              <button
                key={item.s}
                type="button"
                disabled={item.s > 1 && !vehicleId}
                onClick={() => setStep(item.s as WizardStep)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                  step === item.s
                    ? 'bg-blue-50 text-blue-700'
                    : item.s < step
                    ? 'text-emerald-700 hover:bg-slate-50'
                    : 'text-slate-500 disabled:opacity-40'
                }`}
              >
                <CheckCircle2 className={`h-4 w-4 ${step === item.s ? 'text-blue-600' : item.s < step ? 'text-emerald-500' : 'text-slate-300'}`} />
                {item.title}
              </button>
            ))}
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-9">
          {msg && <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">{msg}</div>}
          {err && <div className="mb-4 rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">{err}</div>}

          {step === 1 && (
            <form onSubmit={handleSaveStep1} className="space-y-5">
              <h2 className="text-lg font-extrabold text-slate-900">Step 1: Vehicle Classification & Details</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Brand *</label>
                  <select
                    required
                    value={brandId}
                    onChange={(e) => {
                      setBrandId(e.target.value);
                      setModelId('');
                      setVariantId('');
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="">Select Brand</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Model *</label>
                  <select
                    required
                    disabled={!brandId}
                    value={modelId}
                    onChange={(e) => {
                      setModelId(e.target.value);
                      setVariantId('');
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
                  >
                    <option value="">Select Model</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Variant</label>
                  <select
                    disabled={!modelId}
                    value={variantId}
                    onChange={(e) => {
                      setVariantId(e.target.value);
                      const v = variants.find((x) => String(x.id) === e.target.value);
                      if (v) {
                        setFuelType(v.fuel_type);
                        setTransmission(v.transmission);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
                  >
                    <option value="">Optional Variant</option>
                    {variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.fuel_type}/{v.transmission})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Mfg. Year *</label>
                  <input type="number" required value={mfgYear} onChange={(e) => setMfgYear(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Reg. Year *</label>
                  <input type="number" required value={regYear} onChange={(e) => setRegYear(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Asking Price (₹) *</label>
                  <input type="number" required value={askingPrice} onChange={(e) => setAskingPrice(e.target.value)} placeholder="550000" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Kilometers *</label>
                  <input type="number" required value={kmDriven} onChange={(e) => setKmDriven(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Fuel *</label>
                  <select value={fuelType} onChange={(e) => setFuelType(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                    <option value="petrol">Petrol</option>
                    <option value="diesel">Diesel</option>
                    <option value="cng">CNG</option>
                    <option value="electric">Electric</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Transmission *</label>
                  <select value={transmission} onChange={(e) => setTransmission(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                    <option value="manual">Manual</option>
                    <option value="automatic">Automatic</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Owners</label>
                  <input type="number" min={1} value={owners} onChange={(e) => setOwners(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Reg. State *</label>
                  <input type="text" required value={regState} onChange={(e) => setRegState(e.target.value)} placeholder="Odisha" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">City *</label>
                  <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="Bhubaneswar" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">Description</label>
                  <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Well maintained, single owner..." className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
              </div>

              <button type="submit" disabled={busy} className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
                {busy ? 'Saving...' : 'Save & Continue to Location →'}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleSaveLocation} className="space-y-5">
              <h2 className="text-lg font-extrabold text-slate-900">Step 2: Vehicle Pickup Location</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setLocMode('use_my')}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold ${
                    locMode === 'use_my' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200'
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" /> Use My Profile Location
                </button>
                <button
                  type="button"
                  onClick={handleDetectGps}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold ${
                    locMode === 'auto' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" /> Auto GPS Location
                </button>
                <button
                  type="button"
                  onClick={() => setLocMode('manual')}
                  className={`rounded-xl border px-4 py-2 text-xs font-bold ${
                    locMode === 'manual' ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200'
                  }`}
                >
                  Enter Manually
                </button>
              </div>

              {locMode !== 'use_my' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                  <input type="text" value={regState} onChange={(e) => setRegState(e.target.value)} placeholder="State" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                  <input type="text" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="6-digit PIN" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                  <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street / Landmark (kept private until deal)" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
              )}

              <button type="submit" disabled={busy} className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
                {busy ? 'Saving...' : 'Save Location & Upload Photos →'}
              </button>
            </form>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h2 className="text-lg font-extrabold text-slate-900">Step 3: Upload Vehicle Photos</h2>
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6">
                <select value={imgType} onChange={(e) => setImgType(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option value="front">Front View</option>
                  <option value="back">Back View</option>
                  <option value="side">Side View</option>
                  <option value="interior">Interior</option>
                  <option value="engine">Engine</option>
                  <option value="other">Other</option>
                </select>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={isPrimary} onChange={(e) => setIsPrimary(e.target.checked)} />
                  Primary Cover
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">
                  <ImagePlus className="h-4 w-4" />
                  <Upload className="h-3.5 w-3.5" />
                  Choose Image
                  <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {images.map((img) => (
                  <div key={img.id} className="relative overflow-hidden rounded-xl border border-slate-200">
                    <img src={img.image} alt={img.img_type} className="h-28 w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleDeleteImage(img.id)}
                      className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <div className="px-2 py-1 text-[10px] font-bold uppercase text-slate-600">
                      {img.img_type} {img.is_primary ? '· Primary' : ''}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setStep(4)}
                className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
              >
                Continue to Condition Check →
              </button>
            </div>
          )}

          {step === 4 && (
            <form onSubmit={handleSubmitCondition} className="space-y-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-6 w-6 text-emerald-600" />
                <h2 className="text-lg font-extrabold text-slate-900">Step 4: Mandatory Condition Checklist</h2>
              </div>
              <p className="text-xs text-slate-500">
                Submitting this inspection report moves your car to Admin review before going live in the Buyer Showcase.
              </p>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  ['Engine', engineCond, setEngineCond],
                  ['Exterior', extCond, setExtCond],
                  ['Interior', intCond, setIntCond],
                  ['Tyres', tyreCond, setTyreCond],
                ].map(([label, val, setter]: any) => (
                  <div key={label}>
                    <label className="mb-1 block text-xs font-bold text-slate-700">{label}</label>
                    <select value={val} onChange={(e) => setter(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm capitalize">
                      <option value="excellent">Excellent</option>
                      <option value="good">Good</option>
                      <option value="fair">Fair</option>
                      <option value="poor">Poor</option>
                    </select>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs font-semibold text-slate-700 sm:grid-cols-4">
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 p-3">
                  <input type="checkbox" checked={hasAccident} onChange={(e) => setHasAccident(e.target.checked)} />
                  Accident History
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 p-3">
                  <input type="checkbox" checked={serviceHistory} onChange={(e) => setServiceHistory(e.target.checked)} />
                  Service History
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 p-3">
                  <input type="checkbox" checked={rcVerified} onChange={(e) => setRcVerified(e.target.checked)} />
                  RC Verified
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 p-3">
                  <input type="checkbox" checked={insValid} onChange={(e) => setInsValid(e.target.checked)} />
                  Insurance Valid
                </label>
              </div>

              <textarea
                rows={3}
                value={condNotes}
                onChange={(e) => setCondNotes(e.target.value)}
                placeholder="Additional inspection notes..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />

              <button type="submit" disabled={busy} className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700">
                {busy ? 'Submitting...' : 'Submit for Admin Approval'}
              </button>
            </form>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
