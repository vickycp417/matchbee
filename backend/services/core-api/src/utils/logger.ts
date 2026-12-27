/**
 * Logger Utility
 * Provides structured logging for the Core API service
 */

export interface LogContext {
  [key: string]: any;
}

class Logger {
  private serviceName: string;

  constructor(serviceName: string) {
    this.serviceName = serviceName;
  }

  private formatMessage(level: string, message: string, context?: LogContext): string {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` ${JSON.stringify(context)}` : '';
    return `[${timestamp}] [${level}] [${this.serviceName}] ${message}${contextStr}`;
  }

  debug(message: string, context?: LogContext): void {
    console.debug(this.formatMessage('DEBUG', message, context));
  }

  info(message: string, context?: LogContext): void {
    console.log(this.formatMessage('INFO', message, context));
  }

  warn(message: string, errorOrContext?: Error | string | LogContext, context?: LogContext): void {
    let error: any;
    let finalContext = context;

    if (errorOrContext && typeof errorOrContext === 'object' && !(errorOrContext instanceof Error)) {
      finalContext = errorOrContext as LogContext;
    } else {
      error = errorOrContext;
    }

    const errorMsg = error instanceof Error ? error.message : error;
    console.warn(this.formatMessage('WARN', message, { ...finalContext, error: errorMsg }));
  }

  error(message: string, errorOrContext?: Error | string | LogContext, context?: LogContext): void {
    let error: any;
    let finalContext = context;

    if (errorOrContext && typeof errorOrContext === 'object' && !(errorOrContext instanceof Error)) {
      finalContext = errorOrContext as LogContext;
    } else {
      error = errorOrContext;
    }

    const errorMsg = error instanceof Error ? error.message : error;
    console.error(this.formatMessage('ERROR', message, { ...finalContext, error: errorMsg }));
  }
}

export default Logger;
