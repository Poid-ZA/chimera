import Binance from 'binance-api-node';
import config from '../config/index.js';
import { logError, logInfo, logDebug } from '../logger/index.js';

/**
 * Binance Exchange Integration
 * Handles REST API calls and WebSocket subscriptions
 */

let client = null;

/**
 * Exponential backoff calculator
 */
function getBackoffMs(attempt) {
  return Math.min(config.retryBackoffMs * Math.pow(2, attempt), 30000);
}

/**
 * Validate API key before trading
 */
async function validateApiKey() {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.apiKeyValidationTimeoutMs);
    
    await Promise.race([
      getAccountInfo(),
      new Promise((_, reject) => controller.signal.addEventListener('abort', () => 
        reject(new Error('API key validation timeout'))
      ))
    ]);
    
    clearTimeout(timeoutId);
    logInfo('API key validation successful');
  } catch (error) {
    throw new Error(`API key validation failed: ${error.message}`);
  }
}

export async function initializeExchange() {
  try {
    // Paper mode doesn't need real API credentials
    if (config.tradingMode === 'paper') {
      client = Binance();
      logInfo('Exchange initialized (paper mode - no real credentials)');
      return;
    }

    // Live mode requires credentials
    if (!config.binanceApiKey || !config.binanceApiSecret) {
      throw new Error('Live mode requires BINANCE_API_KEY and BINANCE_API_SECRET');
    }

    client = Binance({
      apiKey: config.binanceApiKey,
      apiSecret: config.binanceApiSecret,
      httpAgent: undefined, // Use Node.js default with timeout
      httpsAgent: undefined,
    });

    // Validate API key on startup
    await validateApiKey();

    // Get account info
    const account = await getAccountInfo();
    logInfo('Binance exchange initialized (live mode)', {
      balanceUSDT: account.balances.find((b) => b.asset === 'USDT')?.free || 0,
    });
  } catch (error) {
    logError('Failed to initialize Binance exchange', error);
    throw error;
  }
}

/**
 * Get account info (balances, permissions)
 */
export async function getAccountInfo() {
  try {
    if (!client) throw new Error('Exchange not initialized');
    return await client.accountInfo();
  } catch (error) {
    logError('Failed to get account info', error);
    throw error;
  }
}

/**
 * Get balance for a specific asset
 */
export async function getBalance(asset = 'USDT') {
  try {
    const account = await getAccountInfo();
    const balance = account.balances.find((b) => b.asset === asset);
    return balance ? parseFloat(balance.free) : 0;
  } catch (error) {
    logError(`Failed to get ${asset} balance`, error);
    throw error;
  }
}

/**
 * Fetch klines (candles)
 * @param {string} symbol - e.g. 'BTCUSDT'
 * @param {string} interval - e.g. '1m', '5m', '15m', '1h'
 * @param {number} limit - Number of candles to fetch
 */
export async function getKlines(symbol, interval, limit = 100) {
  try {
    if (!client) throw new Error('Exchange not initialized');

    const klines = await client.candles({
      symbol,
      interval,
      limit,
    });

    return klines.map((k) => ({
      time: k.openTime,
      open: parseFloat(k.open),
      high: parseFloat(k.high),
      low: parseFloat(k.low),
      close: parseFloat(k.close),
      volume: parseFloat(k.volume),
    }));
  } catch (error) {
    logError(`Failed to fetch klines for ${symbol}`, error);
    throw error;
  }
}

/**
 * Get current ticker price
 */
export async function getPrice(symbol) {
  try {
    if (!client) throw new Error('Exchange not initialized');

    const ticker = await client.prices({ symbol });
    return parseFloat(ticker[symbol]);
  } catch (error) {
    logError(`Failed to get price for ${symbol}`, error);
    throw error;
  }
}

/**
 * Place a limit order
 * @param {string} symbol
 * @param {'BUY'|'SELL'} side
 * @param {number} quantity
 * @param {number} price
 */
export async function placeLimitOrder(symbol, side, quantity, price) {
  try {
    if (config.tradingMode !== 'live' || config.dryRun) {
      logInfo(`[DRY RUN] Would place limit order: ${symbol} ${side} ${quantity} @ ${price}`);
      return { orderId: 'DRY_RUN_' + Date.now(), symbol, side, quantity, price };
    }

    if (!client) throw new Error('Exchange not initialized');

    const order = await client.order({
      symbol,
      side,
      type: 'LIMIT',
      timeInForce: 'GTC',
      quantity: parseFloat(quantity).toFixed(8),
      price: parseFloat(price).toFixed(8),
    });

    logInfo('Limit order placed', {
      orderId: order.orderId,
      symbol,
      side,
      quantity,
      price,
    });

    return order;
  } catch (error) {
    logError(`Failed to place limit order for ${symbol}`, error);
    throw error;
  }
}

/**
 * Place a market order
 * @param {string} symbol
 * @param {'BUY'|'SELL'} side
 * @param {number} quantity
 */
export async function placeMarketOrder(symbol, side, quantity) {
  try {
    if (config.tradingMode !== 'live' || config.dryRun) {
      const price = await getPrice(symbol);
      logInfo(`[DRY RUN] Would place market order: ${symbol} ${side} ${quantity} @ ${price}`);
      return { orderId: 'DRY_RUN_' + Date.now(), symbol, side, quantity, price };
    }

    if (!client) throw new Error('Exchange not initialized');

    const order = await client.order({
      symbol,
      side,
      type: 'MARKET',
      quantity: parseFloat(quantity).toFixed(8),
    });

    logInfo('Market order placed', {
      orderId: order.orderId,
      symbol,
      side,
      quantity,
    });

    return order;
  } catch (error) {
    logError(`Failed to place market order for ${symbol}`, error);
    throw error;
  }
}

/**
 * Cancel an order
 */
export async function cancelOrder(symbol, orderId) {
  try {
    if (config.tradingMode !== 'live') {
      logInfo(`[DRY RUN] Would cancel order: ${symbol} ${orderId}`);
      return { orderId };
    }

    if (!client) throw new Error('Exchange not initialized');

    return await client.cancelOrder({ symbol, orderId });
  } catch (error) {
    logError(`Failed to cancel order ${orderId}`, error);
    throw error;
  }
}

/**
 * Get open orders
 */
export async function getOpenOrders(symbol = null) {
  try {
    if (!client) throw new Error('Exchange not initialized');

    if (symbol) {
      return await client.openOrders({ symbol });
    }
    return await client.allOrders();
  } catch (error) {
    logError('Failed to get open orders', error);
    throw error;
  }
}

/**
 * Get order status
 */
export async function getOrderStatus(symbol, orderId) {
  try {
    if (!client) throw new Error('Exchange not initialized');

    return await client.getOrder({ symbol, orderId });
  } catch (error) {
    logError(`Failed to get order status ${orderId}`, error);
    throw error;
  }
}

/**
 * Subscribe to candle updates via WebSocket
 * @param {string[]} symbols - Array of symbols
 * @param {string} interval - Interval (e.g. '1m', '5m')
 * @param {Function} callback - Function called on each candle close
 */
export async function subscribeToCandles(symbols, interval, callback) {
  try {
    if (!client) throw new Error('Exchange not initialized');

    const streams = symbols.map((s) => `${s.toLowerCase()}@kline_${interval}`);

    logInfo(`Subscribing to candles: ${symbols.join(', ')} @ ${interval}`);

    client.ws.candles(symbols, interval, (msg) => {
      const k = msg.k;
      const candle = {
        symbol: msg.s,
        time: k.t,
        open: parseFloat(k.o),
        high: parseFloat(k.h),
        low: parseFloat(k.l),
        close: parseFloat(k.c),
        volume: parseFloat(k.v),
        isClosed: k.x,
      };
      callback(candle);
    });

    logInfo('Candle subscription active');
  } catch (error) {
    logError('Failed to subscribe to candles', error);
    throw error;
  }
}

/**
 * Subscribe to ticker updates
 */
export async function subscribeToTicker(symbols, callback) {
  try {
    if (!client) throw new Error('Exchange not initialized');

    client.ws.ticker(symbols, (ticker) => {
      callback({
        symbol: ticker.symbol,
        price: parseFloat(ticker.close),
        bid: parseFloat(ticker.bestBid),
        ask: parseFloat(ticker.bestAsk),
      });
    });

    logInfo(`Ticker subscription active for ${symbols.join(', ')}`);
  } catch (error) {
    logError('Failed to subscribe to ticker', error);
    throw error;
  }
}

export default {
  initializeExchange,
  getAccountInfo,
  getBalance,
  getKlines,
  getPrice,
  placeLimitOrder,
  placeMarketOrder,
  cancelOrder,
  getOpenOrders,
  getOrderStatus,
  subscribeToCandles,
  subscribeToTicker,
};
