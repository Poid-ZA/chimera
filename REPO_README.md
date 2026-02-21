# CHIMERA Trading Bot

> **CHI**aera: Dual-strategy **Crypto** trading bot | **M**ulti-asset support | **E**xecutable anywhere | **RA**te-limited & safe

A production-grade **Binance Spot trading bot** written in Node.js featuring simultaneous **DCA** (Dollar-Cost Averaging) and **aggressive scalping** strategies.

---

## 🎯 What is CHIMERA?

CHIMERA represents the mythical creature with multiple heads—perfectly embodying the bot's dual-strategy nature:

- **DCA Head**: Steady accumulation (time-based + dip-triggered buys)
- **Scalping Head**: Aggressive trend-following trades (8 trades/hour max)

Both strategies run simultaneously, orchestrated by intelligent risk management and conflict detection.

---

## ✨ Key Features

✅ **Paper Mode** (Default, risk-free)
- Realistic fee & slippage simulation
- Full equity tracking & statistics
- No API keys required

✅ **Safe Live Mode**
- Multiple confirmation layers
- Circuit breaker (3% daily max loss)
- Rate limiting & position limits

✅ **Two Simultaneous Strategies**
- **DCA**: 6h schedule + dip buys (RSI < 30)
- **Scalping**: Trend-filtered entries, 0.8% targets, 0.5% stops

✅ **Risk Management**
- Position sizing (0.5% per trade)
- Consecutive loss cooldown
- Max open positions cap (5)
- Conflict detection (DCA vs Scalping)

✅ **Notifications**
- Telegram alerts (trades, errors, stats)
- Structured JSON logging
- Console summaries

✅ **Production-Grade**
- Winston logging
- Error handling & retries
- Graceful shutdown
- SQLite persistence
- Modular architecture

---

## 🚀 Quick Start

### Install (2 minutes)

```powershell
git clone https://github.com/your-username/chimera.git
cd chimera

npm install

Copy-Item .env.example .env
notepad .env
```

### Run Paper Mode (Default)

```powershell
npm start
```

Monitor logs:
```powershell
Get-Content .\logs\combined.log -Wait
```

### Go-Live (After 7 days testing)

```powershell
# Edit .env:
# TRADING_MODE=live
# BINANCE_API_KEY=your_key
# BINANCE_API_SECRET=your_secret
# LIVE_MODE_CONFIRMED=true

npm start

# Confirm: CONFIRM_LIVE_TRADING
```

---

## 📊 Default Configuration

| Parameter | Default | Config |
|-----------|---------|--------|
| **Timeframes** | 1m (entry), 5m (trend) | `SCALP_*` |
| **DCA Interval** | 6 hours | `DCA_INTERVAL_HOURS` |
| **Scalp TP** | 0.8% | `SCALP_TAKE_PROFIT_PERCENT` |
| **Scalp SL** | 0.5% | `SCALP_STOP_LOSS_PERCENT` |
| **Max Daily Loss** | 3% | `RISK_DAILY_MAX_LOSS_PERCENT` |
| **Risk per Trade** | 0.5% | `RISK_PER_TRADE_PERCENT` |
| **Paper Starting Capital** | $1,000 USDT | `PAPER_STARTING_BALANCE` |

All configurable via `.env`

---

## 📦 Architecture

```
CHIMERA Bot
├── Config Layer (dotenv + validation)
├── Strategies
│   ├── DCA (accumulation)
│   └── Scalping (short-term)
├── Risk Management (sizing, limits, circuit breaker)
├── Exchange (Binance REST + WebSocket)
├── Paper Engine (simulation)
├── Trading Engine (orchestration)
└── Notifiers (Telegram, Logs)
```

---

## 🧪 Testing

```powershell
npm run test:unit      # Unit tests (indicators, risk, strategies)
npm run test:paper     # 1-hour integration test
npm run backtest       # Historical replay test
```

---

## 📖 Documentation

- **README.md** — Quick start
- **ARCHITECTURE.md** — System design
- **SETUP_WINDOWS.md** — Installation guide
- **TESTING.md** — Test procedures
- **GO_LIVE_CHECKLIST.md** — Pre-live validation
- **PROJECT_SUMMARY.md** — Full overview

---

## ⚠️ Disclaimer

**Educational purposes only.** Trading crypto carries risk of financial loss.

- Test in paper mode first (7+ days minimum)
- Start with small capital (<$100 USDT)
- Monitor logs daily
- Past performance ≠ future results
- **Use at your own risk. Only trade money you can afford to lose.**

---

## 🔒 Security

- Never commit `.env` (contains API keys)
- Whitelist your IP on Binance API
- Rotate API keys monthly
- Keep logs private
- Use read-only keys for testing

---

## 📋 Requirements

- **Node.js**: 18 LTS or higher
- **Windows**: PowerShell (or WSL)
- **Network**: Stable internet for Binance API
- **Binance**: Spot trading enabled (live mode only)

---

## 🛠️ Tech Stack

- **Runtime**: Node.js
- **APIs**: Binance REST + WebSocket
- **Database**: SQLite
- **Logging**: Winston
- **Validation**: Joi
- **HTTP**: Axios

---

## 💡 Use Cases

- 📊 Learn algorithmic trading (paper mode)
- 🤖 Automate DCA investments
- ⚡ Execute scalping strategies
- 🧪 Backtest trading ideas
- 🔔 Receive trade notifications

---

## 🚦 Status

✅ **Production Ready** | v1.0.0

All source code complete, documented, and ready to deploy.

---

## 📝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/improvement`)
3. Commit changes (`git commit -am 'Add feature'`)
4. Push to branch (`git push origin feature/improvement`)
5. Open a Pull Request

---

## 📄 License

MIT License — see LICENSE file

---

## 🤝 Support

- **Issues**: GitHub Issues
- **Documentation**: See `/docs` directory
- **Questions**: Check FAQ in ARCHITECTURE.md

---

## 🎓 Educational Resources

- [Binance API Docs](https://binance-docs.github.io/apidocs/)
- [Technical Analysis](https://www.investopedia.com/technical-analysis/)
- [Risk Management](https://www.investopedia.com/terms/r/riskmanagement.asp)
- [Cryptocurrency Trading](https://www.investopedia.com/articles/investing/021014/basics-trading-crypto-currencies.asp)

---

**CHIMERA: Where strategy meets execution.** 🐉

*Built by APEX Engineering Agent | Ready to trade* 🚀
