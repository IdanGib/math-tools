# Math tools

![כלי מתמטיקה](brand/og-image.png)

A small index of math tools: a grid of square links on squared paper. Plain HTML, CSS and JavaScript, with no build step.

## Add a link

All the links are in [`config.json`](config.json). Add one to the list:

```json
{
  "name": "לוח הכפל",
  "url": "https://idangib.github.io/multiplication-table/"
}
```

- `name` is written under the square. Up to about 15 letters fit on one line.
- `url` opens in the same tab.

The icon comes from the site itself, so no icons of the linked sites are saved here. The page reads which icons the site names and shows the sharpest one. Some sites don't let other pages read them. For those it tries the usual addresses, such as `/apple-touch-icon.png`. If there is no icon, the square shows the first letter of the name.

To choose the icon yourself, add `"icon"` with an image's address.

The squares appear in the order of the list.

## Apps in this repository

A tool can also live here, in a folder of its own that holds everything it needs, so it can move to its own repository at any time. It gets a link in `config.json` like any other site.

- [`common-multiple/`](common-multiple/README.md): finds the least common multiple of two numbers

## Run it locally

```sh
npx serve
```

Opening `index.html` as a file doesn't work, because browsers don't let such a page read `config.json`.

## Change the design

After changing `style.css` or `app.js`, raise the `?v=` number of both in `index.html`. Browsers keep old copies of these files for a while, and the new number makes them load the new ones together.

## Publish

In the repository's settings, under **Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.

## Brand

`brand/` has the images of this site only: the logo (`mark.svg`), the icon in every size, and `og-image.png`, the picture shown when the address is shared. The logo is the four signs, each in its own square. The icon is the logo on white squared paper.

| Role | Hex |
| --- | --- |
| Text and signs | `#1C1850` |
| Plus | `#45E3C8` |
| Minus | `#DCC6FF` |
| Times | `#FFD477` |
| Divided by | `#6199FF` |
| Lines of the paper | `#DBE6F7` |

## Font

[Fredoka](https://github.com/hafontia/Fredoka-One), under the [SIL Open Font License](fonts/LICENSE).
