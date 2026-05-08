const mongoose = require("mongoose");
const path = require("path");
const { MongoMemoryServer } = require("mongodb-memory-server");

let mongoServer;

async function connectTestDatabase() {
  mongoServer = await MongoMemoryServer.create({
    binary: {
      downloadDir: path.join(__dirname, "..", ".cache", "mongodb-binaries"),
    },
  });
  await mongoose.connect(mongoServer.getUri(), {
    dbName: "waygood-test",
  });
}

async function clearTestDatabase() {
  const collections = mongoose.connection.collections;

  await Promise.all(
    Object.values(collections).map((collection) => collection.deleteMany({}))
  );
}

async function disconnectTestDatabase() {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

module.exports = {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
};
