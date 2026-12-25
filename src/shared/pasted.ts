/** Cells copied from a spreadsheet: tabs between columns, and a new line for each row. */
export function readCells(text: string): string[][] {
  const rows = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n')
  return rows.map((row) => row.split('\t').map((cell) => cell.trim()))
}

/**
 * A number as people write it, such as 1,234.5 or 1 234,5. Null if it is not one. A single comma
 * splits thousands if three figures follow it, unless the reader's language uses it for decimals.
 */
export function readNumber(text: string, decimalComma = false): number | null {
  const plain = text.replace(/[\s\u00a0\u202f]/g, '').replace('−', '-')
  const comma = plain.lastIndexOf(',')
  const point = plain.lastIndexOf('.')
  const thousands =
    /^-?\d{1,3}(,\d{3})+$/.test(plain) && !(decimalComma && comma === plain.indexOf(','))
  const commaIsDecimal = comma > point && !thousands
  const written = commaIsDecimal
    ? plain.replaceAll('.', '').replace(',', '.')
    : plain.replaceAll(',', '')
  return /^-?(\d+\.?\d*|\.\d+)$/.test(written) ? Number(written) : null
}
