const assert = require("node:assert/strict");
const request = require("supertest");

const app = require("../src/app");
const Application = require("../src/models/Application");
const {
  createCatalogFixture,
  createStudentFixture,
} = require("./helpers/fixtures");

async function loginAsStudent() {
  const student = await createStudentFixture();

  const loginResponse = await request(app).post("/api/auth/login").send({
    email: student.email,
    password: "Candidate123!",
  });

  return {
    student,
    token: loginResponse.body.data.token,
  };
}

async function testCreateApplicationFlow() {
  const { program } = await createCatalogFixture();
  const { token } = await loginAsStudent();

  const response = await request(app)
    .post("/api/applications")
    .set("Authorization", `Bearer ${token}`)
    .send({
      programId: program._id.toString(),
      intake: "September",
      note: "Submitted after counseling session.",
    });

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.status, "draft");
  assert.equal(response.body.data.timeline.length, 1);
}

async function testDuplicateApplicationGuard() {
  const { program } = await createCatalogFixture();
  const { student, token } = await loginAsStudent();

  await Application.create({
    student: student._id,
    program: program._id,
    university: program.university,
    destinationCountry: program.country,
    intake: "September",
    status: "draft",
    timeline: [{ status: "draft", note: "Application created." }],
  });

  const response = await request(app)
    .post("/api/applications")
    .set("Authorization", `Bearer ${token}`)
    .send({
      programId: program._id.toString(),
      intake: "September",
    });

  assert.equal(response.statusCode, 409);
  assert.match(response.body.message, /application already exists/i);
}

async function testInvalidStatusTransition() {
  const { program } = await createCatalogFixture();
  const { student, token } = await loginAsStudent();

  const application = await Application.create({
    student: student._id,
    program: program._id,
    university: program.university,
    destinationCountry: program.country,
    intake: "September",
    status: "draft",
    timeline: [{ status: "draft", note: "Application created." }],
  });

  const response = await request(app)
    .patch(`/api/applications/${application._id}/status`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      status: "offer-received",
    });

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.body.details.allowedTransitions, ["submitted"]);
}

module.exports = {
  testCreateApplicationFlow,
  testDuplicateApplicationGuard,
  testInvalidStatusTransition,
};
