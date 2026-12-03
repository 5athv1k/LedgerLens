// LedgerLens — Hybrid Google Store + Apple HIG Architecture
let currentScanData = null;
let currentAgingChart = null;
let currentSelectedLanguage = 'English';
let currentSelectedTone = 'Polite & Friendly';
let allCustomersCache = [];

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initScanControls();
  initAuditControls();
  initDashboard();
  initReminderControls();
  initHeaderControls();
  initAdvancedFeatures();
  initProjectGuideAndChat();
});

// ==========================================
// TABS NAVIGATION (Apple Segmented Bar)
// ==========================================
function initTabs() {
  const tabButtons = document.querySelectorAll('.segmented-pill');
  const tabContents = document.querySelectorAll('.tab-content');

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-tab');

      tabButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      tabContents.forEach(c => c.classList.add('hidden'));
      const activeContent = document.getElementById(targetId);
      if (activeContent) {
        activeContent.classList.remove('hidden');
      }

      if (targetId === 'tab-dashboard') {
        loadDashboardData();
      }
    });
  });
}

function switchTab(tabId) {
  const btn = document.querySelector(`[data-tab="${tabId}"]`);
  if (btn) btn.click();
}

// ==========================================
// SCAN & SPATIAL EXTRACTION CONTROLS
// ==========================================
function initScanControls() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const processBtn = document.getElementById('btn-process-scan');
  const fileLabel = document.getElementById('selected-file-label');
  let selectedFile = null;
  let selectedSampleId = null;

  dropZone.addEventListener('click', () => fileInput.click());

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('border-[#0B57D0]', 'bg-[#E8F0FE]/50');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('border-[#0B57D0]', 'bg-[#E8F0FE]/50');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('border-[#0B57D0]', 'bg-[#E8F0FE]/50');
    if (e.dataTransfer.files.length > 0) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length > 0) {
      handleFileSelected(fileInput.files[0]);
    }
  });

  function handleFileSelected(file) {
    selectedFile = file;
    selectedSampleId = null;
    fileLabel.textContent = file.name;
    processBtn.disabled = false;

    // Show instant local preview
    const reader = new FileReader();
    reader.onload = (e) => {
      showPreviewImage(e.target.result);
    };
    reader.readAsDataURL(file);
  }

let activeScanController = null;

  // Sample Presets
  const presetButtons = document.querySelectorAll('.sample-preset-btn');
  presetButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const sampleId = btn.getAttribute('data-sample');
      selectedSampleId = sampleId;
      selectedFile = null;

      presetButtons.forEach(b => {
        b.classList.remove('border-[#0B57D0]', 'bg-[#E8F0FE]/80', 'shadow-sm');
        b.classList.add('border-[#E5E5EA]', 'bg-white');
      });
      btn.classList.remove('border-[#E5E5EA]', 'bg-white');
      btn.classList.add('border-[#0B57D0]', 'bg-[#E8F0FE]/80', 'shadow-sm');

      const titleEl = btn.querySelector('.text-xs');
      fileLabel.textContent = titleEl ? titleEl.textContent.trim() : `Preset: ${sampleId}`;
      processBtn.disabled = false;

      showPreviewImage(`/static/samples/${sampleId}.jpg`);
      runExtraction(null, sampleId);
    });
  });

  processBtn.addEventListener('click', () => {
    if (selectedFile) {
      runExtraction(selectedFile, null);
    } else if (selectedSampleId) {
      runExtraction(null, selectedSampleId);
    }
  });

  document.getElementById('btn-jump-audit').addEventListener('click', () => {
    switchTab('tab-verify');
  });
}

function showPreviewImage(src) {
  const placeholder = document.getElementById('image-placeholder');
  const wrapper = document.getElementById('image-canvas-wrapper');
  const img = document.getElementById('document-preview-img');
  
  placeholder.classList.add('hidden');
  wrapper.classList.remove('hidden');
  img.src = src;
}

async function runExtraction(file, sampleId) {
  const laser = document.getElementById('scan-laser');
  const statusPill = document.getElementById('scan-status-pill');
  const streamContainer = document.getElementById('extracted-rows-stream');
  const jumpBox = document.getElementById('jump-to-audit-box');
  const processBtn = document.getElementById('btn-process-scan');

  if (activeScanController) {
    activeScanController.abort();
  }
  activeScanController = new AbortController();
  const signal = activeScanController.signal;

  laser.classList.remove('hidden');
  statusPill.textContent = 'Gemini Multimodal Reasoning...';
  statusPill.className = 'text-xs px-3 py-1 rounded-full bg-[#E8F0FE] text-[#0842A0] font-semibold border border-[#D3E3FD] animate-pulse';
  processBtn.disabled = true;

  streamContainer.innerHTML = `
    <div class="p-5 rounded-[20px] bg-white border border-[#E5E5EA] text-xs space-y-2 animate-pulse shadow-sm">
      <div class="h-4 bg-[#E5E5EA] rounded-full w-3/4"></div>
      <div class="h-3 bg-[#E5E5EA] rounded-full w-1/2"></div>
      <div class="h-3 bg-[#E5E5EA] rounded-full w-5/6"></div>
      <p class="text-[12px] text-[#0B57D0] mt-2 font-medium">Multilingual OCR + Bounding Box extraction in progress...</p>
    </div>
  `;

  const formData = new FormData();
  if (file) {
    formData.append('file', file);
  } else if (sampleId) {
    formData.append('sample_id', sampleId);
  }

  try {
    const res = await fetch('/api/scan', {
      method: 'POST',
      body: formData,
      signal
    });

    if (!res.ok) {
      let detail = `Extraction failed (HTTP ${res.status})`;
      const rawText = await res.text();
      try {
        const err = JSON.parse(rawText);
        if (err && err.detail) detail = err.detail;
      } catch (_) {
        if (rawText) detail = rawText.slice(0, 200);
      }
      throw new Error(detail);
    }

    const data = await res.json();
    currentScanData = data;

    laser.classList.add('hidden');
    statusPill.textContent = `Completed (${data.extraction.entries.length} entries)`;
    statusPill.className = 'text-xs px-3 py-1 rounded-full bg-[#E6F4EA] text-[#188038] font-bold border border-[#34A853]/30';

    renderExtractionStream(data);
    renderSpatialBoundingBoxes(data);
    loadAuditRoom(data);

    jumpBox.classList.remove('hidden');
    document.getElementById('scan-entry-count').textContent = data.extraction.entries.length;

    // Show indicator on audit tab if verification has issues
    const auditBadge = document.getElementById('audit-badge');
    if (data.verification && data.verification.issues.length > 0) {
      auditBadge.textContent = `${data.verification.issues.length} flags`;
      auditBadge.classList.remove('hidden');
    } else {
      auditBadge.classList.add('hidden');
    }

    showToast('Ledger extracted and verified by Python engine!');
  } catch (err) {
    if (err.name === 'AbortError') return;
    laser.classList.add('hidden');
    statusPill.textContent = 'Extraction Error';
    statusPill.className = 'text-xs px-3 py-1 rounded-full bg-[#FCE8E6] text-[#D93025] font-bold';
    const friendlyMsg = formatFriendlyExtractionError(err.message);
    streamContainer.innerHTML = `
      <div class="p-4 rounded-[16px] bg-[#FCE8E6] border border-[#D93025]/40 text-xs text-[#D93025] space-y-3">
        <div>
          <strong>Unable to Extract Ledger:</strong> ${friendlyMsg}
        </div>
        <button id="btn-retry-scan" type="button" class="px-3.5 py-1.5 rounded-full bg-[#D93025] text-white text-xs font-semibold hover:bg-[#B3261E] transition cursor-pointer">
          Retry Extraction
        </button>
      </div>
    `;
    const retryBtn = document.getElementById('btn-retry-scan');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => runExtraction(file, sampleId));
    }
    showToast(friendlyMsg, 'error');
  } finally {
    processBtn.disabled = false;
  }
}

function formatFriendlyExtractionError(rawMessage) {
  const msg = String(rawMessage || 'Extraction failed.');
  const upper = msg.toUpperCase();
  if (upper.includes('503') || upper.includes('UNAVAILABLE')) {
    return 'Gemini AI is temporarily busy due to high demand. Automatic retries and fallback models were attempted—please click Retry Extraction in a few seconds.';
  }
  if (upper.includes('429') || upper.includes('RESOURCE_EXHAUSTED')) {
    return 'Gemini API rate limit reached. Please wait a moment and click Retry Extraction.';
  }
  if (upper.includes('401') || upper.includes('UNAUTHENTICATED') || upper.includes('API KEY')) {
    return 'Gemini API key is missing or invalid. Please verify GEMINI_API_KEY in your deployment environment variables.';
  }
  if (upper.includes('404') || upper.includes('NOT FOUND')) {
    return 'Selected sample ledger image or Gemini model was not found.';
  }
  return msg;
}

function renderExtractionStream(data) {
  const container = document.getElementById('extracted-rows-stream');
  const langsPill = document.getElementById('detected-langs');
  container.innerHTML = '';

  const langs = data.extraction.detected_languages || ['English'];
  langsPill.textContent = `Detected: ${langs.join(', ')}`;

  data.extraction.entries.forEach(entry => {
    const isDebit = entry.transaction_type === 'DEBIT';
    const card = document.createElement('div');
    card.className = 'p-3.5 rounded-[18px] bg-white border border-[#E5E5EA] text-xs hover:border-[#0B57D0] transition space-y-1 shadow-sm cursor-pointer entry-stream-card';
    card.dataset.row = entry.row_number;

    const confPct = Math.round((entry.confidence || 0.95) * 100);
    const confClass = confPct >= 85 ? 'text-[#188038] bg-[#E6F4EA]' : (confPct >= 70 ? 'text-[#B06000] bg-[#FEF7E0]' : 'text-[#D93025] bg-[#FCE8E6]');

    card.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="font-bold text-[#1D1D1F]">#${entry.row_number} &bull; ${entry.customer_name}</span>
        <span class="font-bold font-mono ${isDebit ? 'text-[#D93025]' : 'text-[#188038]'}">
          ${isDebit ? '₹' + entry.amount.toLocaleString() : '+ ₹' + entry.amount.toLocaleString()}
        </span>
      </div>
      <div class="text-[12px] text-[#86868B] flex items-center justify-between">
        <span class="truncate max-w-[200px]">${entry.description || 'Goods'}</span>
        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${confClass}">${confPct}% OCR</span>
      </div>
      ${entry.customer_name_original ? `<div class="text-[11px] text-[#86868B] font-sans">Original: ${entry.customer_name_original}</div>` : ''}
      ${entry.uncertain_flags && entry.uncertain_flags.length ? `
        <div class="text-[11px] text-[#B06000] bg-[#FEF7E0] p-2 rounded-lg border border-[#F9AB00]/30">
          ⚠️ ${entry.uncertain_flags.join(', ')}
        </div>
      ` : ''}
    `;

    card.addEventListener('mouseenter', () => highlightBoundingBox(entry.row_number));
    card.addEventListener('mouseleave', () => unhighlightBoundingBoxes());

    container.appendChild(card);
  });
}

// Spatial Grounding: Bounding Box SVG Rendering
function renderSpatialBoundingBoxes(data) {
  const svg = document.getElementById('bbox-overlay-svg');
  svg.innerHTML = '';
  svg.setAttribute('viewBox', '0 0 1000 1000');
  svg.setAttribute('preserveAspectRatio', 'none');

  data.extraction.entries.forEach(entry => {
    if (entry.bounding_box && entry.bounding_box.length === 4) {
      const [ymin, xmin, ymax, xmax] = entry.bounding_box;
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', xmin);
      rect.setAttribute('y', ymin);
      rect.setAttribute('width', Math.max(20, xmax - xmin));
      rect.setAttribute('height', Math.max(15, ymax - ymin));
      rect.setAttribute('fill', 'rgba(11, 87, 208, 0.12)');
      rect.setAttribute('stroke', '#0B57D0');
      rect.setAttribute('stroke-width', '2');
      rect.setAttribute('rx', '4');
      rect.setAttribute('id', `bbox-rect-${entry.row_number}`);
      rect.classList.add('transition-all');
      svg.appendChild(rect);
    }
  });
}

function highlightBoundingBox(rowNum) {
  const rect = document.getElementById(`bbox-rect-${rowNum}`);
  if (rect) {
    rect.setAttribute('fill', 'rgba(52, 168, 83, 0.3)');
    rect.setAttribute('stroke', '#188038');
    rect.setAttribute('stroke-width', '4');
  }
}

function unhighlightBoundingBoxes() {
  const rects = document.querySelectorAll('#bbox-overlay-svg rect');
  rects.forEach(r => {
    r.setAttribute('fill', 'rgba(11, 87, 208, 0.12)');
    r.setAttribute('stroke', '#0B57D0');
    r.setAttribute('stroke-width', '2');
  });
}

// ==========================================
// VERIFICATION AUDIT CONTROLS (HITL)
// ==========================================
function initAuditControls() {
  document.getElementById('btn-reverify').addEventListener('click', () => {
    if (!currentScanData) return;
    recalculateFromTable();
    showToast('Recalculated arithmetic totals across all lines');
  });

  document.getElementById('btn-commit-khata').addEventListener('click', async () => {
    if (!currentScanData) {
      showToast('No active scan to commit', 'error');
      return;
    }
    await commitAuditToDatabase();
  });
}

function loadAuditRoom(data) {
  const extraction = data.extraction;
  const verif = data.verification;

  document.getElementById('val-calc-debit').textContent = `₹${verif.calculated_total_debit.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
  document.getElementById('val-stated-debit').textContent = extraction.stated_total_debit ? `Stated: ₹${extraction.stated_total_debit.toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'Stated: N/A';
  document.getElementById('delta-debit').textContent = verif.discrepancy_debit > 0 ? `⚠️ Mismatch: ₹${verif.discrepancy_debit.toFixed(2)}` : '✅ Debits match';
  document.getElementById('delta-debit').className = verif.discrepancy_debit > 0 ? 'text-[11px] text-[#D93025] font-bold' : 'text-[11px] text-[#188038] font-bold';

  document.getElementById('val-calc-credit').textContent = `₹${verif.calculated_total_credit.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
  document.getElementById('val-stated-credit').textContent = extraction.stated_total_credit ? `Stated: ₹${extraction.stated_total_credit.toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'Stated: N/A';
  document.getElementById('delta-credit').textContent = verif.discrepancy_credit > 0 ? `⚠️ Mismatch: ₹${verif.discrepancy_credit.toFixed(2)}` : '✅ Credits match';
  document.getElementById('delta-credit').className = verif.discrepancy_credit > 0 ? 'text-[11px] text-[#D93025] font-bold' : 'text-[11px] text-[#188038] font-bold';

  document.getElementById('val-calc-balance').textContent = `₹${verif.calculated_net_balance.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
  document.getElementById('val-stated-balance').textContent = extraction.stated_closing_balance ? `Stated: ₹${extraction.stated_closing_balance.toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'Stated: N/A';
  document.getElementById('delta-balance').textContent = verif.discrepancy_balance > 0 ? `⚠️ Mismatch: ₹${verif.discrepancy_balance.toFixed(2)}` : '✅ Net balance verified';
  document.getElementById('delta-balance').className = verif.discrepancy_balance > 0 ? 'text-[11px] text-[#D93025] font-bold' : 'text-[11px] text-[#188038] font-bold';

  const avgConf = Math.round((verif.confidence_average || 0.95) * 100);
  document.getElementById('val-avg-confidence').textContent = `${avgConf}%`;
  document.getElementById('val-issue-count').textContent = `${verif.issues.length} audit flags`;

  // Render Issues Alerts
  const issuesContainer = document.getElementById('issues-container');
  issuesContainer.innerHTML = '';

  if (verif.issues.length === 0) {
    issuesContainer.innerHTML = `
      <div class="p-4 rounded-[20px] bg-[#E6F4EA] border border-[#34A853]/30 text-xs text-[#137333] flex items-center justify-between shadow-sm">
        <span class="flex items-center">
          <i data-lucide="check-circle-2" class="w-4 h-4 mr-2 text-[#188038]"></i>
          <strong>Zero Arithmetic Inconsistencies:</strong> Python engine confirmed page totals match calculated sums.
        </span>
        <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white text-[#188038]">Verified</span>
      </div>
    `;
  } else {
    verif.issues.forEach(iss => {
      const isCrit = iss.severity === 'CRITICAL';
      const box = document.createElement('div');
      box.className = `p-4 rounded-[20px] text-xs flex items-start justify-between shadow-sm ${isCrit ? 'bg-[#FCE8E6] border border-[#D93025]/40 text-[#C5221F]' : 'bg-[#FEF7E0] border border-[#F9AB00]/40 text-[#B06000]'}`;
      box.innerHTML = `
        <div class="flex items-start space-x-2.5">
          <i data-lucide="${isCrit ? 'alert-octagon' : 'alert-triangle'}" class="w-4 h-4 shrink-0 mt-0.5 ${isCrit ? 'text-[#D93025]' : 'text-[#B06000]'}"></i>
          <div>
            <div class="font-bold">${iss.message}</div>
            ${iss.suggested_fix ? `<div class="text-[12px] text-[#86868B] mt-0.5">Tip: ${iss.suggested_fix}</div>` : ''}
          </div>
        </div>
        <span class="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full ${isCrit ? 'bg-[#D93025] text-white' : 'bg-[#F9AB00] text-white'}">
          ${iss.severity}
        </span>
      `;
      issuesContainer.appendChild(box);
    });
  }

  // Render Editable Audit Table
  const tbody = document.getElementById('audit-table-body');
  tbody.innerHTML = '';

  extraction.entries.forEach((entry, idx) => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-[#F8F9FA] transition group cursor-pointer';
    tr.dataset.index = idx;
    tr.dataset.row = entry.row_number;

    const isDebit = entry.transaction_type === 'DEBIT';
    const confPct = Math.round((entry.confidence || 0.95) * 100);

    tr.innerHTML = `
      <td class="py-3 px-3 text-[#86868B] font-mono">${entry.row_number}</td>
      <td class="py-3 px-3 font-sans text-[#1D1D1F]" contenteditable="true" data-field="date">${entry.date}</td>
      <td class="py-3 px-3">
        <div class="font-sans font-bold text-[#1D1D1F]" contenteditable="true" data-field="customer_name">${entry.customer_name}</div>
        ${entry.customer_name_original ? `<div class="text-[11px] text-[#86868B] font-sans" contenteditable="true" data-field="customer_name_original">${entry.customer_name_original}</div>` : ''}
      </td>
      <td class="py-3 px-3 font-sans text-[#515154]" contenteditable="true" data-field="description">${entry.description || ''}</td>
      <td class="py-3 px-3">
        <select class="bg-white border border-[#E5E5EA] rounded-full px-2 py-1 text-[11px] font-sans font-bold ${isDebit ? 'text-[#D93025]' : 'text-[#188038]'}" data-field="transaction_type">
          <option value="DEBIT" ${isDebit ? 'selected' : ''}>DEBIT (Udhaar)</option>
          <option value="CREDIT" ${!isDebit ? 'selected' : ''}>CREDIT (Jama)</option>
        </select>
      </td>
      <td class="py-3 px-3 text-right font-mono font-bold ${isDebit ? 'text-[#D93025]' : 'text-[#188038]'}" contenteditable="true" data-field="amount">
        ${entry.amount}
      </td>
      <td class="py-3 px-3 text-right font-mono text-[#86868B]" contenteditable="true" data-field="stated_running_balance">
        ${entry.stated_running_balance !== null && entry.stated_running_balance !== undefined ? entry.stated_running_balance : '-'}
      </td>
      <td class="py-3 px-3 text-center">
        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${confPct >= 85 ? 'bg-[#E6F4EA] text-[#188038]' : 'bg-[#FEF7E0] text-[#B06000]'}">
          ${confPct}%
        </span>
      </td>
      <td class="py-3 px-3 text-center">
        <button class="btn-check-row text-[#C7C7CC] hover:text-[#188038] transition" title="Mark line reviewed">
          <i data-lucide="check" class="w-4 h-4"></i>
        </button>
      </td>
    `;

    tr.addEventListener('mouseenter', () => highlightBoundingBox(entry.row_number));
    tr.addEventListener('mouseleave', () => unhighlightBoundingBoxes());

    tbody.appendChild(tr);
  });

  lucide.createIcons();
  attachTableInlineEditListeners();
}

function attachTableInlineEditListeners() {
  const rows = document.querySelectorAll('#audit-table-body tr');
  rows.forEach(tr => {
    const idx = parseInt(tr.dataset.index, 10);

    tr.querySelectorAll('[contenteditable="true"]').forEach(cell => {
      cell.addEventListener('blur', () => {
        const field = cell.dataset.field;
        let val = cell.textContent.trim();
        if (field === 'amount' || field === 'stated_running_balance') {
          val = parseFloat(val.replace(/[^0-9.-]/g, '')) || 0;
        }
        currentScanData.extraction.entries[idx][field] = val;
        recalculateFromTable();
      });
    });

    const select = tr.querySelector('select[data-field="transaction_type"]');
    if (select) {
      select.addEventListener('change', () => {
        currentScanData.extraction.entries[idx].transaction_type = select.value;
        recalculateFromTable();
      });
    }

    const checkBtn = tr.querySelector('.btn-check-row');
    if (checkBtn) {
      checkBtn.addEventListener('click', () => {
        tr.classList.toggle('bg-[#E6F4EA]/40');
        checkBtn.classList.toggle('text-[#188038]');
        showToast(`Row #${currentScanData.extraction.entries[idx].row_number} verified by merchant`);
      });
    }
  });
}

function recalculateFromTable() {
  if (!currentScanData) return;
  let totalDebit = 0;
  let totalCredit = 0;

  currentScanData.extraction.entries.forEach(entry => {
    const amt = parseFloat(entry.amount) || 0;
    if (entry.transaction_type === 'DEBIT') {
      totalDebit += amt;
    } else {
      totalCredit += amt;
    }
  });

  const netBal = totalDebit - totalCredit;

  document.getElementById('val-calc-debit').textContent = `₹${totalDebit.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
  document.getElementById('val-calc-credit').textContent = `₹${totalCredit.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
  document.getElementById('val-calc-balance').textContent = `₹${netBal.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;

  const statedDebit = currentScanData.extraction.stated_total_debit;
  if (statedDebit) {
    const dDiff = Math.abs(statedDebit - totalDebit);
    document.getElementById('delta-debit').textContent = dDiff > 1 ? `⚠️ Mismatch: ₹${dDiff.toFixed(2)}` : '✅ Debits match';
    document.getElementById('delta-debit').className = dDiff > 1 ? 'text-[11px] text-[#D93025] font-bold' : 'text-[11px] text-[#188038] font-bold';
  }
}

async function commitAuditToDatabase() {
  const commitBtn = document.getElementById('btn-commit-khata');
  commitBtn.disabled = true;
  commitBtn.innerHTML = 'Committing...';

  try {
    const res = await fetch('/api/commit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scan_id: currentScanData.scan_id,
        image_url: currentScanData.image_url,
        extraction: currentScanData.extraction,
        verification: currentScanData.verification
      })
    });

    if (!res.ok) throw new Error('Commit failed');
    const result = await res.json();

    showToast('Khata ledger successfully committed to database!');
    switchTab('tab-dashboard');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    commitBtn.disabled = false;
    commitBtn.innerHTML = '<i data-lucide="check-circle-2" class="w-4 h-4"></i><span>Approve & Commit to Khata</span>';
    lucide.createIcons();
  }
}

// ==========================================
// KHATA & DUES DASHBOARD
// ==========================================
function initDashboard() {
  loadDashboardData();
}

async function loadDashboardData() {
  try {
    const res = await fetch('/api/dashboard');
    if (!res.ok) throw new Error('Failed to load dashboard');
    const data = await res.json();
    allCustomersCache = data.customers || [];

    // Metrics
    const totalUdhaar = data.metrics.total_outstanding_udhaar;
    document.getElementById('dash-total-udhaar').textContent = `₹${totalUdhaar.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
    document.getElementById('dash-total-credit').textContent = `₹${data.metrics.total_credit_all.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
    document.getElementById('dash-high-risk-count').textContent = data.metrics.high_risk_count;
    document.getElementById('dash-active-debtors').textContent = data.metrics.active_debtors;
    document.getElementById('dash-scan-count').textContent = (data.recent_scans || []).length;

    // AI Risk Engine Counts
    document.getElementById('count-low-risk').textContent = data.metrics.low_risk_count;
    document.getElementById('count-med-risk').textContent = data.metrics.medium_risk_count;
    document.getElementById('count-high-risk').textContent = data.metrics.high_risk_count;

    renderAgingChart(data.metrics.aging_buckets);
    renderCustomersTable(allCustomersCache);
    populateReminderCustomerDropdown(allCustomersCache);
    updateCashflowSimulator(totalUdhaar);
  } catch (err) {
    console.error('Dashboard load error:', err);
  }
}

function renderAgingChart(agingBuckets) {
  const ctx = document.getElementById('agingChart');
  if (!ctx) return;

  if (currentAgingChart) {
    currentAgingChart.destroy();
  }

  const labels = Object.keys(agingBuckets || {});
  const values = Object.values(agingBuckets || {});

  currentAgingChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Outstanding Udhaar (₹)',
        data: values,
        backgroundColor: [
          '#34A853', // Green
          '#4285F4', // Blue
          '#FBBC05', // Yellow
          '#EA4335'  // Red
        ],
        borderRadius: 12,
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          grid: { color: 'rgba(0, 0, 0, 0.04)' },
          ticks: { color: '#86868B', font: { family: 'JetBrains Mono' } }
        },
        x: {
          grid: { display: false },
          ticks: { color: '#86868B' }
        }
      }
    }
  });
}

function renderCustomersTable(customers) {
  const tbody = document.getElementById('customer-table-body');
  tbody.innerHTML = '';

  if (!customers || customers.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center py-6 text-[#86868B]">No matching customer records found.</td></tr>';
    return;
  }

  customers.forEach(cust => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-[#F8F9FA] transition text-xs';

    const riskBadge = cust.risk_level === 'HIGH' ?
      '<span class="px-2.5 py-0.5 rounded-full text-[10px] bg-[#FCE8E6] text-[#D93025] font-bold">HIGH</span>' :
      (cust.risk_level === 'MEDIUM' ?
        '<span class="px-2.5 py-0.5 rounded-full text-[10px] bg-[#FEF7E0] text-[#B06000] font-bold">MEDIUM</span>' :
        '<span class="px-2.5 py-0.5 rounded-full text-[10px] bg-[#E6F4EA] text-[#188038] font-bold">LOW</span>');

    tr.innerHTML = `
      <td class="py-3 px-3 font-sans font-bold text-[#1D1D1F]">${cust.customer_name}</td>
      <td class="py-3 px-3 text-[#86868B] font-sans">${cust.phone_number || '-'}</td>
      <td class="py-3 px-3 text-right font-mono text-[#D93025]">₹${cust.total_debit.toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
      <td class="py-3 px-3 text-right font-mono text-[#188038]">₹${cust.total_credit.toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
      <td class="py-3 px-3 text-right font-mono font-bold text-[#1D1D1F]">₹${cust.net_due.toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
      <td class="py-3 px-3 text-center text-[#86868B] font-mono">${cust.days_overdue} d</td>
      <td class="py-3 px-3 text-center font-bold text-[#1D1D1F]">${cust.risk_score}/100</td>
      <td class="py-3 px-3 text-center">${riskBadge}</td>
      <td class="py-3 px-3 text-center">
        <button class="btn-prep-reminder btn-action-secondary text-[11px] py-1 px-3" data-customer="${cust.customer_name}">
          Draft &rarr;
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  document.querySelectorAll('.btn-prep-reminder').forEach(btn => {
    btn.addEventListener('click', () => {
      const custName = btn.dataset.customer;
      prepareReminderForCustomer(custName);
    });
  });
}

function populateReminderCustomerDropdown(customers) {
  const select = document.getElementById('reminder-customer-select');
  select.innerHTML = '<option value="">Choose a customer...</option>';
  (customers || []).forEach(cust => {
    const opt = document.createElement('option');
    opt.value = cust.customer_name;
    opt.textContent = `${cust.customer_name} (₹${cust.net_due.toFixed(2)} due)`;
    select.appendChild(opt);
  });
}

// Cashflow Simulator
function updateCashflowSimulator(totalUdhaar) {
  const slider = document.getElementById('recovery-slider');
  const sliderValLabel = document.getElementById('recovery-slider-val');
  const cashDisplay = document.getElementById('simulated-recovery-cash');

  function calculate() {
    const pct = parseInt(slider.value, 10);
    sliderValLabel.textContent = `${pct}%`;
    const recovered = (totalUdhaar || 0) * (pct / 100);
    cashDisplay.textContent = `₹${recovered.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
  }

  slider.addEventListener('input', calculate);
  calculate();
}

// ==========================================
// SMART MULTILINGUAL REMINDERS & DYNAMIC UPI
// ==========================================
function initReminderControls() {
  const custSelect = document.getElementById('reminder-customer-select');
  const langBtns = document.querySelectorAll('.lang-btn');
  const toneInputs = document.querySelectorAll('input[name="tone"]');
  const regenBtn = document.getElementById('btn-generate-draft');
  const approveBtn = document.getElementById('btn-approve-log');

  langBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      langBtns.forEach(b => {
        b.classList.remove('active', 'border-[#0B57D0]', 'bg-[#E8F0FE]', 'text-[#0842A0]');
        b.classList.add('border-[#E5E5EA]', 'bg-white', 'text-[#515154]');
      });

      btn.classList.add('active', 'border-[#0B57D0]', 'bg-[#E8F0FE]', 'text-[#0842A0]');
      btn.classList.remove('border-[#E5E5EA]', 'bg-white', 'text-[#515154]');

      currentSelectedLanguage = btn.dataset.lang;
      document.getElementById('draft-lang-pill').textContent = currentSelectedLanguage;
      fetchReminderDraft();
    });
  });

  toneInputs.forEach(input => {
    input.addEventListener('change', () => {
      currentSelectedTone = input.value;
      fetchReminderDraft();
    });
  });

  custSelect.addEventListener('change', () => {
    fetchReminderDraft();
  });

  regenBtn.addEventListener('click', () => {
    fetchReminderDraft();
  });

  approveBtn.addEventListener('click', async () => {
    const custName = custSelect.value;
    if (!custName) {
      showToast('Select a customer first', 'error');
      return;
    }

    try {
      const res = await fetch('/api/reminder/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: custName,
          phone_number: '',
          net_due: 0,
          language: currentSelectedLanguage,
          tone: currentSelectedTone,
          message_text: document.getElementById('preview-message-text').textContent,
          whatsapp_url: document.getElementById('btn-send-whatsapp').href,
          human_approved: true
        })
      });
      if (!res.ok) throw new Error('Approval log failed');
      showToast(`Reminder for ${custName} approved and logged in merchant registry!`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function prepareReminderForCustomer(customerName) {
  const custSelect = document.getElementById('reminder-customer-select');
  custSelect.value = customerName;
  switchTab('tab-reminders');
  fetchReminderDraft();
}

async function fetchReminderDraft() {
  const custName = document.getElementById('reminder-customer-select').value;
  if (!custName) return;

  try {
    const url = `/api/customer/${encodeURIComponent(custName)}/reminder?language=${encodeURIComponent(currentSelectedLanguage)}&tone=${encodeURIComponent(currentSelectedTone)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to generate draft');
    const draft = await res.json();

    document.getElementById('preview-recipient').textContent = draft.customer_name;
    document.getElementById('preview-due').textContent = `₹${draft.net_due.toLocaleString('en-IN', {minimumFractionDigits: 2})} Due`;
    document.getElementById('preview-message-text').textContent = draft.message_text;

    const waBtn = document.getElementById('btn-send-whatsapp');
    waBtn.href = draft.whatsapp_url;

    // Generate Dynamic BharatPe/Paytm UPI QR Code for exact due balance
    const upiUri = `upi://pay?pa=manjunatha.kirana@okaxis&pn=Sri%20Manjunatha%20Kirana&am=${draft.net_due}&cu=INR`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(upiUri)}`;
    document.getElementById('upi-qr-image').src = qrUrl;
  } catch (err) {
    console.error('Error drafting reminder:', err);
  }
}

// ==========================================
// ADVANCED FEATURES: VOICE READOUT & SEARCH
// ==========================================
function initAdvancedFeatures() {
  // Voice Speech Accessibility
  const voiceBtn = document.getElementById('btn-audio-summary');
  const voiceLabel = document.getElementById('audio-btn-label');

  voiceBtn.addEventListener('click', () => {
    if (!('speechSynthesis' in window)) {
      showToast('Speech audio not supported in this browser', 'error');
      return;
    }

    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      voiceLabel.textContent = 'Voice Summary';
      return;
    }

    const totalUdhaar = document.getElementById('dash-total-udhaar').textContent;
    const activeDebtors = document.getElementById('dash-active-debtors').textContent;
    const highRisk = document.getElementById('dash-high-risk-count').textContent;

    const speechText = `Namaste! LedgerLens Khata Summary. Total outstanding udhaar is ${totalUdhaar} across ${activeDebtors} active accounts. ${highRisk} accounts are categorized as high risk requiring follow up.`;
    
    const utterance = new SpeechSynthesisUtterance(speechText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    utterance.onstart = () => {
      voiceLabel.textContent = 'Speaking...';
    };
    utterance.onend = () => {
      voiceLabel.textContent = 'Voice Summary';
    };

    window.speechSynthesis.speak(utterance);
    showToast('Playing voice khata summary');
  });

  // Customer Registry Instant Search Filter
  const searchInput = document.getElementById('customer-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.toLowerCase().trim();
      const filtered = allCustomersCache.filter(c => 
        c.customer_name.toLowerCase().includes(q) || 
        (c.phone_number && c.phone_number.includes(q)) ||
        c.risk_level.toLowerCase().includes(q)
      );
      renderCustomersTable(filtered);
    });
  }
}

// ==========================================
// HEADER CONTROLS & UTILS
// ==========================================
function initHeaderControls() {
  document.getElementById('btn-export-csv').addEventListener('click', () => {
    window.location.href = '/api/export/csv';
    showToast('Exporting complete ledger to CSV...');
  });

  document.getElementById('btn-header-scan').addEventListener('click', () => {
    switchTab('tab-scan');
  });
}

// ==========================================
// INTERACTIVE GUIDE & AI COPILOT CHATBOX
// ==========================================
function initProjectGuideAndChat() {
  // Guide Modal controls
  const guideModal = document.getElementById('project-guide-modal');
  const btnOpenGuide = document.getElementById('btn-project-guide');
  const btnBannerOpen = document.getElementById('btn-banner-open-guide');
  const btnCloseGuide = document.getElementById('btn-close-guide-modal');
  const btnStartTesting = document.getElementById('btn-guide-start-testing');
  const banner = document.getElementById('welcome-guide-banner');
  const btnDismissBanner = document.getElementById('btn-dismiss-banner');

  function openGuide() {
    if (guideModal) {
      guideModal.classList.remove('hidden');
      lucide.createIcons();
    }
  }

  function closeGuide() {
    if (guideModal) {
      guideModal.classList.add('hidden');
    }
  }

  if (btnOpenGuide) btnOpenGuide.addEventListener('click', openGuide);
  if (btnBannerOpen) btnBannerOpen.addEventListener('click', openGuide);
  if (btnCloseGuide) btnCloseGuide.addEventListener('click', closeGuide);
  if (btnStartTesting) {
    btnStartTesting.addEventListener('click', () => {
      closeGuide();
      switchTab('tab-scan');
    });
  }
  if (btnDismissBanner && banner) {
    btnDismissBanner.addEventListener('click', () => {
      banner.style.display = 'none';
    });
  }

  // AI Copilot Chatbox controls (Floating & Always Open by default)
  const chatDrawer = document.getElementById('chat-drawer');
  const chatHeaderBar = document.getElementById('chat-header-bar');
  const btnMinimizeChat = document.getElementById('btn-minimize-chat');
  const chatMinIcon = document.getElementById('chat-min-icon');
  const chatBodyCollapsible = document.getElementById('chat-body-collapsible');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-user-input');
  const chatContainer = document.getElementById('chat-messages-container');
  const suggestChips = document.querySelectorAll('.chat-suggest-chip');
  let chatHistory = [];
  let isChatMinimized = false;

  function toggleChatMinimize(e) {
    if (e && e.target && (e.target.closest('input') || e.target.closest('form'))) {
      return;
    }
    isChatMinimized = !isChatMinimized;
    if (isChatMinimized) {
      if (chatBodyCollapsible) chatBodyCollapsible.classList.add('hidden');
      if (chatDrawer) {
        chatDrawer.classList.remove('h-[540px]');
        chatDrawer.classList.add('h-auto');
      }
      if (chatMinIcon) {
        chatMinIcon.setAttribute('data-lucide', 'maximize-2');
      }
    } else {
      if (chatBodyCollapsible) chatBodyCollapsible.classList.remove('hidden');
      if (chatDrawer) {
        chatDrawer.classList.remove('h-auto');
        chatDrawer.classList.add('h-[540px]');
      }
      if (chatMinIcon) {
        chatMinIcon.setAttribute('data-lucide', 'minus');
      }
      if (chatInput) chatInput.focus();
    }
    lucide.createIcons();
  }

  if (btnMinimizeChat) {
    btnMinimizeChat.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleChatMinimize();
    });
  }

  if (chatHeaderBar) {
    chatHeaderBar.addEventListener('click', (e) => {
      // If clicking directly on header, minimize/expand
      if (!e.target.closest('#btn-minimize-chat')) {
        toggleChatMinimize();
      }
    });
  }

  suggestChips.forEach(chip => {
    chip.addEventListener('click', () => {
      chatInput.value = chip.textContent.trim();
      sendChatMessage(chatInput.value);
    });
  });

  if (chatForm) {
    chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = chatInput.value.trim();
      if (!text) return;
      sendChatMessage(text);
    });
  }

  async function sendChatMessage(query) {
    chatInput.value = '';

    // Append User Message
    appendMessage('user', query);
    chatHistory.push({ role: 'user', content: query });

    // Loading indicator
    const loadingId = 'loading-' + Date.now();
    const loadingDiv = document.createElement('div');
    loadingDiv.id = loadingId;
    loadingDiv.className = 'flex items-start space-x-2 text-xs text-[#86868B] animate-pulse';
    loadingDiv.innerHTML = `
      <div class="w-6 h-6 rounded-full bg-[#D3E3FD] flex items-center justify-center text-[#0842A0] text-[10px] shrink-0 font-bold">AI</div>
      <div class="bg-[#F8F9FA] p-2.5 rounded-[18px] text-[#515154]">Thinking...</div>
    `;
    chatContainer.appendChild(loadingDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: query, history: chatHistory })
      });
      const data = await res.json();
      const loadingEl = document.getElementById(loadingId);
      if (loadingEl) loadingEl.remove();

      appendMessage('assistant', data.reply);
      chatHistory.push({ role: 'assistant', content: data.reply });
    } catch (err) {
      const loadingEl = document.getElementById(loadingId);
      if (loadingEl) loadingEl.remove();
      appendMessage('assistant', '⚠️ Sorry, I encountered an issue connecting to Gemini. Please try again!');
    }
  }

  function appendMessage(role, text) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `flex items-start space-x-2 text-xs ${role === 'user' ? 'justify-end' : ''}`;

    let formattedText = text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/\n\n/g, '<br><br>')
      .replace(/\n• /g, '<br>&bull; ')
      .replace(/\n/g, '<br>');

    if (role === 'user') {
      msgDiv.innerHTML = `
        <div class="bg-[#0B57D0] text-white p-3 rounded-[18px] rounded-tr-sm max-w-[85%] leading-relaxed shadow-sm">
          ${formattedText}
        </div>
      `;
    } else {
      msgDiv.innerHTML = `
        <div class="w-6 h-6 rounded-full bg-[#D3E3FD] flex items-center justify-center text-[#0842A0] text-[10px] shrink-0 font-bold">AI</div>
        <div class="bg-[#F8F9FA] border border-[#E5E5EA] p-3 rounded-[18px] rounded-tl-sm text-[#1D1D1F] max-w-[85%] leading-relaxed shadow-sm">
          ${formattedText}
        </div>
      `;
    }

    chatContainer.appendChild(msgDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
  }
}

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  const msg = document.getElementById('toast-msg');
  const icon = document.getElementById('toast-icon');

  msg.textContent = message;
  icon.setAttribute('data-lucide', type === 'error' ? 'alert-circle' : 'check-circle');
  icon.className = `w-4 h-4 mr-1 ${type === 'error' ? 'text-[#D93025]' : 'text-[#34A853]'}`;
  lucide.createIcons();

  toast.className = 'fixed bottom-6 right-6 z-50 transform transition-all duration-300 pointer-events-none translate-y-0 opacity-100';

  setTimeout(() => {
    toast.className = 'fixed bottom-6 right-6 z-50 transform translate-y-24 opacity-0 transition-all duration-300 pointer-events-none';
  }, 3500);
}
