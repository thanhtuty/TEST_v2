import nodemailer from 'nodemailer';

export function createMailer({ env = process.env, fetchImpl = fetch } = {}) {
  const provider = () => env.MAIL_PROVIDER || (env.SMTP_HOST ? 'smtp' : 'disabled');
  let smtp;
  return {
    isConfigured() {
      if (!env.MAIL_FROM) return false;
      if (provider() === 'resend') return Boolean(env.RESEND_API_KEY);
      if (provider() === 'smtp') return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS && Number(env.SMTP_PORT) > 0);
      return false;
    },
    async sendMail(mail) {
      if (!this.isConfigured()) throw new Error('Email delivery is not configured');
      if (provider() === 'resend') {
        const response = await fetchImpl('https://api.resend.com/emails', {
          method: 'POST', signal: AbortSignal.timeout(10000),
          headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: env.MAIL_FROM, to: Array.isArray(mail.to) ? mail.to : [mail.to], subject: mail.subject, text: mail.text }),
        });
        if (!response.ok) throw new Error('Email provider rejected delivery');
        const result = await response.json();
        if (typeof result.id !== 'string') throw new Error('Email provider returned an invalid response');
        return { messageId: result.id };
      }
      smtp ??= nodemailer.createTransport({ host: env.SMTP_HOST, port: Number(env.SMTP_PORT),
        secure: Number(env.SMTP_PORT) === 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 10000,
      });
      return smtp.sendMail({ ...mail, from: env.MAIL_FROM });
    },
  };
}

export default createMailer();
