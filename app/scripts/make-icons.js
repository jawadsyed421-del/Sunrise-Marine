// Renders resources/icon.svg into the PNGs used by the website (PWA) and by
// @capacitor/assets (Android / iOS launcher icons and splash screens).
const sharp = require('sharp'), path = require('path');
const res = path.resolve(__dirname, '..', 'resources');
const icons = path.resolve(__dirname, '..', '..', 'assets', 'icons');
const svg = path.join(res, 'icon.svg');
(async () => {
  await sharp(svg).resize(1024).png().toFile(path.join(res, 'icon-only.png'));
  await sharp(svg).resize(1024).png().toFile(path.join(res, 'icon-foreground.png'));
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: '#062a3b' } }).png().toFile(path.join(res, 'icon-background.png'));
  for (const name of ['splash.png', 'splash-dark.png'])
    await sharp({ create: { width: 2732, height: 2732, channels: 4, background: '#062a3b' } })
      .composite([{ input: await sharp(svg).resize(900).png().toBuffer(), gravity: 'center' }]).png().toFile(path.join(res, name));
  await sharp(svg).resize(192).png().toFile(path.join(icons, 'icon-192.png'));
  await sharp(svg).resize(512).png().toFile(path.join(icons, 'icon-512.png'));
  await sharp(svg).resize(180).png().toFile(path.join(icons, 'apple-touch-icon.png'));
  console.log('Icons written');
})();
