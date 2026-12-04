import crypto from "node:crypto";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

async function main() {
  const argPwd = process.argv[2];
  let password = argPwd;

  if (!password) {
    const rl = readline.createInterface({ input, output });
    try {
      password = await rl.question("Enter new Admin password (min 8 chars): ");
    } finally {
      rl.close();
    }
  }

  if (!password || password.length < 8) {
    console.error("Password must be at least 8 characters long.");
    process.exit(1);
  }

  const passwordHash = hashPassword(password);
  const sessionSecret = crypto.randomBytes(32).toString("hex");

  console.log("\nPaste these lines into your local .env.local (NEVER commit .env.local):\n");
  console.log(`ADMIN_PASSWORD_HASH=${passwordHash}`);
  console.log(`ADMIN_SESSION_SECRET=${sessionSecret}\n`);
}

main();
