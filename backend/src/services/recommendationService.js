const Program = require("../models/Program");
const Student = require("../models/Student");
const HttpError = require("../utils/httpError");

async function buildProgramRecommendations(studentId) {
  const student = await Student.findById(studentId).lean();

  if (!student) {
    throw new HttpError(404, "Student not found.");
  }

  const targetCountries = student.targetCountries || [];
  const interestedFields = student.interestedFields || [];
  const preferredIntake = student.preferredIntake || null;
  const budget = student.maxBudgetUsd || 0;
  const englishScore = student.englishTest?.score || 0;

  const recommendations = await Program.aggregate([
    {
      $match: {
        ...(targetCountries.length ? { country: { $in: targetCountries } } : {}),
      },
    },
    {
      $addFields: {
        countryMatch: { $cond: [{ $in: ["$country", targetCountries] }, 35, 0] },
        fieldMatch: {
          $cond: [
            {
              $gt: [
                {
                  $size: {
                    $filter: {
                      input: interestedFields,
                      as: "interest",
                      cond: {
                        $regexMatch: {
                          input: { $toLower: "$field" },
                          regex: { $toLower: "$$interest" },
                        },
                      },
                    },
                  },
                },
                0,
              ],
            },
            30,
            0,
          ],
        },
        budgetMatch: {
          $cond: [{ $lte: ["$tuitionFeeUsd", budget] }, 20, 0],
        },
        intakeMatch: {
          $cond: [
            {
              $and: [
                { $ne: [preferredIntake, null] },
                { $in: [preferredIntake, "$intakes"] },
              ],
            },
            10,
            0,
          ],
        },
        ieltsMatch: {
          $cond: [{ $lte: ["$minimumIelts", englishScore] }, 5, 0],
        },
      },
    },
    {
      $addFields: {
        matchScore: {
          $add: [
            "$countryMatch",
            "$fieldMatch",
            "$budgetMatch",
            "$intakeMatch",
            "$ieltsMatch",
          ],
        },
        reasons: {
          $concatArrays: [
            {
              $cond: [
                { $gt: ["$countryMatch", 0] },
                [{ label: "country", message: "Preferred country match" }],
                [],
              ],
            },
            {
              $cond: [
                { $gt: ["$fieldMatch", 0] },
                [{ label: "field", message: "Field of study alignment" }],
                [],
              ],
            },
            {
              $cond: [
                { $gt: ["$budgetMatch", 0] },
                [{ label: "budget", message: "Fits stated tuition budget" }],
                [],
              ],
            },
            {
              $cond: [
                { $gt: ["$intakeMatch", 0] },
                [{ label: "intake", message: "Preferred intake available" }],
                [],
              ],
            },
            {
              $cond: [
                { $gt: ["$ieltsMatch", 0] },
                [{ label: "ielts", message: "IELTS score meets requirement" }],
                [],
              ],
            },
          ],
        },
      },
    },
    { $sort: { matchScore: -1, scholarshipAvailable: -1, tuitionFeeUsd: 1 } },
    { $limit: 5 },
    {
      $project: {
        countryMatch: 0,
        fieldMatch: 0,
        budgetMatch: 0,
        intakeMatch: 0,
        ieltsMatch: 0,
      },
    },
  ]);

  return {
    data: {
      student: {
        id: student._id,
        fullName: student.fullName,
        targetCountries,
        interestedFields,
        preferredIntake,
        maxBudgetUsd: budget,
        englishTest: student.englishTest,
      },
      recommendations,
    },
    meta: {
      generatedWith: "mongodb-aggregation",
      criteria: ["country", "field", "budget", "intake", "ielts"],
    },
  };
}

module.exports = {
  buildProgramRecommendations,
};
