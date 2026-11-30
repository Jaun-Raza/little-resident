const nodemailer = require("nodemailer");

let transporter = null;

function emailEnabled() {
  return (
    process.env.EMAIL_REMINDERS === "true" &&
    Boolean(process.env.SMTP_USER) &&
    Boolean(process.env.SMTP_APP_PASSWORD)
  );
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_APP_PASSWORD
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000
    });
  }

  return transporter;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function sendMail({ subject, text, html }) {
  const to = process.env.REMINDER_EMAIL_TO || process.env.SMTP_USER;

  await getTransporter().sendMail({
    from: `"ECHO" <${process.env.SMTP_USER}>`,
    to,
    subject,
    text,
    html
  });
}

async function sendReminderEmail(reminder, dueLocal) {
  const repeat =
    reminder.recurrence !== "none" ? `\nRepeats: ${reminder.recurrence}` : "";

  await sendMail({
    subject: `ECHO reminder: ${reminder.text}`.slice(0, 150),
    text: `Reminder: ${reminder.text}\nDue: ${dueLocal} (Karachi)${repeat}\n\n- ECHO`,
    html: `<div style="font-family:Arial,sans-serif;max-width:420px">
      <h2 style="margin:0 0 8px">Reminder</h2>
      <p style="font-size:18px;margin:0 0 12px">${escapeHtml(reminder.text)}</p>
      <p style="color:#666;margin:0">Due ${escapeHtml(dueLocal)} (Karachi)${
        reminder.recurrence !== "none" ? ` · repeats ${escapeHtml(reminder.recurrence)}` : ""
      }</p>
      <p style="color:#999;margin-top:16px">- ECHO</p>
    </div>`
  });
}

async function sendTestEmail() {
  await sendMail({
    subject: "ECHO test email",
    text: "If you can read this, ECHO can email your reminders.",
    html: "<p>If you can read this, ECHO can email your reminders.</p>"
  });
}

async function sendCustomEmail({ to, subject, body }) {
  const footer = "\n\n--\nSent by ECHO on behalf of Jaun Raza, the owner.";
  const text = `${body}${footer}`;

  await getTransporter().sendMail({
    from: `"ECHO" <${process.env.SMTP_USER}>`,
    replyTo: process.env.REMINDER_EMAIL_TO || process.env.SMTP_USER,
    to,
    subject,
    text,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;white-space:pre-wrap">${escapeHtml(text)}</div>`
  });
}

async function sendNotificationEmail(subject, text) {
  await sendMail({
    subject: String(subject).slice(0, 150),
    text: `${text}\n\n- ECHO`,
    html: `<div style="font-family:Arial,sans-serif;max-width:420px;white-space:pre-wrap">${escapeHtml(text)}\n\n<span style="color:#999">- ECHO</span></div>`
  });
}

module.exports = { emailEnabled, sendReminderEmail, sendTestEmail, sendCustomEmail, sendNotificationEmail };