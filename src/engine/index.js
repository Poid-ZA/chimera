import config from '../config/index.js';
import { logInfo, logWarn, logError, logDebug } from '../logger/index.js';
import * as binanceExchange from '../exchange/binance.js';
import PaperEngine from '../paper/engine.js';
import { RiskManager } from '../risk/manager.js';
import { DCAStrategy } from '../strategies/dca.js';
import { ScalpingStrategy } from '../strategies/scalping.js';
import TelegramNotifier from '../notifiers/telegram.js';
import { buildIndicators } from '../indicators/index.js';

/**
 * Main Trading Engine
 * Orchestrates strategies, risk management, and order execution
 */

export class TradingEngine {
  constructor() {
    this.mode = config.tradingMode;
    this.symbols = config.symbols;

    // Components
    this.paper = config.tradingMode === 'paper' ? new PaperEngine() : null;
    this.riskManager = new RiskManager();
    this.dcaStrategy = new DCAStrategy();
    this.scalpingStrategy = new ScalpingStrategy();
    this.telegram = new TelegramNotifier();

    // State
    this.candles = {}; // { symbol: [kline1, kline2, ...] }
    this.currentPrices = {};
    this.running = false;
    this.paused = false;

    logInfo('Trading engine initialized', {
      mode: this.mode,
      symbols: this.symbols.join(', '),
    });
  }

  /**
   * Initialize the engine
   */
  async initialize() {
    try {
      // Initialize exchange
      await binanceExchange.initializeExchange();

      // Initialize risk manager with starting equity
      let startingEquity;

      if (this.mode === 'paper') {
        startingEquity = config.paperStartingBalance;
      } else {
        const usdtBalance = await binanceExchange.getBalance('USDT');
        startingEquity = usdtBalance;
      }

      this.riskManager.initializeDaily(startingEquity);

      // Load initial klines
      for (const symbol of this.symbols) {
        try {
          const klines = await binanceExchange.getKlines(symbol, '5m', 200);
          this.candles[symbol] = klines;
          this.currentPrices[symbol] = klines[klines.length - 1].close;
        } catch (error) {
          logWarn(`Failed to load initial klines for ${symbol}`, {
            error: error.message,
          });
        }
      }

      // Send test notification
      await this.telegram.sendTestMessage();

      this.running = true;
      logInfo('Trading engine ready');
    } catch (error) {
      logError('Failed to initialize trading engine', error);
      throw error;
    }
  }

  /**
   * Main event loop
   */
  async run() {
    if (!this.running) {
      await this.initialize();
    }

    logInfo('Trading engine running');

    // Poll for candle updates
    const pollInterval = config.candleFetchIntervalSec * 1000;

    const loop = setInterval(async () => {
      try {
        if (this.paused) {
          logDebug('Engine paused');
          return;
        }

        await this.processCandles();
        await this.processSignals();
      } catch (error) {
        logError('Error in main loop', error);
      }
    }, pollInterval);

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      logInfo('Graceful shutdown initiated');
      clearInterval(loop);
      await this.shutdown();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      logInfo('Graceful shutdown initiated');
      clearInterval(loop);
      await this.shutdown();
      process.exit(0);
    });
  }

  /**
   * Fetch latest candles
   */
  async processCandles() {
    for (const symbol of this.symbols) {
      try {
        const klines = await binanceExchange.getKlines(symbol, '5m', 200);
        this.candles[symbol] = klines;
        this.currentPrices[symbol] = klines[klines.length - 1].close;

        logDebug(`Updated ${symbol}: ${this.currentPrices[symbol].toFixed(2)}`);
      } catch (error) {
        logWarn(`Failed to fetch candles for ${symbol}`, {
          error: error.message,
        });
      }
    }
  }

  /**
   * Process all signals and execute trades
   */
  async processSignals() {
    if (config.pauseTrading) {
      logDebug('Trading paused (config)');
      return;
    }

    if (this.riskManager.circuitBreakerTriggered) {
      logWarn('Circuit breaker is active');
      return;
    }

    // Get current equity
    const equity = this.getEquity();

    // Get signals from both strategies
    const dcaSignals = this.dcaStrategy.getSignals(
      this.symbols,
      this.candles,
      this.currentPrices,
      this.paper ? this.paper.getBalance('USDT') : 1000 // Fallback
    );

    const scalpingSignals = this.scalpingStrategy.getSignals(
      this.symbols,
      this.candles,
      this.currentPrices
    );

    const allSignals = [...dcaSignals, ...scalpingSignals];

    // Execute signals
    for (const signal of allSignals) {
      if (!this.riskManager.canPlaceTrade(equity, this.getPositions())) {
        logWarn('Trade blocked by risk manager', {
          symbol: signal.symbol,
          signal: signal.signalType,
        });
        continue;
      }

      await this.executeSignal(signal);
      this.riskManager.recordTrade();
    }

    // Send periodic stats
    if (config.telegramStatsIntervalMin > 0) {
      // Implementation: send stats periodically
    }
  }

  /**
   * Execute a trade signal
   */
  async executeSignal(signal) {
    const { symbol, side, quantity, signalType } = signal;

    try {
      // Confirm live trading
      if (this.mode === 'live') {
        // This would require interactive confirmation in real scenario
        // For now, just log the order
        logInfo(`[LIVE] Order would require confirmation: ${symbol} ${side}`, {
          quantity,
          signalType,
        });

        // In production, you'd wait for user confirmation here
        return;
      }

      // Paper mode: execute immediately
      if (this.mode === 'paper') {
        const fill = this.paper.placeMarketOrder(
          symbol,
          side,
          quantity,
          this.currentPrices[symbol]
        );

        // Update strategies
        if (signalType === 'DCA_BUY' || signalType === 'DCA_EXIT') {
          this.dcaStrategy.updatePosition(symbol, side, quantity, fill.price, fill.fee);
        } else if (signalType === 'SCALP_ENTRY' || signalType === 'SCALP_EXIT') {
          this.scalpingStrategy.updatePosition(symbol, side, quantity, fill.price);
        }

        // Send notification
        if (side === 'BUY') {
          await this.telegram.notifyTradeEntry(
            symbol,
            side,
            quantity,
            fill.price,
            signalType.split('_')[0]
          );
        } else {
          // For sells, we'd need to track entry price
          await this.telegram.notifyTradeExit(
            symbol,
            this.currentPrices[symbol],
            fill.price,
            quantity,
            0, // PnL would be calculated here
            0, // PnL %
            signalType.split('_')[0],
            signal.exitReason || 'MANUAL'
          );
        }

        logInfo('Trade executed (paper)', {
          symbol,
          side,
          quantity,
          price: fill.price,
          fee: fill.fee,
        });
      }
    } catch (error) {
      logError('Failed to execute signal', error, {
        symbol,
        signalType,
      });

      await this.telegram.notifyError('Trade Execution Failed', error.message);
    }
  }

  /**
   * Get current equity
   */
  getEquity() {
    if (this.mode === 'paper') {
      return this.paper.getEquity(this.currentPrices);
    }

    // Live mode: would fetch from Binance
    return 0;
  }

  /**
   * Get all open positions
   */
  getPositions() {
    const positions = {};

    if (this.mode === 'paper') {
      return this.paper.getAllPositions();
    }

    return positions;
  }

  /**
   * Get trading statistics
   */
  getStats() {
    const stats = {
      mode: this.mode,
      equity: this.getEquity(),
      positions: Object.keys(this.getPositions()).length,
      riskStatus: this.riskManager.getStatus(),
    };

    if (this.mode === 'paper') {
      stats.paperStats = this.paper.getStats();
    }

    return stats;
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    logInfo('Shutting down engine');

    this.running = false;

    // Send final stats
    const finalStats = this.getStats();
    logInfo('Final stats', finalStats);

    // Send final notification
    if (this.mode === 'paper' && this.paper) {
      const stats = this.paper.getStats();
      await this.telegram.sendDailyStats({
        ...stats,
        currentEquity: this.getEquity(),
        drawdown: this.paper.getDrawdown(),
      });
    }
  }

  /**
   * Pause trading
   */
  pause() {
    this.paused = true;
    logInfo('Trading paused');
  }

  /**
   * Resume trading
   */
  resume() {
    this.paused = false;
    logInfo('Trading resumed');
  }
}

export default TradingEngine;
