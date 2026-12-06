import {
    getAllUsers,
    getUserById,
    updateUser,
    deleteUser,
} from '../models/users.js';

const getUsers = async (req, res, next) => {
    try {
        if (req.user.role === 'admin') {
            const users = await getAllUsers();

            return res.status(200).json({
                users,
            });
        }

        const user = await getUserById(req.user.id);

        if (!user) {
            return res.status(404).json({
                message: 'User not found.',
            });
        }

        return res.status(200).json({
            users: [user],
        });
    } catch (error) {
        return next(error);
    }
};

const getUser = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (
            req.user.role !== 'admin' &&
            req.user.id !== id
        ) {
            return res.status(403).json({
                message: 'You do not have permission to access this user.',
            });
        }

        const user = await getUserById(id);

        if (!user) {
            return res.status(404).json({
                message: 'User not found.',
            });
        }

        return res.status(200).json({
            user,
        });
    } catch (error) {
        return next(error);
    }
};

const updateUserById = async (req, res, next) => {
    try {
        const { id } = req.params;
        const updates = req.body || {};

        if (
            req.user.role !== 'admin' &&
            req.user.id !== id
        ) {
            return res.status(403).json({
                message: 'You do not have permission to update this user.',
            });
        }

        const allowedFields = [
            'name',
            'username',
            'email',
            'password',
        ];

        const updateData = {};

        for (const field of allowedFields) {
            if (updates[field] !== undefined) {
                updateData[field] = updates[field];
            }
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({
                message: 'No valid fields provided for update.',
            });
        }

        const user = await updateUser(id, updateData);

        if (!user) {
            return res.status(404).json({
                message: 'User not found.',
            });
        }

        return res.status(200).json({
            message: 'User updated successfully.',
            user,
        });
    } catch (error) {
        return next(error);
    }
};

const deleteUserById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (
            req.user.role !== 'admin' &&
            req.user.id !== id
        ) {
            return res.status(403).json({
                message: 'You do not have permission to delete this user.',
            });
        }

        const user = await deleteUser(id);

        if (!user) {
            return res.status(404).json({
                message: 'User not found.',
            });
        }

        return res.status(200).json({
            message: 'User deleted successfully.',
        });
    } catch (error) {
        return next(error);
    }
};

export {
    getUsers,
    getUser,
    updateUserById,
    deleteUserById,
};