const assert = require("node:assert/strict");
const request = require("supertest");

const app = require("../src/app");
const Student = require("../src/models/Student");

async function testRegisterFlow() {
  const response = await request(app).post("/api/auth/register").send({
    fullName: "Aarav Malhotra",
    email: "aarav@example.com",
    password: "Candidate123!",
    targetCountries: ["Canada"],
    interestedFields: ["Computer Science"],
    preferredIntake: "September",
    maxBudgetUsd: 23000,
    englishTest: {
      exam: "IELTS",
      score: 7,
    },
    profileComplete: true,
  });

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.success, true);
  assert.ok(response.body.data.token);
  assert.equal(response.body.data.user.email, "aarav@example.com");

  const storedStudent = await Student.findOne({ email: "aarav@example.com" }).lean();
  assert.ok(storedStudent);
  assert.notEqual(storedStudent.password, "Candidate123!");
}

async function testMeFlow() {
  await request(app).post("/api/auth/register").send({
    fullName: "Sara Khan",
    email: "sara@example.com",
    password: "Candidate123!",
  });

  const loginResponse = await request(app).post("/api/auth/login").send({
    email: "sara@example.com",
    password: "Candidate123!",
  });

  const profileResponse = await request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${loginResponse.body.data.token}`);

  assert.equal(profileResponse.statusCode, 200);
  assert.equal(profileResponse.body.data.email, "sara@example.com");
  assert.equal(profileResponse.body.data.password, undefined);
}

module.exports = {
  testMeFlow,
  testRegisterFlow,
};
