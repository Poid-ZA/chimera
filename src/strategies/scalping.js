import config from '../config/index.js';
import { logInfo, logWarn, logDebug } from '../logger/index.js';
import { buildIndicators } from '../indicators/index.js';

/**
 * Scalping Strategy
 * Aggressive trend-following short-term trades
 */

export class ScalpingStrategy {
  constructor() {
    this.name = 'SCALPING';
    this.positions = {}; // { symbol: { entryPrice, quantity, stopLoss, takeProfit, trailingStop, ... } }
    this.recentTrades = {}; // { symbol: [trade1, trade2, ...] } - for anti-chop logic
    this.cooldownUntil = {}; // { symbol: timestamp } - after loss streak
    this.lastReentryCandleTime = {}; // Track when we last exited
  }

  /**
   * Check if trend conditions are met for trading
   */
  isTrendUp(candles) {
    if (!candles || candles.length < config.indicatorEmaTrendPeriod) {
      return false;
    }

    const indicators = buildIndicators(candles, config);
    const currentPrice = candles[candles.length - 1].close;

    if (!indicators.emaTrend) {
      return false;
    }

    return currentPrice > indicators.emaTrend;
  }

  /**
   * Check if entry conditions are met
   */
  shouldEnter(symbol, candles) {
    if (!candles || candles.length < Math.max(config.indicatorRsiPeriod, config.indicatorEmaFastPeriod)) {
      return false;
    }

    // Check trend filter
    if (!this.isTrendUp(candles)) {
      logDebug(`${symbol} not in uptrend, skipping scalp entry`);
      return false;
    }

    // Check anti-chop: cooldown after loss
    if (this.cooldownUntil[symbol] && this.cooldownUntil[symbol] > Date.now()) {
      logDebug(`${symbol} in cooldown (loss), skipping entry`);
      return false;
    }

    // Check no re-entry within N candles
    if (this.lastReentryCandleTime[symbol]) {
      const candlesSinceExit = candles.length - this.lastReentryCandleTime[symbol];
      if (candlesSinceExit < config.scalpNoReentryCandiles) {
        logDebug(`${symbol} no re-entry yet (${candlesSinceExit}/${config.scalpNoReentryCandiles} candles)`);
        return false;
      }
    }

    const indicators = buildIndicators(candles, config);

    // RSI pullback signal: entering from oversold zone
    if (indicators.rsi && indicators.rsi < config.scalpRsiOversold) {
      logInfo(`${symbol} scalp entry signal (RSI: ${indicators.rsi})`);
      return true;
    }

    return false;
  }

  /**
   * Check if exit conditions are met
   */
  shouldExit(symbol, candles, currentPrice) {
    const pos = this.positions[symbol];

    if (!pos) {
      return { should: false };
    }

    // Take profit
    const profitPercent = ((currentPrice - pos.entryPrice) / pos.entryPrice) * 100;

    if (profitPercent >= config.scalpTakeProfitPercent) {
      return {
        should: true,
        reason: 'TAKE_PROFIT',
        message: `Take-profit hit: ${profitPercent.toFixed(2)}%`,
      };
    }

    // Hard stop loss
    const lossPercent = ((currentPrice - pos.entryPrice) / pos.entryPrice) * 100;

    if (lossPercent <= -config.scalpStopLossPercent) {
      return {
        should: true,
        reason: 'STOP_LOSS',
        message: `Stop-loss hit: ${lossPercent.toFixed(2)}%`,
      };
    }

    // Trailing stop
    if (pos.trailingStopActive) {
      if (currentPrice < pos.highestPrice * (1 - config.scalpTrailingStopTrailPercent / 100)) {
        return {
          should: true,
          reason: 'TRAILING_STOP',
          message: `Trailing stop hit at ${currentPrice}`,
        };
      }
    }

    return { should: false };
  }

  /**
   * Generate entry signal
   */
  generateEntrySignal(symbol, currentPrice) {
    // Check trade frequency: max trades per hour
    const recentTradesCount = this.getRecentTradeCount(symbol, 3600000); // Last hour

    if (recentTradesCount >= config.scalpMaxTradesPerHour) {
      logWarn(`${symbol} reached max trades/hour limit (${config.scalpMaxTradesPerHour})`);
      return null;
    }

    return {
      symbol,
      side: 'BUY',
      quantity: null, // Will be sized by risk manager
      price: currentPrice,
      type: 'MARKET',
      signalType: 'SCALP_ENTRY',
    };
  }

  /**
   * Generate exit signal
   */
  generateExitSignal(symbol, reason) {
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
      signalType: 'SCALP_EXIT',
      exitReason: reason,
    };
  }

  /**
   * Update position after a fill
   */
  updatePosition(symbol, side, quantity, price) {
    if (side === 'BUY') {
      this.positions[symbol] = {
        entryPrice: price,
        quantity: quantity,
        stopLoss: price * (1 - config.scalpStopLossPercent / 100),
        takeProfit: price * (1 + config.scalpTakeProfitPercent / 100),
        trailingStopActive: false,
        highestPrice: price,
        entryTime: Date.now(),
      };

      logInfo(`${symbol} scalp position opened`, {
        entryPrice: price,
        stopLoss: this.positions[symbol].stopLoss.toFixed(8),
        takeProfit: this.positions[symbol].takeProfit.toFixed(8),
      });
    } else if (side === 'SELL') {
      if (this.positions[symbol]) {
        const pos = this.positions[symbol];
        const pnl = (price - pos.entryPrice) * quantity;
        const pnlPercent = ((price - pos.entryPrice) / pos.entryPrice) * 100;

        // Record trade
        if (!this.recentTrades[symbol]) {
          this.recentTrades[symbol] = [];
        }

        this.recentTrades[symbol].push({
          entryPrice: pos.entryPrice,
          exitPrice: price,
          quantity,
          pnl,
          pnlPercent,
          timestamp: Date.now(),
        });

        // Keep only recent trades
        this.recentTrades[symbol] = this.recentTrades[symbol].slice(-100);

        // Track for re-entry guard
        this.lastReentryCandleTime[symbol] = Date.now();

        // Check if loss - apply cooldown
        if (pnl < 0) {
          const cooldownMs = config.scalpCooldownAfterLossMin * 60000;
          this.cooldownUntil[symbol] = Date.now() + cooldownMs;
          logInfo(`${symbol} scalp trade closed (loss), cooldown ${config.scalpCooldownAfterLossMin}min`);
        } else {
          logInfo(`${symbol} scalp trade closed (profit: ${pnlPercent.toFixed(2)}%)`);
        }

        delete this.positions[symbol];
      }
    }
  }

  /**
   * Update position for trailing stop
   */
  updateTrailingStop(symbol, currentPrice) {
    const pos = this.positions[symbol];

    if (!pos) {
      return;
    }

    // Activate trailing stop at TP threshold
    if (!pos.trailingStopActive && currentPrice >= pos.takeProfit) {
      pos.trailingStopActive = true;
      pos.highestPrice = currentPrice;
      logInfo(`${symbol} trailing stop activated at ${currentPrice}`);
    }

    // Update highest price
    if (pos.trailingStopActive && currentPrice > pos.highestPrice) {
      pos.highestPrice = currentPrice;
    }
  }

  /**
   * Get recent trade count for frequency limiting
   */
  getRecentTradeCount(symbol, windowMs) {
    if (!this.recentTrades[symbol]) {
      return 0;
    }

    const cutoffTime = Date.now() - windowMs;
    return this.recentTrades[symbol].filter((t) => t.timestamp > cutoffTime).length;
  }

  /**
   * Get all signals for current market state
   */
  getSignals(symbols, candles, currentPrices) {
    const signals = [];

    for (const symbol of symbols) {
      if (!candles[symbol] || !currentPrices[symbol]) {
        continue;
      }

      // Check exit first (take-profit, stop-loss)
      const exitCheck = this.shouldExit(symbol, candles[symbol], currentPrices[symbol]);
      if (exitCheck.should) {
        const signal = this.generateExitSignal(symbol, exitCheck.reason);
        if (signal) {
          signals.push(signal);
        }
      }

      // Check entry (only if not already in position)
      if (!this.positions[symbol] && this.shouldEnter(symbol, candles[symbol])) {
        const signal = this.generateEntrySignal(symbol, currentPrices[symbol]);
        if (signal) {
          signals.push(signal);
        }
      }

      // Update trailing stops
      if (this.positions[symbol]) {
        this.updateTrailingStop(symbol, currentPrices[symbol]);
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
      recentTrades: this.recentTrades,
    };
  }
}

export default ScalpingStrategy;
