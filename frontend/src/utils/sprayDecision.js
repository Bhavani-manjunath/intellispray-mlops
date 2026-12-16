import { normalizeDiseaseLabel } from '../services/api.js';

/**
 * Weather values are context only. This app does not have a validated,
 * product-specific weather model, so it must never label conditions safe.
 */
export const evaluateSprayDecision = ({ disease, temperature, humidity, windSpeed, rainfall }) => {
  const diagnosis = normalizeDiseaseLabel(disease);
  const weather = { temperature, humidity, windSpeed, rainfall };
  const weatherComplete = Object.values(weather).every(value =>
    value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value)));
  const weatherSuitability = weatherComplete
    ? 'Not automatically rated; compare field conditions with the exact product label.'
    : 'Weather details are incomplete.';

  if (diagnosis === 'Healthy') {
    return {
      status: 'NOT_RECOMMENDED',
      badgeColor: 'slate',
      badgeText: 'NO TREATMENT INDICATED BY THIS IMAGE',
      title: 'No disease-specific treatment indicated by this prediction',
      summary: 'A healthy leaf prediction does not prove the whole crop is disease-free. Continue field scouting and seek advice if symptoms are present.',
      weatherSuitability,
      treatmentNecessity: 'Not established from one leaf image.',
      reasons: [],
      flags: [],
      positiveFactors: [],
      recommendedAction: 'Do not select a pesticide based only on this image. Inspect the crop and consult a local agricultural adviser if symptoms are found.',
      weatherProvenance: 'Weather values are user-entered, not live forecasts.'
    };
  }

  return {
    status: 'REVIEW_REQUIRED',
    badgeColor: 'amber',
    badgeText: 'FIELD AND LABEL REVIEW REQUIRED',
    title: 'Field confirmation and product-label review required',
    summary: `${diagnosis} is a leaf-model prediction, not a confirmed field diagnosis. The entered weather values are not enough to determine whether a product is safe to apply.`,
    weatherSuitability,
    treatmentNecessity: 'Not established by the image model.',
    flags: [],
    positiveFactors: [],
    recommendedAction: 'Confirm symptoms in the crop, then check the exact registered product label, local guidance, current field conditions, protective equipment and harvest restrictions before planning an application.',
    weatherProvenance: 'Weather values are user-entered, not live forecasts.'
  };
};

export const WEATHER_PRESETS = [
  { name: 'Clear example', description: 'Example values only.', values: { temperature: 22, humidity: 62, windSpeed: 8, rainfall: 0 } },
  { name: 'High wind example', description: 'Example values only; check label.', values: { temperature: 24, humidity: 50, windSpeed: 26, rainfall: 0 } },
  { name: 'Rain example', description: 'Example values only; check label rainfastness.', values: { temperature: 19, humidity: 88, windSpeed: 12, rainfall: 8 } },
  { name: 'High temperature example', description: 'Example values only; check label.', values: { temperature: 35, humidity: 38, windSpeed: 10, rainfall: 0 } },
  { name: 'High humidity example', description: 'Example values only; not a disease forecast.', values: { temperature: 18, humidity: 92, windSpeed: 9, rainfall: 0 } }
];
