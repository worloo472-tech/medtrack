// ══════════════════════════════════════════
//  views/scripts.js
// ══════════════════════════════════════════
import { getScripts, saveScript, deleteScript } from '../store.js';
import { fmtDate, openModal, closeModal, onOverlayClick } from '../components/modals.js';
import { scheduleExpiryCheck } from '../notify.js';

let _scripts = [];
let _editingId = null;
let _taperEditId = null;

export async function renderScripts() {
  _scripts = await getScripts();
  const el = document.getElementById('scripts-content');

  if (!_scripts.length) {
    el.innerHTML = `<div class="empty-state">
      <div class="empty-icon">💊</div>
      <p>No medications added yet.<br>Tap <strong>Add</strong> to get started.</p>
    </div>`;
    return;
  }

  el.innerHTML = _scripts.map(s => {
    const repLeft = s.repeatsRemaining ?? s.repeats ?? 0;
    const timesStr = s.times?.length
      ? s.times.map(t => t.charAt(0).toUpperCase()+t.slice(1)).join(', ')
      : 'Not set';
    const taperBadge = s.hasTaper
      ? `<span class="taper-pill" onclick="window._showTaperView('${s.id}')">⚠️ Tapering</span>
         <button class="btn-icon" onclick="window._editTaper('${s.id}')">Edit taper</button>`
      : `<button class="btn-icon" onclick="window._editTaper('${s.id}')">Add taper</button>`;

    return `<div class="script-item${s.hasTaper?' has-taper':''}">
      <div class="script-name">${s.pharma}${s.brand?` <span style="font-weight:400;font-size:0.85rem;color:var(--grey-dark);">(${s.brand})</span>`:''}</div>
      <div class="script-detail">Dose: <span>${s.dose}</span></div>
      <div class="script-detail">Times: <span>${timesStr}</span></div>
      ${s.date ? `<div class="script-detail">Script date: <span>${fmtDate(s.date)}</span></div>` : ''}
      ${s.expiry ? `<div class="script-detail">Expires: <span>${fmtDate(s.expiry)}</span></div>` : ''}
      ${s.doctor ? `<div class="script-detail">Dr: <span>${s.doctor}</span></div>` : ''}
      ${s.notes  ? `<div class="script-detail">Notes: <span>${s.notes}</span></div>` : ''}
      <div class="script-actions">
        <span class="repeats-counter"><span class="rep-num">${repLeft}</span> repeats left</span>
        ${taperBadge}
        <button class="btn-icon" style="border-color:var(--blue);color:var(--blue);" onclick="window._openEditScript('${s.id}')">✏️ Edit</button>
        <button class="btn btn-danger" onclick="window._deleteScript('${s.id}')">Remove</button>
      </div>
    </div>`;
  }).join('');
}

export function initScriptModals() {
  onOverlayClick('edit-script-modal');
  onOverlayClick('taper-modal');
  onOverlayClick('taper-edit-modal');

  // ── Add script ──
  window._saveScript = async () => {
    const pharma = document.getElementById('add-pharma').value.trim();
    const dose   = document.getElementById('add-dose').value.trim();
    if (!pharma || !dose) { alert('Please enter a medication name and dose.'); return; }

    const times = Array.from(document.querySelectorAll('#add-times input:checked')).map(c => c.value);
    const hasTaper = document.getElementById('add-taper-toggle').checked;
    const taperNotes = document.getElementById('add-taper-notes').value.trim();
    const totalRepeats = parseInt(document.getElementById('add-repeats').value) || 0;
    const repeatsUsed  = parseInt(document.getElementById('add-repeats-used').value) || 0;

    const script = {
      id: Date.now().toString(),
      order: Date.now(),
      pharma,
      brand:   document.getElementById('add-brand').value.trim(),
      dose,
      times,
      date:    document.getElementById('add-date').value,
      expiry:  document.getElementById('add-expiry').value,
      repeats: totalRepeats,
      repeatsRemaining: Math.max(0, totalRepeats - repeatsUsed),
      doctor:  document.getElementById('add-doctor').value.trim(),
      notes:   document.getElementById('add-notes').value.trim(),
      hasTaper,
      taperNotes: hasTaper ? taperNotes : '',
      collectLog: []
    };

    await saveScript(script);
    _scripts = await getScripts();
    await scheduleExpiryCheck(_scripts);

    // Reset form
    ['add-pharma','add-brand','add-dose','add-date','add-expiry','add-repeats','add-repeats-used','add-doctor','add-notes','add-taper-notes']
      .forEach(id => document.getElementById(id).value = '');
    document.querySelectorAll('#add-times input').forEach(c => c.checked = false);
    document.getElementById('add-taper-toggle').checked = false;
    document.getElementById('add-taper-area').style.display = 'none';

    window._showView('scripts');
  };

  window._toggleTaperAdd = () => {
    document.getElementById('add-taper-area').style.display =
      document.getElementById('add-taper-toggle').checked ? 'block' : 'none';
  };

  // ── Delete ──
  window._deleteScript = async (id) => {
    if (!confirm('Remove this medication?')) return;
    await deleteScript(id);
    _scripts = await getScripts();
    renderScripts();
  };

  // ── Edit script ──
  window._openEditScript = (id) => {
    const s = _scripts.find(x => x.id === id);
    if (!s) return;
    _editingId = id;
    document.getElementById('edit-script-subtitle').textContent =
      s.pharma + (s.brand ? ` (${s.brand})` : '');
    document.getElementById('edit-pharma').value = s.pharma || '';
    document.getElementById('edit-brand').value  = s.brand  || '';
    document.getElementById('edit-dose').value   = s.dose   || '';
    document.getElementById('edit-date').value   = s.date   || '';
    document.getElementById('edit-expiry').value = s.expiry || '';
    document.getElementById('edit-repeats').value           = s.repeats           ?? '';
    document.getElementById('edit-repeats-remaining').value = s.repeatsRemaining  ?? '';
    document.getElementById('edit-doctor').value = s.doctor || '';
    document.getElementById('edit-notes').value  = s.notes  || '';
    document.querySelectorAll('#edit-times input').forEach(c => {
      c.checked = s.times?.includes(c.value) || false;
    });
    openModal('edit-script-modal');
  };

  window._saveEditScript = async () => {
    const s = _scripts.find(x => x.id === _editingId);
    if (!s) return;
    const pharma = document.getElementById('edit-pharma').value.trim();
    const dose   = document.getElementById('edit-dose').value.trim();
    if (!pharma || !dose) { alert('Please enter a medication name and dose.'); return; }
    s.pharma  = pharma;
    s.brand   = document.getElementById('edit-brand').value.trim();
    s.dose    = dose;
    s.times   = Array.from(document.querySelectorAll('#edit-times input:checked')).map(c => c.value);
    s.date    = document.getElementById('edit-date').value;
    s.expiry  = document.getElementById('edit-expiry').value;
    s.repeats = parseInt(document.getElementById('edit-repeats').value) || 0;
    s.repeatsRemaining = parseInt(document.getElementById('edit-repeats-remaining').value) || 0;
    s.doctor  = document.getElementById('edit-doctor').value.trim();
    s.notes   = document.getElementById('edit-notes').value.trim();
    await saveScript(s);
    _scripts = await getScripts();
    await scheduleExpiryCheck(_scripts);
    closeModal('edit-script-modal');
    _editingId = null;
    renderScripts();
  };

  window._closeEditScript = () => { closeModal('edit-script-modal'); _editingId = null; };

  // ── Taper view ──
  window._showTaperView = (id) => {
    const s = _scripts.find(x => x.id === id);
    if (!s) return;
    document.getElementById('taper-modal-title').textContent = `${s.pharma} — Tapering Schedule`;
    document.getElementById('taper-modal-body').textContent  = s.taperNotes || 'No tapering notes saved.';
    openModal('taper-modal');
  };

  // ── Taper edit ──
  window._editTaper = (id) => {
    const s = _scripts.find(x => x.id === id);
    if (!s) return;
    _taperEditId = id;
    document.getElementById('taper-edit-title').textContent = `${s.pharma} — Tapering Schedule`;
    document.getElementById('taper-edit-notes').value = s.taperNotes || '';
    openModal('taper-edit-modal');
  };

  window._saveTaperEdit = async () => {
    const s = _scripts.find(x => x.id === _taperEditId);
    if (!s) return;
    const notes = document.getElementById('taper-edit-notes').value.trim();
    s.taperNotes = notes;
    s.hasTaper   = notes.length > 0;
    await saveScript(s);
    _scripts = await getScripts();
    closeModal('taper-edit-modal');
    _taperEditId = null;
    renderScripts();
  };

  window._removeTaper = async () => {
    if (!confirm('Remove tapering instructions?')) return;
    const s = _scripts.find(x => x.id === _taperEditId);
    if (!s) return;
    s.hasTaper = false; s.taperNotes = '';
    await saveScript(s);
    _scripts = await getScripts();
    closeModal('taper-edit-modal');
    _taperEditId = null;
    renderScripts();
  };

  window._closeTaperEdit = () => { closeModal('taper-edit-modal'); _taperEditId = null; };
}
