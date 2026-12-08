// Downloads the shipment's box sheet (weights, sizes, SKUs, quantities, discrepancies) as .xlsx.
export const downloadBoxesExcel = async ({ shipmentId, reference, apiBaseUrl = '', headers = {} }) => {
  const response = await fetch(`${apiBaseUrl}/api/shipments/${encodeURIComponent(shipmentId)}/boxes/export`, { headers });
  if (!response.ok) {
    let message = 'Could not download the Excel sheet.';
    try {
      message = (await response.json())?.error?.message || (await response.json())?.message || message;
    } catch {
      // keep the default message
    }
    throw new Error(message);
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = `${reference || shipmentId}-boxes.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
