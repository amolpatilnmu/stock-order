import request from 'supertest';
import { createApp } from '../src/app';
import { AppConfig } from '../src/config';
import { InMemoryOrderRepository } from '../src/repositories/orderRepository';

const config: AppConfig = {
  port: 3000,
  defaultStockPrice: 100,
  shareDecimalPlaces: 3,
  marketTimezone: 'America/New_York',
  marketOpen: '09:30',
  marketClose: '16:00',
};

function makeApp() {
  return createApp({ config, repository: new InMemoryOrderRepository() });
}

const validBody = {
  orderType: 'BUY',
  amount: 100,
  portfolio: {
    name: 'POC',
    holdings: [
      { symbol: 'AAPL', weight: 60 },
      { symbol: 'TSLA', weight: 40 },
    ],
  },
};

describe('Order API', () => {
  it('GET /health returns ok', async () => {
    const res = await request(makeApp()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('POST /api/orders creates an order and sets the response-time header', async () => {
    const res = await request(makeApp()).post('/api/orders').send(validBody);
    expect(res.status).toBe(201);
    expect(res.headers['x-response-time']).toMatch(/ms$/);
    expect(res.body.id).toBeDefined();
    expect(res.body.legs).toHaveLength(2);
    expect(res.body.allocatedAmount).toBe(100);
    expect(res.body.execution.executeAt).toBeDefined();
  });

  it('GET /api/orders returns historic orders', async () => {
    const app = makeApp();
    await request(app).post('/api/orders').send(validBody);
    await request(app).post('/api/orders').send(validBody);
    const res = await request(app).get('/api/orders');
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(res.body.orders).toHaveLength(2);
  });

  it('GET /api/orders/:id returns a single order', async () => {
    const app = makeApp();
    const created = await request(app).post('/api/orders').send(validBody);
    const res = await request(app).get(`/api/orders/${created.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.body.id);
  });

  it('GET /api/orders/:id returns 404 for unknown id', async () => {
    const res = await request(makeApp()).get('/api/orders/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects an invalid orderType with 400', async () => {
    const res = await request(makeApp())
      .post('/api/orders')
      .send({ ...validBody, orderType: 'HOLD' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'orderType' })]),
    );
  });

  it('rejects a non-positive amount with 400', async () => {
    const res = await request(makeApp())
      .post('/api/orders')
      .send({ ...validBody, amount: 0 });
    expect(res.status).toBe(400);
  });

  it('rejects weights that do not sum to 100 with 400', async () => {
    const res = await request(makeApp())
      .post('/api/orders')
      .send({
        ...validBody,
        portfolio: { holdings: [{ symbol: 'AAPL', weight: 60 }, { symbol: 'TSLA', weight: 30 }] },
      });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/sum to 100/);
  });

  it('returns 404 for unknown routes', async () => {
    const res = await request(makeApp()).get('/nope');
    expect(res.status).toBe(404);
  });
});
