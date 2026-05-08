const Student = require("../models/Student");
const asyncHandler = require("../utils/asyncHandler");
const { buildAuthToken, sanitizeStudent } = require("../utils/auth");
const { sendSuccess } = require("../utils/apiResponse");
const HttpError = require("../utils/httpError");
const { ensureRequiredFields } = require("../utils/validators");

const register = asyncHandler(async (req, res) => {
  ensureRequiredFields(req.body, ["fullName", "email", "password"]);

  const normalizedEmail = String(req.body.email).toLowerCase().trim();
  const existingStudent = await Student.findOne({ email: normalizedEmail });

  if (existingStudent) {
    throw new HttpError(409, "An account already exists for this email.");
  }

  const student = await Student.create({
    fullName: req.body.fullName,
    email: normalizedEmail,
    password: req.body.password,
    role: req.body.role || "student",
    targetCountries: req.body.targetCountries || [],
    interestedFields: req.body.interestedFields || [],
    preferredIntake: req.body.preferredIntake || "",
    maxBudgetUsd: req.body.maxBudgetUsd || 0,
    englishTest: req.body.englishTest || {},
    profileComplete: Boolean(req.body.profileComplete),
  });

  return sendSuccess(
    res,
    201,
    {
      token: buildAuthToken(student),
      user: sanitizeStudent(student),
    },
    { message: "Registration successful." }
  );
});

const login = asyncHandler(async (req, res) => {
  ensureRequiredFields(req.body, ["email", "password"]);

  const student = await Student.findOne({
    email: String(req.body.email).toLowerCase().trim(),
  });

  if (!student || !(await student.comparePassword(req.body.password))) {
    throw new HttpError(401, "Invalid email or password.");
  }

  return sendSuccess(
    res,
    200,
    {
      token: buildAuthToken(student),
      user: sanitizeStudent(student),
    },
    { message: "Login successful." }
  );
});

const me = asyncHandler(async (req, res) => {
  return sendSuccess(res, 200, sanitizeStudent(req.user));
});

const updateMe = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.user._id);

  if (!student) {
    throw new HttpError(404, "Authenticated user no longer exists.");
  }

  const {
    fullName,
    targetCountries,
    interestedFields,
    preferredIntake,
    maxBudgetUsd,
    englishTest,
    profileComplete,
  } = req.body;

  if (fullName !== undefined) {
    student.fullName = fullName;
  }

  if (Array.isArray(targetCountries)) {
    student.targetCountries = targetCountries;
  }

  if (Array.isArray(interestedFields)) {
    student.interestedFields = interestedFields;
  }

  if (preferredIntake !== undefined) {
    student.preferredIntake = preferredIntake;
  }

  if (maxBudgetUsd !== undefined) {
    student.maxBudgetUsd = Number(maxBudgetUsd) || 0;
  }

  if (englishTest && typeof englishTest === "object") {
    student.englishTest = {
      exam: englishTest.exam || student.englishTest?.exam || "IELTS",
      score: Number(englishTest.score) || 0,
    };
  }

  if (profileComplete !== undefined) {
    student.profileComplete = Boolean(profileComplete);
  }

  await student.save();

  return sendSuccess(res, 200, sanitizeStudent(student), {
    message: "Profile updated successfully.",
  });
});

module.exports = {
  register,
  login,
  me,
  updateMe,
};
