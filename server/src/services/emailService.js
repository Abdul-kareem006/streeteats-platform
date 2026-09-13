const nodemailer = require('nodemailer');

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.ethereal.email';
const SMTP_PORT = process.env.SMTP_PORT || 587;
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';

let transporter = null;

if (SMTP_USER && SMTP_PASS) {
    transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: Number(SMTP_PORT) === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS }
    });
} else {
    // Development / Test mode transporter fallback
    transporter = nodemailer.createTransport({
        jsonTransport: true
    });
}

/**
 * Asynchronous Non-blocking Email Dispatcher
 */
async function sendEmail({ to, subject, html, text }) {
    if (!to) return;
    setImmediate(async () => {
        try {
            const mailOptions = {
                from: '"StreetEats B2B Marketplace" <noreply@streeteats.com>',
                to,
                subject,
                text: text || subject,
                html: html || `<p>${subject}</p>`
            };
            const info = await transporter.sendMail(mailOptions);
            console.log(`✉️ Transactional Email dispatched to [${to}] - Subject: "${subject}"`);
        } catch (err) {
            console.error(`⚠️ Email dispatch warning to [${to}]:`, err.message);
        }
    });
}

async function sendWelcomeEmail({ to, fullName, role }) {
    return sendEmail({
        to,
        subject: `Welcome to StreetEats Platform - ${role.toUpperCase()}`,
        html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                <h2 style="color: #ea580c;">Welcome to StreetEats, ${fullName}!</h2>
                <p>Thank you for registering as a <strong>${role}</strong> on the StreetEats B2B Marketplace.</p>
                <p>Your account is currently under verification by our administrative team. You will be notified as soon as your account is approved.</p>
                <hr style="border: 1px solid #eee;" />
                <p style="font-size: 12px; color: #777;">StreetEats Engineering & Operations Team</p>
            </div>
        `
    });
}

async function sendOrderStatusEmail({ to, orderId, status, supplierName }) {
    return sendEmail({
        to,
        subject: `StreetEats Order #${orderId.toString().slice(-6)} Status Update: ${status.toUpperCase()}`,
        html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                <h2 style="color: #2563eb;">Order Status Updated</h2>
                <p>Your raw material order <strong>#${orderId}</strong> from <strong>${supplierName}</strong> has been updated to:</p>
                <div style="padding: 12px; background-color: #f3f4f6; font-size: 18px; font-weight: bold; border-radius: 8px;">
                    ${status.toUpperCase()}
                </div>
                <hr style="border: 1px solid #eee;" />
                <p style="font-size: 12px; color: #777;">StreetEats Marketplace</p>
            </div>
        `
    });
}

module.exports = {
    sendEmail,
    sendWelcomeEmail,
    sendOrderStatusEmail
};
