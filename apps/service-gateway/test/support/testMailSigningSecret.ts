/**
 * The secret the real platform of the features signs its mails to the SMTP
 * mail service with, and which that service checks: `platform.mail.service`
 * and `extensions.smtp-mail.signingSecret` of the test configurations. A
 * test value, not a secret.
 */
export const testMailSigningSecret = `whsec_${Buffer.alloc(32, 9).toString("base64")}`;
