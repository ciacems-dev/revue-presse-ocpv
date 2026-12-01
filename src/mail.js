// Envoi facultatif du PDF par e-mail (désactivé si SMTP_HOST ou MAIL_TO est vide).
import nodemailer from 'nodemailer';
import { cfg } from './config.js';

export const mailEnabled = () => Boolean(cfg.smtp.host && cfg.smtp.to);
export const validationMailEnabled = () => Boolean(cfg.smtp.host && cfg.smtp.validationTo);

/** Envoie le PDF. `to` : liste d'adresses (DG par défaut) ; `prefix` : préfixe d'objet, ex. « [À valider] ». */
export async function sendRevue({ date, file, summary, to = cfg.smtp.to, prefix = '' }) {
  if (!cfg.smtp.host || !to) return false;
  const t = nodemailer.createTransport({
    host: cfg.smtp.host, port: cfg.smtp.port, secure: cfg.smtp.secure,
    auth: cfg.smtp.user ? { user: cfg.smtp.user, pass: cfg.smtp.pass } : undefined,
  });
  const d = date.split('-').reverse().join('/');
  await t.sendMail({
    from: cfg.smtp.from || cfg.smtp.user,
    to: to.split(/[;,]\s*/),
    subject: `${prefix ? prefix + ' ' : ''}Revue de presse OCPV du ${d}`,
    text: `${summary}\n\n${cfg.publicUrl ? 'Consulter et compléter la revue : ' + cfg.publicUrl + '\n' : ''}`,
    attachments: [{ filename: `Revue_presse_OCPV_${date}.pdf`, path: file }],
  });
  return true;
}
