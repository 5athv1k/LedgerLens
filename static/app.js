// LedgerLens Frontend Client Application — Google Store Design System Edition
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
// TABS NAVIGATION (Google Store Pill Bar)
// ==========================================
function initTabs() {
  const tabButtons = document.querySelectorAll('.nav-pill');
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
    dropZone.classList.add('border-[#0B57D0]', 'bg-[#E8F0FE]');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('border-[#0B57D0]', 'bg-[#E8F0FE]');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('border-[#0B57D0]', 'bg-[#E8F0FE]');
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
  statusPill.textContent = 'Gemini 3.8 Multimodal Reasoning...';
  statusPill.className = 'text-xs px-3 py-1 rounded-full bg-[#E8F0FE] text-[#0842A0] font-semibold border border-[#D3E3FD] animate-pulse';
  processBtn.disabled = true;

  streamContainer.innerHTML = `
    <div class="p-5 rounded-[20px] bg-[#FFFFFF] border border-[#DADCE0] text-xs space-y-2 animate-pulse">
      <div class="h-4 bg-[#E8EAED] rounded-full w-3/4"></div>
      <div class="h-3 bg-[#E8EAED] rounded-full w-1/2"></div>
      <div class="h-3 bg-[#E8EAED] rounded-full w-5/6"></div>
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
    statusPill.className = 'text-xs px-3 py-1 rounded-full bg-[#E6F4EA] text-[#188038] font-bold border border-[#34A853]/30';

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
    statusPill.className = 'text-xs px-3 py-1 rounded-full bg-[#FCE8E6] text-[#D93025] font-bold border border-[#D93025]/30';
    streamContainer.innerHTML = `
      <div class="p-4 rounded-[16px] bg-[#FCE8E6] border border-[#D93025]/40 text-xs text-[#D93025]">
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
    card.className = 'p-3.5 rounded-[16px] bg-[#FFFFFF] border border-[#DADCE0] text-xs hover:border-[#0B57D0] transition space-y-1 shadow-sm';

    const confPct = Math.round((entry.confidence || 0.95) * 100);
    const confClass = confPct >= 85 ? 'text-[#188038] bg-[#E6F4EA]' : (confPct >= 70 ? 'text-[#B06000] bg-[#FEF7E0]' : 'text-[#D93025] bg-[#FCE8E6]');

    card.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="font-bold text-[#191C1D]">#${entry.row_number} &bull; ${entry.customer_name}</span>
        <span class="font-bold font-mono ${isDebit ? 'text-[#D93025]' : 'text-[#188038]'}">
          ${isDebit ? '₹' + entry.amount.toLocaleString() : '+ ₹' + entry.amount.toLocaleString()}
        </span>
      </div>
      <div class="text-[12px] text-[#5F6368] flex items-center justify-between">
        <span class="truncate max-w-[200px]">${entry.description || 'Goods'}</span>
        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${confClass}">${confPct}% OCR</span>
      </div>
      ${entry.customer_name_original ? `<div class="text-[11px] text-[#5F6368] font-sans">Original: ${entry.customer_name_original}</div>` : ''}
      ${entry.uncertain_flags && entry.uncertain_flags.length ? `
        <div class="text-[11px] text-[#B06000] bg-[#FEF7E0] p-2 rounded-lg border border-[#F9AB00]/30">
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
      <div class="p-4 rounded-[20px] bg-[#E6F4EA] border border-[#34A853]/30 text-xs text-[#137333] flex items-center justify-between">
        <span class="flex items-center">
          <i data-lucide="check-circle-2" class="w-4 h-4 mr-2 text-[#188038]"></i>
          <strong>Zero Arithmetic Inconsistencies:</strong> Python engine confirmed page totals match calculated sums.
        </span>
        <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFFFFF] text-[#188038]">Verified</span>
      </div>
    `;
  } else {
    verif.issues.forEach(iss => {
      const isCrit = iss.severity === 'CRITICAL';
      const box = document.createElement('div');
      box.className = `p-4 rounded-[20px] text-xs flex items-start justify-between ${isCrit ? 'bg-[#FCE8E6] border border-[#D93025]/40 text-[#C5221F]' : 'bg-[#FEF7E0] border border-[#F9AB00]/40 text-[#B06000]'}`;
      box.innerHTML = `
        <div class="flex items-start space-x-2.5">
          <i data-lucide="${isCrit ? 'alert-octagon' : 'alert-triangle'}" class="w-4 h-4 shrink-0 mt-0.5 ${isCrit ? 'text-[#D93025]' : 'text-[#B06000]'}"></i>
          <div>
            <div class="font-bold">${iss.message}</div>
            ${iss.suggested_fix ? `<div class="text-[12px] text-[#5F6368] mt-0.5">Tip: ${iss.suggested_fix}</div>` : ''}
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
    tr.className = 'hover:bg-[#F8F9FA] transition group';
    tr.dataset.index = idx;

    const isDebit = entry.transaction_type === 'DEBIT';
    const confPct = Math.round((entry.confidence || 0.95) * 100);

    tr.innerHTML = `
      <td class="py-3 px-3 text-[#5F6368] font-mono">${entry.row_number}</td>
      <td class="py-3 px-3 font-sans text-[#191C1D]" contenteditable="true" data-field="date">${entry.date}</td>
      <td class="py-3 px-3">
        <div class="font-sans font-bold text-[#191C1D]" contenteditable="true" data-field="customer_name">${entry.customer_name}</div>
        ${entry.customer_name_original ? `<div class="text-[11px] text-[#5F6368] font-sans" contenteditable="true" data-field="customer_name_original">${entry.customer_name_original}</div>` : ''}
      </td>
      <td class="py-3 px-3 font-sans text-[#444746]" contenteditable="true" data-field="description">${entry.description || ''}</td>
      <td class="py-3 px-3">
        <select class="bg-[#FFFFFF] border border-[#DADCE0] rounded-full px-2 py-1 text-[11px] font-sans font-bold ${isDebit ? 'text-[#D93025]' : 'text-[#188038]'}" data-field="transaction_type">
          <option value="DEBIT" ${isDebit ? 'selected' : ''}>DEBIT (Udhaar)</option>
          <option value="CREDIT" ${!isDebit ? 'selected' : ''}>CREDIT (Jama)</option>
        </select>
      </td>
      <td class="py-3 px-3 text-right font-mono font-bold ${isDebit ? 'text-[#D93025]' : 'text-[#188038]'}" contenteditable="true" data-field="amount">
        ${entry.amount}
      </td>
      <td class="py-3 px-3 text-right font-mono text-[#5F6368]" contenteditable="true" data-field="stated_running_balance">
        ${entry.stated_running_balance !== null && entry.stated_running_balance !== undefined ? entry.stated_running_balance : '-'}
      </td>
      <td class="py-3 px-3 text-center">
        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${confPct >= 85 ? 'bg-[#E6F4EA] text-[#188038]' : 'bg-[#FEF7E0] text-[#B06000]'}">
          ${confPct}%
        </span>
      </td>
      <td class="py-3 px-3 text-center">
        <button class="btn-check-row text-[#BDC1C6] hover:text-[#188038] transition" title="Mark line reviewed">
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
        tr.classList.toggle('bg-[#E6F4EA]/50');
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

  // Google Store Color Palette: Google Blue, Green, Yellow, Red
  currentAgingChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Outstanding Udhaar (₹)',
        data: values,
        backgroundColor: [
          '#34A853', // Google Green (0-14d)
          '#4285F4', // Google Blue (15-30d)
          '#FBBC05', // Google Yellow (31-60d)
          '#EA4335'  // Google Red (60+d)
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
          grid: { color: 'rgba(0, 0, 0, 0.05)' },
          ticks: { color: '#5F6368', font: { family: 'Google Sans Text' } }
        },
        x: {
          grid: { display: false },
          ticks: { color: '#5F6368', font: { family: 'Google Sans Text' } }
        }
      }
    }
  });
}

function renderCustomersTable(customers) {
  const tbody = document.getElementById('customer-table-body');
  tbody.innerHTML = '';

  if (!customers || customers.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center py-6 text-[#5F6368]">No customer records in database yet.</td></tr>';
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
      <td class="py-3 px-3 font-sans font-bold text-[#191C1D]">${cust.customer_name}</td>
      <td class="py-3 px-3 text-[#5F6368] font-sans">${cust.phone_number || '-'}</td>
      <td class="py-3 px-3 text-right font-mono text-[#D93025]">₹${cust.total_debit.toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
      <td class="py-3 px-3 text-right font-mono text-[#188038]">₹${cust.total_credit.toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
      <td class="py-3 px-3 text-right font-mono font-bold text-[#191C1D]">₹${cust.net_due.toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
      <td class="py-3 px-3 text-center text-[#5F6368] font-mono">${cust.days_overdue} d</td>
      <td class="py-3 px-3 text-center font-bold text-[#191C1D]">${cust.risk_score}/100</td>
      <td class="py-3 px-3 text-center">${riskBadge}</td>
      <td class="py-3 px-3 text-center">
        <button class="btn-prep-reminder btn-google-outlined text-[11px] py-1 px-3" data-customer="${cust.customer_name}">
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
      langBtns.forEach(b => {
        b.classList.remove('active', 'border-[#0B57D0]', 'bg-[#E8F0FE]', 'text-[#0842A0]');
        b.classList.add('border-[#DADCE0]', 'bg-[#FFFFFF]', 'text-[#444746]');
      });

      btn.classList.add('active', 'border-[#0B57D0]', 'bg-[#E8F0FE]', 'text-[#0842A0]');
      btn.classList.remove('border-[#DADCE0]', 'bg-[#FFFFFF]', 'text-[#444746]');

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
  icon.setAttribute('data-lucide', type === 'error' ? 'alert-circle' : 'check-circle');
  icon.className = `w-4 h-4 mr-1 ${type === 'error' ? 'text-[#D93025]' : 'text-[#34A853]'}`;
  lucide.createIcons();

  toast.className = 'fixed bottom-6 right-6 z-50 transform transition-all duration-300 pointer-events-none translate-y-0 opacity-100';

  setTimeout(() => {
    toast.className = 'fixed bottom-6 right-6 z-50 transform translate-y-24 opacity-0 transition-all duration-300 pointer-events-none';
  }, 3500);
}
