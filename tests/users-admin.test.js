import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { createTestUser, loginAs } from './helpers/auth.js';

describe('GET /users-admin', () => {
    test('redirects an unauthenticated visitor to the login page', async () => {
        const response = await request(app).get('/users-admin');

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');
    });

    test('redirects an unauthenticated visitor from /users to the login page', async () => {
        const response = await request(app).get('/users');

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');
    });

    test('renders paging and filtering controls for an administrator', async () => {
        await createTestUser({
            roleName: 'admin',
            name: 'Admin User',
            username: 'admin',
            email: 'admin@example.com',
        });

        const agent = await loginAs('admin@example.com');
        const response = await agent.get('/users');

        expect(response.status).toBe(200);
        expect(response.text).toContain('id="users-search"');
        expect(response.text).toContain('id="users-role-filter"');
        expect(response.text).toContain('id="users-previous"');
        expect(response.text).toContain('id="users-next"');
    });
});