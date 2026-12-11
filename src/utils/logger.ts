import * as winston from 'winston';
import * as path from 'path';

// Configura winston
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({
      format: 'YYYY-MM-DD HH:mm:ss'
    }),
    winston.format.errors({ stack: true }),
    winston.format.printf(({ timestamp, level, message, ...meta }) => {
      const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
      return `${timestamp} [${level}] ${message} ${metaStr}`;
    })
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

// Se in ambiente di produzione, aggiungi file transport
if (process.env.NODE_ENV === 'production') {
  const dataDir = process.env.DATA_DIR || '/data';
  const logDir = path.join(dataDir, 'logs');
  
  logger.add(new winston.transports.File({
    dirname: logDir,
    filename: 'famulus.log',
    maxsize: 10 * 1024 * 1024, // 10MB
    maxFiles: 5,
    tailable: true
  }));
}

// Aggiungi alias per metodi comuni
(logger as any).warning = logger.warn;
(logger as any).warn = logger.warn;
(logger as any).error = logger.error;
(logger as any).info = logger.info;
(logger as any).debug = logger.debug;

export { logger };