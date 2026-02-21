import axios from 'axios';
import config from '../config/index.js';
import { logError, logDebug } from '../logger/index.js';

/**
 * Telegram Notifications
 * Sends trade alerts, errors, and status updates with rate limiting
 */

const TELEGRAM_API_URL = 'https://api.telegram.org';
const MAX_MESSAGES_PER_MINUTE = 5;

export class TelegramNotifier {
  constructor() {
    this.botToken = config.telegramBotToken;
    this.chatId = config.telegramChatId;
    this.enabled = !!(this.botToken && this.chatId);
    this.messageQueue = [];
    this.lastMessageTime = 0;

    if (this.enabled) {
      logDebug('Telegram notifier initialized');
    }
  }

  /**
   * Sanitize error messages to remove sensitive data
   */
  sanitizeError(error) {
    if (!error) return 'Unknown error';
    
    let msg = error.message || String(error);
    
    // Remove API key patterns
    msg = msg.replace(/api[_-]?key[=:]*[A-Za-z0-9]{20,}/gi, 'API_KEY_REDACTED');
    msg = msg.replace(/secret[=:]*[A-Za-z0-9]{20,}/gi, 'SECRET_REDACTED');
    msg = msg.replace(/token[=:]*[A-Za-z0-9]{20,}/gi, 'TOKEN_REDACTED');
    
    // Truncate to 200 chars
    return msg.substring(0, 200);
  }

  /**
   * Rate-limited message send
   */
  async sendMessage(text) {
    if (!this.enabled) {
      return;
    }

    // Check rate limit
    const now = Date.now();
    this.messageQueue = this.messageQueue.filter(t => now - t < 60000); // 1 minute window

    if (this.messageQueue.length >= MAX_MESSAGES_PER_MINUTE) {
      logDebug('Telegram rate limit reached, queueing message');
      // Could queue for later, but for now just skip
      return;
    }

    try {
      const url = `${TELEGRAM_API_URL}/bot${this.botToken}/sendMessage`;
      const response = await axios.post(url, {
        chat_id: this.chatId,
        text,
        parse_mode: 'HTML',
      }, {
        timeout: 5000, // 5 second timeout
      });

      this.messageQueue.push(now);
      logDebug('Telegram message sent');
      return response.data;
    } catch (error) {
      const sanitized = this.sanitizeError(error);
      logError('Failed to send Telegram message', new Error(sanitized));
    }
  }

  /**
   * Notify on trade entry
   */
  async notifyTradeEntry(symbol, side, quantity, price, strategy) {
    const message = `🔔 <b>${strategy} ENTRY</b>\n\n` +
      `Symbol: ${symbol}\n` +
      `Side: ${side}\n` +
      `Quantity: ${quantity.toFixed(8)}\n` +
      `Price: $${price.toFixed(2)}\n\n` +
      `⏰ ${new Date().toLocaleString()}`;

    return this.sendMessage(message);
  }

  /**
   * Notify on trade exit
   */
  async notifyTradeExit(symbol, entryPrice, exitPrice, quantity, pnl, pnlPercent, strategy, reason) {
    const emoji = pnl >= 0 ? '✅' : '❌';
    const message = `${emoji} <b>${strategy} EXIT (${reason})</b>\n\n` +
      `Symbol: ${symbol}\n` +
      `Entry: $${entryPrice.toFixed(2)}\n` +
      `Exit: $${exitPrice.toFixed(2)}\n` +
      `Quantity: ${quantity.toFixed(8)}\n` +
      `PnL: $${pnl.toFixed(2)} (${pnlPercent > 0 ? '+' : ''}${pnlPercent.toFixed(2)}%)\n\n` +
      `⏰ ${new Date().toLocaleString()}`;

    return this.sendMessage(message);
  }

  /**
   * Notify on error
   */
  async notifyError(title, errorMsg) {
    const message = `⚠️ <b>ERROR: ${title}</b>\n\n` +
      `${errorMsg}\n\n` +
      `⏰ ${new Date().toLocaleString()}`;

    return this.sendMessage(message);
  }

  /**
   * Notify on circuit breaker
   */
  async notifyCircuitBreaker(reason, stats) {
    const message = `🛑 <b>CIRCUIT BREAKER TRIGGERED</b>\n\n` +
      `Reason: ${reason}\n` +
      `Daily Loss: ${stats.dailyLoss || 'N/A'}\n` +
      `Consecutive Losses: ${stats.consecutiveLosses || 'N/A'}\n` +
      `Status: Trading PAUSED\n\n` +
      `⏰ ${new Date().toLocaleString()}`;

    return this.sendMessage(message);
  }

  /**
   * Notify on mode change
   */
  async notifyModeChange(from, to) {
    const message = `🔄 <b>MODE CHANGED</b>\n\n` +
      `From: ${from.toUpperCase()}\n` +
      `To: ${to.toUpperCase()}\n\n` +
      `⚠️ <b>LIVE MODE ACTIVATED</b>` +
      `\n\n⏰ ${new Date().toLocaleString()}`;

    return this.sendMessage(message);
  }

  /**
   * Send daily stats
   */
  async sendDailyStats(stats) {
    const message = `📊 <b>DAILY STATS</b>\n\n` +
      `Trades: ${stats.totalTrades}\n` +
      `Wins: ${stats.winningTrades} | Losses: ${stats.losingTrades}\n` +
      `Win Rate: ${stats.winRate.toFixed(2)}%\n` +
      `Total PnL: $${stats.totalRealizedPnL.toFixed(2)}\n` +
      `Current Equity: $${stats.currentEquity.toFixed(2)}\n` +
      `Drawdown: ${stats.drawdown.toFixed(2)}%\n\n` +
      `⏰ ${new Date().toLocaleString()}`;

    return this.sendMessage(message);
  }

  /**
   * Send a test message
   */
  async sendTestMessage() {
    const message = `✅ <b>Binance Spot Bot Connected</b>\n\n` +
      `Mode: ${config.tradingMode.toUpperCase()}\n` +
      `Trading Symbols: ${config.symbols.join(', ')}\n` +
      `Status: Ready\n\n` +
      `⏰ ${new Date().toLocaleString()}`;

    return this.sendMessage(message);
  }
}

export default TelegramNotifier;
