import type { Env } from './store';

/**
 * Sending mail, which a Worker cannot do by itself.
 *
 * Resend is the provider because it is one HTTPS call with an API key and a verified sender —
 * no SDK, no SMTP, nothing to bundle. Swapping it is this one function.
 *
 * With no key configured, nothing is sent and the caller is told so. That is deliberate: the
 * reset endpoint answers identically either way, so a deployment without mail is one where
 * reset links silently never arrive — and the log line below is the only way to notice.
 */
export interface MailEnv extends Env {
  RESEND_API_KEY?: string;
  /** e.g. `Hertls <no-reply@hertls.app>`. Must be a sender the provider has verified. */
  MAIL_FROM?: string;
}

export async function sendPasswordReset(env: MailEnv, to: string, link: string, language: 'en' | 'zh'): Promise<boolean> {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) {
    console.warn('Password reset requested but no mail provider is configured; no message was sent.');
    return false;
  }

  const subject = language === 'zh' ? '重置你的 Hertls 密码' : 'Reset your Hertls password';
  const body =
    language === 'zh'
      ? `点击下面的链接重置密码，一小时内有效：\n\n${link}\n\n如果不是你本人操作，忽略这封邮件即可，密码不会改变。`
      : `Use the link below to set a new password. It works once, and expires in an hour.\n\n${link}\n\nIf this wasn't you, ignore this message — nothing has changed.`;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to, subject, text: body })
  });

  if (!response.ok) {
    // Logged, never surfaced: the endpoint's reply must not differ between an address that
    // exists and one that does not, and a provider error would be exactly that difference.
    console.error(`Mail provider refused the message: ${response.status} ${await response.text()}`);
    return false;
  }
  return true;
}
