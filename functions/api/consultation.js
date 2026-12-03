// Cloudflare Workers Function - Consultation API Endpoint
export async function onRequest(context) {
  const { request, env } = context;
  
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ success: false, error: 'Method not allowed' }), {
      status: 450,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const body = await request.json();
    
    // Validation
    const errors = [];
    
    if (!body.name || typeof body.name !== 'string' || body.name.trim().length < 2) {
      errors.push('Name must be at least 2 characters');
    }
    
    if (!body.phone || typeof body.phone !== 'string' || !/^[\d\s\+\-\(\)]{7,20}$/.test(body.phone)) {
      errors.push('Phone number format is invalid');
    }
    
    if (!body.email || typeof body.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
      errors.push('Email format is invalid');
    }
    
    const ALLOWED_SERVICES = [
      'Online Interior Advice',
      'Home Visit Advice',
      'Room Refresh',
      'Complete Room',
      'Whole Home',
      'Design & Shop',
      'Signature Home'
    ];
    
    if (!body.service || typeof body.service !== 'string' || !ALLOWED_SERVICES.includes(body.service)) {
      errors.push('Invalid service selection');
    }
    
    if (!body.projectDescription || typeof body.projectDescription !== 'string' || body.projectDescription.trim().length < 5) {
      errors.push('Project description must be at least 5 characters');
    }
    
    if (body.contactMethod && !['email', 'phone', 'whatsapp'].includes(body.contactMethod)) {
      errors.push('Invalid contact method');
    }
    
    if (body.website || body._gotcha) {
      errors.push('Bot detected');
    }

    if (errors.length > 0) {
      return new Response(JSON.stringify({ success: false, error: errors.join(', ') }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // Generate request ID
    const year = new Date().getFullYear();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    const requestId = `KL-${year}-${random}`;

    // Send email notification via Resend
    const apiKey = env.EMAIL_API_KEY;
    const fromEmail = env.EMAIL_FROM || 'noreply@klaproosinterieur.nl';
    const toEmail = env.CONTACT_TO_EMAIL || 'klaproosinterieur@gmail.com';

    if (apiKey && !apiKey.includes('placeholder') && !apiKey.includes('your_resend') && apiKey.trim() !== '') {
      try {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: fromEmail,
            to: toEmail,
            reply_to: body.email,
            subject: `New Interior Design Consultation — ${body.service} — ${body.name} (${requestId})`,
            html: `
              <h2>New Consultation Request (${requestId})</h2>
              <p><strong>Name:</strong> ${body.name}</p>
              <p><strong>Email:</strong> ${body.email}</p>
              <p><strong>Phone:</strong> ${body.phone}</p>
              <p><strong>Service:</strong> ${body.service}</p>
              <p><strong>Budget:</strong> ${body.budget || 'Not specified'}</p>
              <p><strong>Timeline:</strong> ${body.timing || 'Not specified'}</p>
              <p><strong>Description:</strong></p>
              <blockquote style="background:#f4f4f4;padding:12px;border-left:4px solid #C6A56A;">
                ${body.projectDescription.replace(/\n/g, '<br>')}
              </blockquote>
              ${body.notes ? `<p><strong>Notes:</strong><br>${body.notes.replace(/\n/g, '<br>')}</p>` : ''}
            `
          })
        });
      } catch (err) {
        console.warn('[EMAIL] Error sending email:', err);
      }
    } else {
      console.log(`[EMAIL] (Dev/Demo Mode) New consultation received:`, {
        requestId,
        client: body.name,
        email: body.email,
        phone: body.phone,
        service: body.service,
        description: body.projectDescription
      });
    }

    return new Response(JSON.stringify({
      success: true,
      message: 'Consultation request received successfully',
      requestId
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err) {
    return new Response(JSON.stringify({ success: false, error: 'Server error processing consultation request.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}