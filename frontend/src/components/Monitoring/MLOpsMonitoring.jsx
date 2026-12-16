import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { fetchMonitoringSnapshot } from '../../services/monitoring';

const CLASS_COLORS = {
  'Early Blight': 'bg-amber-500',
  'Late Blight': 'bg-red-500',
  Healthy: 'bg-emerald-500'
};

const formatNumber = (value, digits = 2) => (
  Number.isFinite(value) ? value.toFixed(digits) : '—'
);

function StatusBadge({ healthy, label }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
      healthy
        ? 'bg-emerald-100 text-emerald-800'
        : 'bg-amber-100 text-amber-900'
    }`}>
      {healthy ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
      {label}
    </span>
  );
}

function MetricCard({ label, value, detail, icon: Icon, tone = 'emerald' }) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    blue: 'bg-sky-50 text-sky-700',
    slate: 'bg-slate-100 text-slate-700'
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
        <span className={`rounded-xl p-2 ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="font-mono text-2xl font-black text-slate-900">{value}</div>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </div>
  );
}

function DistributionRows({ distribution, sampleSize }) {
  return (
    <div className="space-y-4">
      {Object.entries(CLASS_COLORS).map(([label, color]) => {
        const item = distribution?.[label] || { count: 0, percentage: 0 };
        return (
          <div key={label}>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">{label}</span>
              <span className="font-mono text-slate-500">
                {item.count} · {formatNumber(item.percentage, 1)}%
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label={`${label} predicted distribution`}
              aria-valuenow={item.percentage}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`h-full rounded-full ${color}`}
                style={{ width: `${Math.min(100, Math.max(0, item.percentage))}%` }}
              />
            </div>
          </div>
        );
      })}
      <p className="border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        Based on {sampleSize} successful backend predictions. Browser Demo results are excluded.
      </p>
    </div>
  );
}

function DriftPanel({ drift }) {
  const labels = {
    within_threshold: { text: 'Within reference threshold', healthy: true },
    drift_detected: { text: 'Distribution shift detected', healthy: false },
    insufficient_data: { text: 'Insufficient prediction sample', healthy: false },
    baseline_model_mismatch: { text: 'Reference model mismatch', healthy: false },
    model_unavailable: { text: 'Model unavailable', healthy: false },
    reference_unavailable: { text: 'Reference unavailable', healthy: false }
  };
  const status = labels[drift?.status] || labels.reference_unavailable;
  const reference = drift?.reference;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Activity className="h-4 w-4 text-emerald-600" />
            Prediction-distribution drift
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Compares recent class proportions with predictions on the existing validation split used during model selection.
          </p>
        </div>
        <StatusBadge healthy={status.healthy} label={status.text} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-3">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Jensen–Shannon divergence</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-800">
            {formatNumber(drift?.divergence, 4)}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Review threshold</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-800">
            {formatNumber(drift?.threshold, 2)}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Recent sample</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-800">
            {drift?.sample_size ?? '—'} / {drift?.minimum_sample_size ?? '—'} minimum
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-[11px] leading-relaxed text-blue-900">
        Reference: {reference?.split || 'not available'} split, {reference?.sample_size ?? 0} validation predictions.
        A detected shift is a change in predicted class mix, not evidence of lower accuracy or crop disease severity.
      </div>
    </div>
  );
}

export default function MLOpsMonitoring({ backendConfig }) {
  const [view, setView] = useState({ loading: true, snapshot: null, error: '' });
  const [refreshKey, setRefreshKey] = useState(0);
  const backendUrl = backendConfig.url || '';

  useEffect(() => {
    let active = true;
    let controller;
    let timeout;
    let interval;

    const refresh = async () => {
      if (backendConfig.mode !== 'LOCAL') {
        const snapshot = await fetchMonitoringSnapshot(backendConfig);
        if (active) setView({ loading: false, snapshot, error: '' });
        return;
      }

      controller?.abort();
      clearTimeout(timeout);
      controller = new AbortController();
      timeout = setTimeout(() => controller.abort(), 8000);
      setView((current) => ({ ...current, loading: !current.snapshot, error: '' }));

      try {
        const snapshot = await fetchMonitoringSnapshot(backendConfig, controller.signal);
        if (active) setView({ loading: false, snapshot, error: '' });
      } catch (error) {
        if (active && error.name !== 'AbortError') {
          setView((current) => ({
            ...current,
            loading: false,
            error: error.message || 'Unable to load backend monitoring.'
          }));
        }
      } finally {
        clearTimeout(timeout);
      }
    };

    refresh();
    if (backendConfig.mode === 'LOCAL') {
      interval = setInterval(refresh, 15000);
    }

    return () => {
      active = false;
      controller?.abort();
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [backendConfig.mode, backendUrl, refreshKey]);

  const snapshot = view.snapshot;
  const metrics = snapshot?.available ? snapshot.metrics : null;
  const health = snapshot?.available ? snapshot.health : null;
  const empty = metrics?.successful_predictions === 0;
  const drift = metrics?.drift;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
            <Activity className="h-3.5 w-3.5" />
            Local inference observability
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">MLOps Monitoring</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Live backend aggregates are stored locally. Uploaded images, filenames, weather, and request identifiers are not recorded here.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRefreshKey((value) => value + 1)}
          disabled={view.loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${view.loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-slate-600">
          <Server className="h-4 w-4 text-emerald-600" />
          Execution mode: {backendConfig.mode}
        </span>
        {health && (
          <>
            <StatusBadge healthy={health.status === 'online'} label={`API ${health.status}`} />
            <StatusBadge healthy={health.model_loaded} label={health.model_loaded ? 'Model loaded' : 'Model unavailable'} />
          </>
        )}
        {metrics?.model_version && (
          <span className="ml-auto font-mono text-[11px] text-slate-500">
            {metrics.model_version}
            {metrics.model_sha256 ? ` · SHA ${metrics.model_sha256.slice(0, 12)}` : ''}
          </span>
        )}
      </div>

      {!snapshot?.available && !view.loading && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h3 className="font-bold">Backend monitoring is not active in this mode</h3>
              <p className="mt-1 text-xs leading-relaxed">{snapshot?.reason}</p>
              <p className="mt-2 text-xs leading-relaxed">
                {backendConfig.mode === 'DEMO'
                  ? 'Demo predictions are simulated in the browser and are intentionally excluded from real model statistics.'
                  : 'Remote prediction results are not merged into local backend monitoring statistics.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {view.loading && !snapshot && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Connecting to the local monitoring API…
        </div>
      )}

      {view.error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <div className="flex items-center gap-2 font-bold">
            <XCircle className="h-4 w-4" />
            Monitoring refresh failed
          </div>
          <p className="mt-1 text-xs">{view.error}</p>
        </div>
      )}

      {metrics && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Prediction requests"
              value={metrics.total_requests}
              detail={`${metrics.successful_predictions} successful · ${metrics.failed_requests} failed`}
              icon={Activity}
            />
            <MetricCard
              label="Average confidence"
              value={metrics.average_confidence_percent === null
                ? '—'
                : `${formatNumber(metrics.average_confidence_percent)}%`}
              detail={`Low confidence (<${metrics.low_confidence_threshold_percent}%) · ${metrics.low_confidence_predictions}`}
              icon={ShieldCheck}
              tone="amber"
            />
            <MetricCard
              label="Average inference latency"
              value={metrics.average_inference_latency_ms === null
                ? '—'
                : `${formatNumber(metrics.average_inference_latency_ms)} ms`}
              detail="Successful model inferences only"
              icon={Clock3}
              tone="blue"
            />
            <MetricCard
              label="Monitoring storage"
              value="Local"
              detail="SQLite aggregates · persistent Docker volume"
              icon={Database}
              tone="slate"
            />
          </div>

          {empty && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center text-xs text-slate-500">
              No successful live model predictions have been recorded yet. Demo results do not populate these metrics.
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-slate-800">Predicted class distribution</h3>
                <p className="mt-1 text-xs text-slate-500">Lifetime successful predictions recorded by this backend.</p>
              </div>
              <DistributionRows
                distribution={metrics.class_distribution}
                sampleSize={metrics.successful_predictions}
              />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-slate-800">Model and service health</h3>
                <p className="mt-1 text-xs text-slate-500">Health endpoints refresh automatically every 15 seconds.</p>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                  <span className="text-xs font-medium text-slate-600">FastAPI service</span>
                  <StatusBadge healthy={health?.status === 'online'} label={health?.status || 'unknown'} />
                </div>
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                  <span className="text-xs font-medium text-slate-600">Selected model</span>
                  <StatusBadge healthy={health?.model_loaded} label={health?.model_loaded ? 'Loaded' : 'Unavailable'} />
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Model version</div>
                  <div className="mt-1 break-all font-mono text-xs font-semibold text-slate-800">
                    {metrics.model_version || 'Not loaded'}
                  </div>
                  {metrics.model_sha256 && (
                    <div className="mt-1 break-all font-mono text-[10px] text-slate-500">
                      SHA-256 {metrics.model_sha256}
                    </div>
                  )}
                </div>
                <div className="text-[11px] text-slate-500">
                  Updated: {metrics.updated_at ? new Date(metrics.updated_at).toLocaleString() : 'No prediction requests yet'}
                </div>
              </div>
            </div>
          </div>

          <DriftPanel drift={drift} />
          <p className="text-[11px] leading-relaxed text-slate-500">
            A class-distribution alert is an operational signal only. It does not measure accuracy or infection severity; no ground-truth labels are collected by this monitoring feature.
          </p>
        </>
      )}
    </div>
  );
}
