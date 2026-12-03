# Quick Test Guide: Mobile Gallery Fix

## 🚀 Fast 5-Minute Test

### Setup
1. Open Chrome Browser
2. Press `F12` to open DevTools
3. Click "Toggle Device Toolbar" icon (or `Ctrl+Shift+M`)
4. Select "iPhone 12 Pro" from device dropdown
5. Navigate to: http://localhost:3000 (or https://klaproosinterieur.nl/)

### Test Steps

#### ✅ Step 1: Initial Load (10 seconds)
- Scroll down to the gallery section
- **Look for:** 5 category buttons at top ("Alles", "Woonkamer", "Keuken", "Slaapkamer", "Badkamer", "Werkruimte")
- **Verify:** First gallery panel is open showing a living room image
- **Check:** No horizontal scrollbar on the page

#### ✅ Step 2: Click "Keuken" Button (20 seconds)
- Click the "Keuken" (Kitchen) category button
- **Watch carefully:** Does the gallery slide left/right?
  - ✅ **PASS:** Gallery fades smoothly, stays in same position
  - ❌ **FAIL:** Gallery shifts horizontally or images slide from left

#### ✅ Step 3: Click Multiple Categories (30 seconds)
- Click these buttons in order: "Slaapkamer" → "Badkamer" → "Werkruimte" → "Alles"
- **Watch for:** Any horizontal movement of the gallery container
  - ✅ **PASS:** Only fade-out/fade-in transitions, no sideways movement
  - ❌ **FAIL:** Gallery drifts left or right with each click

#### ✅ Step 4: Measure Position (20 seconds)
Open DevTools Console and run:
```javascript
document.querySelector('.accordion-gallery').getBoundingClientRect().left
```
- Note the number (e.g., 16)
- Click a different category button
- Run the same command again
- **Verify:** Numbers are the same (±2px difference is acceptable)

#### ✅ Step 5: Check Console (10 seconds)
- Look at Console tab in DevTools
- **Verify:** No red error messages
- **Verify:** No warnings about transforms or positioning

---

## 📊 Quick Result

**Test Date:** ___________  
**Tester:** ___________

- [ ] ✅ Gallery fades smoothly between categories
- [ ] ✅ NO horizontal shifting observed
- [ ] ✅ Position measurement stable (within 2px)
- [ ] ✅ No console errors
- [ ] ✅ All categories display correct images

**Result:** PASS / FAIL

**Notes:** ________________________________________________

---

## 🔧 If Test Fails

### Scenario 1: Gallery Still Shifts Horizontally
**Possible causes:**
1. Browser cache not cleared
2. Old minified JS still loaded
3. Changes not deployed

**Fix:**
```powershell
# Rebuild minified files
cd "c:\Users\Alibexar\Downloads\klaproos-interieur"
npx terser js/accordion-gallery.js -o js/accordion-gallery.min.js --compress --mangle
npx cleancss -o "css/accordion-gallery.min.css" "css/accordion-gallery.css"

# Hard refresh browser: Ctrl+Shift+R
```

### Scenario 2: Fade Transition Not Happening
**Check:**
1. Are you testing on mobile viewport (<= 768px)?
2. Is this the initial page load? (First load doesn't fade, only category changes do)
3. Check if CSS opacity transition is being applied

### Scenario 3: JavaScript Error in Console
**Check:**
1. Exact error message
2. File and line number
3. Does error mention `_renderWithFadeTransition` or `_renderHTML`?

**Report this immediately** - indicates implementation issue

---

## 🖥️ Desktop Quick Test (2 minutes)

1. Resize browser to full width (> 768px)
2. Scroll to gallery
3. **Verify:** Horizontal 3D accordion displays
4. Hover over panels
5. **Verify:** 3D tilt animations work
6. Click category buttons
7. **Verify:** Direct transitions (no fade effect on desktop)
8. **Result:** Desktop should be UNCHANGED from before

---

## 📱 Real Device Test (Optional but Recommended)

If you have access to a real mobile device:

1. Connect phone to same WiFi network
2. Find your computer's IP address:
   ```powershell
   ipconfig
   # Look for IPv4 Address (e.g., 192.168.1.100)
   ```
3. On phone, open browser and navigate to: `http://[YOUR_IP]:3000`
4. Test category button clicks
5. Real device often reveals issues browser emulation misses

---

## ✅ Expected Behavior Summary

### Mobile (≤ 768px width)
1. Initial page load: Gallery renders instantly (no fade)
2. Click category button: Gallery fades out (250ms)
3. During fade: Content is swapped (invisible to user)
4. Gallery fades in (300ms) with new category images
5. Total transition: ~550ms smooth animation
6. **Critical:** Gallery container NEVER moves horizontally
7. Category buttons may scroll horizontally (this is OK)

### Desktop (> 768px width)
1. All behavior UNCHANGED from original
2. GSAP 3D animations on hover
3. Direct category switches (no fade effect)
4. Horizontal accordion layout

---

## 🎯 Pass/Fail Criteria

### MUST PASS (Critical)
- ✅ No horizontal gallery movement on mobile
- ✅ Smooth fade transitions on mobile
- ✅ Correct images for each category
- ✅ No JavaScript console errors
- ✅ Desktop unchanged

### NICE TO HAVE
- ✅ Transitions complete in ~550ms
- ✅ 60fps during animations
- ✅ Works on real mobile device

---

## 📞 Report Results

After testing, report:
1. **PASS** or **FAIL** status
2. Screenshots/video if failed
3. Browser and device used
4. Console errors (if any)
5. Measured position values

**Template:**
```
Status: PASS/FAIL
Browser: Chrome Mobile Emulation / Real iPhone / etc.
Viewport: 375px
Horizontal shift observed: YES/NO
Position stable: YES/NO
Console errors: YES/NO
Notes: [your observations]
```

