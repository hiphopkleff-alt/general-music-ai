const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

async function main() {
  const root = path.resolve(__dirname, "..");
  const logo = path.join(root, "public", "studio", "km-logo.svg");
  const res = path.join(root, "android", "app", "src", "main", "res");
  const svg = fs.readFileSync(logo);
  const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };

  for (const [density, size] of Object.entries(sizes)) {
    const dir = path.join(res, "mipmap-" + density);
    fs.mkdirSync(dir, { recursive: true });
    const png = await sharp(svg).resize(size, size, { fit: "contain" }).png().toBuffer();
    fs.writeFileSync(path.join(dir, "ic_launcher.png"), png);
    fs.writeFileSync(path.join(dir, "ic_launcher_round.png"), png);
  }

  const anydpi = path.join(res, "mipmap-anydpi-v26");
  fs.mkdirSync(anydpi, { recursive: true });
  fs.writeFileSync(path.join(anydpi, "ic_launcher.xml"),
    '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/launcher_background"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>\n');
  fs.writeFileSync(path.join(anydpi, "ic_launcher_round.xml"),
    '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/launcher_background"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>\n');

  const foreground = path.join(res, "mipmap-xxxhdpi");
  fs.writeFileSync(path.join(foreground, "ic_launcher_foreground.png"),
    await sharp(svg).resize(432, 432, { fit: "contain" }).png().toBuffer());
  const colors = path.join(res, "values");
  fs.mkdirSync(colors, { recursive: true });
  const colorsFile = path.join(colors, "colors.xml");
  const nl = String.fromCharCode(10);
  let xml = fs.existsSync(colorsFile) ? fs.readFileSync(colorsFile, "utf8") : `<resources>${nl}</resources>${nl}`;
  if (xml.includes("</resources>")) {
    xml = xml.replace("</resources>", `    <color name="launcher_background">#071426</color>${nl}</resources>`);
  }
  fs.writeFileSync(colorsFile, xml);
  console.log("Mr Kleff Music Studio launcher icon installed.");
}
main().catch(error => { console.error(error); process.exit(1); });
