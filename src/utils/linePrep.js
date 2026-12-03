import { getScanLineItemId } from './barcodeMatch';

export const prepUrl = (apiBaseUrl, item) => `${apiBaseUrl}/api/shipment-line-items/${encodeURIComponent(getScanLineItemId(item))}/prep`;

export const savePrep = async ({ item, choice, apiBaseUrl, buildHeaders, parseResponse }) => {
  const response = await fetch(prepUrl(apiBaseUrl, item), { method: 'POST', headers: buildHeaders(true), body: JSON.stringify(choice) });
  await parseResponse(response);
};
