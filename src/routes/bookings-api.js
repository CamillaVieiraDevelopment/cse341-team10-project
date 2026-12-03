import { Router } from "express";
import {
  getAllBookings,
  updateBookingHandler,
  deleteBookingHandler,
} from "../controllers/bookings.js";
import { requireApiRole } from "../middleware/auth.js";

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
 *     summary: Retrieve all bookings
 *     description: Only administrators can retrieve all bookings.
 *     tags: [Bookings]
 *     responses:
 *       200:
 *         description: Bookings retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/Booking"
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Administrator role required.
 *       500:
 *         description: Internal server error.
 */
router.get("/", requireApiRole("admin"), getAllBookings);

/**
 * @swagger
 * /api/bookings/{id}:
 *   put:
 *     summary: Update a booking
 *     description: Only administrators can update bookings. The ticket class and selected day must be available for the booking schedule.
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
 *         description: Administrator role required.
 *       404:
 *         description: Booking or trip not found.
 *       500:
 *         description: Internal server error.
 */
router.put("/:id", requireApiRole("admin"), updateBookingHandler);

/**
 * @swagger
 * /api/bookings/{id}:
 *   delete:
 *     summary: Delete a booking
 *     description: Only administrators can delete bookings.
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
 *         description: Administrator role required.
 *       404:
 *         description: Booking not found.
 *       500:
 *         description: Internal server error.
 */
router.delete("/:id", requireApiRole("admin"), deleteBookingHandler);

export default router;