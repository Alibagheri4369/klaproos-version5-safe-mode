/**
 * Convert Gallery Images from PNG to WebP
 * Converts all images in 'gallery image' folder to WebP format
 * and saves them in the img/ directory
 */

import sharp from 'sharp';
import { readdir, mkdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Mapping of folder names to category names
const categoryMap = {
  'livving': 'living',
  'kithchen': 'kitchen',
  'bed': 'bedroom',
  'bath': 'bath',
  'work space': 'workspace'
};

async function convertImages() {
  const sourceBase = join(__dirname, 'gallery image');
  const targetBase = join(__dirname, 'img');
  
  // Ensure target directory exists
  try {
    await mkdir(targetBase, { recursive: true });
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  }

  console.log('🔄 Converting gallery images to WebP...\n');

  for (const [folderName, categoryName] of Object.entries(categoryMap)) {
    const sourceDir = join(sourceBase, folderName);
    
    console.log(`📁 Processing ${folderName} → ${categoryName}`);
    
    try {
      const files = await readdir(sourceDir);
      const pngFiles = files.filter(f => f.toLowerCase().endsWith('.png'));
      
      for (const file of pngFiles) {
        const sourceFile = join(sourceDir, file);
        const number = file.replace('.png', '');
        const targetFile = join(targetBase, `${categoryName}-${number}.webp`);
        
        try {
          await sharp(sourceFile)
            .webp({ quality: 85, effort: 6 })
            .toFile(targetFile);
          
          console.log(`  ✅ ${file} → ${categoryName}-${number}.webp`);
        } catch (err) {
          console.error(`  ❌ Failed to convert ${file}:`, err.message);
        }
      }
      
      console.log('');
    } catch (err) {
      console.error(`❌ Error reading directory ${folderName}:`, err.message);
    }
  }
  
  console.log('✨ Conversion complete!\n');
  console.log('Generated files:');
  console.log('  - img/living-1.webp to living-5.webp');
  console.log('  - img/kitchen-1.webp to kitchen-5.webp');
  console.log('  - img/bedroom-1.webp to bedroom-5.webp');
  console.log('  - img/bath-1.webp to bath-5.webp');
  console.log('  - img/workspace-1.webp to workspace-5.webp');
}

convertImages().catch(console.error);
