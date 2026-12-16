import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Layers,
  Activity,
  Bug,
  Info,
  Server,
  AlertCircle,
  HelpCircle as QuestionIcon
} from 'lucide-react';
import {
  getExecutionModeDetails,
  normalizeDiseaseLabel,
  normalizeProbabilities
} from '../../services/api';

export default function DiseaseResultCard({ result, isAnalyzing }) {
  if (isAnalyzing) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col items-center justify-center text-center min-h-[340px]">
        <div className="relative mb-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center animate-pulse">
            <Activity className="w-7 h-7 animate-spin" />
          </div>
          <span className="animate-ping absolute -top-1 -right-1 flex h-3 w-3 rounded-full bg-emerald-500 opacity-75"></span>
        </div>
        <h4 className="font-bold text-slate-800 text-base mb-1">
          Analyzing Foliar Features...
        </h4>
        <p className="text-xs text-slate-500 max-w-xs mb-4">
          Extracting deep feature maps via MobileNetV2 inverted residual blocks and computing Grad-CAM gradients.
        </p>
        <div className="w-48 bg-slate-100 rounded-full h-1.5 overflow-hidden">
          <div className="bg-emerald-600 h-1.5 rounded-full animate-pulse w-3/4"></div>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col items-center justify-center text-center min-h-[340px] text-slate-400">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3 text-slate-400">
          <Layers className="w-6 h-6" />
        </div>
        <h4 className="font-semibold text-slate-700 text-sm mb-1">Diagnostic Report Pending</h4>
        <p className="text-xs text-slate-400 max-w-xs">
          Select or upload a tomato leaf specimen and click <strong>Analyze Leaf</strong> to view disease prediction and confidence.
        </p>
      </div>
    );
  }

  // 1. Normalize disease label case-insensitively ('Late blight' -> 'Late Blight')
  const rawDisease = result.rawDisease || result.disease || '';
  const disease = normalizeDiseaseLabel(rawDisease);
  const confidence = Number(result.confidence || 0);

  // 2. Normalize probabilities case-insensitively using the actual API probabilities object (values already in percentages)
  const normalizedProbabilities = normalizeProbabilities(result.probabilities, disease, confidence);

  const { is_simulation, backendInfo } = result;
  const backendMode = result.backendMode
    || (is_simulation
      ? 'DEMO'
      : backendInfo?.engine?.toLowerCase().includes('local')
        ? 'LOCAL'
        : 'LIVE');
  const execution = getExecutionModeDetails(backendMode);
  const isLowConfidence = confidence > 0 && confidence < 70;

  // Disease styling & biological metadata
  const getDiseaseMeta = (d) => {
    switch (d) {
      case 'Healthy':
        return {
          badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
          pathogen: 'Solanum lycopersicum (Healthy Foliage)',
          statusText: 'No Pathogen Detected',
          cardBorder: 'border-emerald-200',
          accent: 'emerald',
          summary: 'Leaf displays vigorous cellular structure, uniform chlorophyll distribution, and no visible fungal or bacterial lesions.',
          symptoms: ['Uniform dark green blade', 'Intact cuticle & serrations', 'Crisp pinnate venation']
        };
      case 'Early Blight':
        return {
          badgeBg: 'bg-amber-100 text-amber-900 border-amber-300',
          pathogen: 'Alternaria solani (Fungal Pathogen)',
          statusText: 'Early Blight Detected',
          cardBorder: 'border-amber-200',
          accent: 'amber',
          summary: 'Fungal leaf spot characterized by dark concentric rings forming target-like patterns surrounded by chlorotic yellow halos.',
          symptoms: ['Concentric target-spot lesions', 'Yellow chlorotic margins', 'Typically begins on older lower foliage']
        };
      case 'Late Blight':
        return {
          badgeBg: 'bg-red-100 text-red-900 border-red-300',
          pathogen: 'Phytophthora infestans (Oomycete)',
          statusText: 'Late Blight Detected',
          cardBorder: 'border-red-200',
          accent: 'red',
          summary: 'Highly destructive water-soaked necrotic lesions that spread rapidly under cool, humid conditions with pale margins.',
          symptoms: ['Water-soaked dark lesions', 'Rapid foliar collapse & dieback', 'Pale mold growth on leaflet underside']
        };
      default:
        return {
          badgeBg: 'bg-slate-100 text-slate-800 border-slate-300',
          pathogen: 'Foliar Specimen',
          statusText: 'Classified Foliar Condition',
          cardBorder: 'border-slate-200',
          accent: 'slate',
          summary: 'Foliar specimen analysis.',
          symptoms: ['Visual symptom assessment required']
        };
    }
  };

  const meta = getDiseaseMeta(disease);

  return (
    <div className={`bg-white rounded-2xl border ${meta.cardBorder} p-5 shadow-xs flex flex-col justify-between`}>
      <div>
        {/* Top Header & Simulation Notice */}
        <div className="flex items-start justify-between mb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Pathology Classification
            </div>
            <div className="flex items-center space-x-2">
              <span className={`text-base font-extrabold px-3 py-1 rounded-xl border ${meta.badgeBg}`}>
                {disease}
              </span>
              <span className="text-xl font-black text-slate-900 font-mono">
                {confidence.toFixed(1)}%
              </span>
            </div>
          </div>

          <div className="text-right">
            {is_simulation ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
                <AlertTriangle className="w-3 h-3 mr-1 text-amber-600" />
                SIMULATED DEMO
              </span>
            ) : (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                <Server className="w-3 h-3 mr-1 text-emerald-600" />
                {execution.label.toUpperCase()}
              </span>
            )}
            <div className="text-[10px] text-slate-400 mt-1">
              Confidence Score
            </div>
          </div>
        </div>

        {/* Low Confidence Warning Notice (< 70%) */}
        {isLowConfidence && (
          <div className="mb-3.5 p-3 rounded-xl bg-amber-50/90 border border-amber-300 text-amber-950 flex items-start space-x-2 text-xs">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="leading-snug">
              <strong className="font-bold text-amber-900 block">
                Low confidence — further verification needed
              </strong>
              <span className="text-[11px] text-amber-800 mt-0.5 block">
                Model confidence is {confidence.toFixed(1)}% (below 70%). Note: This is a UI caution threshold, not a validated model calibration threshold. Confirm diagnosis with an agronomist before applying chemical treatments.
              </span>
            </div>
          </div>
        )}

        {/* Pathogen & Summary */}
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 mb-4">
          <div className="text-xs font-semibold text-slate-800 flex items-center space-x-1.5 mb-1">
            <Bug className="w-3.5 h-3.5 text-slate-600" />
            <span className="font-mono text-emerald-800">{meta.pathogen}</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {meta.summary}
          </p>
        </div>

        {/* 3-Class Probability Breakdown from actual API probabilities object */}
        <div className="space-y-2 mb-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>Model Class Probabilities</span>
            <span className="text-[10px] text-slate-400 font-normal">Direct from API (Softmax %)</span>
          </div>

          {['Early Blight', 'Late Blight', 'Healthy'].map((cls) => {
            const prob = Number(normalizedProbabilities[cls] || 0);
            const isTarget = cls === disease;
            return (
              <div key={cls} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-medium ${isTarget ? 'text-slate-900 font-bold' : 'text-slate-500'}`}>
                    {cls}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-slate-700">
                    {prob.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${
                      cls === 'Healthy'
                        ? 'bg-emerald-500'
                        : cls === 'Early Blight'
                        ? 'bg-amber-500'
                        : 'bg-red-500'
                    } ${isTarget ? 'opacity-100' : 'opacity-40'}`}
                    style={{ width: `${Math.min(100, Math.max(prob, 2))}%` }}
                  ></div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Advanced Pathology Metrics (Null Handling without Fabrication) */}
        <div className="pt-3 border-t border-slate-100 mb-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Quantification & Agronomic Parameters
            </span>
            <span className="text-[10px] text-slate-400">Strict Non-Fabrication Rule</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-400 block font-medium">Manually marked damaged area</span>
              <div className="flex items-center justify-between mt-1">
                <span className="font-semibold text-slate-700 text-[11px]">
                  {result.infection_area != null ? `${result.infection_area}%` : 'Not yet available'}
                </span>
                {result.infection_area == null && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-600 font-medium">
                    Mark damaged patches
                  </span>
                )}
              </div>
              <span className="mt-1 block text-[9px] leading-tight text-slate-500">Marked patch area ÷ outlined leaf area. Based on your markings.</span>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-400 block font-medium">Severity Level</span>
              <div className="flex items-center justify-between mt-1">
                <span className="font-semibold text-slate-700 text-[11px]">
                  {result.severity || 'Not yet available'}
                </span>
                {result.severity == null && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-600 font-medium">
                    Mark patches first
                  </span>
                )}
              </div>
              <span className="mt-1 block text-[9px] leading-tight text-slate-500">Demo category from marked area; not a validated disease rating.</span>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-400 block font-medium">Disease Progression</span>
              <div className="flex items-center justify-between mt-1">
                <span className="font-semibold text-slate-700 text-[11px]">
                  {result.progression || 'Not yet available'}
                </span>
                {!result.progression && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-600 font-medium">
                    Future Enhancement
                  </span>
                )}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-400 block font-medium">Pesticide Dosage</span>
              <div className="flex items-center justify-between mt-1">
                <span className="font-semibold text-slate-700 text-[11px]">Not yet available</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-600 font-medium">
                  Future Enhancement
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Symptoms checklist */}
        <div className="pt-2 border-t border-slate-100">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
            Key Diagnostic Indicators
          </span>
          <div className="space-y-1">
            {meta.symptoms.map((symptom, i) => (
              <div key={i} className="flex items-center text-xs text-slate-600 space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                <span>{symptom}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Backend Engine Footer Info */}
      <div className="mt-4 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-mono">
        <span>Engine: {backendInfo?.engine || 'Local Web Client'}</span>
        <span>{backendInfo?.model || 'MobileNetV2'}</span>
      </div>
    </div>
  );
}
