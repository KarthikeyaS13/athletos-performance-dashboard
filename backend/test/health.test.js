import request from 'supertest';
import { expect, it } from 'vitest';
import app from '../app.js';

it('reports a healthy database', async () => {
  const res = await request(app).get('/health');
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: 'ok', database: 'connected' });
});
