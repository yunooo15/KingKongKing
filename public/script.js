const CHARS_PER_ROW = 50;
const EXTRA_ROWS = 100;
const BUFFER_ROWS = 8;
const PARALLAX_SPEED = 0.08;
const BACKGROUND_ASPECT = 5793 / 3864;
const BACKGROUND_OVERLAP = 0.2;
const VELOCITY_WINDOW_MS = 150;
const FAST_DOWN_MIN_PX = 72;
const FAST_DOWN_MIN_PX_PER_SECOND = 650;
// Keep the physical scroll area comfortably below browser height limits.
// Once it is large enough, shift the window while preserving logical rows.
const MAX_PHYSICAL_HEIGHT = 4_000_000;

const sutra = document.querySelector('#sutra');
const rows = document.querySelector('#rows');
const status = document.querySelector('#status');
const header = document.querySelector('.masthead');
const cosmicTrack = document.querySelector('#cosmic-track');
const nativeParallax = CSS.supports('animation-timeline', 'scroll(root block)')
  && CSS.supports('animation-range', '0px 100px');

let original;
let shuffled;
// Rows with indices below this boundary are readable; later rows stay shuffled.
let orderedUntil = 0;
let downwardSamples = [];
let accumulatedRows = EXTRA_ROWS;
let windowStart = 0;
let rowHeight;
let backgroundStep;
let lastScrollY = 0;
let pendingFrame = false;
let pool = new Map();

history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

function shuffle(characters) {
  const result = [...characters];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function measureRowHeight() {
  const probe = document.createElement('div');
  probe.className = 'sutra-row';
  rows.append(probe);
  const height = probe.getBoundingClientRect().height;
  probe.remove();
  return height;
}

function measureBackground() {
  // Make each repeated image tall enough to cover the viewport after the
  // overlap. The next image fades over the previous one across that overlap.
  const height = Math.ceil(Math.max(
    window.innerWidth * BACKGROUND_ASPECT,
    window.innerHeight / (1 - BACKGROUND_OVERLAP)
  ));
  backgroundStep = Math.floor(height * (1 - BACKGROUND_OVERLAP));
  // Rounding the repeat distance down can put it one pixel below viewport
  // height; retain an exact whole-pixel period at least as high as the viewport.
  backgroundStep = Math.max(window.innerHeight, backgroundStep);
  cosmicTrack.style.setProperty('--tile-height', height + 'px');
  cosmicTrack.style.setProperty('--tile-step', backgroundStep + 'px');
  cosmicTrack.style.setProperty('--tile-overlap', (height - backgroundStep) + 'px');
}

function configureBackgroundTimeline() {
  if (!nativeParallax) return;
  // When the virtual document rebases, align the native scroll timeline
  // to the logical scroll offset so the same stars stay visible.
  const cycleDistance = backgroundStep / PARALLAX_SPEED;
  const startOffset = (windowStart * rowHeight) % cycleDistance;
  const cycles = Math.ceil((MAX_PHYSICAL_HEIGHT + startOffset) / cycleDistance) + 1;

  cosmicTrack.style.setProperty('--parallax-start', -startOffset + 'px');
  cosmicTrack.style.setProperty('--parallax-end', (cycles * cycleDistance - startOffset) + 'px');
  cosmicTrack.style.setProperty('--parallax-cycles', cycles);
  cosmicTrack.classList.add('native-parallax');
}

function updateBackground(logicalPosition) {
  if (nativeParallax) return;
  // Browsers without scroll timelines receive the same immediate mapping
  // in their native scroll event, with no time-based follow animation.
  const phase = (logicalPosition * rowHeight * PARALLAX_SPEED) % backgroundStep;
  cosmicTrack.style.transform = 'translate3d(0, ' + (-phase) + 'px, 0)';
}

function physicalCapacity() {
  return Math.floor(MAX_PHYSICAL_HEIGHT / rowHeight);
}

function updateHeight() {
  sutra.style.height = Math.min(accumulatedRows - windowStart, physicalCapacity()) * rowHeight + 'px';
}

function moveWindow(start, logicalPosition) {
  windowStart = Math.max(0, start);
  updateHeight();
  window.scrollTo(0, (logicalPosition - windowStart) * rowHeight);
  lastScrollY = window.scrollY;
  downwardSamples = [];
  configureBackgroundTimeline();
  updateBackground(logicalPosition);
}

function makeRow() {
  const element = document.createElement('div');
  element.className = 'sutra-row';
  const cells = [];
  for (let column = 0; column < CHARS_PER_ROW; column++) {
    const cell = document.createElement('span');
    const text = document.createTextNode('');
    cell.append(text);
    element.append(cell);
    cells.push(text);
  }
  rows.append(element);
  return {element, cells, index: -1, mode: null};
}

function render() {
  pendingFrame = false;
  if (!original) return;

  const logicalPosition = windowStart + window.scrollY / rowHeight;
  updateBackground(logicalPosition);
  const visibleCount = Math.ceil((window.innerHeight - header.offsetHeight) / rowHeight);
  const endOfViewport = Math.ceil(logicalPosition) + visibleCount;

  if (accumulatedRows - endOfViewport < EXTRA_ROWS / 2) {
    const allRowsOrdered = orderedUntil === accumulatedRows;
    accumulatedRows = endOfViewport + EXTRA_ROWS;
    if (allRowsOrdered) orderedUntil = accumulatedRows;
    updateHeight();
  }

  const capacity = physicalCapacity();
  const localPosition = logicalPosition - windowStart;
  if (localPosition > capacity * .75 && accumulatedRows > windowStart + capacity) {
    moveWindow(Math.floor(logicalPosition - capacity * .5), logicalPosition);
  } else if (windowStart > 0 && localPosition < capacity * .25) {
    moveWindow(Math.floor(logicalPosition - capacity * .5), logicalPosition);
  }

  const first = Math.max(windowStart, Math.floor(logicalPosition) - BUFFER_ROWS);
  const end = Math.min(accumulatedRows, endOfViewport + BUFFER_ROWS);

  const availableRows = [];
  for (const [index, row] of pool) {
    if (index < first || index >= end) {
      pool.delete(index);
      availableRows.push(row);
    }
  }

  let previousElement = null;
  for (let index = first; index < end; index++) {
    let row = pool.get(index);
    if (!row) {
      row = availableRows.pop() || makeRow();
      pool.set(index, row);
    }
    const rowMode = index < orderedUntil ? 'ordered' : 'shuffled';
    if (row.index !== index || row.mode !== rowMode) {
      const characters = rowMode === 'ordered' ? original : shuffled;
      for (let column = 0; column < CHARS_PER_ROW; column++) {
        row.cells[column].data = characters[
          (index * CHARS_PER_ROW + column) % characters.length
        ];
      }
      row.element.dataset.index = index;
      row.index = index;
      row.element.dataset.mode = rowMode;
      row.mode = rowMode;
    }
    row.element.style.top = (index - windowStart) * rowHeight + 'px';
    const nextElement = previousElement ? previousElement.nextSibling : rows.firstChild;
    if (nextElement !== row.element) rows.insertBefore(row.element, nextElement);
    previousElement = row.element;
  }
  for (const row of availableRows) row.element.remove();
  sutra.dataset.orderedUntil = orderedUntil;
  sutra.dataset.mode = orderedUntil <= Math.floor(logicalPosition)
    ? 'shuffled'
    : orderedUntil >= endOfViewport ? 'ordered' : 'mixed';
  sutra.dataset.accumulatedRows = accumulatedRows;
}

function scheduleRender() {
  if (pendingFrame) return;
  pendingFrame = true;
  requestAnimationFrame(render);
}

function isFastDownwardScroll(distance, timestamp) {
  downwardSamples.push({distance, timestamp});
  downwardSamples = downwardSamples.filter(
    sample => timestamp - sample.timestamp <= VELOCITY_WINDOW_MS
  );

  const totalDistance = downwardSamples.reduce((sum, sample) => sum + sample.distance, 0);
  const duration = Math.max(16, timestamp - downwardSamples[0].timestamp + 16);
  const viewportHeight = Math.max(1, window.innerHeight - header.offsetHeight);
  const minimumDistance = Math.max(FAST_DOWN_MIN_PX, viewportHeight * 0.09);
  const minimumSpeed = Math.max(FAST_DOWN_MIN_PX_PER_SECOND, viewportHeight * 0.85);

  return totalDistance >= minimumDistance && totalDistance / duration * 1000 >= minimumSpeed;
}

function onScroll() {
  const y = window.scrollY;
  const distance = y - lastScrollY;

  if (distance < 0) {
    // Use the viewport's previous top edge, so even its partly visible
    // first row stays shuffled until it has already passed above the edge.
    const previousTop = windowStart + lastScrollY / rowHeight;
    orderedUntil = Math.max(orderedUntil, Math.floor(previousTop));
    downwardSamples = [];
  } else if (distance > 0 && orderedUntil > 0) {
    if (isFastDownwardScroll(distance, performance.now())) {
      orderedUntil = 0;
      downwardSamples = [];
    } else {
      // After recovering the sutra, slow downward scrolling continues reading
      // the original text beyond the initial upward-recovery boundary.
      orderedUntil = accumulatedRows;
    }
  }

  lastScrollY = y;
  updateBackground(windowStart + y / rowHeight);
  scheduleRender();
}

function onResize() {
  const logicalPosition = windowStart + window.scrollY / rowHeight;
  rowHeight = measureRowHeight();
  measureBackground();
  const capacity = physicalCapacity();
  const start = Math.min(windowStart, Math.max(0, Math.floor(logicalPosition - capacity * .5)));
  moveWindow(start, logicalPosition);
  scheduleRender();
}

async function initialize() {
  try {
    const response = await fetch('/diamond-sutra.txt');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    original = [...(await response.text())].filter(char => /[\p{Script=Han}\p{Punctuation}]/u.test(char));
    if (!original.length) throw new Error('Empty sutra');
    shuffled = shuffle(original);

    rowHeight = measureRowHeight();
    measureBackground();
    configureBackgroundTimeline();
    accumulatedRows = Math.max(EXTRA_ROWS, Math.ceil(window.innerHeight / rowHeight) + EXTRA_ROWS);
    orderedUntil = 0;
    updateHeight();
    status.hidden = true;
    lastScrollY = 0;
    window.scrollTo(0, 0);
    render();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
  } catch (error) {
    status.textContent = '經文載入失敗，請重新整理。';
    console.error(error);
  }
}

initialize();
