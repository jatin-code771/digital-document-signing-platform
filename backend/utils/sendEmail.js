import axios from 'axios';

/**
 * Sends a real email using Brevo's Web API (on port 443 / HTTPS) to completely bypass SMTP port blocks on Render,
 * falling back to console mock logging if credentials are not configured.
 */
export const sendEmail = async ({ to, subject, html }) => {
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS; // This serves as the Brevo API Key / SMTP key
  const senderEmail = process.env.SENDER_EMAIL || smtpUser;

  if (!smtpUser || !smtpPass) {
    console.log(`\n📧 [EMAIL NOTIFICATION MOCK]`);
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(`HTML Body Snippet: ${html.substring(0, 150)}...`);
    console.log(`-----------------------------------------------\n`);
    return;
  }

  // If using Brevo, use their HTTP Web API (never blocked by Render's firewall)
  if (process.env.SMTP_HOST === 'smtp-relay.brevo.com' || smtpPass.startsWith('xkeysib-')) {
    try {
      const response = await axios.post(
        'https://api.brevo.com/v3/smtp/email',
        {
          sender: {
            name: "Digital Signing Platform",
            email: senderEmail
          },
          to: [
            {
              email: to
            }
          ],
          subject: subject,
          htmlContent: html
        },
        {
          headers: {
            'accept': 'application/json',
            'api-key': smtpPass,
            'content-type': 'application/json'
          }
        }
      );
      console.log(`Email sent successfully via Brevo API. Message ID: ${response.data.messageId || 'Success'}`);
      return response.data;
    } catch (error) {
      console.error('Error sending email via Brevo Web API:', error.response?.data || error.message);
      // Do not throw so that it doesn't crash the main preparation flow if email API key is wrong
    }
  } else {
    // Normal SMTP fallback (e.g. if you configure another provider)
    try {
      const nodemailer = await import('nodemailer');
      const transporter = nodemailer.default.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_PORT === '465',
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      const info = await transporter.sendMail({
        from: `"Digital Signing Platform" <${senderEmail}>`,
        to,
        subject,
        html,
      });
      console.log(`Email sent successfully via SMTP: ${info.messageId}`);
      return info;
    } catch (error) {
      console.error('Error sending email via SMTP:', error.message);
    }
  }
};
