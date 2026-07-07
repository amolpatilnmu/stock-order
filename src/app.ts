import express, { Application, Request, Response } from 'express';
import { AppConfig } from './config';
import { OrderController } from './controllers/orderController';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { responseTime } from './middleware/responseTime';
import { InMemoryOrderRepository, OrderRepository } from './repositories/orderRepository';
import { createOrderRouter } from './routes/orderRoutes';
import { OrderService } from './services/orderService';

export interface AppDependencies {
  config: AppConfig;
  repository?: OrderRepository;
}

export function createApp({ config, repository }: AppDependencies): Application {
  const app = express();

  app.use(express.json({ limit: '1mb' }));
  app.use(responseTime);

  const repo = repository ?? new InMemoryOrderRepository();
  const service = new OrderService(repo, config);
  const controller = new OrderController(service);

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
  });

  app.use('/api/orders', createOrderRouter(controller));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
