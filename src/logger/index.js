import winston from 'winston';
import path from 'path';
import config from '../config/index.js';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Winston format for structured JSON logging
const jsonFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Readable format for console
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, meta }) => {
    const metaStr = meta ? ` ${JSON.stringify(meta)}` : '';
    return `${timestamp} [${level}] ${message}${metaStr}`;
  })
);

const logger = winston.createLogger({
  level: config.logLevel,
  format: jsonFormat,
  defaultMeta: { service: 'binance-bot' },
  transports: [
    // Console (human-readable)
    new winston.transports.Console({
      format: consoleFormat,
    }),
    // File: all logs (JSON)
    new winston.transports.File({
      filename: path.join(config.logDir, 'combined.log'),
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
    }),
    // File: errors only
    new winston.transports.File({
      filename: path.join(config.logDir, 'error.log'),
      level: 'error',
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
    }),
  ],
});

// Export convenience methods
export const logTrade = (action, symbol, side, size, price, pnl = null, meta = {}) => {
  const msg = `[TRADE] ${action} ${symbol} ${side} ${size} @ ${price}`;
  const fullMeta = { symbol, side, size, price, pnl, ...meta };
  logger.info(msg, { meta: fullMeta });
};

export const logError = (msg, error = null, meta = {}) => {
  logger.error(msg, { meta: { error: error?.message, stack: error?.stack, ...meta } });
};

export const logWarn = (msg, meta = {}) => {
  logger.warn(msg, { meta });
};

export const logInfo = (msg, meta = {}) => {
  logger.info(msg, { meta });
};

export const logDebug = (msg, meta = {}) => {
  logger.debug(msg, { meta });
};

export default logger;
