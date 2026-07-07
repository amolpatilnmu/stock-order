import { NextFunction, Request, Response } from 'express';
import { OrderService } from '../services/orderService';
import { splitOrderSchema } from '../validation/schemas';

export class OrderController {
  constructor(private readonly service: OrderService) {}

  createOrder = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const input = splitOrderSchema.parse(req.body);
      const order = this.service.createOrder(input);
      res.status(201).json(order);
    } catch (err) {
      next(err);
    }
  };

  listOrders = (_req: Request, res: Response, next: NextFunction): void => {
    try {
      const orders = this.service.listOrders();
      res.status(200).json({ count: orders.length, orders });
    } catch (err) {
      next(err);
    }
  };

  getOrder = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const order = this.service.getOrder(req.params.id);
      res.status(200).json(order);
    } catch (err) {
      next(err);
    }
  };
}
