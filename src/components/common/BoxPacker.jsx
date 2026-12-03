import { forwardRef, useImperativeHandle, useState } from 'react';
import { showToast } from '../../utils/toast';
import { HEAVY_PACKAGE_THRESHOLD_KG, MAX_FBA_BOX_WEIGHT_KG } from '../../utils/boxWeight';

// The box on the packing bench. It opens by itself with the first scanned product, collects units as
// staff scan, and "Box complete" saves it to the shipment. Kept on the device so a refresh loses nothing.
const storageKey = (shipmentId) => `ppp-open-box-${shipmentId}`;

const readOpenBox = (shipmentId) => {
  try {
    const rows = JSON.parse(localStorage.getItem(storageKey(shipmentId)) || '[]');
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
};

const writeOpenBox = (shipmentId, rows) => {
  try {
    if (rows.length) localStorage.setItem(storageKey(shipmentId), JSON.stringify(rows));
    else localStorage.removeItem(storageKey(shipmentId));
  } catch {
    // Private browsing: the box then only lasts until the page closes.
  }
};

const inputClass = 'w-full rounded-lg border border-gray-200 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-[#ff6900]';
const labelClass = 'mb-1 block text-[11px] font-semibold uppercase tracking-wide text-gray-500';
const emptyForm = { boxNumber: '', length: '', width: '', height: '', weight: '', pallet: '', reason: '' };

const BoxPacker = forwardRef(function BoxPacker({ shipmentId, lineItemId, sku, name, defaultUnits, prepped, apiBaseUrl, buildHeaders, parseResponse }, ref) {
  const [rows, setRows] = useState(() => readOpenBox(shipmentId));
  // A rescan adds to what is already in the box instead of replacing it.
  const [units, setUnits] = useState(() => {
    const inBox = readOpenBox(shipmentId).find((row) => row.lineItemId === lineItemId)?.quantity || 0;
    return String(inBox + (Number(defaultUnits) || 0));
  });
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const thisUnits = units;
  const others = rows.filter((row) => row.lineItemId !== lineItemId);
  const withCurrent = () => {
    const quantity = Number(thisUnits);
    return Number.isInteger(quantity) && quantity > 0 ? [...others, { lineItemId, sku, name, quantity, prepped }] : others;
  };
  const save = (next) => {
    setRows(next);
    writeOpenBox(shipmentId, next);
  };

  // "Scan next" keeps this product in the open box.
  useImperativeHandle(ref, () => ({ keep: () => save(withCurrent()) }));

  const shown = withCurrent();
  const total = shown.reduce((sum, row) => sum + row.quantity, 0);
  const set = (key) => (event) => {
    setError('');
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };
  const overLimit = Number(form?.weight) > MAX_FBA_BOX_WEIGHT_KG;

  const complete = async () => {
    if (!form || saving) return;
    if (!rows.length) return setError('The box is empty.');
    const numbers = [form.length, form.width, form.height, form.weight].map(Number);
    if (numbers.some((value) => !(value > 0))) return setError('Enter length, width, height and weight.');
    if (overLimit && !form.reason.trim()) return setError(`Over ${MAX_FBA_BOX_WEIGHT_KG} kg: give a reason, or take some units out.`);
    const [length, width, height, weight] = numbers;
    const items = rows.map((row) => ({ shipmentItemId: row.lineItemId, quantity: row.quantity }));
    try {
      setSaving(true);
      const response = await fetch(`${apiBaseUrl}/api/shipments/${encodeURIComponent(shipmentId)}/boxes`, {
        method: 'POST',
        headers: buildHeaders(true),
        body: JSON.stringify({
          boxType: 'box',
          lengthCm: length,
          widthCm: width,
          heightCm: height,
          weightKg: weight,
          ...(form.boxNumber.trim() ? { boxNumber: form.boxNumber.trim() } : {}),
          ...(form.pallet.trim() ? { palletNumber: form.pallet.trim() } : {}),
          ...(overLimit ? { weightOverride: true, weightOverrideReason: form.reason.trim() } : {}),
          items,
        }),
      });
      await parseResponse(response);
      showToast('success', `Box saved: ${rows.reduce((sum, row) => sum + row.quantity, 0)} units.`);
      save([]);
      setUnits('0');
      setForm(null);
    } catch (requestError) {
      setError(requestError?.message || 'Could not save the box.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg border border-[#d9e3f2] bg-[#f5f9ff] p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#132347]">
        Open box · {total} units · {shown.length} product{shown.length === 1 ? '' : 's'}
      </p>
      <label className="mt-2 block">
        <span className={labelClass}>Units of this product in the box</span>
        <input className={inputClass} type="number" inputMode="numeric" min="0" step="1" value={thisUnits} onChange={(event) => setUnits(event.target.value)} />
      </label>
      <button
        type="button"
        disabled={!shown.length}
        onClick={() => {
          save(shown);
          setError('');
          setForm({ ...emptyForm });
        }}
        className="mt-2 w-full rounded-lg bg-[#132347] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
      >
        Box complete
      </button>

      {form ? (
        <div className="fixed inset-x-0 top-0 z-[180] flex h-[100dvh] items-center justify-center bg-black/50 p-3">
          <div className="max-h-full w-full max-w-md space-y-3 overflow-y-auto rounded-xl bg-white p-5">
            <h3 className="text-lg font-semibold text-[#132347]">Box complete</h3>
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 text-sm">
              {rows.map((row) => (
                <li key={row.lineItemId} className="flex items-center gap-2 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate">{row.name || row.sku}</span>
                  {row.prepped === false ? <span className="rounded bg-red-50 px-1.5 text-[10px] font-semibold uppercase text-red-700">Not prepped</span> : null}
                  <span className="font-semibold">× {row.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Take ${row.sku} out`}
                    onClick={() => {
                      save(rows.filter((other) => other.lineItemId !== row.lineItemId));
                      if (row.lineItemId === lineItemId) setUnits('0');
                    }}
                    className="px-2 text-lg text-gray-400"
                  >
                    &times;
                  </button>
                </li>
              ))}
            </ul>
            <label className="block">
              <span className={labelClass}>Box number (optional)</span>
              <input className={inputClass} value={form.boxNumber} onChange={set('boxNumber')} placeholder="Leave empty to number automatically" />
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['length', 'width', 'height'].map((key) => (
                <label key={key} className="block">
                  <span className={labelClass}>{key} cm</span>
                  <input className={inputClass} type="number" inputMode="decimal" min="0" step="0.1" value={form[key]} onChange={set(key)} />
                </label>
              ))}
            </div>
            <label className="block">
              <span className={labelClass}>Weight kg</span>
              <input className={inputClass} type="number" inputMode="decimal" min="0" step="0.01" value={form.weight} onChange={set('weight')} />
            </label>
            {Number(form.weight) > HEAVY_PACKAGE_THRESHOLD_KG && !overLimit ? (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Mark this box “Heavy Package”.</p>
            ) : null}
            {overLimit ? (
              <label className="block">
                <span className={labelClass}>Reason for going over {MAX_FBA_BOX_WEIGHT_KG} kg</span>
                <input className={inputClass} value={form.reason} onChange={set('reason')} />
              </label>
            ) : null}
            <label className="block">
              <span className={labelClass}>Pallet number (optional)</span>
              <input className={inputClass} value={form.pallet} onChange={set('pallet')} />
            </label>
            {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={saving} onClick={() => setForm(null)} className="rounded-lg border border-gray-300 px-4 py-3 text-sm font-semibold text-gray-700">
                Back
              </button>
              <button type="button" disabled={saving} onClick={complete} className="rounded-lg bg-[#ff6900] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? 'Saving…' : 'Save box'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
});

export default BoxPacker;
