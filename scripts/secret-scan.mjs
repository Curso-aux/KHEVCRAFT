import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const FORBIDDEN_FILES = [
  /^\.env($|\.(?!example$).*)/i,
  /\.(pem|key|p12|pfx|jks)$/i,
  /(^|\/)(service-account|.*credentials.*|.*secret.*)\.json$/i,
];

const SECRET_PATTERNS = [
  { name: "Private Key Block", regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  { name: "GitHub Personal Token", regex: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/ },
  { name: "GitHub Fine-Grained Token", regex: /\bgithub_pat_[A-Za-z0-9_]{30,}\b/ },
  { name: "AWS Access Key ID", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "Google API Key", regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "Stripe Secret Key", regex: /\b(sk|rk)_(live|test)_[0-9a-zA-Z]{20,}\b/ },
  { name: "OpenAI / Anthropic Key", regex: /\bsk-(proj-|ant-)?[A-Za-z0-9_-]{28,}\b/ },
  { name: "Resend API Key", regex: /\bre_[A-Za-z0-9_]{24,}\b/ },
  { name: "Supabase Secret Token", regex: /\b(sbp_|sb_secret_)[A-Za-z0-9_-]{20,}\b/ },
  { name: "JWT / Bearer Secret", regex: /\beyJhbGci[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\b/ },
  {
    name: "NEXT_PUBLIC Secret Leak",
    regex: /\bNEXT_PUBLIC_[A-Z0-9_]*(SECRET|PASSWORD|PRIVATE|SERVICE_ROLE|API_KEY|TOKEN)\b/,
  },
  {
    name: "Hardcoded Admin Password / Secret Assignment",
    regex: /\bADMIN_(PASSWORD|PASSWORD_HASH|SESSION_SECRET)\s*=\s*(?!change-me|replace-with|scrypt\$<|\$\{)[^\s"'`]{6,}/,
  },
];

const SKIP_CONTENT_FILES = new Set(["package-lock.json", "scripts/secret-scan.mjs"]);

function getFilesToScan() {
  const mode = process.argv.includes("--all") ? "all" : "staged";
  try {
    const args =
      mode === "all"
        ? ["ls-files"]
        : ["diff", "--cached", "--name-only", "--diff-filter=ACMR"];
    const out = execFileSync("git", args, { encoding: "utf8" });
    return out
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

const files = getFilesToScan();
const findings = [];

for (const file of files) {
  const normalized = file.replaceAll("\\", "/");

  for (const pattern of FORBIDDEN_FILES) {
    if (pattern.test(normalized)) {
      findings.push({
        file: normalized,
        line: 0,
        rule: "Forbidden secret/env file",
      });
    }
  }

  if (SKIP_CONTENT_FILES.has(normalized)) continue;
  if (normalized === ".env.example") continue;

  const ext = path.extname(normalized).toLowerCase();
  if ([".png", ".jpg", ".jpeg", ".webp", ".woff2", ".ico", ".mp4", ".glb"].includes(ext)) {
    continue;
  }

  const fullPath = path.join(process.cwd(), normalized);
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) continue;

  const content = fs.readFileSync(fullPath, "utf8");
  const lines = content.split(/\r?\n/);

  lines.forEach((lineText, idx) => {
    for (const { name, regex } of SECRET_PATTERNS) {
      if (regex.test(lineText)) {
        findings.push({
          file: normalized,
          line: idx + 1,
          rule: name,
        });
      }
    }
  });
}

if (findings.length > 0) {
  console.error("\n[SECRET GUARD] Commit blocked — potential secret detected:\n");
  for (const f of findings) {
    const loc = f.line > 0 ? `${f.file}:${f.line}` : f.file;
    console.error(`  - ${loc}  (${f.rule})`);
  }
  console.error(
    "\nMove secrets into .env.local (never tracked by Git) and never prefix secret keys with NEXT_PUBLIC_.\n"
  );
  process.exit(1);
}

console.log(`[SECRET GUARD] Passed (${files.length} files scanned, 0 leaks found).`);
