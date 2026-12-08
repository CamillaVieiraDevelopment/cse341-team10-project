import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { describe, expect, test, vi } from 'vitest';
import { createBooking } from '../src/models/bookings.js';
import { createTestUser, loginAs } from './helpers/auth.js';

const pageScript = await readFile(
    new URL('../public/js/bookings-admin.js', import.meta.url),
    'utf8'
);

const buildBooking = (id, email) => ({
    id,
    userId: 'creator-1',
    scheduleId: 1,
    tripId: 'alpine-panorama',
    ticketClass: 'standard',
    selectedDay: 'monday',
    pricePerTicket: 100,
    totalPrice: 100,
    passengers: [
        {
            firstName: 'Test',
            lastName: 'Passenger',
            email,
            phone: '+1 555-0100',
        },
    ],
});

const addBookings = async (prefix, count, email) => {
    await Promise.all(
        Array.from({ length: count }, (unused, index) => {
            return createBooking(buildBooking(`${prefix}-${index + 1}`, email));
        })
    );
};

// Loads the real /bookings-admin page into a simulated browser, runs the
// real page script, and sends its fetch requests to the real API.
const openBookingsPage = async (agent) => {
    const pageResponse = await agent.get('/bookings-admin');

    expect(pageResponse.status).toBe(200);

    const dom = new JSDOM(pageResponse.text, {
        url: 'http://localhost/bookings-admin',
        runScripts: 'outside-only',
    });

    const { window } = dom;

    if (window.document.readyState !== 'complete') {
        await new Promise((resolve) => window.addEventListener('load', resolve));
    }

    window.fetch = async (url) => {
        const apiResponse = await agent.get(url);

        return new Response(apiResponse.text, {
            status: apiResponse.status,
            headers: { 'Content-Type': 'application/json' },
        });
    };

    dom.window.eval(pageScript);
    window.document.dispatchEvent(new window.Event('DOMContentLoaded'));

    return { pageResponse, window };
};

const getCardCount = (window) => {
    return window.document.querySelectorAll('#bookings-list .booking-card').length;
};

const getElement = (window, id) => window.document.getElementById(id);

describe('Bookings admin page with the paged API', () => {
    test('an admin sees the first page of a paged response', async () => {
        await createTestUser({
            roleName: 'admin',
            name: 'Admin User',
            username: 'admin',
            email: 'admin@example.com',
        });
        await addBookings('PAGE', 12, 'someone@example.com');

        const agent = await loginAs('admin@example.com');
        const { window } = await openBookingsPage(agent);

        await vi.waitFor(() => {
            expect(getCardCount(window)).toBe(10);
        }, { timeout: 5000 });

        expect(getElement(window, 'bookings-page-status').textContent)
            .toContain('Page 1 of 2');
        expect(getElement(window, 'bookings-prev').disabled).toBe(true);
        expect(getElement(window, 'bookings-next').disabled).toBe(false);
    }, 15000);

    test('the Next button loads the second page', async () => {
        await createTestUser({
            roleName: 'admin',
            name: 'Admin User',
            username: 'admin',
            email: 'admin@example.com',
        });
        await addBookings('PAGE', 12, 'someone@example.com');

        const agent = await loginAs('admin@example.com');
        const { window } = await openBookingsPage(agent);

        await vi.waitFor(() => {
            expect(getCardCount(window)).toBe(10);
        }, { timeout: 5000 });

        getElement(window, 'bookings-next').click();

        await vi.waitFor(() => {
            expect(getCardCount(window)).toBe(2);
        }, { timeout: 5000 });

        expect(getElement(window, 'bookings-page-status').textContent)
            .toContain('Page 2 of 2');
        expect(getElement(window, 'bookings-prev').disabled).toBe(false);
        expect(getElement(window, 'bookings-next').disabled).toBe(true);
    }, 15000);

    test('a standard user sees only the bookings they are a passenger on', async () => {
        await createTestUser({
            roleName: 'customer',
            name: 'Customer User',
            username: 'customer',
            email: 'customer@example.com',
        });
        await addBookings('MINE', 3, 'customer@example.com');
        await addBookings('OTHER', 4, 'someone@example.com');

        const agent = await loginAs('customer@example.com');
        const { pageResponse, window } = await openBookingsPage(agent);

        expect(pageResponse.text).toContain('My Bookings');

        await vi.waitFor(() => {
            expect(getCardCount(window)).toBe(3);
        }, { timeout: 5000 });

        expect(getElement(window, 'bookings-next').disabled).toBe(true);
    }, 15000);
});