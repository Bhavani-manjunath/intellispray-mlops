import { sanitizeBackendUrl } from './api';

export async function fetchMonitoringSnapshot(backendConfig, signal) {
  if (backendConfig.mode !== 'LOCAL') {
    return {
      available: false,
      reason: backendConfig.mode === 'DEMO'
        ? 'Demo predictions are simulated in the browser and are not included in backend monitoring.'
        : 'Monitoring is available for the local Docker backend; Colab mode does not expose this endpoint.'
    };
  }

  const backendUrl = sanitizeBackendUrl(backendConfig.url);
  if (!backendUrl) {
    return {
      available: false,
      reason: 'Configure and connect the Local Docker backend to view its monitoring data.'
    };
  }

  let targetUrl;
  try {
    targetUrl = new URL(backendUrl);
  } catch {
    return {
      available: false,
      reason: 'The configured backend address is not a valid local URL.'
    };
  }
  const hostname = targetUrl.hostname.replace(/^\[|\]$/g, '');
  if (!['localhost', '127.0.0.1', '::1'].includes(hostname)) {
    return {
      available: false,
      reason: 'Monitoring only connects to loopback addresses and will not query a remote backend.'
    };
  }

  const [healthResponse, monitoringResponse] = await Promise.all([
    fetch(`${backendUrl}/health`, {
      headers: { Accept: 'application/json' },
      signal
    }),
    fetch(`${backendUrl}/monitoring`, {
      headers: { Accept: 'application/json' },
      signal
    })
  ]);

  if (!healthResponse.ok) {
    throw new Error(`Backend health returned HTTP ${healthResponse.status}.`);
  }
  if (!monitoringResponse.ok) {
    throw new Error(`Monitoring endpoint returned HTTP ${monitoringResponse.status}.`);
  }

  return {
    available: true,
    health: await healthResponse.json(),
    metrics: await monitoringResponse.json()
  };
}
