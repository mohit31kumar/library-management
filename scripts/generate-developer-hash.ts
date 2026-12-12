import { randomBytes, scryptSync } from "node:crypto";

const password = process.env.DEVELOPER_PASSWORD_TO_HASH;
if (!password || password.length < 12) {
  console.error("Set DEVELOPER_PASSWORD_TO_HASH to a password of at least 12 characters.");
  process.exitCode = 1;
} else {
  const salt = randomBytes(16).toString("hex");
  console.log(salt + ":" + scryptSync(password, salt, 64).toString("hex"));
}
