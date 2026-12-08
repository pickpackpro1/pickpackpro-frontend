import { useState } from 'react';
import { downloadBoxesExcel } from '../../utils/downloadBoxesExcel';

const DownloadExcelButton = ({ shipmentId, reference, apiBaseUrl = '', buildHeaders, className = '' }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <span className={className}>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          try {
            setBusy(true);
            setError('');
            await downloadBoxesExcel({ shipmentId, reference, apiBaseUrl, headers: buildHeaders() });
          } catch (requestError) {
            setError(requestError?.message || 'Download failed.');
          } finally {
            setBusy(false);
          }
        }}
        className="rounded-lg border border-[#16a34a] px-3 py-1.5 text-xs font-semibold text-[#15803d] hover:bg-green-50 disabled:opacity-60"
      >
        {busy ? 'Preparing…' : 'Download Excel'}
      </button>
      {error ? <span className="ml-2 text-xs text-red-600">{error}</span> : null}
    </span>
  );
};

export default DownloadExcelButton;
