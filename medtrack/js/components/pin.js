// ══════════════════════════════════════════
//  pin.js — PIN setup, verification, lock
// ══════════════════════════════════════════
import { getSetting, setSetting } from '../store.js';

const PIN_KEY = 'pin_hash';
let _onUnlock = null;
let _setupMode = false;
let _setupFirst = null;
let _entered = '';

// Simple hash (not cryptographic — just obfuscation for a personal app)
function hashPin(pin) {
  let h = 0;
  for (let i = 0; i < pin.length; i++) {
    h = (Math.imul(31, h) + pin.charCodeAt(i)) | 0;
  }
  return h.toString(36) + pin.length;
}

export async function initPin(onUnlock) {
  _onUnlock = onUnlock;
  const existing = await getSetting(PIN_KEY);
  if (!existing) {
    // No PIN set — setup flow
    showSetup();
  } else {
    showUnlock();
  }
}

export function lockApp() {
  document.getElementById('pin-screen').classList.remove('hidden');
  _setupMode = false;
  _setupFirst = null;
  _entered = '';
  updateDots();
  setLabel('Enter your PIN');
  setError('');
}

function showUnlock() {
  document.getElementById('pin-screen').classList.remove('hidden');
  setLabel('Enter your PIN');
  setError('');
}

function showSetup() {
  _setupMode = true;
  document.getElementById('pin-screen').classList.remove('hidden');
  setLabel('Create a 4-digit PIN to protect your data');
  setError('');
}

function setLabel(t) {
  document.getElementById('pin-setup-label').textContent = t;
}
function setError(t) {
  document.getElementById('pin-error').textContent = t;
}
function updateDots() {
  document.querySelectorAll('.pin-dot').forEach((d, i) => {
    d.classList.toggle('filled', i < _entered.length);
  });
}

export function pinKey(val) {
  if (_entered.length >= 4) return;
  _entered += val;
  updateDots();
  if (_entered.length === 4) setTimeout(() => processPin(), 120);
}

export function pinDel() {
  _entered = _entered.slice(0, -1);
  updateDots();
}

async function processPin() {
  if (_setupMode) {
    if (!_setupFirst) {
      _setupFirst = _entered;
      _entered = '';
      updateDots();
      setLabel('Confirm your PIN');
      return;
    }
    if (_entered !== _setupFirst) {
      _entered = ''; _setupFirst = null;
      updateDots();
      setError('PINs did not match — try again');
      setLabel('Create a 4-digit PIN');
      return;
    }
    await setSetting(PIN_KEY, hashPin(_entered));
    unlock();
  } else {
    const stored = await getSetting(PIN_KEY);
    if (hashPin(_entered) === stored) {
      unlock();
    } else {
      _entered = '';
      updateDots();
      setError('Incorrect PIN — try again');
    }
  }
}

function unlock() {
  document.getElementById('pin-screen').classList.add('hidden');
  _entered = '';
  updateDots();
  if (_onUnlock) _onUnlock();
}

// Change PIN flow (called from settings)
export async function changePin() {
  _setupMode = true;
  _setupFirst = null;
  _entered = '';
  updateDots();
  setLabel('Enter a new 4-digit PIN');
  setError('');
  document.getElementById('pin-screen').classList.remove('hidden');
}
