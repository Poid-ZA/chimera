import axios from 'axios';
import config from '../config/index.js';
import { logError, logDebug } from '../logger/index.js';

/**
 * Telegram Notifications
 * Sends trade alerts, errors, and status updates
 */

const TELEGRAM_API_URL = 'https://api.telegram.org';

export class TelegramNotifier {
  constructor() {
    this.botToken = config.telegramBotToken;
    this.chatId = config.telegramChatId;
    this.enabled = !!(this.botToken && this.chatId);

    if (this.enabled) {
      logDebug('Telegram notifier initialized');
    }
  }

  /**
   * Send a message
   */
  async sendMessage(text) {
    if (!this.enabled) {
      return;
    }

    try {
      const url = `${TELEGRAM_API_URL}/bot${this.botToken}/sendMessage`;
      const response = await axios.post(url, {
        chat_id: this.chatId,
        text,
        parse_mode: 'HTML',
      });

      logDebug('Telegram message sent');
      return response.data;
    } catch (error) {
      logError('Failed to send Telegram message', error);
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
