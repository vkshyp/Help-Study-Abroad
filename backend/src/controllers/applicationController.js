const Application = require("../models/Application");
const Program = require("../models/Program");
const cacheService = require("../services/cacheService");
const { validStatusTransitions } = require("../config/constants");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");
const HttpError = require("../utils/httpError");
const { ensureRequiredFields } = require("../utils/validators");

const listApplications = asyncHandler(async (req, res) => {
  const { studentId, status } = req.query;
  const filters = {};

  if (req.user.role === "student") {
    filters.student = req.user._id;
  } else if (studentId) {
    filters.student = studentId;
  }

  if (status) {
    filters.status = status;
  }

  const applications = await Application.find(filters)
    .populate("student", "fullName email role")
    .populate("program", "title degreeLevel tuitionFeeUsd")
    .populate("university", "name country city")
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, 200, applications, {
    total: applications.length,
  });
});

const createApplication = asyncHandler(async (req, res) => {
  ensureRequiredFields(req.body, ["programId", "intake"]);

  const studentId =
    req.user.role === "student" ? req.user._id : req.body.studentId || null;

  if (!studentId) {
    throw new HttpError(400, "Counselor-created applications require studentId.");
  }

  const program = await Program.findById(req.body.programId).populate("university");

  if (!program) {
    throw new HttpError(404, "Program not found.");
  }

  if (!program.intakes.includes(req.body.intake)) {
    throw new HttpError(400, "Selected intake is not available for this program.");
  }

  const existingApplication = await Application.findOne({
    student: studentId,
    program: program._id,
    intake: req.body.intake,
  });

  if (existingApplication) {
    throw new HttpError(
      409,
      "An application already exists for this student, program, and intake."
    );
  }

  const initialStatus = req.body.status || "draft";

  if (!Object.prototype.hasOwnProperty.call(validStatusTransitions, initialStatus)) {
    throw new HttpError(400, "Invalid initial application status.");
  }

  const application = await Application.create({
    student: studentId,
    program: program._id,
    university: program.university._id,
    destinationCountry: program.country,
    intake: req.body.intake,
    status: initialStatus,
    timeline: [
      {
        status: initialStatus,
        note: req.body.note || "Application created.",
      },
    ],
  });

  cacheService.delete("dashboard-overview");

  const populatedApplication = await Application.findById(application._id)
    .populate("student", "fullName email role")
    .populate("program", "title degreeLevel tuitionFeeUsd")
    .populate("university", "name country city")
    .lean();

  return sendSuccess(res, 201, populatedApplication, {
    message: "Application created successfully.",
  });
});

const updateApplicationStatus = asyncHandler(async (req, res) => {
  ensureRequiredFields(req.body, ["status"]);

  if (req.user.role !== "counselor") {
    throw new HttpError(
      403,
      "Only counselors can update application statuses."
    );
  }

  const application = await Application.findById(req.params.id);

  if (!application) {
    throw new HttpError(404, "Application not found.");
  }

  const nextStatus = req.body.status;
  const allowedTransitions = validStatusTransitions[application.status] || [];

  if (!allowedTransitions.includes(nextStatus)) {
    throw new HttpError(400, "Invalid application status transition.", {
      currentStatus: application.status,
      requestedStatus: nextStatus,
      allowedTransitions,
    });
  }

  application.status = nextStatus;
  application.timeline.push({
    status: nextStatus,
    note: req.body.note || `Status updated to ${nextStatus}.`,
  });
  await application.save();

  cacheService.delete("dashboard-overview");

  const populatedApplication = await Application.findById(application._id)
    .populate("student", "fullName email role")
    .populate("program", "title degreeLevel tuitionFeeUsd")
    .populate("university", "name country city")
    .lean();

  return sendSuccess(res, 200, populatedApplication, {
    message: "Application status updated successfully.",
  });
});

module.exports = {
  createApplication,
  listApplications,
  updateApplicationStatus,
};
