import nodemailer, { type SendMailOptions , type Transporter } from 'nodemailer'
import { randomInt } from "crypto"

interface SendEmailParams {
    to: string | string[]
    subject: string
    html?: string
    attachments?: SendMailOptions["attachments"]
}

export class EmailService {
    private readonly transporter:nodemailer.Transporter

    constructor() {
        this.transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: "mohandelgn88889@gmail.com",
                pass: "bpaydzhqdfhpfwwa"
            }
        })
    }

    sendEmail = async ({ to, subject, html, attachments }: SendEmailParams): Promise<boolean> => {
        const info = await this.transporter.sendMail({
            from: '"Mohand" <mohandelgn88889@example.com>',
            to,
            subject,
            html: html || "",
            attachments: attachments || []
        })

        return info.accepted.length > 0
    }

    generate_otp = async (): Promise<string> => {
        return randomInt(1000, 10000).toString()
    }
}

export default new EmailService()