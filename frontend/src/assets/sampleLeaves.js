const svgToDataUri = (svg) =>
  `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;

const leafOutline = Array.from({ length: 73 }, (_, index) => {
  const angle = -Math.PI / 2 + (index / 72) * Math.PI * 2;
  const edge = 0.96 + 0.04 * Math.cos(angle * 16);
  const x = 200 + 118 * Math.cos(angle) * edge;
  const y = 200 + 166 * Math.sin(angle);
  return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
}).join(' ') + ' Z';

const createVeins = () => {
  const branches = [0.18, 0.32, 0.46, 0.6, 0.74, 0.86]
    .map((position) => {
      const y = 350 - position * 286;
      const width = 91 * Math.sin(Math.PI * position);
      return [-1, 1].map((direction) => {
        const endX = 200 + direction * width;
        const controlX = 200 + direction * width * 0.55;
        return `<path d="M200 ${y.toFixed(1)} Q${controlX.toFixed(1)} ${(y - 5).toFixed(1)} ${endX.toFixed(1)} ${(y - 22).toFixed(1)}" />`;
      }).join('');
    })
    .join('');

  return `<g fill="none" stroke="currentColor" stroke-linecap="round">
    <path d="M200 365 C197 270 203 135 200 36" stroke-width="4" />
    ${branches}
  </g>`;
};

const earlyBlightMarks = [
  [151, 155, 18],
  [242, 226, 13],
  [221, 100, 10],
  [112, 253, 8]
].map(([x, y, radius]) => `
  <g>
    <circle cx="${x}" cy="${y}" r="${radius + 8}" fill="#e8bd45" opacity=".55" />
    <circle cx="${x}" cy="${y}" r="${radius}" fill="#81502d" opacity=".9" />
    <circle cx="${x}" cy="${y}" r="${(radius * 0.58).toFixed(1)}" fill="#38251a" />
    <circle cx="${x}" cy="${y}" r="${(radius * 0.78).toFixed(1)}" fill="none" stroke="#4b3020" stroke-width="2" />
  </g>
`).join('');

const irregularMark = (cx, cy, rx, ry, seed) => {
  const points = Array.from({ length: 10 }, (_, index) => {
    const angle = (index / 10) * Math.PI * 2;
    const variation = 0.82 + 0.14 * Math.sin(seed + index * 2.3);
    return `${(cx + Math.cos(angle) * rx * variation).toFixed(1)},${(cy + Math.sin(angle) * ry * variation).toFixed(1)}`;
  });
  return `M${points.join(' L')} Z`;
};

const lateBlightMarks = [
  [245, 139, 34, 43, 0.8],
  [135, 231, 28, 35, 2.1],
  [251, 285, 23, 18, 3.4]
].map(([x, y, rx, ry, seed]) => `
  <path d="${irregularMark(x, y, rx, ry, seed)}" fill="#57483b" stroke="#d7d2b7" stroke-width="3" opacity=".92" />
`).join('');

const createLeafSvg = ({ id, category, colors }) => {
  const marks = category === 'Early Blight'
    ? earlyBlightMarks
    : category === 'Late Blight'
      ? lateBlightMarks
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="Synthetic ${category} demo illustration">
    <defs>
      <linearGradient id="blade-${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${colors.light}" />
        <stop offset="1" stop-color="${colors.dark}" />
      </linearGradient>
      <clipPath id="clip-${id}"><path d="${leafOutline}" /></clipPath>
    </defs>
    <rect width="400" height="400" rx="24" fill="#f3f6ef" />
    <path d="${leafOutline}" fill="url(#blade-${id})" stroke="${colors.vein}" stroke-width="3" />
    <path d="M200 356 C197 372 194 385 188 400" fill="none" stroke="${colors.vein}" stroke-width="7" stroke-linecap="round" />
    <g clip-path="url(#clip-${id})" color="${colors.vein}" opacity=".72">
      ${createVeins()}
    </g>
    <g>${marks}</g>
  </svg>`;
};

const createGradCamSvg = ({ id, category }) => {
  const hotspots = category === 'Early Blight'
    ? '<circle cx="151" cy="155" r="65" /><circle cx="242" cy="226" r="52" /><circle cx="221" cy="100" r="40" />'
    : category === 'Late Blight'
      ? '<ellipse cx="245" cy="139" rx="78" ry="70" /><ellipse cx="135" cy="231" rx="67" ry="74" /><circle cx="251" cy="285" r="44" />'
      : '<ellipse cx="200" cy="200" rx="126" ry="154" opacity=".46" />';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="Synthetic demo attention illustration">
    <defs>
      <radialGradient id="heat-${id}">
        <stop offset="0" stop-color="#ef4444" stop-opacity=".88" />
        <stop offset=".35" stop-color="#f59e0b" stop-opacity=".7" />
        <stop offset=".7" stop-color="#22c55e" stop-opacity=".4" />
        <stop offset="1" stop-color="#2563eb" stop-opacity=".04" />
      </radialGradient>
    </defs>
    <g fill="url(#heat-${id})">${hotspots}</g>
  </svg>`;
};

const createSample = (sample) => ({
  id: sample.id,
  name: sample.name,
  category: sample.category,
  pathogen: sample.pathogen,
  filename: sample.filename,
  description: sample.description,
  image: svgToDataUri(createLeafSvg(sample)),
  gradcam: svgToDataUri(createGradCamSvg(sample)),
  mockConfidence: sample.mockConfidence,
  probabilities: sample.probabilities,
  defaultWeather: sample.defaultWeather
});

export const SAMPLE_LEAVES = [
  createSample({
    id: 'early_blight',
    name: 'Early Blight Sample',
    category: 'Early Blight',
    pathogen: 'Alternaria solani',
    filename: 'tomato_early_blight_sample_01.jpg',
    description: 'Programmatically generated demonstration with concentric spots and yellow halos.',
    colors: { light: '#76a64a', dark: '#32643c', vein: '#b2cf83' },
    mockConfidence: 96.4,
    probabilities: { 'Early Blight': 96.4, 'Late Blight': 2.5, Healthy: 1.1 },
    defaultWeather: { temperature: 24, humidity: 68, windSpeed: 9, rainfall: 0 }
  }),
  createSample({
    id: 'late_blight',
    name: 'Late Blight Sample',
    category: 'Late Blight',
    pathogen: 'Phytophthora infestans',
    filename: 'tomato_late_blight_sample_02.jpg',
    description: 'Programmatically generated demonstration with irregular dark marks and pale borders.',
    colors: { light: '#719348', dark: '#304c35', vein: '#abc17a' },
    mockConfidence: 97.8,
    probabilities: { 'Early Blight': 1.8, 'Late Blight': 97.8, Healthy: 0.4 },
    defaultWeather: { temperature: 18, humidity: 86, windSpeed: 12, rainfall: 0 }
  }),
  createSample({
    id: 'healthy',
    name: 'Healthy Foliage Sample',
    category: 'Healthy',
    pathogen: 'Solanum lycopersicum (Vigorous)',
    filename: 'tomato_healthy_leaf_sample_03.jpg',
    description: 'Programmatically generated demonstration with uniform green coloring.',
    colors: { light: '#83c85b', dark: '#36854a', vein: '#d0e7a0' },
    mockConfidence: 99.2,
    probabilities: { 'Early Blight': 0.5, 'Late Blight': 0.3, Healthy: 99.2 },
    defaultWeather: { temperature: 23, humidity: 55, windSpeed: 8, rainfall: 0 }
  })
];
