// ══════════════════════════════════════════
//  views/today.js
// ══════════════════════════════════════════
import { getScripts, getTodayLog, saveDoseLog } from '../store.js';
import { todayLabel, fmtTime, openModal, closeModal, onOverlayClick } from '../components/modals.js';

const BUCKETS = [
  { key: 'morning', label: 'Morning', icon: '🌅' },
  { key: 'midday',  label: 'Midday',  icon: '☀️' },
  { key: 'evening', label: 'Evening', icon: '🌇' },
  { key: 'night',   label: 'Night',   icon: '🌙' }
];

let _scripts = [];
let _log = null;
let _pendingBucket = null;

export async function renderToday() {
  document.getElementById('today-date-label').textContent = todayLabel();
  _scripts = await getScripts();
  _log = await getTodayLog();
  const el = document.getElementById('today-content');

  if (!_scripts.length) {
    el.innerHTML = `<div class="empty-state">
      <div class="empty-icon">💊</div>
      <p>Welcome to MedTrack.<br>Tap <strong>Add</strong> to add your first medication.</p>
    </div>`;
    return;
  }

  el.innerHTML = _scripts.map(s => buildMedCard(s)).join('');
}

function buildMedCard(s) {
  const activeTimes = s.times && s.times.length ? s.times : [];
  const takenCount  = activeTimes.filter(t => _log.buckets[s.id+'_'+t]?.status === 'taken').length;
  const unsureCount = activeTimes.filter(t => _log.buckets[s.id+'_'+t]?.status === 'unsure').length;
  const total = activeTimes.length;

  // Status alert
  let alert = '';
  if (total > 0) {
    if (takenCount === total)
      alert = `<div class="alert alert-success">✅ All doses taken today!</div>`;
    else if (unsureCount > 0)
      alert = `<div class="alert alert-warn">🤔 ${unsureCount} dose(s) marked unsure — please confirm.</div>`;
    else if (takenCount > 0)
      alert = `<div class="alert alert-info">💊 ${takenCount} of ${total} dose(s) taken today.</div>`;
  }

  // Taper badge
  const taper = s.hasTaper
    ? `<div class="med-today-taper" onclick="window._showTaper('${s.id}')">⚠️ Tapering schedule — tap to view</div>`
    : '';

  // Quick log buttons
  const quickBtns = activeTimes.length
    ? `<div class="quick-log-grid">${activeTimes.map(t => {
        const b = BUCKETS.find(x => x.key === t);
        const entry = _log.buckets[s.id+'_'+t];
        const cls = entry?.status === 'taken' ? 'taken' : entry?.status === 'unsure' ? 'unsure' : '';
        const tick = entry?.status === 'taken' ? '<br>✓' : entry?.status === 'unsure' ? '<br>?' : '';
        return `<button class="quick-btn ${cls}" onclick="window._openDose('${s.id}','${t}')">
          ${b?.icon||'💊'}<br>${t.charAt(0).toUpperCase()+t.slice(1)}${tick}
        </button>`;
      }).join('')}</div>`
    : `<p style="font-size:0.8rem;color:var(--grey-mid);">No dose times set.</p>`;

  return `<div class="med-today-card${s.hasTaper?' has-taper':''}">
    <div class="med-today-header">
      <div class="med-today-icon">💊</div>
      <div>
        <div class="med-today-name">${s.pharma}${s.brand ? ` <span style="font-weight:400;font-size:0.85rem;color:var(--grey-dark);">(${s.brand})</span>` : ''}</div>
        <div class="med-today-dose">${s.dose}</div>
        ${taper}
      </div>
    </div>
    ${alert}
    ${quickBtns}
  </div>`;
}

// ── Dose modal ──
export function initTodayModals() {
  onOverlayClick('dose-modal');

  window._openDose = (scriptId, bucketKey) => {
    _pendingBucket = scriptId + '_' + bucketKey;
    const b = BUCKETS.find(x => x.key === bucketKey);
    const s = _scripts.find(x => x.id === scriptId);
    const existing = _log.buckets[_pendingBucket];
    document.getElementById('dose-modal-title').textContent = `${b.icon} ${b.label} dose`;
    document.getElementById('dose-modal-subtitle').textContent =
      existing ? `Currently: ${existing.status}. Update?` : `Log ${s?.pharma||'medication'} ${b.label.toLowerCase()} dose`;
    openModal('dose-modal');
  };

  window._confirmDose = async (status) => {
    if (!_pendingBucket) return;
    _log.buckets[_pendingBucket] = { status, time: new Date().toISOString() };
    await saveDoseLog(_log);
    closeModal('dose-modal');
    _pendingBucket = null;
    renderToday();
  };

  window._showTaper = (id) => {
    const s = _scripts.find(x => x.id === id);
    if (!s) return;
    document.getElementById('taper-modal-title').textContent = `${s.pharma} — Tapering Schedule`;
    document.getElementById('taper-modal-body').textContent = s.taperNotes || 'No tapering notes saved.';
    openModal('taper-modal');
  };
}
