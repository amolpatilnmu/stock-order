import { OrderRecord } from '../domain/types';

/**
 * In-memory order store. Per the spec, data must NOT survive an application
 * restart, so nothing is persisted to disk. This interface leaves room to swap
 * in a durable implementation (Postgres, DynamoDB, ...) without touching the
 * service layer.
 */
export interface OrderRepository {
  save(order: OrderRecord): OrderRecord;
  findById(id: string): OrderRecord | undefined;
  findAll(): OrderRecord[];
  clear(): void;
}

export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, OrderRecord>();

  save(order: OrderRecord): OrderRecord {
    this.orders.set(order.id, order);
    return order;
  }

  findById(id: string): OrderRecord | undefined {
    return this.orders.get(id);
  }

  findAll(): OrderRecord[] {
    // Most recent first.
    return Array.from(this.orders.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
  }

  clear(): void {
    this.orders.clear();
  }
}
