import React from 'react';
import {
  CheckCircle,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Wind,
  CloudRain,
  Thermometer,
  ShieldCheck,
  ArrowRight,
  Info,
  Clock,
  ShieldAlert
} from 'lucide-react';
import { evaluateSprayDecision } from '../../utils/sprayDecision';

export default function SprayRecommendationCard({ disease, confidence, weather }) {
  if (!disease) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center text-slate-400">
        <ShieldCheck className="w-8 h-8 mx-auto mb-2 text-slate-300" />
        <p className="text-xs font-medium">Awaiting image analysis. Weather values alone cannot establish spray safety.</p>
      </div>
    );
  }

  const decision = evaluateSprayDecision({
    disease,
    confidence,
    temperature: weather.temperature,
    humidity: weather.humidity,
    windSpeed: weather.windSpeed,
    rainfall: weather.rainfall
  });

  const getStatusDisplay = () => {
    switch (decision.status) {
      case 'SAFE':
        return {
          icon: CheckCircle,
          headerBg: 'bg-emerald-600 text-white',
          badgeBg: 'bg-emerald-100 text-emerald-900 border-emerald-300',
          badgeText: decision.badgeText || 'WEATHER CONDITIONS FAVORABLE',
          borderColor: 'border-emerald-200'
        };
      case 'VERIFICATION_NEEDED':
      case 'REVIEW_REQUIRED':
        return {
          icon: AlertTriangle,
          headerBg: 'bg-amber-600 text-white',
          badgeBg: 'bg-amber-100 text-amber-950 border-amber-300',
          badgeText: decision.badgeText || 'WEATHER FAVORABLE — VERIFICATION REQUIRED',
          borderColor: 'border-amber-300'
        };
      case 'CAUTION':
        return {
          icon: AlertTriangle,
          headerBg: 'bg-amber-600 text-white',
          badgeBg: 'bg-amber-100 text-amber-900 border-amber-300',
          badgeText: decision.badgeText || 'CAUTION / MARGINAL CONDITIONS',
          borderColor: 'border-amber-200'
        };
      case 'DO_NOT_SPRAY':
        return {
          icon: XCircle,
          headerBg: 'bg-red-600 text-white',
          badgeBg: 'bg-red-100 text-red-900 border-red-300',
          badgeText: decision.badgeText || 'DO NOT SPRAY / WEATHER HAZARD',
          borderColor: 'border-red-200'
        };
      case 'NOT_RECOMMENDED':
      default:
        return {
          icon: ShieldCheck,
          headerBg: 'bg-slate-700 text-white',
          badgeBg: 'bg-slate-100 text-slate-800 border-slate-300',
          badgeText: decision.badgeText || 'SPRAYING NOT REQUIRED',
          borderColor: 'border-slate-200'
        };
    }
  };

  const statusInfo = getStatusDisplay();
  const StatusIcon = statusInfo.icon;

  return (
    <div className={`bg-white rounded-2xl border ${statusInfo.borderColor} overflow-hidden shadow-xs flex flex-col justify-between`}>
      {/* Banner */}
      <div className={`px-5 py-3.5 ${statusInfo.headerBg} flex items-center justify-between`}>
        <div className="flex items-center space-x-2.5">
          <StatusIcon className="w-5 h-5 flex-shrink-0" />
          <span className="font-extrabold text-sm tracking-wide">
            {statusInfo.badgeText}
          </span>
        </div>
        <span className="text-xs opacity-90 font-medium">
          IPM Advisory
        </span>
      </div>

      {/* Body */}
      <div className="p-5 space-y-4">
        {/* Title & Summary */}
        <div>
          <h4 className="font-bold text-slate-800 text-sm mb-1">
            {decision.title}
          </h4>
          <p className="text-xs text-slate-600 leading-relaxed">
            {decision.summary}
          </p>
        </div>

        {/* Separated Evaluation Panels: Weather Suitability vs Treatment Necessity */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/90">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              1. Weather Context
            </span>
            <div className="font-bold text-slate-800 text-xs">
              {decision.weatherSuitability || 'Evaluated against operational thresholds'}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/90">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              2. Chemical Treatment Necessity
            </span>
            <div className="font-bold text-slate-800 text-xs">
              {decision.treatmentNecessity || 'Biological disease validation'}
            </div>
          </div>
        </div>

        {/* Hazard Flags (if any) */}
        {decision.flags && decision.flags.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-red-600 flex items-center space-x-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Operational Risk Factors</span>
            </div>
            {decision.flags.map((flag, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-xl text-xs flex items-start space-x-2 border ${
                  flag.type === 'danger'
                    ? 'bg-red-50 text-red-950 border-red-200'
                    : 'bg-amber-50 text-amber-950 border-amber-200'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${
                  flag.type === 'danger' ? 'bg-red-600' : 'bg-amber-600'
                }`} />
                <div>
                  <strong className="font-semibold block">{flag.factor}</strong>
                  <span className="text-slate-600 text-[11px]">{flag.description}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Positive Environmental Factors (if any) */}
        {decision.positiveFactors && decision.positiveFactors.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Favorable Environmental Window
            </div>
            {decision.positiveFactors.map((factor, idx) => (
              <div key={idx} className="flex items-start text-xs text-slate-600 space-x-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span className="text-[11px]">{factor}</span>
              </div>
            ))}
          </div>
        )}

        {/* Healthy Foliage Justifications */}
        {decision.reasons && (
          <div className="space-y-1.5 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/80">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              Biological Protection Rationale
            </div>
            {decision.reasons.map((r, i) => (
              <div key={i} className="flex items-start text-xs text-slate-700 space-x-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 flex-shrink-0" />
                <span className="text-[11px]">{r}</span>
              </div>
            ))}
          </div>
        )}

        {/* Recommended Action Box */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
            Actionable Field Protocol
          </div>
          <p className="text-xs font-medium text-slate-800 leading-relaxed">
            {decision.recommendedAction}
          </p>
        </div>

        {/* Explicit Meteorological Provenance Notice */}
        <div className="p-2.5 rounded-xl bg-slate-100/80 border border-slate-200 text-[11px] text-slate-500 flex items-start space-x-2">
          <Info className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
          <span className="leading-snug">
            <strong>Weather source:</strong> Values are user-provided, not live forecasts. Compare current field conditions with the exact product label.
          </span>
        </div>
      </div>

      {/* Compliance / IPM Notice Footer */}
      <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
        <span>Standard: FAO & University Extension IPM</span>
        <span className="italic">Field and label review</span>
      </div>
    </div>
  );
}
