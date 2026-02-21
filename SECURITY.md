# SECURITY GUIDELINES — CHIMERA Trading Bot

**Important**: This document outlines security best practices for running CHIMERA safely.

---

## 🔐 API Key Security

### Generating API Keys

1. Go to https://www.binance.com/en/account/api-management
2. Click **"Create API Key"**
3. Name it (e.g., "CHIMERA_Bot_Readonly")
4. **Do NOT share the key or secret**
5. Copy both and save to a **secure location** (password manager, encrypted file)

### Permissions (Best Practice)

- ✅ **Enable**: Spot Trading Read
- ✅ **Enable**: Spot Trading Write
- ❌ **Disable**: Margin Trading
- ❌ **Disable**: Futures Trading
- ❌ **Disable**: IP Restrictions on Margin/Futures
- ❌ **Disable**: Withdraw

### IP Whitelist (Recommended)

1. Go to API key settings
2. Click **"IP Whitelist"**
3. Add your bot's IP address
4. **Enable restriction**: Your bot can only trade from this IP

### Never

- ❌ Share API keys with anyone
- ❌ Post keys in chat, email, or public repositories
- ❌ Use the same key across multiple bots
- ❌ Commit `.env` to version control
- ❌ Run bot with master account key (create sub-account)

---

## .env File Security

### Keep .env Private

```bash
# Good: .gitignore excludes .env
.gitignore includes: .env, .env.local, logs/, data/

# Always verify before committing
git status  # Should not show .env

# Never commit
git add .env          # ❌ DON'T DO THIS
```

### Create .env Safely

```powershell
# 1. Copy template
Copy-Item .env.example .env

# 2. Edit only .env (never commit)
notepad .env

# 3. Set permissions (Windows)
icacls .env /inheritance:r /grant:r "%USERNAME%:F"
```

### Secrets in .env

```env
# Required for live trading
BINANCE_API_KEY=your_actual_key_here
BINANCE_API_SECRET=your_actual_secret_here

# Optional: Telegram alerts
TELEGRAM_BOT_TOKEN=your_bot_token_here
TELEGRAM_CHAT_ID=your_chat_id_here

# Never version control these
# Never log these
# Never share these
```

---

## 🔄 API Key Rotation

### When to Rotate

- Every 3 months (best practice)
- If key suspected compromised
- After major incident
- When team member leaves

### How to Rotate Safely

1. **Create new API key** on Binance (save securely)
2. **Test new key** in paper mode first:
   ```bash
   BINANCE_API_KEY=new_key
   BINANCE_API_SECRET=new_secret
   TRADING_MODE=paper
   npm start
   ```
3. **Verify working** (check logs for successful connection)
4. **Switch to new key** in production .env
5. **Restart bot** with new credentials
6. **Monitor** first trades (verify execution)
7. **Delete old key** on Binance (in dashboard)

---

## 🚀 Deployment Security

### Before Go-Live

- [ ] API keys rotated (never used before)
- [ ] IP whitelist enabled on Binance
- [ ] Small initial capital (<$100 USDT)
- [ ] Paper mode tested 7+ days
- [ ] Logs reviewed (no secrets exposed)
- [ ] Backups in place (trades, database, config)
- [ ] Alerts configured (Telegram or email)
- [ ] Error handling tested (can recover from failure)

### Live Mode Security

```powershell
# Step 1: Use interactive confirmation
# Bot requires: CONFIRM_LIVE_TRADING prompt

# Step 2: Environment check
$env:TRADING_MODE          # Must be 'live'
$env:LIVE_MODE_CONFIRMED   # Must be 'true'
$env:BINANCE_API_KEY       # Must be set (but hidden in output)

# Step 3: Startup verification
npm start
# Watch logs for: "API key validation successful"
# If fails, bot exits (good!)
```

---

## 🛡️ Network Security

### Run on Secure Network

- ✅ Home WiFi with strong password
- ✅ Wired ethernet (more secure)
- ✅ VPN (if on public WiFi)
- ❌ Public WiFi (coffee shop, airport)
- ❌ Shared networks (campus, corporate)

### Firewall

- Restrict outbound HTTPS to Binance + Telegram only
- Use local firewall (Windows Defender, ufw)
- Monitor network traffic (optional)

---

## 💾 Database Security

### Protect data/trading.db

```powershell
# Set file permissions (Windows)
icacls "data/trading.db" /inheritance:r /grant:r "%USERNAME%:F"

# Backup regularly
Copy-Item "data/trading.db" "backup/trading.db.$(Get-Date -Format 'yyyy-MM-dd')"

# Encrypt backup (optional)
# Use BitLocker, VeraCrypt, or cloud encryption
```

### Logs Security

```powershell
# Logs may contain trade history (but not secrets)
# Keep private anyway
icacls "logs\" /inheritance:r /grant:r "%USERNAME%:F"

# Rotate old logs monthly
Get-ChildItem logs/*.log | Where-Object { $_.CreationTime -lt (Get-Date).AddMonths(-1) } | Remove-Item
```

---

## ⚠️ Operational Security

### Running the Bot

```bash
# Good: Dedicated user account
# Run as low-privilege user (not admin)

# Bad: Run as system/admin
# Bad: Run with sudo (Linux)

# Good: Dedicated machine / VPS
# Bad: Share machine with untrusted software
```

### Monitoring

```bash
# Check logs regularly
Get-Content logs/combined.log -Wait

# Monitor for errors
Get-Content logs/error.log

# Verify no unexpected trades
# Check Binance account regularly
```

### Incident Response

If API key **suspected compromised**:
1. **Immediately** delete key in Binance dashboard
2. **Stop** the bot (`Ctrl+C`)
3. **Create new key** and update .env
4. **Review** logs for unauthorized trades
5. **Restart** bot with new key
6. **Contact Binance** if unauthorized activity

---

## 🔍 Security Audit Checklist

### Before First Trade

- [ ] `.env` exists and is private
- [ ] `.env` NOT in version control (verify `.gitignore`)
- [ ] API key tested and working
- [ ] Paper mode runs 7+ days without issues
- [ ] Logs reviewed (no secrets exposed)
- [ ] Backups created (config, database)
- [ ] Telegram alerts working
- [ ] Circuit breaker limits reviewed

### Weekly

- [ ] Check logs for errors
- [ ] Monitor Binance for unauthorized activity
- [ ] Verify trades match expectations
- [ ] Backup database & logs

### Monthly

- [ ] Review trading history
- [ ] Check for unusual patterns
- [ ] Rotate API keys (optional, every 3 months)
- [ ] Update software (`npm update`)
- [ ] Review security logs

### Quarterly

- [ ] Rotate API keys
- [ ] Review access logs
- [ ] Test disaster recovery (restore from backup)
- [ ] Update Node.js and dependencies
- [ ] Audit file permissions

---

## 🚨 Security Incident Response

### If You Suspect Compromise

1. **Stop the bot immediately**
   ```bash
   Ctrl+C
   ```

2. **Delete compromised API key**
   - Go to Binance dashboard
   - Delete the API key
   - Verify it's deleted

3. **Check for unauthorized trades**
   - Review Binance trade history
   - Contact Binance support if found

4. **Create new API key**
   - Never reuse old key material
   - Add to new `.env`

5. **Restart bot**
   ```bash
   npm start
   ```

6. **Monitor closely**
   - Watch logs for errors
   - Verify trades are as expected

---

## 📚 Security Resources

- **Binance API Security**: https://binance-docs.github.io/apidocs/
- **OWASP Top 10**: https://owasp.org/www-project-top-ten/
- **Node.js Security**: https://nodejs.org/en/docs/guides/nodejs-security/

---

## ⚖️ Disclaimer

**You are responsible for securing your API keys and account.**

CHIMERA provides:
- ✅ Safe defaults (paper mode)
- ✅ Multi-layer confirmation (live mode)
- ✅ Risk management (circuit breaker, limits)
- ✅ Secure logging (no secrets exposed)

But it does **NOT**:
- ❌ Guarantee perfect security
- ❌ Prevent all attacks
- ❌ Recover lost funds
- ❌ Monitor your account 24/7

**You must**:
- Rotate API keys regularly
- Monitor logs and trades
- Keep software updated
- Respond quickly to incidents

---

**Questions?** Review this guide, check ARCHITECTURE.md, or open a GitHub issue.

**Stay safe. Trade smart.** 🐉

---

*Last Updated: 2026-02-21*  
*Security Level: Production*
