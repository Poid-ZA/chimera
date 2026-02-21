import config from '../config/index.js';
import { logWarn, logInfo, logDebug } from '../logger/index.js';

/**
 * Risk Management Module
 * Handles position sizing, circuit breakers, and conflict detection
 */

export class RiskManager {
  constructor() {
    this.dailyStartEquity = null;
    this.dailyLossTracker = 0;
    this.consecutiveLosses = 0;
    this.tradeTimestamps = []; // Track trades for rate limiting
    this.lastStrategyLosses = {}; // Track consecutive losses per strategy
    this.circuitBreakerTriggered = false;
  }

  /**
   * Initialize daily tracking
   */
  initializeDaily(startingEquity) {
    this.dailyStartEquity = startingEquity;
    this.dailyLossTracker = 0;
    this.consecutiveLosses = 0;
    this.circuitBreakerTriggered = false;
    logInfo('Daily risk tracking initialized', { startingEquity });
  }

  /**
   * Calculate position size based on risk per trade
   * @param {number} equity - Current equity
   * @param {number} stopLossPercent - Stop loss as % of entry
   * @returns {number} Position size in USDT
   */
  calculatePositionSize(equity, stopLossPercent = 0.5) {
    const riskPerTrade = equity * (config.riskPerTradePercent / 100);
    // Position size = risk / stop-loss % (simplified)
    const positionSize = (riskPerTrade / stopLossPercent) * 100;

    // Cap by available balance
    return Math.min(positionSize, equity * 0.2); // Never use more than 20% per trade
  }

  /**
   * Check if a new trade would violate risk limits
   */
  canPlaceTrade(currentEquity, currentPositions) {
    // Check daily max loss
    const dailyLoss = this.dailyStartEquity - currentEquity;
    const maxDailyLoss = this.dailyStartEquity * (config.riskDailyMaxLossPercent / 100);

    if (dailyLoss > maxDailyLoss) {
      logWarn('Circuit breaker: daily max loss exceeded', {
        dailyLoss: dailyLoss.toFixed(2),
        maxDailyLoss: maxDailyLoss.toFixed(2),
      });
      this.circuitBreakerTriggered = true;
      return false;
    }

    // Check max open positions
    if (Object.keys(currentPositions).length >= config.riskMaxOpenPositions) {
      logWarn('Too many open positions', {
        current: Object.keys(currentPositions).length,
        max: config.riskMaxOpenPositions,
      });
      return false;
    }

    // Check rate limit (max trades per minute)
    const oneMinuteAgo = Date.now() - 60000;
    const recentTrades = this.tradeTimestamps.filter((t) => t > oneMinuteAgo);

    if (recentTrades.length >= config.riskMaxOrdersPerMinute) {
      logWarn('Rate limit exceeded', {
        ordersInLastMin: recentTrades.length,
        limit: config.riskMaxOrdersPerMinute,
      });
      return false;
    }

    return true;
  }

  /**
   * Record a trade for tracking (used for rate limiting)
   */
  recordTrade() {
    this.tradeTimestamps.push(Date.now());

    // Clean up old timestamps
    const oneMinuteAgo = Date.now() - 60000;
    this.tradeTimestamps = this.tradeTimestamps.filter((t) => t > oneMinuteAgo);
  }

  /**
   * Update daily loss tracking after a trade result
   */
  updateLossTracking(equityBefore, equityAfter) {
    const loss = equityBefore - equityAfter;

    if (loss > 0) {
      this.consecutiveLosses++;
      this.dailyLossTracker += loss;

      // Check consecutive loss limit
      if (this.consecutiveLosses >= config.riskMaxConsecutiveLosses) {
        logWarn('Consecutive loss limit reached', {
          losses: this.consecutiveLosses,
        });
        return 'COOLDOWN';
      }
    } else {
      this.consecutiveLosses = 0;
    }

    return 'OK';
  }

  /**
   * Detect conflicts between DCA and scalping on the same symbol
   * @param {string} symbol
   * @param {Object} dcaPosition - DCA position if any
   * @param {Object} scalpSignal - Scalp signal if any
   * @returns {Object} { conflict: boolean, recommendation: string }
   */
  detectConflict(symbol, dcaPosition, scalpSignal) {
    if (!dcaPosition || !scalpSignal) {
      return { conflict: false };
    }

    // If DCA holds >50% of symbol allocation, suggest scalp reduction
    if (dcaPosition.quantity > 0.5 * (dcaPosition.quantity + scalpSignal.quantity)) {
      return {
        conflict: true,
        recommendation: 'Reduce scalp size (DCA holds majority)',
      };
    }

    return { conflict: false };
  }

  /**
   * Calculate net exposure for a symbol
   */
  calculateNetExposure(dcaPosition, scalpPosition) {
    const dcaQty = dcaPosition?.quantity || 0;
    const scalpQty = scalpPosition?.quantity || 0;
    return dcaQty + scalpQty;
  }

  /**
   * Get current status
   */
  getStatus() {
    return {
      circuitBreakerTriggered: this.circuitBreakerTriggered,
      consecutiveLosses: this.consecutiveLosses,
      dailyLossTracker: this.dailyLossTracker.toFixed(2),
      recentTradesPerMin: this.tradeTimestamps.filter(
        (t) => t > Date.now() - 60000
      ).length,
    };
  }
}

export default RiskManager;
