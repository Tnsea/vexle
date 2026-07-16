import { PNG } from "pngjs";

export function solidPngDataUrl(width = 900, height = 540, red = 255, green = 255, blue = 255) {
  const png = new PNG({ width, height });
  for (let index = 0; index < png.data.length; index += 4) {
    png.data[index] = red;
    png.data[index + 1] = green;
    png.data[index + 2] = blue;
    png.data[index + 3] = 255;
  }
  return `data:image/png;base64,${PNG.sync.write(png).toString("base64")}`;
}

export function irelandPngDataUrl() {
  const png = new PNG({ width: 900, height: 540 });
  const colors = [
    [0x16, 0x9b, 0x62],
    [0xff, 0xff, 0xff],
    [0xff, 0x88, 0x3e],
  ];
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      const index = (y * png.width + x) * 4;
      const stripe = Math.min(2, Math.floor((x / png.width) * 3));
      const border = x < 2 || y < 2 || x >= png.width - 2 || y >= png.height - 2;
      const color = colors[stripe];
      png.data[index] = border ? Math.round(color[0] * 0.82) : color[0];
      png.data[index + 1] = border ? Math.round(color[1] * 0.82) : color[1];
      png.data[index + 2] = border ? Math.round(color[2] * 0.82) : color[2];
      png.data[index + 3] = 255;
    }
  }
  return `data:image/png;base64,${PNG.sync.write(png).toString("base64")}`;
}
