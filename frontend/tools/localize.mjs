import ts from "typescript";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const normalize = (text) => text.replace(/\s+/g, " ").trim();
const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
const files = process.argv.includes("--tests")
  ? walk(path.join(root, "tests")).filter((f) => /\.mjs$/.test(f))
  : walk(path.join(root, "src")).filter((f) => /\.tsx?$/.test(f));
if (process.argv.includes("--apply")) {
  const dictionary = JSON.parse(
    fs.readFileSync(path.join(import.meta.dirname, "vi-copy.json"), "utf8"),
  );
  const editsFor = (file) => {
    const text = fs.readFileSync(file, "utf8"),
      source = ts.createSourceFile(
        file,
        text,
        ts.ScriptTarget.Latest,
        true,
        file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
      ),
      edits = [];
    function visit(node) {
      if (ts.isJsxText(node)) {
        const before = node.getText(source),
          value = normalize(before);
        if (dictionary[value]) {
          const leading = before.match(/^\s*/)?.[0] || "",
            trailing = before.match(/\s*$/)?.[0] || "";
          edits.push([
            node.getStart(source),
            node.getEnd(),
            leading + dictionary[value] + trailing,
          ]);
        }
      } else if (
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node)
      ) {
        if (dictionary[node.text])
          edits.push([
            node.getStart(source),
            node.getEnd(),
            JSON.stringify(dictionary[node.text]),
          ]);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    let out = text;
    for (const [start, end, replacement] of edits.sort((a, b) => b[0] - a[0]))
      out = out.slice(0, start) + replacement + out.slice(end);
    if (out !== text) fs.writeFileSync(file, out);
    return edits.length;
  };
  let count = 0;
  for (const file of files) count += editsFor(file);
  console.log(`Applied ${count} Vietnamese text replacements.`);
} else {
  const result = {};
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8"),
      source = ts.createSourceFile(
        file,
        text,
        ts.ScriptTarget.Latest,
        true,
        file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
      ),
      values = new Set();
    function visit(node) {
      if (ts.isJsxText(node)) {
        const value = normalize(node.getText(source));
        if (/[A-Za-z]/.test(value)) values.add(value);
      } else if (
        (ts.isStringLiteral(node) ||
          ts.isNoSubstitutionTemplateLiteral(node)) &&
        /[A-Z]/.test(node.text) &&
        !node.text.startsWith(".") &&
        !node.text.startsWith("@") &&
        node.text.length > 2
      )
        values.add(node.text);
      ts.forEachChild(node, visit);
    }
    visit(source);
    result[path.relative(root, file)] = [...values];
  }
  fs.mkdirSync(path.join(root, "../artifacts/localization"), {
    recursive: true,
  });
  fs.writeFileSync(
    path.join(root, "../artifacts/localization/strings.json"),
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify(result, null, 2));
}
