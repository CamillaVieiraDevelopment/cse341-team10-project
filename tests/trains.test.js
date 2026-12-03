
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';

describe('GET /api/trains', () => {
  test('returns a successful JSON response', async () => {
    const response = await request(app).get('/api/trains');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/json');
    expect(response.body).toHaveProperty('trains');
    expect(response.body.trains).toBeInstanceOf(Array);
    expect(response.body).toHaveProperty('pagination');
  });

  test('returns the trains from the starter data', async () => {
    const response = await request(app).get('/api/trains');

    expect(response.status).toBe(200);
    expect(response.body.trains).toHaveLength(4);
    expect(response.body.trains).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'series-e353',
          name: 'Series E353 Limited Express',
          powerSource: 'Electric'
        })
      ])
    );
  });

  test('returns a train added to the test database', async () => {
    await getDb().collection('trains').insertOne({
      id: 'test-express',
      name: 'Test Express',
      operator: 'Test Railway'
    });

    const response = await request(app).get('/api/trains');

    expect(response.status).toBe(200);
    expect(response.body.trains).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'test-express',
          name: 'Test Express'
        })
      ])
    );
  });

  test('returns pagination metadata', async () => {
    const response = await request(app).get('/api/trains?page=1&limit=2');

    expect(response.status).toBe(200);
    expect(response.body.trains).toHaveLength(2);
    expect(response.body.pagination).toEqual({
      currentPage: 1,
      pageSize: 2,
      totalItems: 4,
      totalPages: 2
    });
  });

  test('returns the correct second page', async () => {
    const firstPage = await request(app).get('/api/trains?page=1&limit=2');
    const secondPage = await request(app).get('/api/trains?page=2&limit=2');

    expect(secondPage.status).toBe(200);
    expect(secondPage.body.trains).toHaveLength(2);

    const firstPageIds = firstPage.body.trains.map((train) => train.id);
    const secondPageIds = secondPage.body.trains.map((train) => train.id);

    expect(firstPageIds).not.toEqual(secondPageIds);
  });

  test('rejects invalid pagination parameters', async () => {
    const invalidPage = await request(app).get('/api/trains?page=0');
    const invalidLimit = await request(app).get('/api/trains?limit=51');
    const invalidText = await request(app).get('/api/trains?page=abc');

    expect(invalidPage.status).toBe(400);
    expect(invalidLimit.status).toBe(400);
    expect(invalidText.status).toBe(400);
  });
});
