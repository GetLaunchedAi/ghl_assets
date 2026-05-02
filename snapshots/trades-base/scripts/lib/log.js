// log.js
// Plain console logger with ISO timestamp prefix and a 4-letter status code.
// No emoji. Stable column widths so output greps cleanly.

function ts() {
  return new Date().toISOString();
}

function fmt(code, args) {
  // Stringify objects defensively so callers can pass any mix.
  const parts = args.map((a) => {
    if (a instanceof Error) return a.stack || a.message;
    if (typeof a === 'object' && a !== null) {
      try { return JSON.stringify(a); } catch (e) { return String(a); }
    }
    return String(a);
  });
  return `${ts()} ${code} ${parts.join(' ')}`;
}

const log = {
  info:    (...args) => console.log(fmt('INFO', args)),
  success: (...args) => console.log(fmt(' OK ', args)),
  warn:    (...args) => console.log(fmt('WARN', args)),
  error:   (...args) => console.error(fmt(' ER ', args)),
};

module.exports = log;
