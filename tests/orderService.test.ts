import { AppConfig } from '../src/config';
import { InMemoryOrderRepository } from '../src/repositories/orderRepository';
import { OrderService } from '../src/services/orderService';
import { NotFoundError } from '../src/utils/errors';
import { SplitOrderRequest } from '../src/domain/types';

const config: AppConfig = {
  port: 3000,
  defaultStockPrice: 100,
  shareDecimalPlaces: 3,
  marketTimezone: 'America/New_York',
  marketOpen: '09:30',
  marketClose: '16:00',
};

const request: SplitOrderRequest = {
  orderType: 'BUY',
  amount: 100,
  portfolio: { holdings: [{ symbol: 'AAPL', weight: 100 }] },
};

describe('OrderService', () => {
  let repo: InMemoryOrderRepository;
  let service: OrderService;

  beforeEach(() => {
    repo = new InMemoryOrderRepository();
    service = new OrderService(repo, config);
  });

  it('creates and persists an order with a generated id', () => {
    const order = service.createOrder(request);
    expect(order.id).toBeDefined();
    expect(order.orderType).toBe('BUY');
    expect(order.currency).toBe('USD');
    expect(repo.findById(order.id)).toEqual(order);
  });

  it('returns historic orders most-recent first', () => {
    const first = service.createOrder(request, new Date('2026-07-06T10:00:00Z'));
    const second = service.createOrder(request, new Date('2026-07-06T11:00:00Z'));
    const all = service.listOrders();
    expect(all.map((o) => o.id)).toEqual([second.id, first.id]);
  });

  it('throws NotFoundError for an unknown id', () => {
    expect(() => service.getOrder('missing')).toThrow(NotFoundError);
  });

  it('does not share state across repository instances (no persistence)', () => {
    service.createOrder(request);
    const freshService = new OrderService(new InMemoryOrderRepository(), config);
    expect(freshService.listOrders()).toHaveLength(0);
  });
});
