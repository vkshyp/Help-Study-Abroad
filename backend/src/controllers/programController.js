const Program = require("../models/Program");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");
const {
  buildPagination,
  parseBoolean,
  parseNumber,
} = require("../utils/query");

const listPrograms = asyncHandler(async (req, res) => {
  const {
    country,
    degreeLevel,
    intake,
    field,
    minIelts,
    q,
    maxTuition,
    scholarshipAvailable,
    stem,
    sortBy = "relevance",
    page = 1,
    limit = 10,
  } = req.query;

  const filters = {};

  if (country) {
    filters.country = country;
  }

  if (degreeLevel) {
    filters.degreeLevel = degreeLevel;
  }

  if (field) {
    filters.field = field;
  }

  if (intake) {
    filters.intakes = intake;
  }

  const maxBudget = parseNumber(maxTuition);
  if (maxBudget !== undefined) {
    filters.tuitionFeeUsd = { $lte: maxBudget };
  }

  const minimumIeltsScore = parseNumber(minIelts);
  if (minimumIeltsScore !== undefined) {
    filters.minimumIelts = { $lte: minimumIeltsScore };
  }

  const scholarshipFlag = parseBoolean(scholarshipAvailable);
  if (typeof scholarshipFlag === "boolean") {
    filters.scholarshipAvailable = scholarshipFlag;
  }

  const stemFlag = parseBoolean(stem);
  if (typeof stemFlag === "boolean") {
    filters.stem = stemFlag;
  }

  if (q) {
    filters.$or = [
      { title: { $regex: q, $options: "i" } },
      { universityName: { $regex: q, $options: "i" } },
      { field: { $regex: q, $options: "i" } },
    ];
  }

  const { pageNumber, pageSize, skip } = buildPagination(page, limit);

  const sortMap = {
    tuitionAsc: { tuitionFeeUsd: 1 },
    tuitionDesc: { tuitionFeeUsd: -1 },
    latest: { createdAt: -1 },
    relevance: { scholarshipAvailable: -1, tuitionFeeUsd: 1 },
  };

  const [items, total] = await Promise.all([
    Program.find(filters)
      .sort(sortMap[sortBy] || sortMap.relevance)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    Program.countDocuments(filters),
  ]);

  return sendSuccess(res, 200, items, {
    filters: {
      country: country || null,
      degreeLevel: degreeLevel || null,
      intake: intake || null,
      field: field || null,
      maxTuition: maxBudget ?? null,
      minIelts: minimumIeltsScore ?? null,
      scholarshipAvailable:
        typeof scholarshipFlag === "boolean" ? scholarshipFlag : null,
      stem: typeof stemFlag === "boolean" ? stemFlag : null,
      q: q || null,
      sortBy,
    },
    pagination: {
      page: pageNumber,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
});

module.exports = {
  listPrograms,
};
