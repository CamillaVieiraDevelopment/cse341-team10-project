import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /users-admin', () => {
    test('redirects an unauthenticated visitor to the login page', async () => {
        const response = await request(app).get('/users-admin');

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');
    });
});