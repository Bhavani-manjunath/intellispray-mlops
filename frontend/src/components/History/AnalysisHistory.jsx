
import React, { useState } from 'react';
import {
  History, Trash2, Download, Eye, Calendar, Clock,
  GitCompareArrows, TrendingUp, TrendingDown,
  Minus, AlertTriangle, CheckCircle2
} from 'lucide-react';
import { getExecutionModeDetails, normalizeDiseaseLabel } from '../../services/api';

export default function AnalysisHistory({
  history = [],
  onLoadItem,
  onDeleteItem,
  onClearHistory,
  setActiveTab
}) {
  const [firstId, setFirstId] = useState('');
  const [secondId, setSecondId] = useState('');

  const exportJson = () => {
    const blob = new Blob(
      [JSON.stringify(history, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `intellispray_history_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getArea = (record) => {
    if (
      !record ||
      record.infection_area === null ||
      record.infection_area === undefined ||
      record.infection_area === ''
    ) return null;

    const value = Number(String(record.infection_area).replace('%', ''));
    return Number.isFinite(value) && value >= 0 && value <= 100
      ? value
      : null;
  };

  const validRecords = history.filter(
    record => getArea(record) !== null
  );

  const first = history.find(
    record => String(record.id) === firstId
  );

  const second = history.find(
    record => String(record.id) === secondId
  );

  const firstArea = getArea(first);
  const secondArea = getArea(second);

  const validComparison =
    first &&
    second &&
    first.id !== second.id &&
    firstArea !== null &&
    secondArea !== null &&
    !Number.isNaN(new Date(first.timestamp).getTime()) &&
    !Number.isNaN(new Date(second.timestamp).getTime()) &&
    new Date(first.timestamp).getTime() !==
      new Date(second.timestamp).getTime();

  const older = validComparison
    ? new Date(first.timestamp) < new Date(second.timestamp)
      ? first
      : second
    : null;

  const newer = validComparison
    ? older.id === first.id ? second : first
    : null;

  const olderArea = getArea(older);
  const newerArea = getArea(newer);

  const difference = validComparison
    ? newerArea - olderArea
    : null;

  const getStatus = () => {
    if (!validComparison) return null;
    if (difference > 0.01) return 'Increase';
    if (difference < -0.01) return 'Decrease';
    return 'No measurable change';
  };

  const status = getStatus();

  const formatDate = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Unknown date'
      : date.toLocaleString();
  };

  const diseaseStyle = (disease) => {
    const d = normalizeDiseaseLabel(disease);

    if (d === 'Healthy')
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';

    if (d === 'Early Blight')
      return 'bg-amber-100 text-amber-900 border-amber-200';

    if (d === 'Late Blight')
      return 'bg-red-100 text-red-900 border-red-200';

    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const sprayStyle = (status) => {
    if (status === 'REVIEW_REQUIRED')
      return 'bg-amber-100 text-amber-900';

    return 'bg-slate-100 text-slate-700';
  };

  const sprayText = (status) => {
    if (status === 'REVIEW_REQUIRED') return 'Field / label review';
    if (status === 'NOT_RECOMMENDED') return 'Image result only';
    if (['SAFE', 'VERIFICATION_NEEDED', 'CAUTION', 'DO_NOT_SPRAY'].includes(status)) return 'Legacy rule — not safety-rated';
    return 'Not reviewed';
  };

  return (
    <div className="space-y-6">

      {/* HISTORY HEADER */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <History className="w-5 h-5 text-emerald-600" />
            Plant Pathology & Spray Audit History
          </h2>

          <p className="text-xs text-slate-500 mt-1">
            Saved tomato leaf analyses, optional field-scoping details,
            weather context and model predictions
          </p>

          <span className="inline-block mt-2 text-xs font-semibold bg-slate-100 px-3 py-1 rounded-full">
            {history.length} Records
          </span>
        </div>

        {history.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={exportJson}
              className="px-4 py-2 bg-slate-100 border border-slate-300 rounded-xl text-xs font-semibold flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Export JSON
            </button>

            <button
              onClick={() => {
                if (window.confirm('Clear all analysis history?')) {
                  onClearHistory();
                  setFirstId('');
                  setSecondId('');
                }
              }}
              className="px-4 py-2 bg-red-50 text-red-700 border border-red-200 rounded-xl text-xs font-semibold flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Clear Log
            </button>
          </div>
        )}
      </div>

      {/* PROGRESSION COMPARISON */}
      <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <GitCompareArrows className="w-5 h-5 text-emerald-600" />
          <h3 className="font-bold text-slate-800">
            Disease Progression Comparison
          </h3>
        </div>

        <p className="text-xs text-slate-500">
          Compare two saved observations to examine changes in
          experimental affected-area estimates.
        </p>

        {validRecords.length < 2 ? (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
            <AlertTriangle className="w-4 h-4 inline mr-2" />
            At least two scans containing valid infection-area
            estimates are required for comparison.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="text-xs font-semibold text-slate-600">
                Select First Scan

                <select
                  value={firstId}
                  onChange={e => setFirstId(e.target.value)}
                  className="mt-2 w-full border border-slate-300 rounded-xl p-3 text-sm bg-white"
                >
                  <option value="">Choose a saved scan</option>

                  {validRecords.map(record => (
                    <option
                      key={record.id}
                      value={String(record.id)}
                    >
                      {formatDate(record.timestamp)} -{' '}
                      {normalizeDiseaseLabel(record.disease)} -{' '}
                      {getArea(record)}%
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-600">
                Select Second Scan

                <select
                  value={secondId}
                  onChange={e => setSecondId(e.target.value)}
                  className="mt-2 w-full border border-slate-300 rounded-xl p-3 text-sm bg-white"
                >
                  <option value="">Choose a saved scan</option>

                  {validRecords.map(record => (
                    <option
                      key={record.id}
                      value={String(record.id)}
                    >
                      {formatDate(record.timestamp)} -{' '}
                      {normalizeDiseaseLabel(record.disease)} -{' '}
                      {getArea(record)}%
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {firstId && secondId && firstId === secondId && (
              <p className="text-xs text-amber-700">
                Please select two different scans.
              </p>
            )}

            {firstId && secondId &&
              firstId !== secondId &&
              !validComparison && (
                <p className="text-xs text-amber-700">
                  These records cannot be compared. Check that
                  both have valid areas and different timestamps.
                </p>
              )}

            {validComparison && (
              <div className="space-y-4">

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-slate-500">
                      Earlier Observation
                    </p>

                    <p className="text-3xl font-extrabold text-slate-800 mt-2">
                      {olderArea.toFixed(2)}%
                    </p>

                    <p className="text-xs text-slate-600 mt-1">
                      {normalizeDiseaseLabel(older.disease)}
                    </p>

                    <p className="text-[11px] text-slate-400 mt-2">
                      {formatDate(older.timestamp)}
                    </p>
                  </div>

                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-emerald-800">
                      Later Observation
                    </p>

                    <p className="text-3xl font-extrabold text-emerald-900 mt-2">
                      {newerArea.toFixed(2)}%
                    </p>

                    <p className="text-xs text-slate-600 mt-1">
                      {normalizeDiseaseLabel(newer.disease)}
                    </p>

                    <p className="text-[11px] text-slate-500 mt-2">
                      {formatDate(newer.timestamp)}
                    </p>
                  </div>

                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500 font-semibold mb-3">
                    Experimental Affected-Area Comparison
                  </p>

                  <div className="space-y-3">
                    {[
                      { label: 'Earlier', value: olderArea },
                      { label: 'Later', value: newerArea }
                    ].map(item => (
                      <div key={item.label}>
                        <div className="flex justify-between text-xs mb-1">
                          <span>{item.label}</span>
                          <strong>{item.value.toFixed(2)}%</strong>
                        </div>

                        <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                          <div
                            className={`h-3 rounded-full ${
                              item.label === 'Earlier'
                                ? 'bg-slate-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{
                              width: `${item.value}%`
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={`rounded-xl border p-4 ${
                  difference > 0.01
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : difference < -0.01
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}>
                  <div className="flex items-center gap-2 font-bold text-sm">
                    {difference > 0.01 ? (
                      <TrendingUp className="w-5 h-5" />
                    ) : difference < -0.01 ? (
                      <TrendingDown className="w-5 h-5" />
                    ) : (
                      <Minus className="w-5 h-5" />
                    )}

                    {status}
                  </div>

                  <p className="text-sm mt-2">
                    Estimated affected-area change:{' '}
                    <strong>
                      {difference > 0 ? '+' : ''}
                      {difference.toFixed(2)} percentage points
                    </strong>
                  </p>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 inline mr-1" />
                  This is an experimental comparison, not
                  clinically or agriculturally validated disease
                  progression. The two scans must represent the
                  same plant under comparable imaging conditions
                  for meaningful monitoring. Different plants,
                  lighting or camera angles can change estimates.
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* SAVED SCAN RECORDS */}
      {history.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <History className="w-12 h-12 mx-auto text-slate-300 mb-3" />

          <h3 className="font-bold text-slate-700">
            No Historical Analyses Yet
          </h3>

          <p className="text-xs text-slate-500 mt-2 mb-4">
            Analyze tomato leaves to build your history.
          </p>

          <button
            onClick={() => setActiveTab('analyze')}
            className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold"
          >
            Go to Leaf Diagnosis
          </button>
        </div>
      ) : (
        <div className="space-y-3">

          <h3 className="font-bold text-slate-700 text-sm">
            Saved Analysis Records
          </h3>

          {history.map(record => {
            const disease = normalizeDiseaseLabel(record.disease);
            const area = getArea(record);
            const weather = record.weather || {};
            const execution = getExecutionModeDetails(
              record.backendMode || (record.is_simulation ? 'DEMO' : 'LIVE')
            );

            return (
              <div
                key={record.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">

                  <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border flex-shrink-0">
                    {record.image ? (
                      <img
                        src={record.image}
                        alt={record.filename || 'Leaf specimen'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                        No image
                      </div>
                    )}

                    {record.is_simulation && (
                      <span className="absolute top-0 right-0 bg-amber-500 text-white text-[8px] px-1 font-bold">
                        DEMO
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">

                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${diseaseStyle(disease)}`}>
                        {disease}
                      </span>

                      <span className="text-xs font-mono font-semibold text-slate-700">
                        {Number(record.confidence || 0).toFixed(1)}% Conf
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 truncate max-w-xs">
                      {record.filename || 'Unnamed specimen'}
                    </p>

                    <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(record.timestamp).toLocaleDateString()}
                      </span>

                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(record.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600">
                      Estimated affected area:{' '}
                      <strong>
                        {area !== null ? `${area.toFixed(2)}%` : 'Unavailable'}
                      </strong>
                    </p>

                    <p className="text-xs text-slate-600">
                      Severity:{' '}
                      <strong>{record.severity || 'Unavailable'}</strong>
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-600 flex flex-wrap gap-3">
                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Temperature
                    </span>
                    <strong>{weather.temperature ?? '—'}°C</strong>
                  </div>

                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Humidity
                    </span>
                    <strong>{weather.humidity ?? '—'}%</strong>
                  </div>

                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Wind
                    </span>
                    <strong>{weather.windSpeed ?? '—'} km/h</strong>
                  </div>

                  <div>
                    <span className="block text-[10px] text-slate-400">
                      Rain
                    </span>
                    <strong>{weather.rainfall ?? '—'} mm</strong>
                  </div>
                </div>

                <div className="flex items-center gap-3 justify-between lg:justify-end">
                  <div className="text-right">
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${sprayStyle(record.sprayStatus)}`}>
                      {sprayText(record.sprayStatus)}
                    </span>

                    <p className="text-[10px] text-slate-400 mt-1">
                      {execution.label}
                    </p>
                  </div>

                  <div className="flex gap-1 border-l border-slate-200 pl-2">
                    <button
                      onClick={() => onLoadItem(record)}
                      title="View analysis"
                      className="p-2 rounded-lg text-emerald-700 hover:bg-emerald-50"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => {
                        onDeleteItem(record.id);
                        if (firstId === String(record.id)) setFirstId('');
                        if (secondId === String(record.id)) setSecondId('');
                      }}
                      title="Delete record"
                      className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-xs text-slate-400 text-center">
        IntelliSpray AI — Experimental agricultural decision support.
        Always verify disease diagnosis and treatment instructions.
      </p>
    </div>
  );
}
