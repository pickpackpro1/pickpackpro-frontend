const text = (value) => String(value ?? '').trim();

// A 12/13-digit SKU with a valid check digit is the product's own UPC/EAN/ISBN.
const isRetailBarcode = (value) => {
  if (!/^\d{12,13}$/.test(value)) return false;
  const digits = value.padStart(13, '0').split('').map(Number);
  const sum = digits.slice(0, 12).reduce((total, digit, index) => total + digit * (index % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === digits[12];
};

// Barcode for a shipment line: what was given, else the saved product's, else the SKU if it is one.
export const resolveBarcode = (given, product, sku) =>
  text(given) || text(product?.barcode) || (isRetailBarcode(text(sku)) ? text(sku) : '');
