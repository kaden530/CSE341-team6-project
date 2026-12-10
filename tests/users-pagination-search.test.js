import { describe, test, expect } from 'vitest';
import request from 'supertest';

import app from '../app.js';

import User from '../src/models/schemas/users.js';
import Role from '../src/models/schemas/roles.js';

import {
  createUser
} from '../src/models/users.js';

const createAdminAndLogin = async () => {

  const userId = await createUser({
    displayName: 'Admin User',
    username: 'adminuser',
    email: 'admin@test.com',
    password: 'Password123'
  });

  const adminRole = await Role.findOne({
    name: 'admin'
  });

  await User.findByIdAndUpdate(
    userId,
    {
      role: adminRole._id
    }
  );

  const agent = request.agent(app);

  await agent
    .post('/login')
    .type('form')
    .send({
      email: 'admin@test.com',
      password: 'Password123'
    });

  return agent;
};

const createPaginationUsers = async () => {

  await createUser({
    displayName: 'John Customer',
    username: 'johncustomer',
    email: 'john@test.com',
    password: 'Password123'
  });

  await createUser({
    displayName: 'Mary Customer',
    username: 'marycustomer',
    email: 'mary@test.com',
    password: 'Password123'
  });

  await createUser({
    displayName: 'Peter Customer',
    username: 'petercustomer',
    email: 'peter@test.com',
    password: 'Password123'
  });

  await createUser({
    displayName: 'Search User',
    username: 'searchuser',
    email: 'search@test.com',
    password: 'Password123'
  });
};

describe('Users API Pagination and Search', () => {

  test('returns pagination metadata', async () => {

    const agent =
      await createAdminAndLogin();

    await createPaginationUsers();

    const response =
      await agent.get(
        '/api/users?page=1&limit=2'
      );

    expect(response.status)
      .toBe(200);

    expect(response.body)
      .toHaveProperty('users');

    expect(response.body)
      .toHaveProperty('currentPage');

    expect(response.body)
      .toHaveProperty('totalPages');

    expect(response.body.currentPage)
      .toBe(1);

  });

  test('returns no more than the requested page size', async () => {

    const agent =
      await createAdminAndLogin();

    await createPaginationUsers();

    const response =
      await agent.get(
        '/api/users?page=1&limit=2'
      );

    expect(response.status)
      .toBe(200);

    expect(response.body.users.length)
      .toBeLessThanOrEqual(2);

  });

  test('returns a page with fewer than the maximum number of results', async () => {

    const agent =
      await createAdminAndLogin();

    await createPaginationUsers();

    const response =
      await agent.get(
        '/api/users?page=3&limit=2'
      );

    expect(response.status)
      .toBe(200);

    expect(response.body.users.length)
      .toBeLessThan(2);

  });

  test('filters users by admin role', async () => {

    const agent =
      await createAdminAndLogin();

    await createPaginationUsers();

    const response =
      await agent.get(
        '/api/users?role=admin'
      );

    expect(response.status)
      .toBe(200);

    response.body.users.forEach(
      (user) => {
        expect(
          user.role.name
        ).toBe('admin');
      }
    );

  });

  test('filters users by customer role', async () => {

    const agent =
      await createAdminAndLogin();

    await createPaginationUsers();

    const response =
      await agent.get(
        '/api/users?role=customer'
      );

    expect(response.status)
      .toBe(200);

    response.body.users.forEach(
      (user) => {
        expect(
          user.role.name
        ).toBe('customer');
      }
    );

  });

  test('searches by display name', async () => {

    const agent =
      await createAdminAndLogin();

    await createPaginationUsers();

    const response =
      await agent.get(
        '/api/users?search=search'
      );

    expect(response.status)
      .toBe(200);

    expect(
      response.body.users.length
    ).toBeGreaterThan(0);

    expect(
      response.body.users.some(
        (user) =>
          user.displayName
            .toLowerCase()
            .includes('search')
      )
    ).toBe(true);

  });

  test('searches by username', async () => {

    const agent =
      await createAdminAndLogin();

    await createPaginationUsers();

    const response =
      await agent.get(
        '/api/users?search=searchuser'
      );

    expect(response.status)
      .toBe(200);

    expect(
      response.body.users.some(
        (user) =>
          user.username ===
          'searchuser'
      )
    ).toBe(true);

  });

  test('searches by email address', async () => {

    const agent =
      await createAdminAndLogin();

    await createPaginationUsers();

    const response =
      await agent.get(
        '/api/users?search=search@test.com'
      );

    expect(response.status)
      .toBe(200);

    expect(
      response.body.users.some(
        (user) =>
          user.email ===
          'search@test.com'
      )
    ).toBe(true);

  });

  test('returns an empty result set when no matches are found', async () => {

    const agent =
      await createAdminAndLogin();

    await createPaginationUsers();

    const response =
      await agent.get(
        '/api/users?search=zzzzzzzzzzzzz'
      );

    expect(response.status)
      .toBe(200);

    expect(
      response.body.users
    ).toHaveLength(0);

  });

});