// Joins src/sw.js and the modules it needs into one plain script. Not every browser runs modules in the background.
import { readFile } from "node:fs/promises";

const ORDER = ["i18n", "options", "engine", "alerts-core", "db", "sw"];
export async function background() {
  const parts = [];
  for (const name of ORDER) {
    let code = await readFile(new URL(`../src/${name}.js`, import.meta.url), "utf8");
    // The part of i18n.js that loads Hindi for a page has no place here.
    if (name === "i18n") { const cut = code.indexOf("\n// Hindi pages load"); if (cut < 0) throw new Error("i18n.js: page part not found"); code = code.slice(0, cut); }
    const names = [...code.matchAll(/^export (?:async )?(?:const|let|function) (\w+)/gm)].map((m) => m[1]);
    code = code.replace(/^import \{([^}]+)\} from "\.\/([\w-]+)\.js";$/gm, (_, what, from) => { if (!ORDER.includes(from)) throw new Error(`${name}.js needs ${from}.js`); return `const {${what}} = modules["${from}"];`; }).replace(/^export /gm, "");
    if (/^(import|export)\b/m.test(code)) throw new Error(`${name}.js: cannot join this import or export`);
    parts.push(`modules["${name}"] = (() => {\n${code}\nreturn { ${names.join(", ")} };\n})();`);
  }
  return `"use strict";\nconst modules = {};\n${parts.join("\n")}\n`;
}
