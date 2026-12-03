import express from 'express';
import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { getDb } from '../src/db/connect.js';
import { processBookingRequest } from '../src/controllers/bookings.js';

const buildBookingApp = () => {
  const app = express();

  app.use(express.urlencoded({ extended: true }));

  app.post(
    '/book',
    (req, res, next) => {
      req.user = {
        id: 'test-customer-1',
        name: 'Test Customer',
        email: 'customer@example.com',
        role: 'customer',
      };

      next();
    },
    processBookingRequest
  );

  return app;
};

const validPassengerFields = [
  'passengers%5B0%5D%5BfirstName%5D=Ashley',
  'passengers%5B0%5D%5BlastName%5D=Lujan',
  'passengers%5B0%5D%5Bemail%5D=ashley%40example.com',
  'passengers%5B0%5D%5Bphone%5D=600123456',
];

describe('Booking creation', () => {
  test('rejects a ticket class that is unavailable on the selected day', async () => {
    const app = buildBookingApp();

    const response = await request(app)
      .post('/book')
      .type('form')
      .send([
        'scheduleId=1',
        'ticketClass=first',
        'selectedDay=monday',
        ...validPassengerFields,
      ].join('&'));

    expect(response.status).toBe(400);
    expect(response.text).toContain(
      'The selected ticket class is not available on this day.'
    );

    const bookingCount = await getDb()
      .collection('bookings')
      .countDocuments();

    expect(bookingCount).toBe(0);
  });

  test('persists the booking owner and calculated prices', async () => {
    const app = buildBookingApp();

    const secondPassengerFields = [
      'passengers%5B1%5D%5BfirstName%5D=Caroline',
      'passengers%5B1%5D%5BlastName%5D=Guy',
      'passengers%5B1%5D%5Bemail%5D=caroline%40example.com',
      'passengers%5B1%5D%5Bphone%5D=600987654',
    ];

    const response = await request(app)
      .post('/book')
      .type('form')
      .send([
        'scheduleId=1',
        'ticketClass=standard',
        'selectedDay=monday',
        ...validPassengerFields,
        ...secondPassengerFields,
      ].join('&'));

    expect(response.status).toBe(302);
    expect(response.headers.location).toMatch(
      /^\/trips\/confirmation\/.+$/
    );

    const confirmationCode = response.headers.location.split('/').pop();

    const savedBooking = await getDb()
      .collection('bookings')
      .findOne({ id: confirmationCode });

    expect(savedBooking).not.toBeNull();
    expect(savedBooking.userId).toBe('test-customer-1');
    expect(savedBooking.ticketClass).toBe('standard');
    expect(savedBooking.selectedDay).toBe('monday');

    expect(savedBooking.pricePerTicket).toBe(14400);
    expect(savedBooking.totalPrice).toBe(28800);

    expect(savedBooking.passengers).toHaveLength(2);
  });
});