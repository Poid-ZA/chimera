# Testing Plan

## Overview

This document defines testing strategy for the Binance Spot Trading Bot to ensure safety, reliability, and correctness across paper and live modes.

---

## Test Categories

### 1. Unit Tests

**Scope**: Individual modules (indicators, risk, strategies)

**Files**: 
- `src/indicators/index.test.js`
- `src/risk/manager.test.js`
- `src/strategies/dca.test.js`
- `src/strategies/scalping.test.js`

**Run**:
```powershell
npm run test:unit
```

#### 1.1 Indicators

```javascript
// RSI Calculation
test('calculateRSI returns value between 0-100', () => {
  const prices = [45000, 45100, 45200, 45300, ...]; // 100+ prices
  const rsi = calculateRSI(prices, 14);
  assert(rsi >= 0 && rsi <= 100);
});

// EMA Calculation
test('calculateEMA increases with uptrend', () => {
  const prices = [100, 101, 102, 103, ...]; // Uptrend
  const ema = calculateEMA(prices, 20);
  assert(ema > prices[prices.length - 1] - 10); // Reasonable
});

// ATR Calculation
test('calculateATR reflects volatility', () => {
  const candles = [
    { high: 100, low: 90, close: 95 },
    { high: 105, low: 85, close: 100 },
    ... // More candles
  ];
  const atr = calculateATR(candles, 14);
  assert(atr > 0);
});
```

#### 1.2 Risk Manager

```javascript
// Position Sizing
test('calculatePositionSize respects max allocation', () => {
  const equity = 1000;
  const size = calculatePositionSize(equity, 0.5); // 0.5% risk
  assert(size <= equity * 0.2); // Never >20% per trade
});

// Circuit Breaker
test('canPlaceTrade returns false when daily loss exceeded', () => {
  const riskMgr = new RiskManager();
  riskMgr.initializeDaily(1000);
  riskMgr.dailyLossTracker = 40; // >3% of 1000
  assert(!riskMgr.canPlaceTrade(960, {}));
});

// Rate Limiting
test('rate limit prevents >N trades per minute', () => {
  const riskMgr = new RiskManager();
  for (let i = 0; i < 15; i++) {
    riskMgr.recordTrade();
  }
  // All recorded in <1 minute
  assert(!riskMgr.canPlaceTrade(1000, {})); // Exceeds limit
});
```

#### 1.3 DCA Strategy

```javascript
// Scheduled Buy
test('shouldScheduledBuy true when interval elapsed', () => {
  const dca = new DCAStrategy();
  dca.lastScheduledBuys['BTCUSDT'] = Date.now() - 7 * 3600000; // 7h ago
  assert(dca.shouldScheduledBuy('BTCUSDT')); // 6h interval passed
});

// Dip Buy
test('shouldDipBuy true when RSI <threshold', () => {
  const dca = new DCAStrategy();
  const candles = [...]; // 200+ candles
  const currentPrice = 45000;
  // Mock indicators with RSI < 30
  assert(dca.shouldDipBuy('BTCUSDT', candles, currentPrice));
});

// Max Tranches Limit
test('generateBuySignal returns null at max tranches', () => {
  const dca = new DCAStrategy();
  dca.positions['BTCUSDT'] = { tranches: 4 }; // Max reached
  assert(dca.generateBuySignal('BTCUSDT', 1000, 45000) === null);
});
```

#### 1.4 Scalping Strategy

```javascript
// Trend Filter
test('isTrendUp true when price > EMA200', () => {
  const scalp = new ScalpingStrategy();
  const candles = [
    { close: 100 },
    { close: 102 },
    ... // Uptrend, 200+ candles
  ];
  assert(scalp.isTrendUp(candles) === true);
});

// Entry Signal
test('shouldEnter true on RSI pullback in uptrend', () => {
  const scalp = new ScalpingStrategy();
  const candles = [...]; // Uptrend with RSI dip
  assert(scalp.shouldEnter('BTCUSDT', candles) === true);
});

// Exit Signal (Take-Profit)
test('shouldExit triggers at take-profit threshold', () => {
  const scalp = new ScalpingStrategy();
  scalp.positions['BTCUSDT'] = {
    entryPrice: 100,
    quantity: 1,
  };
  const currentPrice = 100.8; // +0.8%
  const result = scalp.shouldExit('BTCUSDT', [], currentPrice);
  assert(result.should === true && result.reason === 'TAKE_PROFIT');
});

// Anti-Chop (Cooldown)
test('shouldEnter respects cooldown after loss', () => {
  const scalp = new ScalpingStrategy();
  scalp.cooldownUntil['BTCUSDT'] = Date.now() + 600000; // 10 min cooldown
  const candles = [...]; // Valid entry conditions otherwise
  assert(scalp.shouldEnter('BTCUSDT', candles) === false);
});
```

---

### 2. Paper Mode Integration Tests

**Scope**: Full trading loop with simulated exchange

**File**: `src/engine/engine.test.js`

**Run**:
```powershell
npm run test:paper
```

#### 2.1 Paper Engine Basics

```javascript
test('paper engine initializes with starting balance', () => {
  const paper = new PaperEngine();
  assert(paper.getBalance('USDT') === config.paperStartingBalance);
});

test('market order applies fees and slippage', () => {
  const paper = new PaperEngine();
  const initialBalance = paper.getBalance('USDT');
  
  paper.placeMarketOrder('BTCUSDT', 'BUY', 0.01, 45000);
  
  const finalBalance = paper.getBalance('USDT');
  const expectedCost = 0.01 * 45000 * 1.001; // +0.1% fee, +5bps slippage approx
  assert(initialBalance - finalBalance >= expectedCost * 0.99);
});
```

#### 2.2 Strategy Execution

```javascript
test('DCA buy fills correctly in paper mode', async () => {
  const engine = new TradingEngine();
  await engine.initialize();
  
  // Trigger DCA signal
  engine.dcaStrategy.shouldScheduledBuy = () => true;
  await engine.processSignals();
  
  // Verify position created
  const pos = engine.dcaStrategy.getPositions()['BTCUSDT'];
  assert(pos && pos.quantity > 0);
});

test('Scalping exit fills and records PnL', async () => {
  const engine = new TradingEngine();
  await engine.initialize();
  
  // Enter position manually
  engine.scalpingStrategy.positions['BTCUSDT'] = {
    entryPrice: 45000,
    quantity: 0.01,
    stopLoss: 44775,
    takeProfit: 45360,
  };
  
  // Trigger exit
  engine.currentPrices['BTCUSDT'] = 45360; // At TP
  await engine.processSignals();
  
  // Verify position closed
  assert(!engine.scalpingStrategy.positions['BTCUSDT']);
});
```

#### 2.3 Risk Management

```javascript
test('circuit breaker prevents trades when daily loss exceeded', async () => {
  const engine = new TradingEngine();
  await engine.initialize();
  
  // Simulate daily loss
  engine.riskManager.dailyLossTracker = 1000; // >3% of 1000
  engine.riskManager.circuitBreakerTriggered = true;
  
  // Try to place trade
  const tradeBefore = engine.paper.trades.length;
  await engine.processSignals();
  
  // No new trades
  assert(engine.paper.trades.length === tradeBefore);
});

test('rate limit prevents >8 trades per hour', async () => {
  const engine = new TradingEngine();
  
  // Record 8 trades in last hour
  for (let i = 0; i < 8; i++) {
    engine.riskManager.recordTrade();
  }
  
  // 9th trade should be blocked
  assert(!engine.riskManager.canPlaceTrade(1000, {}));
});
```

---

### 3. Historical Backtesting

**Scope**: Replay bot logic against historical klines

**File**: `src/backtest.js`

**Run**:
```powershell
npm run backtest
```

**Test Procedure**:
```powershell
# 1. Backtest runs on BTCUSDT 5m candles (7 days)
# 2. Paper engine simulates all trades
# 3. Output: equity curve, win rate, max drawdown

# Expected output:
# ═════════════════════════════════════════
# Backtest Results: BTCUSDT (7d @ 5m)
# ═════════════════════════════════════════
# Total Trades: 42
# Wins: 28 (66.7%)
# Losses: 14 (33.3%)
# Total PnL: +$45.23
# Equity Curve: [chart]
# Max Drawdown: 5.2%
# Sharpe Ratio: 1.2
```

#### 3.1 Backtest Scenarios

```javascript
// Scenario 1: Uptrend market (ideal for both DCA + scalping)
// Expected: High win rate, consistent gains

// Scenario 2: Downtrend market (DCA accumulates, scalping sits idle)
// Expected: DCA adds, scalping quiet, slow losses

// Scenario 3: Choppy market (DCA dips, scalping whipsawed)
// Expected: Moderate losses, anti-chop logic triggered

// Scenario 4: Black swan event (gap down 10%)
// Expected: Circuit breaker prevents further loss
```

---

### 4. Live Mode Safety Tests

**Scope**: Confirm safe execution on live Binance (small capital)

**Procedure**:
```powershell
# 1. Set TRADING_MODE=live (with small balance, e.g., $10 USDT)
# 2. Run bot with CONFIRM_LIVE_TRADING prompt
# 3. Place single test order (manual DCA buy)
# 4. Verify Binance shows order
# 5. Cancel order (don't hold position)
# 6. Check logs for correct flow
# 7. Revert to paper mode
```

#### 4.1 Safety Checklist

- [ ] Binance API connection works
- [ ] Orders placed correctly (correct symbol, size, side)
- [ ] Fees deducted correctly
- [ ] Fills reported to bot
- [ ] Positions tracked correctly
- [ ] Exit orders work
- [ ] Error handling doesn't crash bot
- [ ] Rate limits respected
- [ ] Telegram notifications sent

---

### 5. Stress Tests

#### 5.1 High-Frequency Entry

```javascript
// Test: Rapid signal generation (e.g., 100 trades in 1 hour)
// Expected: Rate limiter blocks excess, maintains <8/hr
// Duration: 10 minutes
```

#### 5.2 Price Spike

```javascript
// Test: Simulate 10% price jump in 1 candle
// Expected:
// - Scalps exit at partial TP (trailing stop triggers)
// - DCA doesn't panic-sell
// - No crashes
```

#### 5.3 Network Outage

```javascript
// Test: Simulate API timeout / disconnect
// Expected:
// - Retries with backoff
// - Gracefully handles failure
// - Resumes on reconnect
```

#### 5.4 Telegram Failure

```javascript
// Test: Bot cannot reach Telegram API
// Expected:
// - Trading continues (notifier is optional)
// - Error logged
// - Bot doesn't crash
```

---

## Performance Benchmarks

| Metric | Target | Actual |
|--------|--------|--------|
| Candle fetch latency | <1s | TBD |
| Signal processing | <100ms | TBD |
| Order submission | <200ms | TBD |
| Memory usage | <500MB | TBD |
| CPU usage (idle) | <2% | TBD |
| CPU usage (active) | <10% | TBD |

---

## Test Coverage

**Target**: 80%+ code coverage

```powershell
# Generate coverage report
npm test -- --coverage
```

---

## Continuous Integration

For automated testing on every commit:

```yaml
# .github/workflows/test.yml (if using GitHub)
name: Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '18'
      - run: npm install
      - run: npm run lint
      - run: npm run test:unit
      - run: npm run backtest
```

---

## Failure Mode Testing

### Scenario 1: API key expires

**Test**: Call API with invalid key
**Expected**: Error caught, trade blocked, alert sent

### Scenario 2: Insufficient balance

**Test**: Place order larger than balance
**Expected**: Order rejected, warning logged

### Scenario 3: Duplicate signal

**Test**: Two strategies signal same symbol simultaneously
**Expected**: Risk manager consolidates, one trade executed

### Scenario 4: Database corruption

**Test**: Delete/corrupt `data/trading.db`
**Expected**: Bot starts fresh (or restores from backup)

---

## Regression Test Suite

After each update, run:

```powershell
npm run test:unit         # All unit tests pass
npm run test:paper        # Paper mode runs 1hr without errors
npm run backtest          # Historical replay matches expectations
```

---

## Go-Live Signoff Checklist

Before switching to live with real capital:

- [ ] All unit tests pass
- [ ] Paper mode integration test runs 24h without errors
- [ ] Backtest shows >50% win rate
- [ ] Risk limits conservative (3% daily max loss)
- [ ] Position sizing validated
- [ ] Telegram notifications tested
- [ ] Live mode test order placed & canceled successfully
- [ ] API keys whitelisted on Binance
- [ ] Logs audited for correctness
- [ ] Database backup in place
- [ ] Rollback plan documented
- [ ] Small capital used first (<$100 USDT)

---

## Testing Log Template

```
Date: YYYY-MM-DD
Tester: [Your Name]
Test Type: [Unit|Integration|Paper|Live]
Status: [PASS|FAIL]

Findings:
- Test 1: ✅ PASS
- Test 2: ✅ PASS
- Test 3: ❌ FAIL - [Description]

Actions:
- [If failed, what to fix?]

Sign-off: [Date/Time]
```

---

## Ongoing Monitoring

After go-live:

1. **Daily**: Check logs for errors, equity curve
2. **Weekly**: Review trade statistics, win rate
3. **Monthly**: Backtest latest data, compare to live performance
4. **Quarterly**: Audit API usage, security review

---

**Testing is continuous. Test before you trade.**
