<?php
/**
 * Simple Email Sender for Klaproos Interieur
 * Works directly with any PHP hosting
 * No external services needed
 */

// Enable error reporting for debugging
error_reporting(E_ALL);
ini_set('display_errors', 0); // Don't show errors to users
ini_set('log_errors', 1);

// CORS headers
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json');

// Handle preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Only allow POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Method not allowed']);
    exit;
}

// Get POST data
$json = file_get_contents('php://input');
$data = json_decode($json, true);

if (!$data) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Invalid JSON']);
    exit;
}

// Validate required fields
$errors = [];

if (empty($data['name']) || strlen($data['name']) < 2) {
    $errors[] = 'Name is required';
}

if (empty($data['email']) || !filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
    $errors[] = 'Valid email is required';
}

if (empty($data['phone'])) {
    $errors[] = 'Phone is required';
}

if (empty($data['service'])) {
    $errors[] = 'Service is required';
}

if (empty($data['projectDescription']) || strlen($data['projectDescription']) < 10) {
    $errors[] = 'Project description is required (min 10 characters)';
}

// Check honeypot
if (!empty($data['website'])) {
    // Bot detected - silent fail
    http_response_code(200);
    echo json_encode(['success' => true, 'message' => 'Request received']);
    exit;
}

if (!empty($errors)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'errors' => $errors]);
    exit;
}

// Sanitize data
function sanitize($str) {
    return htmlspecialchars(strip_tags($str), ENT_QUOTES, 'UTF-8');
}

$name = sanitize($data['name']);
$email = sanitize($data['email']);
$phone = sanitize($data['phone']);
$service = sanitize($data['service']);
$contactMethod = isset($data['contactMethod']) ? sanitize($data['contactMethod']) : 'Not specified';
$budget = isset($data['budget']) ? sanitize($data['budget']) : 'Not specified';
$timing = isset($data['timing']) ? sanitize($data['timing']) : 'Not specified';
$projectDescription = sanitize($data['projectDescription']);
$notes = isset($data['notes']) ? sanitize($data['notes']) : 'None';
$source = isset($data['source']) ? sanitize($data['source']) : 'website';

// Generate request ID
$requestId = 'KL-' . date('Y') . '-' . strtoupper(substr(md5(uniqid()), 0, 6));

// Email destination
$to = 'klaproosinterieur@gmail.com';

// Email subject
$subject = "New Interior Design Consultation — $service — $name";

// Create HTML email
$htmlMessage = "
<!DOCTYPE html>
<html>
<head>
    <meta charset='UTF-8'>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #3B342E; margin: 0; padding: 20px; background: #FAF8F5; }
        .container { max-width: 600px; margin: 0 auto; background: white; border: 1px solid #DCD5CC; }
        .header { background: #E9E2D7; padding: 30px; text-align: center; border-bottom: 3px solid #C6A56A; }
        .header h1 { margin: 0; font-size: 28px; color: #3B342E; }
        .header p { margin: 8px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 0.2em; color: #7A7465; }
        .meta { background: #EFECE6; padding: 12px 20px; border-bottom: 1px solid #DCD5CC; font-size: 10px; text-transform: uppercase; color: #7A7465; }
        .content { padding: 30px; }
        .section { margin-bottom: 25px; padding-bottom: 20px; border-bottom: 1px solid #EFECE6; }
        .section:last-child { border-bottom: none; }
        .section-title { font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em; color: #C6A56A; font-weight: bold; margin: 0 0 15px; }
        .field { margin-bottom: 12px; }
        .field-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #7A7465; font-weight: 600; margin-bottom: 4px; }
        .field-value { font-size: 15px; color: #3B342E; }
        .service-badge { display: inline-block; background: #C6A56A; color: white; padding: 8px 14px; border-radius: 2px; font-size: 13px; font-weight: 600; }
        .footer { background: #EFECE6; padding: 20px; text-align: center; font-size: 11px; color: #7A7465; border-top: 1px solid #DCD5CC; }
    </style>
</head>
<body>
    <div class='container'>
        <div class='header'>
            <h1>Klaproos<br><span style='font-weight: 300; font-size: 24px;'>Interieur</span></h1>
            <p>New Consultation Request</p>
        </div>
        
        <div class='meta'>
            Request #$requestId &nbsp;&nbsp;|&nbsp;&nbsp; " . date('F j, Y, g:i a') . "
        </div>
        
        <div class='content'>
            <div class='section'>
                <p class='section-title'>Client Information</p>
                <div class='field'>
                    <div class='field-label'>Full Name</div>
                    <div class='field-value'>$name</div>
                </div>
                <div class='field'>
                    <div class='field-label'>Email Address</div>
                    <div class='field-value'><a href='mailto:$email'>$email</a></div>
                </div>
                <div class='field'>
                    <div class='field-label'>Phone Number</div>
                    <div class='field-value'><a href='tel:$phone'>$phone</a></div>
                </div>
                <div class='field'>
                    <div class='field-label'>Preferred Contact Method</div>
                    <div class='field-value'>$contactMethod</div>
                </div>
            </div>
            
            <div class='section'>
                <p class='section-title'>Request Details</p>
                <div class='field'>
                    <div class='field-label'>Service Requested</div>
                    <div class='field-value'><span class='service-badge'>$service</span></div>
                </div>
                <div class='field'>
                    <div class='field-label'>Approximate Budget</div>
                    <div class='field-value'>$budget</div>
                </div>
                <div class='field'>
                    <div class='field-label'>Project Timeline</div>
                    <div class='field-value'>$timing</div>
                </div>
            </div>
            
            <div class='section'>
                <p class='section-title'>Project Description</p>
                <div class='field-value'>" . nl2br($projectDescription) . "</div>
            </div>
            
            " . ($notes !== 'None' ? "
            <div class='section'>
                <p class='section-title'>Additional Notes</p>
                <div class='field-value'>" . nl2br($notes) . "</div>
            </div>
            " : "") . "
        </div>
        
        <div class='footer'>
            <p style='margin: 0 0 8px;'><strong>Source:</strong> $source</p>
            <p style='margin: 8px 0 0; font-size: 12px;'>
                Klaproos Interieur<br>
                Interior Design & Furniture Curation
            </p>
        </div>
    </div>
</body>
</html>
";

// Plain text version
$textMessage = "
KLAPROOS INTERIEUR — NEW CONSULTATION REQUEST

Request #$requestId
" . date('F j, Y, g:i a') . "

CLIENT INFORMATION
==================
Name: $name
Email: $email
Phone: $phone
Preferred Contact: $contactMethod

REQUEST DETAILS
===============
Service: $service
Budget: $budget
Timeline: $timing

PROJECT DESCRIPTION
===================
$projectDescription

" . ($notes !== 'None' ? "
ADDITIONAL NOTES
================
$notes
" : "") . "

Source: $source

---
To reply to this client, use: $email
";

// Email headers
$headers = [
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'From: Klaproos Interieur <noreply@klaproosinterieur.nl>',
    'Reply-To: ' . $email,
    'X-Mailer: PHP/' . phpversion(),
    'X-Priority: 1',
    'Importance: High'
];

// Send email
$sent = mail($to, $subject, $htmlMessage, implode("\r\n", $headers));

if ($sent) {
    http_response_code(200);
    echo json_encode([
        'success' => true,
        'message' => 'Your consultation request has been received. We will be in touch soon.',
        'requestId' => $requestId
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Failed to send email. Please try again or contact us directly at klaproosinterieur@gmail.com'
    ]);
}
?>
