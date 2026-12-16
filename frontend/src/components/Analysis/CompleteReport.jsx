
import React from 'react';
import {
  FileDown, FileText, ShieldAlert, Leaf,
  CalendarDays, Activity
} from 'lucide-react';
import { sampledIncidence } from '../../utils/fieldPlanning';

const diseaseGuide = {
  'early blight': {
    cause: 'Caused by the fungus Alternaria solani.',
    conditions:
      'Warm weather, moisture on leaves, and infected crop debris.',
    prevention: [
      'Remove infected crop debris and maintain field sanitation.',
      'Avoid overhead watering and prolonged leaf wetness.',
      'Improve plant spacing and airflow.',
      'Rotate tomatoes with non-host crops.',
      'Inspect older leaves regularly.'
    ],
    treatment:
      'Inspect affected plants and remove severely infected foliage where appropriate. Consult local agricultural experts about approved tomato early blight management options.',
    action:
      'Monitor older leaves, improve airflow, maintain field sanitation, and seek confirmation before selecting chemical treatment.'
  },

  'late blight': {
    cause:
      'Caused by Phytophthora infestans, an oomycete (water mold).',
    conditions:
      'Cool, humid conditions and prolonged leaf wetness can favor rapid disease development.',
    prevention: [
      'Use healthy, disease-free planting material.',
      'Avoid unnecessary overhead irrigation.',
      'Improve drainage and airflow.',
      'Monitor plants frequently during humid weather.',
      'Follow local guidance for disposing of infected plants.'
    ],
    treatment:
      'Late blight can spread rapidly. Seek prompt confirmation from a qualified agricultural expert and review locally approved tomato late blight management options.',
    action:
      'Inspect nearby tomato plants, document symptoms, avoid unnecessary leaf wetness, and obtain timely expert guidance.'
  },

  healthy: {
    cause:
      'The classification model did not identify Early Blight or Late Blight.',
    conditions:
      'Plants may still develop diseases or stresses not covered by this three-class model.',
    prevention: [
      'Maintain balanced irrigation.',
      'Ensure good drainage.',
      'Keep gardening tools clean.',
      'Inspect leaves regularly.',
      'Maintain adequate plant spacing.'
    ],
    treatment:
      'No disease-specific pesticide treatment is indicated solely by this prediction.',
    action:
      'Continue routine plant monitoring and good agricultural practices.'
  }
};

function ReportSection({ number, title, children }) {
  return (
    <section className="report-section border-b border-slate-100 pb-4">
      <h3 className="text-sm font-bold text-slate-800 mb-2">
        {number}. {title}
      </h3>
      {children}
    </section>
  );
}

function displayValue(value, suffix = '') {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return 'Not available';
  }

  const numeric = Number(
    typeof value === 'string'
      ? value.replace('%', '').trim()
      : value
  );

  if (Number.isFinite(numeric)) {
    return `${numeric.toFixed(2)}${suffix}`;
  }

  return String(value);
}

function normalizeDisease(value) {
  const name = String(value || 'Unknown')
    .replace(/_/g, ' ')
    .trim();

  const lower = name.toLowerCase();

  if (lower.includes('early') && lower.includes('blight'))
    return 'Early Blight';

  if (lower.includes('late') && lower.includes('blight'))
    return 'Late Blight';

  if (lower.includes('healthy'))
    return 'Healthy';

  return name;
}

function getProbabilities(probabilities) {
  if (!probabilities) return [];

  if (Array.isArray(probabilities)) {
    const labels = ['Early Blight', 'Late Blight', 'Healthy'];

    return probabilities.map((value, index) => ({
      label: labels[index] || `Class ${index + 1}`,
      value: Number(value)
    })).filter(item => Number.isFinite(item.value));
  }

  if (typeof probabilities === 'object') {
    return Object.entries(probabilities)
      .map(([key, value]) => ({
        label: normalizeDisease(key),
        value: Number(value)
      }))
      .filter(item => Number.isFinite(item.value));
  }

  return [];
}

export default function CompleteReport({ result, weather, field }) {
  if (!result) return null;

  const disease = normalizeDisease(result.disease);
  const confidence = Number(result.confidence ?? 0);
  const guide = diseaseGuide[disease.toLowerCase()];
  const fieldAreaUnit = {
    acre: 'acres',
    hectare: 'hectares',
    sqm: 'square metres'
  }[field?.areaUnit] || '';
  const sampleIncidence = sampledIncidence(field?.surveyed, field?.affected);
  const hasScoutingInputs =
    (field?.surveyed !== '' && field?.surveyed != null) ||
    (field?.affected !== '' && field?.affected != null);
  const fieldPhotoCount = Array.isArray(field?.photos) ? field.photos.length : 0;

  const needsVerification = confidence < 70;
  const isHealthy = disease === 'Healthy';

  const probabilities = getProbabilities(result.probabilities);

  const probabilityIsFraction =
    probabilities.length > 0 &&
    probabilities.every(item => item.value >= 0 && item.value <= 1) &&
    probabilities.reduce((sum, item) => sum + item.value, 0) <= 1.01;

  const infectionArea =
    result.infection_area ??
    result.infectionArea ??
    null;

  const severity =
    result.severity ??
    'Not available';

  const generatedAt = new Date();

  const reportId = [
    'ISA',
    generatedAt.getFullYear(),
    String(generatedAt.getMonth() + 1).padStart(2, '0'),
    String(generatedAt.getDate()).padStart(2, '0'),
    String(generatedAt.getHours()).padStart(2, '0'),
    String(generatedAt.getMinutes()).padStart(2, '0'),
    String(generatedAt.getSeconds()).padStart(2, '0')
  ].join('-');

  const weatherValues = weather
    ? [
        ['Temperature', weather.temperature, '°C'],
        ['Humidity', weather.humidity, '%'],
        ['Wind Speed', weather.windSpeed, 'km/h'],
        ['Rainfall', weather.rainfall, 'mm']
      ]
    : [];

  const displayFieldValue = value =>
    value === '' || value == null ? 'Not provided' : displayValue(value);

  const displayArea = value =>
    value === '' || value == null
      ? 'Not provided'
      : `${displayValue(value)}${fieldAreaUnit ? ` ${fieldAreaUnit}` : ''}`;

  const displayPlantCount = value => {
    if (value === '' || value == null || !Number.isFinite(Number(value))) {
      return 'Not provided';
    }
    return Number(value).toLocaleString();
  };

  const downloadReport = () => {
    const report = document.getElementById('plant-health-report');

    if (!report) return;

    const popup = window.open('', '_blank');

    if (!popup) {
      window.print();
      return;
    }

    popup.document.open();

    popup.document.write(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>IntelliSpray AI - Plant Health Report</title>

        <style>
          @page {
            size: A4;
            margin: 15mm;
          }

          * {
            box-sizing: border-box;
          }

          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #243247;
            font-size: 11px;
            line-height: 1.55;
            margin: 0;
            background: white;
          }

          h2 {
            color: #047857;
            font-size: 22px;
            margin: 0 0 6px;
          }

          h3 {
            color: #0f172a;
            font-size: 13px;
            margin: 12px 0 7px;
            break-after: avoid;
          }

          p {
            margin: 5px 0;
          }

          ul {
            padding-left: 20px;
            margin: 7px 0;
          }

          li {
            margin: 4px 0;
          }

          .report-section {
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 10px;
            margin-bottom: 10px;
          }

          .report-header {
            border-bottom: 2px solid #059669;
            padding-bottom: 12px;
            margin-bottom: 15px;
          }

          .report-meta {
            color: #64748b;
            font-size: 10px;
          }

          .report-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
            margin: 10px 0;
          }

          .report-tile {
            border: 1px solid #d1fae5;
            border-radius: 6px;
            padding: 10px;
            background: #f0fdf4;
          }

          .tile-label {
            color: #64748b;
            font-size: 10px;
            margin-bottom: 3px;
          }

          .tile-value {
            font-size: 14px;
            font-weight: bold;
            color: #065f46;
          }

          .probability-row {
            display: flex;
            justify-content: space-between;
            padding: 5px 0;
            border-bottom: 1px solid #f1f5f9;
          }

          .warning {
            color: #92400e;
            background: #fffbeb;
            border: 1px solid #fcd34d;
            padding: 10px;
            border-radius: 6px;
            margin: 10px 0;
          }

          .report-note {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 10px;
            margin-top: 12px;
            color: #475569;
          }

          .weather-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
            margin: 10px 0;
          }

          .weather-item {
            border: 1px solid #d1fae5;
            background: #f0fdf4;
            border-radius: 6px;
            padding: 10px;
          }

          .weather-label {
            color: #64748b;
            font-size: 10px;
          }

          .weather-value {
            font-weight: bold;
            font-size: 13px;
          }

          .report-section,
          .report-tile,
          .weather-item,
          li {
            break-inside: avoid;
          }

          .print-hidden,
          button,
          svg {
            display: none !important;
          }

          @media print {
            body {
              padding: 0;
            }
          }
        </style>
      </head>

      <body>
        ${report.outerHTML}
      </body>
      </html>
    `);

    popup.document.close();

    let printed = false;

    const printOnce = () => {
      if (printed) return;
      printed = true;
      popup.focus();
      popup.print();
    };

    popup.onload = printOnce;

    if (popup.document.readyState === 'complete') {
      setTimeout(printOnce, 250);
    }
  };

  return (
    <>
      <style>
        {`
        @media print {
          @page {
            size: A4;
            margin: 15mm;
          }

          html,
          body,
          #root,
          #root > div,
          #root > div > div,
          #root main {
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
          }

          body * {
            visibility: hidden !important;
          }

          #plant-health-report,
          #plant-health-report * {
            visibility: visible !important;
          }

          #plant-health-report {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            border: 0 !important;
            box-shadow: none !important;
          }

          #plant-health-report .print-hidden,
          #plant-health-report button,
          #plant-health-report svg {
            display: none !important;
          }

          #plant-health-report .report-section,
          #plant-health-report .report-tile,
          #plant-health-report .weather-item,
          #plant-health-report li {
            break-inside: avoid;
          }
        }
        `}
      </style>
      <section
        id="plant-health-report"
        className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm mt-6"
      >

      {/* REPORT HEADER */}
      <div className="report-header flex flex-col sm:flex-row sm:items-start justify-between gap-4">

        <div>
          <h2 className="text-xl font-bold text-emerald-700 flex items-center gap-2">
            <Leaf className="w-5 h-5" />
            IntelliSpray AI - Plant Health Report
          </h2>

          <p className="text-sm text-slate-500 mt-1">
            AI-Assisted Tomato Leaf Diagnosis & Agricultural Decision Support
          </p>

          <div className="report-meta text-xs text-slate-400 mt-2 space-y-1">
            <p>
              <strong>Report ID:</strong> {reportId}
            </p>

            <p>
              <strong>Generated:</strong> {generatedAt.toLocaleString()}
            </p>

            <p>
              <strong>Crop:</strong> Tomato (Solanum lycopersicum)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={downloadReport}
          className="print-hidden flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 font-semibold text-sm"
        >
          <FileDown className="w-4 h-4" />
          Print / Save as PDF
        </button>
      </div>

      <div className="mt-6 space-y-5 text-sm text-slate-700">

        {/* DIAGNOSIS */}
        <ReportSection number="1" title="AI Disease Diagnosis">

          <div className="report-grid grid grid-cols-1 sm:grid-cols-2 gap-3">

            <div className="report-tile bg-emerald-50 rounded-xl p-3 border border-emerald-100">
              <p className="tile-label text-xs text-slate-500">
                Predicted Disease
              </p>
              <p className="tile-value text-lg font-bold text-emerald-800">
                {disease}
              </p>
            </div>

            <div className="report-tile bg-emerald-50 rounded-xl p-3 border border-emerald-100">
              <p className="tile-label text-xs text-slate-500">
                Model Confidence
              </p>
              <p className="tile-value text-lg font-bold text-emerald-800">
                {Number.isFinite(confidence)
                  ? `${confidence.toFixed(1)}%`
                  : 'Not available'}
              </p>
            </div>

          </div>

          <p className="mt-2 text-xs text-slate-500">
            Analysis Mode:{' '}
            {result.is_simulation
              ? 'Demo Simulation'
              : 'PyTorch AI Model'}
          </p>

          {needsVerification && (
            <div className="warning bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-900 mt-3">
              <ShieldAlert className="w-4 h-4 inline mr-1" />
              The model confidence is below the demonstration caution
              threshold of 70%. Verify the diagnosis with an
              agricultural expert before considering treatment.
              This threshold has not been clinically or
              agriculturally validated.
            </div>
          )}

        </ReportSection>

        {/* CLASS PROBABILITIES */}
        <ReportSection number="2" title="Disease Class Probabilities">

          {probabilities.length > 0 ? (
            <div className="space-y-2">
              {probabilities.map((item, index) => {
                const percentage = probabilityIsFraction
                  ? item.value * 100
                  : item.value;

                return (
                  <div
                    key={`${item.label}-${index}`}
                    className="probability-row flex items-center justify-between border-b border-slate-100 py-2"
                  >
                    <span>{item.label}</span>
                    <strong>{percentage.toFixed(1)}%</strong>
                  </div>
                );
              })}
            </div>
          ) : (
            <p>Class probability information is unavailable.</p>
          )}

          <p className="text-xs text-slate-500 mt-2">
            Model probabilities are estimates, not guarantees of
            diagnostic accuracy.
          </p>

        </ReportSection>

        {/* SEVERITY */}
        <ReportSection number="3" title="Manually Marked Leaf Damage">

          <div className="report-grid grid grid-cols-1 sm:grid-cols-2 gap-3">

            <div className="report-tile bg-slate-50 border rounded-xl p-3">
              <p className="tile-label text-xs text-slate-500">
                Marked Damaged Area ÷ Outlined Leaf Area
              </p>

              <p className="tile-value text-lg font-bold">
                {displayValue(infectionArea, '%')}
              </p>
              <p className="mt-1 text-[10px] text-slate-500">Calculated from the leaf and damaged patches marked on the image.</p>
            </div>

            <div className="report-tile bg-slate-50 border rounded-xl p-3">
              <p className="tile-label text-xs text-slate-500">
                Severity Classification
              </p>

              <p className="tile-value text-lg font-bold">
                {severity}
              </p>
              <p className="mt-1 text-[10px] text-slate-500">Demo bands only; not a validated disease severity rating.</p>
            </div>

          </div>

          <p className="text-xs text-slate-500 mt-2">
            The percentage measures the regions manually marked in this image,
            not an automatic disease segmentation or field prevalence. Severity
            bands are for demonstration and are not a spray prescription.
          </p>

        </ReportSection>

        {/* CAUSE */}
        <ReportSection number="4" title="Disease Cause">

          <p>
            {guide?.cause ||
              'Disease-specific information is unavailable.'}
          </p>

        </ReportSection>

        {/* CONDITIONS */}
        <ReportSection number="5" title="Conditions Favoring Disease">

          <p>
            {guide?.conditions ||
              'Additional field assessment is required.'}
          </p>

        </ReportSection>

        {/* PREVENTION */}
        <ReportSection number="6" title="Prevention & Crop Management">

          {guide ? (
            <ul className="list-disc pl-5 space-y-1">
              {guide.prevention.map((tip, index) => (
                <li key={index}>{tip}</li>
              ))}
            </ul>
          ) : (
            <p>
              Consult a qualified agricultural specialist for
              crop-specific prevention guidance.
            </p>
          )}

        </ReportSection>

        {/* TREATMENT */}
        <ReportSection number="7" title="Treatment & Pesticide Guidance">

          <p>
            {guide?.treatment ||
              'Confirm the diagnosis before selecting treatment.'}
          </p>

          <div className="warning bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-900 mt-3">
            Do not apply pesticides based solely on an AI prediction.
            Only use products approved locally for tomatoes and
            the confirmed disease. Follow the product label,
            protective equipment instructions, re-entry restrictions,
            and pre-harvest intervals.
          </div>

          <p className="text-xs text-slate-500 mt-2">
            The Smart Spray Calculator is a separate demonstration
            feature. Its illustrative water volume is not an
            approved field application rate. Product quantity
            requires a verified label rate and application method.
          </p>

        </ReportSection>

        {/* WEATHER */}
        <ReportSection number="8" title="Weather-Based Spray Assessment">

          {weather ? (
            <>
              <div className="weather-grid grid grid-cols-2 gap-3 my-3">
                {weatherValues.map(([label, value, unit]) => (
                  <div
                    key={label}
                    className="weather-item bg-emerald-50 rounded-xl p-3"
                  >
                    <p className="weather-label text-xs text-slate-500">
                      {label}
                    </p>

                    <p className="weather-value font-bold">
                      {value ?? 'N/A'}{' '}
                      {value == null ? '' : unit}
                    </p>
                  </div>
                ))}
              </div>

              <p>
                These values are user-entered or simulated weather
                conditions, not verified live forecasts. Check
                current field conditions and the selected product
                label before considering spraying.
              </p>

              <p className="text-xs text-slate-500 mt-2">
                Favorable weather does not establish a need for
                pesticide treatment.
              </p>
            </>
          ) : (
            <p>Weather information is unavailable.</p>
          )}

        </ReportSection>

        {/* MANUAL FIELD ASSESSMENT */}
        <ReportSection number="9" title="Manual Field Assessment">

          <div className="report-grid grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              ['State / union territory', displayFieldValue(field?.state)],
              ['District', displayFieldValue(field?.district)],
              ['Tomato crop stage', displayFieldValue(field?.stage)],
              ['Total field area', displayArea(field?.area)],
              ['Area intended for treatment', displayArea(field?.treatmentArea)],
              ['Plants inspected', displayPlantCount(field?.surveyed)],
              ['Inspected plants with symptoms', displayPlantCount(field?.affected)],
              [
                'Observed sample incidence',
                sampleIncidence === null
                  ? hasScoutingInputs
                    ? 'Not calculated — enter valid whole-plant counts'
                    : 'Not provided'
                  : `${sampleIncidence.toFixed(1)}%`
              ]
            ].map(([label, value]) => (
              <div key={label} className="report-tile bg-slate-50 border rounded-xl p-3">
                <p className="tile-label text-xs text-slate-500">{label}</p>
                <p className="tile-value text-lg font-bold">{value}</p>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-600 mt-2">
            Field details and scouting counts are manually entered, not measured by the AI model.
            Observed sample incidence is symptomatic plants divided by inspected plants; it is
            not whole-field prevalence, AI-measured disease severity, or a treatment prescription.
          </p>

          {fieldPhotoCount > 0 && (
            <p className="text-xs text-slate-600 mt-2">
              {fieldPhotoCount} field overview photo(s) were provided as context only and were not
              analyzed by the leaf model.
            </p>
          )}

        </ReportSection>

        {/* ACTION PLAN */}
        <ReportSection number="10" title="Recommended Farmer Action Plan">

          <div className="flex items-start gap-2 mb-3">
            <Activity className="w-4 h-4 text-emerald-600 mt-1" />

            <p>
              {guide?.action ||
                'Inspect the plant, document symptoms, and consult an agricultural expert.'}
            </p>
          </div>

          <ul className="list-disc pl-5 space-y-1">
            <li>
              Record the plant location and date of observation.
            </li>
            <li>
              Inspect additional leaves and nearby plants.
            </li>
            <li>
              Capture follow-up photographs of the same plant
              under similar lighting conditions.
            </li>
            <li>
              Compare future observations using the Disease
              Progression feature.
            </li>
            <li>
              Verify the diagnosis before selecting chemical treatment.
            </li>
          </ul>

        </ReportSection>

        {/* LIMITATIONS */}
        <ReportSection number="11" title="System Limitations">

          <ul className="list-disc pl-5 space-y-1">
            <li>
              The current AI model classifies only Early Blight,
              Late Blight, and Healthy tomato leaves.
            </li>
            <li>
              Other diseases, nutrient deficiencies, and environmental
              stresses may be misclassified.
            </li>
            <li>
              Infection-area and severity estimates require further
              field validation.
            </li>
            <li>
              Disease progression comparison requires repeated
              observations of the same plant.
            </li>
            <li>
              This prototype does not automatically verify pesticide
              registrations, product labels, or live weather.
            </li>
          </ul>

        </ReportSection>

        {/* FOOTER */}
        <div className="report-note bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600">

          <p className="font-bold text-slate-700">
            IntelliSpray AI — Agricultural Decision Support Prototype
          </p>

          <p className="mt-2">
            This report is generated for educational and
            demonstration purposes. AI predictions are not a
            substitute for professional agricultural diagnosis
            or verified pesticide application instructions.
          </p>

          <p className="mt-2 flex items-center gap-2">
            <CalendarDays className="w-4 h-4" />
            Generated on {generatedAt.toLocaleString()}
          </p>

        </div>

      </div>
      </section>
    </>
  );
}
