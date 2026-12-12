import { randomBytes, scryptSync } from "node:crypto";

const password = "Mohit@123";
if (!password) {
  console.error("Set KIOSK_PASSWORD_TO_HASH to a strong password (12+ characters). No CLI argument is accepted.");
  process.exitCode = 1;
} else {
  const salt = randomBytes(16).toString("hex");
  console.log(salt + ":" + scryptSync(password, salt, 64).toString("hex"));
}
