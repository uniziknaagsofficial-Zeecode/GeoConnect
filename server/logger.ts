export interface Logger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string, error?: unknown): void;
}

function stamp(level: string, message: string): string {
  return `${new Date().toISOString()} ${level.padEnd(5)} ${message}`;
}

export const consoleLogger: Logger = {
  info: (message) => console.log(stamp('INFO', message)),
  warn: (message) => console.warn(stamp('WARN', message)),
  error: (message, error) => {
    console.error(stamp('ERROR', message));
    if (error !== undefined) console.error(error);
  },
};

export const silentLogger: Logger = {
  info: () => {},
  warn: () => {},
  error: () => {},
};
