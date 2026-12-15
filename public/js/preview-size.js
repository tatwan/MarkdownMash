// The participant preview shows the player's own screen. The desktop preview is
// laid out as wide as a small laptop and scaled into the space it has, so lines
// wrap and sizes compare as they do for a participant. The phone one is real size.
(function fitParticipantPreviews() {
  const DESKTOP_WIDTH = 1024;
  // Below this width the host's own window already uses the player's narrow styles.
  const roomy = window.matchMedia('(min-width: 901px)');

  function fit(device) {
    const screen = device.querySelector('.preview-device-screen');
    const phone = device.classList.contains('preview-device-phone');
    const scaled = !phone && roomy.matches && device.clientWidth > 0;
    screen.style.zoom = scaled ? String(Math.min(1, device.clientWidth / DESKTOP_WIDTH)) : '';
  }

  const devices = document.querySelectorAll('.preview-device');
  const sizes = new ResizeObserver(entries => entries.forEach(entry => fit(entry.target)));
  devices.forEach(device => sizes.observe(device));
  roomy.addEventListener('change', () => devices.forEach(fit));
}());
