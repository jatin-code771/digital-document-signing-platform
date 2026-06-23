import nodemailer from 'nodemailer';

/**
 * Sends a real email using SMTP if configured in .env; otherwise logs to the console as a fallback.
 */
export const sendEmail = async ({ to, subject, html }) => {
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpUser || !smtpPass) {
    console.log(`\n📧 [EMAIL NOTIFICATION MOCK]`);
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(`HTML Body Snippet: ${html.substring(0, 150)}...`);
    console.log(`-----------------------------------------------\n`);
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_PORT === '465',
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  try {
    const info = await transporter.sendMail({
      from: `"Digital Signing Platform" <${smtpUser}>`,
      to,
      subject,
      html,
    });
    console.log(`Email sent successfully: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error('Error sending email:', error);
    // Do not throw so that it doesn't crash the preparation flow if email credentials fail
  }
};
