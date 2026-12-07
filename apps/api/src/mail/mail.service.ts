import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import type { SendMailOptions, Transporter } from 'nodemailer';

@Injectable()
export class MailService {
    private readonly logger = new Logger(MailService.name);
    private readonly transporter: Transporter;
    private readonly fallbackTransporter?: Transporter;
    private readonly fallbackFrom?: string;

    constructor(private readonly configService: ConfigService) {
        const host = this.configService.getOrThrow<string>('SMTP_HOST');
        const port = Number(this.configService.getOrThrow<string>('SMTP_PORT'));
        const user = this.configService.get<string>('SMTP_USER');
        const pass = this.configService.get<string>('SMTP_PASSWORD');
        this.transporter = this.createTransport({
            host,
            port,
            user,
            pass,
            secure: port === 465 || this.configService.get<string>('SMTP_SECURE') === 'true',
            requireTLS: this.configService.get<string>('SMTP_REQUIRE_TLS') !== 'false',
            prefix: 'SMTP',
        });

        const fallbackHost = this.configService.get<string>('SMTP_FALLBACK_HOST')?.trim();
        if (fallbackHost) {
            const fallbackPort = Number(this.configService.get<string>('SMTP_FALLBACK_PORT') || 1025);
            if (fallbackHost !== host || fallbackPort !== port) {
                const fallbackUser = this.configService.get<string>('SMTP_FALLBACK_USER');
                const fallbackPass = this.configService.get<string>('SMTP_FALLBACK_PASSWORD');
                this.fallbackTransporter = this.createTransport({
                    host: fallbackHost,
                    port: fallbackPort,
                    user: fallbackUser,
                    pass: fallbackPass,
                    secure: fallbackPort === 465 || this.configService.get<string>('SMTP_FALLBACK_SECURE') === 'true',
                    requireTLS: this.configService.get<string>('SMTP_FALLBACK_REQUIRE_TLS') === 'true',
                    prefix: 'SMTP_FALLBACK',
                });
                this.fallbackFrom = this.configService.get<string>('SMTP_FALLBACK_FROM')?.trim() || undefined;
            }
        }
    }

    private createTransport(options: {
        host: string;
        port: number;
        user?: string;
        pass?: string;
        secure: boolean;
        requireTLS: boolean;
        prefix: string;
    }): Transporter {
        if (Boolean(options.user) !== Boolean(options.pass)) {
            throw new Error(`Set both ${options.prefix}_USER and ${options.prefix}_PASSWORD, or leave both empty`);
        }
        return nodemailer.createTransport({
            host: options.host,
            port: options.port,
            secure: options.secure,
            requireTLS: options.requireTLS,
            ...(options.user && options.pass ? { auth: { user: options.user, pass: options.pass } } : {}),
            // Fail fast instead of hanging the request for nodemailer's 2-minute default.
            connectionTimeout: 10_000,
            greetingTimeout: 10_000,
            socketTimeout: 20_000,
        });
    }

    private async sendMail(options: SendMailOptions) {
        try {
            await this.transporter.sendMail(options);
        } catch (error) {
            if (!this.fallbackTransporter) {
                throw error;
            }
            this.logger.warn(
                `Primary SMTP failed (${error instanceof Error ? error.message : String(error)}); falling back to secondary SMTP`,
            );
            await this.fallbackTransporter.sendMail({
                ...options,
                from: this.fallbackFrom ?? options.from,
            });
        }
    }

    async sendPasswordReset(email: string, url: string) {
        await this.sendMail({
            from: this.configService.getOrThrow<string>('SMTP_FROM'),
            to: email,
            subject: 'Reset your Ring Zero password',
            text: `Open this link to reset your Ring Zero password:\n${url}\n\nThis link expires in 1 hour and works once. If you did not request a reset, ignore this email.`,
        });
    }

    async sendVerification(email: string, url: string) {
        await this.sendMail({
            from: this.configService.getOrThrow<string>('SMTP_FROM'),
            to: email,
            subject: 'Verify your Ring Zero email',
            text: `Welcome to Ring Zero.\n\nOpen this link to verify your email:\n${url}\n\nThis link expires in 1 hour.`,
        });
    }
}
