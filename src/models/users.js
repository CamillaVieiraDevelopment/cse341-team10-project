
import bcrypt from 'bcrypt';
import User from './schemas/users.js';

const createUser = async ({ name, username, email, password, role }) => {
    const normalizedName = name?.trim();
    const normalizedUsername = username?.toLowerCase().trim();
    const normalizedEmail = email?.toLowerCase().trim();

    const passwordHash = await bcrypt.hash(password, 12);

    return User.create({
        name: normalizedName,
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash,
        role,
    });
};

const findUserByEmail = async (email) => {
    return User.findOne({
        email: email.toLowerCase().trim(),
    }).populate('role');
};

const findUserByUsername = async (username) => {
    return User.findOne({
        username: username.toLowerCase().trim(),
    }).populate('role');
};

const verifyPassword = async (password, passwordHash) => {
    return bcrypt.compare(password, passwordHash);
};

const getAllUsers = async ({ page = 1, limit = 10 } = {}) => {
    const skip = (page - 1) * limit;

    const [users, totalItems] = await Promise.all([
        User.find({})
            .select('-passwordHash')
            .populate('role')
            .sort({ username: 1 })
            .skip(skip)
            .limit(limit)
            .lean(),

        User.countDocuments({})
    ]);

    return {
        users,
        pagination: {
            currentPage: page,
            pageSize: limit,
            totalItems,
            totalPages: Math.ceil(totalItems / limit)
        }
    };
};

const getUserById = async (id) => {
    return User.findById(id)
        .select('-passwordHash')
        .populate('role')
        .lean();
};

const updateUser = async (id, updates) => {
    const updateData = { ...updates };

    if (updateData.password) {
        updateData.passwordHash = await bcrypt.hash(updateData.password, 12);
        delete updateData.password;
    }

    return User.findByIdAndUpdate(id, updateData, {
        returnDocument: 'after',
        runValidators: true,
    })
        .select('-passwordHash')
        .populate('role')
        .lean();
};

const deleteUser = async (id) => {
    return User.findByIdAndDelete(id)
        .select('_id')
        .lean();
};

export {
    createUser,
    findUserByEmail,
    findUserByUsername,
    verifyPassword,
    getAllUsers,
    getUserById,
    updateUser,
    deleteUser,
};