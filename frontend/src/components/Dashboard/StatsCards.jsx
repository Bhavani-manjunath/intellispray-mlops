import React from 'react';
import {
  Scan,
  ShieldCheck,
  AlertTriangle,
  Flame,
  Wind,
  Droplet,
  CheckCircle2,
  XCircle,
  TrendingUp
} from 'lucide-react';
import { normalizeDiseaseLabel } from '../../services/api';

export default function StatsCards({ history = [] }) {
  const totalScans = history.length;
  const healthyCount = history.filter((h) => normalizeDiseaseLabel(h.disease) === 'Healthy').length;
  const earlyBlightCount = history.filter((h) => normalizeDiseaseLabel(h.disease) === 'Early Blight').length;
  const lateBlightCount = history.filter((h) => normalizeDiseaseLabel(h.disease) === 'Late Blight').length;

  const weatherRecordCount = history.filter((h) => h.weather).length;

  const healthyPct = totalScans > 0 ? Math.round((healthyCount / totalScans) * 100) : 0;
  const earlyPct = totalScans > 0 ? Math.round((earlyBlightCount / totalScans) * 100) : 0;
  const latePct = totalScans > 0 ? Math.round((lateBlightCount / totalScans) * 100) : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Total Analyses */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Leaf Scans</span>
          <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
            <Scan className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline space-x-2">
          <span className="text-2xl font-black text-slate-900 font-mono">{totalScans}</span>
          <span className="text-xs text-slate-400">specimens audited</span>
        </div>
        <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>MobileNetV2 Inference</span>
          <span className="text-emerald-600 font-medium font-mono">3 Classes</span>
        </div>
      </div>

      {/* 2. Healthy Foliage */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Healthy Foliage</span>
          <div className="p-2 rounded-xl bg-emerald-100/80 text-emerald-700">
            <ShieldCheck className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline space-x-2">
          <span className="text-2xl font-black text-emerald-700 font-mono">{healthyCount}</span>
          <span className="text-xs text-emerald-600/80 font-semibold">{healthyPct}% of total</span>
        </div>
        <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Image result only</span>
          <span className="text-emerald-700 font-medium">Keep scouting</span>
        </div>
      </div>

      {/* 3. Blight Incidences (Early + Late) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Blight Detected</span>
          <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline space-x-2">
          <span className="text-2xl font-black text-amber-700 font-mono">{earlyBlightCount + lateBlightCount}</span>
          <span className="text-xs text-slate-400">
            ({earlyBlightCount} Early / {lateBlightCount} Late)
          </span>
        </div>
        <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Leaf model predictions</span>
          <span className="text-amber-700 font-medium">Confirm in field</span>
        </div>
      </div>

      {/* 4. Weather Records */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Weather Records</span>
          <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
            <Wind className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline space-x-2">
          <span className="text-2xl font-black text-slate-900 font-mono">{weatherRecordCount}</span>
          <span className="text-xs text-slate-500">saved with analysis</span>
        </div>
        <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Context only</span>
          <span className="text-sky-700 font-medium">Not a safety rating</span>
        </div>
      </div>
    </div>
  );
}
