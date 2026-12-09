# Feature Set 3: Protected User Admin Page

## 1. Feature Description

Create a protected User Admin Page for Kizuna Rail.

The page will allow authenticated users to view their own account information. Administrators will be able to view all registered users.

Users will be able to update and delete their own accounts. Administrators will be able to update and delete any user account.

The page will retrieve user information dynamically through the Users API using client-side JavaScript. Updating or deleting a user must update the displayed information without a full page refresh.

## 2. Data Model and Authentication

The feature will use the existing User and Role models.

The User schema contains:
- name
- username
- email
- passwordHash
- role

The password is stored as a bcrypt hash and must never be returned to the client.

Authentication uses the existing session-based authentication system.

The session user is made available through `req.user`.

Roles:
- Admin: can view and manage all users.
- Customer: can view and manage only their own account.

## 3. Page Route

**GET `/users` and `/users-admin`**

- Requires authentication.
- Signed-out users are redirected to `/login`.
- Authenticated administrators can access the page and manage all users.
- Authenticated customers can access the page and manage only their own account.

The route will use the existing `requirePageLogin` middleware.

## 4. API Endpoints

All endpoints require authentication through `requireApiLogin`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/users` | Admin retrieves all users; customer retrieves own user information |
| GET | `/api/users/:id` | Retrieve one permitted user |
| PUT | `/api/users/:id` | Update a permitted user's information |
| DELETE | `/api/users/:id` | Delete a permitted user |

### Authorization rules

- Administrators can access, update, and delete any user.
- Customers can access, update, and delete only their own user record.
- Unauthorized access returns HTTP 403.
- Unauthenticated API requests return HTTP 401.

### Update fields

The API permits updates to:
- name
- username
- email
- password

The password must be hashed before storage.

### Expected responses

- 200: Successful request.
- 400: Invalid or empty update request.
- 401: Authentication required.
- 403: Permission denied.
- 404: User not found.

## 5. Client-Side Functionality

Create a User Admin Page and its JavaScript file.

The page will:
- Load user information using `GET /api/users`.
- Request ten users per page, sorted by username by default.
- Allow administrators to filter by role and search display names, usernames, and email addresses; filters reset pagination to the first page.
- Display all users to administrators.
- Display only the signed-in user's information to customers.
- Provide an edit form for permitted users.
- Allow permitted users to delete their accounts.
- Refresh the displayed user information after successful updates or deletions without reloading the entire page.
- Display appropriate success and error messages.

The implementation may follow the structure of the existing `public/js/bookings-admin.js` file.

## 6. Admin Dashboard Integration

Add a link to the User Admin Page in `src/views/admin-dashboard.ejs`.

The link will allow administrators to navigate to `/users-admin`.

## 7. Testing Plan

Verify the following:

1. Signed-out users are redirected to `/login` when accessing `/users-admin`.
2. An administrator can access the page and see all users.
3. A customer can access the page and see only their own information.
4. A customer cannot access another user's information.
5. An administrator can update another user's information.
6. A customer can update their own information.
7. A customer cannot update another user's information.
8. An administrator can delete another user's account.
9. A customer can delete their own account.
10. A customer cannot delete another user's account.
11. The page updates after editing without a full page refresh.
12. The page updates after deleting without a full page refresh.
13. Password hashes are never returned in API responses.
14. ESLint completes without errors.
