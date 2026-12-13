/**
 * Formats one CSV cell. Quotes are doubled, and a value that starts like a
 * spreadsheet formula gets a leading apostrophe, because referrers come from
 * visitors and must not run as formulas when the file is opened.
 * @param {unknown} value
 * @returns {string}
 */
export const csvCell = (value) => {
  let text = value instanceof Date ? value.toISOString() : String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

/**
 * @param {unknown[]} values
 * @returns {string}
 */
export const csvRow = (values) => values.map(csvCell).join(',');
