const nodemailer = require("nodemailer");

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = process.env.SMTP_PORT;
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const MAIL_FROM = process.env.MAIL_FROM || "no-reply@suppliersapp.local";

let transporterPromise;
const usingRealSmtp = () => Boolean(SMTP_HOST && SMTP_PORT);

const getTransporter = async () => {
  if (transporterPromise) {
    return transporterPromise;
  }

  if (usingRealSmtp()) {
    transporterPromise = Promise.resolve(
      nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: Number(SMTP_PORT) === 465,
        auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
      }),
    );
  } else {
    transporterPromise = nodemailer.createTestAccount().then((account) =>
      nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: {
          user: account.user,
          pass: account.pass,
        },
      }),
    );
  }

  return transporterPromise;
};

const sendResetCode = async ({ to, displayName, code }) => {
  const transporter = await getTransporter();
  const subject = "Quên mật khẩu - Mã xác thực";
  const text = `Xin chào ${displayName},\n\nMã đặt lại mật khẩu của bạn là: ${code}\nMã có hiệu lực trong 15 phút.\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.`;
  const html = `<p>Xin chào <strong>${displayName}</strong>,</p><p>Mã đặt lại mật khẩu của bạn là:</p><p style="font-size:1.4rem;font-weight:700;">${code}</p><p>Mã có hiệu lực trong 15 phút.</p><p>Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>`;

  const info = await transporter.sendMail({
    from: MAIL_FROM,
    to,
    subject,
    text,
    html,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info) || null;
  if (previewUrl) {
    console.log("Preview URL:", previewUrl);
  }
  if (!usingRealSmtp()) {
    console.log(`Reset code for ${to}: ${code}`);
  }

  return {
    previewUrl,
    usedTestMailbox: !usingRealSmtp(),
  };
};

const sendMfaCode = async ({ to, displayName, code }) => {
  const transporter = await getTransporter();
  const subject = "Dang nhap bao mat - Ma xac minh MFA";
  const text = `Xin chao ${displayName},\n\nMa xac minh dang nhap cua ban la: ${code}\nMa co hieu luc trong 10 phut.\n\nNeu ban khong thuc hien dang nhap nay, vui long doi mat khau ngay.`;
  const html = `<p>Xin chao <strong>${displayName}</strong>,</p><p>Ma xac minh dang nhap cua ban la:</p><p style="font-size:1.4rem;font-weight:700;">${code}</p><p>Ma co hieu luc trong 10 phut.</p><p>Neu ban khong thuc hien dang nhap nay, vui long doi mat khau ngay.</p>`;

  const info = await transporter.sendMail({
    from: MAIL_FROM,
    to,
    subject,
    text,
    html,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info) || null;
  if (previewUrl) {
    console.log("Preview URL:", previewUrl);
  }
  if (!usingRealSmtp()) {
    console.log(`MFA code for ${to}: ${code}`);
  }

  return {
    previewUrl,
    usedTestMailbox: !usingRealSmtp(),
  };
};

module.exports = { sendResetCode, sendMfaCode };
