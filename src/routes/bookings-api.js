import { Router } from "express";
import {
  getAllBookings,
  updateBookingHandler,
  deleteBookingHandler,
} from "../controllers/bookings.js";
import { requireApiLogin } from "../middleware/auth.js";

const router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     Booking:
 *       type: object
 *       required:
 *         - id
 *         - userId
 *         - scheduleId
 *         - tripId
 *         - ticketClass
 *         - selectedDay
 *         - pricePerTicket
 *         - totalPrice
 *         - passengers
 *       properties:
 *         id:
 *           type: string
 *           description: Unique confirmation code for the booking.
 *         userId:
 *           type: string
 *           description: ID of the authenticated user who made the booking.
 *         scheduleId:
 *           type: integer
 *           description: ID of the schedule that was booked.
 *           example: 1
 *         tripId:
 *           type: string
 *           description: ID of the trip that was booked.
 *           example: alpine-panorama
 *         ticketClass:
 *           type: string
 *           description: Code of the selected ticket class.
 *           example: standard
 *         selectedDay:
 *           type: string
 *           description: Selected operating day.
 *           example: monday
 *         pricePerTicket:
 *           type: number
 *           description: Price for one passenger's ticket.
 *           example: 12000
 *         totalPrice:
 *           type: number
 *           description: Total booking price for all passengers.
 *           example: 24000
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
 *                 example: "+1 555-0100"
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
 *       500:
 *         description: Internal server error.
 */
router.get("/", requireApiLogin, getAllBookings);

/**
 * @swagger
 * /api/bookings/{id}:
 *   put:
 *     summary: Update a booking
 *     description: Administrators can update any booking. Other signed-in users can update only bookings where one of the passengers has their email. The ticket class and selected day must be available for the booking schedule.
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
 *                 example: standard
 *               selectedDay:
 *                 type: string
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
 *         description: Booking updated successfully.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/Booking"
 *       400:
 *         description: Missing or invalid booking fields.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: The signed-in user is neither an administrator nor a passenger on this booking.
 *       404:
 *         description: Booking or trip not found.
 *       500:
 *         description: Internal server error.
 */
router.put("/:id", requireApiLogin, updateBookingHandler);

/**
 * @swagger
 * /api/bookings/{id}:
 *   delete:
 *     summary: Delete a booking
 *     description: Administrators can delete any booking. Other signed-in users can delete only bookings where one of the passengers has their email.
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
 *         description: Booking deleted successfully.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: The signed-in user is neither an administrator nor a passenger on this booking.
 *       404:
 *         description: Booking not found.
 *       500:
 *         description: Internal server error.
 */
router.delete("/:id", requireApiLogin, deleteBookingHandler);

export default router;