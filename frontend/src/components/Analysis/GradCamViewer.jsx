import React, { useState } from 'react';
import {
  Layers,
  Columns,
  Info,
  Flame
} from 'lucide-react';

export default function GradCamViewer({
  originalImage,
  gradcamImage,
  gradcamOverlay,
  disease,
  confidence,
  isSimulation = false
}) {
  const [viewMode, setViewMode] = useState('side_by_side'); // 'side_by_side' | 'blend'
  const [blendOpacity, setBlendOpacity] = useState(65);

  // Prefer the pre-blended overlay from the backend when available
  const overlaySource = gradcamOverlay || gradcamImage;

  if (!originalImage || !gradcamImage) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 text-center text-slate-400">
        <Layers className="w-10 h-10 mx-auto mb-2 text-slate-300" />
        <p className="text-sm font-medium">Awaiting analysis to generate Grad-CAM visualization.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
      {/* Header with Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center space-x-2">
            <h3 className="font-bold text-slate-800 text-sm flex items-center space-x-1.5">
              <Flame className="w-4 h-4 text-amber-500" />
              <span>Grad-CAM Visual Attention Map</span>
            </h3>
            {isSimulation ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                Demo Simulated Map
              </span>
            ) : (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                Live PyTorch Activation
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Visualizing MobileNetV2 final convolutional layer (<code className="font-mono text-[11px] text-emerald-700">features[-1]</code>) activations
          </p>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center space-x-2 bg-slate-100 p-1 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('side_by_side')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'side_by_side'
                ? 'bg-white text-slate-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Side-by-Side</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('blend')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'blend'
                ? 'bg-white text-slate-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Overlay Blend</span>
          </button>
        </div>
      </div>

      {/* ── Main Visual Display ── */}
      {viewMode === 'side_by_side' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* ── Left panel: Original Leaf ── */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1.5 px-1">
              <span>Original Leaf Specimen</span>
              <span className="text-slate-400 font-normal">RGB Input</span>
            </div>

            {/*
              ALIGNMENT FIX
              ─────────────
              Problem: aspect-square forced a 1:1 container. The original leaf (e.g.
              1200×900 landscape) letterboxed inside it, but the 224×224 Grad-CAM
              filled the full square → different visible regions → size mismatch.

              Solution: use an INVISIBLE copy of the original as a "sizer" image.
              It sits in normal flow (w-full h-auto block) so the container grows to
              match the original's natural aspect ratio. The visible layers are then
              absolute + inset-0 + object-contain, so they both fill identical bounds.
              Both panels use the same sizer image → identical container heights.
            */}
            <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-200 relative group">
              {/* Invisible sizer — sets container to original image's natural aspect ratio */}
              <img
                src={originalImage}
                alt=""
                aria-hidden="true"
                className="w-full h-auto block invisible select-none pointer-events-none"
              />
              {/* Visible original image */}
              <img
                src={originalImage}
                alt="Original Tomato Leaf"
                className="absolute inset-0 w-full h-full object-contain"
              />
              <span className="absolute bottom-3 left-3 bg-slate-900/80 text-white text-[10px] font-mono px-2 py-0.5 rounded backdrop-blur-xs z-10">
                Specimen
              </span>
            </div>
          </div>

          {/* ── Right panel: Grad-CAM Heatmap ── */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1.5 px-1">
              <span className="flex items-center space-x-1">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                <span>Grad-CAM Attention Map</span>
              </span>
              <span className="text-emerald-700 font-mono text-[11px] font-semibold">{confidence}% Conf</span>
            </div>

            {/*
              Uses the SAME invisible sizer (original image) as the left panel,
              so both containers are always the same height regardless of viewport.
              gradcamImage and the underlay both use object-contain at absolute inset-0,
              giving identical coordinate spaces → pixel-perfect alignment.
            */}
            <div className="rounded-xl overflow-hidden bg-slate-950 border border-slate-200 relative group">
              {/* Invisible sizer — must match left panel (same src) */}
              <img
                src={originalImage}
                alt=""
                aria-hidden="true"
                className="w-full h-auto block invisible select-none pointer-events-none"
              />
              {/* Faint original underlay for anatomical context */}
              <img
                src={originalImage}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-contain opacity-35 pointer-events-none"
              />
              {/* Grad-CAM heatmap: same absolute + object-contain → aligns with underlay */}
              <img
                src={gradcamImage}
                alt="Grad-CAM Activation Map"
                className="absolute inset-0 w-full h-full object-fill z-10"
              />
              <span className="absolute bottom-3 right-3 bg-red-950/80 text-red-200 border border-red-500/40 text-[10px] font-mono px-2 py-0.5 rounded backdrop-blur-xs z-20">
                Heatmap Overlay
              </span>
            </div>
          </div>
        </div>

      ) : (
        /* ── Overlay Blend view ── */
        <div className="flex flex-col items-center">
          {/*
            Same invisible-sizer technique: original sizes the container, then both
            original and overlay are absolute + object-contain → pixel-perfect blend.
            gradcamOverlay (pre-blended by backend) is preferred; falls back to
            gradcamImage (heatmap only) when overlay is not available.
          */}
          <div className="relative max-w-md w-full rounded-xl overflow-hidden bg-slate-950 border border-slate-200">
            {/* Invisible sizer */}
            <img
              src={originalImage}
              alt=""
              aria-hidden="true"
              className="w-full h-auto block invisible select-none pointer-events-none"
            />
            {/* Original leaf — base layer */}
            <img
              src={originalImage}
              alt="Original Leaf"
              className="absolute inset-0 w-full h-full object-contain"
            />
            {/* Grad-CAM overlay — same coordinate space, variable opacity */}

            <img
              src={overlaySource}
              alt="Grad-CAM Overlay"
              style={{ opacity: blendOpacity / 100 }}
              className="absolute inset-0 w-full h-full object-fill z-10 pointer-events-none transition-opacity duration-100"
            />

            <div className="absolute top-3 left-3 bg-slate-900/80 text-white text-[11px] font-medium px-2.5 py-1 rounded-full backdrop-blur-xs z-20">
              Overlay Opacity: {blendOpacity}%
            </div>
          </div>

          {/* Opacity Slider */}
          <div className="w-full max-w-md mt-3 px-2 flex items-center space-x-3">
            <span className="text-xs text-slate-500 font-medium">Original (0%)</span>
            <input
              type="range"
              min="0"
              max="100"
              value={blendOpacity}
              onChange={(e) => setBlendOpacity(Number(e.target.value))}
              className="flex-1 accent-emerald-600 h-2 bg-slate-200 rounded-lg cursor-pointer"
            />
            <span className="text-xs text-slate-500 font-medium">Heatmap (100%)</span>
          </div>
        </div>
      )}

      {/* Jet Colormap Legend */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-600 gap-2">
        <span className="font-semibold text-slate-700">Activation Colormap (Jet Scale):</span>
        <div className="flex items-center space-x-2">
          <span className="text-[10px] text-slate-400">Low Focus</span>
          <div className="w-36 h-3 rounded-full bg-gradient-to-r from-blue-700 via-cyan-400 via-emerald-400 via-yellow-400 to-red-600 shadow-inner"></div>
          <span className="text-[10px] text-red-600 font-semibold">Peak Attention</span>
        </div>
      </div>

      {/* Critical Scientific Disclaimer */}
      <div className="mt-3.5 p-3 rounded-xl bg-slate-50 border border-slate-200/90 text-xs text-slate-600 flex items-start space-x-2.5">
        <Info className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="font-semibold text-slate-800">Interpretive Guidance:</strong>{' '}
          Grad-CAM visualizes <em>where the deep neural network focused its gradient-weighted attention</em> during inference.
          Warm hotspots (red/orange) represent the discriminative visual patterns that prompted the MobileNetV2 prediction.
          It reflects <strong>algorithmic attention</strong>, not the exact biological lesion boundary or absolute infected surface area.
        </div>
      </div>
    </div>
  );
}
