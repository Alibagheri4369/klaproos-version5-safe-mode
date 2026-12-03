const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const SOURCE_DIR = path.join(__dirname, 'gallery image');
const DEST_DIR = path.join(__dirname, 'img');

// Map source folder names to destination category names
const folderMap = {
  'bath': 'bath',
  'bed': 'bedroom',
  'kithchen': 'kitchen',
  'livving': 'living',
  'work space': 'workspace'
};

async function convertImages() {
  for (const [srcFolder, destCategory] of Object.entries(folderMap)) {
    const sourcePath = path.join(SOURCE_DIR, srcFolder);

    if (!fs.existsSync(sourcePath)) {
      console.log(`Skipping missing folder: ${srcFolder}`);
      continue;
    }

    const files = fs.readdirSync(sourcePath).filter(f => f.endsWith('.png'));

    for (const file of files) {
      const inputPath = path.join(sourcePath, file);
      const baseName = path.parse(file).name; // 1, 2, 3, 4, 5
      const outputName = `${destCategory}-${baseName}.webp`;
      const outputPath = path.join(DEST_DIR, outputName);

      try {
        await sharp(inputPath).webp({ quality: 85 }).toFile(outputPath);
        console.log(`Converted: ${srcFolder}/${file} -> img/${outputName}`);
      } catch (err) {
        console.error(`Error converting ${file}:`, err.message);
      }
    }
  }

  console.log('Conversion complete!');
}

convertImages().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});