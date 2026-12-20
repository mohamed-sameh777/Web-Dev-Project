require("./server/node_modules/dotenv").config({
  path: "./server/.env",
});

const { io } = require("./client/node_modules/socket.io-client");

const jwt = require("./server/node_modules/jsonwebtoken");
const URL = "http://localhost:5000";

const expiredToken = jwt.sign(
  {
    id: "test-user",
    exp: Math.floor(Date.now() / 1000) - 60,
  },
  process.env.JWT_SECRET
);

const tests = [
  {
    name: "Missing token",
    auth: {},
  },
  {
    name: "Invalid token",
    auth: { token: "invalid-token-123" },
  },
  {
    name: "Expired token",
    auth: { token: expiredToken },
  },
];

function runTest(test) {
  return new Promise((resolve) => {
    const socket = io(URL, {
      auth: test.auth,
      reconnection: false,
      timeout: 3000,
    });

    socket.on("connect", () => {
      console.log(`FAIL: ${test.name} - Connection was accepted`);
      socket.disconnect();
      resolve();
    });

    socket.on("connect_error", (error) => {
      console.log(`PASS: ${test.name} - ${error.message}`);
      socket.disconnect();
      resolve();
    });
  });
}

async function runTests() {
  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is missing from server/.env");
    process.exitCode = 1;
    return;
  }

  for (const test of tests) {
    await runTest(test);
  }
}

runTests();
