import React, { useState, useEffect } from 'react';
import {
  X,
  Server,
  Zap,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  ShieldAlert,
  Info,
  Clock,
  Cpu
} from 'lucide-react';
import { testBackendConnection, setBackendConfig, sanitizeBackendUrl, getBackendConfig } from '../../services/api';

export default function ApiConfigModal({
  isOpen,
  onClose,
  backendConfig,
  onConfigUpdated,
  onNavigateToColabTab
}) {
  const [mode, setMode] = useState(backendConfig.mode || 'DEMO');
  const [url, setUrl] = useState(backendConfig.url || '');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const isLiveMode = mode === 'COLAB' || mode === 'LOCAL';

  // Sync state whenever the modal opens or config updates
  useEffect(() => {
    if (isOpen) {
      const current = getBackendConfig();
      setUrl(current.url || backendConfig.url || '');
      setMode(current.mode || backendConfig.mode || 'DEMO');
      setTestResult(null);
    }
  }, [isOpen, backendConfig]);

  if (!isOpen) return null;

  const handleTest = async () => {
    const clean = sanitizeBackendUrl(url);
    if (!clean) {
      setTestResult({ connected: false, message: 'Please enter a valid backend URL.' });
      return;
    }

    setTesting(true);
    setTestResult(null);
    try {
      const res = await testBackendConnection(clean);
      setTestResult(res);
      if (res.connected) {
        // Automatically format the input URL with the clean one
        setUrl(res.url);
      }
    } catch (e) {
      setTestResult({ connected: false, message: e.message || 'Failed to fetch' });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    const clean = sanitizeBackendUrl(url);
    setBackendConfig(clean, mode);
    onConfigUpdated({ url: clean, mode });
    onClose();
  };

  const cleanCurrentUrl = sanitizeBackendUrl(url);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-emerald-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-lg bg-emerald-800 text-emerald-300">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">Backend & AI Engine Settings</h3>
              <p className="text-xs text-emerald-200/80">Choose a local or remote FastAPI backend</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-emerald-800/80 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Architecture Disclaimer */}
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200/80 flex items-start space-x-3 text-xs text-amber-900">
            <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong className="font-semibold block text-amber-950">Technical Architecture Note:</strong>
              Live modes send the image to the selected FastAPI backend. The Local Docker mode uses the selected Phase 4 model; Demo mode uses simulated data.
            </div>
          </div>

          {/* Mode Selector */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Select Execution Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setMode('DEMO')}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  mode === 'DEMO'
                    ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm">Demo Simulation</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-200 text-amber-900">
                    Offline
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-snug">
                  Calibrated sample data with simulated Grad-CAM. No remote connection needed.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('LOCAL')}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  mode === 'LOCAL'
                    ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm">Local Docker</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-900">
                    Local API
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-snug">
                  Uses the local containerized FastAPI model backend.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('COLAB')}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  mode === 'COLAB'
                    ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-sm">Colab Backend</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-200 text-emerald-900">
                    Live AI
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-snug">
                  Connects to remote PyTorch MobileNetV2 backend running on Colab via ngrok.
                </p>
              </button>
            </div>
          </div>

          {/* Colab URL Input (Active if Colab mode selected) */}
          <div className={`space-y-2 transition-opacity ${isLiveMode ? 'opacity-100' : 'opacity-60'}`}>
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 flex items-center">
                <span>{mode === 'LOCAL' ? 'Local FastAPI URL' : 'Google Colab Tunnel URL'}</span>
                <span className="ml-1 text-red-500">*</span>
              </label>
              {mode === 'COLAB' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateToColabTab();
                  }}
                  className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold flex items-center space-x-1"
                >
                  <span>View Colab Setup Script</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="flex space-x-2">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onBlur={() => {
                  if (url) setUrl(sanitizeBackendUrl(url));
                }}
                placeholder={mode === 'LOCAL' ? 'http://localhost:8000' : 'https://xxxx-xx-xx-xx.ngrok-free.app'}
                disabled={!isLiveMode}
                className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white font-mono placeholder:text-slate-400 disabled:bg-slate-100"
              />
              <button
                type="button"
                onClick={handleTest}
                disabled={!url || testing || !isLiveMode}
                className="px-3.5 py-2 bg-slate-800 text-white rounded-lg text-xs font-semibold hover:bg-slate-900 disabled:opacity-50 flex items-center space-x-1.5 transition-colors"
              >
                {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                <span>Test Ping</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Automatically normalizes protocol and removes trailing <code className="font-mono">/health</code></span>
              {cleanCurrentUrl && (
                <a
                  href={`${cleanCurrentUrl}/health?ngrok-skip-browser-warning=true`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-700 hover:underline flex items-center space-x-1 font-medium"
                >
                  <span>Open in browser</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              )}
            </div>

            {/* Test Connection Result Box */}
            {testResult && (
              <div className={`mt-2 p-3.5 rounded-xl text-xs space-y-2 ${
                testResult.connected
                  ? 'bg-emerald-50 text-emerald-950 border border-emerald-200'
                  : 'bg-red-50 text-red-950 border border-red-200'
              }`}>
                <div className="flex items-start space-x-2">
                  {testResult.connected ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <div className="font-bold">{testResult.message}</div>
                    {testResult.connected && (
                      <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-emerald-800 bg-white/70 p-2 rounded-lg border border-emerald-200/60 font-mono">
                        <div className="flex items-center space-x-1">
                          <Cpu className="w-3 h-3 text-emerald-600" />
                          <span>{testResult.device}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Clock className="w-3 h-3 text-emerald-600" />
                          <span>{testResult.latencyMs}ms latency</span>
                        </div>
                        <div className="col-span-2 truncate">
                          Model: {testResult.modelName}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Troubleshooting suggestions if connection failed */}
                {!testResult.connected && testResult.troubleshooting && (
                  <div className="mt-2 pt-2 border-t border-red-200/80 text-[11px] text-red-800 space-y-1">
                    <strong className="block font-semibold">Troubleshooting Steps:</strong>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {testResult.troubleshooting.map((step, idx) => (
                        <li key={idx} className="break-all">{step}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            Selected: <strong className="text-slate-700">
              {mode === 'LOCAL' ? 'Local Docker API' : mode === 'COLAB' ? 'Live Colab API' : 'Calibrated Demo Simulator'}
            </strong>
          </div>
          <div className="flex space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors"
            >
              Save Configuration
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
