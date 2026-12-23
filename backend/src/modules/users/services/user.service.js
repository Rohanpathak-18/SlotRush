const mongoose = require('mongoose');
const User = require('../models/User');
const ApiError = require('../../../utils/ApiError');

async function listUsers(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 25));
  const filter = {};
  if (['user', 'admin'].includes(query.role)) filter.role = query.role;
  if (typeof query.q === 'string' && query.q.trim()) {
    const escaped = query.q
      .trim()
      .slice(0, 80)
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ];
  }
  const [items, totalItems] = await Promise.all([
    User.find(filter)
      .select('name email role createdAt')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);
  return {
    items,
    pagination: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
  };
}

async function updateUserRole({ userId, actorId, role }) {
  if (!mongoose.isValidObjectId(userId)) throw new ApiError(400, 'A valid user is required');
  if (!['user', 'admin'].includes(role)) throw new ApiError(400, 'Role must be user or admin');
  if (userId === actorId && role !== 'admin')
    throw new ApiError(409, 'You cannot remove your own admin access');
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { role } },
    { new: true, runValidators: true }
  ).select('name email role createdAt');
  if (!user) throw new ApiError(404, 'User not found');
  return user;
}

module.exports = { listUsers, updateUserRole };
