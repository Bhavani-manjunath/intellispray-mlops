import React from 'react';
import {
  CloudSun,
  Settings2,
  Radio,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  PlusCircle,
  HelpCircle
} from 'lucide-react';

export default function Header({
  activeTab,
  setActiveTab,
  backendConfig,
  setIsApiModalOpen,
  onResetScan
}) {
  const isLiveBackend = backendConfig.mode === 'COLAB' || backendConfig.mode === 'LOCAL';
  const backendLabel = backendConfig.mode === 'LOCAL'
    ? 'Local Docker API'
    : backendConfig.mode === 'COLAB'
      ? 'Colab Remote API'
      : 'Demo Mode (Simulation)';

  const getTabTitle = () => {
    switch (activeTab) {
      case 'dashboard': return 'Agricultural Analytics Dashboard';
      case 'analyze': return 'Plant Leaf Disease Diagnosis & Spray Advisor';
      case 'weather': return 'Meteorological Spray Decision Center';
      case 'history': return 'Crop Diagnostics Audit & History';
      case 'monitoring': return 'MLOps Monitoring & Drift';
      case 'colab': return 'Google Colab Remote PyTorch Integration';
      case 'knowledge': return 'Pathology Knowledge Base & Model Specs';
      default: return 'IntelliSpray AI';
    }
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-20 shadow-xs">
      {/* Title & Path */}
      <div className="flex items-center space-x-3">
        <div>
          <h1 className="text-base font-bold text-slate-800 leading-tight">
            {getTabTitle()}
          </h1>
          <div className="flex items-center space-x-2 text-xs text-slate-500">
            <span>Tomato Leaf Health</span>
            <span>•</span>
            <span className="text-emerald-700 font-medium">MobileNetV2 Grad-CAM</span>
            <span>•</span>
            <span>Decision Support</span>
          </div>
        </div>
      </div>

      {/* Right Controls & Status */}
      <div className="flex items-center space-x-3">
        {/* Backend Connection Indicator & Switcher Button */}
        <button
          onClick={() => setIsApiModalOpen(true)}
          className={`group flex items-center space-x-2.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all shadow-xs ${
            isLiveBackend
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
              : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
          }`}
          title="Click to configure the FastAPI backend or toggle Demo mode"
        >
          <span className="relative flex h-2 w-2">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              isLiveBackend ? 'bg-emerald-500' : 'bg-amber-500'
            }`}></span>
            <span className={`relative inline-flex rounded-full h-2 w-2 ${
              isLiveBackend ? 'bg-emerald-600' : 'bg-amber-500'
            }`}></span>
          </span>
          <span className="font-medium">
            {backendLabel}
          </span>
          <Settings2 className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-colors" />
        </button>

        {/* Quick New Scan CTA */}
        {activeTab !== 'analyze' ? (
          <button
            onClick={() => setActiveTab('analyze')}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 font-semibold text-xs shadow-xs transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>New Scan</span>
          </button>
        ) : (
          <button
            onClick={onResetScan}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-medium text-xs border border-slate-300 transition-colors"
            title="Reset current scan inputs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset Form</span>
          </button>
        )}
      </div>
    </header>
  );
}
