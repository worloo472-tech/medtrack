// ══════════════════════════════════════════
//  views/collect.js
// ══════════════════════════════════════════
import { getScripts, saveScript } from '../store.js';
import { fmtDate, fmtDateTime } from '../components/modals.js';
import { scheduleExpiryCheck } from '../notify.js';

export async function renderCollect() {
  const scripts = await getScripts();
  const el = document.getElementById('collect-content');

  if (!scripts.length) {
    el.innerHTML = `<div class="empty-state">
      <div class="empty-icon">🔁</div>
      <p>Add a medication first to track repeat collections.</p>
    </div>`;
    return;
  }

  // Trigger expiry check on every visit to this tab
  await scheduleExpiryCheck(scripts);

  el.innerHTML = scripts.map(s => {
    const repLeft = s.repeatsRemaining ?? s.repeats ?? 0;
    const repColor = repLeft <= 1 ? 'var(--orange)' : 'var(--green)';

    // Repeats alert
    const repAlert = repLeft <= 1
      ? `<div class="alert alert-warn">⚠️ Only ${repLeft} repeat${repLeft===1?'':'s'} remaining — time to see your doctor.</div>`
      : '';

    // Expiry alert
    let expiryAlert = '';
    if (s.expiry) {
      const today = new Date(); today.setHours(0,0,0,0);
      const exp   = new Date(s.expiry + 'T12:00:00');
      const days  = Math.round((exp - today) / 86400000);
      if (days < 0) {
        expiryAlert = `<div class="alert alert-warn">🗓️ Script expired ${Math.abs(days)} day${Math.abs(days)===1?'':'s'} ago (${fmtDate(s.expiry)}). Please get a new script.</div>`;
      } else if (days <= 30) {
        expiryAlert = `<div class="alert alert-warn">🗓️ Script expires in <strong>${days} day${days===1?'':'s'}</strong> (${fmtDate(s.expiry)}).</div>`;
      } else {
        expiryAlert = `<div style="font-size:0.78rem;color:var(--grey-mid);margin-bottom:8px;">Script expires: ${fmtDate(s.expiry)}</div>`;
      }
    }

    const log = s.collectLog || [];
    const logHTML = log.length
      ? [...log].reverse().map(e =>
          `<div class="log-entry">
            <span class="log-date">${fmtDateTime(e.time)}</span>
            <span style="color:var(--green);font-weight:700;">Collected</span>
          </div>`).join('')
      : `<p style="font-size:0.82rem;color:var(--grey-mid);padding:8px 0;">No collections recorded yet.</p>`;

    return `<div class="card">
      <div class="card-title">${s.pharma}${s.brand?` (${s.brand})`:''}</div>
      ${expiryAlert}
      ${repAlert}
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
        <div>
          <span style="font-size:2rem;font-weight:800;color:${repColor};">${repLeft}</span>
          <span style="font-size:0.8rem;color:var(--grey-dark);"> repeats remaining</span>
        </div>
        ${repLeft > 0
          ? `<button class="collect-btn" onclick="window._logCollect('${s.id}')">+ Collected</button>`
          : `<span style="font-size:0.78rem;color:var(--orange);font-weight:700;">Script exhausted</span>`}
      </div>
      <div class="card-title" style="margin-bottom:8px;">Collection history</div>
      ${logHTML}
    </div>`;
  }).join('');

  window._logCollect = async (id) => {
    const scripts2 = await getScripts();
    const s = scripts2.find(x => x.id === id);
    if (!s) return;
    if (!confirm(`Record a repeat collection for ${s.pharma}?`)) return;
    if (!s.collectLog) s.collectLog = [];
    s.collectLog.push({ time: new Date().toISOString() });
    if (s.repeatsRemaining > 0) s.repeatsRemaining--;
    await saveScript(s);
    renderCollect();
  };
}
