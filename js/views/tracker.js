// ══════════════════════════════════════════
//  views/tracker.js
// ══════════════════════════════════════════
import { getScripts, getTodayLog, saveDoseLog, getRecentLogs } from '../store.js';
import { fmtDate, fmtTime } from '../components/modals.js';

const BUCKETS = [
  { key: 'morning', label: 'Morning', icon: '🌅' },
  { key: 'midday',  label: 'Midday',  icon: '☀️' },
  { key: 'evening', label: 'Evening', icon: '🌇' },
  { key: 'night',   label: 'Night',   icon: '🌙' }
];

export async function renderTracker() {
  const [scripts, log, recent] = await Promise.all([
    getScripts(), getTodayLog(), getRecentLogs(5)
  ]);

  const bucketEl = document.getElementById('dose-buckets');
  const histCard  = document.getElementById('dose-history-card');

  if (!scripts.length) {
    bucketEl.innerHTML = `<p style="font-size:0.82rem;color:var(--grey-mid);text-align:center;padding:20px 0;">No medications added yet.</p>`;
    histCard.style.display = 'none';
    return;
  }
  histCard.style.display = '';

  // Per-medication grids
  bucketEl.innerHTML = scripts.map(script => {
    const active = BUCKETS.filter(b => script.times?.includes(b.key));
    const show   = active.length ? active : BUCKETS;
    const grids  = show.map(b => {
      const key   = script.id + '_' + b.key;
      const entry = log.buckets[key];
      let cls = '', statusHTML = '', warnHTML = '';
      if (entry?.status === 'taken') {
        cls = ' taken';
        statusHTML = `<div class="bucket-status taken-text">Taken ✓</div><div class="bucket-timestamp">${fmtTime(entry.time)}</div>`;
      } else if (entry?.status === 'unsure') {
        cls = ' unsure';
        statusHTML = `<div class="bucket-status unsure-text">Unsure 🤔</div><div class="bucket-timestamp">${fmtTime(entry.time)}</div>`;
        warnHTML   = `<div class="warn-badge">?</div>`;
      } else {
        statusHTML = `<div class="bucket-status">Tap to log</div>`;
      }
      return `<div class="dose-bucket${cls}" onclick="window._trackerLog('${script.id}','${b.key}')">
        ${warnHTML}
        <div class="bucket-time">${b.label}</div>
        <div class="bucket-icon">${b.icon}</div>
        ${statusHTML}
      </div>`;
    }).join('');

    return `<div style="margin-bottom:18px;">
      <div class="dose-section-label">${script.pharma}${script.brand?` <span style="font-weight:400;text-transform:none;letter-spacing:0;">(${script.brand})</span>`:''}</div>
      <div class="dose-buckets">${grids}</div>
    </div>`;
  }).join('');

  // History
  const histHTML = recent.map(l => {
    const entries = Object.entries(l.buckets).filter(([,v]) => v?.status);
    if (!entries.length) return '';
    return `<div style="margin-bottom:10px;">
      <div style="font-size:0.72rem;font-weight:700;color:var(--grey-dark);margin-bottom:4px;">${fmtDate(l.date)}</div>
      ${entries.map(([k,v]) => {
        const parts = k.split('_');
        const bKey  = parts[parts.length-1];
        const sId   = parts.slice(0,-1).join('_');
        const sc    = scripts.find(x => x.id === sId);
        const label = (sc?.pharma||'') + ' — ' + bKey.charAt(0).toUpperCase()+bKey.slice(1);
        return `<div class="log-entry">
          <span class="log-date">${label}</span>
          <span style="color:${v.status==='taken'?'var(--green)':'var(--orange)'};font-weight:700;">${v.status==='taken'?'✓ Taken':'? Unsure'}</span>
          <span class="log-note">${fmtTime(v.time)}</span>
        </div>`;
      }).join('')}
    </div>`;
  }).filter(Boolean).join('');

  document.getElementById('dose-history-list').innerHTML =
    histHTML || `<p style="font-size:0.82rem;color:var(--grey-mid);">No history yet.</p>`;

  // Wire up direct-log (no modal for tracker — just toggle taken/clear)
  window._trackerLog = async (scriptId, bucketKey) => {
    const log2 = await getTodayLog();
    const key  = scriptId + '_' + bucketKey;
    const cur  = log2.buckets[key]?.status;
    if (cur === 'taken') {
      delete log2.buckets[key];
    } else {
      log2.buckets[key] = { status: 'taken', time: new Date().toISOString() };
    }
    await saveDoseLog(log2);
    renderTracker();
  };
}
