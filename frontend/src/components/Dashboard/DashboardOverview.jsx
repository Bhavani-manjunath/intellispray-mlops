import React from 'react';
import {
  Scan,
  CloudSun,
  Server,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  Layers,
  ExternalLink,
  Cpu,
  Flame
} from 'lucide-react';
import StatsCards from './StatsCards';
import { getExecutionModeDetails, normalizeDiseaseLabel } from '../../services/api';

export default function DashboardOverview({
  history = [],
  setActiveTab,
  setIsApiModalOpen,
  backendConfig,
  onLoadHistoryItem
}) {
  const execution = getExecutionModeDetails(backendConfig.mode);

  return (
    <div className="space-y-6">
      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white p-6 sm:p-8 shadow-lg border border-emerald-700/40">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-700/60 border border-emerald-500/30 text-emerald-200 text-xs font-semibold mb-3">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>IntelliSpray AI • Decision Support Platform</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
            Smart Plant Disease Detection & Spraying Advisory
          </h2>
          <p className="text-sm text-emerald-100/90 leading-relaxed mb-6 max-w-2xl">
            Uses MobileNetV2 leaf-image predictions and Grad-CAM visualizations, with field scouting and official label references to support tomato crop decisions.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setActiveTab('analyze')}
              className="px-5 py-2.5 rounded-xl bg-white text-emerald-950 font-bold text-xs sm:text-sm hover:bg-emerald-50 shadow-md transition-all flex items-center space-x-2"
            >
              <Scan className="w-4 h-4 text-emerald-700" />
              <span>Launch Leaf Diagnosis</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setIsApiModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-emerald-800/80 hover:bg-emerald-700/80 text-white font-semibold text-xs sm:text-sm border border-emerald-600/50 transition-all flex items-center space-x-2"
            >
              <Server className="w-4 h-4 text-emerald-300" />
              <span>Backend: {execution.label}</span>
            </button>
          </div>
        </div>

        {/* Decorative backdrop elements */}
        <div className="absolute -right-10 -bottom-10 w-72 h-72 rounded-full bg-emerald-600/20 blur-3xl pointer-events-none"></div>
        <div className="absolute right-10 top-6 opacity-10 pointer-events-none hidden md:block">
          <Layers className="w-64 h-64 text-white" />
        </div>
      </div>

      {/* Analysis Statistics Grid */}
      <StatsCards history={history} />

      {/* Two Column Layout: Architecture + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Project Architecture & Execution Pipeline */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-800 text-sm flex items-center space-x-2">
                <Cpu className="w-4.5 h-4.5 text-emerald-600" />
                <span>System Architecture & Operational Pipeline</span>
              </h3>
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                2-Tier Architecture
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-col justify-between">
                <div>
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs mb-2">
                    01
                  </div>
                  <h4 className="font-bold text-xs text-slate-800 mb-1">Frontend Client</h4>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    React + Vite + Tailwind edge UI with specimen preview and weather control center.
                  </p>
                </div>
                <div className="mt-2 text-[10px] text-emerald-700 font-medium">Responsive Web</div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-col justify-between">
                <div>
                  <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-xs mb-2">
                    02
                  </div>
                  <h4 className="font-bold text-xs text-slate-800 mb-1">{execution.title}</h4>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    {execution.description}
                  </p>
                </div>
                <div className="mt-2 text-[10px] text-teal-700 font-medium">{execution.engineType}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-col justify-between">
                <div>
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xs mb-2">
                    03
                  </div>
                  <h4 className="font-bold text-xs text-slate-800 mb-1">Grad-CAM + IPM</h4>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Displays model attention and records weather for product-label review.
                  </p>
                </div>
                <div className="mt-2 text-[10px] text-amber-700 font-medium">Decision Support</div>
              </div>
            </div>

            {/* Scientific Transparency Callout */}
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-950">
              <div className="font-bold flex items-center space-x-1.5 mb-1 text-emerald-900">
                <Flame className="w-4 h-4 text-amber-600" />
                <span>Explainable AI & Scientific Rigor</span>
              </div>
              <p className="leading-relaxed text-emerald-800/90">
                Grad-CAM maps <em>model attention focus</em> on convolutional layers, enabling agronomists to verify that the classification is rooted in legitimate pathogen symptoms rather than background artifacts. The spraying engine adheres strictly to meteorologic spray windows without inventing arbitrary chemical dosages.
              </p>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Model Weights:{' '}
              <code className="font-mono text-slate-700">
                {execution.modelPath || 'Not loaded (demo simulation)'}
              </code>
            </span>
            <button
              onClick={() => execution.label === 'Live Colab' ? setActiveTab('colab') : setIsApiModalOpen(true)}
              className="text-emerald-700 hover:text-emerald-800 font-semibold flex items-center space-x-1"
            >
              <span>{execution.label === 'Live Colab' ? 'View Colab Server Code' : 'Configure Backend Mode'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Quick Action Hub & Diagnostic Target */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-slate-800 text-sm mb-3">
              Diagnostic Class Spectrum
            </h3>
            <div className="space-y-3">
              <div className="p-3 rounded-xl border border-slate-200/90 bg-emerald-50/50">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-900 mb-1">
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    <span>Healthy Foliage</span>
                  </span>
                  <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                    Normal
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Uninfected tomato leaf blade. Spraying fungicide is flagged as not recommended.
                </p>
              </div>

              <div className="p-3 rounded-xl border border-slate-200/90 bg-amber-50/50">
                <div className="flex items-center justify-between text-xs font-bold text-amber-900 mb-1">
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    <span>Early Blight</span>
                  </span>
                  <span className="text-[10px] font-mono bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                    Alternaria solani
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Concentric rings with chlorotic halos. Fungal treatment evaluated against wind & rain.
                </p>
              </div>

              <div className="p-3 rounded-xl border border-slate-200/90 bg-red-50/50">
                <div className="flex items-center justify-between text-xs font-bold text-red-900 mb-1">
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                    <span>Late Blight</span>
                  </span>
                  <span className="text-[10px] font-mono bg-red-100 text-red-800 px-1.5 py-0.5 rounded">
                    Phytophthora infestans
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Water-soaked necrotic lesions. Highly urgent protective intervention window check.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100">
            <button
              onClick={() => setActiveTab('analyze')}
              className="w-full py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors shadow-xs flex items-center justify-center space-x-1.5"
            >
              <span>Test Leaf Diagnostics Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Recent Analyses Log Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-slate-800 text-sm">
              Recent Specimen Analyses
            </h3>
            <p className="text-xs text-slate-500">Audit trail of recent plant pathology classifications</p>
          </div>
          {history.length > 0 && (
            <button
              onClick={() => setActiveTab('history')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center space-x-1"
            >
              <span>View Full History ({history.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="text-center py-8 text-slate-400 border border-dashed border-slate-200 rounded-xl">
            <Scan className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="text-xs font-medium">No analyses performed yet.</p>
            <button
              onClick={() => setActiveTab('analyze')}
              className="mt-2 text-xs text-emerald-600 font-semibold hover:underline"
            >
              Run your first leaf analysis →
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">Specimen</th>
                  <th className="py-2.5 px-3">Diagnosis</th>
                  <th className="py-2.5 px-3">Confidence</th>
                  <th className="py-2.5 px-3">Weather Condition</th>
                  <th className="py-2.5 px-3">Spray Status</th>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.slice(0, 5).map((item) => {
                  const normDisease = normalizeDiseaseLabel(item.disease);
                  return (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-3 flex items-center space-x-2.5">
                      <div className="w-9 h-9 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0">
                        <img src={item.image} alt={item.filename} className="w-full h-full object-cover" />
                      </div>
                      <span className="font-mono text-slate-700 truncate max-w-[140px]">{item.filename}</span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                        normDisease === 'Healthy'
                          ? 'bg-emerald-100 text-emerald-800'
                          : normDisease === 'Early Blight'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {normDisease}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-700 font-bold">
                      {item.confidence}%
                    </td>
                    <td className="py-3 px-3 text-slate-500 text-[11px]">
                      {item.weather.temperature}°C, {item.weather.windSpeed} km/h, {item.weather.rainfall} mm
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${item.sprayStatus === 'REVIEW_REQUIRED' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'}`}>
                        {item.sprayStatus === 'REVIEW_REQUIRED' ? 'Review field / label' : item.sprayStatus === 'NOT_RECOMMENDED' ? 'Image result only' : item.sprayStatus ? 'Legacy rule — not safety-rated' : 'Not reviewed'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-400 font-mono text-[10px]">
                      {new Date(item.timestamp).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => onLoadHistoryItem(item)}
                        className="text-emerald-700 hover:text-emerald-900 font-semibold text-xs"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );})}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
