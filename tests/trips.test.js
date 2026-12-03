import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/trips', () => {
    test('returns a successful response with default pagination', async () => {
        const response = await request(app).get('/api/trips');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/json');

        expect(response.body).toHaveProperty('trips');
        expect(response.body).toHaveProperty('pagination');

        expect(response.body.trips).toBeInstanceOf(Array);
        expect(response.body.trips.length).toBeLessThanOrEqual(10);

        expect(response.body.pagination).toEqual(
            expect.objectContaining({
                currentPage: 1,
                pageSize: 10,
                totalItems: expect.any(Number),
                totalPages: expect.any(Number)
            })
        );
    });

    test('returns the requested number of trips per page', async () => {
        const response = await request(app)
            .get('/api/trips?page=1&limit=2');

        expect(response.status).toBe(200);
        expect(response.body.trips).toHaveLength(2);

        expect(response.body.pagination).toEqual(
            expect.objectContaining({
                currentPage: 1,
                pageSize: 2
            })
        );
    });

    test('returns fewer trips on the last page when fewer results remain', async () => {
        const response = await request(app)
            .get('/api/trips?page=2&limit=4');

        expect(response.status).toBe(200);
        expect(response.body.trips).toHaveLength(2);

        expect(response.body.pagination).toEqual(
            expect.objectContaining({
                currentPage: 2,
                pageSize: 4,
                totalItems: 6,
                totalPages: 2
            })
        );
    });

    test('returns different trips when navigating between pages', async () => {
        const firstPage = await request(app)
            .get('/api/trips?page=1&limit=2');

        const secondPage = await request(app)
            .get('/api/trips?page=2&limit=2');

        expect(firstPage.status).toBe(200);
        expect(secondPage.status).toBe(200);

        const firstPageIds = firstPage.body.trips.map((trip) => trip.id);
        const secondPageIds = secondPage.body.trips.map((trip) => trip.id);

        expect(firstPageIds).not.toEqual(secondPageIds);

        expect(firstPage.body.pagination.currentPage).toBe(1);
        expect(secondPage.body.pagination.currentPage).toBe(2);
    });

    test('returns an empty array for a valid page with no results', async () => {
        const response = await request(app)
            .get('/api/trips?page=9999&limit=10');

        expect(response.status).toBe(200);
        expect(response.body.trips).toEqual([]);
        expect(response.body.pagination.currentPage).toBe(9999);
    });

    test.each([
        ['page=0'],
        ['page=-1'],
        ['page=1.5'],
        ['page=abc'],
        ['limit=0'],
        ['limit=-1'],
        ['limit=1.5'],
        ['limit=abc'],
        ['limit=51']
    ])('returns 400 for invalid pagination parameter: %s', async (query) => {
        const response = await request(app)
            .get(`/api/trips?${query}`);

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('message');
    });

    // Filtering tests

    test('filters trips by region', async () => {
        const response = await request(app)
            .get('/api/trips?region=central');

        expect(response.status).toBe(200);
        expect(response.body.trips).toHaveLength(2);

        expect(response.body.trips.every(
            (trip) => trip.region === 'central'
        )).toBe(true);

        expect(response.body.pagination.totalItems).toBe(2);
    });

    test('filters trips by best season', async () => {
        const response = await request(app)
            .get('/api/trips?season=autumn');

        expect(response.status).toBe(200);
        expect(response.body.trips).toHaveLength(3);

        expect(response.body.trips.every(
            (trip) => trip.bestSeason === 'autumn'
        )).toBe(true);

        expect(response.body.pagination.totalItems).toBe(3);
    });

    test('searches trips by keyword without case sensitivity', async () => {
        const response = await request(app)
            .get('/api/trips?keyword=mount tateyama');

        expect(response.status).toBe(200);

        expect(response.body.trips.map((trip) => trip.id))
            .toContain('alpine-panorama');

        expect(response.body.pagination.totalItems).toBeGreaterThan(0);
    });

    test('combines region, season, and keyword filters', async () => {
        const response = await request(app)
            .get('/api/trips?region=central&season=autumn&keyword=Kurobe');

        expect(response.status).toBe(200);
        expect(response.body.trips).toHaveLength(1);

        expect(response.body.trips[0]).toEqual(
            expect.objectContaining({
                id: 'gorge-explorer',
                region: 'central',
                bestSeason: 'autumn'
            })
        );

        expect(response.body.pagination.totalItems).toBe(1);
    });

    test('returns an empty array when no trips match the filter', async () => {
        const response = await request(app)
            .get('/api/trips?region=nonexistent-region');

        expect(response.status).toBe(200);
        expect(response.body.trips).toEqual([]);

        expect(response.body.pagination).toEqual(
            expect.objectContaining({
                currentPage: 1,
                pageSize: 10,
                totalItems: 0,
                totalPages: 0
            })
        );
    });

    test('applies pagination after filtering trips', async () => {
        const response = await request(app)
            .get('/api/trips?region=central&page=2&limit=1');

        expect(response.status).toBe(200);
        expect(response.body.trips).toHaveLength(1);

        expect(response.body.trips[0].id).toBe('gorge-explorer');

        expect(response.body.pagination).toEqual(
            expect.objectContaining({
                currentPage: 2,
                pageSize: 1,
                totalItems: 2,
                totalPages: 2
            })
        );
    });
});

describe('GET /api/trips/:id', () => {
    test('returns a specific trip by id', async () => {
        const response = await request(app)
            .get('/api/trips/alpine-panorama');

        expect(response.status).toBe(200);
        expect(response.body).toEqual(
            expect.objectContaining({
                id: 'alpine-panorama'
            })
        );
    });

    test('returns 404 when the trip does not exist', async () => {
        const response = await request(app)
            .get('/api/trips/nonexistent-trip');

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            message: 'Trip not found.'
        });
    });
});
