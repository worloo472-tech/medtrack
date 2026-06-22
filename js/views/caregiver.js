// ══════════════════════════════════════════
//  views/caregiver.js — read-only snapshot
// ══════════════════════════════════════════
import { getScripts, getTodayLog } from '../store.js';
import { todayLabel, fmtDate } from '../components/modals.js';

const BUCKETS = [
  { key: 'morning', label: 'Morning', icon: '🌅' },
  { key: 'midday',  label: 'Midday',  icon: '☀️' },
  { key: 'evening', label: 'Evening', icon: '🌇' },
  { key: 'night',   label: 'Night',   icon: '🌙' }
];

export async function renderCaregiver() {
  const [scripts, log] = await Promise.all([getScripts(), getTodayLog()]);
  const el = document.getElementById('caregiver-content');

  if (!scripts.length) {
    el.innerHTML = `<div class="empty-state">
      <div class="empty-icon">👁️</div>
      <p>No medications added yet.</p>
    </div>`;
    return;
  }

  const allTaken = scripts.every(s => {
    const times = s.times || [];
    return times.length > 0 && times.every(t => log.buckets[s.id+'_'+t]?.status === 'taken');
  });

  el.innerHTML = `
    <div class="caregiver-banner">
      <span style="font-size:1.5rem;">👁️</span>
      <div>
        <div style="font-weight:700;font-size:0.9rem;">Caregiver View</div>
        <div style="font-size:0.75rem;opacity:0.85;">${todayLabel()}</div>
      </div>
    </div>

    ${allTaken ? `<div class="alert alert-success" style="margin-bottom:14px;">✅ All medications taken today!</div>` : ''}

    ${scripts.map(s => {
      const times = s.times || [];
      const doseChips = times.length
        ? BUCKETS.filter(b => times.includes(b.key)).map(b => {
            const entry = log.buckets[s.id+'_'+b.key];
            const cls   = entry?.status === 'taken' ? 'taken' : entry?.status === 'unsure' ? 'unsure' : '';
            const label = entry?.status === 'taken' ? `${b.icon} ${b.label} ✓`
                        : entry?.status === 'unsure' ? `${b.icon} ${b.label} ?`
                        : `${b.icon} ${b.label}`;
            return `<span class="caregiver-dose-chip ${cls}">${label}</span>`;
          }).join('')
        : `<span style="font-size:0.78rem;color:var(--grey-mid);">No times set</span>`;

      // Expiry warning for caregiver
      let expiryNote = '';
      if (s.expiry) {
        const today = new Date(); today.setHours(0,0,0,0);
        const exp   = new Date(s.expiry + 'T12:00:00');
        const days  = Math.round((exp - today) / 86400000);
        if (days <= 30)
          expiryNote = `<div style="font-size:0.75rem;color:var(--orange);font-weight:600;margin-top:6px;">
            ⚠️ Script ${days < 0 ? 'expired' : `expires in ${days} day${days===1?'':'s'}`}
          </div>`;
      }

      return `<div class="caregiver-med">
        <div class="caregiver-med-name">💊 ${s.pharma}${s.brand?` (${s.brand})`:''}</div>
        <div style="font-size:0.78rem;color:var(--grey-dark);margin-top:2px;">${s.dose}</div>
        ${expiryNote}
        <div class="caregiver-dose-row">${doseChips}</div>
      </div>`;
    }).join('')}

    <div style="margin-top:20px;">
      <button class="share-btn" onclick="window._shareSnapshot()">
        📤 Share snapshot
        <span style="font-size:0.72rem;font-weight:400;margin-left:auto;opacity:0.7;">sends a read-only summary</span>
      </button>
    </div>`;

  // Share snapshot
  window._shareSnapshot = async () => {
    const text = buildSnapshotText(scripts, log);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'MedTrack Summary', text });
        return;
      } catch(e) {}
    }
    // Fallback — copy to clipboard
    await navigator.clipboard.writeText(text);
    alert('Summary copied to clipboard — paste it into a message.');
  };
}

function buildSnapshotText(scripts, log) {
  const date = new Date().toLocaleDateString('en-AU', {
    weekday:'long', day:'numeric', month:'long', year:'numeric'
  });
  const lines = [`MedTrack Summary — ${date}`, ''];
  scripts.forEach(s => {
    lines.push(`💊 ${s.pharma}${s.brand?` (${s.brand})`:''} — ${s.dose}`);
    const times = s.times || [];
    if (times.length) {
      times.forEach(t => {
        const entry = log.buckets[s.id+'_'+t];
        const status = entry?.status === 'taken' ? '✓ Taken'
                     : entry?.status === 'unsure' ? '? Unsure'
                     : '— Not logged';
        lines.push(`  ${t.charAt(0).toUpperCase()+t.slice(1)}: ${status}`);
      });
    }
    lines.push('');
  });
  return lines.join('\n');
}
