import config from '../config/index.js';
import { logInfo, logWarn, logDebug } from '../logger/index.js';
import { buildIndicators } from '../indicators/index.js';

/**
 * DCA (Dollar-Cost Averaging) Strategy
 * Time-based accumulation with dip-buy triggers
 */

export class DCAStrategy {
  constructor() {
    this.name = 'DCA';
    this.positions = {}; // { symbol: { entryPrice, quantity, costBasis, tranches, lastBuyTime } }
    this.lastScheduledBuys = {}; // Track time of last scheduled buy per symbol
  }

  /**
   * Check if it's time for a scheduled DCA buy
   */
  shouldScheduledBuy(symbol) {
    const lastBuy = this.lastScheduledBuys[symbol] || 0;
    const intervalMs = config.dcaIntervalHours * 3600 * 1000;
    const timeSinceLastBuy = Date.now() - lastBuy;

    return timeSinceLastBuy >= intervalMs;
  }

  /**
   * Check if dip-buy conditions are met
   */
  shouldDipBuy(symbol, candles, currentPrice) {
    if (!candles || candles.length < config.indicatorEmaTrendPeriod) {
      return false;
    }

    const indicators = buildIndicators(candles, config);

    // RSI dip condition
    if (indicators.rsi && indicators.rsi < config.dcaRsiDipThreshold) {
      logInfo(`${symbol} DCA dip condition met (RSI ${indicators.rsi})`);
      return true;
    }

    // Price below EMA condition
    if (indicators.emaTrend) {
      const threshold = indicators.emaTrend * (1 - config.dcaPriceDipThreshold / 100);
      if (currentPrice < threshold) {
        logInfo(`${symbol} DCA dip condition met (price ${currentPrice} < EMA${config.dcaExitThresholdPercent} ${threshold})`);
        return true;
      }
    }

    return false;
  }

  /**
   * Check if exit condition is met (mean reversion)
   */
  shouldExit(symbol, candles) {
    if (!candles || candles.length < config.indicatorEmaTrendPeriod) {
      return false;
    }

    const indicators = buildIndicators(candles, config);
    const pos = this.positions[symbol];

    if (!pos || !indicators.emaTrend) {
      return false;
    }

    const exitThreshold = indicators.emaTrend * (1 + config.dcaExitThresholdPercent / 100);
    const currentPrice = candles[candles.length - 1].close;

    if (currentPrice > exitThreshold) {
      logInfo(`${symbol} DCA exit condition met (price ${currentPrice} > EMA+${config.dcaExitThresholdPercent}% ${exitThreshold})`);
      return true;
    }

    return false;
  }

  /**
   * Generate buy signal
   */
  generateBuySignal(symbol, quoteBalance, currentPrice) {
    // Check if position exists and hasn't hit max tranches
    const pos = this.positions[symbol];

    if (pos && pos.tranches >= config.dcaMaxTranches) {
      logDebug(`${symbol} DCA already at max tranches (${config.dcaMaxTranches})`);
      return null;
    }

    // Calculate tranche size
    const trancheSize = quoteBalance * (config.dcaTrancheSizePercent / 100);

    if (trancheSize < currentPrice) {
      logWarn(`${symbol} DCA tranche too small for current price`, {
        trancheSize,
        price: currentPrice,
      });
      return null;
    }

    const quantity = trancheSize / currentPrice;

    return {
      symbol,
      side: 'BUY',
      quantity: quantity,
      price: currentPrice,
      type: 'MARKET',
      signalType: 'DCA_BUY',
    };
  }

  /**
   * Generate sell signal (exit)
   */
  generateSellSignal(symbol) {
    const pos = this.positions[symbol];

    if (!pos) {
      return null;
    }

    return {
      symbol,
      side: 'SELL',
      quantity: pos.quantity,
      price: 'MARKET',
      type: 'MARKET',
      signalType: 'DCA_EXIT',
    };
  }

  /**
   * Update position after a fill
   */
  updatePosition(symbol, side, quantity, price, fee = 0) {
    const notional = quantity * price;

    if (side === 'BUY') {
      if (!this.positions[symbol]) {
        this.positions[symbol] = {
          entryPrice: price,
          quantity: quantity,
          costBasis: notional + fee,
          tranches: 1,
          firstBuyTime: Date.now(),
          lastBuyTime: Date.now(),
        };
      } else {
        const pos = this.positions[symbol];
        pos.costBasis += notional + fee;
        pos.entryPrice = pos.costBasis / (pos.quantity + quantity);
        pos.quantity += quantity;
        pos.tranches += 1;
        pos.lastBuyTime = Date.now();
      }

      this.lastScheduledBuys[symbol] = Date.now();
      logInfo(`${symbol} DCA position updated (tranches: ${this.positions[symbol].tranches})`);
    } else if (side === 'SELL') {
      if (this.positions[symbol]) {
        delete this.positions[symbol];
        delete this.lastScheduledBuys[symbol];
        logInfo(`${symbol} DCA position closed`);
      }
    }
  }

  /**
   * Get all signals for current market state
   */
  getSignals(symbols, candles, currentPrices, quoteBalance) {
    const signals = [];

    for (const symbol of symbols) {
      // Check scheduled buy
      if (this.shouldScheduledBuy(symbol)) {
        const signal = this.generateBuySignal(symbol, quoteBalance, currentPrices[symbol]);
        if (signal) {
          signals.push(signal);
        }
      }

      // Check dip buy
      if (this.shouldDipBuy(symbol, candles[symbol], currentPrices[symbol])) {
        const signal = this.generateBuySignal(symbol, quoteBalance, currentPrices[symbol]);
        if (signal) {
          signals.push(signal);
        }
      }

      // Check exit
      if (this.shouldExit(symbol, candles[symbol])) {
        const signal = this.generateSellSignal(symbol);
        if (signal) {
          signals.push(signal);
        }
      }
    }

    return signals;
  }

  /**
   * Get current positions
   */
  getPositions() {
    return this.positions;
  }

  /**
   * Get strategy stats
   */
  getStats() {
    return {
      name: this.name,
      activePositions: Object.keys(this.positions).length,
      positions: this.positions,
    };
  }
}

export default DCAStrategy;
