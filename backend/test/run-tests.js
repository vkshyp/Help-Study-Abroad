const {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} = require("./helpers/testDb");
const { testMeFlow, testRegisterFlow } = require("./auth.test");
const {
  testCreateApplicationFlow,
  testDuplicateApplicationGuard,
  testInvalidStatusTransition,
} = require("./applications.test");

const testCases = [
  ["registers a student and hashes the password", testRegisterFlow],
  ["returns the authenticated profile", testMeFlow],
  ["creates an application", testCreateApplicationFlow],
  ["rejects duplicate applications", testDuplicateApplicationGuard],
  ["blocks invalid status transitions", testInvalidStatusTransition],
];

async function run() {
  process.env.JWT_SECRET = "test-secret";
  let passed = 0;

  await connectTestDatabase();

  try {
    for (const [name, testCase] of testCases) {
      await clearTestDatabase();

      try {
        await testCase();
        passed += 1;
        console.log(`PASS ${name}`);
      } catch (error) {
        console.error(`FAIL ${name}`);
        console.error(error);
        process.exitCode = 1;
        break;
      }
    }
  } finally {
    await disconnectTestDatabase();
  }

  if (!process.exitCode) {
    console.log(`Completed ${passed}/${testCases.length} integration checks.`);
  }
}

run().catch((error) => {
  console.error("Test runner crashed.");
  console.error(error);
  process.exit(1);
});
