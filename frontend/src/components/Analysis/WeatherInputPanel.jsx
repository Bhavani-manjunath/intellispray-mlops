import React from 'react';
import {
  CloudSun,
  Thermometer,
  Droplets,
  Wind,
  CloudRain,
  Sliders,
  RotateCcw,
  AlertTriangle,
  CheckCircle,
  HelpCircle,
  Info
} from 'lucide-react';
import { WEATHER_PRESETS } from '../../utils/sprayDecision';

export default function WeatherInputPanel({
  weather,
  onWeatherChange,
  disabled = false
}) {
  const handleChange = (field, val) => {
    onWeatherChange({
      ...weather,
      [field]: Number(val)
    });
  };

  const applyPreset = (preset) => {
    onWeatherChange({ ...preset.values });
  };

  // Status badges for quick visual feedback
  const getWindStatus = (w) => {
    return { label: 'Check product label', color: 'text-slate-700 bg-slate-100 border-slate-200' };
  };

  const getRainStatus = (r) => {
    return { label: 'Check rainfast interval', color: 'text-slate-700 bg-slate-100 border-slate-200' };
  };

  const getTempStatus = (t) => {
    return { label: 'Check product label', color: 'text-slate-700 bg-slate-100 border-slate-200' };
  };

  const windStatus = getWindStatus(weather.windSpeed);
  const rainStatus = getRainStatus(weather.rainfall);
  const tempStatus = getTempStatus(weather.temperature);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-bold text-slate-800 text-sm flex items-center space-x-1.5">
            <CloudSun className="w-4 h-4 text-emerald-600" />
            <span>Field Weather Parameters</span>
          </h3>
          <p className="text-xs text-slate-500">Record conditions to compare with the selected product label</p>
        </div>
        <button
          onClick={() => applyPreset(WEATHER_PRESETS[0])}
          disabled={disabled}
          className="text-xs text-slate-500 hover:text-emerald-700 font-medium flex items-center space-x-1 transition-colors"
          title="Reset to example values"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>
      </div>

      {/* Provenance Notice */}
      <div className="mb-3.5 p-2 rounded-xl bg-slate-50 border border-slate-200/90 text-[11px] text-slate-500 flex items-center space-x-1.5">
        <Info className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
        <span>Parameters are user-provided or simulated values (not a live weather forecast).</span>
      </div>

      {/* Preset Scenario Quick-Pills */}
      <div className="mb-4">
        <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
          Weather Simulation Presets
        </label>
        <div className="flex flex-wrap gap-1.5">
          {WEATHER_PRESETS.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => applyPreset(preset)}
              disabled={disabled}
              className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-900 transition-colors font-medium text-slate-600"
              title={preset.description}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Weather Slider Inputs Grid */}
      <div className="space-y-4 flex-1">
        {/* 1. Wind Speed */}
        <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-200/80">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700">
              <Wind className="w-4 h-4 text-sky-600" />
              <span>Wind Speed</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${windStatus.color}`}>
                {windStatus.label}
              </span>
              <span className="font-mono font-bold text-xs text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                {weather.windSpeed} km/h
              </span>
            </div>
          </div>
          <input
            type="range"
            min="0"
            max="45"
            step="1"
            value={weather.windSpeed}
            onChange={(e) => handleChange('windSpeed', e.target.value)}
            disabled={disabled}
            className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
          />
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            <span>0 km/h (Calm)</span>
          <span>Use product-label limits</span>
            <span>45 km/h (Storm)</span>
          </div>
        </div>

        {/* 2. Expected Rainfall */}
        <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-200/80">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700">
              <CloudRain className="w-4 h-4 text-blue-600" />
              <span>Expected Rainfall (Next 4h)</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${rainStatus.color}`}>
                {rainStatus.label}
              </span>
              <span className="font-mono font-bold text-xs text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                {weather.rainfall} mm
              </span>
            </div>
          </div>
          <input
            type="range"
            min="0"
            max="30"
            step="0.5"
            value={weather.rainfall}
            onChange={(e) => handleChange('rainfall', e.target.value)}
            disabled={disabled}
            className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
          />
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            <span className="text-emerald-600 font-semibold">Check label rainfast interval</span>
            <span>Inputs are context only</span>
            <span>30 mm (Heavy rain)</span>
          </div>
        </div>

        {/* 3. Temperature */}
        <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-200/80">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700">
              <Thermometer className="w-4 h-4 text-amber-600" />
              <span>Air Temperature</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${tempStatus.color}`}>
                {tempStatus.label}
              </span>
              <span className="font-mono font-bold text-xs text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                {weather.temperature}°C
              </span>
            </div>
          </div>
          <input
            type="range"
            min="5"
            max="45"
            step="1"
            value={weather.temperature}
            onChange={(e) => handleChange('temperature', e.target.value)}
            disabled={disabled}
            className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
          />
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            <span>5°C</span>
            <span className="text-emerald-600 font-semibold">Use product-label limits</span>
            <span>Inputs are context only</span>
          </div>
        </div>

        {/* 4. Relative Humidity */}
        <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-200/80">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700">
              <Droplets className="w-4 h-4 text-teal-600" />
              <span>Relative Humidity</span>
            </div>
            <span className="font-mono font-bold text-xs text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
              {weather.humidity}%
            </span>
          </div>
          <input
            type="range"
            min="20"
            max="100"
            step="1"
            value={weather.humidity}
            onChange={(e) => handleChange('humidity', e.target.value)}
            disabled={disabled}
            className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
          />
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            <span>20% (Dry)</span>
            <span className="text-emerald-600 font-semibold">Check product-label limits</span>
            <span>Not a disease forecast</span>
          </div>
        </div>
      </div>
    </div>
  );
}
