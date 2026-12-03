
import { Router } from 'express';
import {
    getAllTripsHandler,
    getTripByIdHandler,
    getTripSchedulesHandler,
    createTripHandler,
    updateTripHandler,
    deleteTripHandler
} from '../controllers/trips.js';
import { requireApiRole } from '../middleware/auth.js';

const router = Router();

/**
 * @swagger
 * /api/trips:
 *   get:
 *     summary: Retrieve trips with pagination
 *     description: Returns a paginated list of available train trips.
 *     tags: [Trips]
 *     parameters:
 *       - in: query
 *         name: page
 *         required: false
 *         description: Page number (defaults to 1).
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         required: false
 *         description: Number of trips per page (defaults to 10, maximum 50).
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *     responses:
 *       200:
 *         description: Paginated list of trips retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 trips:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Trip'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     currentPage:
 *                       type: integer
 *                       example: 1
 *                     pageSize:
 *                       type: integer
 *                       example: 10
 *                     totalItems:
 *                       type: integer
 *                       example: 25
 *                     totalPages:
 *                       type: integer
 *                       example: 3
 *       400:
 *         description: Invalid pagination parameters.
 *       500:
 *         description: Internal server error.
 */
router.get('/', getAllTripsHandler);

/**
 * @swagger
 * /api/trips/{id}/schedules:
 *   get:
 *     summary: Retrieve schedules for a specific trip
 *     description: Returns all active schedules for a specific train trip, ordered by departure time.
 *     tags: [Trips]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Unique identifier of the trip.
 *         schema:
 *           type: string
 *         example: sakura-valley
 *     responses:
 *       200:
 *         description: Active schedules retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *       500:
 *         description: Internal server error.
 */
router.get('/:id/schedules', getTripSchedulesHandler);

/**
 * @swagger
 * /api/trips/{id}:
 *   get:
 *     summary: Retrieve a trip by ID
 *     description: Returns the details of a specific train trip.
 *     tags: [Trips]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Unique identifier of the trip.
 *         schema:
 *           type: string
 *         example: alpine-panorama
 *     responses:
 *       200:
 *         description: Trip retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Trip'
 *       404:
 *         description: Trip not found.
 *       500:
 *         description: Internal server error.
 */
router.get('/:id', getTripByIdHandler);

/**
 * @swagger
 * /api/trips:
 *   post:
 *     summary: Create a new trip
 *     description: Creates a train trip. Requires admin authorization.
 *     tags: [Trips]
 *     security:
 *       - sessionAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Trip'
 *     responses:
 *       201:
 *         description: Trip created successfully.
 *       400:
 *         description: Invalid trip data.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin authorization required.
 *       409:
 *         description: A trip with this ID already exists.
 *       500:
 *         description: Internal server error.
 */
router.post('/', requireApiRole('admin'), createTripHandler);

/**
 * @swagger
 * /api/trips/{id}:
 *   put:
 *     summary: Update an existing trip
 *     description: Updates the information of a train trip. Requires admin authorization.
 *     tags: [Trips]
 *     security:
 *       - sessionAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Unique identifier of the trip.
 *         schema:
 *           type: string
 *         example: alpine-panorama
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Trip updated successfully.
 *       400:
 *         description: Invalid trip data.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin authorization required.
 *       404:
 *         description: Trip not found.
 *       500:
 *         description: Internal server error.
 */
router.put('/:id', requireApiRole('admin'), updateTripHandler);

/**
 * @swagger
 * /api/trips/{id}:
 *   delete:
 *     summary: Delete an existing trip
 *     description: Deletes a trip if it has no associated schedules or bookings. Requires admin authorization.
 *     tags: [Trips]
 *     security:
 *       - sessionAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Unique identifier of the trip.
 *         schema:
 *           type: string
 *         example: alpine-panorama
 *     responses:
 *       200:
 *         description: Trip deleted successfully.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin authorization required.
 *       404:
 *         description: Trip not found.
 *       409:
 *         description: Trip has associated schedules or bookings.
 *       500:
 *         description: Internal server error.
 */
router.delete('/:id', requireApiRole('admin'), deleteTripHandler);

export default router;
