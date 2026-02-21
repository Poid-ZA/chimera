import config from '../config/index.js';
import { logInfo, logDebug, logError } from '../logger/index.js';

/**
 * Paper Trading Engine
 * Simulates order execution with realistic fees and slippage
 */

class PaperEngine {
  constructor() {
    this.balances = {
      USDT: config.paperStartingBalance,
    };
    this.positions = {}; // { symbol: { entryPrice, quantity, costBasis, ... } }
    this.orders = {}; // { orderId: order }
    this.trades = []; // All executed trades
    this.nextOrderId = 1;

    logInfo('Paper engine initialized', {
      startingBalance: config.paperStartingBalance,
    });
  }

  /**
   * Get available balance for a symbol
   */
  getBalance(asset = 'USDT') {
    return this.balances[asset] || 0;
  }

  /**
   * Get current position for a symbol
   */
  getPosition(symbol) {
    return this.positions[symbol] || null;
  }

  /**
   * Get all positions
   */
  getAllPositions() {
    return this.positions;
  }

  /**
   * Calculate fee for a trade
   */
  calculateFee(notional, side = 'BUY') {
    const feePercent = side === 'BUY' ? config.paperTakerFeePercent : config.paperMakerFeePercent;
    return notional * (feePercent / 100);
  }

  /**
   * Apply slippage to price
   */
  applySlippage(price, side = 'BUY') {
    const slippagePercent = (config.paperSlippageBps / 10000) * 100;
    if (side === 'BUY') {
      return price * (1 + slippagePercent / 100);
    }
    return price * (1 - slippagePercent / 100);
  }

  /**
   * Validate order inputs
   */
  validateOrderInputs(symbol, side, quantity, price) {
    if (!symbol || typeof symbol !== 'string' || symbol.length === 0) {
      throw new Error('Invalid symbol: must be non-empty string');
    }

    if (!['BUY', 'SELL'].includes(side)) {
      throw new Error('Invalid side: must be BUY or SELL');
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error(`Invalid quantity: must be positive number (got ${quantity})`);
    }

    if (!Number.isFinite(price) || price <= 0) {
      throw new Error(`Invalid price: must be positive number (got ${price})`);
    }

    // Sanity checks
    if (quantity > 1e6) {
      throw new Error(`Unrealistic quantity: ${quantity} (too large)`);
    }

    if (price > 1e10) {
      throw new Error(`Unrealistic price: ${price} (too large)`);
    }

    return true;
  }

  /**
   * Place a market order (simulated)
   * @param {string} symbol - e.g. 'BTCUSDT'
   * @param {'BUY'|'SELL'} side
   * @param {number} quantity - Crypto quantity
   * @param {number} price - Current price
   * @returns {Object} Order result
   */
  placeMarketOrder(symbol, side, quantity, price) {
    const orderId = `PAPER_${this.nextOrderId++}`;

    try {
      // Validate inputs
      this.validateOrderInputs(symbol, side, quantity, price);
      const executionPrice = this.applySlippage(price, side);
      const notional = quantity * executionPrice;
      const fee = this.calculateFee(notional, side);

      if (side === 'BUY') {
        // Check available USDT
        const totalCost = notional + fee;
        if (this.balances.USDT < totalCost) {
          throw new Error(
            `Insufficient USDT balance. Required: ${totalCost.toFixed(2)}, Available: ${this.balances.USDT.toFixed(2)}`
          );
        }

        // Deduct USDT
        this.balances.USDT -= totalCost;

        // Add crypto position
        if (!this.positions[symbol]) {
          this.positions[symbol] = {
            entryPrice: executionPrice,
            quantity: quantity,
            costBasis: notional,
            firstFill: new Date(),
          };
        } else {
          // Average in
          const pos = this.positions[symbol];
          const totalCostBasis = pos.costBasis + notional;
          pos.entryPrice = totalCostBasis / (pos.quantity + quantity);
          pos.quantity += quantity;
          pos.costBasis = totalCostBasis;
        }

        // Add crypto balance
        if (!this.balances[symbol.replace('USDT', '')]) {
          this.balances[symbol.replace('USDT', '')] = quantity;
        } else {
          this.balances[symbol.replace('USDT', '')] += quantity;
        }
      } else {
        // SELL
        const cryptoSymbol = symbol.replace('USDT', '');
        if (!this.balances[cryptoSymbol] || this.balances[cryptoSymbol] < quantity) {
          throw new Error(
            `Insufficient ${cryptoSymbol} balance. Required: ${quantity}, Available: ${this.balances[cryptoSymbol] || 0}`
          );
        }

        // Deduct crypto
        this.balances[cryptoSymbol] -= quantity;

        // Add USDT (after fee)
        this.balances.USDT += notional - fee;

        // Close or reduce position
        if (this.positions[symbol]) {
          const pos = this.positions[symbol];
          const realizedPnL = notional - pos.entryPrice * quantity;
          pos.quantity -= quantity;

          if (pos.quantity <= 0) {
            delete this.positions[symbol];
          }

          this.trades.push({
            orderId,
            symbol,
            side,
            quantity,
            executionPrice,
            realizedPnL,
            timestamp: new Date(),
          });
        }
      }

      const trade = {
        orderId,
        symbol,
        side,
        quantity,
        price: executionPrice,
        fee,
        status: 'FILLED',
        timestamp: new Date(),
      };

      this.orders[orderId] = trade;

      logInfo('Paper order executed', {
        orderId,
        symbol,
        side,
        quantity,
        price: executionPrice,
        fee,
      });

      return trade;
    } catch (error) {
      logError('Paper order failed', error, {
        symbol,
        side,
        quantity,
      });

      const failedOrder = {
        orderId,
        symbol,
        side,
        quantity,
        status: 'FAILED',
        error: error.message,
        timestamp: new Date(),
      };

      this.orders[orderId] = failedOrder;
      throw error;
    }
  }

  /**
   * Place a limit order (simulated)
   * For paper trading, we'll accept it immediately at the specified price
   */
  placeLimitOrder(symbol, side, quantity, limitPrice) {
    // Simplified: treat limit as market for paper mode
    // In real scenario, you'd wait for price to cross
    return this.placeMarketOrder(symbol, side, quantity, limitPrice);
  }

  /**
   * Calculate unrealized PnL for all positions
   */
  calculateUnrealizedPnL(currentPrices) {
    let totalUnrealizedPnL = 0;

    for (const [symbol, position] of Object.entries(this.positions)) {
      const currentPrice = currentPrices[symbol];
      if (currentPrice) {
        const pnl = (currentPrice - position.entryPrice) * position.quantity;
        totalUnrealizedPnL += pnl;
      }
    }

    return totalUnrealizedPnL;
  }

  /**
   * Get equity (USDT balance + unrealized PnL)
   */
  getEquity(currentPrices) {
    const unrealizedPnL = this.calculateUnrealizedPnL(currentPrices);
    return this.balances.USDT + unrealizedPnL;
  }

  /**
   * Get drawdown from starting balance
   */
  getDrawdown() {
    const currentEquity = this.balances.USDT; // Simplified; full PnL would include positions
    const maxBalance = config.paperStartingBalance;
    return Math.max(0, (maxBalance - currentEquity) / maxBalance) * 100;
  }

  /**
   * Get trading statistics
   */
  getStats() {
    if (this.trades.length === 0) {
      return {
        totalTrades: 0,
        winningTrades: 0,
        losingTrades: 0,
        winRate: 0,
        totalRealizedPnL: 0,
      };
    }

    const winningTrades = this.trades.filter((t) => t.realizedPnL > 0).length;
    const losingTrades = this.trades.filter((t) => t.realizedPnL < 0).length;
    const totalRealizedPnL = this.trades.reduce((sum, t) => sum + (t.realizedPnL || 0), 0);

    return {
      totalTrades: this.trades.length,
      winningTrades,
      losingTrades,
      winRate: (winningTrades / this.trades.length) * 100,
      totalRealizedPnL,
    };
  }
}

export default PaperEngine;
