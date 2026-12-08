/**
 * Email adapter for sending emails
 * - In production: use SMTP (SendGrid, Mailgun, etc.)
 * - In development: log to console or use Ethereal
 */

import { createTransport, type Transporter } from 'nodemailer'

interface EmailOptions {
  to: string
  subject: string
  text: string
  html?: string
}

// Email adapter interface
export interface EmailAdapter {
  sendEmail(options: EmailOptions): Promise<void>
}

/**
 * Console email adapter - logs emails to console instead of sending
 * Use in development when SMTP is not configured
 */
export class ConsoleEmailAdapter implements EmailAdapter {
  async sendEmail(options: EmailOptions): Promise<void> {
    console.log('=== EMAIL (Console Adapter) ===')
    console.log(`To: ${options.to}`)
    console.log(`Subject: ${options.subject}`)
    console.log(`Text: ${options.text}`)
    if (options.html) {
      console.log(`HTML: ${options.html.substring(0, 200)}...`)
    }
    console.log('================================')
  }
}

/**
 * SMTP email adapter - uses nodemailer for production
 * Requires: NODEMAILER_SERVICE, NODEMAILER_USER, NODEMAILER_PASS
 */
export class SMTPEmailAdapter implements EmailAdapter {
  private readonly transporter: Transporter

  constructor() {
    const service = process.env.NODEMAILER_SERVICE
    const user = process.env.NODEMAILER_USER
    const pass = process.env.NODEMAILER_PASS

    if (!service || !user || !pass) {
      throw new Error('SMTP email adapter requires NODEMAILER_SERVICE, NODEMAILER_USER, NODEMAILER_PASS')
    }

    this.transporter = createTransport({
      service,
      auth: { user, pass },
    })
  }

  async sendEmail(options: EmailOptions): Promise<void> {
    await this.transporter.sendMail({
      from: `"TrọMate" <${process.env.NODEMAILER_FROM || process.env.NODEMAILER_USER}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    })
  }
}

/**
 * Get email adapter based on environment
 */
export function getEmailAdapter(): EmailAdapter {
  // Use SMTP if credentials configured
  if (process.env.NODEMAILER_SERVICE && process.env.NODEMAILER_USER && process.env.NODEMAILER_PASS) {
    return new SMTPEmailAdapter()
  }
  // Fall back to console adapter
  return new ConsoleEmailAdapter()
}

/**
 * Generate reset password email content
 */
export function generateResetPasswordEmail(token: string, fullName: string): {
  subject: string
  text: string
  html: string
} {
  const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${token}`

  return {
    subject: 'Khôi phục mật khẩu - TrọMate',
    text: `Xin chào ${fullName},

Bạn đã yêu cầu khôi phục mật khẩu cho tài khoản TrọMate.

Nhấn vào liên kết sau để đặt lại mật khẩu:
${resetUrl}

Liên kết có hiệu lực trong 1 giờ.

Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.

Trân trọng,
Đội ngũ TrọMate`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Khôi phục mật khẩu - TrọMate</h2>
        <p>Xin chào <strong>${fullName}</strong>,</p>
        <p>Bạn đã yêu cầu khôi phục mật khẩu cho tài khoản TrọMate.</p>
        <p>Nhấn vào nút bên dưới để đặt lại mật khẩu:</p>
        <p>
          <a href="${resetUrl}"
             style="background-color: #3b82f6; color: white; padding: 12px 24px;
                    text-decoration: none; border-radius: 6px; display: inline-block;">
            Đặt lại mật khẩu
          </a>
        </p>
        <p style="color: #666; font-size: 14px;">
          Liên kết có hiệu lực trong 1 giờ.<br>
          Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.
        </p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;">
        <p style="color: #999; font-size: 12px;">
          Trân trọng,<br>
          Đội ngũ TrọMate
        </p>
      </div>
    `,
  }
}
