import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import bcrypt from 'bcrypt';

import app from '../app.js';
import { seedRoles } from '../src/db/seed-roles.js';
import { createUser } from '../src/models/users.js';
import User from '../src/models/schemas/users.js';

const TEST_PASSWORD = 'Password123!';

let admin;
let jane;
let stranger;

beforeEach(async () => {
    const roles = await seedRoles();

    const adminRole = roles.find((role) => role.name === 'admin');
    const customerRole = roles.find((role) => role.name === 'customer');

    const adminRecord = await createUser({
        name: 'Admin User',
        username: 'admin',
        email: 'admin@example.com',
        password: TEST_PASSWORD,
        role: adminRole._id,
    });

    const janeRecord = await createUser({
        name: 'Jane Tester',
        username: 'jane',
        email: 'jane@example.com',
        password: TEST_PASSWORD,
        role: customerRole._id,
    });

    const strangerRecord = await createUser({
        name: 'Stranger',
        username: 'stranger',
        email: 'stranger@example.com',
        password: TEST_PASSWORD,
        role: customerRole._id,
    });

    admin = adminRecord;
    jane = janeRecord;
    stranger = strangerRecord;
});

const loginAs = async (email) => {
    const agent = request.agent(app);

    const response = await agent
        .post('/login')
        .send({
            email,
            password: TEST_PASSWORD,
        });

    expect(response.status).toBe(302);

    return agent;
};

describe('POST /register', () => {
    test('creates a new customer account successfully', async () => {
        const response = await request(app)
            .post('/register')
            .type('form')
            .send({
                name: 'New Customer',
                username: 'NewCustomer',
                email: 'NEWCUSTOMER@example.com',
                password: TEST_PASSWORD,
            });

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login?registered=true');

        const savedUser = await User.findOne({
            email: 'newcustomer@example.com',
        });

        expect(savedUser).not.toBeNull();
        expect(savedUser.name).toBe('New Customer');
        expect(savedUser.username).toBe('newcustomer');
        expect(savedUser.email).toBe('newcustomer@example.com');

        expect(savedUser.passwordHash).not.toBe(TEST_PASSWORD);

        const passwordMatches = await bcrypt.compare(
            TEST_PASSWORD,
            savedUser.passwordHash
        );

        expect(passwordMatches).toBe(true);
    });

    test('rejects registration when a required field is missing', async () => {
        const response = await request(app)
            .post('/register')
            .type('form')
            .send({
                name: 'Incomplete Customer',
                username: 'incomplete',
                email: 'incomplete@example.com',
            });

        expect(response.status).toBe(400);

        const savedUser = await User.findOne({
            email: 'incomplete@example.com',
        });

        expect(savedUser).toBeNull();
    });

    test('rejects an invalid email address', async () => {
    const response = await request(app)
        .post('/register')
        .type('form')
        .send({
            name: 'Invalid Email User',
            username: 'invalidemail',
            email: 'not-an-email',
            password: TEST_PASSWORD,
        });

    expect(response.status).toBe(400);

    const savedUser = await User.findOne({
        username: 'invalidemail',
    });

    expect(savedUser).toBeNull();
    });

    test('rejects registration with an email already in use', async () => {
    const response = await request(app)
        .post('/register')
        .type('form')
        .send({
            name: 'Duplicate Email User',
            username: 'duplicateemail',
            email: 'jane@example.com',
            password: TEST_PASSWORD,
        });

    expect(response.status).toBe(409);

    const savedUser = await User.find({
        email: 'jane@example.com',
    });

    expect(savedUser).toHaveLength(1);
    });

    test('rejects registration with a username already in use', async () => {
    const response = await request(app)
        .post('/register')
        .type('form')
        .send({
            name: 'Duplicate Username User',
            username: 'jane',
            email: 'different@example.com',
            password: TEST_PASSWORD,
        });

    expect(response.status).toBe(409);

    const savedUser = await User.find({
        username: 'jane',
    });

    expect(savedUser).toHaveLength(1);
    });

    test('rejects registration with a password that is too short', async () => {
    const response = await request(app)
        .post('/register')
        .type('form')
        .send({
            name: 'Short Password User',
            username: 'shortpassword',
            email: 'shortpassword@example.com',
            password: 'short',
        });

    expect(response.status).toBe(400);

    const savedUser = await User.findOne({
        email: 'shortpassword@example.com',
    });

    expect(savedUser).toBeNull();
    });
});

describe('PUT /api/users/:id', () => {
    test('allows a customer to update their own name', async () => {
        const agent = await loginAs('jane@example.com');

        const response = await agent
            .put(`/api/users/${jane._id}`)
            .send({
                name: 'Jane Updated',
            });

        expect(response.status).toBe(200);
        expect(response.body.user.name).toBe('Jane Updated');

        const savedUser = await User.findOne({
            email: 'jane@example.com',
        });

        expect(savedUser.name).toBe('Jane Updated');
    });

    test('prevents a customer from updating another user', async () => {
    const agent = await loginAs('jane@example.com');

    const response = await agent
        .put(`/api/users/${stranger._id}`)
        .send({
            name: 'Unauthorized Change',
        });

    expect(response.status).toBe(403);

    const savedUser = await User.findOne({
        email: 'stranger@example.com',
    });

    expect(savedUser.name).toBe('Stranger');
    });

    test('allows an admin to update another user', async () => {
    const agent = await loginAs('admin@example.com');

    const response = await agent
        .put(`/api/users/${jane._id}`)
        .send({
            name: 'Jane Updated By Admin',
        });

    expect(response.status).toBe(200);
    expect(response.body.user.name).toBe('Jane Updated By Admin');

    const savedUser = await User.findOne({
        email: 'jane@example.com',
    });

    expect(savedUser.name).toBe('Jane Updated By Admin');
    });

    test('rejects an update with no valid fields', async () => {
    const agent = await loginAs('jane@example.com');

    const response = await agent
        .put(`/api/users/${jane._id}`)
        .send({
            unknownField: 'Some value',
        });

    expect(response.status).toBe(400);

    const savedUser = await User.findOne({
        email: 'jane@example.com',
    });

    expect(savedUser.name).toBe('Jane Tester');
    });

    test('rejects an update when the user is not logged in', async () => {
    const response = await request(app)
        .put(`/api/users/${jane._id}`)
        .send({
            name: 'Unauthorized Update',
        });

    expect(response.status).toBe(401);

    const savedUser = await User.findOne({
        email: 'jane@example.com',
    });

    expect(savedUser.name).toBe('Jane Tester');
    });

    test('hashes a new password when updating a user', async () => {
    const agent = await loginAs('jane@example.com');

    const newPassword = 'NewPassword456!';

    const response = await agent
        .put(`/api/users/${jane._id}`)
        .send({
            password: newPassword,
        });

    expect(response.status).toBe(200);
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.user.passwordHash).toBeUndefined();

    const savedUser = await User.findOne({
        email: 'jane@example.com',
    });

    expect(savedUser.passwordHash).not.toBe(newPassword);

    const passwordMatches = await bcrypt.compare(
        newPassword,
        savedUser.passwordHash
    );

    expect(passwordMatches).toBe(true);
    });

    test('returns 404 when the user to update does not exist', async () => {
    const agent = await loginAs('admin@example.com');

    const response = await agent
        .put('/api/users/507f1f77bcf86cd799439011')
        .send({
            name: 'Updated Name',
        });

    expect(response.status).toBe(404);
    });
});

describe('DELETE /api/users/:id', () => {
    test('allows a customer to delete their own account', async () => {
        const agent = await loginAs('jane@example.com');

        const response = await agent
            .delete(`/api/users/${jane._id}`);

        expect(response.status).toBe(200);
        expect(response.body.message).toBe('User deleted successfully.');

        const deletedUser = await User.findOne({
            email: 'jane@example.com',
        });

        expect(deletedUser).toBeNull();
    });

    test('prevents a customer from deleting another user', async () => {
    const agent = await loginAs('jane@example.com');

    const response = await agent
        .delete(`/api/users/${stranger._id}`);

    expect(response.status).toBe(403);

    const savedUser = await User.findOne({
        email: 'stranger@example.com',
    });

    expect(savedUser).not.toBeNull();
    });

    test('allows an admin to delete another user', async () => {
    const agent = await loginAs('admin@example.com');

    const response = await agent
        .delete(`/api/users/${stranger._id}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('User deleted successfully.');

    const deletedUser = await User.findOne({
        email: 'stranger@example.com',
    });

    expect(deletedUser).toBeNull();
    });
    test('rejects deletion when the user is not logged in', async () => {
    const response = await request(app)
        .delete(`/api/users/${jane._id}`);

    expect(response.status).toBe(401);

    const savedUser = await User.findOne({
        email: 'jane@example.com',
    });

    expect(savedUser).not.toBeNull();
    });

    test('returns 404 when the user to delete does not exist', async () => {
    const agent = await loginAs('admin@example.com');

    const response = await agent
        .delete('/api/users/507f1f77bcf86cd799439011');

    expect(response.status).toBe(404);
    });
});