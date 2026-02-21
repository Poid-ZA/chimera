# Go-Live Checklist & Safe Switching Procedure

## ⚠️ Pre-Live Requirements

Before switching from paper to live mode, **complete every item** on this checklist.

---

## Phase 1: Paper Mode Validation (7 days minimum)

### A. System Readiness

- [ ] Bot runs without crashes for 24 hours straight
- [ ] All logs are clean (no error spam in `logs/error.log`)
- [ ] Telegram notifications send correctly
- [ ] Database (`data/trading.db`) records all trades
- [ ] Performance acceptable (CPU <10%, Memory <500MB)
- [ ] No rate limit warnings in logs

### B. Strategy Behavior

- [ ] DCA scheduled buys trigger on time (every 6 hours)
- [ ] DCA dip buys execute when RSI < 30
- [ ] DCA exits on mean reversion (price > EMA + 2%)
- [ ] Scalping enters on RSI pullback in uptrend
- [ ] Scalping exits at take-profit (0.8%) or stop-loss (0.5%)
- [ ] Trailing stops activate and trail correctly
- [ ] Anti-chop cooldown blocks entries after losses
- [ ] No more than 8 trades per hour per strategy

### C. Risk Management

- [ ] Daily max loss limit (3%) is triggered correctly (if tested)
- [ ] Consecutive loss cooldown works (tested with manual losses)
- [ ] Rate limiting prevents >10 orders/minute
- [ ] Max open positions limit enforced
- [ ] No position exceeds 0.5% risk per trade

### D. Paper Statistics

Run paper mode for 7 days; verify:

- [ ] >50 total trades recorded
- [ ] Win rate >50% (target: 60%+)
- [ ] Average win > average loss (profitable ratio)
- [ ] Maximum drawdown <10%
- [ ] Equity curve shows net positive trend
- [ ] No unexplained balance discrepancies

**Document results**:
```
Paper Mode Summary (7 days):
- Total Trades: ___
- Win Rate: ____%
- Total PnL: $___
- Max Drawdown: ____%
- Final Equity: $___
```

---

## Phase 2: Configuration Hardening

### A. API Key Setup

- [ ] Binance API key generated
- [ ] API key has **Spot Trading** permission only (not Margin/Futures)
- [ ] IP whitelist configured on Binance (add your machine's IP)
- [ ] Test API connection works (can fetch account info)
- [ ] API secret is stored securely (not in version control)

### B. Environment Variables

- [ ] `.env` file reviewed for correctness
- [ ] All secrets present (API key, secret, Telegram token)
- [ ] Trading mode ready to switch: `TRADING_MODE=paper` (will change to `live`)
- [ ] Live mode confirmation flag set: `LIVE_MODE_CONFIRMED=false` (will change to `true`)
- [ ] Symbols reviewed: `TRADING_SYMBOLS=BTCUSDT,ETHUSDT` (your choice)

### C. Safety Limits

- [ ] Daily max loss: `RISK_DAILY_MAX_LOSS_PERCENT=3` (conservative)
- [ ] Per-trade risk: `RISK_PER_TRADE_PERCENT=0.5` (acceptable)
- [ ] Max open positions: `RISK_MAX_OPEN_POSITIONS=5` (not too aggressive)
- [ ] Consecutive loss cooldown: `RISK_MAX_CONSECUTIVE_LOSSES=3` (reasonable)

### D. Telegram Setup (Highly Recommended)

- [ ] Bot token obtained from BotFather
- [ ] Chat ID obtained from userinfobot
- [ ] Telegram configured in `.env`
- [ ] Test message received on startup
- [ ] Notifications enabled for: entries, exits, errors, circuit breaker

### E. Backup & Disaster Recovery

- [ ] Backed up `.env` to safe location (encrypted or password-protected)
- [ ] Database backup location identified (`data/trading.db`)
- [ ] Logs backup location identified (`logs/`)
- [ ] Rollback plan documented (steps to revert to paper mode)

---

## Phase 3: Live Mode Preparation

### A. Capital Allocation

- [ ] Small initial capital allocated: <$100 USDT
- [ ] Minimum USDT balance on Binance account sufficient for first order
- [ ] No dependency on trading profits for bills/living expenses
- [ ] Losses acceptable up to daily max (3% = $3 on $100)

### B. Initial Monitoring Plan

- [ ] First 24 hours: Monitor continuously (do not leave unattended)
- [ ] First week: Check logs every 4 hours, review trades daily
- [ ] First month: Daily review of equity curve and trade log
- [ ] Have Telegram notifications enabled for alerts
- [ ] Phone accessible for emergency shutdown

### C. Documentation

- [ ] Start time recorded: ________
- [ ] Starting capital: $________
- [ ] Initial strategy settings documented
- [ ] Live mode date: ________

---

## Phase 4: Safe Switching Procedure

### Step 1: Pre-Flight Check

```powershell
# In PowerShell, run:
npm run test:unit
```

**Expected**: All tests pass. If any fail:
- [ ] Fix issues
- [ ] Rerun tests until all pass
- [ ] Do NOT proceed to live mode

### Step 2: Close Paper Mode

```powershell
# In running bot, press Ctrl+C to gracefully shutdown

# Wait for shutdown message:
# [INFO] Shutting down engine
# [INFO] Final stats: ...
```

### Step 3: Update Configuration

```powershell
# Edit .env
notepad .env
```

**Change these lines**:
```env
# FROM:
TRADING_MODE=paper
LIVE_MODE_CONFIRMED=false
BINANCE_API_KEY=
BINANCE_API_SECRET=

# TO:
TRADING_MODE=live
LIVE_MODE_CONFIRMED=true
BINANCE_API_KEY=your_actual_key
BINANCE_API_SECRET=your_actual_secret
```

**Save and close** (Ctrl+S, then Ctrl+Q in Notepad).

### Step 4: First Live Startup

```powershell
# Verify API keys are set
# Echo to see if they're loaded (first 5 chars only)
$env:BINANCE_API_KEY

# Start the bot
npm start
```

**You'll see**:
```
⚠️  LIVE MODE DETECTED ⚠️
This will trade with REAL MONEY on Binance.

Type CONFIRM_LIVE_TRADING to enable live mode:
```

### Step 5: Confirm Live Mode

Type exactly (copy-paste recommended):
```
CONFIRM_LIVE_TRADING
```

Then press Enter.

Bot starts with live trading enabled.

### Step 6: Monitor First Trade

**Expected flow**:
1. Bot fetches candles
2. Strategies check signals
3. If entry signal, order placed to Binance (uses real capital)
4. Notification sent (Telegram)
5. Position tracked in logs

**Check**:
- [ ] Order appears on Binance (Spot Wallet > Open Orders)
- [ ] Telegram notification received
- [ ] Logs show correct order details
- [ ] Equity updated correctly

---

## Phase 5: Ongoing Monitoring (Week 1)

### Daily Checklist

```powershell
# Every morning:
Get-Content .\logs\combined.log -Tail 50

# Check:
- [ ] No connection errors
- [ ] Trades executed as expected
- [ ] PnL is positive or within limits
- [ ] No circuit breaker triggered
```

### Hourly Check (First 24h)

- [ ] Telegram notifications arriving
- [ ] Equity chart trending correctly
- [ ] No CPU/memory spikes
- [ ] Network connectivity stable

### Weekly Review (End of Week 1)

- [ ] Total trades: ____ (reasonable? <50 for small account)
- [ ] Win rate: ____% (>50%?)
- [ ] PnL: $____ (positive?)
- [ ] Largest loss: $____ (within limits?)
- [ ] Lessons learned: _______

---

## Phase 6: Scaling Up (After 2 Weeks Success)

If trading successfully for 2 weeks:

### Increase Capital (Optional)

```env
# Only if profitable:
# 1. Add $200 USDT to Binance
# 2. Update risk calculations (proportional)
# 3. Restart bot
# 4. Monitor again for 2 weeks
```

### Reduce Limits (Optional)

```env
# Only if win rate >70%:
# RISK_PER_TRADE_PERCENT=1.0  (from 0.5)
# SCALP_MAX_TRADES_PER_HOUR=12  (from 8)
# RISK_MAX_OPEN_POSITIONS=8  (from 5)
```

---

## Emergency Shutdown Procedure

If something goes wrong:

### Immediate

```powershell
# In bot window: Ctrl+C
# Graceful shutdown: ~5 seconds
# All positions remain open (if any)
```

### Quick Recovery

```powershell
# Edit .env
PAUSE_TRADING=true

# Restart
npm start

# Bot continues monitoring but won't place orders
# (gives you time to assess)
```

### Revert to Paper

```powershell
# Edit .env
TRADING_MODE=paper
LIVE_MODE_CONFIRMED=false

# Restart
npm start

# All trading logic continues in simulation
```

### Manual Order Cancellation (Binance UI)

1. Go to https://www.binance.com/en/trade/BTCUSDT
2. Spot Wallet → Open Orders
3. Click X to cancel any open orders
4. Then restart bot in paper mode

---

## Common Issues & Resolutions

### Issue: "Order rejected: Insufficient balance"

**Cause**: Account USDT balance too low
**Fix**: Deposit more USDT to Binance or reduce position size

### Issue: "API key invalid"

**Cause**: Typo in API key or key deleted from Binance
**Fix**: Verify key on Binance dashboard, regenerate if needed

### Issue: "Rate limit exceeded"

**Cause**: Bot placing orders too quickly
**Fix**: Increase `CANDLE_FETCH_INTERVAL_SEC` (slower polling)

### Issue: "Order fills at bad price (slippage)"

**Cause**: Market order during volatile candle
**Fix**: Normal; bot accounts for this in paper mode (5bps slippage)

### Issue: "No trades being placed"

**Cause**: Risk manager or strategy filters blocking entry
**Fix**: Check logs for "Trade blocked by risk manager" or "not in uptrend"

### Issue: "Telegram not sending"

**Cause**: Internet connectivity or token invalid
**Fix**: Test token manually; check network

---

## Sign-Off

Before go-live, print this page and sign:

```
Live Trading Start Approval

I have completed all phases of this checklist.
I understand the risks of automated trading.
I have reviewed all configurations and limits.
I am monitoring the bot during the first week.

Name: _______________________
Date: _______________________
Capital: $ _______________________
```

---

## Post-Live Documentation

After 1 week of live trading, complete:

```
Live Trading Report (Week 1)

Start Date: ___________
End Date: ___________
Starting Capital: $___________
Ending Capital: $___________
Total PnL: $___________ (_____%)

Total Trades: ___
Winning Trades: ___ (_____%)
Losing Trades: ___ (_____%)

Max Single Trade Win: $___________ 
Max Single Trade Loss: $___________ 

Circuit Breaker Triggered: [Yes/No]
Technical Issues: [None / List]

Next Steps:
- [ ] Continue with current capital
- [ ] Increase capital to $____
- [ ] Adjust parameters: ____________
- [ ] Pause trading (reason: _______)
```

---

## Lessons Learned Archive

Keep a log of:
- What worked well
- What didn't work
- Market conditions that favored your bot
- Market conditions that hurt your bot
- Parameter adjustments that helped
- Any bugs discovered and fixed

This becomes your playbook for the future.

---

**Remember**: The first 2 weeks are critical. Monitor closely. Better to pause than to lose money to an undetected issue.

**Good luck! Trade safely.** 🚀
