# IntelliSpray AI – Smart Plant Disease Detection and Spraying Decision Support

## Project Overview

IntelliSpray MLOps is a reproducible pipeline and local web application for classifying tomato leaf images as **Early Blight**, **Late Blight**, or **Healthy**. It combines MobileNetV2 inference, Grad-CAM visualization, field/weather context, DVC data/model versioning, MLflow experiment tracking, automated tests, and an optional Docker deployment.

The interface supports three execution modes: a clearly marked calibrated demo simulator, the local Docker FastAPI backend, and an optional Google Colab backend. Classification and attention visualization support review; neither establishes field prevalence, biological severity, or a treatment prescription.

---

## Project Structure
```text
IntelliSpray_MLOps/
├── dataset/                    # DVC pointer and provenance; generated data and reports are DVC-managed
├── models/
│   ├── intellispray_mlops_best.pth.dvc  # Selected model pointer; binary excluded from Git
│   └── intellispray_model.pth.dvc       # Original model pointer; binary excluded from Git
├── outputs/                    # Generated reports and visualizations (ignored)
├── sample_images/              # DVC-generated sample images (ignored)
├── src/                         # Data pipeline, model loading, API and training
│   ├── api.py                   # Local FastAPI inference, health and monitoring APIs
│   ├── monitoring.py            # SQLite metrics and distribution drift checks
│   └── monitoring_reference.json # Fingerprinted validation prediction baseline
├── colab_backend_template.py   # Optional Colab FastAPI server template
├── frontend/                   # Modern React + Vite + Tailwind CSS Web Application
│   ├── src/
│   │   ├── assets/             # Bundled SVG leaf specimens and Grad-CAM attention maps
│   │   ├── components/         # Dashboard, diagnosis, monitoring, and spray cards
│   │   ├── services/           # Backend integration, history, and monitoring API clients
│   │   ├── utils/              # IPM weather decision rules & Grad-CAM canvas generator
│   │   ├── App.jsx             # Main interactive application hub
│   │   ├── index.css           # Tailwind CSS styling and theme
│   │   └── main.jsx
│   ├── package.json            # Frontend dependencies
│   ├── vite.config.js          # Vite build and dev server configuration
│   └── index.html
├── tests/                       # Unit and real-data/model integration tests
├── scripts/                     # Local deployment, rollback, and baseline generation
├── .github/workflows/ci.yml     # Tests and build verification; no deployment
├── dvc.yaml, dvc.lock, params.yaml
├── Dockerfile, compose.yaml
├── requirements.txt, requirements-inference.txt, requirements-test.txt
├── pytest.ini
├── THIRD_PARTY_NOTICES.md
└── README.md
```

---

## MLOps Architecture & Technology Stack

The project separates reproducible ML data/model work from the inference UI:

1. **Data and model lifecycle:** DVC tracks dataset outputs and model checkpoints with pointer files and `dvc.lock`; `params.yaml` records pipeline settings. MLflow tracks local experiments.
2. **Inference API:** FastAPI loads `models/intellispray_mlops_best.pth`, returns class scores, and generates Grad-CAM heatmaps and overlays.
3. **Frontend:** React 19, Vite, Tailwind CSS, and pnpm provide image upload, results, history, field observations, and weather context. Execution modes are a calibrated simulator, the local Docker API, and optional Colab API.
4. **Deployment:** Docker Compose starts a static Nginx frontend and CPU-based FastAPI backend. The selected checkpoint is mounted read-only and is not copied into the image.

The stack uses Python 3.11, PyTorch/torchvision, Pillow, OpenCV, scikit-learn, DVC, MLflow, SQLite, FastAPI, Uvicorn, React, Vite, pnpm, Docker Compose, pytest, and pytest-cov.

### 2. Diagnostic Target Classes
* **Early Blight** (*Alternaria solani*): Concentric target-board brown lesions with chlorotic yellow halos.
* **Late Blight** (*Phytophthora infestans*): Irregular water-soaked necrotic patches with pale fungal margins.
* **Healthy** (*Solanum lycopersicum*): Vigorous green blade with uniform chlorophyll distribution.

### 3. Explainable AI (Grad-CAM)
* Computes gradients of the target class score with respect to feature activation maps of the final convolutional layer of MobileNetV2 (`features[-1]`).
* Displays a **Jet colormap** heatmap (Blue = low attention, Red = peak feature attention).
* **Interpretive Clarity**: Visualizes model attention focus (where the deep network looked), not absolute biological lesion boundaries or infected surface area.

### 4. Weather-Based Spraying Decision Engine
Adheres strictly to university agricultural extension and FAO IPM guidelines:
* **Wind Drift Hazard**: Flagged as unsafe if wind speed > 20 km/h (drift hazard to non-target crops and pollinators). Flagged as caution if 15–20 km/h or < 3 km/h (inversion risk). Ideal: 3–15 km/h.
* **Rain Wash-off Hazard**: Flagged as unsafe if expected rainfall ≥ 2 mm within 4 hours (washes active chemicals into soil prior to 2–4h rainfast absorption).
* **Thermal Scorch & Evaporation**: Flagged as unsafe if temperature > 32°C (causes rapid droplet evaporation and foliar burn). Ideal: 15°C–28°C.
* **Healthy Foliage Protection**: If foliage is Healthy, spraying is flagged as **Not Recommended** to prevent unnecessary chemical exposure and pathogen resistance buildup.
* **No Invented Dosages**: Does not fabricate arbitrary pesticide dosages or uncalibrated infection percentages.

---

## Dataset and Attribution

The pipeline uses the tomato color subset of [PlantVillage](https://github.com/spMohanty/PlantVillage-Dataset) (`raw/color`): Early Blight, Late Blight, and Healthy. The acquired source contained 4,500 images; deterministic duplicate removal produced **4,486 validated 256×256 images**. With seed 42, the split contains 3,140 training, 673 validation, and 673 test images.

Raw and processed images, the split manifest, dataset statistics, sample images, and analysis reports are DVC-managed outputs and excluded from Git. Git retains the DVC pointer files, pipeline definition and lockfile, and small provenance metadata. The upstream GitHub repository has no `LICENSE` file and its GitHub API reports no recognized license. Its linked Hugging Face dataset card declares CC BY-SA 3.0, but that declaration could not be independently verified against the rights for the original images. Project metadata therefore records the license as **Unverified**. Do not redistribute the dataset images until their license and applicable attribution/share-alike requirements are confirmed. See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md). The image dataset and generated DVC outputs are not included directly in Git.

The upstream repository cites Mohanty, Hughes, and Salathé, “Using Deep Learning for Image-Based Plant Disease Detection,” *Frontiers in Plant Science* (2016), [DOI: 10.3389/fpls.2016.01419](https://doi.org/10.3389/fpls.2016.01419).

## Model Performance

The selected MobileNetV2 checkpoint achieved **92.87% test accuracy** on the held-out test split. Training selects a checkpoint by validation macro-F1 and uses the test split only for final assessment. This score reflects this dataset split; it is not a guarantee of field performance or a validated diagnostic.

## DVC Versioning

```powershell
.\venv\Scripts\dvc.exe status
.\venv\Scripts\dvc.exe status -c
.\venv\Scripts\dvc.exe pull dataset\raw models\intellispray_mlops_best.pth models\intellispray_model.pth
```

Git stores `.dvc` pointer/lock files, not dataset images or model binaries. The configured DVC remote on this machine is local and is not included in Git. GitHub Actions cannot access a Windows-local DVC directory; CI therefore runs unit tests and build checks without pulling model or dataset artifacts. Running full integration tests in hosted CI would require a runner-accessible DVC remote and securely managed credentials.

---

## Quickstart: Running the Frontend Locally

### Prerequisites
* Node.js (v18+ or v24)
* pnpm or npm

### Steps
1. Open PowerShell and navigate to the `frontend` directory:
   ```powershell
   cd frontend
   ```

2. Start the local development server:
   ```powershell
   pnpm run dev
   ```
   *(Or with npm: `npm run dev`)*

3. Open your browser and navigate to:
   ```text
   http://localhost:5173
   ```

4. You can also build and preview the optimized production build:
   ```powershell
   pnpm run build
   pnpm run preview
   ```

---

## Connecting the Google Colab Remote AI Backend

Colab is an optional remote GPU backend; Local Docker is the recommended self-hosted option. To connect the Colab mode with `models/intellispray_model.pth`:
1. Open [Google Colab](https://colab.research.google.com).
2. Go to **Runtime → Change runtime type → T4 GPU**.
3. Upload `models/intellispray_model.pth` into the Colab file explorer (`/content/intellispray_model.pth`).
4. Copy the contents of `colab_backend_template.py` into a notebook cell.
5. Add the ngrok token to Colab **Secrets** as `NGROK_AUTH_TOKEN`. Before running the backend template, make it available to the runtime:
   ```python
   from google.colab import userdata
   import os
   os.environ["NGROK_AUTH_TOKEN"] = userdata.get("NGROK_AUTH_TOKEN")
   ```
   The template reads this environment variable and stops if it is missing; never paste credentials into source code or commit them.
6. Run the cell. Colab will display your public tunnel URL:
   ```text
   --> https://xxxx-xx-xx-xx.ngrok-free.app <--
   ```
7. In the IntelliSpray AI web app, click **Settings** (or the backend status badge in the header) → select **Colab Backend** → paste the URL → click **Test Ping** → **Save Configuration**.
8. Select **Colab Backend** in the application settings and test the connection. Analyses then use the remote PyTorch backend and generate Grad-CAM attention maps.

---

## Phase 4: Training and MLflow Tracking

The training pipeline uses the existing `dataset/processed/{train,val,test}` split and public ImageNet-pretrained MobileNetV2 weights. It freezes the feature backbone, caches deterministic CPU features, and trains only the classifier head. Validation macro-F1 selects the learning rate and checkpoint; the test split is used only once for the selected model's final evaluation. Grad-CAM shows model attention and does not measure infected area or determine pesticide dosage.

Run commands from the project root in PowerShell:

```powershell
.\venv\Scripts\python.exe -m src.training.train --smoke-test
.\venv\Scripts\python.exe -m src.training.train
```

The smoke test uses one train and validation batch and is recorded in a separate MLflow experiment. The full command runs both five-epoch Adam experiments (`0.001` and `0.0003`) with batch size `32` and seed `42`. Full-run metrics and artifacts are stored in the local SQLite-backed MLflow store (`mlflow.db`) and `mlartifacts/`. The selected checkpoint is written to `models/intellispray_mlops_best.pth`; its reported held-out test accuracy is **92.87%**.

Launch the local MLflow UI in a second PowerShell window:

```powershell
.\venv\Scripts\mlflow.exe server --backend-store-uri sqlite:///mlflow.db --default-artifact-root .\mlartifacts --host 127.0.0.1 --port 5000
```

Open `http://127.0.0.1:5000` to compare runs and view registered model versions. No cloud tracking service is used.

---

## Phase 5: Automated Testing and Coverage

Tests are separated so lightweight checks need neither the PlantVillage dataset nor either model checkpoint. The integration suite uses the local dataset manifest, real sample images, and `models/intellispray_mlops_best.pth`; it never downloads or trains a model.

Run the complete existing suite:

```powershell
.\venv\Scripts\python.exe -m pytest
```

Latest verified result: **19 passed**. No model training or dataset download is performed by this command.

Run lightweight unit tests:

```powershell
.\venv\Scripts\python.exe -m pytest -m unit tests\unit
```

Run the real-model and dataset integration tests:

```powershell
.\venv\Scripts\python.exe -m pytest -m integration tests\integration
```

Run the complete suite and generate terminal plus HTML coverage reports:

```powershell
.\venv\Scripts\python.exe -m pytest --cov=src --cov-report=term-missing --cov-report=html
```

Open `htmlcov\index.html` in a browser to inspect file-by-file coverage. GitHub Actions runs only the explicitly marked unit tests; model- and dataset-dependent integration tests are not run or silently skipped there. Run the integration command locally only when the DVC-managed assets are available.

---

## Phase 6: Local Docker Deployment

Docker Desktop is running with the WSL 2 backend. The Windows/VS Code terminal can access Docker Engine. Verified versions are Docker CLI/Engine **29.10.2** and Docker Compose **v5.8.1**.

The DVC stage output path in `dvc.yaml` is `outputs/dataset_analysis`, matching `dvc.lock`. The DVC workspace reports up to date, and its configured local remote reports synchronized:

```powershell
.\venv\Scripts\dvc.exe status
.\venv\Scripts\dvc.exe status -c
```

The selected Phase 4 model, `models\intellispray_mlops_best.pth`, exists on the host and is mounted read-only into the backend. Model weights are not copied into the image and no retraining is required.

### Build and start

Run these commands from the repository root:

```powershell
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

Both services are healthy after startup. The verified container names are `intellispray-mlops-backend-1` and `intellispray-mlops-frontend-1`. The local image sizes are approximately **1.69 GB** (backend) and **82.1 MB** (frontend).

| Service | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| Backend health | http://localhost:8000/health |

Check backend readiness and frontend connectivity:

```powershell
Invoke-RestMethod http://localhost:8000/health | ConvertTo-Json -Depth 4
Invoke-WebRequest http://localhost:5173/ -UseBasicParsing
```

The health endpoint reports `online`, `model_loaded: true`, and the selected `intellispray_mlops_best.pth` model. Inference is running on CPU. The frontend defaults to **Local Docker** mode; the dashboard, sidebar, architecture card, prediction badge, and history label reflect the selected Demo, Local Docker, or Colab execution mode. Colab mode remains available in Backend Settings.

### Verify real-image prediction and upload handling

Use an actual JPG/PNG/WEBP leaf image for live backend inference. The bundled quick-test illustrations are SVG demo graphics; use them in Demo mode rather than uploading them to the image-only inference API.

```powershell
$image = Get-ChildItem .\sample_images\Tomato___Early_blight -File | Select-Object -First 1
$result = curl.exe -sS -f -F "image=@$($image.FullName)" http://localhost:8000/predict | ConvertFrom-Json
$result | Select-Object disease, confidence, device, model_name, is_simulation
$result.gradcam_image.StartsWith('data:image/png;base64,')
$result.gradcam_overlay.StartsWith('data:image/png;base64,')
```

Verified real-image results: the previously checked leaf returned **Early Blight, 53.82% confidence**; a final browser test on a repository Early Blight image returned **Early Blight, 83.52% confidence**. Both runs generated Grad-CAM heatmaps and overlays. A small text file sent as an image upload returns HTTP **400** with an invalid/unsupported-image detail.

`gradcam_image` visualizes model attention and is not an infection-area measurement. Prediction confidence is image-level model output, not crop severity. Weather/field features are decision-support only; consult field observations and registered product labels. The application does not invent pesticide dosages.

### Confirm model integrity

The two trained checkpoints remain unchanged. Current SHA-256 values:

| Checkpoint | SHA-256 |
| --- | --- |
| `models\intellispray_mlops_best.pth` | `F258CF764AE34365E527EC82FD2E4C58030A237398D496B3FF25523B9D01022B` |
| `models\intellispray_model.pth` | `4032B6AADA49C33E52D6B8805732C2C9362FA55B4AD264372709F3D2F624F3A8` |

Recheck them on Windows with:

```powershell
Get-FileHash .\models\intellispray_mlops_best.pth, .\models\intellispray_model.pth -Algorithm SHA256
```

### Logs and stopping

```powershell
docker compose logs --tail=100 backend
docker compose logs --tail=100 frontend
docker compose stop
docker image ls --format '{{.Repository}}:{{.Tag}} {{.Size}}' | Select-String 'intellispray-mlops-(backend|frontend)'
```

If the backend is unhealthy, check that the selected model file exists and inspect `docker compose logs backend`. For a non-default frontend origin or backend URL, configure `CORS_ORIGINS` and `INTELLISPRAY_BACKEND_URL` before rebuilding. Never place credentials in frontend build arguments.

---

## Phase 8: GitHub Actions CI (verification only)

The [CI workflow](./.github/workflows/ci.yml) runs automatically on pushes and pull requests targeting `main`; it can also be started manually from **GitHub → Actions → CI → Run workflow**. The workflow has three independent jobs:

1. **Backend unit tests:** uses Python 3.11, installs the pinned inference and test requirements, runs `pytest -m unit tests/unit`, and prints coverage in the job log. It writes XML coverage to the runner's temporary directory; no coverage artifact is uploaded.
2. **Frontend build:** uses Node.js 22 and pnpm 9.15.9, installs from `frontend/pnpm-lock.yaml` with `--frozen-lockfile`, and runs the production build.
3. **Docker build verification:** builds the backend and frontend images locally on the runner and confirms both image tags exist. It does not start containers, push images, or deploy the application. The backend image build does not need the model checkpoint because the checkpoint is mounted only at runtime.

Actions are pinned to commit SHAs, workflow permissions are read-only, checkout credentials are not persisted, and pip/pnpm dependency caches are keyed to their requirement/lock files. Each job has a timeout and duplicate runs for the same ref are cancelled. No repository secrets, external artifact storage, container registry, or paid deployment service is configured.

### CI scope and integration-test limitation

The hosted workflow deliberately runs only `tests/unit`. These tests use small generated fixtures and do not require the PlantVillage dataset or trained checkpoints. It does not invoke integration tests and does not report unavailable integration assets as skipped passes.

The integration tests require the local DVC-managed split manifest, processed images, sample images, and trained model checkpoint. The configured DVC remote is a Windows-local directory that GitHub-hosted runners cannot access. To run these tests on a machine with those assets available:

```powershell
.\venv\Scripts\python.exe -m pytest -m integration tests\integration
```

CI is verification only: automated Docker deployment, container runtime health checks, and registry publishing are not implemented.

---

## Phase 9: Local Deployment and Model Monitoring

### Local Docker deployment

The local deployment is an operator-invoked PowerShell script. It does not run from GitHub Actions:

```powershell
.\scripts\deploy-local.ps1
```

The script checks Docker Engine, Compose configuration, and the selected local checkpoint; builds both images; starts the services; and waits for Docker health checks plus the backend model-ready and frontend health endpoints. Both ports remain bound to loopback (`127.0.0.1`), so the application is not exposed publicly.

Before replacing a healthy deployment, the script saves the current backend/frontend image pair under local rollback tags. If a build or health check fails, it restores that pair and verifies it. After a successful deployment, manually roll back with:

```powershell
.\scripts\deploy-local.ps1 -Rollback
```

One previous backend/frontend image pair is tagged for rollback; the script does not prune older image layers. It may recreate service containers, but does not remove monitoring data or use `docker compose down -v`. The named `monitoring-data` Compose volume survives container recreation and ordinary `docker compose down`; removing the volume explicitly would remove local monitoring history.

**This is local automated deployment, not continuous deployment from GitHub.** The GitHub Actions workflow remains CI-only. No self-hosted runner, deployment credential, public tunnel, registry, or GitHub-triggered deploy workflow has been configured. Registering a runner on a personal laptop would expose it to GitHub-controlled jobs and requires separate explicit approval.

### Monitoring architecture and privacy

The FastAPI backend exposes `GET /monitoring`. A local SQLite database is stored at `/app/data/monitoring.sqlite3` in the Compose named volume. It persists across backend container restarts. The backend records total, successful, and failed prediction request counts; successful prediction class, confidence, and inference latency; lifetime class counts and averages; and low-confidence counts (confidence **below 60%**).

The diagnosis and report screens use a separate **70% verification-caution threshold** to prompt expert confirmation. Monitoring counts predictions below **60%** as low confidence. These thresholds serve different UI/operational purposes; neither is a calibrated probability or validated clinical/agronomic cutoff.

For drift analysis, the database retains at most the latest **5,000 successful prediction events**, containing only timestamp, predicted class, confidence, latency, low-confidence flag, and model fingerprint. Failed requests increment counters without storing the request body or failure details. Uploaded image bytes, filenames, weather fields, IP addresses, and request identifiers are not written to monitoring storage or prediction logs. The application's separate browser analysis-history feature retains its existing behavior and is not part of this backend monitoring store.

The SQLite volume is local and is not encrypted by the application; protect it using the laptop's normal disk-access controls. It is not backed up or synchronized to a cloud service.

The initial reference is generated from **673 predictions on the existing DVC-managed validation split** using the selected `intellispray_mlops_best.pth` checkpoint and the same deterministic 224×224 evaluation transforms used for model validation. The measured reference prediction counts are Early Blight **135**, Late Blight **294**, and Healthy **244**. This validation split was also used for model selection, so it is a reproducible technical baseline, not an independent estimate of field-population prevalence. The baseline file records the checkpoint and split-manifest SHA-256 fingerprints:

- Reference: [src/monitoring_reference.json](./src/monitoring_reference.json)
- Reproduce locally when the DVC validation data and checkpoint are available:

```powershell
.\venv\Scripts\python.exe .\scripts\build_monitoring_reference.py
```

The command runs inference only; it does not train or modify the checkpoint. To intentionally create a test-split reference instead, pass `--split test`. The generated file is version-specific; the API reports `baseline_model_mismatch` rather than claiming drift when the loaded checkpoint fingerprint differs.

Drift compares the class distribution of the latest **500** successful predictions for the matching checkpoint with the validation reference using base-2 Jensen–Shannon divergence and 0.5-count smoothing. It reports `insufficient_data` until at least **100** live predictions are available; a divergence of **0.10 or higher** is a review signal. These are operational thresholds, not empirically calibrated guarantees. A detected shift is not evidence of accuracy degradation, disease prevalence, or infection severity. The service does not collect ground-truth labels and does not calculate live accuracy.

The new **MLOps Monitoring** sidebar section shows API/model health, model filename and fingerprint, request counters, class distribution, average confidence and latency, low-confidence count, and drift status. It polls the local backend while open. Demo simulation predictions are explicitly excluded; Colab mode does not provide this local monitoring endpoint and shows an explanatory empty state.

The current model is mounted from the host at the existing `models/intellispray_mlops_best.pth` path. The local DVC remote remains necessary to restore that checkpoint and validation data on another machine; the monitoring volume itself is not part of Git or DVC. MLflow remains local experiment tracking and is not used as a live monitoring database.

## Current Limitations

- The classifier covers three tomato-leaf classes and has not been validated as a field diagnostic; lighting, cultivar, camera, and field conditions may affect results.
- Grad-CAM is an attention visualization, not a lesion-area or infection-severity measurement. The application does not prescribe pesticide dosages.
- Local Docker inference uses CPU. The optional Colab mode requires a user-provided runtime and securely managed ngrok token.
- Dataset image redistribution terms remain unverified; image files are excluded from Git.
- The configured DVC remote is a machine-local directory, so GitHub-hosted Actions cannot run the model- and dataset-dependent integration tests.
- CI builds images but does not deploy containers or publish them to a registry.
- The drift reference and thresholds are initial operational safeguards, not a calibrated statistical guarantee or model-accuracy monitor.
- Monitoring summaries are cumulative for the local Compose volume. If operators replace the model checkpoint, the reference fingerprint is checked, but historical aggregate counters are not automatically reset.
