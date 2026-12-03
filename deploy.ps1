# Klaproos Interieur - Deployment Script
Write-Host "Starting Klaproos Interieur Optimization & Deployment..." -ForegroundColor Cyan

# Execute Node.js Bundle & Optimization Pipeline
Write-Host "Running CSS/JS/HTML Optimization pipeline..." -ForegroundColor Yellow
node bundle-optimize.cjs

# Clean dist
Write-Host "Cleaning dist folder..." -ForegroundColor Yellow
if (Test-Path "dist") { 
    Remove-Item -Path "dist" -Recurse -Force 
}
$null = New-Item -ItemType Directory -Path "dist" -Force

# Copy files
Write-Host "Copying files to dist..." -ForegroundColor Yellow
Copy-Item "index.html" "dist/index.html" -Force
Copy-Item "service.html" "dist/service.html" -Force
Copy-Item "about.html" "dist/about.html" -Force
Copy-Item "consultation.html" "dist/consultation.html" -Force
Copy-Item "css" "dist/css" -Recurse -Force
Copy-Item "js" "dist/js" -Recurse -Force
Copy-Item "img" "dist/img" -Recurse -Force
Copy-Item "en" "dist/en" -Recurse -Force
Copy-Item "fa" "dist/fa" -Recurse -Force
Copy-Item "nl" "dist/nl" -Recurse -Force
Copy-Item "_headers" "dist/_headers" -Force
Copy-Item "robots.txt" "dist/robots.txt" -Force
Copy-Item "sitemap.xml" "dist/sitemap.xml" -Force
Copy-Item "_routes.json" "dist/_routes.json" -Force
Copy-Item "metadata.json" "dist/metadata.json" -Force
if (Test-Path "functions") { Copy-Item "functions" "dist/functions" -Recurse -Force }
if (Test-Path "favicon.svg") { Copy-Item "favicon.svg" "dist/favicon.svg" -Force }
if (Test-Path "favicon.png") { Copy-Item "favicon.png" "dist/favicon.png" -Force }
if (Test-Path "apple-touch-icon.png") { Copy-Item "apple-touch-icon.png" "dist/apple-touch-icon.png" -Force }

Write-Host "Files copied successfully!" -ForegroundColor Green

# Count files
$fileCount = (Get-ChildItem -Path "dist" -Recurse -File).Count
Write-Host "Total files in dist: $fileCount" -ForegroundColor Cyan

# Deploy to Cloudflare Pages
Write-Host "Deploying to Cloudflare Pages..." -ForegroundColor Yellow
wrangler pages deploy dist --project-name=klaproos-interieur --branch=main

Write-Host ""
Write-Host "Deployment completed successfully!" -ForegroundColor Green
Write-Host "Visit: https://klaproosinterieur.nl" -ForegroundColor Cyan
