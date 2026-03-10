import { io } from 'socket.io-client';
import { getApiBase } from './api';

function normalizeUrl(url) {
  return (url || '').replace(/\/$/, '');
}

let currentSocket = io(normalizeUrl(getApiBase()), { autoConnect: true });

// A proxy that forwards calls to the active socket instance so imports don't break on reconnect
const socket = new Proxy({}, {
  get(_, prop) {
    // expose reconnect helper
    if (prop === 'reconnect') return reconnectSocket;
    if (prop === 'getRaw') return () => currentSocket;
    const value = currentSocket[prop];
    if (typeof value === 'function') {
      return (...args) => value.apply(currentSocket, args);
    }
    return value;
  },
  set(_, prop, value) {
    currentSocket[prop] = value;
    return true;
  }
});

export function reconnectSocket() {
  try {
    if (currentSocket && currentSocket.connected) {
      try { currentSocket.disconnect(); } catch (e) { console.warn('Error disconnecting socket', e); }
    }
  } catch  {

  const url = normalizeUrl(getApiBase());
  console.log('[socket] reconnecting to', url);
  currentSocket = io(url, { autoConnect: true });
}

// React to runtime API base changes dispatched by api.js
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('apiBaseChanged', () => {
    reconnectSocket();
  });
}}

export default socket;
