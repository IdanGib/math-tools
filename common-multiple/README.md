# כפולה משותפת

Finds the least common multiple of two numbers from 1 to 100, in a way that children can see. Hebrew, for phones and computers.

The sheet on the board is made of tiles. With 6 and 4, each tile is 6 wide and 4 high, so the width is always a multiple of 6 and the height a multiple of 4. Tapping the lit number adds a tile to the shorter side. The first time the sheet is a square, its side is the answer: 12.

- **Blue and yellow** are the two numbers. **Green** is only for the correct answer, and any bigger common multiple is **coral**.
- A long press on the lit number goes on adding.
- The sheet can also be pulled by its corner, or moved with the arrow keys.
- `להראות לי` shows the whole way, from the first tile to the answer.
- The pencil opens a number pad for other numbers. An address that ends with `#12-18` opens these two.

Plain HTML, CSS and JavaScript, with no build step. Everything the app needs is in this folder, and nothing loads from other sites.

| File | What it is |
| --- | --- |
| `index.html` | The page, with the drawing of the board |
| `style.css` | Colors, the layouts for each kind of screen, and the fonts |
| `app.js` | The numbers, the movement, and everything that a person can do |
| `icons/` | The app's icon. All sizes are made from `icon.svg` |
| `fonts/` | [Fredoka](https://github.com/hafontia/Fredoka-One), under the [SIL Open Font License](fonts/LICENSE) |
| `manifest.webmanifest` | The name, icons and colors on home screens |

## Run it

```sh
npx serve
```

## Change it

After changing `style.css` or `app.js`, raise the `?v=` number of both in `index.html`. Browsers keep old copies of these files for a while, and the new number makes them load the new ones together.

## Move it to its own repository

All addresses inside the folder are relative, so it works from any place without changes.

1. Copy the files in this folder to the root of the new repository. To bring their history along, run this in math-tools instead, and push the new branch there:

   ```sh
   git subtree split --prefix=common-multiple -b common-multiple-only
   ```

2. Publish it with GitHub Pages.
3. In math-tools, change the app's `url` in `config.json` to the new address, and delete this folder.
