// Calculates the area marked by the user as affected relative to the outlined leaf.
export function calculateMarkedLeafArea(leafPolygon, lesionPolygons) {
  if (leafPolygon?.length < 3 || !lesionPolygons?.some((polygon) => polygon.length >= 3)) return null;

  const size = 1000;
  const leafCanvas = document.createElement('canvas');
  const lesionCanvas = document.createElement('canvas');
  leafCanvas.width = lesionCanvas.width = size;
  leafCanvas.height = lesionCanvas.height = size;
  const leafContext = leafCanvas.getContext('2d', { willReadFrequently: true });
  const lesionContext = lesionCanvas.getContext('2d', { willReadFrequently: true });

  const fillPolygon = (context, polygon) => {
    context.beginPath();
    polygon.forEach(([x, y], index) => {
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.fill();
  };

  leafContext.fillStyle = '#fff';
  fillPolygon(leafContext, leafPolygon);
  lesionContext.fillStyle = '#fff';
  lesionPolygons.filter((polygon) => polygon.length >= 3).forEach((polygon) => fillPolygon(lesionContext, polygon));

  const leafMask = leafContext.getImageData(0, 0, size, size).data;
  const lesionMask = lesionContext.getImageData(0, 0, size, size).data;
  let leafPixels = 0;
  let markedPixels = 0;
  for (let i = 3; i < leafMask.length; i += 4) {
    if (leafMask[i] === 0) continue;
    leafPixels++;
    if (lesionMask[i] > 0) markedPixels++;
  }
  if (!leafPixels) return null;
  return Number(((markedPixels / leafPixels) * 100).toFixed(1));
}
