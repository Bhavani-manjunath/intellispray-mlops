# IntelliSpray AI

**Tomato Leaf Disease Classification and Field-Aware Spray Decision Support**

IntelliSpray AI is a prototype that combines a tomato leaf image classifier with visual explanation and field-planning context. It classifies an uploaded leaf image as **Early Blight**, **Late Blight**, or **Healthy**. Grad-CAM displays image regions that influenced the model prediction. The interface also provides field scouting inputs, weather context, and product-label references.

## What the prototype does

- Classifies a tomato leaf image with a MobileNetV2 model.
- Displays class scores for the uploaded image. These are not field prevalence or calibrated disease probabilities.
- Shows a Grad-CAM attention map. The heatmap is not a lesion segmentation mask or a measurement of infected area.
- Supports manual marking of visible damaged patches within an outlined leaf region. This image-based estimate is separate from the model classification and does not represent whole-field infection.
- Presents field and weather inputs as decision-support context; it does not issue a pesticide prescription or invent application rates.

## Repository contents

- `src/` — React application source.
- `backend/colab_backend_template.py` — FastAPI inference server intended to run in Google Colab.
- `backend/requirements.txt` — Python packages used by the Colab server.
- `models/intellispray_model.pth` — MobileNetV2 model weights.
- `package.json` and `pnpm-lock.yaml` — frontend dependencies and lockfile.

## Run the frontend locally

Requires Node.js 18 or later and npm (or pnpm).

```bash
npm install
npm run dev
```

Open the local address printed by Vite, usually `http://localhost:5173`.

Create a production build with:

```bash
npm run build
```

The built site is written to `dist/`.

## Connect the live model backend

The frontend can be used in its labeled demo mode without a running backend. For live inference, the backend template runs in a Google Colab session and exposes a temporary ngrok URL.

1. Open `models/intellispray_model.pth` and download it to your computer.
2. Open the backend template in `backend/colab_backend_template.py` and follow its Google Colab instructions.
3. Upload the model file to the Colab session as `/content/intellispray_model.pth`.
4. Add your own ngrok authentication token in the Colab session only. **Never commit a real token or secret to GitHub.**
5. Run the backend cell and copy the generated ngrok URL.
6. In the web app settings, select the Colab backend, paste the URL, test the connection, and save it.

Colab sessions and their ngrok URLs are temporary. Live inference is available only while the Colab session is running. The deployed frontend can still open in demo mode when the backend is offline.

## Deploy the frontend

This is a Vite static site and can be deployed on Vercel or Netlify by connecting this GitHub repository. Use:

- Build command: `npm run build`
- Output directory: `dist`
- Root directory: `.`

The deployment hosts the frontend only; it does not keep the Colab inference server running.

## Team collaboration

Use this shared repository as the team project repository and invite the other team member as a collaborator. Both students can submit this repository URL to the college; include each student’s GitHub profile link if the sheet requests individual links. Add a short contribution summary for each member here before final submission.

## Scope and limitations

This is an academic prototype, not a validated diagnostic or pesticide recommendation service. Model scores describe the uploaded image only. Field prevalence, disease severity across a crop, and treatment need require field inspection and suitable validation. Always confirm local guidance and the exact registered product label before any real application.
