import test from "node:test";
import assert from "node:assert/strict";
import { saveLocalReport, loadLocalReport, deleteLocalReport } from "../js/storage.js";

class MemoryStorage {
  #items = new Map();
  setItem(key, value) { this.#items.set(key, String(value)); }
  getItem(key) { return this.#items.has(key) ? this.#items.get(key) : null; }
  removeItem(key) { this.#items.delete(key); }
}

const report = { type: "rwa-checker-report", assessmentId: "RWA-TEST-00000001" };

test("local report save, load and delete work with browser-like storage", () => {
  const storage = new MemoryStorage();
  assert.equal(saveLocalReport(storage, report).ok, true);
  assert.deepEqual(loadLocalReport(storage).value, report);
  assert.equal(deleteLocalReport(storage).ok, true);
  assert.equal(loadLocalReport(storage).empty, true);
});

test("unavailable storage is handled without throwing", () => {
  assert.equal(saveLocalReport(null, report).ok, false);
  assert.equal(loadLocalReport(null).ok, false);
  assert.equal(deleteLocalReport(null).ok, false);
});

test("quota and security exceptions are caught for write, read and delete", () => {
  const writeFailure = { setItem() { throw new DOMException("Quota exceeded", "QuotaExceededError"); } };
  const readFailure = { getItem() { throw new DOMException("Blocked", "SecurityError"); } };
  const deleteFailure = { removeItem() { throw new DOMException("Blocked", "SecurityError"); } };
  assert.equal(saveLocalReport(writeFailure, report).ok, false);
  assert.match(loadLocalReport(readFailure).error, /Blocked/);
  assert.match(deleteLocalReport(deleteFailure).error, /Blocked/);
});

test("malformed saved JSON is returned as an error instead of crashing the app", () => {
  const storage = new MemoryStorage();
  storage.setItem("rwa-checker:report:v1", "{invalid");
  const result = loadLocalReport(storage);
  assert.equal(result.ok, false);
  assert.match(result.error, /JSON/);
});
