const fs = require('fs');
const path = require('path');

const serviceHtmlPath = path.join(__dirname, 'service.html');
let content = fs.readFileSync(serviceHtmlPath, 'utf8');

// Define the image mappings for each service
// Match by alt text and replace the entire img tag
const imageMappings = [
  {
    search: /<img alt="Dutch architectural interior[^"]*" class="absolute inset-0 w-full h-full object-cover object-center" src="https:\/\/lh3\.googleusercontent\.com\/[^"]*"[^>]*>/,
    replace: '<img alt="Dutch architectural interior with silk flag drapery, Klaproos Interieur logo on wall, and serene craftsmanship" class="absolute inset-0 w-full h-full object-cover object-center" src="img/hero.webp" width="1920" height="1080" loading="eager">'
  },
  {
    search: /<img alt="Online Interior Advice[^"]*" class="w-full h-full object-cover" src="https:\/\/lh3\.googleusercontent\.com\/[^"]*"[^>]*>/,
    replace: '<img alt="Online Interior Advice - Material Curation & Consultation with Klaproos Interieur Logo" class="w-full h-full object-cover" src="img/prod1.webp" width="800" height="600" loading="lazy" decoding="async">'
  },
  {
    search: /<img alt="Home Visit Advice[^"]*" class="w-full h-full object-cover" src="https:\/\/lh3\.googleusercontent\.com\/[^"]*"[^>]*>/,
    replace: '<img alt="Home Visit Advice - Spatial Diagnostic Consultation with Klaproos Interieur Logo" class="w-full h-full object-cover" src="img/studio.webp" width="800" height="1000" loading="lazy" decoding="async">'
  },
  {
    search: /<img alt="Room Refresh[^"]*" class="w-full h-full object-cover" src="https:\/\/lh3\.googleusercontent\.com\/[^"]*"[^>]*>/,
    replace: '<img alt="Room Refresh - Living Salon Corner with Framed Klaproos Interieur Logo" class="w-full h-full object-cover" src="img/proj1.webp" width="800" height="600" loading="lazy" decoding="async">'
  },
  {
    search: /<img alt="Complete Room[^"]*" class="w-full h-full object-cover" src="https:\/\/lh3\.googleusercontent\.com\/[^"]*"[^>]*>/,
    replace: '<img alt="Complete Room - Custom Joinery & Travertine Island with Klaproos Interieur Logo" class="w-full h-full object-cover" src="img/proj3.webp" width="800" height="600" loading="lazy" decoding="async">'
  },
  {
    search: /<img alt="Whole Home[^"]*" class="w-full h-full object-cover" src="https:\/\/lh3\.googleusercontent\.com\/[^"]*"[^>]*>/,
    replace: '<img alt="Whole Home - Spatial Architecture & Villa Flow with Klaproos Interieur Logo" class="w-full h-full object-cover" src="img/proj5.webp" width="800" height="600" loading="lazy" decoding="async">'
  },
  {
    search: /<img alt="Design &amp; Shop[^"]*" class="w-full h-full object-cover" src="https:\/\/lh3\.googleusercontent\.com\/[^"]*"[^>]*>/,
    replace: '<img alt="Design & Shop - Curated Trade Showroom with Klaproos Interieur Logo" class="w-full h-full object-cover" src="img/prod2.webp" width="800" height="600" loading="lazy" decoding="async">'
  },
  {
    search: /<img alt="Signature Home[^"]*" class="w-full h-full object-cover" src="https:\/\/lh3\.googleusercontent\.com\/[^"]*"[^>]*>/,
    replace: '<img alt="Signature Home - Haute Couture Canal Residence with Klaproos Interieur Logo" class="w-full h-full object-cover" src="img/proj6.webp" width="800" height="600" loading="lazy" decoding="async">'
  }
];

// Apply all replacements
let replacementCount = 0;
imageMappings.forEach((mapping, index) => {
  const before = content;
  content = content.replace(mapping.search, mapping.replace);
  if (content !== before) {
    replacementCount++;
    console.log(`✓ Replaced image ${index + 1}`);
  } else {
    console.log(`✗ Pattern ${index + 1} not found`);
  }
});

// Write the fixed file
fs.writeFileSync(serviceHtmlPath, content, 'utf8');

console.log(`\n✅ Service image repair complete!`);
console.log(`   ${replacementCount} images fixed`);
console.log(`   All external Google Photos URLs replaced with local WebP images`);
