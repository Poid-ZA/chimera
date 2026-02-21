import dotenv from 'dotenv';
import Joi from 'joi';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env
dotenv.config();

// Define config schema
const schema = Joi.object({
  // Trading mode
  tradingMode: Joi.string().valid('paper', 'live').default('paper'),
  liveModeConfirmed: Joi.boolean().default(false),

  // API Keys
  binanceApiKey: Joi.string().allow('').default(''),
  binanceApiSecret: Joi.string().allow('').default(''),

  // Telegram
  telegramBotToken: Joi.string().allow('').default(''),
  telegramChatId: Joi.string().allow('').default(''),

  // Symbols
  tradingSymbols: Joi.string().default('BTCUSDT,ETHUSDT'),

  // DCA Strategy
  dcaIntervalHours: Joi.number().min(1).default(6),
  dcaRsiDipThreshold: Joi.number().min(0).max(100).default(30),
  dcaPriceDipThreshold: Joi.number().min(0).default(5),
  dcaTrancheSizePercent: Joi.number().min(0.1).max(100).default(2),
  dcaMaxTranches: Joi.number().min(1).default(4),
  dcaExitThresholdPercent: Joi.number().min(0.1).default(2),

  // Scalping Strategy
  scalpTrendEmaPeriod: Joi.number().min(5).default(200),
  scalpRsiOversold: Joi.number().min(0).max(100).default(30),
  scalpTakeProfitPercent: Joi.number().min(0.01).default(0.8),
  scalpStopLossPercent: Joi.number().min(0.01).default(0.5),
  scalpTrailingStopActivatePercent: Joi.number().min(0.01).default(0.5),
  scalpTrailingStopTrailPercent: Joi.number().min(0.01).default(0.3),
  scalpCooldownAfterLossMin: Joi.number().min(1).default(10),
  scalpMaxTradesPerHour: Joi.number().min(1).default(8),
  scalpNoReentryCandiles: Joi.number().min(0).default(3),

  // Risk Management
  riskPerTradePercent: Joi.number().min(0.01).max(100).default(0.5),
  riskMaxOpenPositions: Joi.number().min(1).default(5),
  riskDailyMaxLossPercent: Joi.number().min(0.1).default(3),
  riskMaxConsecutiveLosses: Joi.number().min(1).default(3),
  riskCooldownAfterStreaksMin: Joi.number().min(1).default(30),
  riskMaxOrdersPerMinute: Joi.number().min(1).default(10),

  // Paper Mode
  paperMakerFeePercent: Joi.number().min(0).default(0.1),
  paperTakerFeePercent: Joi.number().min(0).default(0.1),
  paperSlippageBps: Joi.number().min(0).default(5),
  paperStartingBalance: Joi.number().min(1).default(1000),

  // Logging & Storage
  logLevel: Joi.string().valid('debug', 'info', 'warn', 'error').default('info'),
  dbPath: Joi.string().default('./data/trading.db'),
  logDir: Joi.string().default('./logs'),
  keepHistoryDays: Joi.number().min(1).default(30),

  // Binance API
  binanceApiUrl: Joi.string().default('https://api.binance.com'),
  binanceWsUrl: Joi.string().default('wss://stream.binance.com:9443'),
  candleFetchIntervalSec: Joi.number().min(1).default(5),
  maxRetries: Joi.number().min(0).default(3),
  retryBackoffMs: Joi.number().min(100).default(1000),
  requestTimeoutMs: Joi.number().min(1000).default(10000),
  apiKeyValidationTimeoutMs: Joi.number().min(1000).default(5000),

  // Indicators
  indicatorRsiPeriod: Joi.number().min(2).default(14),
  indicatorEmaFastPeriod: Joi.number().min(2).default(50),
  indicatorEmaTrendPeriod: Joi.number().min(2).default(200),

  // Advanced
  dryRun: Joi.boolean().default(false),
  telegramStatsIntervalMin: Joi.number().min(0).default(60),
  pauseTrading: Joi.boolean().default(false),
});

// Map env to config keys
const rawConfig = {
  tradingMode: process.env.TRADING_MODE,
  liveModeConfirmed: process.env.LIVE_MODE_CONFIRMED === 'true',
  binanceApiKey: process.env.BINANCE_API_KEY,
  binanceApiSecret: process.env.BINANCE_API_SECRET,
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
  telegramChatId: process.env.TELEGRAM_CHAT_ID,
  tradingSymbols: process.env.TRADING_SYMBOLS,
  dcaIntervalHours: parseInt(process.env.DCA_INTERVAL_HOURS, 10),
  dcaRsiDipThreshold: parseInt(process.env.DCA_RSI_DIP_THRESHOLD, 10),
  dcaPriceDipThreshold: parseInt(process.env.DCA_PRICE_DIP_THRESHOLD, 10),
  dcaTrancheSizePercent: parseFloat(process.env.DCA_TRANCHE_SIZE_PERCENT),
  dcaMaxTranches: parseInt(process.env.DCA_MAX_TRANCHES, 10),
  dcaExitThresholdPercent: parseFloat(process.env.DCA_EXIT_THRESHOLD_PERCENT),
  scalpTrendEmaPeriod: parseInt(process.env.SCALP_TREND_EMA_PERIOD, 10),
  scalpRsiOversold: parseInt(process.env.SCALP_RSI_OVERSOLD, 10),
  scalpTakeProfitPercent: parseFloat(process.env.SCALP_TAKE_PROFIT_PERCENT),
  scalpStopLossPercent: parseFloat(process.env.SCALP_STOP_LOSS_PERCENT),
  scalpTrailingStopActivatePercent: parseFloat(process.env.SCALP_TRAILING_STOP_ACTIVATE_PERCENT),
  scalpTrailingStopTrailPercent: parseFloat(process.env.SCALP_TRAILING_STOP_TRAIL_PERCENT),
  scalpCooldownAfterLossMin: parseInt(process.env.SCALP_COOLDOWN_AFTER_LOSS_MIN, 10),
  scalpMaxTradesPerHour: parseInt(process.env.SCALP_MAX_TRADES_PER_HOUR, 10),
  scalpNoReentryCandiles: parseInt(process.env.SCALP_NO_REENTRY_CANDLES, 10),
  riskPerTradePercent: parseFloat(process.env.RISK_PER_TRADE_PERCENT),
  riskMaxOpenPositions: parseInt(process.env.RISK_MAX_OPEN_POSITIONS, 10),
  riskDailyMaxLossPercent: parseFloat(process.env.RISK_DAILY_MAX_LOSS_PERCENT),
  riskMaxConsecutiveLosses: parseInt(process.env.RISK_MAX_CONSECUTIVE_LOSSES, 10),
  riskCooldownAfterStreaksMin: parseInt(process.env.RISK_COOLDOWN_AFTER_STREAKS_MIN, 10),
  riskMaxOrdersPerMinute: parseInt(process.env.RISK_MAX_ORDERS_PER_MINUTE, 10),
  paperMakerFeePercent: parseFloat(process.env.PAPER_MAKER_FEE_PERCENT),
  paperTakerFeePercent: parseFloat(process.env.PAPER_TAKER_FEE_PERCENT),
  paperSlippageBps: parseInt(process.env.PAPER_SLIPPAGE_BPS, 10),
  paperStartingBalance: parseFloat(process.env.PAPER_STARTING_BALANCE),
  logLevel: process.env.LOG_LEVEL,
  dbPath: process.env.DB_PATH,
  logDir: process.env.LOG_DIR,
  keepHistoryDays: parseInt(process.env.KEEP_HISTORY_DAYS, 10),
  binanceApiUrl: process.env.BINANCE_API_URL,
  binanceWsUrl: process.env.BINANCE_WS_URL,
  candleFetchIntervalSec: parseInt(process.env.CANDLE_FETCH_INTERVAL_SEC, 10),
  maxRetries: parseInt(process.env.MAX_RETRIES, 10),
  retryBackoffMs: parseInt(process.env.RETRY_BACKOFF_MS, 10),
  requestTimeoutMs: parseInt(process.env.REQUEST_TIMEOUT_MS, 10) || 10000,
  apiKeyValidationTimeoutMs: parseInt(process.env.API_KEY_VALIDATION_TIMEOUT_MS, 10) || 5000,
  indicatorRsiPeriod: parseInt(process.env.INDICATOR_RSI_PERIOD, 10),
  indicatorEmaFastPeriod: parseInt(process.env.INDICATOR_EMA_FAST_PERIOD, 10),
  indicatorEmaTrendPeriod: parseInt(process.env.INDICATOR_EMA_TREND_PERIOD, 10),
  dryRun: process.env.DRY_RUN === 'true',
  telegramStatsIntervalMin: parseInt(process.env.TELEGRAM_STATS_INTERVAL_MIN, 10),
  pauseTrading: process.env.PAUSE_TRADING === 'true',
};

// Remove undefined values so Joi can apply defaults
const cleanConfig = Object.fromEntries(
  Object.entries(rawConfig).filter(([, v]) => v !== undefined)
);

// Validate
const { error, value: config } = schema.validate(cleanConfig, { abortEarly: false });

if (error) {
  console.error('Configuration validation failed:');
  error.details.forEach((detail) => {
    console.error(`  ${detail.path.join('.')}: ${detail.message}`);
  });
  process.exit(1);
}

// Post-validation logic
if (config.tradingMode === 'live') {
  if (!config.binanceApiKey || !config.binanceApiSecret) {
    console.error('ERROR: Live mode requires BINANCE_API_KEY and BINANCE_API_SECRET in .env');
    process.exit(1);
  }
  if (!config.liveModeConfirmed) {
    console.error('ERROR: Live mode requires LIVE_MODE_CONFIRMED=true in .env');
    process.exit(1);
  }
}

// Parse trading symbols
config.symbols = config.tradingSymbols.split(',').map((s) => s.trim());

// Ensure directories exist
[config.logDir].forEach((dir) => {
  const fullPath = path.resolve(dir);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }
});

export default config;
