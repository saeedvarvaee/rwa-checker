export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

export function formatScore(value) {
  if (!Number.isFinite(value) || value < 0 || value > 100) throw new RangeError("Score must be finite and between 0 and 100.");
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function createAssessmentId(date = new Date()) {
  const timestamp = date.toISOString().replace(/[-:.TZ]/g, "");
  const randomPart = globalThis.crypto?.randomUUID?.().replaceAll("-", "").slice(0, 8) ?? "localrun";
  return `RWA-${timestamp}-${randomPart}`;
}
