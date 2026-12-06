// SVG -> PNG rendering with resvg (replaces the Inkscape shell-out from the PHP streak card).
import path from "node:path";
import { fileURLToPath } from "node:url";

const fontDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "fonts");
const fontFiles = [path.join(fontDir, "Ubuntu-Regular.ttf"), path.join(fontDir, "Ubuntu-Bold.ttf")];

export async function svgToPng(svg: string, width: number, height: number): Promise<Buffer> {
  const { Resvg } = await import("@resvg/resvg-js");
  const resvg = new Resvg(svg, {
    fitTo: width > 0 ? { mode: "width", value: width } : { mode: "original" },
    font: { fontFiles, loadSystemFonts: false, defaultFontFamily: "Ubuntu" },
  });
  void height;
  return resvg.render().asPng();
}
