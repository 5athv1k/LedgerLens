// LedgerLens Frontend Client Application
let currentScanData = null;
let currentAgingChart = null;
let currentSelectedLanguage = 'English';
let currentSelectedTone = 'Polite & Friendly';

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initScanControls();
  initAuditControls();
  initDashboard();
  initReminderControls();
  initHeaderControls();
});

// ==========================================
// TABS NAVIGATION
// ==========================================
function initTabs() {
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-tab');

      tabButtons.forEach(b => b.classList.remove('active', 'border-emerald-400', 'text-emerald-300'));
      tabButtons.forEach(b => b.classList.add('border-transparent', 'text-slate-400'));

      btn.classList.add('active', 'border-emerald-400', 'text-emerald-300');
      btn.classList.remove('border-transparent', 'text-slate-400');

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
// SCAN & EXTRACTION CONTROLS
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
    dropZone.classList.add('border-indigo-500', 'bg-indigo-950/20');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('border-indigo-500', 'bg-indigo-950/20');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('border-indigo-500', 'bg-indigo-950/20');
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

  // Sample Presets
  document.querySelectorAll('.sample-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const sampleId = btn.getAttribute('data-sample');
      selectedSampleId = sampleId;
      selectedFile = null;
      fileLabel.textContent = `Preset: ${sampleId}`;
      processBtn.disabled = false;

      showPreviewImage(`/static/samples/${sampleId}.jpg`);
      // Auto run scan on preset click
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
  const img = document.getElementById('document-preview-img');
  placeholder.classList.add('hidden');
  img.src = src;
  img.classList.remove('hidden');
}

async function runExtraction(file, sampleId) {
  const laser = document.getElementById('scan-laser');
  const statusPill = document.getElementById('scan-status-pill');
  const streamContainer = document.getElementById('extracted-rows-stream');
  const jumpBox = document.getElementById('jump-to-audit-box');
  const processBtn = document.getElementById('btn-process-scan');

  laser.classList.remove('hidden');
  statusPill.textContent = 'Gemini 3.8 Reasoning & Multimodal Parsing...';
  statusPill.className = 'text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 animate-pulse';
  processBtn.disabled = true;

  streamContainer.innerHTML = `
    <div class="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-2 animate-pulse">
      <div class="h-4 bg-slate-800 rounded w-3/4"></div>
      <div class="h-3 bg-slate-800 rounded w-1/2"></div>
      <div class="h-3 bg-slate-800 rounded w-5/6"></div>
      <p class="text-[11px] text-indigo-400 mt-2 font-mono">Multilingual OCR + Bounding Box extraction in progress...</p>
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
      body: formData
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || 'Extraction failed');
    }

    const data = await res.json();
    currentScanData = data;

    laser.classList.add('hidden');
    statusPill.textContent = `Completed (${data.extraction.entries.length} entries)`;
    statusPill.className = 'text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';

    renderExtractionStream(data);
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
    laser.classList.add('hidden');
    statusPill.textContent = 'Extraction Error';
    statusPill.className = 'text-xs px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40';
    streamContainer.innerHTML = `
      <div class="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs text-rose-300">
        <strong>Extraction Error:</strong> ${err.message}
      </div>
    `;
    showToast(err.message, 'error');
  } finally {
    processBtn.disabled = false;
  }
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
    card.className = 'p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs hover:border-slate-700 transition space-y-1';

    const confPct = Math.round((entry.confidence || 0.95) * 100);
    const confColor = confPct >= 85 ? 'text-emerald-400 bg-emerald-500/10' : (confPct >= 70 ? 'text-amber-400 bg-amber-500/10' : 'text-rose-400 bg-rose-500/10');

    card.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="font-bold text-slate-200">#${entry.row_number} &bull; ${entry.customer_name}</span>
        <span class="font-mono font-bold ${isDebit ? 'text-rose-400' : 'text-emerald-400'}">
          ${isDebit ? '₹' + entry.amount.toLocaleString() : '+ ₹' + entry.amount.toLocaleString()}
        </span>
      </div>
      <div class="text-[11px] text-slate-400 flex items-center justify-between">
        <span class="truncate max-w-[180px]">${entry.description || 'Goods'}</span>
        <span class="px-1.5 py-0.5 rounded text-[10px] ${confColor} font-mono">${confPct}% OCR</span>
      </div>
      ${entry.customer_name_original ? `<div class="text-[10px] text-slate-500 font-sans">Original: ${entry.customer_name_original}</div>` : ''}
      ${entry.uncertain_flags && entry.uncertain_flags.length ? `
        <div class="text-[10px] text-amber-400/90 bg-amber-500/10 p-1.5 rounded border border-amber-500/20">
          ⚠️ ${entry.uncertain_flags.join(', ')}
        </div>
      ` : ''}
    `;
    container.appendChild(card);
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
  document.getElementById('delta-debit').className = verif.discrepancy_debit > 0 ? 'text-[10px] text-rose-400 font-bold' : 'text-[10px] text-emerald-400';

  document.getElementById('val-calc-credit').textContent = `₹${verif.calculated_total_credit.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
  document.getElementById('val-stated-credit').textContent = extraction.stated_total_credit ? `Stated: ₹${extraction.stated_total_credit.toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'Stated: N/A';
  document.getElementById('delta-credit').textContent = verif.discrepancy_credit > 0 ? `⚠️ Mismatch: ₹${verif.discrepancy_credit.toFixed(2)}` : '✅ Credits match';
  document.getElementById('delta-credit').className = verif.discrepancy_credit > 0 ? 'text-[10px] text-rose-400 font-bold' : 'text-[10px] text-emerald-400';

  document.getElementById('val-calc-balance').textContent = `₹${verif.calculated_net_balance.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
  document.getElementById('val-stated-balance').textContent = extraction.stated_closing_balance ? `Stated: ₹${extraction.stated_closing_balance.toLocaleString('en-IN', {minimumFractionDigits: 2})}` : 'Stated: N/A';
  document.getElementById('delta-balance').textContent = verif.discrepancy_balance > 0 ? `⚠️ Mismatch: ₹${verif.discrepancy_balance.toFixed(2)}` : '✅ Net balance verified';
  document.getElementById('delta-balance').className = verif.discrepancy_balance > 0 ? 'text-[10px] text-rose-400 font-bold' : 'text-[10px] text-emerald-400';

  const avgConf = Math.round((verif.confidence_average || 0.95) * 100);
  document.getElementById('val-avg-confidence').textContent = `${avgConf}%`;
  document.getElementById('val-issue-count').textContent = `${verif.issues.length} audit flags`;

  // Render Issues Alerts
  const issuesContainer = document.getElementById('issues-container');
  issuesContainer.innerHTML = '';

  if (verif.issues.length === 0) {
    issuesContainer.innerHTML = `
      <div class="p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-xs text-emerald-300 flex items-center justify-between">
        <span class="flex items-center">
          <i data-lucide="check-circle-2" class="w-4 h-4 mr-2 text-emerald-400"></i>
          <strong>Zero Arithmetic Inconsistencies:</strong> Python engine confirmed page totals match calculated sums.
        </span>
        <span class="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200">Verified</span>
      </div>
    `;
  } else {
    verif.issues.forEach(iss => {
      const isCrit = iss.severity === 'CRITICAL';
      const box = document.createElement('div');
      box.className = `p-3 rounded-xl text-xs flex items-start justify-between ${isCrit ? 'bg-rose-950/40 border border-rose-800/60 text-rose-200' : 'bg-amber-950/30 border border-amber-800/40 text-amber-200'}`;
      box.innerHTML = `
        <div class="flex items-start space-x-2">
          <i data-lucide="${isCrit ? 'alert-octagon' : 'alert-triangle'}" class="w-4 h-4 shrink-0 mt-0.5 ${isCrit ? 'text-rose-400' : 'text-amber-400'}"></i>
          <div>
            <div class="font-semibold">${iss.message}</div>
            ${iss.suggested_fix ? `<div class="text-[11px] text-slate-400 mt-0.5">Tip: ${iss.suggested_fix}</div>` : ''}
          </div>
        </div>
        <span class="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded ${isCrit ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'}">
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
    tr.className = 'hover:bg-slate-800/40 transition group';
    tr.dataset.index = idx;

    const isDebit = entry.transaction_type === 'DEBIT';
    const confPct = Math.round((entry.confidence || 0.95) * 100);

    tr.innerHTML = `
      <td class="py-3 px-3 text-slate-500 font-mono">${entry.row_number}</td>
      <td class="py-3 px-3 font-sans text-slate-300" contenteditable="true" data-field="date">${entry.date}</td>
      <td class="py-3 px-3">
        <div class="font-sans font-semibold text-white" contenteditable="true" data-field="customer_name">${entry.customer_name}</div>
        ${entry.customer_name_original ? `<div class="text-[10px] text-slate-500 font-sans" contenteditable="true" data-field="customer_name_original">${entry.customer_name_original}</div>` : ''}
      </td>
      <td class="py-3 px-3 font-sans text-slate-300" contenteditable="true" data-field="description">${entry.description || ''}</td>
      <td class="py-3 px-3">
        <select class="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[11px] font-sans ${isDebit ? 'text-rose-400' : 'text-emerald-400'}" data-field="transaction_type">
          <option value="DEBIT" ${isDebit ? 'selected' : ''}>DEBIT (Udhaar)</option>
          <option value="CREDIT" ${!isDebit ? 'selected' : ''}>CREDIT (Jama)</option>
        </select>
      </td>
      <td class="py-3 px-3 text-right font-mono font-bold ${isDebit ? 'text-rose-400' : 'text-emerald-400'}" contenteditable="true" data-field="amount">
        ${entry.amount}
      </td>
      <td class="py-3 px-3 text-right font-mono text-slate-400" contenteditable="true" data-field="stated_running_balance">
        ${entry.stated_running_balance !== null && entry.stated_running_balance !== undefined ? entry.stated_running_balance : '-'}
      </td>
      <td class="py-3 px-3 text-center">
        <span class="px-2 py-0.5 rounded text-[10px] font-mono ${confPct >= 85 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}">
          ${confPct}%
        </span>
      </td>
      <td class="py-3 px-3 text-center">
        <button class="btn-check-row text-slate-500 hover:text-emerald-400 transition" title="Mark line reviewed">
          <i data-lucide="check" class="w-4 h-4"></i>
        </button>
      </td>
    `;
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
        tr.classList.toggle('bg-emerald-950/20');
        checkBtn.classList.toggle('text-emerald-400');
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
    document.getElementById('delta-debit').className = dDiff > 1 ? 'text-[10px] text-rose-400 font-bold' : 'text-[10px] text-emerald-400';
  }
}

async function commitAuditToDatabase() {
  const commitBtn = document.getElementById('btn-commit-khata');
  commitBtn.disabled = true;
  commitBtn.innerHTML = '<span class="animate-spin mr-2">&bull;</span> Committing...';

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
    commitBtn.innerHTML = '<i data-lucide="check-circle-2" class="w-4 h-4 mr-1.5"></i><span>Approve & Commit to Khata</span>';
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

    // Metrics
    document.getElementById('dash-total-udhaar').textContent = `₹${data.metrics.total_outstanding_udhaar.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
    document.getElementById('dash-total-credit').textContent = `₹${data.metrics.total_credit_all.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
    document.getElementById('dash-high-risk-count').textContent = data.metrics.high_risk_count;
    document.getElementById('dash-active-debtors').textContent = data.metrics.active_debtors;
    document.getElementById('dash-scan-count').textContent = (data.recent_scans || []).length;

    // AI Risk Engine Counts
    document.getElementById('count-low-risk').textContent = data.metrics.low_risk_count;
    document.getElementById('count-med-risk').textContent = data.metrics.medium_risk_count;
    document.getElementById('count-high-risk').textContent = data.metrics.high_risk_count;

    renderAgingChart(data.metrics.aging_buckets);
    renderCustomersTable(data.customers);
    populateReminderCustomerDropdown(data.customers);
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
          'rgba(52, 211, 153, 0.7)',
          'rgba(99, 102, 241, 0.7)',
          'rgba(251, 191, 36, 0.7)',
          'rgba(244, 63, 94, 0.7)'
        ],
        borderColor: [
          '#34d399',
          '#6366f1',
          '#fbbf24',
          '#f43f5e'
        ],
        borderWidth: 1.5,
        borderRadius: 8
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
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8', font: { family: 'JetBrains Mono' } }
        },
        x: {
          grid: { display: false },
          ticks: { color: '#94a3b8' }
        }
      }
    }
  });
}

function renderCustomersTable(customers) {
  const tbody = document.getElementById('customer-table-body');
  tbody.innerHTML = '';

  if (!customers || customers.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center py-6 text-slate-500">No customer records in database yet.</td></tr>';
    return;
  }

  customers.forEach(cust => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-800/40 transition font-mono text-xs';

    const riskBadge = cust.risk_level === 'HIGH' ?
      '<span class="px-2 py-0.5 rounded text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold">HIGH</span>' :
      (cust.risk_level === 'MEDIUM' ?
        '<span class="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">MEDIUM</span>' :
        '<span class="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">LOW</span>');

    tr.innerHTML = `
      <td class="py-3 px-3 font-sans font-semibold text-white">${cust.customer_name}</td>
      <td class="py-3 px-3 text-slate-400 font-sans">${cust.phone_number || '-'}</td>
      <td class="py-3 px-3 text-right text-rose-400">₹${cust.total_debit.toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
      <td class="py-3 px-3 text-right text-emerald-400">₹${cust.total_credit.toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
      <td class="py-3 px-3 text-right font-bold text-white">₹${cust.net_due.toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
      <td class="py-3 px-3 text-center text-slate-400">${cust.days_overdue} d</td>
      <td class="py-3 px-3 text-center">
        <span class="text-xs font-bold text-slate-200">${cust.risk_score}/100</span>
      </td>
      <td class="py-3 px-3 text-center">${riskBadge}</td>
      <td class="py-3 px-3 text-center">
        <button class="btn-prep-reminder bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/30 px-2 py-1 rounded text-[10px] font-sans transition" data-customer="${cust.customer_name}">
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

// ==========================================
// SMART MULTILINGUAL REMINDERS
// ==========================================
function initReminderControls() {
  const custSelect = document.getElementById('reminder-customer-select');
  const langBtns = document.querySelectorAll('.lang-btn');
  const toneInputs = document.querySelectorAll('input[name="tone"]');
  const regenBtn = document.getElementById('btn-generate-draft');
  const approveBtn = document.getElementById('btn-approve-log');

  langBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      langBtns.forEach(b => b.classList.remove('active', 'border-indigo-500', 'bg-indigo-600/20', 'text-indigo-300'));
      langBtns.forEach(b => b.classList.add('border-slate-700', 'bg-slate-950', 'text-slate-400'));

      btn.classList.add('active', 'border-indigo-500', 'bg-indigo-600/20', 'text-indigo-300');
      btn.classList.remove('border-slate-700', 'bg-slate-950', 'text-slate-400');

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
  } catch (err) {
    console.error('Error drafting reminder:', err);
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

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  const msg = document.getElementById('toast-msg');
  const icon = document.getElementById('toast-icon');

  msg.textContent = message;
  toast.className = `fixed bottom-6 right-6 z-50 transform transition-all duration-300 pointer-events-none translate-y-0 opacity-100 ${type === 'error' ? 'text-rose-300' : 'text-emerald-300'}`;

  setTimeout(() => {
    toast.className = 'fixed bottom-6 right-6 z-50 transform translate-y-24 opacity-0 transition-all duration-300 pointer-events-none';
  }, 3500);
}
