import { getDb } from '../db/connect.js';

export async function getAllSchedulesHandler(req, res) {
    try {
        const db = getDb();

        const schedules = await db.collection('schedules')
            .find({})
            .sort({ id: 1 })
            .toArray();

        return res.status(200).json(schedules);
    } catch (error) {
        console.error('Error retrieving schedules:', error);

        return res.status(500).json({
            message: 'An error occurred while retrieving schedules.'
        });
    }
}

export async function getScheduleByIdHandler(req, res) {
    try {
        const scheduleId = Number(req.params.id);

        if (!Number.isInteger(scheduleId) || scheduleId < 1) {
            return res.status(400).json({
                message: 'Invalid schedule ID.'
            });
        }

        const db = getDb();

        const schedule = await db.collection('schedules')
            .findOne({ id: scheduleId });

        if (!schedule) {
            return res.status(404).json({
                message: 'Schedule not found.'
            });
        }

        return res.status(200).json(schedule);
    } catch (error) {
        console.error('Error retrieving schedule:', error);

        return res.status(500).json({
            message: 'An error occurred while retrieving schedule.'
        });
    }
}
