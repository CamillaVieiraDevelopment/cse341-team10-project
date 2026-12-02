import { Router } from 'express';
import {
    getAllBookings,
    updateBookingHandler,
    deleteBookingHandler,
} from '../controllers/bookings.js';
import { requireApiLogin } from '../middleware/auth.js';

const router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     Booking:
 *       type: object
 *       required:
 *         - id
 *         - scheduleId
 *         - tripId
 *         - ticketClass
 *         - selectedDay
 *         - passengers
 *       properties:
 *         id:
 *           type: string
 *           description: Unique confirmation code for the booking.
 *         userId:
 *           type: string
 *           description: Id of the user who made the booking.
 *         scheduleId:
 *           type: integer
 *           description: Id of the schedule that was booked.
 *           example: 1
 *         tripId:
 *           type: string
 *           description: Id of the trip that was booked.
 *           example: alpine-panorama
 *         ticketClass:
 *           type: string
 *           description: Code of the ticket class that was selected.
 *         selectedDay:
 *           type: string
 *           description: Day of the week that was selected.
 *           example: monday
 *         passengers:
 *           type: array
 *           minItems: 1
 *           maxItems: 8
 *           items:
 *             type: object
 *             required:
 *               - firstName
 *               - lastName
 *               - email
 *               - phone
 *             properties:
 *               firstName:
 *                 type: string
 *                 example: Jane
 *               lastName:
 *                 type: string
 *                 example: Smith
 *               email:
 *                 type: string
 *                 example: jane.smith@example.com
 *               phone:
 *                 type: string
 *                 example: '+1 555-0100'
 *         createdAt:
 *           type: string
 *           format: date-time
 *           readOnly: true
 *         updatedAt:
 *           type: string
 *           format: date-time
 *           readOnly: true
 */

/**
 * @swagger
 * /api/bookings:
 *   get:
 *     summary: Retrieve a page of bookings
 *     description: Admins receive every booking. Other signed-in users receive only the bookings where one of the passengers has their email. Results are paginated and sorted by booking date, newest first by default.
 *     tags: [Bookings]
 *     parameters:
 *       - in: query
 *         name: page
 *         description: Page number, starting at 1.
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: pageSize
 *         description: Number of bookings per page.
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *       - in: query
 *         name: order
 *         description: Sort direction for the booking date.
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: A page of bookings, with paging details.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 items:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Booking'
 *                 page:
 *                   type: integer
 *                   example: 1
 *                 pageSize:
 *                   type: integer
 *                   example: 10
 *                 totalItems:
 *                   type: integer
 *                   example: 23
 *                 totalPages:
 *                   type: integer
 *                   example: 3
 *                 order:
 *                   type: string
 *                   example: desc
 *       400:
 *         description: An invalid page, pageSize, or order value.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: pageSize must be a whole number from 1 to 50.
 *       401:
 *         description: Authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Authentication required.
 *       500:
 *         description: Internal server error.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: An error occurred while retrieving bookings.
 */
router.get('/', requireApiLogin, getAllBookings);

/**
 * @swagger
 * /api/bookings/{id}:
 *   put:
 *     summary: Update a booking 
 *     description: Updates the ticket class, day, and passengers of a booking. Admins can update any booking. Other users can update only bookings where they are a passenger. The ticket class must be one of the known class codes, and the day must be one the booking's schedule operates on. Both are case-insensitive.
 *     tags: [Bookings]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Confirmation code of the booking.
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - ticketClass
 *               - selectedDay
 *               - passengers
 *             properties:
 *               ticketClass:
 *                 type: string
 *                 description: One of the class codes in the ticket classes collection.
 *                 example: standard
 *               selectedDay:
 *                 type: string
 *                 description: One of the operating days of the booking's schedule.
 *                 example: monday
 *               passengers:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 8
 *                 items:
 *                   type: object
 *                   required:
 *                     - firstName
 *                     - lastName
 *                     - email
 *                     - phone
 *                   properties:
 *                     firstName:
 *                       type: string
 *                     lastName:
 *                       type: string
 *                     email:
 *                       type: string
 *                     phone:
 *                       type: string
 *     responses:
 *       200:
 *         description: The updated booking.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Booking'
 *       400:
 *         description: Missing or invalid booking fields, an unknown ticketClass, or a selectedDay that the booking's schedule does not run on.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: The signed-in user is not an admin or a passenger on this booking.
 *       404:
 *         description: Booking not found.
 *       500:
 *         description: Internal server error.
 */
router.put('/:id', requireApiLogin, updateBookingHandler);

/**
 * @swagger
 * /api/bookings/{id}:
 *   delete:
 *     summary: Delete a booking
 *     description: Admins can delete any booking. Other users can delete only bookings where they are a passenger.
 *     tags: [Bookings]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Confirmation code of the booking.
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Booking deleted.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: The signed-in user is not an admin or a passenger on this booking.
 *       404:
 *         description: Booking not found.
 *       500:
 *         description: Internal server error.
 */
router.delete('/:id', requireApiLogin, deleteBookingHandler);

export default router;