import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

export interface OutboxEmail {
  id: string;
  to: string;
  subject: string;
  actionUrl: string;
  kind: 'verification' | 'password_reset';
  sentAt: string;
}

export class MailerService {
  private transporter: Transporter | null = null;
  private sandboxOutbox: OutboxEmail[] = [];

  constructor() {
    if (env.MAILER_MODE === 'smtp' && env.SMTP_HOST) {
      this.transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        auth:
          env.SMTP_USER && env.SMTP_PASS
            ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
            : undefined,
      });
    }
  }

  async sendVerificationEmail(params: {
    to: string;
    fullName: string;
    verifyUrl: string;
    expiresMinutes: number;
  }): Promise<void> {
    const subject = 'Verify your Monolith ID email address';
    const html = this.renderTemplate({
      title: 'Verify Your Email Address',
      greeting: `Hello ${this.escapeHtml(params.fullName)},`,
      body: 'Confirm your email address to activate your Monolith ID workspace access and cryptographic session credentials.',
      ctaLabel: 'Verify Email Address',
      ctaUrl: params.verifyUrl,
      footerNote: `This single-use link expires in ${Math.round(params.expiresMinutes / 60)} hours. If you did not create this account, you may safely ignore this message.`,
    });

    await this.dispatch({
      to: params.to,
      subject,
      html,
      text: `Verify your email address: ${params.verifyUrl}`,
      actionUrl: params.verifyUrl,
      kind: 'verification',
    });
  }

  async sendPasswordResetEmail(params: {
    to: string;
    fullName: string;
    resetUrl: string;
    expiresMinutes: number;
  }): Promise<void> {
    const subject = 'Reset your Monolith ID password';
    const html = this.renderTemplate({
      title: 'Password Reset Request',
      greeting: `Hello ${this.escapeHtml(params.fullName)},`,
      body: 'We received a request to reset the password associated with your Monolith ID account. Completing this reset will invalidate all existing sessions.',
      ctaLabel: 'Reset Password',
      ctaUrl: params.resetUrl,
      footerNote: `This single-use link expires in ${params.expiresMinutes} minutes. If you did not request a password reset, no changes have been made.`,
    });

    await this.dispatch({
      to: params.to,
      subject,
      html,
      text: `Reset your password: ${params.resetUrl}`,
      actionUrl: params.resetUrl,
      kind: 'password_reset',
    });
  }

  getSandboxOutbox(emailFilter?: string): OutboxEmail[] {
    if (!emailFilter) {
      return [...this.sandboxOutbox];
    }
    const normalized = emailFilter.trim().toLowerCase();
    return this.sandboxOutbox.filter((m) => m.to.toLowerCase() === normalized);
  }

  clearSandboxOutbox(): void {
    this.sandboxOutbox = [];
  }

  private async dispatch(input: {
    to: string;
    subject: string;
    html: string;
    text: string;
    actionUrl: string;
    kind: 'verification' | 'password_reset';
  }): Promise<void> {
    if (this.transporter) {
      await this.transporter.sendMail({
        from: env.MAILER_FROM,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
      return;
    }

    const record: OutboxEmail = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      to: input.to,
      subject: input.subject,
      actionUrl: input.actionUrl,
      kind: input.kind,
      sentAt: new Date().toISOString(),
    };
    this.sandboxOutbox.unshift(record);
    if (this.sandboxOutbox.length > 50) {
      this.sandboxOutbox.pop();
    }

    if (env.NODE_ENV !== 'test') {
      console.info(
        `[MAILER:SANDBOX] kind=${input.kind} to=${input.to} subject="${input.subject}"`,
      );
    }
  }

  private renderTemplate(opts: {
    title: string;
    greeting: string;
    body: string;
    ctaLabel: string;
    ctaUrl: string;
    footerNote: string;
  }): string {
    return `
      <div style="background:#07080a;color:#e4e6eb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:40px 24px;">
        <div style="max-width:520px;margin:0 auto;background:#0e1015;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:32px;">
          <div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#c8b89a;margin-bottom:20px;">MONOLITH // IDENTITY</div>
          <h1 style="font-size:20px;font-weight:600;color:#f4f5f7;margin:0 0 12px;">${opts.title}</h1>
          <p style="font-size:14px;line-height:1.6;color:#a3aab8;margin:0 0 12px;">${opts.greeting}</p>
          <p style="font-size:14px;line-height:1.6;color:#a3aab8;margin:0 0 24px;">${opts.body}</p>
          <a href="${opts.ctaUrl}" style="display:inline-block;background:#f4f5f7;color:#07080a;text-decoration:none;font-size:13px;font-weight:600;padding:12px 22px;border-radius:8px;">${opts.ctaLabel}</a>
          <p style="font-size:12px;line-height:1.5;color:#6c7383;margin:24px 0 0;border-top:1px solid rgba(255,255,255,0.06);padding-top:16px;">${opts.footerNote}</p>
        </div>
      </div>
    `.trim();
  }

  private escapeHtml(str: string): string {
    return str
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
}
