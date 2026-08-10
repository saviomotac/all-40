const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const CleanCSS = require('clean-css');
const { minify: minifyJs } = require('terser');
const { minify: minifyHtml } = require('html-minifier-terser');
const ffmpegPath = require('ffmpeg-static');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'index.html');

const MIME_BY_EXT = {
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
};

// Source files stay at original quality; re-encode at a lower bitrate only
// for the bundled output, since the 320kbps originals dominate the file size.
const AUDIO_ENCODE_OPTS = {
  'secret-garden-cafe.mp3': ['-b:a', '96k', '-ar', '44100'],
  'grito.mp3': ['-b:a', '128k', '-ac', '1'],
};

function transcodeAudio(filePath, ffmpegArgs) {
  const result = spawnSync(
    ffmpegPath,
    ['-y', '-i', filePath, '-vn', ...ffmpegArgs, '-f', 'mp3', 'pipe:1'],
    { maxBuffer: 1024 * 1024 * 64 }
  );
  if (result.status !== 0) {
    throw new Error(`ffmpeg failed for ${filePath}: ${result.stderr}`);
  }
  return result.stdout;
}

function toDataUri(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
  const fileName = path.basename(filePath);
  const data =
    ext === '.mp3' && AUDIO_ENCODE_OPTS[fileName]
      ? transcodeAudio(filePath, AUDIO_ENCODE_OPTS[fileName])
      : fs.readFileSync(filePath);
  return `data:${mime};base64,${data.toString('base64')}`;
}

function inlineCssUrls(css, cssDir) {
  return css.replace(/url\((['"]?)(.*?\.(?:woff2|woff|ttf|png|jpg|jpeg))\1\)/g, (match, quote, relPath) => {
    const assetPath = path.resolve(cssDir, relPath);
    return `url(${toDataUri(assetPath)})`;
  });
}

function inlineAssets(html, baseDir) {
  return html.replace(/src="(img\/[^"]+|audio\/[^"]+)"/g, (match, relPath) => {
    const assetPath = path.resolve(baseDir, relPath);
    return `src="${toDataUri(assetPath)}"`;
  });
}

async function build() {
  const htmlPath = path.join(SRC, 'index.html');
  let html = fs.readFileSync(htmlPath, 'utf8');

  const fontsCss = fs.readFileSync(path.join(SRC, 'css', 'fonts.css'), 'utf8');
  const styleCss = fs.readFileSync(path.join(SRC, 'css', 'style.css'), 'utf8');
  const cssDir = path.join(SRC, 'css');
  const combinedCss = inlineCssUrls(fontsCss, cssDir) + '\n' + inlineCssUrls(styleCss, cssDir);
  const minifiedCss = new CleanCSS({ level: 2 }).minify(combinedCss);
  if (minifiedCss.errors.length) {
    throw new Error('CSS minification failed: ' + minifiedCss.errors.join('; '));
  }

  const js = fs.readFileSync(path.join(SRC, 'js', 'script.js'), 'utf8');
  const minifiedJs = await minifyJs(js, { compress: true, mangle: true });
  if (!minifiedJs.code) {
    throw new Error('JS minification failed');
  }

  html = html.replace(
    /\s*<link rel="stylesheet" href="css\/fonts\.css">\s*\n?/,
    ''
  );
  html = html.replace(
    /\s*<link rel="stylesheet" href="css\/style\.css">\s*\n?/,
    `\n<style>${minifiedCss.styles}</style>\n`
  );
  html = html.replace(
    /<script src="js\/script\.js" defer><\/script>/,
    `<script>${minifiedJs.code}</script>`
  );

  html = inlineAssets(html, SRC);

  const minifiedHtml = await minifyHtml(html, {
    collapseWhitespace: true,
    removeComments: true,
    minifyCSS: true,
    minifyJS: true,
    removeAttributeQuotes: false,
  });

  fs.writeFileSync(OUT, minifiedHtml, 'utf8');
  const sizeKb = (Buffer.byteLength(minifiedHtml, 'utf8') / 1024).toFixed(1);
  console.log(`Wrote ${path.relative(ROOT, OUT)} (${sizeKb} KB)`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
