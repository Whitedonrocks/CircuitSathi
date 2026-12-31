const nodemailer = require('nodemailer');
const env = require('./env');

const outbox = [];
let transporter = null;

function isSmtpConfigured() {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
}

function getTransporter() {
  if (transporter) return transporter;
  if (isSmtpConfigured()) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
      tls: {
        rejectUnauthorized: env.isProd,
      },
    });
  } else {
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  return transporter;
}

async function sendMail({ to, subject, text, html, meta = {} }) {
  const message = {
    from: env.smtp.from,
    to,
    subject,
    text,
    html: html || `<p>${String(text || '').replace(/\n/g, '<br/>')}</p>`,
  };

  if (isSmtpConfigured()) {
    const info = await getTransporter().sendMail(message);
    return { mode: 'smtp', messageId: info.messageId };
  }

  const record = {
    to,
    subject,
    text,
    html: message.html,
    meta,
    sentAt: new Date(),
  };
  outbox.push(record);
  if (outbox.length > 200) outbox.shift();

  if (!env.isTest) {
    console.log(`[mailer:dev] To: ${to} | Subject: ${subject}`);
    if (meta.otp) {
      console.log(`[mailer:dev] OTP for ${to}: ${meta.otp}`);
    }
  }
  return { mode: 'dev_outbox', record };
}

function getOutbox() {
  return [...outbox];
}

function clearOutbox() {
  outbox.length = 0;
}

module.exports = {
  sendMail,
  getOutbox,
  clearOutbox,
  isSmtpConfigured,
};
