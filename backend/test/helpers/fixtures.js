const Program = require("../../src/models/Program");
const Student = require("../../src/models/Student");
const University = require("../../src/models/University");

async function createCatalogFixture() {
  const university = await University.create({
    name: "Test University",
    country: "Canada",
    city: "Toronto",
    partnerType: "direct",
    qsRanking: 150,
    scholarshipAvailable: true,
    popularScore: 95,
    tags: ["technology", "business"],
    websiteUrl: "https://example.edu",
  });

  const program = await Program.create({
    university: university._id,
    universityName: university.name,
    country: university.country,
    city: university.city,
    title: "Master of Computer Science",
    field: "Computer Science",
    degreeLevel: "master",
    tuitionFeeUsd: 20000,
    intakes: ["September", "January"],
    durationMonths: 24,
    minimumIelts: 6.5,
    scholarshipAvailable: true,
    stem: true,
  });

  return { university, program };
}

async function createStudentFixture(overrides = {}) {
  return Student.create({
    fullName: "Test Student",
    email: "student@example.com",
    password: "Candidate123!",
    role: "student",
    targetCountries: ["Canada"],
    interestedFields: ["Computer Science"],
    preferredIntake: "September",
    maxBudgetUsd: 25000,
    englishTest: {
      exam: "IELTS",
      score: 7,
    },
    profileComplete: true,
    ...overrides,
  });
}

module.exports = {
  createCatalogFixture,
  createStudentFixture,
};
