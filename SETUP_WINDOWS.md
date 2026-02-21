# Windows PowerShell Setup Guide

## Prerequisites

- Windows 10 / Windows 11
- Administrator access (for Node.js installation)
- Internet connection

---

## Step 1: Install Node.js LTS

### Option A: Direct Download

1. Visit https://nodejs.org/
2. Download **LTS version** (18.x or 20.x)
3. Run installer (.msi)
4. Accept defaults, click through

### Option B: PowerShell (Recommended)

```powershell
# Using Chocolatey (https://chocolatey.org/)
choco install nodejs-lts -y

# Verify installation
node --version
npm --version
```

### Option C: Windows Package Manager

```powershell
winget install OpenJS.NodeJS.LTS
```

---

## Step 2: Clone / Extract Bot

```powershell
# Navigate to desired directory
cd $env:USERPROFILE\Desktop

# Clone (if using Git)
git clone https://github.com/your-repo/binance-spot-trading-bot.git
cd binance-spot-trading-bot

# Or extract if downloaded as ZIP
```

---

## Step 3: Install Dependencies

```powershell
# Install Node dependencies
npm install

# This should output:
# added 150+ packages in 30s
```

---

## Step 4: Configure `.env`

### For Paper Mode (Default, Testing)

```powershell
# Copy example config
Copy-Item .env.example .env

# Open with Notepad
notepad .env

# Minimal config (rest use defaults):
# TRADING_MODE=paper
# TRADING_SYMBOLS=BTCUSDT,ETHUSDT
# TELEGRAM_BOT_TOKEN=          (optional)
# TELEGRAM_CHAT_ID=            (optional)
```

### For Live Mode (Real Trading)

```powershell
# 1. Get Binance API keys:
#    - Visit: https://www.binance.com/en/account/api-management
#    - Click: Create API Key
#    - Name it (e.g., "TradingBot")
#    - Save both key and secret somewhere safe

# 2. Open .env
notepad .env

# 3. Fill in:
# TRADING_MODE=live
# BINANCE_API_KEY=your_key_here
# BINANCE_API_SECRET=your_secret_here
# LIVE_MODE_CONFIRMED=true
# TRADING_SYMBOLS=BTCUSDT,ETHUSDT

# 4. Set Telegram (recommended for alerts):
# TELEGRAM_BOT_TOKEN=your_token
# TELEGRAM_CHAT_ID=your_chat_id
```

---

## Step 5: Run (Paper Mode)

```powershell
# Start the bot
npm start

# Expected output:
# ═══════════════════════════════════════════════════
#   Binance Spot Trading Bot
#   Mode: PAPER
#   Symbols: BTCUSDT, ETHUSDT
# ═══════════════════════════════════════════════════
#
# [INFO] Bot started successfully
# [INFO] Exchange initialized (paper mode - no real credentials)
# [INFO] Trading engine ready
```

---

## Step 6: Run (Live Mode - Advanced)

```powershell
# Ensure .env is configured (see Step 4)

# Start
npm start

# You'll see a prompt:
# ⚠️  LIVE MODE DETECTED ⚠️
# This will trade with REAL MONEY on Binance.
#
# Type CONFIRM_LIVE_TRADING to enable live mode:

# Type exactly: CONFIRM_LIVE_TRADING
# Then press Enter

# Bot starts with real trading enabled
```

---

## Step 7: Monitor

### View Logs in Real-Time

```powershell
# Open a new PowerShell window and run:
Get-Content .\logs\combined.log -Wait

# Or use Windows notepad for easier viewing:
notepad .\logs\combined.log
```

### Check Stats

Bot logs equity every minute to console:
```
[DATE TIME] Equity: $1,234.56, Positions: 2
```

### Telegram Alerts

If configured, receive notifications on every trade, error, and alert.

---

## Troubleshooting

### npm: command not found

```powershell
# Verify Node.js installation
node --version

# If not found, close/reopen PowerShell
# Then verify again
```

### Port already in use

This bot doesn't use ports locally, but if you see "address already in use":

```powershell
# Bot doesn't bind ports; likely another process
# Try restarting your machine or check Task Manager
```

### Cannot find module

```powershell
# Reinstall dependencies
rm -Recurse node_modules
npm install
```

### No API response (live mode)

```powershell
# Check internet connectivity
Test-NetConnection api.binance.com -Port 443

# Verify API keys in .env
# Check Binance API status: https://status.binance.com/
```

### Telegram not working

```powershell
# Test bot token and chat ID manually:
$token = "YOUR_TOKEN"
$chatId = "YOUR_CHAT_ID"

Invoke-WebRequest -Uri "https://api.telegram.org/bot$token/sendMessage" `
  -Method Post `
  -Body @{ chat_id=$chatId; text="Test" } | ConvertFrom-Json
```

---

## Daily Startup Routine

```powershell
# Open PowerShell
# Navigate to bot directory
cd path\to\binance-spot-trading-bot

# Check for updates
git pull

# Reinstall (if package.json changed)
npm install

# Start
npm start

# Monitor logs in another window
Get-Content .\logs\combined.log -Wait
```

---

## Updating the Bot

```powershell
# Stop the bot (Ctrl+C in PowerShell)

# Pull latest code
git pull

# Reinstall dependencies
npm install

# Restart
npm start
```

---

## Backup Your Config & Logs

```powershell
# Backup .env (keep safe!)
Copy-Item .env $env:USERPROFILE\Desktop\trading-bot-backup-$(Get-Date -Format 'yyyy-MM-dd').env

# Backup logs
Copy-Item logs $env:USERPROFILE\Desktop\logs-backup-$(Get-Date -Format 'yyyy-MM-dd') -Recurse

# Backup database
Copy-Item data\trading.db $env:USERPROFILE\Desktop\trading-db-$(Get-Date -Format 'yyyy-MM-dd').db
```

---

## Advanced: Run as Scheduled Task

To run the bot automatically on startup:

```powershell
# Open Task Scheduler
taskschd.msc

# Create Basic Task:
# Name: Binance Spot Bot
# Trigger: At startup
# Action: Start program
#   Program: powershell.exe
#   Args: -NoExit -Command "cd C:\path\to\bot; npm start"

# Run with highest privileges if needed
```

---

## Performance Tips

1. **Reduce polling interval** (if CPU usage high):
   ```env
   CANDLE_FETCH_INTERVAL_SEC=10
   ```

2. **Reduce symbols** (if you don't need all):
   ```env
   TRADING_SYMBOLS=BTCUSDT
   ```

3. **Use SSD** (for SQLite database performance)

4. **Close other apps** while trading (minimal latency)

---

## Disaster Recovery

If the bot crashes:

```powershell
# 1. Check error log
notepad .\logs\error.log

# 2. Restart
npm start

# 3. If database corrupted:
rm data\trading.db
npm start  # Creates new DB

# 4. Restore from backup if needed
Copy-Item $env:USERPROFILE\Desktop\trading-db-*.db data\trading.db
```

---

## Support Commands

```powershell
# View all npm scripts
npm run

# Run tests
npm run test:unit

# Run paper mode integration test
npm run test:paper

# Run backtest
npm run backtest

# Format code
npm run format

# Lint code
npm run lint
```

---

## Security Best Practices

1. **Never share .env file** (contains API keys)
2. **Whitelist your IP** on Binance API key settings
3. **Use Read-only API keys** for testing
4. **Use Full permissions** only for live trading
5. **Rotate API keys monthly** (generate new, disable old)
6. **Keep logs private** (contains trade history)

---

You're ready to trade! 🚀

**Start with paper mode first** → Test 24 hours → **Then go live with small capital**.
