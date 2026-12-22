'use strict';

const QRCode = require('qrcode');

// Dark on white: many scanners refuse a light code on a dark ground. 20 whole
// pixels for each square keep the edges sharp on a large projector.
const ROOM_QR = {
  scale: 20,
  margin: 2,
  color: { dark: '#0f172a', light: '#ffffff' }
};

// The picture students scan to join a room, as a PNG data URL.
function roomQrCode(joinUrl) {
  return QRCode.toDataURL(joinUrl, ROOM_QR);
}

module.exports = { roomQrCode };
