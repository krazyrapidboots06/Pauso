// id.js — ID generator, extracted from src/utils.js
// Browser-safe AND Node-safe (no DOM APIs).

export const genId = (prefix) => `${prefix}-${String(Date.now()).slice(-4)}${Math.random().toString(36).slice(2,5).toUpperCase()}`;
