import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import bookingsApiRouter from '../src/routes/bookings-api.js';
import { createBooking, getBookingById } from '../src/models/bookings.js';
import bookingModel from '../src/models/schemas/bookings.js';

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

<<<<<<< HEAD
=======
describe('non-admin users', () => {
    test('GET /api/bookings returns only the passenger user bookings', async () => {
        const response = await request(buildApp(janeUser))
            .get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body.map((booking) => booking.id)).toEqual(['JANE-1']);
    });

    test('GET /api/bookings returns an empty list for a user with no matching email', async () => {
        const response = await request(buildApp(noEmailUser))
            .get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body).toEqual([]);
    });

    test('PUT /api/bookings/:id allows a passenger to update', async () => {
        const response = await request(buildApp(janeUser))
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(200);

        const savedBooking = await getBookingById('JANE-1');
        expect(savedBooking.selectedDay).toBe('friday');
    });

    test('PUT /api/bookings/:id returns 403 for a non-passenger', async () => {
        const response = await request(buildApp(strangerUser))
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            message: 'You do not have permission to change this booking.',
        });
    });

    test('DELETE /api/bookings/:id allows a passenger to delete', async () => {
        const response = await request(buildApp(janeUser))
            .delete('/api/bookings/JANE-1');

        expect(response.status).toBe(204);
        expect(await getBookingById('JANE-1')).toBeNull();
    });

    test('DELETE /api/bookings/:id returns 403 for a non-passenger', async () => {
        const response = await request(buildApp(strangerUser))
            .delete('/api/bookings/JANE-1');

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            message: 'You do not have permission to change this booking.',
        });
        expect(await getBookingById('JANE-1')).not.toBeNull();
    });
});

>>>>>>> 673ffe8 (commiting feature 3 changes)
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

// Sets the booking date directly, because Mongoose fills in createdAt on its own.
const setCreatedAt = async (id, isoString) => {
    await bookingModel.collection.updateOne(
        { id },
        { $set: { createdAt: new Date(isoString) } }
    );
};

const fetchBookings = (user, query = '') => {
    return request(buildApp(user)).get(`/api/bookings${query}`);
};

const idsOf = (response) => {
    return response.body.items.map((booking) => booking.id);
};

describe('GET /api/bookings filtering', () => {
    // Four bookings with fixed dates (all UTC), newest first:
    //   PREM-2  premium  other@example.com  2026-03-05 08:00
    //   BOB-1   standard bob@example.com    2026-02-10 12:00
    //   PREM-1  premium  jane@example.com   2026-01-20 23:30
    //   JANE-1  standard jane@example.com   2026-01-10 12:00
    beforeEach(async () => {
        await createBooking({
            ...buildBooking('PREM-1', [buildPassenger('Prem', 'jane@example.com')]),
            ticketClass: 'premium',
        });
        await createBooking({
            ...buildBooking('PREM-2', [buildPassenger('Prem', 'other@example.com')]),
            ticketClass: 'premium',
        });

        await setCreatedAt('JANE-1', '2026-01-10T12:00:00.000Z');
        await setCreatedAt('BOB-1', '2026-02-10T12:00:00.000Z');
        await setCreatedAt('PREM-1', '2026-01-20T23:30:00.000Z');
        await setCreatedAt('PREM-2', '2026-03-05T08:00:00.000Z');
    });

    test('filters by ticket class and reports the filter', async () => {
        const response = await fetchBookings(adminUser, '?ticketClass=premium');

        expect(response.status).toBe(200);
        expect(idsOf(response)).toEqual(['PREM-2', 'PREM-1']);
        expect(response.body.totalItems).toBe(2);
        expect(response.body.filters).toEqual({
            ticketClass: 'premium',
            dateFrom: null,
            dateTo: null,
        });
    });

    test('ignores capitalization and spaces in the ticket class', async () => {
        const response = await fetchBookings(adminUser, '?ticketClass=%20PREMIUM%20');

        expect(response.status).toBe(200);
        expect(response.body.totalItems).toBe(2);
        expect(response.body.filters.ticketClass).toBe('premium');
    });

    test('dateFrom alone returns bookings on or after that day', async () => {
        const response = await fetchBookings(adminUser, '?dateFrom=2026-02-01');

        expect(idsOf(response)).toEqual(['PREM-2', 'BOB-1']);
    });

    test('dateTo alone includes the whole of that day', async () => {
        const response = await fetchBookings(adminUser, '?dateTo=2026-01-20');

        expect(idsOf(response)).toEqual(['PREM-1', 'JANE-1']);
    });

    test('a date range includes both end days', async () => {
        const response = await fetchBookings(
            adminUser,
            '?dateFrom=2026-01-15&dateTo=2026-02-10'
        );

        expect(idsOf(response)).toEqual(['BOB-1', 'PREM-1']);
        expect(response.body.filters).toMatchObject({
            dateFrom: '2026-01-15',
            dateTo: '2026-02-10',
        });
    });

    test('the same date for both ends returns that day only', async () => {
        const response = await fetchBookings(
            adminUser,
            '?dateFrom=2026-01-20&dateTo=2026-01-20'
        );

        expect(idsOf(response)).toEqual(['PREM-1']);
    });

    test('a ticket class and a date can be combined', async () => {
        const response = await fetchBookings(
            adminUser,
            '?ticketClass=standard&dateFrom=2026-02-01'
        );

        expect(idsOf(response)).toEqual(['BOB-1']);
    });

    test('returns an empty page when nothing matches', async () => {
        const response = await fetchBookings(adminUser, '?dateTo=2000-01-01');

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([]);
        expect(response.body.totalItems).toBe(0);
        expect(response.body.totalPages).toBe(0);
    });

    test('treats empty filter values as not provided', async () => {
        const response = await fetchBookings(
            adminUser,
            '?ticketClass=&dateFrom=&dateTo='
        );

        expect(response.status).toBe(200);
        expect(response.body.totalItems).toBe(4);
        expect(response.body.filters).toEqual({
            ticketClass: null,
            dateFrom: null,
            dateTo: null,
        });
    });

    test('filtered results are paginated with filtered totals', async () => {
        const response = await fetchBookings(
            adminUser,
            '?ticketClass=standard&pageSize=1&page=2'
        );

        expect(idsOf(response)).toEqual(['JANE-1']);
        expect(response.body).toMatchObject({
            page: 2,
            pageSize: 1,
            totalItems: 2,
            totalPages: 2,
        });
    });

    test('a standard user filtering by class only sees their own bookings', async () => {
        const response = await fetchBookings(janeUser, '?ticketClass=premium');

        expect(idsOf(response)).toEqual(['PREM-1']);
        expect(response.body.totalItems).toBe(1);
    });

    test('a standard user filtering by date only sees their own bookings', async () => {
        const response = await fetchBookings(
            janeUser,
            '?dateFrom=2026-01-01&dateTo=2026-12-31'
        );

        expect(idsOf(response)).toEqual(['PREM-1', 'JANE-1']);
        expect(response.body.totalItems).toBe(2);
    });

    test.each([
        'ticketClass=nonsense',
        'ticketClass=a&ticketClass=b',
        'dateFrom=11/28/2026',
        'dateFrom=abc',
        'dateFrom=2026-02-30',
        'dateTo=2026-13-01',
        'dateTo=2026-1-5',
        'dateFrom=2026-03-01&dateTo=2026-02-01',
    ])('returns 400 for %s', async (query) => {
        const response = await fetchBookings(adminUser, `?${query}`);

        expect(response.status).toBe(400);
        expect(typeof response.body.message).toBe('string');
    });
});