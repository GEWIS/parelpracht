/**
 * Convert rows to a CSV file that Excel splits into columns regardless of the user's regional
 * settings. Excel only does this for tab-separated UTF-16, and expects commas or semicolons
 * depending on the region otherwise.
 * @param rows Rows of the file, including the header
 */
export default function toCsv(rows: string[][]): Buffer {
  const lines = rows.map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join('\t'));
  return Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf16le');
}
