const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const getHealth = asyncHandler(async (req, res) => {
  return sendSuccess(res, 200, {
    service: "waygood-evaluation-api",
    timestamp: new Date().toISOString(),
    status: "ok",
  });
});

module.exports = {
  getHealth,
};
