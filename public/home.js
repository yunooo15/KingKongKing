const entrance = document.querySelector('.entrance');
const buddha = entrance.querySelector('img');
let mask;

function prepareMask() {
  // The transparent pixels of the artwork do not form part of the entrance.
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = Math.round(canvas.width * buddha.naturalHeight / buddha.naturalWidth);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(buddha, 0, 0, canvas.width, canvas.height);
  mask = context.getImageData(0, 0, canvas.width, canvas.height);
}

if (buddha.complete && buddha.naturalWidth) prepareMask();
else buddha.addEventListener('load', prepareMask, { once: true });

function isOnBuddha(clientX, clientY) {
  if (!mask) return false;

  const bounds = buddha.getBoundingClientRect();
  const scale = Math.min(
    bounds.width / buddha.naturalWidth,
    bounds.height / buddha.naturalHeight
  );
  const width = buddha.naturalWidth * scale;
  const height = buddha.naturalHeight * scale;
  const x = (clientX - bounds.left - (bounds.width - width) / 2) / width;
  const y = (clientY - bounds.top - (bounds.height - height) / 2) / height;
  if (x < 0 || x >= 1 || y < 0 || y >= 1) return false;

  const column = Math.floor(x * mask.width);
  const row = Math.floor(y * mask.height);
  return mask.data[(row * mask.width + column) * 4 + 3] >= 32;
}

buddha.addEventListener('pointermove', event => {
  buddha.classList.toggle('is-clickable', isOnBuddha(event.clientX, event.clientY));
});

buddha.addEventListener('pointerleave', () => {
  buddha.classList.remove('is-clickable');
});

function restrictPointerNavigation(event) {
  // Keyboard activation of the accessible link remains available.
  if (event.detail === 0 && event.target === entrance) return;
  if (!isOnBuddha(event.clientX, event.clientY)) event.preventDefault();
}

entrance.addEventListener('click', restrictPointerNavigation);
entrance.addEventListener('auxclick', restrictPointerNavigation);
