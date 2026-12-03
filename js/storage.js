import { STORAGE_KEY } from "./assessment-data.js";

export function saveLocalReport(storage, report) {
  try {
    if (!storage || typeof storage.setItem !== "function") throw new Error("Browser storage is unavailable.");
    storage.setItem(STORAGE_KEY, JSON.stringify(report));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Unable to save to local browser storage." };
  }
}

export function loadLocalReport(storage) {
  try {
    if (!storage || typeof storage.getItem !== "function") throw new Error("Browser storage is unavailable.");
    const serialized = storage.getItem(STORAGE_KEY);
    if (serialized === null) return { ok: false, empty: true, error: "No locally saved report was found." };
    return { ok: true, value: JSON.parse(serialized) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Unable to read local browser storage." };
  }
}

export function deleteLocalReport(storage) {
  try {
    if (!storage || typeof storage.removeItem !== "function") throw new Error("Browser storage is unavailable.");
    storage.removeItem(STORAGE_KEY);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Unable to delete local browser data." };
  }
}
