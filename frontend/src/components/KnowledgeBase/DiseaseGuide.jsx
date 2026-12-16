import React, { useState } from 'react';
import {
  BookOpen,
  Bug,
  Cpu,
  Layers,
  Flame,
  Wind,
  CloudRain,
  Thermometer,
  CheckCircle2,
  Info,
  ShieldCheck,
  Activity
} from 'lucide-react';

export default function DiseaseGuide() {
  const [activeSection, setActiveSection] = useState('pathology'); // 'pathology' | 'mobilenet' | 'gradcam' | 'weather_rules'

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-start space-x-3">
          <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-800 flex-shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Agronomic Pathology, Deep Learning & Decision Principles
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Scientific documentation covering tomato leaf diseases, PyTorch MobileNetV2 architecture, Grad-CAM attention interpretation, and IPM weather constraints.
            </p>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-slate-100">
          <button
            onClick={() => setActiveSection('pathology')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeSection === 'pathology'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Tomato Foliar Pathogens
          </button>
          <button
            onClick={() => setActiveSection('mobilenet')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeSection === 'mobilenet'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            MobileNetV2 Architecture
          </button>
          <button
            onClick={() => setActiveSection('gradcam')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeSection === 'gradcam'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Grad-CAM Interpretability
          </button>
          <button
            onClick={() => setActiveSection('weather_rules')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeSection === 'weather_rules'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Meteorological Spray Thresholds
          </button>
        </div>
      </div>

      {/* Section 1: Pathology Details */}
      {activeSection === 'pathology' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Early Blight */}
          <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                  Early Blight
                </span>
                <span className="text-[11px] font-mono text-slate-500">Fungal Pathogen</span>
              </div>
              <h3 className="font-bold text-slate-900 text-sm mb-1 italic">
                Alternaria solani
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Primary foliar fungal disease of tomato. Begins as small, brown-to-black spots on older lower leaves. As spots enlarge, they form characteristic concentric rings resembling a target board, surrounded by yellow chlorotic halos.
              </p>

              <div className="space-y-2 mb-4 text-xs text-slate-700">
                <strong className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Favorable Conditions
                </strong>
                <div className="flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  <span>Warm temperatures (24°C–29°C)</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  <span>Alternating wet and dry periods</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  <span>Heavy dews & frequent rains</span>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 text-[11px] text-amber-900 border border-amber-200">
              <strong>Cultural Management:</strong> Remove lower infected foliage, avoid overhead watering, ensure adequate plant spacing, and practice crop rotation.
            </div>
          </div>

          {/* Late Blight */}
          <div className="bg-white rounded-2xl border border-red-200 p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-red-100 text-red-900 border border-red-300">
                  Late Blight
                </span>
                <span className="text-[11px] font-mono text-slate-500">Oomycete Pathogen</span>
              </div>
              <h3 className="font-bold text-slate-900 text-sm mb-1 italic">
                Phytophthora infestans
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                One of the most devastating plant diseases globally (responsible for the Irish Potato Famine). Causes large, irregular, water-soaked dark brown to purplish lesions that expand rapidly. White cottony fungal growth often appears on the undersides of leaves during humid weather.
              </p>

              <div className="space-y-2 mb-4 text-xs text-slate-700">
                <strong className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Favorable Conditions
                </strong>
                <div className="flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                  <span>Cool to moderate temperatures (15°C–22°C)</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                  <span>Sustained high relative humidity (&gt;90%)</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                  <span>Prolonged leaf wetness (&gt;8 hours)</span>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-red-50 text-[11px] text-red-900 border border-red-200">
              <strong>Urgent Management:</strong> Fast-acting intervention before rain windows. Destroy heavily infected vines to prevent field-wide devastation and spore transmission.
            </div>
          </div>

          {/* Healthy Foliage */}
          <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                  Healthy Foliage
                </span>
                <span className="text-[11px] font-mono text-slate-500">Normal Physiology</span>
              </div>
              <h3 className="font-bold text-slate-900 text-sm mb-1 italic">
                Solanum lycopersicum
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Vigorous, uninfected tomato leaf tissue with deep emerald chlorophyll pigmentation, active photosynthetic gas exchange, intact cuticular wax layer, and regular venation. Zero chlorosis or necrotic spotting.
              </p>

              <div className="space-y-2 mb-4 text-xs text-slate-700">
                <strong className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Optimal Maintenance
                </strong>
                <div className="flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  <span>Balanced nitrogen & potassium nutrition</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  <span>Drip irrigation to keep canopy dry</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  <span>Weekly scouting for early symptom onset</span>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50 text-[11px] text-emerald-900 border border-emerald-200">
              <strong>Preservation Rule:</strong> Do not apply prophylactic chemical fungicides on verified healthy crops. Maintain sanitation and biological canopy defense.
            </div>
          </div>
        </div>
      )}

      {/* Section 2: MobileNetV2 Architecture */}
      {activeSection === 'mobilenet' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center space-x-2">
              <Cpu className="w-5 h-5 text-emerald-600" />
              <span>MobileNetV2: Efficient Deep Neural Network for Agricultural Edge Inference</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              MobileNetV2 introduces inverted residuals and linear bottlenecks, dramatically reducing parameter count and compute operations (FLOPs) while maintaining high classification accuracy on fine-grained plant disease benchmarks.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <h4 className="font-bold text-xs text-slate-800 mb-1">Depthwise Separable Convolutions</h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Splits traditional 2D convolutions into a depthwise spatial filtering step followed by a 1×1 pointwise channel combination, reducing computational cost by 8–9× compared to standard convs.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <h4 className="font-bold text-xs text-slate-800 mb-1">Inverted Residual Blocks</h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Shortcut connections connect thin bottleneck layers directly (rather than thick representation layers), conserving memory bandwidth during forward and backward passes.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <h4 className="font-bold text-xs text-slate-800 mb-1">Linear Bottlenecks</h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Non-linear activations (like ReLU6) are avoided in the narrow bottleneck layer, preventing information destruction when projecting into low-dimensional manifolds.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
            <h4 className="font-bold text-emerald-900 mb-1">Our Trained Weights: intellispray_model.pth</h4>
            <p className="text-emerald-800 leading-relaxed">
              The checkpoint is configured for three output classes: <code>Early Blight</code>, <code>Late Blight</code>, and <code>Healthy</code>. The project does not include the training images, split manifest or an independent evaluation report, so generalization and real-world accuracy have not been established.
            </p>
          </div>
        </div>
      )}

      {/* Section 3: Grad-CAM Interpretability */}
      {activeSection === 'gradcam' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center space-x-2">
              <Flame className="w-5 h-5 text-amber-500" />
              <span>Grad-CAM (Gradient-Weighted Class Activation Mapping)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Grad-CAM provides visual explanations for CNN decisions without requiring architecture modifications or retraining.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 text-slate-200 font-mono text-xs overflow-x-auto leading-relaxed border border-slate-800">
            <span className="text-emerald-400"># Mathematical Formulation of Grad-CAM:</span><br/>
            <span>1. Compute gradient of score for class c (y^c) w.r.t. feature map activation A^k of last convolutional layer:</span><br/>
            <span className="text-amber-300">   grad = ∂y^c / ∂A^k</span><br/>
            <span>2. Global-average-pool gradients to obtain neuron importance weights (α_k^c):</span><br/>
            <span className="text-amber-300">   α_k^c = (1 / Z) * Σ_i Σ_j (∂y^c / ∂A_ij^k)</span><br/>
            <span>3. Weighted combination followed by ReLU activation:</span><br/>
            <span className="text-amber-300">   L_Grad-CAM^c = ReLU( Σ_k α_k^c * A^k )</span>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2">
            <div className="font-bold text-amber-900 flex items-center space-x-1.5">
              <Info className="w-4 h-4 text-amber-600" />
              <span>Crucial Distinction: Model Attention vs. Biological Lesion Boundary</span>
            </div>
            <p className="leading-relaxed text-amber-900/90">
              Grad-CAM highlights image regions that influenced a model score. It does not prove that the model focused on valid disease signs; inspect the original image and treat the heatmap as a visual aid only.
            </p>
            <p className="leading-relaxed font-semibold text-amber-950">
              * It represents neural feature attention focus, NOT a semantic segmentation mask of lesion surface area or percentage infection.
            </p>
          </div>
        </div>
      )}

      {/* Section 4: Weather Rules & IPM */}
      {activeSection === 'weather_rules' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center space-x-2">
              <Wind className="w-5 h-5 text-sky-600" />
              <span>Weather and Product-Label Review</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              There is no single set of weather cutoffs that makes every pesticide safe to apply. Follow the exact product label and check current field conditions.
            </p>
          </div>

          <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950 space-y-2">
            <p>Check the exact registered product packet for wind, temperature, humidity, rainfast interval and application restrictions. Do not use the app’s weather sliders as a safety approval.</p>
            <p>Example: the linked PPQS label for Azoxystrobin 11.5% + Mancozeb 30% WP gives weather directions specific to that formulation. Those directions must not be applied to other products.</p>
            <a className="font-semibold underline" href="https://ppqs.gov.in/sites/default/files/azoxystrobin_11.5_mancozeb_30_wp93fcrystal_crop_protection_ltd_1-merged.pdf" target="_blank" rel="noreferrer">Open the PPQS product label</a>
          </div>
        </div>
      )}
    </div>
  );
}
