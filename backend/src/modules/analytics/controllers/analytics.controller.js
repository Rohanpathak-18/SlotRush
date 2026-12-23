const ApiResponse = require('../../../utils/ApiResponse');
const analyticsService = require('../services/analytics.service');

async function overview(_request, response) {
  const overviewData = await analyticsService.getOverview();
  response
    .status(200)
    .json(new ApiResponse(200, { overview: overviewData }, 'Analytics retrieved'));
}

module.exports = { overview };
