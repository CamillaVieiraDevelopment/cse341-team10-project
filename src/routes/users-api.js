import { Router } from 'express';

import {
    getUsers,
    getUser,
    updateUserById,
    deleteUserById,
} from '../controllers/users.js';
import { requireApiLogin } from '../middleware/auth.js';

const router = Router();
router.use(requireApiLogin);


/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: Get users
 *     description: Retrieve users with pagination. Administrators can view all users, while regular users can view only their own account.
 *     tags: [Users]
 *     security:
 *       - sessionAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: The page number to retrieve.
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *         description: The number of users per page.
 *       - in: query
 *         name: role
 *         required: false
 *         schema:
 *           type: string
 *           enum: [admin, customer]
 *         description: Filter users by role. Administrators only.
 *       - in: query
 *         name: search
 *         required: false
 *         schema:
 *           type: string
 *           maxLength: 100
 *         description: Search users by name, username, or email. Administrators only.
 *     responses:
 *       200:
 *         description: Users and pagination metadata.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 users:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       name:
 *                         type: string
 *                       username:
 *                         type: string
 *                       email:
 *                         type: string
 *                       role:
 *                         type: object
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     currentPage:
 *                       type: integer
 *                     pageSize:
 *                       type: integer
 *                     totalItems:
 *                       type: integer
 *                     totalPages:
 *                       type: integer
 *       400:
 *         description: Invalid page or limit value.
 *       401:
 *         description: Authentication required.
 */
router.get('/', getUsers);
router.get('/:id', getUser);
router.put('/:id', updateUserById);
router.delete('/:id', deleteUserById);

export default router;