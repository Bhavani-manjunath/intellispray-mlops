import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  Image as ImageIcon,
  Trash2,
  Eye,
  Sparkles,
  Check,
  FileCheck2,
  Info
} from 'lucide-react';
import { SAMPLE_LEAVES } from '../../assets/sampleLeaves';

export default function ImageUploader({
  selectedImage,
  onImageSelected,
  leafPolygon,
  onLeafPolygonChange,
  lesionPolygons,
  onLesionPolygonsChange,
  onResetImage,
  selectedSampleId,
  isAnalyzing
}) {
  const fileInputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [outlineMode, setOutlineMode] = useState(false);
  const [markLesionMode, setMarkLesionMode] = useState(false);
  const [currentLesion, setCurrentLesion] = useState([]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file) => {
    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (JPG, PNG, WEBP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      onLeafPolygonChange([]);
      onLesionPolygonsChange([]);
      setCurrentLesion([]);
      setMarkLesionMode(false);
      setOutlineMode(false);
      onImageSelected({
        file: file,
        dataUrl: event.target.result,
        filename: file.name,
        sizeKb: Math.round(file.size / 1024),
        isSample: false,
        sampleId: null
      });
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleSelectSample = (sample) => {
    onLeafPolygonChange([]);
    onLesionPolygonsChange([]);
    setCurrentLesion([]);
    setMarkLesionMode(false);
    setOutlineMode(false);
    onImageSelected({
      file: null,
      dataUrl: sample.image,
      filename: sample.filename,
      sizeKb: 124,
      isSample: true,
      sampleId: sample.id,
      sampleData: sample
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-bold text-slate-800 text-sm flex items-center space-x-1.5">
            <ImageIcon className="w-4 h-4 text-emerald-600" />
            <span>Leaf Specimen Input</span>
          </h3>
          <p className="text-xs text-slate-500">Upload a tomato leaflet or choose a demo illustration</p>
        </div>
        {selectedImage && (
          <button
            onClick={() => { setOutlineMode(false); setMarkLesionMode(false); setCurrentLesion([]); onResetImage(); }}
            disabled={isAnalyzing}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 text-xs flex items-center space-x-1 transition-colors disabled:opacity-50"
            title="Remove specimen"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        )}
      </div>

      {/* Main Upload / Preview Area */}
      <div className="flex-1 flex flex-col justify-center">
        {!selectedImage ? (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[220px] ${
              isDragOver
                ? 'border-emerald-500 bg-emerald-50/60 scale-[0.99]'
                : 'border-slate-300 hover:border-emerald-400 hover:bg-emerald-50/20 bg-slate-50/50'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              className="hidden"
            />
            <div className="w-12 h-12 rounded-full bg-emerald-100/80 text-emerald-700 flex items-center justify-center mb-3 ring-4 ring-emerald-50">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div className="font-semibold text-slate-700 text-sm mb-1">
              Click to upload or drag & drop leaf image
            </div>
            <p className="text-xs text-slate-400 max-w-xs mb-3">
              Supports high-resolution JPG, PNG, or WEBP leaf photos taken under natural light.
            </p>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100/70 px-2.5 py-1 rounded-full">
              Target: Tomato (<em className="italic">Solanum lycopersicum</em>)
            </span>
          </div>
        ) : (
          <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-900 group">
            <div className="min-h-[260px] w-full flex flex-col items-center justify-center gap-2 p-2">
              <div className="relative inline-block max-w-full max-h-[260px]">
                <img
                  src={selectedImage.dataUrl}
                  alt="Selected tomato leaf specimen"
                  className="block max-h-[260px] max-w-full object-contain rounded-lg"
                  onClick={(event) => {
                    if (!outlineMode && !markLesionMode) return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    const x = Math.max(0, Math.min(1000, ((event.clientX - rect.left) / rect.width) * 1000));
                    const y = Math.max(0, Math.min(1000, ((event.clientY - rect.top) / rect.height) * 1000));
                    if (markLesionMode) setCurrentLesion([...currentLesion, [x, y]]);
                    else onLeafPolygonChange([...leafPolygon, [x, y]]);
                  }}
                  style={{ cursor: outlineMode || markLesionMode ? 'crosshair' : 'default' }}
                />
                <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 h-full w-full pointer-events-none">
                  {leafPolygon.length > 1 && <polyline points={leafPolygon.map(([x,y]) => `${x},${y}`).join(' ')} fill="none" stroke="#facc15" strokeWidth="5" vectorEffect="non-scaling-stroke" />}
                  {leafPolygon.map(([x,y], index) => <circle key={index} cx={x} cy={y} r="8" fill="#facc15" stroke="#111827" strokeWidth="3" vectorEffect="non-scaling-stroke" />)}
                  {leafPolygon.length >= 3 && !outlineMode && <polygon points={leafPolygon.map(([x,y]) => `${x},${y}`).join(' ')} fill="#facc15" fillOpacity="0.12" stroke="#facc15" strokeWidth="4" vectorEffect="non-scaling-stroke" />}
                  {lesionPolygons.map((patch, index) => <polygon key={`lesion-${index}`} points={patch.map(([x,y]) => `${x},${y}`).join(' ')} fill="#fb7185" fillOpacity="0.42" stroke="#e11d48" strokeWidth="3" vectorEffect="non-scaling-stroke" />)}
                  {currentLesion.length > 1 && <polyline points={currentLesion.map(([x,y]) => `${x},${y}`).join(' ')} fill="none" stroke="#fb7185" strokeWidth="5" vectorEffect="non-scaling-stroke" />}
                  {currentLesion.map(([x,y], index) => <circle key={`current-${index}`} cx={x} cy={y} r="7" fill="#fb7185" stroke="#111827" strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
                </svg>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button type="button" onClick={() => { setOutlineMode(!outlineMode); setMarkLesionMode(false); if (leafPolygon.length) onLesionPolygonsChange([]); setCurrentLesion([]); }} disabled={isAnalyzing || markLesionMode} className="rounded border border-emerald-700 px-3 py-1 text-xs text-emerald-800">
                  {outlineMode ? 'Stop outlining' : leafPolygon.length ? 'Edit leaf outline' : 'Outline this leaf'}
                </button>
                {outlineMode && <button type="button" onClick={() => setOutlineMode(false)} disabled={leafPolygon.length < 3} className="rounded bg-emerald-700 px-3 py-1 text-xs text-white disabled:opacity-40">Finish outline</button>}
                {leafPolygon.length > 0 && <button type="button" onClick={() => onLeafPolygonChange(leafPolygon.slice(0, -1))} className="rounded border px-2 py-1 text-xs">Undo point</button>}
                {leafPolygon.length > 0 && <button type="button" onClick={() => { onLeafPolygonChange([]); onLesionPolygonsChange([]); setCurrentLesion([]); setOutlineMode(true); }} className="rounded border px-2 py-1 text-xs">Clear outline</button>}
                {leafPolygon.length >= 3 && !outlineMode && <button type="button" onClick={() => setMarkLesionMode(!markLesionMode)} disabled={isAnalyzing} className="rounded border border-rose-600 px-3 py-1 text-xs text-rose-700">{markLesionMode ? 'Marking patches…' : lesionPolygons.length ? 'Add affected patches' : 'Mark affected patches'}</button>}
                {markLesionMode && <button type="button" onClick={() => { if (currentLesion.length >= 3) { onLesionPolygonsChange([...lesionPolygons, currentLesion]); setCurrentLesion([]); } }} disabled={currentLesion.length < 3} className="rounded bg-rose-600 px-3 py-1 text-xs text-white disabled:opacity-40">Finish this patch</button>}
                {markLesionMode && currentLesion.length > 0 && <button type="button" onClick={() => setCurrentLesion(currentLesion.slice(0, -1))} className="rounded border px-2 py-1 text-xs">Undo point</button>}
                {markLesionMode && <button type="button" onClick={() => { if (currentLesion.length === 0) setMarkLesionMode(false); }} disabled={currentLesion.length > 0} className="rounded border px-2 py-1 text-xs disabled:opacity-40">Done marking</button>}
                {lesionPolygons.length > 0 && <button type="button" onClick={() => { onLesionPolygonsChange([]); setCurrentLesion([]); }} className="rounded border px-2 py-1 text-xs">Clear marked patches</button>}
              </div>
              <p className="max-w-md text-center text-[11px] text-slate-300">{outlineMode ? 'Click around the outside edge of the leaf, then finish the outline.' : markLesionMode ? 'Click around one visibly damaged patch, then finish it. Repeat for each patch.' : lesionPolygons.length ? `${lesionPolygons.length} damaged patch(es) marked. The percentage uses marked area ÷ outlined leaf area.` : leafPolygon.length >= 3 ? 'Next, mark each visibly damaged patch to calculate its area.' : 'Outline the leaf, then mark its damaged patches.'}</p>
            </div>

            {/* Specimen Metadata Overlay Bar */}
            <div className="p-2.5 bg-slate-900/90 backdrop-blur-xs border-t border-slate-800 text-white flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2 truncate">
                <FileCheck2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                <span className="truncate font-mono font-medium">{selectedImage.filename}</span>
              </div>
              <div className="flex items-center space-x-2 text-[11px] text-slate-400 flex-shrink-0">
                {selectedImage.isSample && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-800/80 text-emerald-200 border border-emerald-600/40 text-[10px] font-semibold">
                    Demo Illustration
                  </span>
                )}
                <span>{selectedImage.sizeKb} KB</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick Test Sample Leaf Pills */}
      <div className="mt-4 pt-3 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
          <span className="font-semibold text-slate-700 flex items-center space-x-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Quick Test Specimens</span>
          </span>
          <span className="text-[11px] text-slate-400">Instant Demo Evaluation</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {SAMPLE_LEAVES.map((sample) => {
            const isSelected = selectedSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleSelectSample(sample)}
                disabled={isAnalyzing}
                className={`p-2 rounded-xl text-left border transition-all text-xs flex flex-col justify-between ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 hover:border-emerald-300 hover:bg-slate-50 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`w-2 h-2 rounded-full ${
                    sample.category === 'Healthy'
                      ? 'bg-emerald-500'
                      : sample.category === 'Early Blight'
                      ? 'bg-amber-500'
                      : 'bg-red-500'
                  }`} />
                  {isSelected && <Check className="w-3 h-3 text-emerald-600" />}
                </div>
                <div className="font-bold text-slate-800 text-[11px] leading-tight truncate">
                  {sample.category}
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                  {sample.id === 'healthy' ? 'Normal blade' : sample.id === 'early_blight' ? 'Target spot' : 'Water-soaked'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
