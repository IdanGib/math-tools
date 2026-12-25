const title = document.querySelector("h1");
const list = document.querySelector("#links");
const message = document.querySelector("#message");

// One letter in each square. Screen readers still read the whole title.
title.ariaLabel = title.textContent;
title.replaceChildren(...title.textContent.split(" ").map(wordSquares));

function wordSquares(text) {
  const word = document.createElement("span");
  word.className = "word";
  for (const letter of text) {
    const square = document.createElement("span");
    square.textContent = letter;
    word.append(square);
  }
  return word;
}

// The icons that a site's page names, the sharpest first.
// Works for sites that let other pages read them, as GitHub Pages does.
async function namedIcons(url) {
  try {
    const response = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(5000) });
    if (!response.ok) return [];
    const page = new DOMParser().parseFromString(await response.text(), "text/html");
    return [...page.querySelectorAll('link[rel~="icon"][href], link[rel~="apple-touch-icon"][href]')]
      .map((link) => ({ src: new URL(link.getAttribute("href"), response.url).href, size: iconSize(link) }))
      .sort((a, b) => b.size - a.size)
      .map((icon) => icon.src);
  } catch {
    return [];
  }
}

function iconSize(link) {
  if (/image\/svg|\.svg/.test(link.type + link.getAttribute("href"))) return Infinity;
  const sizes = link.getAttribute("sizes")?.match(/\d+/g);
  if (sizes) return Math.max(...sizes);
  return link.relList.contains("apple-touch-icon") ? 180 : 0;
}

// Where sites usually keep their icon, for sites that can't be read.
function usualIcons(url) {
  return ["apple-touch-icon.png", "/apple-touch-icon.png", "/favicon.svg", "/favicon.ico"].map(
    (path) => new URL(path, url).href,
  );
}

function loadImage(src) {
  return new Promise((resolve) => {
    const image = new Image();
    image.alt = ""; // the name is written below
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

async function findIcon({ url, icon }) {
  const sources = icon ? [icon] : [...(await namedIcons(url)), ...usualIcons(url)];
  for (const src of sources) {
    const image = await loadImage(src);
    if (image) return image;
  }
  return null;
}

async function fillSquare(square, link) {
  const image = await findIcon(link);
  if (image) {
    image.classList.toggle("small", image.naturalWidth < 96); // would be blurry at full size
    square.append(image);
  } else {
    square.classList.add("letter");
    square.textContent = Array.from(link.name)[0];
  }
}

function linkItem(link) {
  const item = document.createElement("li");
  const anchor = document.createElement("a"); // no target, so it opens in this tab
  const square = document.createElement("span");
  square.className = "square";
  square.ariaHidden = "true";
  anchor.href = link.url;
  anchor.append(square, link.name);
  item.append(anchor);
  fillSquare(square, link);
  return item;
}

try {
  const response = await fetch("config.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(`config.json: ${response.status}`);
  const { links } = await response.json();
  list.replaceChildren(...links.map(linkItem));
  if (!links.length) message.textContent = "עוד אין כאן כלים.";
} catch (error) {
  console.error(error);
  message.textContent = "הכלים לא נטענו. נסו לרענן את הדף.";
}
