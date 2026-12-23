import config from '../config.js';

// Uses an HTTPS email API because several hosts, including Render's free plan, block SMTP ports.
const RESEND_URL = 'https://api.resend.com/emails';

export const sendMail = async ({ to, subject, text }) => {
  if (!config.resendApiKey || !config.mailFrom) {
    if (config.isProduction) {
      throw new Error('Email is not configured. Set RESEND_API_KEY and MAIL_FROM.');
    }
    console.log(`[mail] To: ${to}\n[mail] Subject: ${subject}\n${text}`);
    return;
  }

  const response = await fetch(RESEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.resendApiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: config.mailFrom, to, subject, text }),
  });
  if (!response.ok) {
    throw new Error(`Email provider returned ${response.status}`);
  }
};
