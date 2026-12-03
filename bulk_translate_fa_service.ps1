# -*- coding: utf-8 -*-
# Bulk Persian translation for remaining fa/service.html content

$filePath = "fa\service.html"
$content = Get-Content $filePath -Raw -Encoding UTF8

# Services 04-07 translations
$replacements = @(
    @{Old='Edition 04 · Complete Spatial Composition'; New='نسخه ۰۴ · ترکیب فضایی کامل'},
    @{Old='Complete Room'; New='اتاق کامل'},
    @{Old='Full interior architecture for a single room with deep functional and aesthetic refinement\.'; New='معماری داخلی کامل برای یک اتاق با ظرافت کاربردی و زیبایی‌شناختی عمیق.'},
    @{Old='Edition 05 · Multi-Room Orchestration'; New='نسخه ۰۵ · هماهنگ‌سازی چند اتاقه'},
    @{Old='Whole Home'; New='کل خانه'},
    @{Old='Edition 06 · Design \+ Purchase Management'; New='نسخه ۰۶ · طراحی \+ مدیریت خرید'},
    @{Old='Design & Shop'; New='طراحی و خرید'},
    @{Old='Edition 07 · Turnkey Atelier Service'; New='نسخه ۰۷ · خدمات کلید در دست استودیو'},
    @{Old='Signature Home'; New='خانه امضاء'},
    @{Old='What is NOT Included in Edition 04'; New='مواردی که در نسخه ۰۴ شامل نمی‌شود'},
    @{Old='What is NOT Included in Edition 05'; New='مواردی که در نسخه ۰۵ شامل نمی‌شود'},
    @{Old='What is NOT Included in Edition 06'; New='مواردی که در نسخه ۰۶ شامل نمی‌شود'},
    @{Old='What is NOT Included in Edition 07'; New='مواردی که در نسخه ۰۷ شامل نمی‌شود'},
    @{Old='All deliverables from Room Refresh package'; New='تمام موارد قابل تحویل از بسته تازه‌سازی اتاق'},
    @{Old='All deliverables from Complete Room package'; New='تمام موارد قابل تحویل از بسته اتاق کامل'},
    @{Old='All deliverables from Whole Home package'; New='تمام موارد قابل تحویل از بسته کل خانه'},
    @{Old='Custom furniture design and fabrication coordination'; New='طراحی مبلمان سفارشی و هماهنگی ساخت'},
    @{Old='Direct purchase execution with trade pricing access'; New='اجرای خرید مستقیم با دسترسی به قیمت تجاری'},
    @{Old='On-site installation and final styling supervision'; New='نصب در محل و نظارت بر استایلینگ نهایی'},
    @{Old='Full-service delivery coordination'; New='هماهنگی تحویل خدمات کامل'},
    @{Old='Trade pricing access'; New='دسترسی به قیمت تجاری'},
    @{Old='White-glove installation'; New='نصب دستکش سفید'},
    @{Old='Post-move styling assistance'; New='کمک استایلینگ پس از جابجایی'}
)

foreach ($r in $replacements) {
    $content = $content -creplace $r.Old,$r.New
}

# Write back with UTF-8 BOM
$Utf8NoBomEncoding = New-Object System.Text.UTF8Encoding $False
[System.IO.File]::WriteAllText($filePath, $content, $Utf8NoBomEncoding)

Write-Host "Bulk translation completed for fa/service.html" -ForegroundColor Green
