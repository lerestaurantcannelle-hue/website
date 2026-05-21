// ─────────────────────────────────────────────────────────────
// Netlify Function: submission-created
// Déclenché automatiquement par Netlify quand un formulaire est soumis.
// Envoie un email de confirmation au client via Resend.
//
// Variables d'environnement requises (Netlify > Site config > Env vars):
//   RESEND_API_KEY  — clé API Resend (commence par re_...)
// ─────────────────────────────────────────────────────────────

exports.handler = async function(event) {
  try {
    const body = JSON.parse(event.body || '{}');
    const submission = body.payload || {};
    const formName = submission.form_name;
    const data = submission.data || {};

    // Only handle reservation form (not contact form if there is one)
    if (formName !== 'reservation') {
      return { statusCode: 200, body: 'Skipped (not reservation)' };
    }

    // Required: customer email
    const clientEmail = (data.email || '').trim();
    if (!clientEmail) {
      console.log('No client email — skipping confirmation send.');
      return { statusCode: 200, body: 'No client email' };
    }

    // Check API key
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error('RESEND_API_KEY env var not set');
      return { statusCode: 500, body: 'Server config error: missing RESEND_API_KEY' };
    }

    // Extract reservation data
    const nom = (data.nom || '').trim();
    const tel = (data.tel || '').trim();
    const date = (data.date || '').trim();
    const heure = (data.heure || '').trim();
    const couverts = (data.couverts || '').toString();
    const occasion = (data.occasion || '').trim();

    const dateFR = formatDateFR(date);
    const prenom = nom.split(' ')[0] || 'cher client';

    // Build email content
    const html = buildEmailHTML({ prenom, nom, dateFR, heure, couverts, tel, occasion });
    const text = buildEmailText({ prenom, nom, dateFR, heure, couverts, tel, occasion });

    // Send via Resend
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'Restaurant Cannelle <contact@lerestaurantcannelle.fr>',
        to: [clientEmail],
        reply_to: 'contact@lerestaurantcannelle.fr',
        subject: `Votre réservation chez Cannelle — ${dateFR} à ${heure}`,
        html: html,
        text: text
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Resend API error:', response.status, errText);
      return { statusCode: 500, body: 'Email send failed: ' + errText };
    }

    const result = await response.json();
    console.log('Confirmation email sent to', clientEmail, '— ID:', result.id);

    return {
      statusCode: 200,
      body: JSON.stringify({ ok: true, emailId: result.id })
    };

  } catch (err) {
    console.error('Function error:', err);
    return { statusCode: 500, body: 'Error: ' + (err.message || err) };
  }
};

// ─── Helpers ─────────────────────────────────────────────────

function formatDateFR(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const days = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
    const months = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  } catch(e) {
    return iso;
  }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildEmailHTML({ prenom, nom, dateFR, heure, couverts, tel, occasion }) {
  const safeFirst = escapeHtml(prenom);
  const safeName = escapeHtml(nom);
  const safeDate = escapeHtml(dateFR);
  const safeHeure = escapeHtml(heure);
  const safeCouv = escapeHtml(couverts);
  const safeTel = escapeHtml(tel);
  const safeOcc = escapeHtml(occasion);
  const couvLabel = parseInt(couverts) === 1 ? 'couvert' : 'couverts';

  const occRow = occasion ? `
    <tr>
      <td style="padding:10px 0;color:#666;font-size:13px;letter-spacing:.12em;text-transform:uppercase;width:120px;">Occasion</td>
      <td style="padding:10px 0;color:#1A1A1A;font-size:16px;font-family:'Bodoni Moda',Georgia,serif;font-style:italic;">${safeOcc}</td>
    </tr>` : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Réservation confirmée — Restaurant Cannelle</title>
</head>
<body style="margin:0;padding:0;background:#FAFAF7;font-family:-apple-system,'Segoe UI',Roboto,sans-serif;color:#1A1A1A;">
<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background:#FAFAF7;padding:30px 15px;">
  <tr>
    <td align="center">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="560" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.06);">

        <!-- Header dark with Turkish welcome -->
        <tr>
          <td style="background:linear-gradient(160deg,#1A2B35 0%,#0D1C24 100%);padding:40px 30px;text-align:center;">
            <div style="font-family:Georgia,'Bodoni Moda',serif;font-style:italic;font-size:30px;color:#D4A843;letter-spacing:.01em;margin-bottom:8px;">Hoş geldiniz</div>
            <div style="font-family:Georgia,'Bodoni Moda',serif;font-size:22px;color:#fff;font-weight:400;">Bienvenue chez Cannelle</div>
            <div style="height:1px;background:rgba(255,255,255,.15);margin:18px auto 0;width:60px;"></div>
          </td>
        </tr>

        <!-- Greeting -->
        <tr>
          <td style="padding:32px 36px 8px 36px;">
            <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#1A1A1A;">
              Bonjour <strong>${safeFirst}</strong>,
            </p>
            <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#444;">
              Nous avons bien reçu votre réservation et avons hâte de vous accueillir au restaurant.
            </p>
          </td>
        </tr>

        <!-- Reservation card -->
        <tr>
          <td style="padding:0 36px 8px 36px;">
            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border:1px solid rgba(61,122,138,.18);border-radius:8px;background:#FAFAF7;">
              <tr>
                <td style="padding:20px 24px;">
                  <div style="font-size:11px;letter-spacing:.26em;text-transform:uppercase;color:#C0183A;margin-bottom:14px;font-weight:500;">Votre réservation</div>
                  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                    <tr>
                      <td style="padding:10px 0;color:#666;font-size:13px;letter-spacing:.12em;text-transform:uppercase;width:120px;border-bottom:1px dashed rgba(0,0,0,.08);">Date</td>
                      <td style="padding:10px 0;color:#1A1A1A;font-size:16px;font-family:Georgia,'Bodoni Moda',serif;border-bottom:1px dashed rgba(0,0,0,.08);text-transform:capitalize;">${safeDate}</td>
                    </tr>
                    <tr>
                      <td style="padding:10px 0;color:#666;font-size:13px;letter-spacing:.12em;text-transform:uppercase;border-bottom:1px dashed rgba(0,0,0,.08);">Heure</td>
                      <td style="padding:10px 0;color:#1A1A1A;font-size:16px;font-family:Georgia,'Bodoni Moda',serif;border-bottom:1px dashed rgba(0,0,0,.08);">${safeHeure}</td>
                    </tr>
                    <tr>
                      <td style="padding:10px 0;color:#666;font-size:13px;letter-spacing:.12em;text-transform:uppercase;${occasion ? 'border-bottom:1px dashed rgba(0,0,0,.08);' : ''}">Couverts</td>
                      <td style="padding:10px 0;color:#1A1A1A;font-size:16px;font-family:Georgia,'Bodoni Moda',serif;${occasion ? 'border-bottom:1px dashed rgba(0,0,0,.08);' : ''}">${safeCouv} ${couvLabel}</td>
                    </tr>
                    ${occRow}
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Closing message -->
        <tr>
          <td style="padding:24px 36px 8px 36px;">
            <p style="margin:0 0 8px;font-size:15px;line-height:1.7;color:#444;">
              À très bientôt,<br>
              <em style="font-family:Georgia,serif;color:#3D7A8A;">L'équipe Cannelle</em>
            </p>
          </td>
        </tr>

        <!-- Info row -->
        <tr>
          <td style="padding:8px 36px 24px 36px;">
            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-top:16px;border-top:1px solid rgba(0,0,0,.06);padding-top:18px;">
              <tr>
                <td style="font-size:12px;color:#888;line-height:1.7;">
                  <strong style="color:#1A1A1A;">Restaurant Cannelle</strong><br>
                  27 rue de l'Abbé Grégoire — 75006 Paris<br>
                  <a href="tel:+33145487532" style="color:#3D7A8A;text-decoration:none;">01 45 48 75 32</a>
                  &nbsp;·&nbsp;
                  <a href="mailto:contact@lerestaurantcannelle.fr" style="color:#3D7A8A;text-decoration:none;">contact@lerestaurantcannelle.fr</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Cancellation note -->
        <tr>
          <td style="padding:0 36px 28px 36px;">
            <div style="background:rgba(122,158,126,.08);border-left:3px solid #7A9E7E;padding:10px 14px;border-radius:3px;font-family:Georgia,serif;font-style:italic;font-size:13px;color:#666;line-height:1.5;">
              En cas d'empêchement, merci de nous prévenir par téléphone ou en répondant à cet email.
            </div>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function buildEmailText({ prenom, nom, dateFR, heure, couverts, tel, occasion }) {
  const couvLabel = parseInt(couverts) === 1 ? 'couvert' : 'couverts';
  return `Hoş geldiniz — Bienvenue chez Cannelle

Bonjour ${prenom},

Nous avons bien reçu votre réservation et avons hâte de vous accueillir au restaurant.

VOTRE RÉSERVATION
─────────────────
Date     : ${dateFR}
Heure    : ${heure}
Couverts : ${couverts} ${couvLabel}${occasion ? '\nOccasion : ' + occasion : ''}

À très bientôt,
L'équipe Cannelle

—
Restaurant Cannelle
27 rue de l'Abbé Grégoire — 75006 Paris
01 45 48 75 32 · contact@lerestaurantcannelle.fr

En cas d'empêchement, merci de nous prévenir par téléphone ou en répondant à cet email.
`;
}
