import React from 'react';
import {
  LayoutDashboard,
  ScanLine,
  CloudSun,
  History,
  Activity,
  Server,
  BookOpen,
  Sprout,
  ShieldCheck,
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { getExecutionModeDetails } from '../../services/api';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard Overview', icon: LayoutDashboard, badge: null },
  { id: 'analyze', label: 'Leaf Diagnosis & Spray', icon: ScanLine, badge: 'Core' },
  { id: 'weather', label: 'Weather Decision Center', icon: CloudSun, badge: null },
  { id: 'history', label: 'Analysis History', icon: History, badge: null },
  { id: 'monitoring', label: 'MLOps Monitoring', icon: Activity, badge: 'OPS' },
  { id: 'colab', label: 'Colab Backend Hub', icon: Server, badge: 'API' },
  { id: 'knowledge', label: 'Agronomic Guide & AI', icon: BookOpen, badge: null },
];

export default function Sidebar({ activeTab, setActiveTab, backendMode, historyCount = 0 }) {
  const execution = getExecutionModeDetails(backendMode);

  return (
    <aside className="w-64 bg-emerald-950 text-slate-100 flex flex-col flex-shrink-0 min-h-screen border-r border-emerald-900/60 shadow-xl transition-all select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-emerald-800/50">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 ring-2 ring-emerald-300/30">
            <Sprout className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-1.5">
              <span className="font-extrabold text-lg tracking-tight text-white">IntelliSpray</span>
              <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-emerald-700/80 text-emerald-200 border border-emerald-500/30">AI</span>
            </div>
            <p className="text-[11px] text-emerald-300/80 font-medium leading-none mt-0.5">Crop Pathology & Decision Support</p>
          </div>
        </div>
      </div>

      {/* Model Spec Badge */}
      <div className="mx-4 mt-4 p-3 rounded-lg bg-emerald-900/40 border border-emerald-700/30">
        <div className="flex items-center justify-between text-xs">
          <span className="text-emerald-300 font-medium flex items-center">
            <ShieldCheck className="w-3.5 h-3.5 mr-1 text-emerald-400" />
            {execution.isLive ? 'PyTorch MobileNetV2' : 'Calibrated Demo'}
          </span>
          <span className="text-[10px] bg-emerald-950 px-2 py-0.5 rounded text-emerald-300 border border-emerald-700/50 font-mono">
            3-Class
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-300/70">
          <span>Engine Status:</span>
          <span className={`font-semibold flex items-center ${execution.isLive ? 'text-emerald-400' : 'text-amber-300'}`}>
            <span className={`w-1.5 h-1.5 rounded-full mr-1.5 animate-pulse ${execution.isLive ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
            {execution.label}
          </span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-emerald-400/60">
          Main Workflows
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all group ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/40 font-semibold'
                  : 'text-emerald-100/80 hover:bg-emerald-900/60 hover:text-white'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Icon className={`w-4 h-4 transition-transform group-hover:scale-110 ${isActive ? 'text-white' : 'text-emerald-400'}`} />
                <span>{item.label}</span>
              </div>
              <div className="flex items-center space-x-1.5">
                {item.badge && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                    isActive
                      ? 'bg-emerald-700/90 text-emerald-100'
                      : 'bg-emerald-900/80 text-emerald-300 border border-emerald-700/40'
                  }`}>
                    {item.badge}
                  </span>
                )}
                {item.id === 'history' && historyCount > 0 && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-500/30">
                    {historyCount}
                  </span>
                )}
                {isActive && <ChevronRight className="w-3.5 h-3.5 text-emerald-200" />}
              </div>
            </button>
          );
        })}
      </nav>

      {/* Target Crops & Pathogens Footer */}
      <div className="p-4 border-t border-emerald-800/50 bg-emerald-950/70 text-xs text-slate-300/80">
        <div className="font-semibold text-emerald-200 mb-1 flex items-center">
          <span className="w-2 h-2 rounded-full bg-emerald-400 mr-2"></span>
          Diagnostic Scope
        </div>
        <p className="text-[11px] text-emerald-300/70 leading-relaxed">
          Tomato (<em className="italic">Solanum lycopersicum</em>): Early Blight, Late Blight, and Healthy Foliage.
        </p>
        <div className="mt-3 pt-2 border-t border-emerald-900 flex justify-between text-[10px] text-emerald-400/60 font-mono">
          <span>Weights: {execution.modelPath ? execution.modelPath.split('/').pop() : 'none (simulation)'}</span>
        </div>
      </div>
    </aside>
  );
}
