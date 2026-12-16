// Field scouting and label arithmetic are independent of the leaf model.
export const AREA_FACTORS = { sqm: 1, acre: 4046.8564224, hectare: 10000 };
export const RATE_UNITS = {
  g_per_ha: { label: 'g per hectare', unit: 'g', basis: 'area' },
  kg_per_ha: { label: 'kg per hectare', unit: 'kg', basis: 'area' },
  ml_per_ha: { label: 'mL per hectare', unit: 'mL', basis: 'area' },
  l_per_ha: { label: 'L per hectare', unit: 'L', basis: 'area' },
  g_per_l: { label: 'g per litre of water', unit: 'g', basis: 'water' },
  ml_per_l: { label: 'mL per litre of water', unit: 'mL', basis: 'water' },
};
export const INDIA_REGIONS = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra',
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal',
];
export const emptyFieldContext = () => ({
  state: '', district: '', stage: '', area: '', areaUnit: 'acre',
  treatmentArea: '', surveyed: '', affected: '', photos: [],
});
const positive = v => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)) && Number(v) > 0;
export function toSquareMetres(value, unit) {
  return positive(value) && Object.hasOwn(AREA_FACTORS, unit) ? Number(value) * AREA_FACTORS[unit] : null;
}
export function sampledIncidence(surveyed, affected) {
  if (surveyed === '' || affected === '' || !Number.isInteger(Number(surveyed)) ||
      !Number.isInteger(Number(affected)) || Number(surveyed) <= 0 || Number(affected) < 0 || Number(affected) > Number(surveyed)) return null;
  return 100 * Number(affected) / Number(surveyed);
}
export function calculateSprayPlan({ fieldArea, treatmentArea, areaUnit, waterRate, rate, rateUnit, tankCapacity }) {
  const field = toSquareMetres(fieldArea, areaUnit), treatment = toSquareMetres(treatmentArea, areaUnit);
  if (!field || !treatment || treatment > field) return { error: 'Enter positive field and treatment areas; treatment area cannot exceed the field.' };
  if (!positive(waterRate) || !positive(rate) || !positive(tankCapacity) || !Object.hasOwn(RATE_UNITS, rateUnit))
    return { error: 'Enter a positive label rate, calibrated water rate and tank capacity.' };
  const hectares = treatment / 10000, water = hectares * Number(waterRate);
  const spec = RATE_UNITS[rateUnit];
  const product = Number(rate) * (spec.basis === 'water' ? water : hectares);
  if (![water, product].every(v => Number.isFinite(v) && v > 0)) return { error: 'These inputs exceed the supported numeric range.' };
  // Tolerance avoids an extra tank caused solely by floating-point unit conversion.
  const capacity = Number(tankCapacity), ratio = water / capacity;
  const nearest = Math.round(ratio), exact = Math.abs(ratio - nearest) < 1e-10;
  const fullTanks = exact ? nearest : Math.floor(ratio);
  const remainingWater = exact ? 0 : water - fullTanks * capacity;
  return { hectares, water, product, unit: spec.unit, fullTanks, remainingWater,
    productPerFullTank: product * Math.min(capacity, water) / water,
    remainingProduct: product * remainingWater / water };
}
export function planningBlockers({ result, field, diagnosisConfirmed, labelConfirmed, weatherConfirmed, weather }) {
  const reasons = [];
  const name = String(result?.disease || '').trim().toLowerCase().replaceAll('_', ' ');
  if (!['early blight', 'late blight'].includes(name)) reasons.push('A supported blight diagnosis is needed; a healthy or unknown prediction does not justify treatment.');
  if (result?.is_simulation !== false) reasons.push('Demo or unverified analysis: use a real model result before preparing a treatment plan.');
  const confidence = Number(result?.confidence);
  if (result?.confidence == null || !Number.isFinite(confidence) || confidence <= 0 || confidence > 100) reasons.push('Valid prediction confidence is missing.');
  if (!INDIA_REGIONS.includes(field?.state) || !String(field?.district || '').trim() || !field?.stage) reasons.push('Enter your state, district and crop stage.');
  const fieldArea = toSquareMetres(field?.area, field?.areaUnit);
  const treatmentArea = toSquareMetres(field?.treatmentArea, field?.areaUnit);
  if (!fieldArea || !treatmentArea || treatmentArea > fieldArea) reasons.push('Enter a valid total field area and a treatment area no larger than the field.');
  if (!diagnosisConfirmed) reasons.push('Confirm the disease and treatment need through field inspection or agricultural advice.');
  if (!labelConfirmed) reasons.push('Check the exact product packet label for tomato, disease, rate, local restrictions and harvest interval.');
  if (!weatherConfirmed) reasons.push('Confirm current field weather against the product label and sprayer instructions.');
  const keys = ['temperature', 'humidity', 'windSpeed', 'rainfall'];
  const validWeather = keys.every(k => weather?.[k] !== '' && weather?.[k] != null && Number.isFinite(Number(weather[k])));
  if (!validWeather || Number(weather?.temperature) < -50 || Number(weather?.temperature) > 60 || Number(weather?.humidity) < 0 || Number(weather?.humidity) > 100 || Number(weather?.windSpeed) < 0 || Number(weather?.windSpeed) > 300 || Number(weather?.rainfall) < 0 || Number(weather?.rainfall) > 1000)
    reasons.push('Complete valid weather inputs before planning.');
  return reasons;
}
export function fieldSnapshot(field) {
  return { ...field, photos: (field.photos || []).map(({ name }) => ({ name })) };
}
