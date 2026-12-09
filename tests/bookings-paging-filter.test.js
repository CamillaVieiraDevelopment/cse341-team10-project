import request from 'supertest';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import app from '../app.js';
import { createBooking } from '../src/models/bookings.js';
import bookingModel from '../src/models/schemas/bookings.js';
import { createTestUser, loginAs } from './helpers/auth.js';

// Each real user takes a moment to create (the password is hashed for real).
vi.setConfig({ testTimeout: 20000 });

// 25 bookings, B-01 to B-25, made one per day on January 1 to 25, 2026 at
// noon UTC (B-12 at 23:30 to test the end of a day). Every fifth booking is
// premium, and Jane is a passenger on B-01, B-03, B-05, and B-07.
const JANE_NUMBERS = [1, 3, 5, 7];

const code = (number) => `B-${String(number).padStart(2, '0')}`;

// The booking codes from one number to another, counting up or down.
const codeRange = (from, to) => {
    return Array.from({ length: Math.abs(to - from) + 1 }, (unused, index) => {
        return code(from > to ? from - index : from + index);
    });
};

const buildBooking = (number) => ({
    id: code(number),
    userId: 'creator-1',
    scheduleId: 1,
    tripId: 'alpine-panorama',
    ticketClass: number % 5 === 0 ? 'premium' : 'standard',
    selectedDay: 'monday',
    pricePerTicket: 100,
    totalPrice: 100,
    passengers: [
        {
            firstName: 'Test',
            lastName: 'Passenger',
            email: JANE_NUMBERS.includes(number)
                ? 'jane@example.com'
                : 'someone@example.com',
            phone: '+1 555-0100',
        },
    ],
});

const bookingDate = (number) => {
    if (number === 12) {
        return '2026-01-12T23:30:00.000Z';
    }

    return `2026-01-${String(number).padStart(2, '0')}T12:00:00.000Z`;
};

beforeEach(async () => {
    await createTestUser({
        roleName: 'admin',
        name: 'Admin User',
        username: 'admin',
        email: 'admin@example.com',
    });
    await createTestUser({
        roleName: 'customer',
        name: 'Jane Tester',
        username: 'jane',
        email: 'jane@example.com',
    });

    const numbers = Array.from({ length: 25 }, (unused, index) => index + 1);

    await Promise.all(numbers.map((number) => createBooking(buildBooking(number))));

    // Mongoose sets createdAt on its own, so write the fixed dates directly.
    await Promise.all(numbers.map((number) => {
        return bookingModel.collection.updateOne(
            { id: code(number) },
            { $set: { createdAt: new Date(bookingDate(number)) } }
        );
    }));
});

const getAs = async (email, query = '') => {
    const agent = await loginAs(email);

    return agent.get(`/api/bookings${query}`);
};

const idsOf = (response) => {
    return response.body.items.map((booking) => booking.id);
};

describe('Paging through the bookings', () => {
    test('returns the first page and the paging details by default', async () => {
        const response = await getAs('admin@example.com');

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            page: 1,
            pageSize: 10,
            totalItems: 25,
            totalPages: 3,
            order: 'desc',
            filters: { ticketClass: null, dateFrom: null, dateTo: null },
        });
        expect(idsOf(response)).toEqual(codeRange(25, 16));
    });

    test('returns the second page', async () => {
        const response = await getAs('admin@example.com', '?page=2');

        expect(response.status).toBe(200);
        expect(response.body.page).toBe(2);
        expect(idsOf(response)).toEqual(codeRange(15, 6));
    });

    test('returns the remaining bookings on the last page', async () => {
        const response = await getAs('admin@example.com', '?page=3');

        expect(response.status).toBe(200);
        expect(idsOf(response)).toEqual(codeRange(5, 1));
    });

    test('returns an empty page past the last page, with the same totals', async () => {
        const response = await getAs('admin@example.com', '?page=4');

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([]);
        expect(response.body.totalItems).toBe(25);
        expect(response.body.totalPages).toBe(3);
    });

    test('walking every page returns each booking exactly once', async () => {
        const agent = await loginAs('admin@example.com');
        const ids = [];

        for (const page of [1, 2, 3]) {
            const response = await agent.get(`/api/bookings?page=${page}`);

            ids.push(...idsOf(response));
        }

        expect(ids).toHaveLength(25);
        expect(new Set(ids).size).toBe(25);
    });

    test('order=asc starts with the oldest booking', async () => {
        const response = await getAs('admin@example.com', '?order=asc');

        expect(response.body.order).toBe('asc');
        expect(idsOf(response)).toEqual(codeRange(1, 10));
    });

    test('a page size of 50 returns every booking on one page', async () => {
        const response = await getAs('admin@example.com', '?pageSize=50');

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(25);
        expect(response.body.totalPages).toBe(1);
    });
});

describe('Filtering by ticket class', () => {
    test('returns only that class, with totals for the filtered set', async () => {
        const response = await getAs('admin@example.com', '?ticketClass=premium');

        expect(response.status).toBe(200);
        expect(idsOf(response)).toEqual(['B-25', 'B-20', 'B-15', 'B-10', 'B-05']);
        expect(response.body.totalItems).toBe(5);
        expect(response.body.filters.ticketClass).toBe('premium');
    });

    test('ignores capitalization', async () => {
        const response = await getAs('admin@example.com', '?ticketClass=PREMIUM');

        expect(response.status).toBe(200);
        expect(response.body.totalItems).toBe(5);
    });

    test('pages through the filtered results', async () => {
        const response = await getAs(
            'admin@example.com',
            '?ticketClass=premium&pageSize=2&page=2'
        );

        expect(idsOf(response)).toEqual(['B-15', 'B-10']);
        expect(response.body).toMatchObject({
            page: 2,
            pageSize: 2,
            totalItems: 5,
            totalPages: 3,
        });
    });

    test('returns an empty page for a real class with no bookings', async () => {
        const response = await getAs('admin@example.com', '?ticketClass=first');

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([]);
        expect(response.body.totalItems).toBe(0);
        expect(response.body.totalPages).toBe(0);
    });
});

describe('Filtering by booking date', () => {
    test('dateFrom alone returns bookings on or after that day', async () => {
        const response = await getAs('admin@example.com', '?dateFrom=2026-01-23');

        expect(idsOf(response)).toEqual(['B-25', 'B-24', 'B-23']);
    });

    test('dateTo alone returns bookings on or before that day', async () => {
        const response = await getAs('admin@example.com', '?dateTo=2026-01-02');

        expect(idsOf(response)).toEqual(['B-02', 'B-01']);
    });

    test('a date range includes the whole last day', async () => {
        const response = await getAs(
            'admin@example.com',
            '?dateFrom=2026-01-10&dateTo=2026-01-12'
        );

        expect(idsOf(response)).toEqual(['B-12', 'B-11', 'B-10']);
        expect(response.body.filters).toMatchObject({
            dateFrom: '2026-01-10',
            dateTo: '2026-01-12',
        });
    });

    test('the same date for both ends returns that day only', async () => {
        const response = await getAs(
            'admin@example.com',
            '?dateFrom=2026-01-12&dateTo=2026-01-12'
        );

        expect(idsOf(response)).toEqual(['B-12']);
    });

    test('a ticket class and a date range can be combined', async () => {
        const response = await getAs(
            'admin@example.com',
            '?ticketClass=premium&dateFrom=2026-01-10&dateTo=2026-01-20'
        );

        expect(idsOf(response)).toEqual(['B-20', 'B-15', 'B-10']);
        expect(response.body.totalItems).toBe(3);
    });

    test('returns an empty page when no booking is in the range', async () => {
        const response = await getAs('admin@example.com', '?dateTo=2025-12-31');

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([]);
        expect(response.body.totalItems).toBe(0);
        expect(response.body.totalPages).toBe(0);
    });

    test('treats empty filter values as not provided', async () => {
        const response = await getAs(
            'admin@example.com',
            '?ticketClass=&dateFrom=&dateTo='
        );

        expect(response.status).toBe(200);
        expect(response.body.totalItems).toBe(25);
        expect(response.body.filters).toEqual({
            ticketClass: null,
            dateFrom: null,
            dateTo: null,
        });
    });
});

describe('A standard user paging and filtering', () => {
    test('is counted only on their own bookings', async () => {
        const response = await getAs('jane@example.com');

        expect(response.status).toBe(200);
        expect(idsOf(response)).toEqual(['B-07', 'B-05', 'B-03', 'B-01']);
        expect(response.body.totalItems).toBe(4);
    });

    test('pages through only their own bookings', async () => {
        const response = await getAs('jane@example.com', '?pageSize=2&page=2');

        expect(idsOf(response)).toEqual(['B-03', 'B-01']);
        expect(response.body).toMatchObject({ totalItems: 4, totalPages: 2 });
    });

    test('a ticket class filter narrows only their own bookings', async () => {
        const response = await getAs('jane@example.com', '?ticketClass=premium');

        expect(idsOf(response)).toEqual(['B-05']);
        expect(response.body.totalItems).toBe(1);
    });

    test('a date filter narrows only their own bookings', async () => {
        const response = await getAs(
            'jane@example.com',
            '?dateFrom=2026-01-04&dateTo=2026-01-06'
        );

        expect(idsOf(response)).toEqual(['B-05']);
    });
});

describe('Invalid requests and signed-out requests', () => {
    test('returns 401 when signed out', async () => {
        const response = await request(app).get('/api/bookings');

        expect(response.status).toBe(401);
        expect(response.body).toEqual({ message: 'Authentication required.' });
    });

    test.each([
        'page=0',
        'page=-1',
        'page=abc',
        'pageSize=0',
        'pageSize=51',
        'order=sideways',
        'page=1&page=2',
        'ticketClass=nonsense',
        'dateFrom=2026-02-30',
        'dateFrom=11/28/2026',
        'dateFrom=2026-03-01&dateTo=2026-02-01',
    ])('returns 400 for %s', async (query) => {
        const response = await getAs('admin@example.com', `?${query}`);

        expect(response.status).toBe(400);
        expect(typeof response.body.message).toBe('string');
    });
});