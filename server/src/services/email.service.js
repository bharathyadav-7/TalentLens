import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function wrapEmailLayout(title, bodyHtml) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#0b1020;font-family:Inter,Arial,sans-serif;color:#f8fafc;">
    <div style="max-width:520px;margin:0 auto;background:#111830;border:1px solid rgba(255,255,255,0.12);border-radius:16px;padding:28px;">
      <div style="font-size:18px;font-weight:700;color:#22d3ee;margin-bottom:16px;">TalentLens</div>
      <h1 style="margin:0 0 12px;font-size:20px;color:#f8fafc;">${escapeHtml(title)}</h1>
      <div style="font-size:14px;line-height:1.6;color:#cbd5e1;">${bodyHtml}</div>
      <hr style="border:none;border-top:1px solid rgba(255,255,255,0.1);margin:24px 0 14px;" />
      <p style="margin:0;font-size:12px;color:#94a3b8;">If you didn't request this email, you can safely ignore it.</p>
    </div>
  </body>
</html>`;
}

export async function sendEmail({ to, toName = '', subject, htmlContent, textContent }) {
  if (!env.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL) {
    throw new ApiError(
      500,
      'Email service is not configured. Set BREVO_API_KEY and BREVO_SENDER_EMAIL in server/.env.'
    );
  }

  let response;
  try {
    response = await fetch(BREVO_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: {
          name: env.BREVO_SENDER_NAME || 'TalentLens',
          email: env.BREVO_SENDER_EMAIL,
        },
        to: [{ email: to, ...(toName ? { name: toName } : {}) }],
        subject,
        htmlContent,
        textContent,
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    console.error('Brevo email request failed:', err?.message || err);
    throw new ApiError(502, 'Unable to send email right now. Please try again shortly.');
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error(`Brevo API error (${response.status}):`, errText);
    throw new ApiError(502, 'Unable to send email right now. Please try again shortly.');
  }
}

export async function sendVerificationOtpEmail({ to, name, code }) {
  const safeName = escapeHtml(name || 'there');
  const htmlContent = wrapEmailLayout(
    'Verify your Gmail address',
    `<p>Hi ${safeName},</p>
     <p>Use this 6-digit verification code to activate your TalentLens account:</p>
     <div style="margin:20px 0;padding:16px;text-align:center;font-size:30px;letter-spacing:8px;font-weight:700;border-radius:12px;background:rgba(99,102,241,0.16);border:1px solid rgba(99,102,241,0.4);color:#f8fafc;">${escapeHtml(code)}</div>
     <p>This code expires in <strong>10 minutes</strong> and can only be used once. Do not share it with anyone.</p>`
  );
  const textContent = `Hi ${name || 'there'}, your TalentLens verification code is ${code}. It expires in 10 minutes and is single-use.`;

  await sendEmail({
    to,
    toName: name,
    subject: 'Verify your TalentLens account (OTP)',
    htmlContent,
    textContent,
  });
}

export async function sendPasswordResetOtpEmail({ to, name, code }) {
  const safeName = escapeHtml(name || 'there');
  const htmlContent = wrapEmailLayout(
    'Reset your password',
    `<p>Hi ${safeName},</p>
     <p>We received a request to reset your TalentLens password. Enter this 6-digit code to set a new password:</p>
     <div style="margin:20px 0;padding:16px;text-align:center;font-size:30px;letter-spacing:8px;font-weight:700;border-radius:12px;background:rgba(34,211,238,0.12);border:1px solid rgba(34,211,238,0.35);color:#f8fafc;">${escapeHtml(code)}</div>
     <p>This code expires in <strong>10 minutes</strong> and can only be used once. All active sessions will be signed out after your password is changed.</p>`
  );
  const textContent = `Hi ${name || 'there'}, your TalentLens password reset code is ${code}. It expires in 10 minutes and is single-use.`;

  await sendEmail({
    to,
    toName: name,
    subject: 'TalentLens password reset code',
    htmlContent,
    textContent,
  });
}

export async function sendPasswordChangedEmail({ to, name }) {
  const safeName = escapeHtml(name || 'there');
  const htmlContent = wrapEmailLayout(
    'Your password was changed',
    `<p>Hi ${safeName},</p>
     <p>Your TalentLens password has just been reset, and <strong>all active sessions have been signed out</strong>.</p>
     <p>If you made this change, no further action is needed. If you did not, please reset your password immediately and contact support.</p>`
  );
  const textContent = `Hi ${name || 'there'}, your TalentLens password was changed and all active sessions were signed out.`;

  await sendEmail({
    to,
    toName: name,
    subject: 'Security alert: TalentLens password changed',
    htmlContent,
    textContent,
  });
}
