import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const js = (
  await build({
    entryPoints: ["studio.ts"],
    bundle: true,
    loader: { ".webp": "dataurl" },
    minify: true,
    write: false,
  })
).outputFiles[0].text;
writeFileSync(
  "index.html",
  readFileSync("layout.html", "utf8")
    .replace("/*theme*/", readFileSync("theme.css", "utf8"))
    .replace("/*bundle*/", () => js.replaceAll("</script", "<\\/script")) +
    "<!--" +
    readFileSync("THREE-LICENSE.txt") +
    readFileSync("QR-LICENSE.txt", "utf8") +
    "-->",
);
