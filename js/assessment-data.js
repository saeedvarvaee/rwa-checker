export const ANSWERS = [
  { value: "no", label: "No / Not implemented", score: 0 },
  { value: "partial", label: "Partially implemented", score: 50 },
  { value: "yes", label: "Yes / documented", score: 100 },
  { value: "unknown", label: "Unknown / not verified", score: 0 }
];

export const EVIDENCE_STATES = [
  { value: "self-reported", label: "Self-reported only" },
  { value: "document-supported", label: "Document-supported (not checked by this tool)" },
  { value: "independently-verified", label: "Independently verified (user declaration)" },
  { value: "not-available", label: "Evidence not available" }
];

export const PURPOSES = [
  "initial-screening", "feasibility", "structuring", "research"
];

export const ASSET_PROFILES = [
  { id: "real-estate", file: "real-estate.json" },
  { id: "private-credit", file: "private-credit.json" },
  { id: "bonds", file: "bonds.json" },
  { id: "commodities", file: "commodities.json" }
];

export const APP_VERSION = "1.1.0";
export const REPORT_SCHEMA_VERSION = "1.1.0";
export const STORAGE_KEY = "rwa-checker:report:v1";
