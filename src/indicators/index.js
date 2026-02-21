/**
 * Technical Indicators
 * RSI and EMA implementations used by strategies
 */

/**
 * Calculate Relative Strength Index (RSI)
 * @param {number[]} prices - Close prices
 * @param {number} period - RSI period (default 14)
 * @returns {number|null} - RSI value or null if insufficient data
 */
export function calculateRSI(prices, period = 14) {
  if (prices.length < period + 1) {
    return null;
  }

  const changes = [];
  for (let i = 1; i < prices.length; i++) {
    changes.push(prices[i] - prices[i - 1]);
  }

  const gains = changes.map((c) => (c > 0 ? c : 0));
  const losses = changes.map((c) => (c < 0 ? -c : 0));

  let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
  let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;

  for (let i = period; i < changes.length; i++) {
    avgGain = (avgGain * (period - 1) + gains[i]) / period;
    avgLoss = (avgLoss * (period - 1) + losses[i]) / period;
  }

  if (avgLoss === 0) {
    return avgGain === 0 ? 50 : 100;
  }

  const rs = avgGain / avgLoss;
  const rsi = 100 - 100 / (1 + rs);

  return Math.round(rsi * 100) / 100;
}

/**
 * Calculate Exponential Moving Average (EMA)
 * @param {number[]} prices - Close prices
 * @param {number} period - EMA period
 * @returns {number|null} - EMA value or null if insufficient data
 */
export function calculateEMA(prices, period = 20) {
  if (prices.length < period) {
    return null;
  }

  const multiplier = 2 / (period + 1);

  // Start with SMA
  let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;

  // Apply EMA formula to remaining prices
  for (let i = period; i < prices.length; i++) {
    ema = prices[i] * multiplier + ema * (1 - multiplier);
  }

  return Math.round(ema * 10000) / 10000;
}

/**
 * Calculate Simple Moving Average (SMA)
 * @param {number[]} prices - Close prices
 * @param {number} period - SMA period
 * @returns {number|null} - SMA value or null if insufficient data
 */
export function calculateSMA(prices, period = 20) {
  if (prices.length < period) {
    return null;
  }

  const sum = prices.slice(-period).reduce((a, b) => a + b, 0);
  return Math.round((sum / period) * 10000) / 10000;
}

/**
 * Calculate Average True Range (ATR)
 * Useful for stop-loss and position sizing
 * @param {Object[]} candles - Candle array with high, low, close
 * @param {number} period - ATR period
 * @returns {number|null} - ATR value or null if insufficient data
 */
export function calculateATR(candles, period = 14) {
  if (candles.length < period + 1) {
    return null;
  }

  const trs = [];

  for (let i = 1; i < candles.length; i++) {
    const high = candles[i].high;
    const low = candles[i].low;
    const prevClose = candles[i - 1].close;

    const tr = Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
    trs.push(tr);
  }

  // Start with SMA of TR
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;

  // Apply Wilder's smoothing
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }

  return Math.round(atr * 10000) / 10000;
}

/**
 * Build indicator state from historical candles
 * Returns all indicators calculated for the latest candle
 */
export function buildIndicators(candles, config) {
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);

  return {
    rsi: calculateRSI(closes, config.indicatorRsiPeriod),
    emaFast: calculateEMA(closes, config.indicatorEmaFastPeriod),
    emaTrend: calculateEMA(closes, config.indicatorEmaTrendPeriod),
    atr: calculateATR(candles, 14),
    sma: calculateSMA(closes, 20),
  };
}

export default {
  calculateRSI,
  calculateEMA,
  calculateSMA,
  calculateATR,
  buildIndicators,
};
