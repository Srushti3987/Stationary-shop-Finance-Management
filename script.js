/* Stationery Store Finance - script.js
   - In-memory array "transactions" holds all entries
   - Supports add / edit / delete / search / filter / export to Excel
   - Clean modular functions and comments
*/

(() => {
  // ----- state -----
  let transactions = []; // { id, date (yyyy-mm-dd), type, desc, amount }
  let editId = null;

  // ----- DOM refs -----
  const $ = id => document.getElementById(id);
  const txForm = $('txForm');
  const txDate = $('txDate');
  const txType = $('txType');
  const txDesc = $('txDesc');
  const txAmount = $('txAmount');
  const submitBtn = $('submitBtn');
  const resetBtn = $('resetBtn');

  const txTableBody = document.querySelector('#txTable tbody');
  const totalSalesEl = $('totalSales');
  const totalPurchasesEl = $('totalPurchases');
  const totalExpensesEl = $('totalExpenses');
  const netProfitEl = $('netProfit');

  const searchInput = $('searchInput');
  const filterType = $('filterType');
  const filterMonth = $('filterMonth');
  const clearFiltersBtn = $('clearFilters');

  const reportMonth = $('reportMonth');
  const reportYear = $('reportYear');
  const generateReportBtn = $('generateReport');
  const downloadExcelBtn = $('downloadExcel');
  const reportSummary = $('reportSummary');
  const clockEl = $('clock');

  // ----- util helpers -----
  const formatAmount = v => `₹${Number(v || 0).toFixed(2)}`;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);

  // ----- render functions -----
  function renderTable(list = transactions) {
    txTableBody.innerHTML = '';
    if (!list.length) {
      txTableBody.innerHTML = '<tr><td colspan="5" style="color:var(--muted)">No transactions yet.</td></tr>';
      return;
    }
    list.forEach(tx => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${tx.date}</td>
        <td>${tx.type}</td>
        <td>${escapeHtml(tx.desc)}</td>
        <td>${Number(tx.amount).toFixed(2)}</td>
        <td class="actions">
          <button class="btn ghost" data-id="${tx.id}" data-action="edit">Edit</button>
          <button class="btn" data-id="${tx.id}" data-action="delete">Delete</button>
        </td>
      `;
      txTableBody.appendChild(tr);
    });
  }

  function escapeHtml(text){
    return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  }

  function calculateTotals(list = transactions) {
    const totals = {Sales:0, Purchase:0, Purchases:0, Expense:0, Expenses:0};
    // We'll consider both "Purchase" and "Purchases" as purchase type protection
    list.forEach(tx => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'Sale') totals.Sales += amt;
      if (tx.type === 'Purchase') totals.Purchases += amt;
      if (tx.type === 'Expense') totals.Expenses += amt;
    });
    const net = totals.Sales - (totals.Purchases + totals.Expenses);
    totalSalesEl.textContent = formatAmount(totals.Sales);
    totalPurchasesEl.textContent = formatAmount(totals.Purchases);
    totalExpensesEl.textContent = formatAmount(totals.Expenses);
    netProfitEl.textContent = formatAmount(net);
    // color net profit red if negative
    netProfitEl.style.color = net < 0 ? 'var(--danger)' : 'var(--success)';
  }

  // ----- form actions -----
  function clearForm() {
    txForm.reset();
    editId = null;
    submitBtn.textContent = 'Add Transaction';
  }

  function populateFormForEdit(id) {
    const tx = transactions.find(t => t.id === id);
    if (!tx) return;
    txDate.value = tx.date;
    txType.value = tx.type;
    txDesc.value = tx.desc;
    txAmount.value = tx.amount;
    editId = id;
    submitBtn.textContent = 'Update Transaction';
    window.location.hash = '#add';
    txDate.focus();
  }

  function addOrUpdateTransaction() {
    const date = txDate.value;
    const type = txType.value;
    const desc = txDesc.value.trim();
    const amount = parseFloat(txAmount.value);

    // validation
    if (!date || !type || !desc || isNaN(amount)) {
      alert('Please fill all fields with valid values.');
      return;
    }
    if (amount < 0) { alert('Amount cannot be negative.'); return; }

    if (editId) {
      // update
      const idx = transactions.findIndex(t => t.id === editId);
      if (idx >= 0) {
        transactions[idx] = { ...transactions[idx], date, type, desc, amount };
        editId = null;
      }
    } else {
      // add
      const newTx = { id: uid(), date, type, desc, amount };
      transactions.unshift(newTx); // newest first
    }

    // refresh UI
    applyFiltersAndRender();
    clearForm();
  }

  // ----- delete -----
  function deleteTransaction(id) {
    if (!confirm('Delete this transaction?')) return;
    transactions = transactions.filter(t => t.id !== id);
    applyFiltersAndRender();
  }

  // ----- filters / search -----
  function applyFiltersAndRender() {
    const q = searchInput.value.trim().toLowerCase();
    const typeF = filterType.value;
    const monthF = filterMonth.value; // format YYYY-MM

    let filtered = transactions.slice();

    if (typeF && typeF !== 'all') filtered = filtered.filter(t => t.type === typeF);
    if (monthF) filtered = filtered.filter(t => t.date.startsWith(monthF));
    if (q) filtered = filtered.filter(t => t.desc.toLowerCase().includes(q));

    renderTable(filtered);
    calculateTotals(filtered);
  }

  // ----- reports -----
  function populateReportYears() {
    const years = new Set(transactions.map(t => t.date.slice(0,4)));
    const currentYear = new Date().getFullYear().toString();
    // ensure range includes current year
    let maxYear = currentYear;
    if (years.size) {
      const arr = Array.from(years).sort();
      maxYear = arr[arr.length-1] > maxYear ? arr[arr.length-1] : maxYear;
    }
    reportYear.innerHTML = '<option value="all">All</option>';
    for (let y = 2022; y <= Number(maxYear); y++){
      const opt = document.createElement('option');
      opt.value = y;
      opt.textContent = y;
      reportYear.appendChild(opt);
    }
  }

  function generateReport() {
    const month = reportMonth.value; // yyyy-mm or empty
    const year = reportYear.value;

    let list = transactions.slice();
    if (year !== 'all') list = list.filter(t => t.date.startsWith(year));
    if (month) list = list.filter(t => t.date.startsWith(month));

    const sums = {Sales:0, Purchases:0, Expenses:0};
    list.forEach(t => {
      if (t.type === 'Sale') sums.Sales += Number(t.amount);
      if (t.type === 'Purchase') sums.Purchases += Number(t.amount);
      if (t.type === 'Expense') sums.Expenses += Number(t.amount);
    });
    const net = sums.Sales - (sums.Purchases + sums.Expenses);
    // update report UI
    reportSummary.innerHTML = `
      <div class="summary-item"><strong>Sales:</strong> ${formatAmount(sums.Sales)}</div>
      <div class="summary-item"><strong>Purchases:</strong> ${formatAmount(sums.Purchases)}</div>
      <div class="summary-item"><strong>Expenses:</strong> ${formatAmount(sums.Expenses)}</div>
      <div class="summary-item"><strong>Net Profit/Loss:</strong> ${formatAmount(net)}</div>
    `;
  }

  // ----- excel export (SheetJS) -----
  function downloadExcel() {
    if (!transactions.length) { alert('No data to export'); return; }

    // Optionally apply current filters to export only visible data:
    const exportVisible = false; // set true if you want to export filtered view
    let dataToExport = exportVisible ? (function(){
      const q = searchInput.value.trim().toLowerCase();
      const typeF = filterType.value;
      const monthF = filterMonth.value;
      return transactions.filter(t => {
        if (typeF && typeF !== 'all' && t.type !== typeF) return false;
        if (monthF && !t.date.startsWith(monthF)) return false;
        if (q && !t.desc.toLowerCase().includes(q)) return false;
        return true;
      });
    })() : transactions;

    // Prepare worksheet rows (human readable)
    const rows = dataToExport.map(t => ({
      Date: t.date,
      Type: t.type,
      Description: t.desc,
      Amount: Number(t.amount)
    }));
    // add totals row
    const totals = {Sales:0, Purchases:0, Expenses:0};
    rows.forEach(r => {
      if (r.Type === 'Sale') totals.Sales += r.Amount;
      if (r.Type === 'Purchase') totals.Purchases += r.Amount;
      if (r.Type === 'Expense') totals.Expenses += r.Amount;
    });
    rows.push({});
    rows.push({ Date: 'TOTAL SALES', Amount: totals.Sales });
    rows.push({ Date: 'TOTAL PURCHASES', Amount: totals.Purchases });
    rows.push({ Date: 'TOTAL EXPENSES', Amount: totals.Expenses });
    rows.push({ Date: 'NET PROFIT', Amount: totals.Sales - (totals.Purchases + totals.Expenses) });

    const ws = XLSX.utils.json_to_sheet(rows, {header: ["Date","Type","Description","Amount"]});
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "StationeryFinance");
    const filename = `stationery_finance_data_${new Date().toISOString().slice(0,10)}.xlsx`;
    XLSX.writeFile(wb, filename);
    alert('Excel exported: ' + filename);
  }

  // ----- helpers for events -----
  function onTableClick(e) {
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;
    if (action === 'edit') populateFormForEdit(id);
    if (action === 'delete') deleteTransaction(id);
  }

  // ----- clock -----
  function startClock() {
    function tick() {
      const d = new Date();
      const hh = String(d.getHours()).padStart(2,'0');
      const mm = String(d.getMinutes()).padStart(2,'0');
      const ss = String(d.getSeconds()).padStart(2,'0');
      clockEl.textContent = `${hh}:${mm}:${ss}`;
    }
    tick();
    setInterval(tick,1000);
  }

  // ----- clear filters -----
  function clearFilters() {
    searchInput.value = '';
    filterType.value = 'all';
    filterMonth.value = '';
    applyFiltersAndRender();
  }

  // ----- init (attach events) -----
  function init() {
    // sample data (optional) - comment out if you want empty initial state
    transactions = [
      { id: uid(), date: todayISO(0), type: 'Sale', desc: 'A4 Notebook', amount: 250.00 },
      { id: uid(), date: todayISO(0), type: 'Purchase', desc: 'Packs of pens', amount: 120.00 },
      { id: uid(), date: todayISO(0), type: 'Expense', desc: 'Delivery charge', amount: 30.00 }
    ];

    // attach listeners
    submitBtn.addEventListener('click', addOrUpdateTransaction);
    resetBtn.addEventListener('click', clearForm);

    txTableBody.addEventListener('click', onTableClick);

    searchInput.addEventListener('input', applyFiltersAndRender);
    filterType.addEventListener('change', applyFiltersAndRender);
    filterMonth.addEventListener('change', applyFiltersAndRender);
    clearFiltersBtn.addEventListener('click', clearFilters);

    generateReportBtn.addEventListener('click', generateReport);
    downloadExcelBtn.addEventListener('click', downloadExcel);

    // populate report year options
    populateReportYears();

    // initial render
    applyFiltersAndRender();
    startClock();
  }

  function todayISO(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0,10);
  }

  // start
  init();
})();
