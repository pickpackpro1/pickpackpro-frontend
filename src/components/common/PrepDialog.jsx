import { useEffect, useState } from 'react';
import { prepUrl } from '../../utils/linePrep';
import { getScanLineItemName, getScanLineItemSku, getScanLineItemFnsku } from '../../utils/barcodeMatch';

const choiceClass = (active) =>
  `rounded-lg border px-4 py-4 text-base font-semibold ${active ? 'border-[#ff6900] bg-[#ff6900] text-white' : 'border-gray-300 text-gray-700'}`;

// First screen after a scan: is this product prepped, and does it need any other services?
const PrepDialog = ({ item, matchedBy, onNext, onCancel, apiBaseUrl = '', buildHeaders, parseResponse }) => {
  const [prepped, setPrepped] = useState(true);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [extras, setExtras] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const payload = await parseResponse(await fetch(prepUrl(apiBaseUrl, item), { headers: buildHeaders() }));
        const next = payload?.data ?? payload;
        if (cancelled) return;
        setData(next);
        setExtras((next?.services || []).filter((service) => service.addedByStaff).map((service) => service.code));
      } catch (requestError) {
        if (!cancelled) setError(requestError?.message || 'Could not load the services.');
      }
    })();
    return () => {
      cancelled = true;
    };
    // Runs once per scanned product; the dialog is remounted (keyed) for each new scan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requested = (data?.services || []).filter((service) => !service.addedByStaff);
  const addable = (data?.addable || []).filter((service) => !requested.some((row) => row.code === service.code));
  const toggle = (code) => setExtras((current) => (current.includes(code) ? current.filter((other) => other !== code) : [...current, code]));

  return (
    <div className="fixed inset-x-0 top-0 z-[160] flex h-[100dvh] items-center justify-center bg-black/45 p-3">
      <div className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="border-b border-gray-100 px-6 py-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#ff6900]">Scanned · matched by {matchedBy}</p>
          <h2 className="mt-1 text-lg font-semibold text-[#132347]">{getScanLineItemName(item)}</h2>
          <p className="mt-1 text-sm text-gray-500">
            SKU {getScanLineItemSku(item) || '-'} · FNSKU {getScanLineItemFnsku(item) || '-'}
          </p>
        </div>

        <div className="space-y-4 px-6 py-5">
          <p className="text-base font-semibold text-gray-900">Is this product prepped?</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={prepped} onClick={() => setPrepped(true)} className={choiceClass(prepped)}>
              Yes
            </button>
            <button type="button" aria-pressed={!prepped} onClick={() => setPrepped(false)} className={choiceClass(!prepped)}>
              No
            </button>
          </div>

          {requested.length ? (
            <p className="text-sm text-gray-600">Client asked for: {requested.map((service) => service.name).join(', ')}</p>
          ) : null}

          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((current) => !current)}
            className="flex w-full items-center justify-between rounded-lg border border-gray-300 px-4 py-3 text-sm font-semibold text-[#132347]"
          >
            <span>Other services{extras.length ? ` (${extras.length} added)` : ''}</span>
            <span>{open ? '▲' : '▼'}</span>
          </button>
          {open ? (
            <div className="space-y-2">
              {!data && !error ? <p className="text-sm text-gray-500">Loading…</p> : null}
              {addable.map((service) => (
                <label key={service.code} className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-3 text-sm">
                  <input type="checkbox" className="h-5 w-5 accent-[#ff6900]" checked={extras.includes(service.code)} onChange={() => toggle(service.code)} />
                  {service.name}
                </label>
              ))}
              <p className="text-[11px] text-gray-500">Added services are charged to the client per unit.</p>
            </div>
          ) : null}
          {error ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{error}</p> : null}
        </div>
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-gray-100 px-4 py-3">
          <button type="button" onClick={onCancel} className="rounded-lg border border-gray-300 px-4 py-3 text-sm font-semibold text-gray-700">
            Cancel
          </button>
          <button
            type="button"
            disabled={!data && !error}
            // If the services never loaded, don't send a list that would wipe ones added earlier.
            onClick={() => onNext(data ? { prepped, extraServices: extras } : null)}
            className="rounded-lg bg-[#ff6900] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrepDialog;
