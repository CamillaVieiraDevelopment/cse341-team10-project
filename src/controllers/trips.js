
import {
    getAllTrips,
    getTripById,
    updateTrip,
    deleteTrip,
} from '../models/trips.js';
import { getDb } from '../db/connect.js';

// API Controllers

const getAllTripsHandler = async (req, res) => {
    try {
        const { page = '1', limit = '10' } = req.query;

        const isValidPositiveInteger = (value) =>
            typeof value === 'string' &&
            /^\d+$/.test(value) &&
            Number.isSafeInteger(Number(value)) &&
            Number(value) > 0;

        if (!isValidPositiveInteger(page) || !isValidPositiveInteger(limit)) {
            return res.status(400).json({
                message: 'Page and limit must be positive integers.'
            });
        }

        const currentPage = Number(page);
        const pageSize = Number(limit);

        if (pageSize > 50) {
            return res.status(400).json({
                message: 'Limit cannot exceed 50.'
            });
        }

        const result = await getAllTrips({
            page: currentPage,
            limit: pageSize
        });

        return res.status(200).json(result);
    } catch (error) {
        console.error('Error retrieving trips:', error);

        return res.status(500).json({
            message: 'An error occurred while retrieving trips.'
        });
    }
};

const getTripByIdHandler = async (req, res) => {
    try {
        const { id } = req.params;
        const trip = await getTripById(id);

        if (!trip) {
            return res.status(404).json({
                message: 'Trip not found.'
            });
        }

        return res.status(200).json(trip);
    } catch (error) {
        console.error('Error retrieving trip:', error);

        return res.status(500).json({
            message: 'An error occurred while retrieving the trip.'
        });
    }
};

const getTripSchedulesHandler = async (req, res) => {
    try {
        const { id } = req.params;
        const db = getDb();
        const { month } = req.query;
        const scheduleQuery = { tripId: id, status: true };

        if (month !== undefined) {
            if (
                typeof month !== 'string' ||
                !/^\d+$/.test(month) ||
                !Number.isSafeInteger(Number(month)) ||
                Number(month) < 1 ||
                Number(month) > 12
            ) {
                return res.status(400).json({
                    message: 'Month must be an integer between 1 and 12.'
                });
            }

            const monthNumber = Number(month);
            const trip = await db.collection('trips').findOne(
                { id },
                { projection: { operatingMonths: 1 } }
            );

            if (
                Array.isArray(trip?.operatingMonths) &&
                !trip.operatingMonths.includes(monthNumber)
            ) {
                return res.status(200).json([]);
            }

            scheduleQuery.$or = [
                { month: monthNumber },
                { month: { $exists: false } }
            ];
        }

        const schedules = await db.collection('schedules')
            .find(scheduleQuery)
            .sort({ departureTime: 1 })
            .toArray();

        return res.status(200).json(schedules);
    } catch (error) {
        console.error('Error retrieving trip schedules:', error);

        return res.status(500).json({
            message: 'An error occurred while retrieving trip schedules.'
        });
    }
};

// EJS Controllers

const getTripsListPage = (req, res) => {
    res.render('trips/list', {
        title: 'Scenic Train Trips'
    });
};

const getTripDetailsPage = (req, res) => {
    res.render('trips/details', {
        title: 'Trip Details'
    });
};

const getStationsHandler = async (req, res) => {
    try {
        const db = getDb();
        const stations = await db.collection('stations')
            .find({}, { projection: { _id: 0 } })
            .sort({ name: 1 })
            .toArray();
        return res.status(200).json(stations);
    } catch (error) {
        console.error('Error retrieving stations:', error);
        return res.status(500).json({
            message: 'An error occurred while retrieving stations.',
        });
    }
};

const updateTripHandler = async (req, res) => {
    try {
        const { id } = req.params;
        const existing = await getTripById(id);
        if (!existing) {
            return res.status(404).json({ message: 'Trip not found.' });
        }

        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return res.status(400).json({ message: 'A trip update object is required.' });
        }

        const allowed = new Set([
            'name', 'description', 'region', 'startStation', 'endStation',
            'duration', 'distance', 'highlights', 'bestSeason',
            'operatingMonths', 'imageUrl', 'scheduleIds',
        ]);
        const keys = Object.keys(req.body);
        if (keys.length === 0 || keys.some((key) => !allowed.has(key))) {
            return res.status(400).json({ message: 'Provide at least one supported trip field to update.' });
        }

        const updates = { ...req.body };
        if (updates.distance !== undefined) {
            updates.distance = Number(updates.distance);
            if (!Number.isFinite(updates.distance) || updates.distance < 0) {
                return res.status(400).json({ message: 'Distance must be a non-negative number.' });
            }
        }

        if (updates.operatingMonths !== undefined) {
            if (!Array.isArray(updates.operatingMonths) ||
                updates.operatingMonths.some((month) => !Number.isInteger(Number(month)) ||
                    Number(month) < 1 || Number(month) > 12)) {
                return res.status(400).json({ message: 'Operating months must contain numbers from 1 to 12.' });
            }
            updates.operatingMonths = updates.operatingMonths.map(Number);
        }

        const scheduleIds = updates.scheduleIds;
        delete updates.scheduleIds;

        const updated = await updateTrip(id, updates);
        if (!updated) {
            return res.status(404).json({ message: 'Trip not found.' });
        }

        if (scheduleIds !== undefined) {
            if (!Array.isArray(scheduleIds) ||
                scheduleIds.some((scheduleId) => !Number.isInteger(Number(scheduleId)))) {
                return res.status(400).json({ message: 'Schedule IDs must be an array of integers.' });
            }

            const db = getDb();
            const ids = scheduleIds.map(Number);
            await db.collection('schedules').updateMany(
                { tripId: id },
                { $set: { tripId: null } }
            );
            await db.collection('schedules').updateMany(
                { id: { $in: ids } },
                { $set: { tripId: id } }
            );
        }

        return res.status(200).json(updated);
    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({ message: 'The supplied trip information is invalid.' });
        }
        console.error('Error updating trip:', error);
        return res.status(500).json({ message: 'An error occurred while updating the trip.' });
    }
};

const deleteTripHandler = async (req, res) => {
    try {
        const deleted = await deleteTrip(req.params.id);
        if (!deleted) {
            return res.status(404).json({ message: 'Trip not found.' });
        }

        const db = getDb();
        await db.collection('schedules').updateMany(
            { tripId: req.params.id },
            { $set: { tripId: null } }
        );
        return res.status(204).send();
    } catch (error) {
        console.error('Error deleting trip:', error);
        return res.status(500).json({ message: 'An error occurred while deleting the trip.' });
    }
};

const getTripsAdminPage = (req, res) => {
    return res.render('trips-admin', {
        title: 'Trips Admin',
    });
};

export {
    getAllTripsHandler,
    getTripByIdHandler,
    getTripSchedulesHandler,
    getTripsListPage,
    getTripDetailsPage,
    getStationsHandler,
    updateTripHandler,
    deleteTripHandler,
    getTripsAdminPage,
};
