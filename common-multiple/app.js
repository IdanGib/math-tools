// Finds the least common multiple of two numbers, a and b.
//
// The sheet on the board is made of tiles that are a wide and b high. So its width is always a multiple of a, and its
// height a multiple of b. Where they are equal the sheet is a square, and the side of the smallest square is the answer.
// To get there, always add a tile to the shorter side.
"use strict";

const LOWEST = 1;
const HIGHEST = 100;

const element = (id) => document.getElementById(id);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const range = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/* ---------- state ---------- */

const state = { a: 6, b: 4, across: 1, down: 1 }; // the numbers, and how many tiles the sheet has each way

let writing = null; // the number that is being written, "a" or "b"
let draft = ""; // what was written so far
let pull = null; // where a finger pulls the sheet's sides to
let showing = 0; // the timer of the next step while the way is shown
let heldBefore = false; // whether someone has found the long press
let wasSquare = false;

const width = () => state.a * state.across;
const height = () => state.b * state.down;
const isSquare = () => width() === height();
const answer = () => (state.a / gcd(state.a, state.b)) * state.b;

// How many tiles the whole way takes after the first one.
const stepsToAnswer = () => answer() / state.a + answer() / state.b - 2;

// How many tiles fit on the board, whose side is a common multiple. With numbers up to 10 the side is a × b. Bigger
// numbers get up to three times the answer while there is room for ten tiles, and otherwise just the answer.
function boardSize() {
  const { a, b } = state;
  const divisor = gcd(a, b);
  const columns = b / divisor;
  const rows = a / divisor;
  const most = Math.max(a, b) > 10 ? 3 : 10;
  const times = Math.max(1, Math.min(divisor, most, Math.floor(10 / Math.max(columns, rows))));
  return { columns: columns * times, rows: rows * times };
}

/* ---------- movement ---------- */

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const STEP = 0.004; // seconds; the sheet's sides bow with its speed, which changes within a frame
const LONGEST_FRAME = 0.034; // after a pause the movement slows down instead of jumping
const HELD = { pace: 31.3, wobble: 1.44 }; // what a finger holds chases it closely

// A value on its way to its target, as a damped spring moves it. A wobble of 1 is none at all.
class Spring {
  position = 0;
  velocity = 0;
  target = 0;
  held = false;

  constructor(pace, wobble) {
    this.feel = { pace, wobble };
  }

  get moving() {
    return Math.abs(this.position - this.target) > 0.002 || Math.abs(this.velocity) > 0.02;
  }

  // This is the exact movement of a spring, so the length of the steps doesn't matter.
  step(seconds) {
    const { pace, wobble } = this.held ? HELD : this.feel;
    const decay = pace / wobble;
    const swing = pace * Math.sqrt(1 - 1 / wobble ** 2);
    const offset = this.position - this.target;
    const push = this.velocity + decay * offset;
    const fade = Math.exp(-decay * seconds);
    const turned = Math.cos(swing * seconds);
    const reached = Math.sin(swing * seconds) / swing;
    const left = offset * turned + push * reached;
    this.position = this.target + left * fade;
    this.velocity = (push * turned - offset * swing ** 2 * reached - decay * left) * fade;
  }

  rest() {
    this.position = this.target;
    this.velocity = 0;
  }
}

// Places are in tenths of the board.
const springs = {
  right: new Spring(15.4, 1.99), // the sheet's sides
  bottom: new Spring(15.4, 1.99),
  bulgeX: new Spring(17.5, 3.82), // how far they bow
  bulgeY: new Spring(17.5, 3.82),
  goal: new Spring(15.4, 1.5), // the side of the square to fill
  columnMarker: new Spring(16.4, 1.98),
  rowMarker: new Spring(16.4, 1.98),
  answer: new Spring(20.8, 2.37), // 1 while the answer shows
  lift: new Spring(20.8, 2.37), // 1 while a finger holds the sheet
  turn: new Spring(16.4, 1.98), // the corner's arrow: 0 to the right, 1 down
  squashA: new Spring(20.7, 3.38), // the numbers' tiles, when a tile is added
  squashB: new Spring(20.7, 3.38),
};
const allSprings = Object.values(springs);

let frame = 0;
let lastTime = 0;

function wake() {
  if (frame) return;
  lastTime = performance.now();
  frame = requestAnimationFrame(tick);
}

function tick(time) {
  const elapsed = clamp((time - lastTime) / 1000, 0, LONGEST_FRAME);
  lastTime = time;
  if (reducedMotion.matches) {
    springs.bulgeX.target = springs.bulgeY.target = 0;
    allSprings.forEach((spring) => spring.rest());
  } else {
    for (let left = elapsed; left > 0; left -= STEP) move(Math.min(STEP, left));
  }
  const moving = allSprings.some((spring) => spring.moving);
  if (!moving) allSprings.forEach((spring) => spring.rest());
  draw();
  frame = moving ? requestAnimationFrame(tick) : 0;
}

function move(seconds) {
  const { right, bottom, bulgeX, bulgeY, answer } = springs;
  // Pulling one way pinches the other side in, like rubber.
  bulgeX.target = clamp(-(bottom.velocity * 0.13 + right.velocity * 0.1), -4.5, 4.5);
  bulgeY.target = clamp(-(right.velocity * 0.13 + bottom.velocity * 0.1), -4.5, 4.5);
  allSprings.forEach((spring) => spring.step(seconds));
  // The answer bounces when it comes. When it leaves it is gone at once, with no swing back.
  if (!answer.target && answer.position <= 0) answer.rest();
}

/* ---------- drawing, in the units of the SVG: 10 for the headers and 100 for the board ---------- */

function set(id, attributes) {
  for (const [name, value] of Object.entries(attributes)) element(id).setAttribute(name, value);
}

const positive = (value) => Math.max(0, value);
const stretch = (velocity) => Math.min(0.4, Math.abs(velocity) * 0.016);

function draw() {
  const { right, bottom, bulgeX, bulgeY, goal, columnMarker, rowMarker, answer, lift, turn, squashA, squashB } = springs;
  const x = 9.7 + right.position * 10;
  const y = 9.7 + bottom.position * 10;
  const mostX = Math.min(8.5, x * 0.14);
  const mostY = Math.min(8.5, y * 0.14);
  set("sheet", {
    d: sheetPath(
      x,
      y,
      clamp(bulgeX.position * Math.min(1, y / 40), -mostX, mostX),
      clamp(bulgeY.position * Math.min(1, x / 40), -mostY, mostY),
    ),
  });
  set("column-fill", { width: positive(right.position * 10) });
  set("row-fill", { height: positive(bottom.position * 10) });

  const side = positive(goal.position * 10 - 0.6);
  set("goal", { width: side, height: side, opacity: positive(1 - answer.position) });

  const along = stretch(columnMarker.velocity);
  const down = stretch(rowMarker.velocity);
  set("column-marker", { transform: `translate(${10 + columnMarker.position * 10} 5) scale(${1 + along} ${1 - along / 2})` });
  set("row-marker", { transform: `translate(5 ${10 + rowMarker.position * 10}) scale(${1 - down / 2} ${1 + down})` });

  // The circle on the corner stays clear of the headers' circles and of the edge of a phone.
  const size = 0.8 + 0.2 * lift.position + 0.22 * positive(answer.position);
  const pulled = stretch(Math.hypot(right.velocity, bottom.velocity));
  const angle = (Math.atan2(bottom.velocity, right.velocity) * 180) / Math.PI;
  // The arrow leaves a little before the answer is there, so its bounce doesn't bring the arrow back.
  const arrow = positive(1 - answer.position * (answer.target ? 1.15 : 1));
  set("corner", { transform: `translate(${clamp(x, 17, 107)} ${clamp(y, 17, 107)}) scale(${size})` });
  set("corner-drop", { transform: `rotate(${angle}) scale(${1 + pulled * 0.8} ${1 - pulled * 0.4})` });
  set("corner-arrow", { transform: `rotate(${90 * turn.position}) scale(${arrow})` });
  set("corner-answer", { transform: `scale(${positive(answer.position)})` });

  element("answer").style.scale = positive(answer.position);
  element("number-a").style.scale = squashed(squashA);
  element("number-b").style.scale = squashed(squashB);
}

function squashed(spring) {
  const amount = clamp(spring.position, -0.3, 0.3);
  return `${1 + amount} ${1 - amount}`;
}

// A rounded rectangle from the board's corner, whose two free sides bow outwards.
function sheetPath(right, bottom, bulgeX, bulgeY) {
  const start = 10.3;
  const width = right - start;
  const height = bottom - start;
  if (width < 0.2 || height < 0.2) return "";
  const r = Math.min(4.4, width / 2, height / 2);
  // Bézier handles sit 30% and 70% along each side; 4/3 makes the curve itself reach the full bulge.
  const x1 = start + r + (width - 2 * r) * 0.3;
  const x2 = start + r + (width - 2 * r) * 0.7;
  const y1 = start + r + (height - 2 * r) * 0.3;
  const y2 = start + r + (height - 2 * r) * 0.7;
  const outX = right + (bulgeX * 4) / 3;
  const outY = bottom + (bulgeY * 4) / 3;
  return [
    `M${start + r} ${start}H${right - r}Q${right} ${start} ${right} ${start + r}`,
    `C${outX} ${y1} ${outX} ${y2} ${right} ${bottom - r}Q${right} ${bottom} ${right - r} ${bottom}`,
    `C${x2} ${outY} ${x1} ${outY} ${start + r} ${bottom}Q${start} ${bottom} ${start} ${bottom - r}`,
    `V${start + r}Q${start} ${start} ${start + r} ${start}Z`,
  ].join("");
}

/* ---------- the board for two numbers ---------- */

function buildBoard() {
  const { a, b } = state;
  const { columns, rows } = boardSize();
  const tileWidth = 100 / columns;
  const tileHeight = 100 / rows;
  const unit = 100 / (a * columns);

  // The more lines there are, the thinner they get.
  for (const suffix of ["", "-on-sheet"]) {
    const strong = suffix ? 0.55 : 0.35;
    const share = suffix ? 0.1 : 0.09;
    set("column-lines" + suffix, { d: columnLines(tileWidth), "stroke-width": Math.min(strong, tileWidth * share) });
    set("row-lines" + suffix, { d: rowLines(tileHeight), "stroke-width": Math.min(strong, tileHeight * share) });
    set("units" + suffix, { d: unit >= 1.4 ? columnLines(unit) + rowLines(unit) : "" });
  }
  set("column-cuts", { d: columnLines(tileWidth, "0V10"), "stroke-width": Math.min(0.8, tileWidth * 0.14) });
  set("row-cuts", { d: rowLines(tileHeight, "0", "H10"), "stroke-width": Math.min(0.8, tileHeight * 0.14) });

  const cells = element("cells");
  if (columns <= 10 && rows <= 10) {
    cells.style.gridTemplate = `10fr repeat(${rows}, ${tileHeight}fr) / 10fr repeat(${columns}, ${tileWidth}fr)`;
    cells.replaceChildren(...range(0, rows).flatMap((down) => range(0, columns).map((across) => cell(across, down))));
  } else {
    cells.style.gridTemplate = "none";
    cells.replaceChildren(...fewLabels("across", columns, tileWidth, a), ...fewLabels("down", rows, tileHeight, b));
  }
  hideAdded();
}

function columnLines(space, line = "10.3V109.7") {
  return range(1, Math.ceil(100 / space - 0.001) - 1).map((index) => `M${10 + index * space} ${line}`).join("");
}

function rowLines(space, start = "10.3", line = "H109.7") {
  return range(1, Math.ceil(100 / space - 0.001) - 1).map((index) => `M${start} ${10 + index * space}${line}`).join("");
}

// A place on the grid. The first row and column are the headers, with the multiples.
function cell(across, down) {
  if (!across && !down) return document.createElement("i");
  const button = document.createElement("button");
  const wide = `רוחב ${across * state.a}`;
  const high = `גובה ${down * state.b}`;
  button.type = "button";
  button.dataset.across = across;
  button.dataset.down = down;
  if (across && down) button.tabIndex = -1;
  else button.textContent = across ? across * state.a : down * state.b;
  button.ariaLabel = [across && wide, down && high].filter(Boolean).join(", ");
  return button;
}

const labelSize = (number) => (number > 999 ? 3.5 : number > 99 ? 4.2 : 4.7);
const labelWidth = (number) => String(number).length * labelSize(number) * 0.56;

// With too many tiles for a number on each, only every few get one.
function fewLabels(way, count, tile, number) {
  const across = way === "across";
  const room = across ? labelWidth(count * number) + 3 : 7.5;
  const every = [1, 2, 5, 10, 20, 25, 50].find((step) => step * tile >= room) ?? 50;
  return range(1, Math.floor(count / every)).flatMap((index) => {
    const place = index * every;
    const multiple = place * number;
    const center = 10 + (place - 0.5) * tile;
    const half = across ? labelWidth(multiple) / 2 : 2;
    if (center + half > 109) return [];
    const label = document.createElement("span");
    label.textContent = multiple;
    label.dataset[way] = place;
    label.dataset.center = center;
    label.dataset.half = half;
    label.style.left = `${(across ? center : 5) / 1.1}%`;
    label.style.top = `${(across ? 5 : center) / 1.1}%`;
    label.style.fontSize = `${labelSize(multiple) / 1.1}cqw`;
    return [label];
  });
}

/* ---------- showing the state ---------- */

function write(id, text) {
  if (element(id).textContent !== String(text)) element(id).textContent = text;
}

const fitting = (number, [upTo99, upTo999, more]) => (number > 999 ? more : number > 99 ? upTo999 : upTo99);

function show() {
  const square = isSquare();
  const correct = square && width() === answer();
  const started = state.across > 1 || state.down > 1;

  element("sheet").classList.toggle("correct", correct);
  element("sheet").classList.toggle("not-smallest", square && !correct);
  element("numbers").classList.toggle("answered", square && !writing);
  if (square) {
    // While the answer leaves, it keeps its number and its color.
    element("answer").classList.toggle("not-smallest", !correct);
    element("corner-answer").classList.toggle("not-smallest", !correct);
    write("answer", width());
    write("corner-answer", width());
    set("corner-answer", { "font-size": fitting(width(), [6.8, 5.6, 4.6]) });
  }

  showNumber("a", width() < height());
  showNumber("b", height() < width());
  write("hint", hint({ square, correct, started }));
  write("status", correct ? `${width()} היא הכפולה המשותפת הקטנה ביותר של ${state.a} ו־${state.b}` : `רוחב ${width()}, גובה ${height()}`);
  write("show", showing ? "לעצור" : "להראות לי");
  element("show").hidden = square && !started;
  element("restart").hidden = Boolean(showing) || !started;
  showReached();
  aim(square);
}

function hint({ square, correct, started }) {
  if (writing) return `כתבו מספר מ־${LOWEST} עד ${HIGHEST}`;
  if (correct) return "הכפולה המשותפת הקטנה ביותר";
  if (square) return "משותפת, אבל יש קטנה יותר";
  if (started && !showing && !heldBefore && stepsToAnswer() > 20) return "לחיצה ארוכה מוסיפה מהר";
  return "מוסיפים לצד הקצר, עד שיוצא ריבוע";
}

function showNumber(name, shorter) {
  const button = element(`add-${name}`);
  const next = shorter && !writing;
  const shown = String((writing === name && draft) || state[name]);
  write(`number-${name}`, shown);
  button.classList.toggle("next", next);
  button.classList.toggle("writing", writing === name);
  button.classList.toggle("long", shown.length > 2);
  button.ariaLabel = writing ? shown : `להוסיף עוד ${shown}`;
  button.ariaDisabled = !next && !(writing && writing !== name);
}

// The headers' circles, and the multiples behind them that the sheet has reached.
function showReached() {
  const { columns, rows } = boardSize();
  const x = 10 + clamp(((state.across - 0.5) * 10) / columns, 0.46, 9.8) * 10;
  const y = 10 + clamp(((state.down - 0.5) * 10) / rows, 0.46, 9.8) * 10;
  springs.columnMarker.target = x / 10 - 1;
  springs.rowMarker.target = y / 10 - 1;
  write("width", width());
  write("height", height());
  set("width", { "font-size": fitting(width(), [5.6, 4.8, 3.9]) });
  set("height", { "font-size": fitting(height(), [5.6, 4.8, 3.9]) });

  for (const label of element("cells").children) {
    const across = Number(label.dataset.across ?? 0);
    const down = Number(label.dataset.down ?? 0);
    const reached = down ? !across && down <= state.down : across <= state.across;
    const covered = label.dataset.center && Math.abs(label.dataset.center - (across ? x : y)) < Number(label.dataset.half) + 6.3;
    label.classList.toggle("reached", reached && !covered);
  }
}

// Sends everything to where the state puts it, or to the finger that holds the sheet.
function aim(square) {
  const { right, bottom, goal, answer, lift, turn, bulgeX, bulgeY } = springs;
  const { columns, rows } = boardSize();
  const x = (state.across * 10) / columns;
  const y = (state.down * 10) / rows;
  const followed = pull && !reducedMotion.matches ? pull : { x: null, y: null };
  right.target = followed.x === null ? x : resisted(followed.x);
  bottom.target = followed.y === null ? y : resisted(followed.y);
  right.held = followed.x !== null;
  bottom.held = followed.y !== null;
  goal.target = Math.max(x, y);
  lift.target = pull ? 1 : 0;
  answer.target = square && !writing ? 1 : 0;
  if (!square) turn.target = width() < height() ? 0 : 1;
  if (square && !wasSquare) {
    bulgeX.velocity = bulgeY.velocity = 55;
    answer.velocity = 6;
  }
  wasSquare = square;
  wake();
}

// Past the board's edges the sheet follows a finger only a little.
function resisted(edge) {
  const inside = clamp(edge, 0.1, 10);
  return inside + (edge - inside) * 0.22;
}

/* ---------- changing the state ---------- */

function resize(across, down) {
  const { columns, rows } = boardSize();
  state.across = clamp(across, 1, columns);
  state.down = clamp(down, 1, rows);
  show();
}

function restart() {
  stopShowing();
  hideAdded();
  wasSquare = false;
  resize(1, 1);
}

function useNumbers(a, b) {
  stopShowing();
  wasSquare = false;
  Object.assign(state, { a, b, across: 1, down: 1 });
  buildBoard();
  show();
}

// Adds tiles, one at a time, always to the shorter side.
function addTiles(count = 1) {
  if (isSquare()) return;
  let across;
  for (let added = 0; added < count && !isSquare(); added++) {
    across = width() < height();
    if (across) state.across++;
    else state.down++;
  }
  springs[across ? "squashA" : "squashB"].velocity = 6;
  if (count === 1 && stepsToAnswer() <= 20) showAdded(across);
  else hideAdded();
  if (isSquare()) stopShowing();
  show();
}

function showAdded(across) {
  const { columns, rows } = boardSize();
  const tileWidth = 100 / columns;
  const tileHeight = 100 / rows;
  // A little longer than the tile, for the sheet's swing.
  set("added", {
    x: across ? 10 + (state.across - 1) * tileWidth : 10,
    y: across ? 10 : 10 + (state.down - 1) * tileHeight,
    width: across ? tileWidth + 3 : state.across * tileWidth,
    height: across ? state.down * tileHeight : tileHeight + 3,
    fill: across ? "var(--column)" : "var(--row)",
    visibility: "visible",
  });
  const added = element("added");
  added.classList.remove("new");
  added.getBoundingClientRect(); // starts the animation again
  added.classList.add("new");
}

function hideAdded() {
  set("added", { visibility: "hidden" });
}

/* ---------- a tap on a number adds a tile, and a long press goes on adding ---------- */

let pressTimer = 0;
let longPress = false;
let padClosedAt = -Infinity; // the tap that closes the pad does nothing else

const justClosedPad = () => performance.now() - padClosedAt < 400;

function endPress() {
  clearTimeout(pressTimer);
}

for (const name of ["a", "b"]) {
  const button = element(`add-${name}`);
  const canAdd = () => !showing && button.classList.contains("next");

  button.addEventListener("pointerdown", (event) => {
    longPress = false;
    if (event.button || !canAdd()) return;
    button.setPointerCapture(event.pointerId);
    const goOn = () => {
      longPress = heldBefore = true;
      addTiles(Math.ceil(stepsToAnswer() / 14));
      if (!isSquare()) pressTimer = setTimeout(goOn, 520);
    };
    endPress();
    pressTimer = setTimeout(goOn, 480);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, endPress);
  button.addEventListener("contextmenu", (event) => event.preventDefault());

  button.addEventListener("click", () => {
    if (writing) {
      if (writing !== name) openPad(name);
    } else if (longPress) {
      longPress = false;
    } else if (canAdd() && !justClosedPad()) {
      addTiles();
    }
  });
}

/* ---------- showing the way ---------- */

function stopShowing() {
  clearTimeout(showing);
  showing = 0;
}

// Always goes from the first tile to the square, in up to nine seconds. Only its own button stops it.
// A long way takes several tiles at a time, so nothing blinks fast.
element("show").addEventListener("click", () => {
  if (showing) {
    stopShowing();
    show();
    return;
  }
  const pause = clamp(9000 / stepsToAnswer(), 500, 1200);
  const count = Math.ceil((stepsToAnswer() * pause) / 9000 - 0.05);
  const first = state.across === 1 && state.down === 1 ? 500 : 900;
  const next = () => {
    addTiles(count);
    if (!isSquare()) showing = setTimeout(next, pause);
  };
  restart();
  showing = setTimeout(next, first);
  show();
});

element("restart").addEventListener("click", restart);

/* ---------- writing the numbers: the first one, and then the second ---------- */

function openPad(name) {
  if (writing) closePad();
  writing = name;
  draft = "";
  const pad = element("pad");
  const numbers = element("numbers");
  pad.hidden = false;
  element("done-next").hidden = name === "b";
  element("done-check").toggleAttribute("hidden", name === "a");
  element("done").ariaLabel = name === "a" ? "למספר השני" : "סיום";
  const below = numbers.offsetTop + numbers.offsetHeight + 10;
  const lowest = element("app").clientHeight - pad.offsetHeight - 8;
  pad.style.top = `${Math.max(8, Math.min(below, lowest))}px`;
  show();
}

function closePad({ keep = true } = {}) {
  const name = writing;
  const number = Number(draft);
  writing = null;
  draft = "";
  element("pad").hidden = true;
  if (!keep || !number || number === state[name]) {
    show();
    return;
  }
  useNumbers(name === "a" ? number : state.a, name === "b" ? number : state.b);
  location.replace(`#${state.a}-${state.b}`);
}

function typeKey(key) {
  if (key === "Enter") {
    if (writing === "a") openPad("b");
    else closePad();
    return;
  }
  const number = Number(draft + key);
  if (key === "Backspace") {
    draft = draft.slice(0, -1);
  } else if (number >= LOWEST && number <= HIGHEST) {
    draft = String(number);
  } else {
    const shake = [{ translate: 0 }, { translate: "-6px" }, { translate: "6px" }, { translate: 0 }];
    if (!reducedMotion.matches) element(`add-${writing}`).animate(shake, 240);
    return;
  }
  show();
}

element("edit").addEventListener("click", () => {
  if (writing) {
    closePad();
  } else {
    stopShowing();
    openPad("a");
  }
});

element("pad").addEventListener("click", (event) => {
  const key = event.target.closest("button")?.dataset.key;
  if (key) typeKey(key);
});

addEventListener(
  "pointerdown",
  (event) => {
    if (!writing || event.target.closest(".pad, .number, .edit")) return;
    padClosedAt = performance.now();
    closePad();
  },
  { capture: true },
);

/* ---------- pulling the sheet ---------- */

const board = element("board");
let letGoAt = -Infinity;

// Where the pointer is, in tenths of the board from its corner. The headers are below 0.
function locate({ clientX, clientY }) {
  const { left, top, width, height } = board.getBoundingClientRect();
  const field = board.parentElement.getBoundingClientRect();
  return {
    x: ((clamp(clientX, field.left, field.right) - left) / width) * 11 - 1,
    y: ((clamp(clientY, field.top, field.bottom) - top) / height) * 11 - 1,
  };
}

board.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button || showing || justClosedPad()) return;
  const start = locate(event);
  if (start.x < 0 && start.y < 0) return;
  hideAdded();

  const { columns, rows } = boardSize();
  const tileWidth = 10 / columns;
  const tileHeight = 10 / rows;
  const right = springs.right.position;
  const bottom = springs.bottom.position;
  const onCorner = Math.hypot(start.x - clamp(right, 0.73, 9.73), start.y - clamp(bottom, 0.73, 9.73)) < 1.1;
  // The corner is taken as it is. Anywhere else, the sheet first goes over the pressed tile. A header moves one side only.
  const edgeX = onCorner ? right : Math.ceil(start.x / tileWidth) * tileWidth;
  const edgeY = onCorner ? bottom : Math.ceil(start.y / tileHeight) * tileHeight;
  const pullsX = onCorner || start.x >= 0;
  const pullsY = onCorner || start.y >= 0;

  const follow = (move) => {
    const { x, y } = locate(move);
    pull = { x: pullsX ? x + edgeX - start.x : null, y: pullsY ? y + edgeY - start.y : null };
    resize(
      pullsX ? Math.round(pull.x / tileWidth) : state.across,
      pullsY ? Math.round(pull.y / tileHeight) : state.down,
    );
  };
  const letGo = () => {
    board.removeEventListener("pointermove", follow);
    pull = null;
    letGoAt = performance.now();
    show();
  };
  board.setPointerCapture(event.pointerId);
  board.addEventListener("pointermove", follow);
  board.addEventListener("lostpointercapture", letGo, { once: true });
  follow(event);
});

// Clicks that don't come from a pull are from the keyboard and from screen readers.
element("cells").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button || showing || performance.now() - letGoAt < 500) return;
  hideAdded();
  resize(Number(button.dataset.across) || state.across, Number(button.dataset.down) || state.down);
});

/* ---------- keyboard ---------- */

const ARROWS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };

addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (writing) {
    if (event.key === "Escape") {
      closePad({ keep: false });
      element("edit").focus();
    } else if (/^(\d|Backspace|Enter)$/.test(event.key)) {
      event.preventDefault();
      typeKey(event.key);
    }
  } else if (event.key in ARROWS && !showing) {
    const [across, down] = ARROWS[event.key];
    event.preventDefault();
    hideAdded();
    resize(state.across + across, state.down + down);
  }
});

/* ---------- start ---------- */

// An address that ends with #12-18 opens these two numbers.
function numbersFromAddress() {
  const [, a, b] = location.hash.match(/^#(\d+)-(\d+)$/) ?? [];
  return a ? [a, b].map((number) => clamp(Number(number), LOWEST, HIGHEST)) : [state.a, state.b];
}

addEventListener("hashchange", () => {
  const [a, b] = numbersFromAddress();
  if (a !== state.a || b !== state.b) useNumbers(a, b);
});

useNumbers(...numbersFromAddress());
allSprings.forEach((spring) => spring.rest());
draw();
