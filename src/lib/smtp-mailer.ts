import "server-only";
import tls from "node:tls";
import crypto from "node:crypto";
import { getServerEnv } from "@/lib/env";

export class SmtpNotConfiguredError extends Error {
  constructor(
    message = "Admin OTP email is not configured yet. Set SMTP_PASS (your 16-character Gmail App Password for luyahan007@gmail.com) in Cloudflare Worker Secrets (and .env.local for local dev)."
  ) {
    super(message);
    this.name = "SmtpNotConfiguredError";
  }
}

export function isAdminEmailDeliveryConfigured(): boolean {
  const env = getServerEnv();
  return Boolean((env.smtpUser && env.smtpPass) || env.resendApiKey);
}

export function getAdminOtpRecipientEmail(): string {
  return getServerEnv().adminOtpEmail || "luyahan007@gmail.com";
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function dotStuff(body: string): string {
  return body
    .replace(/\r?\n/g, "\r\n")
    .replace(/(^|\r\n)\./g, "$1..");
}

function buildMimeMessage(params: {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): string {
  const boundary = `khevcraft_${crypto.randomBytes(12).toString("hex")}`;
  const messageId = `<${crypto.randomBytes(12).toString("hex")}@khevcraft.local>`;
  const date = new Date().toUTCString();

  const headers = [
    `From: ${sanitizeHeaderValue(params.from)}`,
    `To: ${sanitizeHeaderValue(params.to)}`,
    `Subject: ${sanitizeHeaderValue(params.subject)}`,
    `Date: ${date}`,
    `Message-ID: ${messageId}`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ].join("\r\n");

  const body = [
    `--${boundary}`,
    `Content-Type: text/plain; charset="UTF-8"`,
    `Content-Transfer-Encoding: 8bit`,
    ``,
    params.text.replace(/\r?\n/g, "\r\n"),
    ``,
    `--${boundary}`,
    `Content-Type: text/html; charset="UTF-8"`,
    `Content-Transfer-Encoding: 8bit`,
    ``,
    params.html.replace(/\r?\n/g, "\r\n"),
    ``,
    `--${boundary}--`,
  ].join("\r\n");

  return `${headers}\r\n\r\n${dotStuff(body)}`;
}

async function sendViaSmtps(params: {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const rawMessage = buildMimeMessage(params);

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    let buffer = "";
    const lineQueue: string[] = [];
    let waitingResolve: ((line: string) => void) | null = null;
    let waitingReject: ((err: Error) => void) | null = null;

    const socket = tls.connect({
      host: params.host,
      port: params.port,
      servername: params.host,
    });

    socket.setTimeout(12_000);

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      if (waitingReject) {
        const rej = waitingReject;
        waitingResolve = null;
        waitingReject = null;
        rej(err);
      }
      socket.destroy();
      reject(err);
    };

    const done = () => {
      if (settled) return;
      settled = true;
      socket.end();
      resolve();
    };

    const nextLine = (): Promise<string> => {
      if (lineQueue.length > 0) {
        return Promise.resolve(lineQueue.shift()!);
      }
      return new Promise<string>((res, rej) => {
        waitingResolve = res;
        waitingReject = rej;
      });
    };

    const readResponse = async (): Promise<{ code: number; text: string }> => {
      const lines: string[] = [];
      while (true) {
        const line = await nextLine();
        lines.push(line);
        // Final line of SMTP reply has a space after the 3-digit status code (e.g. "250 OK")
        if (/^\d{3} /.test(line) || /^\d{3}$/.test(line)) {
          return {
            code: Number(line.slice(0, 3)),
            text: lines.join("\n"),
          };
        }
      }
    };

    const sendCommand = async (
      cmd: string,
      expectedCodes: number[]
    ): Promise<void> => {
      await new Promise<void>((res, rej) => {
        socket.write(`${cmd}\r\n`, "utf8", (err) => {
          if (err) rej(err);
          else res();
        });
      });
      const reply = await readResponse();
      if (!expectedCodes.includes(reply.code)) {
        throw new Error(`SMTP error (${reply.code}): ${reply.text}`);
      }
    };

    socket.on("data", (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      let idx: number;
      while ((idx = buffer.indexOf("\r\n")) !== -1) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        if (waitingResolve) {
          const res = waitingResolve;
          waitingResolve = null;
          waitingReject = null;
          res(line);
        } else {
          lineQueue.push(line);
        }
      }
    });

    socket.on("timeout", () => fail(new Error("SMTP connection timed out.")));
    socket.on("error", (err) => fail(err));
    socket.on("close", () => {
      if (!settled) {
        fail(new Error("SMTP connection closed unexpectedly."));
      }
    });

    socket.on("secureConnect", () => {
      (async () => {
        const greeting = await readResponse();
        if (greeting.code !== 220) {
          throw new Error(`Unexpected SMTP greeting (${greeting.code})`);
        }

        await sendCommand("EHLO khevcraft.workers.dev", [250]);
        await sendCommand("AUTH LOGIN", [334]);
        await sendCommand(
          Buffer.from(params.user, "utf8").toString("base64"),
          [334]
        );
        await sendCommand(
          Buffer.from(params.pass, "utf8").toString("base64"),
          [235]
        );
        await sendCommand(`MAIL FROM:<${params.user}>`, [250]);
        await sendCommand(`RCPT TO:<${params.to}>`, [250, 251]);
        await sendCommand("DATA", [354]);
        await sendCommand(`${rawMessage}\r\n.`, [250]);
        try {
          await sendCommand("QUIT", [221]);
        } catch {
          // Ignore quit race
        }
        done();
      })().catch((err) => {
        fail(err instanceof Error ? err : new Error(String(err)));
      });
    });
  });
}

async function sendViaResend(params: {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      text: params.text,
      html: params.html,
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Resend API error (${res.status}): ${errText}`);
  }
}

export async function sendOwnerEmail(params: {
  subject: string;
  text: string;
  html: string;
  fromLabel?: string;
}): Promise<{ recipient: string }> {
  const env = getServerEnv();
  const recipient = env.adminOtpEmail || "luyahan007@gmail.com";
  const label = params.fromLabel || "KHEVCRAFT Notifications";
  const from = env.smtpFrom || `${label} <${env.smtpUser}>`;

  if (env.smtpUser && env.smtpPass) {
    await sendViaSmtps({
      host: env.smtpHost,
      port: env.smtpPort,
      user: env.smtpUser,
      pass: env.smtpPass,
      from,
      to: recipient,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    return { recipient };
  }

  if (env.resendApiKey) {
    await sendViaResend({
      apiKey: env.resendApiKey,
      from: env.smtpFrom || `${label} <onboarding@resend.dev>`,
      to: recipient,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    return { recipient };
  }

  throw new SmtpNotConfiguredError();
}

export async function sendAdminOtpEmail(params: {
  otp: string;
  expiresMinutes: number;
  clientIp?: string;
}): Promise<{ recipient: string }> {
  const subject = `${params.otp} — Your KHEVCRAFT Admin Verification Code`;

  const text = [
    `KHEVCRAFT Owner Admin Console — One-Time Verification Code`,
    ``,
    `Your 6-digit verification code is: ${params.otp}`,
    ``,
    `This code expires in ${params.expiresMinutes} minutes and can only be used once.`,
    params.clientIp ? `Requested from IP: ${params.clientIp}` : "",
    ``,
    `If you did not attempt to log in to KHEVCRAFT Admin, ignore this email and change your admin password.`,
  ]
    .filter(Boolean)
    .join("\n");

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#0b0c10;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f4f4f6;">
    <div style="max-width:460px;margin:0 auto;background:#14151b;border:1px solid #262833;border-radius:16px;padding:28px;">
      <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#9ea3b0;">KHEVCRAFT · OWNER SECURITY</p>
      <h1 style="margin:0 0 14px;font-size:22px;font-weight:700;color:#ffffff;">Admin Login Verification</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#c3c7d1;">
        Enter the 6-digit one-time passcode below to unlock your Owner Admin Console:
      </p>
      <div style="background:#0b0c10;border:1px solid #2e3140;border-radius:12px;padding:18px;text-align:center;margin:0 0 20px;">
        <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:0.28em;color:#ffffff;">${params.otp}</span>
      </div>
      <p style="margin:0 0 8px;font-size:12px;color:#9ea3b0;">
        Expires in <strong style="color:#ffffff;">${params.expiresMinutes} minutes</strong> · Single-use only.
      </p>
      ${
        params.clientIp
          ? `<p style="margin:0 0 12px;font-size:11px;color:#7a808f;">Request IP: ${params.clientIp}</p>`
          : ""
      }
      <p style="margin:16px 0 0;padding-top:14px;border-top:1px solid #232530;font-size:11px;line-height:1.5;color:#7a808f;">
        If you didn&apos;t request this code, someone entered your admin password—ignore this email and update your password right away.
      </p>
    </div>
  </body>
</html>`;

  return sendOwnerEmail({
    subject,
    text,
    html,
    fromLabel: "KHEVCRAFT Security",
  });
}
