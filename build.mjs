import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const js = (
  await build({
    entryPoints: ["studio.ts"],
    bundle: true,
    minify: true,
    write: false,
  })
).outputFiles[0].text;
writeFileSync(
  "index.html",
  readFileSync("layout.html", "utf8").replace("/*bundle*/", () =>
    js.replaceAll("</script", "<\\/script"),
  ) +
    "<!--" +
    readFileSync("THREE-LICENSE.txt") +
    "-->",
);
