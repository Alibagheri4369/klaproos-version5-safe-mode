/* ==========================================================================
   KLAPROOS INTERIEUR — Consultation Request API
   Vercel Serverless Function
   
   Environment Variables Required:
   - TURNSTILE_SECRET_KEY
   - EMAIL_API_KEY (Resend API Key)
   - EMAIL_FROM (default: noreply@klaproosinterieur.nl)
   - CONTACT_TO_EMAIL (default: klaproosinterieur@gmail.com)
   ========================================================================== */

const ALLOWED_SERVICES = [
  'Online Interior Advice',
  'Home Visit Advice',
  'Room Refresh',
  'Complete Room',
  'Whole Home',
  'Design & Shop',
  'Signature Home'
];

const ALLOWED_CONTACT_METHODS = ['email', 'phone', 'whatsapp'];
const ALLOWED_SOURCES = ['floating-widget', 'consultation-page', 'contact-form'];

// In-memory rate limiter (simple implementation)
const requests = new Map();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 3;

function rateLimit(ip) {
  const now = Date.now();
  const userRequests = requests.get(ip) || [];
  
  // Clean old requests
  const recentRequests = userRequests.filter(time => now - time < RATE_LIMIT_WINDOW);
  
  if (recentRequests.length >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }
  
  recentRequests.push(now);
  requests.set(ip, recentRequests);
  return true;
}

async function verifyTurnstile(token, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  
  if (!secret) {
    console.error('[TURNSTILE] SECRET_KEY not configured');
    return { success: false, error: 'CAPTCHA not configured' };
  }
  
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret,
        response: token,
        remoteip: ip
      })
    });
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('[TURNSTILE] Verification failed:', error);
    return { success: false, error: 'CAPTCHA verification failed' };
  }
}

function validateEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email) && email.length <= 254;
}

function validatePhone(phone) {
  // Allow international formats, digits, spaces, +, -, (, )
  const re = /^[\d\s\+\-\(\)]{7,20}$/;
  return re.test(phone);
}

function sanitizeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/\//g, '&#x2F;');
}

function validateRequest(body) {
  const errors = [];
  
  // Name
  if (!body.name || typeof body.name !== 'string') {
    errors.push('Name is required');
  } else if (body.name.trim().length < 2) {
    errors.push('Name must be at least 2 characters');
  } else if (body.name.length > 100) {
    errors.push('Name is too long (max 100 characters)');
  }
  
  // Phone
  if (!body.phone || typeof body.phone !== 'string') {
    errors.push('Phone number is required');
  } else if (!validatePhone(body.phone)) {
    errors.push('Phone number format is invalid');
  }
  
  // Email
  if (!body.email || typeof body.email !== 'string') {
    errors.push('Email is required');
  } else if (!validateEmail(body.email)) {
    errors.push('Email format is invalid');
  }
  
  // Service
  if (!body.service || typeof body.service !== 'string') {
    errors.push('Service selection is required');
  } else if (!ALLOWED_SERVICES.includes(body.service)) {
    errors.push('Invalid service selection');
  }
  
  // Project Description
  if (!body.projectDescription || typeof body.projectDescription !== 'string') {
    errors.push('Project description is required');
  } else if (body.projectDescription.trim().length < 10) {
    errors.push('Project description must be at least 10 characters');
  } else if (body.projectDescription.length > 3000) {
    errors.push('Project description is too long (max 3000 characters)');
  }
  
  // Optional: Contact Method
  if (body.contactMethod && !ALLOWED_CONTACT_METHODS.includes(body.contactMethod)) {
    errors.push('Invalid contact method');
  }
  
  // Optional: Budget (just check length)
  if (body.budget && body.budget.length > 100) {
    errors.push('Budget field is too long');
  }
  
  // Optional: Timing
  if (body.timing && body.timing.length > 100) {
    errors.push('Timing field is too long');
  }
  
  // Optional: Notes
  if (body.notes && body.notes.length > 3000) {
    errors.push('Additional notes are too long (max 3000 characters)');
  }
  
  // Source
  if (body.source && !ALLOWED_SOURCES.includes(body.source)) {
    errors.push('Invalid request source');
  }
  
  // Turnstile Token
  if (!body.turnstileToken || typeof body.turnstileToken !== 'string') {
    errors.push('CAPTCHA verification is required');
  }
  
  // Honeypot
  if (body.website || body._gotcha) {
    errors.push('Bot detected');
  }
  
  return errors;
}

function generateRequestId() {
  const year = new Date().getFullYear();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `KL-${year}-${random}`;
}

function formatSourceLabel(source) {
  const sourceMap = {
    'floating-widget': 'Floating Consultation Widget',
    'consultation-page': 'Consultation Page',
    'contact-form': 'Main Contact Form'
  };
  return sourceMap[source] || 'Website';
}

function generateEmailHtml(data) {
  const safeData = {
    name: sanitizeHtml(data.name),
    phone: sanitizeHtml(data.phone),
    email: sanitizeHtml(data.email),
    service: sanitizeHtml(data.service),
    contactMethod: sanitizeHtml(data.contactMethod || 'Not provided'),
    budget: sanitizeHtml(data.budget || 'Not provided'),
    timing: sanitizeHtml(data.timing || 'Not provided'),
    projectDescription: sanitizeHtml(data.projectDescription),
    notes: sanitizeHtml(data.notes || 'None provided'),
    source: formatSourceLabel(data.source || 'unknown'),
    requestId: generateRequestId(),
    date: new Date().toLocaleString('en-NL', { 
      timeZone: 'Europe/Amsterdam',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  };
  
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>New Interior Design Consultation — Klaproos Interieur</title>
  <!--[if mso]>
  <style type="text/css">
    body, table, td {font-family: Arial, Helvetica, sans-serif !important;}
  </style>
  <![endif]-->
</head>
<body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;">
  <!-- Preheader Text (hidden) -->
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">
    New interior design consultation request from ${safeData.name} — ${safeData.service} — Submitted via ${safeData.source}
  </div>
  
  <!-- Email Container -->
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #FAF8F5;">
    <tr>
      <td style="padding: 20px 10px;">
        <!-- Main Content Wrapper -->
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 680px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #DCD5CC; border-radius: 2px;">
          
          <!-- Header -->
          <tr>
            <td style="background-color: #E9E2D7; padding: 40px 30px; text-align: center; border-bottom: 3px solid #C6A56A;">
              <!-- Logo / Brand -->
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                <tr>
                  <td style="text-align: center;">
                    <h1 style="margin: 0 0 8px; font-size: 32px; font-weight: 400; color: #3B342E; letter-spacing: 0.02em; font-family: Georgia, 'Times New Roman', serif;">
                      Klaproos<br><span style="font-weight: 300; font-size: 28px;">Interieur</span>
                    </h1>
                    <div style="width: 60px; height: 1px; background-color: #C6A56A; margin: 12px auto;"></div>
                    <p style="margin: 0; font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em; color: #7A7465; font-weight: 600;">
                      New Consultation Request
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Request ID & Date Bar -->
          <tr>
            <td style="background-color: #EFECE6; padding: 12px 30px; border-bottom: 1px solid #DCD5CC;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                <tr>
                  <td style="text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.12em; color: #7A7465; font-weight: 600;">
                    Request #${safeData.requestId}
                  </td>
                  <td style="text-align: right; font-size: 10px; text-transform: uppercase; letter-spacing: 0.12em; color: #7A7465;">
                    ${safeData.date}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Main Title -->
          <tr>
            <td style="padding: 40px 30px 30px;">
              <h2 style="margin: 0; font-size: 24px; font-weight: 400; color: #3B342E; letter-spacing: -0.01em; line-height: 1.3; font-family: Georgia, 'Times New Roman', serif;">
                New Interior Design<br>Consultation Request
              </h2>
            </td>
          </tr>
          
          <!-- Project Overview Section -->
          <tr>
            <td style="padding: 0 30px 35px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #F9F7F4; border-left: 3px solid #C6A56A; padding: 20px;">
                <tr>
                  <td>
                    <p style="margin: 0 0 16px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em; color: #C6A56A; font-weight: 700;">
                      Project Overview
                    </p>
                    
                    <!-- Overview Grid -->
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                      <tr>
                        <td style="padding: 0 0 14px 0; width: 50%; vertical-align: top;">
                          <p style="margin: 0 0 4px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #7A7465; font-weight: 600;">Client</p>
                          <p style="margin: 0; font-size: 16px; color: #3B342E; font-weight: 500;">${safeData.name}</p>
                        </td>
                        <td style="padding: 0 0 14px 20px; width: 50%; vertical-align: top;">
                          <p style="margin: 0 0 4px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #7A7465; font-weight: 600;">Contact Method</p>
                          <p style="margin: 0; font-size: 16px; color: #3B342E;">${safeData.contactMethod}</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 0 0 14px 0; vertical-align: top;">
                          <p style="margin: 0 0 4px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #7A7465; font-weight: 600;">Budget</p>
                          <p style="margin: 0; font-size: 16px; color: #3B342E;">${safeData.budget}</p>
                        </td>
                        <td style="padding: 0 0 14px 20px; vertical-align: top;">
                          <p style="margin: 0 0 4px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #7A7465; font-weight: 600;">Timeline</p>
                          <p style="margin: 0; font-size: 16px; color: #3B342E;">${safeData.timing}</p>
                        </td>
                      </tr>
                      <tr>
                        <td colspan="2" style="padding: 12px 0 0 0; border-top: 1px solid #EFECE6;">
                          <p style="margin: 0 0 6px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #7A7465; font-weight: 600;">Requested Service</p>
                          <p style="margin: 0; display: inline-block; background-color: #C6A56A; color: #FFFFFF; padding: 8px 14px; border-radius: 2px; font-size: 13px; font-weight: 600; letter-spacing: 0.05em;">
                            ${safeData.service}
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Divider -->
          <tr>
            <td style="padding: 0 30px;">
              <div style="height: 1px; background-color: #EFECE6;"></div>
            </td>
          </tr>
          
          <!-- Client Details Section -->
          <tr>
            <td style="padding: 35px 30px;">
              <p style="margin: 0 0 18px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em; color: #C6A56A; font-weight: 700;">
                Client Details
              </p>
              
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                <tr>
                  <td style="padding: 0 0 12px 0;">
                    <p style="margin: 0 0 4px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #7A7465; font-weight: 600;">Full Name</p>
                    <p style="margin: 0; font-size: 16px; color: #3B342E; line-height: 1.5;">${safeData.name}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 0 0 12px 0;">
                    <p style="margin: 0 0 4px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #7A7465; font-weight: 600;">Email Address</p>
                    <p style="margin: 0; font-size: 16px; color: #3B342E; line-height: 1.5;">
                      <a href="mailto:${safeData.email}" style="color: #3B342E; text-decoration: none; border-bottom: 1px solid #C6A56A;">${safeData.email}</a>
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 0;">
                    <p style="margin: 0 0 4px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #7A7465; font-weight: 600;">Phone Number</p>
                    <p style="margin: 0; font-size: 16px; color: #3B342E; line-height: 1.5;">
                      <a href="tel:${safeData.phone}" style="color: #3B342E; text-decoration: none;">${safeData.phone}</a>
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Divider -->
          <tr>
            <td style="padding: 0 30px;">
              <div style="height: 1px; background-color: #EFECE6;"></div>
            </td>
          </tr>
          
          <!-- Project Description Section -->
          <tr>
            <td style="padding: 35px 30px;">
              <p style="margin: 0 0 18px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em; color: #C6A56A; font-weight: 700;">
                Project Description
              </p>
              <div style="font-size: 16px; color: #3B342E; line-height: 1.7; white-space: pre-wrap; word-wrap: break-word; font-family: Georgia, 'Times New Roman', serif;">
${safeData.projectDescription}
              </div>
            </td>
          </tr>
          
          <!-- Additional Notes Section (if provided) -->
          ${safeData.notes !== 'None provided' ? `
          <tr>
            <td style="padding: 0 30px;">
              <div style="height: 1px; background-color: #EFECE6;"></div>
            </td>
          </tr>
          <tr>
            <td style="padding: 35px 30px;">
              <p style="margin: 0 0 18px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em; color: #C6A56A; font-weight: 700;">
                Additional Notes
              </p>
              <div style="font-size: 15px; color: #3B342E; line-height: 1.7; white-space: pre-wrap; word-wrap: break-word;">
${safeData.notes}
              </div>
            </td>
          </tr>
          ` : ''}
          
          <!-- Divider -->
          <tr>
            <td style="padding: 0 30px;">
              <div style="height: 1px; background-color: #EFECE6;"></div>
            </td>
          </tr>
          
          <!-- Next Steps Section -->
          <tr>
            <td style="padding: 35px 30px;">
              <p style="margin: 0 0 18px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em; color: #C6A56A; font-weight: 700;">
                Next Step
              </p>
              <p style="margin: 0 0 16px; font-size: 15px; color: #3B342E; line-height: 1.7;">
                This consultation request was submitted through the Klaproos Interieur website. The client is awaiting follow-up from your team.
              </p>
              <p style="margin: 0 0 24px; font-size: 15px; color: #7A7465; line-height: 1.7;">
                Please review the project details and contact the client directly to discuss their interior design needs.
              </p>
              
              <!-- CTA Button -->
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="border-radius: 2px; background-color: #3B342E;">
                    <a href="mailto:${safeData.email}?subject=Re:%20Your%20Klaproos%20Interieur%20Consultation%20Request" style="display: inline-block; padding: 16px 32px; font-size: 11px; color: #FFFFFF; text-decoration: none; text-transform: uppercase; letter-spacing: 0.14em; font-weight: 700;">
                      Reply to Client
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="background-color: #EFECE6; padding: 30px; text-align: center; border-top: 1px solid #DCD5CC;">
              <p style="margin: 0 0 12px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.12em; color: #A8A292; font-weight: 600;">
                Source: ${safeData.source}
              </p>
              
              <div style="width: 40px; height: 1px; background-color: #C6A56A; margin: 18px auto;"></div>
              
              <p style="margin: 0 0 6px; font-size: 16px; color: #3B342E; font-weight: 500; letter-spacing: 0.01em; font-family: Georgia, 'Times New Roman', serif;">
                Klaproos Interieur
              </p>
              <p style="margin: 0 0 18px; font-size: 13px; color: #7A7465; font-style: italic;">
                Interior Design & Furniture Curation
              </p>
              
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 400px; margin: 0 auto;">
                <tr>
                  <td style="text-align: center; padding: 8px 0;">
                    <p style="margin: 0 0 4px; font-size: 9px; text-transform: uppercase; letter-spacing: 0.1em; color: #A8A292; font-weight: 600;">Primary Contact</p>
                    <p style="margin: 0;">
                      <a href="mailto:klaproosinterieur@gmail.com" style="font-size: 13px; color: #3B342E; text-decoration: none; border-bottom: 1px solid #C6A56A;">
                        klaproosinterieur@gmail.com
                      </a>
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="text-align: center; padding: 8px 0;">
                    <p style="margin: 0 0 4px; font-size: 9px; text-transform: uppercase; letter-spacing: 0.1em; color: #A8A292; font-weight: 600;">Phone</p>
                    <p style="margin: 0; font-size: 12px; color: #7A7465;">
                      <a href="tel:+31645968633" style="color: #7A7465; text-decoration: none;">+31 6 45 96 86 33</a>
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

async function sendEmail(data) {
  const apiKey = process.env.EMAIL_API_KEY;
  const fromEmail = process.env.EMAIL_FROM || 'noreply@klaproosinterieur.nl';
  const toEmail = process.env.CONTACT_TO_EMAIL || 'klaproosinterieur@gmail.com';
  
  if (!apiKey) {
    throw new Error('EMAIL_API_KEY not configured');
  }
  
  const subject = `New Interior Design Consultation — ${data.service} — ${data.name}`;
  const htmlContent = generateEmailHtml(data);
  
  // Using Resend API
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: fromEmail,
      to: toEmail,
      reply_to: data.email,
      subject: subject,
      html: htmlContent
    })
  });
  
  if (!response.ok) {
    const error = await response.text();
    console.error('[EMAIL] Send failed:', error);
    throw new Error('Email delivery failed');
  }
  
  return await response.json();
}

export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  
  if (req.method !== 'POST') {
    return res.status(405).json({ 
      success: false, 
      error: 'Method not allowed' 
    });
  }
  
  // Get client IP
  const ip = req.headers['x-forwarded-for'] || 
             req.headers['x-real-ip'] || 
             req.connection?.remoteAddress || 
             'unknown';
  
  // Rate limiting
  if (!rateLimit(ip)) {
    return res.status(429).json({
      success: false,
      error: 'Too many requests. Please try again later.'
    });
  }
  
  // Body size check (max 50KB)
  const bodySize = JSON.stringify(req.body).length;
  if (bodySize > 50000) {
    return res.status(413).json({
      success: false,
      error: 'Request body too large'
    });
  }
  
  // Validate request body
  const validationErrors = validateRequest(req.body);
  if (validationErrors.length > 0) {
    return res.status(400).json({
      success: false,
      errors: validationErrors
    });
  }
  
  // Verify Turnstile
  const turnstileResult = await verifyTurnstile(req.body.turnstileToken, ip);
  if (!turnstileResult.success) {
    console.error('[TURNSTILE] Verification failed:', turnstileResult);
    return res.status(400).json({
      success: false,
      error: 'Please verify that you are human and try again.'
    });
  }
  
  // Send email
  try {
    await sendEmail(req.body);
    
    return res.status(200).json({
      success: true,
      message: 'Your consultation request has been received. We will be in touch soon.'
    });
  } catch (error) {
    console.error('[API] Error:', error);
    return res.status(500).json({
      success: false,
      error: 'Something went wrong. Please try again or contact us directly.'
    });
  }
}
