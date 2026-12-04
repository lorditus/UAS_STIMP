/** Format nominal rupiah dengan pemisah ribuan Indonesia. */
export function formatRupiah(value: number | string | null | undefined): string {
  const numericValue = typeof value === 'number'
    ? value
    : Number(String(value ?? '').replace(/[^0-9-]/g, ''));
  const safeValue = Number.isFinite(numericValue) ? Math.round(numericValue) : 0;
  const grouped = String(Math.abs(safeValue)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${safeValue < 0 ? '-Rp ' : 'Rp '}${grouped}`;
}

/** Format input nominal: 150000 menjadi 150.000. */
export function formatPriceInput(value: string | number): string {
  const digits = String(value).replace(/\D/g, '');
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Ambil angka murni dari input yang sudah memiliki pemisah ribuan. */
export function parsePriceInput(value: string | number): number {
  const digits = String(value).replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}
