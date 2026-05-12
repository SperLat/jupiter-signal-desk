import { buildSignalDesk, createJupiterClient, formatCurrency, formatPercent } from './jupiter-api.mjs';

const client = createJupiterClient();
const state = {
  desk: null,
  selectedIndex: 0,
};

const refreshButton = document.querySelector('#refreshButton');
const generatedAt = document.querySelector('#generatedAt');
const sourceBaseUrl = document.querySelector('#sourceBaseUrl');
const signals = document.querySelector('#signals');
const plan = document.querySelector('#plan');
const watchlist = document.querySelector('#watchlist');
const signalTemplate = document.querySelector('#signalTemplate');

refreshButton.addEventListener('click', () => loadDesk());

await loadDesk();

async function loadDesk() {
  setBusy(true);
  try {
    state.desk = await buildSignalDesk(client, { limit: 18 });
    state.selectedIndex = 0;
    render();
  } catch (error) {
    signals.innerHTML = `<div class="empty-state">Jupiter API request failed: ${escapeHtml(error.message || String(error))}</div>`;
    plan.innerHTML = '';
  } finally {
    setBusy(false);
  }
}

function render() {
  const desk = state.desk;
  generatedAt.textContent = new Date(desk.generatedAt).toLocaleString();
  sourceBaseUrl.textContent = desk.sourceBaseUrl.replace('https://', '');
  renderSignals(desk.signals);
  renderPlan(desk.plans[state.selectedIndex]);
  renderWatchlist(desk.watchlist);
}

function renderSignals(items) {
  signals.replaceChildren();
  for (const [index, item] of items.entries()) {
    const row = signalTemplate.content.firstElementChild.cloneNode(true);
    row.classList.toggle('selected', index === state.selectedIndex);
    row.querySelector('.token-mark').textContent = item.symbol.slice(0, 2);
    row.querySelector('.token-symbol').textContent = item.symbol;
    row.querySelector('.token-name').textContent = item.name;
    row.querySelector('.token-price').textContent = formatCurrency(item.price);
    row.querySelector('.token-change').textContent = formatPercent(item.priceChange);
    row.querySelector('.token-change').classList.toggle('positive', item.priceChange >= 0);
    row.querySelector('.token-change').classList.toggle('negative', item.priceChange < 0);
    row.querySelector('.token-score').textContent = item.score.toFixed(1);
    row.addEventListener('click', () => {
      state.selectedIndex = index;
      renderSignals(items);
      renderPlan(state.desk.plans[index]);
    });
    signals.append(row);
  }
}

function renderPlan(item) {
  if (!item) {
    plan.innerHTML = '<div class="empty-state">Select a token to create a plan.</div>';
    return;
  }

  plan.innerHTML = `
    <div class="plan-title">
      <strong>${escapeHtml(item.token)}</strong>
      <span>${escapeHtml(item.mode)}</span>
    </div>
    <dl class="plan-metrics">
      <div><dt>Current</dt><dd>${formatCurrency(item.currentPrice)}</dd></div>
      <div><dt>Entry</dt><dd>${formatCurrency(item.entry)}</dd></div>
      <div><dt>Stop</dt><dd>${formatCurrency(item.stopLoss)}</dd></div>
      <div><dt>Take profit</dt><dd>${formatCurrency(item.takeProfit)}</dd></div>
    </dl>
    <p>${escapeHtml(item.reasoning)}</p>
    <ul>
      ${item.triggerNotes.map((note) => `<li>${escapeHtml(note)}</li>`).join('')}
    </ul>
    <pre>${escapeHtml(JSON.stringify(item, null, 2))}</pre>
  `;
}

function renderWatchlist(items) {
  watchlist.replaceChildren();
  for (const item of items) {
    const card = document.createElement('article');
    card.className = 'watch-card';
    card.innerHTML = `
      <span>${escapeHtml(item.symbol)}</span>
      <strong>${formatCurrency(item.price.usdPrice)}</strong>
      <small>${formatPercent(item.price.priceChange24h)}</small>
    `;
    watchlist.append(card);
  }
}

function setBusy(isBusy) {
  refreshButton.disabled = isBusy;
  refreshButton.textContent = isBusy ? 'Refreshing...' : 'Refresh';
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
