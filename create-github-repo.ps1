# GitHub Repository Creator
# This script creates a GitHub repository using REST API

Write-Host "=== GitHub Repository Creator ===" -ForegroundColor Cyan
Write-Host ""

# Repository details
$repoName = "klaproosinterieur-ux"
$repoDescription = "Klaproos Interieur - Premium Interior Design Consultation Website"
$isPrivate = $false  # Set to $true for private repository

Write-Host "Repository Name: $repoName" -ForegroundColor Yellow
Write-Host "Description: $repoDescription" -ForegroundColor Yellow
Write-Host "Visibility: $(if ($isPrivate) { 'Private' } else { 'Public' })" -ForegroundColor Yellow
Write-Host ""

# Check if user wants to continue
Write-Host "This script will create the repository on your GitHub account." -ForegroundColor Green
Write-Host ""
Write-Host "IMPORTANT: You need a GitHub Personal Access Token (PAT)" -ForegroundColor Red
Write-Host "To create one:" -ForegroundColor White
Write-Host "1. Go to: https://github.com/settings/tokens/new" -ForegroundColor White
Write-Host "2. Note: 'Create repos from Kiro'" -ForegroundColor White
Write-Host "3. Expiration: 7 days (or your preference)" -ForegroundColor White
Write-Host "4. Select scope: 'repo' (Full control of private repositories)" -ForegroundColor White
Write-Host "5. Click 'Generate token' and copy it" -ForegroundColor White
Write-Host ""

# Get GitHub token
$token = Read-Host "Enter your GitHub Personal Access Token (PAT)" -AsSecureString
$tokenPlainText = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($token)
)

if ([string]::IsNullOrWhiteSpace($tokenPlainText)) {
    Write-Host "Error: Token is required" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "Creating repository..." -ForegroundColor Yellow

# Prepare request body
$body = @{
    name = $repoName
    description = $repoDescription
    private = $isPrivate
    auto_init = $false
} | ConvertTo-Json

# Create repository
try {
    $headers = @{
        Authorization = "Bearer $tokenPlainText"
        Accept = "application/vnd.github+json"
        "X-GitHub-Api-Version" = "2022-11-28"
    }
    
    $response = Invoke-RestMethod -Uri "https://api.github.com/user/repos" `
        -Method Post `
        -Headers $headers `
        -Body $body `
        -ContentType "application/json"
    
    Write-Host ""
    Write-Host "✓ Repository created successfully!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Repository URL: $($response.html_url)" -ForegroundColor Cyan
    Write-Host "Clone URL (HTTPS): $($response.clone_url)" -ForegroundColor Cyan
    Write-Host "Clone URL (SSH): $($response.ssh_url)" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor Yellow
    Write-Host "1. The remote is already configured in your local repository" -ForegroundColor White
    Write-Host "2. Run: git push -u origin main" -ForegroundColor White
    Write-Host ""
    
    # Store success flag
    $true | Out-File -FilePath "repo-created.flag" -NoNewline
    
} catch {
    Write-Host ""
    Write-Host "Error creating repository:" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $responseBody = $reader.ReadToEnd()
        Write-Host "Response: $responseBody" -ForegroundColor Red
    }
    
    Write-Host ""
    Write-Host "Common issues:" -ForegroundColor Yellow
    Write-Host "- Repository already exists with this name" -ForegroundColor White
    Write-Host "- Token does not have repo scope" -ForegroundColor White
    Write-Host "- Token has expired" -ForegroundColor White
    
    exit 1
}
