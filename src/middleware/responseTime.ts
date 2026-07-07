import { NextFunction, Request, Response } from 'express';

/**
 * Measures request handling time with high-resolution timers, exposes it as an
 * `X-Response-Time` header and logs it to the console in milliseconds — as
 * required by the "instrument the response times in milliseconds" requirement.
 *
 * The header is attached in `writeHead` (fired just before headers are flushed)
 * so it is always sent, while the console log uses the final `finish` timing.
 */
export function responseTime(req: Request, res: Response, next: NextFunction): void {
  const start = process.hrtime.bigint();
  const elapsedMs = (): number => Number(process.hrtime.bigint() - start) / 1_000_000;

  const originalWriteHead = res.writeHead.bind(res);
  res.writeHead = ((...args: Parameters<Response['writeHead']>) => {
    if (!res.headersSent) {
      res.setHeader('X-Response-Time', `${elapsedMs().toFixed(2)}ms`);
    }
    return originalWriteHead(...args);
  }) as Response['writeHead'];

  res.on('finish', () => {
    // eslint-disable-next-line no-console
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} - ${elapsedMs().toFixed(2)} ms`);
  });

  next();
}
