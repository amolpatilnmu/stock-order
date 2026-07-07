import { createApp } from './app';
import { config } from './config';

const app = createApp({ config });

const server = app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`Order-splitter API listening on http://localhost:${config.port}`);
  // eslint-disable-next-line no-console
  console.log(
    `Config: defaultStockPrice=$${config.defaultStockPrice}, ` +
      `shareDecimalPlaces=${config.shareDecimalPlaces}, ` +
      `market=${config.marketTimezone} ${config.marketOpen}-${config.marketClose}`,
  );
});

function shutdown(signal: string): void {
  // eslint-disable-next-line no-console
  console.log(`\nReceived ${signal}, shutting down...`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
