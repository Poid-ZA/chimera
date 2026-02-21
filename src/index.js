import config from './config/index.js';
import { logInfo, logError } from './logger/index.js';
import TradingEngine from './engine/index.js';
import readline from 'readline';

/**
 * Binance Spot Trading Bot
 * Main entry point
 */

async function confirmLiveMode() {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    if (config.tradingMode !== 'live') {
      rl.close();
      resolve(true);
      return;
    }

    console.log('\n⚠️  LIVE MODE DETECTED ⚠️');
    console.log('This will trade with REAL MONEY on Binance.');
    console.log('');

    rl.question(
      'Type CONFIRM_LIVE_TRADING to enable live mode: ',
      (answer) => {
        rl.close();
        const confirmed = answer === 'CONFIRM_LIVE_TRADING';

        if (!confirmed) {
          console.log('❌ Live mode not confirmed. Exiting.');
          process.exit(0);
        }

        console.log('✅ Live mode confirmed. Starting bot...\n');
        resolve(true);
      }
    );
  });
}

async function main() {
  try {
    console.log('');
    console.log('═══════════════════════════════════════════════════');
    console.log('  Binance Spot Trading Bot');
    console.log(`  Mode: ${config.tradingMode.toUpperCase()}`);
    console.log(`  Symbols: ${config.symbols.join(', ')}`);
    console.log('═══════════════════════════════════════════════════');
    console.log('');

    // Confirm live mode if enabled
    await confirmLiveMode();

    // Create and initialize engine
    const engine = new TradingEngine();
    await engine.initialize();

    logInfo('Bot started successfully', {
      mode: config.tradingMode,
      symbols: config.symbols,
    });

    // Start main loop
    await engine.run();

    // Keep process alive
    setInterval(() => {
      const stats = engine.getStats();
      console.log(`\n[${new Date().toLocaleString()}] Equity: $${stats.equity.toFixed(2)}, Positions: ${stats.positions}`);
    }, 60000); // Log every minute
  } catch (error) {
    logError('Fatal error', error);
    console.error('\n❌ Bot failed to start:', error.message);
    process.exit(1);
  }
}

// Start
main();
