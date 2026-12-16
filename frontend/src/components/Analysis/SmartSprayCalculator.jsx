import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Calculator, ExternalLink, Leaf, ShieldCheck } from 'lucide-react';
import { INDIA_TREATMENT_REFERENCES } from '../../data/indiaTreatmentReferences';
import { calculateSprayPlan, planningBlockers } from '../../utils/fieldPlanning';

const initialChecks = { diagnosis: false, label: false, weather: false };

export default function SmartSprayCalculator({ result, field, weather }) {
  const [productId, setProductId] = useState('');
  const [waterRate, setWaterRate] = useState('');
  const [tankCapacity, setTankCapacity] = useState('');
  const [checks, setChecks] = useState(initialChecks);
  useEffect(() => { setProductId(''); setChecks(initialChecks); }, [result]);
  useEffect(() => { setChecks(current => ({ ...current, weather: false })); }, [weather?.temperature, weather?.humidity, weather?.windSpeed, weather?.rainfall]);

  const products = useMemo(() => INDIA_TREATMENT_REFERENCES.filter(item =>
    item.diseases.includes(result?.disease)), [result?.disease]);
  if (!result) return null;
  const product = products.find(item => item.id === productId);
  const blockers = planningBlockers({
    result,
    field,
    diagnosisConfirmed: checks.diagnosis,
    labelConfirmed: checks.label,
    weatherConfirmed: checks.weather,
    weather,
  });
  const water = Number(waterRate);
  const capacity = Number(tankCapacity);
  const canCalculate = product && blockers.length === 0 && waterRate !== '' && tankCapacity !== '' &&
    Number.isFinite(water) && water >= product.waterMin && water <= product.waterMax &&
    Number.isFinite(capacity) && capacity > 0;
  const low = canCalculate ? calculateSprayPlan({
    fieldArea: field.area, treatmentArea: field.treatmentArea,
    areaUnit: field.areaUnit, waterRate: water, rate: product.rateMin,
    rateUnit: product.rateUnit, tankCapacity: capacity,
  }) : null;
  const high = canCalculate ? calculateSprayPlan({
    fieldArea: field.area, treatmentArea: field.treatmentArea,
    areaUnit: field.areaUnit, waterRate: water, rate: product.rateMax,
    rateUnit: product.rateUnit, tankCapacity: capacity,
  }) : null;
  const planError = low?.error || high?.error;
  const inputClass = 'mt-1 w-full border border-slate-300 rounded-lg p-2 text-sm bg-white';
  const check = (key, label) => <label key={key} className="flex items-start gap-2 text-sm text-slate-700">
    <input type="checkbox" checked={checks[key]} onChange={e => setChecks(current => ({ ...current, [key]: e.target.checked }))} className="mt-1 accent-emerald-700" />
    <span>{label}</span>
  </label>;

  return <section className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-sm space-y-4">
    <div className="flex items-center gap-2"><Calculator className="w-5 h-5 text-emerald-700" />
      <h3 className="font-bold text-slate-800">Label-Based Spray Planning</h3></div>
    <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-sm text-emerald-950">
      <div className="flex items-center gap-2 font-semibold"><Leaf className="w-4 h-4" /> Leaf result: {result.disease}</div>
      <p className="mt-1">Model confidence is not field prevalence or a calibrated probability. Confirm symptoms in the crop before considering treatment.</p>
      {field?.photos?.length > 0 && <p className="mt-1">{field.photos.length} field overview photo(s) saved as context; they have not been analyzed for disease.</p>}
    </div>

    {products.length > 0 ? <label className="block text-sm font-semibold text-slate-700">Official label reference for this disease
      <select className={inputClass} value={productId} onChange={e => { setProductId(e.target.value); setChecks(current => ({ ...current, label: false })); }}>
        <option value="">Select a label reference</option>
        {products.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label> : <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">No matching label reference is loaded. The app will not suggest a pesticide for this result.</p>}

    {product && <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm space-y-2">
      <div className="font-bold text-sky-950">{product.name} · {product.formulation}</div>
      <p>Label rate: {product.rateMin.toLocaleString()}–{product.rateMax.toLocaleString()} {product.rateUnit === 'g_per_ha' ? 'g/ha' : 'mL/ha'} · Spray water: {product.waterMin.toLocaleString()}–{product.waterMax.toLocaleString()} L/ha</p>
      <p>Re-entry interval: {product.reentryHours} hours · Pre-harvest interval: {product.preHarvestDays} days · {product.maxApplications}</p>
      <p className="text-xs text-sky-900">{product.sourceNote} Exact packet label takes priority; check registration, crop, disease, local advice, PPE and all restrictions.</p>
      <p className="text-xs text-sky-900">This central label reference does not confirm local product availability. Check with your state agriculture department or KVK before use.</p>
      <a href={product.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-sky-800 underline">Open official PPQS label <ExternalLink className="w-3 h-3" /></a>
    </div>}

    <div className="grid sm:grid-cols-2 gap-3">
      <label className="text-sm font-semibold text-slate-700">Calibrated spray water (L/ha)
        <input type="number" min={product?.waterMin || 0} max={product?.waterMax || undefined} step="any" value={waterRate} onChange={e => setWaterRate(e.target.value)} placeholder={product ? `${product.waterMin}–${product.waterMax}` : 'Select label first'} className={inputClass} disabled={!product} />
      </label>
      <label className="text-sm font-semibold text-slate-700">Sprayer tank capacity (L)
        <input type="number" min="0" step="any" value={tankCapacity} onChange={e => setTankCapacity(e.target.value)} placeholder="Enter tank size" className={inputClass} />
      </label>
    </div>

    <div className="space-y-2 rounded-xl border p-3">
      <p className="text-sm font-bold text-slate-800 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-700" /> Check before calculating</p>
      {check('diagnosis', 'I inspected the crop and confirmed symptoms or consulted a local agriculture expert.')}
      {check('label', 'I checked the exact product packet label for tomato, this disease, rate, harvest interval and restrictions.')}
      {check('weather', 'I checked current local conditions and will follow the exact product label and sprayer instructions.')}
    </div>

    {blockers.length > 0 && <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-950">
      <p className="font-bold mb-1">Complete these field checks to see a calculation:</p>
      <ul className="list-disc pl-5 space-y-1">{blockers.map(reason => <li key={reason}>{reason}</li>)}</ul>
    </div>}

    {product && waterRate !== '' && Number.isFinite(water) && (water < product.waterMin || water > product.waterMax) && <p className="text-sm text-red-800">Water volume must be within this label's range of {product.waterMin}–{product.waterMax} L/ha.</p>}
    {canCalculate && !planError && <div className="rounded-xl bg-slate-50 border p-4 space-y-2" aria-live="polite">
      <h4 className="font-bold text-slate-800">For {field.treatmentArea} {field.areaUnit} selected for treatment</h4>
      <p className="text-sm">Estimated spray water: <strong>{low.water.toFixed(1)} L</strong></p>
      <p className="text-sm">Product quantity within label range: <strong>{low.product.toFixed(2)}–{high.product.toFixed(2)} {low.unit}</strong></p>
      <p className="text-sm">Tank fills: <strong>{low.fullTanks} full</strong>{low.remainingWater > 0.01 ? ` + one partial tank (${low.remainingWater.toFixed(1)} L)` : ''}</p>
      <p className="text-xs text-slate-600">Calculated from the official label range and your calibrated water volume. The label range is not a model-selected dose; never exceed the packet label.</p>
    </div>}
    {canCalculate && planError && <p className="text-sm text-red-800">{planError}</p>}
    <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
      <AlertTriangle className="w-4 h-4 shrink-0" /><p>This is a planning aid, not a diagnosis or prescription. Field photos are not currently analyzed. Do not spray based only on a leaf prediction; follow your exact registered product label and local agricultural guidance.</p>
    </div>
  </section>;
}
