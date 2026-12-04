import { Router } from 'express';
import {
    getAllSchedulesHandler,
    getScheduleByIdHandler
} from '../controllers/schedules.js';

const router = Router();

router.get('/', getAllSchedulesHandler);
router.get('/:id', getScheduleByIdHandler);

export default router;
