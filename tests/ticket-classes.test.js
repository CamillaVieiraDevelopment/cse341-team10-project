import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('Ticket Classes API', () => {
  test.each([
    ['monday', ['standard', 'premium']],
    ['tuesday', ['standard', 'premium']],
    ['wednesday', ['standard', 'premium']],
    ['thursday', ['standard', 'premium']],
    ['friday', ['standard', 'premium', 'first']],
    ['saturday', ['standard', 'premium', 'first']],
    ['sunday', ['standard', 'first']],
  ])('returns the correct availability for %s', async (day, availableClasses) => {
    const response = await request(app)
      .get(`/api/ticket-classes?day=${day}`);

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);

    for (const ticketClass of ['standard', 'premium', 'first']) {
      const result = response.body.find(
        (item) => item.class === ticketClass
      );

      expect(result).toBeDefined();
      expect(result.available).toBe(availableClasses.includes(ticketClass));
    }
  });

  test('accepts uppercase day values', async () => {
    const response = await request(app)
      .get('/api/ticket-classes?day=MONDAY');

    expect(response.status).toBe(200);

    const standard = response.body.find(
      (ticketClass) => ticketClass.class === 'standard'
    );

    expect(standard.available).toBe(true);
  });

  test.each([
    'funday',
    '',
  ])('rejects invalid day parameter: "%s"', async (day) => {
    const response = await request(app)
      .get(`/api/ticket-classes?day=${day}`);

    expect(response.status).toBe(400);
  });

  test('rejects repeated day query parameters', async () => {
    const response = await request(app)
      .get('/api/ticket-classes?day=monday&day=friday');

    expect(response.status).toBe(400);
  });
});