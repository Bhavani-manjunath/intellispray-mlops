import React, { useRef, useState } from 'react';
import { INDIA_REGIONS, sampledIncidence, toSquareMetres } from '../../utils/fieldPlanning';

export default function FieldAssessment({ value, onChange, disabled }) {
  const input = useRef(null), revision = useRef(0);
  const [error, setError] = useState('');
  const update = (key, data) => onChange({ ...value, [key]: data });
  const incidence = sampledIncidence(value.surveyed, value.affected);
  const area = toSquareMetres(value.area, value.areaUnit);
  async function upload(event) {
    const files = Array.from(event.target.files || []), token = ++revision.current;
    event.target.value = '';
    if (files.length > 3 || files.some(f => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 5 * 1024 * 1024)) {
      setError('Choose up to three JPG, PNG or WebP field photos, each below 5 MB.'); return;
    }
    try {
      const photos = await Promise.all(files.map(file => new Promise((resolve, reject) => {
        const reader = new FileReader(); reader.onerror = () => reject(new Error('Could not read a field photo.'));
        reader.onload = () => resolve({ name: file.name, dataUrl: reader.result }); reader.readAsDataURL(file);
      })));
      if (token === revision.current) { update('photos', photos); setError(''); }
    } catch (e) { setError(e.message); }
  }
  const inputClass = 'mt-1 w-full border border-slate-300 rounded-lg p-2 text-sm bg-white';
  return <section className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-4">
    <div><h3 className="font-bold text-slate-800">Field details & scouting</h3>
      <p className="text-sm text-slate-600 mt-1">Tomato crops across India. Add a field overview alongside your close-up leaf image.</p></div>
    <fieldset disabled={disabled} className="space-y-4 disabled:opacity-60">
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="text-sm">State / union territory<select className={inputClass} value={value.state} onChange={e => update('state', e.target.value)}><option value="">Select state</option>{INDIA_REGIONS.map(s => <option key={s}>{s}</option>)}</select></label>
        <label className="text-sm">District<input className={inputClass} value={value.district} onChange={e => update('district', e.target.value)} /></label>
        <label className="text-sm">Tomato crop stage<select className={inputClass} value={value.stage} onChange={e => update('stage', e.target.value)}><option value="">Select crop stage</option>{['Nursery', 'Vegetative', 'Flowering', 'Fruiting', 'Harvesting'].map(s => <option key={s}>{s}</option>)}</select></label>
        <label className="text-sm">Area unit<select className={inputClass} value={value.areaUnit} onChange={e => update('areaUnit', e.target.value)}><option value="acre">Acres</option><option value="hectare">Hectares</option><option value="sqm">Square metres</option></select></label>
        <label className="text-sm">Total field area<input type="number" min="0" step="any" className={inputClass} value={value.area} onChange={e => update('area', e.target.value)} /></label>
        <label className="text-sm">Area intended for treatment<input type="number" min="0" step="any" className={inputClass} value={value.treatmentArea} onChange={e => update('treatmentArea', e.target.value)} /></label>
      </div>
      {area && <p className="text-xs text-slate-600">Total field: {(area / 10000).toFixed(4)} hectares. Select treatment area from field assessment, not from a leaf’s discoloration percentage.</p>}
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-sm">Plants inspected across the field (optional)<input type="number" min="1" step="1" className={inputClass} value={value.surveyed} onChange={e => update('surveyed', e.target.value)} /></label>
        <label className="text-sm">Inspected plants with symptoms (optional)<input type="number" min="0" step="1" className={inputClass} value={value.affected} onChange={e => update('affected', e.target.value)} /></label>
      </div>
      {(value.surveyed !== '' || value.affected !== '') && <p className="text-sm text-emerald-900" role="status">{incidence === null ? 'Enter whole plant counts; symptomatic plants cannot exceed inspected plants.' : `Observed sample incidence: ${incidence.toFixed(1)}% of inspected plants. This is a manual scouting observation, not whole-field severity or an AI field estimate.`}</p>}
      <div><input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={upload} className="hidden" aria-label="Upload field overview photos" />
        <button type="button" onClick={() => input.current.click()} className="border border-emerald-700 text-emerald-800 rounded-lg px-4 py-2 text-sm">Add / replace field overview photos</button>
        <p className="text-xs text-slate-500 mt-2">Up to 3 photos. Field photos are context only; the leaf model does not estimate field infection. Previews stay in this session; history saves filenames only.</p>
        {value.photos?.length > 0 && <div className="flex flex-wrap gap-3 mt-3">{value.photos.map((photo, i) => <figure key={i} className="w-36">{photo.dataUrl ? <img src={photo.dataUrl} alt={`Field overview ${i + 1}`} className="w-36 h-24 object-cover rounded-lg" /> : <p className="text-xs bg-slate-100 p-2">Photo preview not stored</p>}<figcaption className="text-xs break-all mt-1">{photo.name}</figcaption></figure>)}<button type="button" className="text-sm text-red-700" onClick={() => { revision.current++; update('photos', []); }}>Remove photos</button></div>}
        {error && <p role="alert" className="text-sm text-red-700 mt-2">{error}</p>}
      </div>
    </fieldset>
  </section>;
}
