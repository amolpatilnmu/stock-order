import { Router } from 'express';
import { OrderController } from '../controllers/orderController';

export function createOrderRouter(controller: OrderController): Router {
  const router = Router();

  // Create (split) an order and persist it.
  router.post('/', controller.createOrder);
  // Historic orders.
  router.get('/', controller.listOrders);
  // A single historic order.
  router.get('/:id', controller.getOrder);

  return router;
}
