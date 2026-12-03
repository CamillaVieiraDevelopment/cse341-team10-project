
import { beforeEach, describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

import Role from '../src/models/schemas/roles.js';
import Booking from '../src/models/schemas/bookings.js';

import { createUser } from '../src/models/users.js';
import { seedRoles } from '../src/db/seed-roles.js';

const PASSWORD = 'TestPassword123';

const passenger = {
    firstName: 'Jane',
    lastName: 'Smith',
    email: 'jane.smith@example.com',
    phone: '+1 555-0100',
};

let customerRole;

beforeEach(async () => {
    await seedRoles();
    customerRole = await Role.findOne({ name: 'customer' });
});

async function createCustomer(username, email) {
    return createUser({
        name: username,
        username,
        email,
        password: PASSWORD,
        role: customerRole._id,
    });
}

async function loginAs(email) {
    const agent = request.agent(app);

    const response = await agent
        .post('/login')
        .send({ email, password: PASSWORD });

    expect(response.status).toBe(302);

    return agent;
}

async function createTestBooking(userId, id) {
    return Booking.create({
        id,
        userId: userId.toString(),
        scheduleId: 1,
        tripId: 'alpine-panorama',
        ticketClass: 'standard',
        selectedDay: 'monday',
        passengers: [passenger],
    });
}

describe('GET /api/bookings/mine', () => {
    test('rejects requests from unauthenticated users', async () => {
        const response = await request(app)
            .get('/api/bookings/mine');

        expect(response.status).toBe(401);
        expect(response.body.message).toBe(
            'Authentication required.'
        );
    });

    test('returns only the authenticated user bookings', async () => {
        const userA = await createCustomer(
            'customer_a',
            'customer.a@example.com'
        );

        const userB = await createCustomer(
            'customer_b',
            'customer.b@example.com'
        );

        await createTestBooking(userA._id, 'BOOKING-A');
        await createTestBooking(userB._id, 'BOOKING-B');

        const agentA = await loginAs('customer.a@example.com');
        const agentB = await loginAs('customer.b@example.com');

        const responseA = await agentA.get('/api/bookings/mine');
        const responseB = await agentB.get('/api/bookings/mine');

        expect(responseA.status).toBe(200);
        expect(responseB.status).toBe(200);

        expect(responseA.body).toHaveLength(1);
        expect(responseB.body).toHaveLength(1);

        expect(responseA.body[0].id).toBe('BOOKING-A');
        expect(responseB.body[0].id).toBe('BOOKING-B');
    });

    test('returns only the five permitted booking fields', async () => {
        const user = await createCustomer(
            'privacy_user',
            'privacy@example.com'
        );

        await createTestBooking(user._id, 'PRIVATE-BOOKING');

        const agent = await loginAs('privacy@example.com');

        const response = await agent.get('/api/bookings/mine');

        expect(response.status).toBe(200);
        expect(response.body).toHaveLength(1);

        expect(Object.keys(response.body[0]).sort()).toEqual([
            'id',
            'tripId',
            'scheduleId',
            'selectedDay',
            'ticketClass',
        ].sort());

        expect(response.body[0]).not.toHaveProperty('userId');
        expect(response.body[0]).not.toHaveProperty('_id');
        expect(response.body[0]).not.toHaveProperty('passengers');
        expect(response.body[0]).not.toHaveProperty('createdAt');
        expect(response.body[0]).not.toHaveProperty('updatedAt');
        expect(response.body[0]).not.toHaveProperty('__v');
    });
});

describe('GET /api/ticket-classes', () => {
    test('returns ticket class availability for Monday', async () => {
        const response = await request(app)
            .get('/api/ticket-classes?day=monday');

        expect(response.status).toBe(200);

        const availability = Object.fromEntries(
            response.body.map((ticket) => [
                ticket.class,
                ticket.available,
            ])
        );

        expect(availability).toEqual({
            standard: true,
            premium: true,
            first: false,
        });
    });

    test('returns ticket class availability for Saturday', async () => {
        const response = await request(app)
            .get('/api/ticket-classes?day=saturday');

        expect(response.status).toBe(200);

        const availability = Object.fromEntries(
            response.body.map((ticket) => [
                ticket.class,
                ticket.available,
            ])
        );

        expect(availability).toEqual({
            standard: true,
            premium: true,
            first: true,
        });
    });

    test('rejects an invalid day', async () => {
        const response = await request(app)
            .get('/api/ticket-classes?day=funday');

        expect(response.status).toBe(400);
    });
});

describe('POST /trips/book', () => {
    test('creates a booking for an authenticated customer', async () => {
        const user = await createCustomer(
            'booking_user',
            'booking@example.com'
        );

        const agent = await loginAs('booking@example.com');

        const response = await agent
            .post('/trips/book')
            .send({
                scheduleId: 1,
                ticketClass: 'standard',
                selectedDay: 'monday',
                passengers: [passenger],
            });

        expect(response.status).toBe(302);
        expect(response.headers.location).toMatch(
            /^\/trips\/confirmation\//
        );

        const confirmationCode =
            response.headers.location.split('/').pop();

        const savedBooking = await Booking.findOne({
            id: confirmationCode,
        }).lean();

        expect(savedBooking).not.toBeNull();
        expect(savedBooking.userId).toBe(user._id.toString());
        expect(savedBooking.scheduleId).toBe(1);
        expect(savedBooking.ticketClass).toBe('standard');
        expect(savedBooking.selectedDay).toBe('monday');
        expect(savedBooking.passengers).toHaveLength(1);
    });

    test('rejects a ticket class unavailable on the selected day', async () => {
        await createCustomer(
            'unavailable_user',
            'unavailable@example.com'
        );

        const agent = await loginAs('unavailable@example.com');

        const response = await agent
            .post('/trips/book')
            .send({
                scheduleId: 1,
                ticketClass: 'first',
                selectedDay: 'monday',
                passengers: [passenger],
            });

        expect(response.status).toBe(400);
        expect(response.text).toContain(
            'The selected ticket class is not available on this day.'
        );
    });

    test('rejects bookings without valid passenger information', async () => {
        await createCustomer(
            'invalid_user',
            'invalid@example.com'
        );

        const agent = await loginAs('invalid@example.com');

        const response = await agent
            .post('/trips/book')
            .send({
                scheduleId: 1,
                ticketClass: 'standard',
                selectedDay: 'monday',
                passengers: [
                    {
                        firstName: 'Jane',
                        lastName: '',
                        email: 'jane@example.com',
                        phone: '123456789',
                    },
                ],
            });

        expect(response.status).toBe(400);
        expect(response.text).toContain(
            'Please complete all passenger information.'
        );
    });

    test('rejects a day not supported by the schedule', async () => {
        await createCustomer(
            'schedule_user',
            'schedule@example.com'
        );

        const agent = await loginAs('schedule@example.com');

        const response = await agent
            .post('/trips/book')
            .send({
                scheduleId: 1,
                ticketClass: 'standard',
                selectedDay: 'sunday',
                passengers: [passenger],
            });

        expect(response.status).toBe(400);
        expect(response.text).toContain(
            'The selected day is not available for this schedule.'
        );
    });
});
