// Development-only logging utility
import { dev } from '$app/environment';

interface LogLevel {
	log: (...args: any[]) => void;
	warn: (...args: any[]) => void;
	error: (...args: any[]) => void;
	debug: (...args: any[]) => void;
}

// Create a logger that only works in development
const createLogger = (): LogLevel => {
	const noop = () => {};
	
	if (dev) {
		// Development: use regular console methods
		return {
			log: console.log.bind(console),
			warn: console.warn.bind(console),
			error: console.error.bind(console),
			debug: console.debug.bind(console)
		};
	} else {
		// Production: only allow errors, suppress everything else
		return {
			log: noop,
			warn: noop,
			error: console.error.bind(console), // Keep errors in production for debugging
			debug: noop
		};
	}
};

// Export the logger instance
export const logger = createLogger();

// Convenience functions with prefixes
export const debugLog = {
	streaming: (...args: any[]) => logger.debug('🌊 [Streaming]', ...args),
	api: (...args: any[]) => logger.debug('📡 [API]', ...args),
	generation: (...args: any[]) => logger.debug('🎯 [Generation]', ...args),
	ui: (...args: any[]) => logger.debug('🎨 [UI]', ...args),
	error: (...args: any[]) => logger.error('❌ [Error]', ...args),
	success: (...args: any[]) => logger.log('✅ [Success]', ...args)
};