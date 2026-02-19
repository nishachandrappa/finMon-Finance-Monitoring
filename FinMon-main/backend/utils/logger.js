const { createLogger, format, transports } = require('winston');
const { combine, timestamp, printf, colorize, json } = format;

// Custom format for console output
const consoleFormat = printf(({ level, message, timestamp, ...meta }) => {
    let log = `${timestamp} [${level}]: ${message}`;
    
    // If there's additional metadata, include it
    if (Object.keys(meta).length > 0) {
        log += ` \n${JSON.stringify(meta, null, 2)}`;
    }
    
    return log;
});

// Create the logger instance
const logger = createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: combine(
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        format.errors({ stack: true }),
        format.splat(),
        format.json()
    ),
    defaultMeta: { service: 'finmon-backend' },
    transports: [
        // Write all logs with level 'error' and below to 'error.log'
        new transports.File({ 
            filename: 'logs/error.log', 
            level: 'error',
            format: combine(
                timestamp(),
                json()
            )
        }),
        // Write all logs with level 'info' and below to 'combined.log'
        new transports.File({ 
            filename: 'logs/combined.log',
            format: combine(
                timestamp(),
                json()
            )
        })
    ],
    exceptionHandlers: [
        new transports.File({ 
            filename: 'logs/exceptions.log',
            format: combine(
                timestamp(),
                json()
            )
        })
    ]
});

// If we're not in production, log to the console as well
if (process.env.NODE_ENV !== 'production') {
    logger.add(new transports.Console({
        format: combine(
            colorize(),
            timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
            consoleFormat
        )
    }));
}

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error);
    // In production, you might want to exit the process here
    // process.exit(1);
});

module.exports = { logger };
