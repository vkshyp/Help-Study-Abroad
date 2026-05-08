const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");
const HttpError = require("../utils/httpError");
const { buildProgramRecommendations } = require("../services/recommendationService");

const getRecommendations = asyncHandler(async (req, res) => {
  const { studentId } = req.params;

  if (req.user.role === "student" && req.user._id.toString() !== studentId) {
    throw new HttpError(
      403,
      "You are not allowed to view recommendations for this student."
    );
  }

  const payload = await buildProgramRecommendations(studentId);

  return sendSuccess(res, 200, payload.data, payload.meta);
});

module.exports = {
  getRecommendations,
};
