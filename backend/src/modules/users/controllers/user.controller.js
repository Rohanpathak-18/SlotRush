const ApiResponse = require('../../../utils/ApiResponse');
const userService = require('../services/user.service');

async function list(request, response) {
  const result = await userService.listUsers(request.query);
  response.status(200).json(new ApiResponse(200, result, 'Users retrieved'));
}

async function updateRole(request, response) {
  const user = await userService.updateUserRole({
    userId: request.params.userId,
    actorId: request.user.id,
    role: request.body?.role,
  });
  response.status(200).json(new ApiResponse(200, { user }, 'User role updated'));
}

module.exports = { list, updateRole };
