// Values in the results CSV. Pure: no database, no request.

// "2026-12-15 12:47:27" in UTC: spreadsheets read it as a date and time, and it
// sorts correctly even as plain text.
function formatCsvTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 19).replace('T', ' ');
}

module.exports = { formatCsvTime };
