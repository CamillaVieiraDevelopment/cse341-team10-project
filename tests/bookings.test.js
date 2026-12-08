import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import bookingsApiRouter from '../src/routes/bookings-api.js';
import { createBooking, getBookingById } from '../src/models/bookings.js';

const buildApp = (user) => {
    const app = express();

    app.use(express.json());
    app.use((req, res, next) => {
        req.user = user;
        return next();
    });
    app.use('/api/bookings', bookingsApiRouter);

    return app;
};

const adminUser = {
    id: 'admin-1',
    name: 'Admin User',
    email: 'admin@example.com',
    role: 'admin',
};

const janeUser = {
    id: 'user-1',
    name: 'Jane Tester',
    email: 'jane@example.com',
    role: 'customer',
};

const strangerUser = {
    id: 'user-3',
    name: 'Stranger',
    email: 'stranger@example.com',
    role: 'customer',
};

const noEmailUser = {
    id: 'user-2',
    name: 'No Email',
    role: 'customer',
};

const buildPassenger = (firstName, email) => ({
    firstName,
    lastName: 'Tester',
    email,
    phone: '+1 555-0100',
});

// Schedule 1 in the seed data belongs to alpine-panorama.
const buildBooking = (id, passengers) => ({
    id,
    userId: 'creator-1',
    scheduleId: 1,
    tripId: 'alpine-panorama',
    ticketClass: 'standard',
    selectedDay: 'monday',
    pricePerTicket: 100,
    totalPrice: 100 * passengers.length,
    passengers,
});

beforeEach(async () => {
    await createBooking(
        buildBooking('JANE-1', [
            buildPassenger('Jane', 'Jane@Example.com'),
        ])
    );

    await createBooking(
        buildBooking('BOB-1', [
            buildPassenger('Bob', 'bob@example.com'),
        ])
    );
});

const validUpdate = () => ({
    ticketClass: 'premium',
    selectedDay: 'friday',
    passengers: [buildPassenger('Jane', 'jane@example.com')],
});

describe('signed out', () => {
    test('GET /api/bookings returns 401', async () => {
        const response = await request(buildApp(null)).get('/api/bookings');

        expect(response.status).toBe(401);
        expect(response.body).toEqual({
            message: 'Authentication required.',
        });
    });

    test('PUT /api/bookings/:id returns 401', async () => {
        const response = await request(buildApp(null))
            .put('/api/bookings/JANE-1')
            .send({});

        expect(response.status).toBe(401);
    });

    test('DELETE /api/bookings/:id returns 401 and deletes nothing', async () => {
        const response = await request(buildApp(null))
            .delete('/api/bookings/JANE-1');

        expect(response.status).toBe(401);
        expect(await getBookingById('JANE-1')).not.toBeNull();
    });
});

describe('GET /api/bookings', () => {
    test('returns every booking for an admin', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(2);
        expect(response.body.totalItems).toBe(2);
    });

    test('includes booking owner and persisted price fields', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/bookings');

        expect(response.status).toBe(200);

        const janeBooking = response.body.items.find(
            (booking) => booking.id === 'JANE-1'
        );

        expect(janeBooking.userId).toBe('creator-1');
        expect(janeBooking.pricePerTicket).toBe(100);
        expect(janeBooking.totalPrice).toBe(100);
    });

    test('returns only the bookings where a standard user is a passenger', async () => {
        const response = await request(buildApp(janeUser))
            .get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
        expect(response.body.items[0].id).toBe('JANE-1');
        expect(response.body.totalItems).toBe(1);
    });

    test('returns an empty page when the user is on no bookings', async () => {
        const response = await request(buildApp(strangerUser))
            .get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([]);
        expect(response.body.totalItems).toBe(0);
        expect(response.body.totalPages).toBe(0);
    });

    test('returns an empty page when the session has no email', async () => {
        const response = await request(buildApp(noEmailUser))
            .get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([]);
        expect(response.body.totalItems).toBe(0);
    });
});

describe('standard users', () => {
    test('a passenger can update their own booking', async () => {
        const response = await request(buildApp(janeUser))
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(200);

        const savedBooking = await getBookingById('JANE-1');

        expect(savedBooking.selectedDay).toBe('friday');
        expect(savedBooking.ticketClass).toBe('premium');
    });

    test('a user who is not a passenger cannot update a booking', async () => {
        const response = await request(buildApp(strangerUser))
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            message: 'You do not have permission to change this booking.',
        });

        const savedBooking = await getBookingById('JANE-1');
        expect(savedBooking.selectedDay).toBe('monday');
    });

    test('a user with no email cannot update a booking', async () => {
        const response = await request(buildApp(noEmailUser))
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(403);
    });

    test('a passenger can delete their own booking', async () => {
        const response = await request(buildApp(janeUser))
            .delete('/api/bookings/JANE-1');

        expect(response.status).toBe(204);
        expect(await getBookingById('JANE-1')).toBeNull();
    });

    test('a user who is not a passenger cannot delete a booking', async () => {
        const response = await request(buildApp(strangerUser))
            .delete('/api/bookings/JANE-1');

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            message: 'You do not have permission to change this booking.',
        });
        expect(await getBookingById('JANE-1')).not.toBeNull();
    });

    test('a user with no email cannot delete a booking', async () => {
        const response = await request(buildApp(noEmailUser))
            .delete('/api/bookings/JANE-1');

        expect(response.status).toBe(403);
        expect(await getBookingById('JANE-1')).not.toBeNull();
    });
});

describe('PUT /api/bookings/:id', () => {
    test('lets an admin update any booking', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/BOB-1')
            .send(validUpdate());

        expect(response.status).toBe(200);
        expect(response.body.id).toBe('BOB-1');
        expect(response.body.selectedDay).toBe('friday');
        expect(response.body.ticketClass).toBe('premium');

        const savedBooking = await getBookingById('BOB-1');

        expect(savedBooking.selectedDay).toBe('friday');
        expect(savedBooking.ticketClass).toBe('premium');
    });

    test('persists the calculated ticket and total prices', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(200);

        const savedBooking = await getBookingById('JANE-1');

        expect(savedBooking.pricePerTicket).toBeGreaterThan(0);
        expect(savedBooking.totalPrice).toBe(
            savedBooking.pricePerTicket * savedBooking.passengers.length
        );
    });

    test('saves the day and ticket class in lowercase', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/JANE-1')
            .send({
                ...validUpdate(),
                ticketClass: ' PREMIUM ',
                selectedDay: 'FRIDAY',
            });

        expect(response.status).toBe(200);
        expect(response.body.ticketClass).toBe('premium');
        expect(response.body.selectedDay).toBe('friday');
    });

    test('returns 404 when the booking does not exist', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/NOPE')
            .send(validUpdate());

        expect(response.status).toBe(404);
        expect(response.body.message).toContain('Booking not found');
    });

    test('reports 404 before 400 for an unknown booking', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/NOPE')
            .send({});

        expect(response.status).toBe(404);
    });

    test('returns 400 when a required field is missing', async () => {
        const update = validUpdate();
        delete update.selectedDay;

        const response = await request(buildApp(adminUser))
            .put('/api/bookings/JANE-1')
            .send(update);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
            message: 'Missing or invalid booking fields.',
        });

        const savedBooking = await getBookingById('JANE-1');
        expect(savedBooking.selectedDay).toBe('monday');
    });

    test('returns 400 when a passenger is missing an email', async () => {
        const update = validUpdate();

        update.passengers = [
            {
                firstName: 'Jane',
                lastName: 'Tester',
                phone: '+1 555-0100',
            },
        ];

        const response = await request(buildApp(adminUser))
            .put('/api/bookings/JANE-1')
            .send(update);

        expect(response.status).toBe(400);

        const savedBooking = await getBookingById('JANE-1');
        expect(savedBooking.passengers[0].email).toBe('Jane@Example.com');
    });

    test('returns 400 when the request has no body', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/JANE-1');

        expect(response.status).toBe(400);
    });

    test('returns 400 when the day is not one the schedule operates on', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/JANE-1')
            .send({
                ...validUpdate(),
                selectedDay: 'sunday',
            });

        expect(response.status).toBe(400);
        expect(response.body.message).toContain('operating days');

        const savedBooking = await getBookingById('JANE-1');
        expect(savedBooking.selectedDay).toBe('monday');
    });

    test('returns 400 when the ticket class is unknown', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/JANE-1')
            .send({
                ...validUpdate(),
                ticketClass: 'nonsense',
            });

        expect(response.status).toBe(400);
        expect(response.body.message).toContain('must be one of');
        expect(response.body.message).toContain('standard, premium, first');

        const savedBooking = await getBookingById('JANE-1');
        expect(savedBooking.ticketClass).toBe('standard');
    });

    test('returns 400 when the ticket class is not text', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/JANE-1')
            .send({
                ...validUpdate(),
                ticketClass: 5,
            });

        expect(response.status).toBe(400);
    });

    test('ignores attempts to change the id, trip, schedule, or owner', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/JANE-1')
            .send({
                ...validUpdate(),
                id: 'HACKED',
                tripId: 'other-trip',
                scheduleId: 99,
                userId: 'someone-else',
            });

        expect(response.status).toBe(200);
        expect(response.body.id).toBe('JANE-1');
        expect(response.body.tripId).toBe('alpine-panorama');
        expect(response.body.scheduleId).toBe(1);
        expect(response.body.userId).toBe('creator-1');

        const savedBooking = await getBookingById('JANE-1');
        expect(savedBooking.userId).toBe('creator-1');
    });
});

describe('DELETE /api/bookings/:id', () => {
    test('lets an admin delete any booking', async () => {
        const response = await request(buildApp(adminUser))
            .delete('/api/bookings/BOB-1');

        expect(response.status).toBe(204);
        expect(await getBookingById('BOB-1')).toBeNull();
    });

    test('returns 404 when the booking does not exist', async () => {
        const response = await request(buildApp(adminUser))
            .delete('/api/bookings/NOPE');

        expect(response.status).toBe(404);
        expect(response.body.message).toContain('Booking not found');
    });

    test('returns 404 when the booking was already deleted', async () => {
        const first = await request(buildApp(adminUser))
            .delete('/api/bookings/JANE-1');

        const second = await request(buildApp(adminUser))
            .delete('/api/bookings/JANE-1');

        expect(first.status).toBe(204);
        expect(second.status).toBe(404);
    });

    test('deleting one booking leaves the others in place', async () => {
        await request(buildApp(adminUser))
            .delete('/api/bookings/JANE-1');

        expect(await getBookingById('BOB-1')).not.toBeNull();
    });
});

// Adds extra bookings so there are 5 in total (JANE-1, BOB-1 and three more).
const addExtraBookings = async (count) => {
    await Promise.all(
        Array.from({ length: count }, (unused, index) => {
            return createBooking(
                buildBooking(`EXTRA-${index + 1}`, [
                    buildPassenger('Extra', 'extra@example.com'),
                ])
            );
        })
    );
};

describe('GET /api/bookings paging', () => {
    beforeEach(async () => {
        await addExtraBookings(3);
    });

    test('returns the first page with the default paging details', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(5);
        expect(response.body).toMatchObject({
            page: 1,
            pageSize: 10,
            totalItems: 5,
            totalPages: 1,
            order: 'desc',
        });
    });

    test('returns the requested page and page size', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/bookings?page=2&pageSize=2');

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(2);
        expect(response.body).toMatchObject({
            page: 2,
            pageSize: 2,
            totalItems: 5,
            totalPages: 3,
        });
    });

    test('returns the remaining bookings on the last page', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/bookings?page=3&pageSize=2');

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
    });

    test('returns an empty page past the last page', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/bookings?page=4&pageSize=2');

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([]);
        expect(response.body.totalItems).toBe(5);
        expect(response.body.totalPages).toBe(3);
    });

    test('walking every page returns each booking exactly once', async () => {
        const pages = await Promise.all(
            [1, 2, 3].map((page) => {
                return request(buildApp(adminUser))
                    .get(`/api/bookings?page=${page}&pageSize=2`);
            })
        );

        const ids = pages.flatMap((response) => {
            return response.body.items.map((booking) => booking.id);
        });

        expect(ids).toHaveLength(5);
        expect(new Set(ids).size).toBe(5);
    });

    test('order=asc returns the reverse of the default order', async () => {
        const newest = await request(buildApp(adminUser))
            .get('/api/bookings?pageSize=50');

        const oldest = await request(buildApp(adminUser))
            .get('/api/bookings?pageSize=50&order=asc');

        const newestIds = newest.body.items.map((booking) => booking.id);
        const oldestIds = oldest.body.items.map((booking) => booking.id);

        expect(oldest.body.order).toBe('asc');
        expect(newestIds).toEqual([...oldestIds].reverse());
    });

    test('a standard user is counted only on their own bookings', async () => {
        const standardUser = await request(buildApp(janeUser))
            .get('/api/bookings');

        const admin = await request(buildApp(adminUser))
            .get('/api/bookings');

        expect(standardUser.body.totalItems).toBe(1);
        expect(admin.body.totalItems).toBe(5);
    });

    test('accepts the largest page size', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/bookings?pageSize=50');

        expect(response.status).toBe(200);
        expect(response.body.pageSize).toBe(50);
    });

    test.each([
        'page=0',
        'page=-1',
        'page=1.5',
        'page=abc',
        'pageSize=0',
        'pageSize=51',
        'pageSize=abc',
        'order=sideways',
        'page=1&page=2',
    ])('returns 400 for %s', async (query) => {
        const response = await request(buildApp(adminUser))
            .get(`/api/bookings?${query}`);

        expect(response.status).toBe(400);
        expect(typeof response.body.message).toBe('string');
    });
});