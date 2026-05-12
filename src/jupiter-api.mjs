const DEFAULT_BASE_URL = 'https://lite-api.jup.ag';

export const DEFAULT_WATCHLIST = [
  'So11111111111111111111111111111111111111112',
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
];

const WATCHLIST_LABELS = {
  So11111111111111111111111111111111111111112: 'SOL',
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: 'JUP',
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: 'USDC',
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: 'BONK',
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: 'USDT',
};

export function createJupiterClient(options = {}) {
  const baseUrl = (options.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, '');
  const apiKey = options.apiKey || '';

  async function request(path) {
    const headers = { Accept: 'application/json' };
    if (apiKey) headers['x-api-key'] = apiKey;

    const response = await fetch(`${baseUrl}${path}`, { headers });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`${response.status} ${response.statusText}: ${body.slice(0, 300)}`);
    }

    return response.json();
  }

  return {
    baseUrl,
    hasApiKey: Boolean(apiKey),
    price(ids) {
      return request(`/price/v3?ids=${encodeURIComponent(ids.join(','))}`);
    },
    tokenSearch(query) {
      return request(`/tokens/v2/search?query=${encodeURIComponent(query)}`);
    },
    topOrganic(limit = 20) {
      return request(`/tokens/v2/toporganicscore/24h?limit=${limit}`);
    },
    topTraded(limit = 20) {
      return request(`/tokens/v2/toptraded/24h?limit=${limit}`);
    },
  };
}

export function formatCurrency(value) {
  if (!Number.isFinite(value)) return 'n/a';
  if (Math.abs(value) >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  if (Math.abs(value) >= 1) return `$${value.toFixed(2)}`;
  return `$${value.toPrecision(3)}`;
}

export function formatPercent(value) {
  if (!Number.isFinite(value)) return 'n/a';
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
}

function normalizeToken(token, priceRecord, source) {
  const price = priceRecord?.usdPrice ?? token.usdPrice ?? 0;
  const priceChange = priceRecord?.priceChange24h ?? token.priceChange24h ?? 0;
  const liquidity = priceRecord?.liquidity ?? token.liquidity ?? 0;
  const marketCap = token.mcap ?? token.marketCap ?? 0;
  const organicScore = token.organicScore ?? token.organic_score ?? token.score ?? 0;
  const volume24h = token.stats24h?.buyVolume + token.stats24h?.sellVolume || token.volume24h || 0;

  return {
    id: token.id,
    symbol: token.symbol || token.name || token.id.slice(0, 4),
    name: token.name || token.symbol || 'Unknown token',
    icon: token.icon || '',
    source,
    price,
    priceChange,
    liquidity,
    marketCap,
    holderCount: token.holderCount || 0,
    organicScore,
    volume24h,
    verified: Boolean(token.verified || token.isVerified),
    tags: token.tags || [],
  };
}

export async function buildSignalDesk(client, options = {}) {
  const limit = Number(options.limit || 16);
  const [organic, traded, watchPrices] = await Promise.all([
    client.topOrganic(limit),
    client.topTraded(limit),
    client.price(DEFAULT_WATCHLIST),
  ]);

  const merged = new Map();
  for (const token of organic) merged.set(token.id, { token, source: 'organic-score' });
  for (const token of traded) {
    const current = merged.get(token.id);
    merged.set(token.id, current ? { token: { ...current.token, ...token }, source: 'organic+traded' } : { token, source: 'top-traded' });
  }

  const ids = [...merged.keys()].slice(0, 40);
  const prices = ids.length ? await client.price(ids) : {};
  const watchlist = DEFAULT_WATCHLIST.map((id) => ({ id, symbol: WATCHLIST_LABELS[id] || id.slice(0, 4), price: watchPrices[id] })).filter((item) => item.price);

  const signals = [...merged.values()]
    .map(({ token, source }) => normalizeToken(token, prices[token.id], source))
    .map(scoreSignal)
    .filter(isTradableSignal)
    .sort((a, b) => b.score - a.score)
    .slice(0, 15);

  return {
    generatedAt: new Date().toISOString(),
    sourceBaseUrl: client.baseUrl,
    usedApiKey: client.hasApiKey,
    watchlist,
    signals,
    plans: signals.slice(0, 6).map(createTriggerPlan),
  };
}

function scoreSignal(token) {
  const liquidityScore = Math.min(30, Math.log10(Math.max(token.liquidity, 1)) * 4);
  const holderScore = Math.min(20, Math.log10(Math.max(token.holderCount, 1)) * 3);
  const motionScore = Math.min(25, Math.log10(Math.abs(token.priceChange) + 1) * 12);
  const organicScore = Math.min(25, Number(token.organicScore || 0) / 4);
  const riskPenalty = token.price < 0.00001 || !token.verified ? 12 : 0;
  const score = Math.max(0, liquidityScore + holderScore + motionScore + organicScore - riskPenalty);
  const mood = token.priceChange <= -6 ? 'pullback' : token.priceChange >= 8 ? 'momentum' : 'range';

  return {
    ...token,
    score: Number(score.toFixed(2)),
    mood,
    thesis: buildThesis(token, mood),
  };
}

function isTradableSignal(token) {
  const stableSymbols = new Set(['USDC', 'USDT', 'PYUSD', 'USDG', 'USDS']);
  if (stableSymbols.has(token.symbol)) return false;
  if (!token.verified) return false;
  if (token.tags.includes('unknown')) return false;
  if (token.tags.includes('stable')) return false;
  if (token.liquidity < 250_000) return false;
  if (Math.abs(token.priceChange) > 500) return false;
  return true;
}

function buildThesis(token, mood) {
  if (mood === 'pullback') {
    return `${token.symbol} has attention but is down ${formatPercent(token.priceChange)} in 24h. Watch for a bounce instead of chasing a market order.`;
  }
  if (mood === 'momentum') {
    return `${token.symbol} is moving hard at ${formatPercent(token.priceChange)}. Plan take-profit or stop-loss levels before entering.`;
  }
  return `${token.symbol} has enough liquidity and token metadata signal to monitor for a cleaner trigger setup.`;
}

export function createTriggerPlan(token) {
  const price = token.price || 0;
  const pullbackEntry = price * 0.97;
  const breakoutEntry = price * 1.03;
  const stopLoss = price * 0.92;
  const takeProfit = price * 1.12;
  const mode = token.mood === 'pullback' ? 'limit-buy-reversion' : token.mood === 'momentum' ? 'oco-risk-box' : 'watch-and-wait';

  return {
    token: token.symbol,
    mint: token.id,
    mode,
    currentPrice: price,
    entry: token.mood === 'pullback' ? pullbackEntry : breakoutEntry,
    stopLoss,
    takeProfit,
    reasoning: token.thesis,
    triggerNotes: [
      'Use Jupiter Trigger for single or OCO orders after wallet review.',
      'Do not auto-execute: this desk creates human-reviewed plans only.',
      'Refresh prices immediately before submitting any order.',
    ],
  };
}
