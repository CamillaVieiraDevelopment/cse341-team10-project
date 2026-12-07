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

router.get('/', getUsers);
router.get('/:id', getUser);
router.put('/:id', updateUserById);
router.delete('/:id', deleteUserById);

export default router;