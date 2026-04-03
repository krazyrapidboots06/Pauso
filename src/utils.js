// utils.js — Shared utility functions for ADVEX SMS

export const genId = (prefix) => `${prefix}-${String(Date.now()).slice(-4)}${Math.random().toString(36).slice(2,5).toUpperCase()}`;

export const formatCurrency = (n) => "\u0E3F" + Number(n).toLocaleString();
