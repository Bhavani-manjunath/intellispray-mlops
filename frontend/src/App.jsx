
import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Scan, AlertTriangle, Activity } from 'lucide-react';

import Sidebar from './components/Layout/Sidebar';
import Header from './components/Layout/Header';
import ApiConfigModal from './components/Layout/ApiConfigModal';
import DashboardOverview from './components/Dashboard/DashboardOverview';
import MLOpsMonitoring from './components/Monitoring/MLOpsMonitoring';
import ImageUploader from './components/Analysis/ImageUploader';
import WeatherInputPanel from './components/Analysis/WeatherInputPanel';
import GradCamViewer from './components/Analysis/GradCamViewer';
import DiseaseResultCard from './components/Analysis/DiseaseResultCard';
import SmartSprayCalculator from './components/Analysis/SmartSprayCalculator';
import FieldAssessment from './components/Analysis/FieldAssessment';
import CompleteReport from './components/Analysis/CompleteReport';
import SprayRecommendationCard from './components/SprayDecision/SprayRecommendationCard';
import AnalysisHistory from './components/History/AnalysisHistory';
import ColabIntegrationGuide from './components/ColabHub/ColabIntegrationGuide';
import DiseaseGuide from './components/KnowledgeBase/DiseaseGuide';

import { analyzeLeafImage, getBackendConfig, getExecutionModeDetails } from './services/api';
import { evaluateSprayDecision } from './utils/sprayDecision';
import { emptyFieldContext, fieldSnapshot } from './utils/fieldPlanning';
import { SAMPLE_LEAVES } from './assets/sampleLeaves';
import { calculateMarkedLeafArea } from './utils/leafArea';

import {
  getHistory,
  saveHistoryRecord,
  deleteHistoryRecord,
  clearHistoryRecords,
  migrateOldHistory
} from './services/historyStorage';

function createSampleHistory() {
  return [
    {
      id: 'seed-1',
      filename: 'tomato_early_blight_sample_01.jpg',
      image: SAMPLE_LEAVES[0].image,
      gradcam: SAMPLE_LEAVES[0].gradcam,
      disease: 'Early Blight',
      confidence: 96.4,
      probabilities: SAMPLE_LEAVES[0].probabilities,
      weather: {
        temperature: 24,
        humidity: 68,
        windSpeed: 9,
        rainfall: 0
      },
      sprayStatus: 'REVIEW_REQUIRED',
      timestamp: new Date(Date.now() - 7200000).toISOString(),
      is_simulation: true
    },
    {
      id: 'seed-2',
      filename: 'tomato_healthy_leaf_sample_03.jpg',
      image: SAMPLE_LEAVES[2].image,
      gradcam: SAMPLE_LEAVES[2].gradcam,
      disease: 'Healthy',
      confidence: 99.2,
      probabilities: SAMPLE_LEAVES[2].probabilities,
      weather: {
        temperature: 23,
        humidity: 55,
        windSpeed: 8,
        rainfall: 0
      },
      sprayStatus: 'NOT_RECOMMENDED',
      timestamp: new Date(Date.now() - 64800000).toISOString(),
      is_simulation: true
    }
  ];
}

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [backendConfig, setBackendConfig] = useState(getBackendConfig());

  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedSampleId, setSelectedSampleId] = useState(null);
  const [leafPolygon, setLeafPolygon] = useState([]);
  const [lesionPolygons, setLesionPolygons] = useState([]);

  const [weather, setWeather] = useState({
    temperature: 22,
    humidity: 65,
    windSpeed: 10,
    rainfall: 0
  });
  const [fieldContext, setFieldContext] = useState(emptyFieldContext);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);
  const [analysisResult, setAnalysisResult] = useState(null);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');

  // Load and migrate existing history once on startup.
  useEffect(() => {
    let cancelled = false;

    async function initializeHistory() {
      try {
        await migrateOldHistory();

        let records = await getHistory();

        // Only create sample records on a fresh installation.
        // An intentionally empty history must stay empty.
        const initializedKey = 'intellispray_history_initialized';
        const wasInitialized = localStorage.getItem(initializedKey);

        if (!records.length && !wasInitialized) {
          const samples = createSampleHistory();

          for (const sample of samples) {
            await saveHistoryRecord(sample);
          }

          records = await getHistory();
        }

        localStorage.setItem(initializedKey, 'true');

        if (!cancelled) {
          setHistory(records);
          setHistoryError('');
        }
      } catch (error) {
        console.error('History initialization failed:', error);

        if (!cancelled) {
          setHistoryError(
            'Unable to load saved history. Your original browser storage and exported JSON backup have not been deleted.'
          );
        }
      } finally {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      }
    }

    initializeHistory();

    return () => {
      cancelled = true;
    };
  }, []);

  const refreshHistory = async () => {
    const records = await getHistory();
    setHistory(records);
  };

  const handleImageSelected = (imgData) => {
    setSelectedImage(imgData);
    setLeafPolygon([]);
    setLesionPolygons([]);
    setSelectedSampleId(imgData.sampleId || null);
    setAnalysisResult(null);
    setAnalysisError(null);

    if (imgData.isSample && imgData.sampleData?.defaultWeather) {
      setWeather(imgData.sampleData.defaultWeather);
    }
  };

  const handleResetImage = () => {
    setSelectedImage(null);
    setLeafPolygon([]);
    setLesionPolygons([]);
    setSelectedSampleId(null);
    setAnalysisResult(null);
    setAnalysisError(null);
  };

  const handleLeafPolygonChange = (points) => {
    setLeafPolygon(points);
    setLesionPolygons([]);
    setAnalysisResult(null);
  };

  const handleLesionPolygonsChange = (patches) => {
    setLesionPolygons(patches);
    setAnalysisResult(null);
  };

  const handleResetScan = () => {
    handleResetImage();
    setFieldContext(emptyFieldContext());

    setWeather({
      temperature: 22,
      humidity: 65,
      windSpeed: 10,
      rainfall: 0
    });
  };

  const handleAnalyzeLeaf = async () => {
    if (!selectedImage) {
      alert('Please upload or select a tomato leaf specimen first.');
      return;
    }

    if (historyLoading) {
      alert('Please wait until saved history finishes loading.');
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const modelResult = await analyzeLeafImage({
        imageFile: selectedImage.file,
        imageDataUrl: selectedImage.dataUrl,
        sampleId: selectedSampleId,
        weatherData: weather
      });

      // Ignore the old whole-photo backend estimate. Use only areas manually
      // marked inside the user-drawn outline of the leaf.
      const measuredArea = calculateMarkedLeafArea(leafPolygon, lesionPolygons);
      const result = {
        ...modelResult,
        infection_area: measuredArea,
        severity: measuredArea === null ? null : measuredArea < 10 ? 'Low' : measuredArea < 30 ? 'Moderate' : 'High',
        infection_area_method: measuredArea === null
          ? 'Not calculated: outline leaf and mark damaged patches'
          : 'Manually marked patch area divided by outlined leaf area'
      };

      setAnalysisResult(result);

      const sprayEval = evaluateSprayDecision({
        disease: result.disease,
        confidence: result.confidence,
        temperature: weather.temperature,
        humidity: weather.humidity,
        windSpeed: weather.windSpeed,
        rainfall: weather.rainfall
      });

      if (result.disease === 'Healthy') {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#10b981', '#34d399', '#059669']
        });
      }

      const newRecord = {
        id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        filename: selectedImage.filename,
        image: selectedImage.dataUrl,
        gradcam: result.gradcamImage,
        gradcamOverlay: result.gradcamOverlay || null,
        disease: result.disease,
        confidence: result.confidence,
        probabilities: result.probabilities,
        infection_area: result.infection_area ?? null,
        infection_area_method: result.infection_area_method ?? null,
        severity: result.severity ?? null,
        progression: result.progression ?? null,
        weather: { ...weather },
        field: fieldSnapshot(fieldContext),
        sprayStatus: sprayEval.status,
        timestamp: new Date().toISOString(),
        is_simulation: result.is_simulation,
        backendMode: result.backendMode || backendConfig.mode,
        backendInfo: result.backendInfo
      };

      try {
        await saveHistoryRecord(newRecord);
        await refreshHistory();
        setHistoryError('');
      } catch (storageError) {
        console.error('Failed to save analysis history:', storageError);

        setHistoryError(
          'The scan completed, but its history could not be saved. Please export your existing history and check available browser storage.'
        );
      }
    } catch (error) {
      console.error('Analysis failed:', error);

      setAnalysisError(
        error.message ||
        (backendConfig.mode === 'LOCAL'
          ? 'Analysis failed. Check the Local Docker backend connection.'
          : 'Analysis failed. Check your Colab connection.')
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLoadHistoryItem = (item) => {
    const backendMode = item.backendMode || (item.is_simulation ? 'DEMO' : 'LIVE');
    const execution = getExecutionModeDetails(backendMode);

    setSelectedImage({
      file: null,
      dataUrl: item.image,
      filename: item.filename,
      sizeKb: 120,
      isSample: false,
      sampleId: null
    });

    setSelectedSampleId(null);
    setWeather(item.weather || {
      temperature: 22,
      humidity: 65,
      windSpeed: 10,
      rainfall: 0
    });
    setFieldContext({ ...emptyFieldContext(), ...(item.field || {}) });

    setAnalysisResult({
      disease: item.disease,
      confidence: item.confidence,
      probabilities: item.probabilities,
      gradcamImage: item.gradcam,
      gradcamOverlay: item.gradcamOverlay || null,
      infection_area: item.infection_area ?? null,
      severity: item.severity ?? null,
      progression: item.progression ?? null,
      is_simulation: item.is_simulation,
      backendMode,
      backendInfo: item.backendInfo || {
        engine: execution.engine,
        model: execution.model,
        device: execution.device
      }
    });

    setAnalysisError(null);
    setActiveTab('analyze');
  };

  const handleDeleteHistoryItem = async (id) => {
    if (historyLoading) return;

    try {
      await deleteHistoryRecord(id);
      await refreshHistory();
      setHistoryError('');
    } catch (error) {
      console.error('Failed to delete history record:', error);
      setHistoryError('Unable to delete this record. Please try again.');
    }
  };

  const handleClearHistory = async () => {
    if (historyLoading) return;

    try {
      await clearHistoryRecords();
      await refreshHistory();
      setHistoryError('');
    } catch (error) {
      console.error('Failed to clear history:', error);
      setHistoryError('Unable to clear history. Please try again.');
    }
  };

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden text-slate-800">

      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        backendMode={backendConfig.mode}
        historyCount={history.length}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">

        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          backendConfig={backendConfig}
          setIsApiModalOpen={setIsApiModalOpen}
          onResetScan={handleResetScan}
        />

        <div className={`px-6 py-2 border-b text-xs flex items-center justify-between ${
          backendConfig.mode === 'COLAB' || backendConfig.mode === 'LOCAL'
            ? 'bg-emerald-900 text-emerald-100 border-emerald-800'
            : 'bg-amber-100 text-amber-950 border-amber-200'
        }`}>
          <div className="flex items-center space-x-2">
            {backendConfig.mode === 'COLAB' || backendConfig.mode === 'LOCAL' ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>
                  <strong>
                    {backendConfig.mode === 'LOCAL' ? 'Local Docker Backend Mode:' : 'Live Colab Backend Mode:'}
                  </strong>{' '}
                  {backendConfig.url || 'No URL configured'}
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <span>
                  <strong>Demo Simulation Mode:</strong>{' '}
                  Select Local Docker or Google Colab for real inference.
                </span>
              </>
            )}
          </div>

          <button
            onClick={() => setIsApiModalOpen(true)}
            className="font-semibold underline ml-4"
          >
            Switch Mode / Configure
          </button>
        </div>

        {historyError && (
          <div
            role="alert"
            className="mx-6 mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <strong>History Storage Notice:</strong> {historyError}
          </div>
        )}

        {historyLoading && (
          <div className="mx-6 mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
            Loading and checking saved analysis history...
          </div>
        )}

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">

          {activeTab === 'dashboard' && (
            <DashboardOverview
              history={history}
              setActiveTab={setActiveTab}
              setIsApiModalOpen={setIsApiModalOpen}
              backendConfig={backendConfig}
              onLoadHistoryItem={handleLoadHistoryItem}
            />
          )}

          {activeTab === 'analyze' && (
            <div className="space-y-6">

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ImageUploader
                  selectedImage={selectedImage}
                  onImageSelected={handleImageSelected}
                  leafPolygon={leafPolygon}
                  onLeafPolygonChange={handleLeafPolygonChange}
                  lesionPolygons={lesionPolygons}
                  onLesionPolygonsChange={handleLesionPolygonsChange}
                  onResetImage={handleResetImage}
                  selectedSampleId={selectedSampleId}
                  isAnalyzing={isAnalyzing}
                />

                <WeatherInputPanel
                  weather={weather}
                  onWeatherChange={setWeather}
                  disabled={isAnalyzing}
                />
              </div>

              <FieldAssessment
                value={fieldContext}
                onChange={setFieldContext}
                disabled={isAnalyzing}
              />

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">

                <div className="flex items-center space-x-3 text-xs text-slate-500">
                  <Activity className="w-5 h-5 text-emerald-700" />
                  <div>
                    <span className="font-bold text-slate-700 block">
                      Dual Decision Engine Ready
                    </span>
                    <span>
                      Leaf image analysis with field and weather context
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-3 w-full sm:w-auto">
                  <button
                    onClick={handleResetScan}
                    disabled={isAnalyzing || (!selectedImage && !analysisResult)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold disabled:opacity-40"
                  >
                    Reset Form
                  </button>

                  <button
                    onClick={handleAnalyzeLeaf}
                    disabled={!selectedImage || isAnalyzing || historyLoading}
                    className="px-6 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm disabled:opacity-50 flex items-center gap-2"
                  >
                    <Scan className="w-4 h-4" />
                    {isAnalyzing ? 'Analyzing...' : 'Analyze Leaf'}
                  </button>
                </div>
              </div>

              {analysisError && (
                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs">
                  <strong>Diagnosis Engine Notice:</strong>
                  <p>{analysisError}</p>
                  <button
                    onClick={() => setIsApiModalOpen(true)}
                    className="underline font-bold mt-2"
                  >
                    Check Backend Settings
                  </button>
                </div>
              )}

              {(analysisResult || isAnalyzing) && (
                <div className="space-y-6">

                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div>
                      <h3 className="font-extrabold text-slate-800 text-base">
                        Pathology & Spray Evaluation Report
                      </h3>
                      <p className="text-xs text-slate-500">
                        MobileNetV2 leaf prediction and field-planning context
                      </p>
                    </div>

                    {analysisResult && (
                      <span className="text-xs font-mono text-slate-400">
                        Specimen: {selectedImage?.filename}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <DiseaseResultCard
                      result={analysisResult}
                      isAnalyzing={isAnalyzing}
                    />

                    <SprayRecommendationCard
                      disease={analysisResult?.disease}
                      confidence={analysisResult?.confidence}
                      weather={weather}
                    />
                  </div>

                  {analysisResult && (
                    <SmartSprayCalculator result={analysisResult} field={fieldContext} weather={weather} />
                  )}

                  {analysisResult && (
                    <GradCamViewer
                      originalImage={selectedImage?.dataUrl}
                      gradcamImage={analysisResult.gradcamImage}
                      gradcamOverlay={analysisResult.gradcamOverlay}
                      disease={analysisResult.disease}
                      confidence={analysisResult.confidence}
                      isSimulation={analysisResult.is_simulation}
                    />
                  )}

                  {analysisResult && (
                    <CompleteReport
                      result={analysisResult}
                      weather={weather}
                      field={fieldContext}
                    />
                  )}

                </div>
              )}
            </div>
          )}

          {activeTab === 'weather' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <WeatherInputPanel
                  weather={weather}
                  onWeatherChange={setWeather}
                />

                <SprayRecommendationCard
                  disease={analysisResult?.disease}
                  confidence={analysisResult?.confidence}
                  weather={weather}
                />
              </div>

              <DiseaseGuide />
            </div>
          )}

          {activeTab === 'history' && (
            <AnalysisHistory
              history={history}
              onLoadItem={handleLoadHistoryItem}
              onDeleteItem={handleDeleteHistoryItem}
              onClearHistory={handleClearHistory}
              setActiveTab={setActiveTab}
            />
          )}

          {activeTab === 'monitoring' && (
            <MLOpsMonitoring backendConfig={backendConfig} />
          )}

          {activeTab === 'colab' && (
            <ColabIntegrationGuide
              setIsApiModalOpen={setIsApiModalOpen}
            />
          )}

          {activeTab === 'knowledge' && <DiseaseGuide />}

        </main>
      </div>

      <ApiConfigModal
        isOpen={isApiModalOpen}
        onClose={() => setIsApiModalOpen(false)}
        backendConfig={backendConfig}
        onConfigUpdated={cfg => setBackendConfig(cfg)}
        onNavigateToColabTab={() => setActiveTab('colab')}
      />
    </div>
  );
}
