import axios from 'axios';

// Build a sensible default API base using the current host and a default port
const DEFAULT_API_PORT = import.meta.env.VITE_API_PORT || '3002';
const defaultApiBase = `${location.protocol}//${location.hostname}:${DEFAULT_API_PORT}`;

const LS_KEY = 'API_BASE_OVERRIDE';

// Resolve the effective API base URL (runtime override via localStorage takes precedence)
function toOrigin(u) {
  try {
    const parsed = new URL(u);
    return parsed.origin;
  } catch {
    // if parsing fails, try adding a scheme and reparse
    try {
      const parsed = new URL(`http://${u}`);
      return parsed.origin;
    } catch {
      return null;
    }
  }
}

function resolveApiBase() {
  const override = localStorage.getItem(LS_KEY);
  if (override && override.trim()) {
    const origin = toOrigin(override.trim());
    if (origin) return origin;
  }
  if (import.meta.env.VITE_API_BASE) {
    const origin = toOrigin(import.meta.env.VITE_API_BASE);
    if (origin) return origin;
  }

  // Helpful emulator fallback: Android emulators can reach host machine at 10.0.2.2
  try {
    if (location.hostname === 'localhost' && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)) {
      return `http://192.168.50.55:3002`;
    }
  } catch {
    // ignore (non-browser environment)
  }

  return defaultApiBase;
}

export function getApiBase() {
  return resolveApiBase();
}

export function setApiBaseOverride(url) {
  if (!url) {
    localStorage.removeItem(LS_KEY);
  } else {
    let normalized = url.trim();
    // Accept inputs like 'host:port', 'http://host:port', or 'http://host:port/path'
    const origin = toOrigin(normalized);
    if (origin) {
      localStorage.setItem(LS_KEY, origin);
    } else {
      // If we can't parse, still store the raw value so the user can see it, but resolution will fall back
      localStorage.setItem(LS_KEY, normalized);
    }
  }
  // update axios so changes take effect immediately
  axios.defaults.baseURL = resolveApiBase();

  // Notify listeners (e.g., socket) that the API base changed so they can reconnect
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent('apiBaseChanged', { detail: resolveApiBase() }));
    } catch {
      // ignore
    }
  }
}

// Configure axios defaults for the app
axios.defaults.baseURL = resolveApiBase();
axios.defaults.headers.common['Content-Type'] = 'application/json';
// Some mobile networks/devices can be slow; add a reasonable timeout
axios.defaults.timeout = 10000; // 10s

export default axios;