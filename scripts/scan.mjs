import { buildSignalDesk, createJupiterClient, formatCurrency, formatPercent } from '../src/jupiter-api.mjs';

const json = process.argv.includes('--json');
const client = createJupiterClient({
  baseUrl: process.env.JUP_BASE_URL,
  apiKey: process.env.JUP_API_KEY,
});

try {
  const desk = await buildSignalDesk(client, { limit: 18 });
  if (json) {
    console.log(JSON.stringify(desk, null, 2));
  } else {
    console.log(`Jupiter Signal Desk`);
    console.log(`Generated: ${desk.generatedAt}`);
    console.log(`Base URL: ${desk.sourceBaseUrl}`);
    console.log(`API key supplied: ${desk.usedApiKey ? 'yes' : 'no'}`);
    console.log('');
    for (const signal of desk.signals.slice(0, 10)) {
      console.log(`${signal.symbol.padEnd(8)} score=${String(signal.score).padStart(5)} price=${formatCurrency(signal.price).padStart(10)} 24h=${formatPercent(signal.priceChange).padStart(9)} liq=${formatCurrency(signal.liquidity).padStart(9)} mood=${signal.mood}`);
      console.log(`  ${signal.thesis}`);
    }
    console.log('');
    console.log('Top trigger plan:');
    console.log(JSON.stringify(desk.plans[0], null, 2));
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
