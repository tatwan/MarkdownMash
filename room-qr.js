'use strict';

const QRCode = require('qrcode');

// Dark on white: some scanners refuse a light code on a dark ground.
const MARGIN = 2;
const COLOR = { dark: '#0f172a', light: '#ffffff' };
// Large enough to stay sharp on a projector. It is also the most a picture may
// measure: the address comes from the request, and a long one needs more squares.
const MAX_WIDTH = 800;

// The picture students scan to join a room, as a PNG data URL. Every square is
// a whole number of pixels, so its edges are sharp.
async function roomQrCode(joinUrl) {
  const squares = QRCode.create(joinUrl).modules.size + 2 * MARGIN;
  return QRCode.toDataURL(joinUrl, {
    scale: Math.floor(MAX_WIDTH / squares),
    margin: MARGIN,
    color: COLOR
  });
}

module.exports = { roomQrCode };
