# 🤖 Google AI Studio App Builder - Project Continuation Prompt

## Project Overview
**Klaproos Interieur** - Premium Interior Design & Furniture Curation Website with Google AI Studio integration. This is a static frontend with serverless backend architecture, multilingual (Persian/English/Dutch), featuring a working consultation request system with Google Gemini AI chat functionality.

---

## 📁 Project Structure

```
/ (root)
│
├── index.html              # Homepage (Dutch primary)
├── service.html            # Services page
├── consultation.html       # Consultation request page
├── about.html              # About page
│
├── css/
│   ├── style.css           # Main design system (950+ lines)
│   ├── consultation.css    # Consultation page styles
│   └── vendor/
│       └── bootstrap.min.css
│
├── js/
│   ├── main.js                     # Core site scripts
│   ├── transitions.js              # Page transition effects
│   ├── consultation-widget.js      # Floating consultation button (all pages)
│   ├── consultation-form.js        # Consultation page form handler
│   ├── contact-form-integration.js # Contact form in homepage
│   └── data/
│       └── services.js             # Service definitions - SINGLE SOURCE OF TRUTH
│
├── api/
│   └── consultation.js             # Serverless function - POST /api/consultation
│   └── chat.js                     # Google AI Studio chat endpoint
│   └── chat-stream.js              # Google AI Studio streaming chat endpoint
│
├── functions/api/                  # Cloudflare Workers version
│   ├── consultation.js
│   ├── chat.js
│   └── chat-stream.js
│
├── en/                             # English versions
│   ├── index.html
│   ├── about.html
│   ├── service.html
│   └── consultation.html
│
├── fa/                             # Persian versions
│   ├── index.html
│   ├── about.html
│   ├── service.html
│   ├── consultation.html
│   ├── before-after-section.html
│   ├── test-images.html
│   └── _translation_ref.txt
│
├── nl/                             # Dutch versions
│   ├── index.html
│   ├── about.html
│   ├── service.html
│   └── consultation.html
│
├── img/                            # All images and assets
├── .env.example                    # Environment template
├── package.json                    # Dependencies and scripts
├── wrangler.toml                   # Cloudflare Pages config
├── vercel.json                     # Vercel deployment config
├── _routes.json                    # Cloudflare Routes
├── _headers                        # Cloudflare headers
└── README.md                       # Getting started
```

---

## ▶️ Local Development

### Prerequisites
- Node.js >= 18.0.0
- npm or yarn
- Cloudflare account (for Pages deployment)

### Running Locally

```bash
# 1. Install dependencies
npm install

# 2. Set up environment variables
# Copy .env.example to .env.local and fill in:
cp .env.example .env.local

# 3. Start development server
npm run dev
# Opens at http://localhost:8787 (Wrangler dev) OR http://localhost:3000 (Express)

# 4. OR use simple Python server (no dependencies needed)
python -m http.server 8000
# Then visit: http://localhost:8000
```

### Environment Variables (`.env.local`)
Create this file with your values:

```
# Required for API functionality
TURNSTILE_SECRET_KEY=your_turnstile_secret_key_here
EMAIL_API_KEY=your_resend_api_key_here
EMAIL_FROM=noreply@klaproosinterieur.nl        # optional, default used
CONTACT_TO_EMAIL=klaproosinterieur@gmail.com   # optional, default used

# Optional: Gemini AI key (for chat functionality)
GEMINI_API_KEY=your_gemini_api_key_here
```

---

## 🌐 Multilingual Support

### Supported Languages
- **Dutch** (primary, default)
- **English** (`en/` folder)
- **Persian/Farsi** (`fa/` folder)

### Language Routing
- `/` or `/nl/` → Dutch index
- `/en/` → English index
- `/fa/` → Persian index

### Adding New Language
1. Create language folder (`en/`, `fa/`, `nl/`)
2. Copy index.html and modify content
3. Update navigation in all pages
4. Add language redirect rules to server.js if needed

### Translation Files
- `fa/_translation_ref.txt` - Reference for Persian translations
- All text content is hardcoded in HTML files per language

---

## 🔧 API Endpoints

### 1. Consultation Request API
**Endpoint:** `POST /api/consultation`  
**Server:** Express (server.js) or Cloudflare Workers

**Request Body (JSON):**
```json
{
  "name": "string (2-100 chars)",           // Required
  "phone": "string (7-20 chars, validated)", // Required
  "email": "string (valid email)",            // Required
  "service": "string (one of 7 allowed)",     // Required
  "contactMethod": "email|phone|whatsapp",    // optional
  "budget": "string",                         // optional
  "timing": "string",                         // optional
  "projectDescription": "string (10-3000 chars)", // Required
  "notes": "string (max 3000 chars)",         // optional
  "source": "floating-widget|consultation-page|contact-form", // optional
  "turnstileToken": "string",                 // Required (CAPTCHA)
  "website": "",                              // Honeypot - must be empty
  "_gotcha": ""                               // Honeypot - must be empty
}
```

**Success Response:**
```json
{
  "success": true,
  "message": "Your consultation request has been received successfully",
  "requestId": "KL-2026-ABC123"
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "Error message",
  "errors": ["validation error 1", "..."]
}
```

**Validation Rules:**
- Name: minimum 2 characters
- Phone: international format, digits/spaces/+/-(), 7-20 chars
- Email: valid format, max 254 chars
- Service: must be one of 7 allowed values
- Project description: minimum 10 characters, maximum 3000
- Turnstile token: required for verification
- Honeypot fields (website, _gotcha): must be empty

### 2. Google AI Studio Chat API
**Endpoint:** `POST /api/chat`  
**Purpose:** Gemini AI chat integration for Google AI Studio App Builder

**Request Body (JSON):**
```json
{
  "prompt": "string",                    // Required - user's question/prompt
  "systemInstruction": "string",         // Optional - system prompt/guidance
  "history": [                           // Optional - chat history
    { "role": "user", "content": "..." },
    { "role": "model", "content": "..." }
  ],
  "model": "string"                        // Optional - gemini-2.0-flash-exp or gemini-1.5-pro
}
```

**Success Response:**
```json
{
  "success": true,
  "response": "AI-generated text response",
  "model": "gemini-2.0-flash-exp"
}
```

**Streaming Endpoint:** `POST /api/chat/stream`  
**Returns:** Server-Sent Events (SSE) stream with `data: {text}\n\n` format

### 3. Environment Variables (Server-side only)
- `TURNSTILE_SECRET_KEY` - Cloudflare Turnstile secret for CAPTCHA verification
- `EMAIL_API_KEY` - Resend API key for email delivery
- `EMAIL_FROM` - Sender email address (defaults to noreply@klaproosinterieur.nl)
- `CONTACT_TO_EMAIL` - Recipient email (defaults to klaproosinterieur@gmail.com)
- `GEMINI_API_KEY` - Google Gemini API key for AI chat functionality

---

## 🎨 Design System

### Color Palette (CSS Variables)
```css
--putty: #E9E3D8        /* Primary background */
--warm-beige: #E9E2D7   /* Secondary background */
--charcoal: #3B342E     /* Primary text */
--brass: #C6A56A        /* Accent color */
--blush: #D9B9B0        /* Soft accent */
--stone: #7A7465        /* Secondary text */
--line: #DCD5CC         /* Borders */
```

### Typography
- **Display/Headings:** Cormorant Garamond (Google Fonts)
- **Body/UI:** Hanken Grotesk (Google Fonts)

### Breakpoints
- Mobile: ≤ 900px
- Tablet: 901px - 1200px
- Desktop: > 1200px

### Services (7 options - SINGLE SOURCE OF TRUTH)
Located in: `js/data/services.js`

```javascript
export const SERVICES = [
  { id: '...', value: 'Online Interior Advice', label: '...', ... },
  { id: '...', value: 'Home Visit Advice', label: '...', ... },
  { id: '...', value: 'Room Refresh', label: '...', ... },
  { id: '...', value: 'Complete Room', label: '...', ... },
  { id: '...', value: 'Whole Home', label: '...', ... },
  { id: '...', value: 'Design & Shop', label: '...', ... },
  { id: '...', value: 'Signature Home', label: '...', ... }
];
```

**Important:** Always update `js/data/services.js` AND `api/consultation.js` ALWAYS TOGETHER when adding/removing services.

---

## 📧 Email System

### Three Working Solutions

1. **FormSubmit (Recommended)** - `consultation-formsubmit.html`
   - One-time activation via email
   - No coding, no API keys
   - Free forever

2. **EmailJS** - `consultation-emailjs.html`
   - Requires EmailJS account setup
   - Customizable templates

3. **PHP Backend** - `api/send-email-simple.php`
   - Requires PHP hosting
   - Full control over email sending

### Form Validation (Frontend + Backend)
- Client-side: regex validation for email/phone
- Server-side: comprehensive validation + Turnstile verification
- Honeypot protection against bots

### Email Template Structure
- Professional HTML email with brand colors
- Includes: client info, service, budget, timing, project description
- Sanitized to prevent XSS
- Contains CTA "Reply to Client" button

---

## 🔒 Security Features

### Frontend
- Cloudflare Turnstile CAPTCHA verification
- Honeypot fields (website, _gotcha)
- Client-side validation (email regex, phone format)
- HTML sanitization on all inputs

### Backend
- Server-side Turnstile verification
- Rate limiting (3 requests/min per IP)
- Input validation and sanitization
- Service allowlist (only 7 allowed services)
- Request size limits (50KB max)
- CORS configuration for iFrame compatibility

### Never Commit
- `.env` or `.env.local` files
- Hardcoded API keys
- Secret keys in comments

---

## 🚀 Deployment

### Cloudflare Pages (Primary)
```bash
# 1. Login
wrangler login

# 2. Create project
wrangler pages project create klaproos-interieur

# 3. Deploy
wrangler pages deploy dist --project-name=klaproos-interieur --branch=main

# Or via git auto-deploy:
# Connect repo: klaproosinterieur-ux/Klaproos-Interieur
# Branch: main
# Build: (leave empty for static)
# Output: /
```

### Vercel (Alternative)
```bash
# Import project from GitHub
# Set environment variables in Vercel Dashboard
# Deploy automatically on push
```

### Required Environment Variables for Production
Set these in your deployment platform dashboard:

| Variable | Required | Description |
|----------|----------|-------------|
| `TURNSTILE_SECRET_KEY` | ✅ | Cloudflare Turnstile secret |
| `EMAIL_API_KEY` | ✅ | Resend API key |
| `GEMINI_API_KEY` | ⚠️ | Google Gemini API key (for chat) |
| `EMAIL_FROM` | ❌ | Optional, has default |
| `CONTACT_TO_EMAIL` | ❌ | Optional, has default |

---

## 🐛 Troubleshooting

### Common Issues

**1. "Turnstile verification failed"**
- Check TURNSTILE_SECRET_KEY is correct
- Ensure token is generated fresh from widget
- Check domain is not on Cloudflare blocklist
- Submit form quickly after page load

**2. "Email not received"**
- Verify FormSubmit activation completed
- Check spam folder
- Confirm EMAIL_API_KEY is valid
- Check Resend dashboard for delivery errors

**3. "AI chat not working"**
- Verify GEMINI_API_KEY is set
- Check model name (gemini-2.0-flash-exp or gemini-1.5-pro)
- Ensure API key has Gemini generative permissions
- Test with `/api/chat` endpoint directly

**4. "Mobile layout broken"**
- Test at 320px, 375px, 768px, 1024px
- Check viewport meta tag in HTML
- Verify CSS media queries work
- Test touch events on actual devices

**5. "Deployment failed"**
- Check Wrangler login: `wrangler whoami`
- Verify project name is unique in Cloudflare
- Review Cloudflare dashboard for specific errors
- Ensure dist/ folder exists and has files

### Debug Commands
```bash
# Check server logs
vercel logs --follow

# Test API locally
curl -X POST http://localhost:3000/api/consultation \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","phone":"+31612345678","email":"test@test.com",...}'

# Verify environment variables
vercel env list
```

---

## 📋 Continuation Checklist

When resuming work on this project:

### Code Quality
- [ ] Inspect before changing - never blindly rewrite
- [ ] Reuse existing code patterns (services.js, consultation-widget.js)
- [ ] Maintain design system consistency (CSS variables)
- [ ] Test after every modification
- [ ] Never expose secrets in code

### Multilingual
- [ ] All new text added to all three languages (en, fa, nl)
- [ ] Navigation works across languages
- [ ] Content alignment checked across languages
- [ ] Persian text direction handled correctly (RTL considerations)

### AI Integration
- [ ] GEMINI_API_KEY configured if adding AI features
- [ ] System instructions match project goals
- [ ] Chat endpoints working correctly
- [ ] Streaming functionality if needed

### Forms
- [ ] All form validations working
- [ ] Turnstile CAPTCHA verified
- [] Honeypot fields effective
- [ ] Email delivery tested
- [ ] Success/error messages shown

### Deployment
- [ ] Environment variables set in production
- [ ] Custom domain configured (klaproosinterieur.nl)
- [ ] SSL/HTTPS active
- [ ] Cross-browser tested
- [ ] Mobile responsive verified

---

## 🎯 Key Principles for AI Studio

1. **Always check git status** before making changes
2. **Preserve existing functionality** - don't break working features
3. **Update both frontend and backend** when modifying services
4. **Maintain multilingual consistency** across en/fa/nl
5. **Follow design system** - use CSS variables, not hardcoded colors
6. **Test locally before deploying**
7. **Respect security rules** - no secrets in frontend/code
8. **Document all changes** for future reference

---

## 📞 Need Help?

**Ask about:**
- Major architectural changes
- External service integrations
- Security concerns
- Performance optimizations
- Breaking changes

**Don't ask about:**
- Simple text changes
- Adding new services (follow existing pattern)
- Styling adjustments
- Content updates
- Translation needs

---

*This prompt was generated to enable seamless continuation of the Klaproos Interieur project in Google AI Studio App Builder. All project details, architecture, and best practices are included for immediate productivity.*