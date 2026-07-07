import { v4 as uuidv4 } from 'uuid';
import { AppConfig } from '../config';
import { resolveExecutionWindow } from '../domain/marketSchedule';
import { splitOrder } from '../domain/orderSplitter';
import { OrderRecord, SplitOrderRequest } from '../domain/types';
import { OrderRepository } from '../repositories/orderRepository';
import { NotFoundError } from '../utils/errors';

export class OrderService {
  constructor(
    private readonly repository: OrderRepository,
    private readonly config: AppConfig,
  ) {}

  createOrder(request: SplitOrderRequest, now: Date = new Date()): OrderRecord {
    const { legs, allocatedAmount, decimalPlaces } = splitOrder(request, this.config);
    const execution = resolveExecutionWindow(this.config, now);

    const record: OrderRecord = {
      id: uuidv4(),
      orderType: request.orderType,
      currency: 'USD',
      portfolioName: request.portfolio.name,
      requestedAmount: request.amount,
      allocatedAmount,
      decimalPlaces,
      legs,
      execution,
      createdAt: now.toISOString(),
    };

    return this.repository.save(record);
  }

  getOrder(id: string): OrderRecord {
    const order = this.repository.findById(id);
    if (!order) {
      throw new NotFoundError(`Order not found: ${id}`);
    }
    return order;
  }

  listOrders(): OrderRecord[] {
    return this.repository.findAll();
  }
}
