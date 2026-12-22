// The room's QR code is dark on white, with a white edge, and large on the
// projector. Many scanners refuse a light code on a dark ground.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const QRCode = require('qrcode');
const { PNG } = require('pngjs');
const { roomQrCode } = require('./room-qr');

const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');

const luminance = rgb => rgb
  .map(value => value / 255)
  .map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
  .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);

(async () => {
  const url = 'https://quiz.example.com/play.html?session=ABC234';
  const dataUrl = await roomQrCode(url);
  assert.match(dataUrl, /^data:image\/png;base64,/);
  const png = PNG.sync.read(Buffer.from(dataUrl.split(',')[1], 'base64'));
  const { modules } = QRCode.create(url);
  const pixel = (x, y) => {
    const at = (Math.floor(y) * png.width + Math.floor(x)) * 4;
    return [...png.data.subarray(at, at + 3)];
  };

  // Whole pixels for each square, enough for a large projector.
  const edge = 2;
  const square = png.width / (modules.size + edge * 2);
  assert.ok(Number.isInteger(square), `a square is ${square}px`);
  assert.ok(png.width >= 640, `the picture is ${png.width}px wide`);

  // Every square of the code is dark, and everything else, the edge too, is white.
  let darkest = 1;
  for (let row = -edge; row < modules.size + edge; row += 1) {
    for (let column = -edge; column < modules.size + edge; column += 1) {
      const inside = row >= 0 && column >= 0 && row < modules.size && column < modules.size;
      const color = pixel((column + edge + 0.5) * square, (row + edge + 0.5) * square);
      if (inside && modules.get(row, column)) {
        const contrast = 1.05 / (luminance(color) + 0.05);
        assert.ok(contrast >= 15, `a dark square is rgb(${color}), ${contrast.toFixed(1)}:1 on white`);
        darkest = Math.min(darkest, luminance(color));
      } else assert.deepEqual(color, [255, 255, 255], `row ${row}, column ${column}`);
    }
  }
  assert.ok(darkest < 1);

  // The address comes from the request, so a long one must not make a huge picture.
  for (const length of [60, 300, 2200]) {
    const long = await roomQrCode(`https://${'a'.repeat(length)}.example.com/play.html?session=ABC234`);
    const { width } = PNG.sync.read(Buffer.from(long.split(',')[1], 'base64'));
    assert.ok(width <= 800, `an address of ${length} letters makes a picture ${width}px wide`);
  }

  // Every room code comes from this one place.
  const server = read('server.js');
  assert.doesNotMatch(server, /require\('qrcode'\)|toDataURL/);
  assert.equal(server.match(/await generateQRCode\(/g).length, 4);

  // On the projector the code follows the screen's height, on low screens too.
  const css = read('public/css/style.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = selector => css.split(`${selector} {`).slice(1).map(rule => rule.slice(0, rule.indexOf('}')));
  assert.match(rules('.presenter-lobby-section')[0], /--room-qr:\s*clamp\(210px, calc\(88vh - \d+px\), min\(42vw, 640px\)\)/);
  const frames = rules('.presenter-qr-frame').map(rule => rule.match(/[^-]width:\s*([^;]+);/)?.[1]).filter(Boolean);
  assert.deepEqual(frames, ['var(--room-qr)', '100%']);

  // The projector speaks to the people joining, not to the host.
  const lede = read('public/present.html').match(/<p class="presenter-lobby-lede">([^<]+)</)[1];
  assert.equal(lede, 'Join in with your phone or laptop. We start when everyone is in.');

  console.log('Room QR code tests passed');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
