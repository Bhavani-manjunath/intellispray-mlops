/**
 * Dynamic Grad-CAM Canvas Simulation for Client-Side Demo Mode
 *
 * When running in Demo Mode (before the remote PyTorch Colab backend is connected),
 * this utility generates a visual attention heatmap representation on any user-uploaded
 * image to demonstrate how Grad-CAM maps model activations.
 *
 * NOTE: The UI explicitly labels this as simulated attention.
 */

export const generateClientGradCam = (imageElement, category = 'Early Blight') => {
  return new Promise((resolve) => {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const width = imageElement.naturalWidth || imageElement.width || 400;
      const height = imageElement.naturalHeight || imageElement.height || 400;

      canvas.width = width;
      canvas.height = height;

      // Draw dark translucent base
      ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
      ctx.fillRect(0, 0, width, height);

      // Define focal points based on simulated category
      let focalPoints = [];
      if (category === 'Early Blight') {
        focalPoints = [
          { x: width * 0.38, y: height * 0.45, r: width * 0.22, intensity: 1.0 },
          { x: width * 0.62, y: height * 0.58, r: width * 0.18, intensity: 0.85 },
          { x: width * 0.58, y: height * 0.28, r: width * 0.14, intensity: 0.70 }
        ];
      } else if (category === 'Late Blight') {
        focalPoints = [
          { x: width * 0.60, y: height * 0.32, r: width * 0.25, intensity: 1.0 },
          { x: width * 0.30, y: height * 0.60, r: width * 0.24, intensity: 0.90 },
          { x: width * 0.65, y: height * 0.72, r: width * 0.16, intensity: 0.75 }
        ];
      } else {
        // Healthy foliage: diffuse low activations
        focalPoints = [
          { x: width * 0.5, y: height * 0.5, r: width * 0.40, intensity: 0.45 }
        ];
      }

      focalPoints.forEach(({ x, y, r, intensity }) => {
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
        if (category === 'Healthy') {
          gradient.addColorStop(0, `rgba(6, 182, 212, ${0.4 * intensity})`);
          gradient.addColorStop(0.5, `rgba(59, 130, 246, ${0.3 * intensity})`);
          gradient.addColorStop(1, 'rgba(15, 23, 42, 0)');
        } else {
          // Jet colormap: Red -> Orange -> Yellow -> Green -> Cyan -> Transparent
          gradient.addColorStop(0, `rgba(239, 68, 68, ${0.92 * intensity})`);
          gradient.addColorStop(0.25, `rgba(249, 115, 22, ${0.85 * intensity})`);
          gradient.addColorStop(0.50, `rgba(234, 179, 8, ${0.75 * intensity})`);
          gradient.addColorStop(0.75, `rgba(34, 197, 94, ${0.45 * intensity})`);
          gradient.addColorStop(0.90, `rgba(6, 182, 212, ${0.25 * intensity})`);
          gradient.addColorStop(1, 'rgba(15, 23, 42, 0)');
        }
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });

      resolve(canvas.toDataURL('image/png'));
    } catch (err) {
      console.error('Error generating Grad-CAM simulation:', err);
      resolve(null);
    }
  });
};
