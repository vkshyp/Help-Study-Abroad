const jwt = require("jsonwebtoken");

const env = require("../config/env");

function buildAuthToken(student) {
  return jwt.sign(
    {
      role: student.role,
      email: student.email,
    },
    env.jwtSecret,
    {
      subject: student._id.toString(),
      expiresIn: env.jwtExpiresIn,
    }
  );
}

function sanitizeStudent(student) {
  return {
    id: student._id,
    fullName: student.fullName,
    email: student.email,
    role: student.role,
    targetCountries: student.targetCountries,
    interestedFields: student.interestedFields,
    preferredIntake: student.preferredIntake,
    maxBudgetUsd: student.maxBudgetUsd,
    englishTest: student.englishTest,
    profileComplete: student.profileComplete,
    createdAt: student.createdAt,
    updatedAt: student.updatedAt,
  };
}

module.exports = {
  buildAuthToken,
  sanitizeStudent,
};
