const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..", "node_modules", "react-native-draggable-flatlist");
const hookArguments = new Map([
  ["useAnimatedStyle", 1],
  ["useDerivedValue", 1],
  ["useAnimatedReaction", 2],
  ["useAnimatedScrollHandler", 1],
]);
function matchingParen(source, open) {
  let depth = 0, quote = "", escaped = false;
  for (let i = open; i < source.length; i++) {
    const c = source[i];
    if (quote) { if (escaped) escaped = false; else if (c === "\\") escaped = true; else if (c === quote) quote = ""; continue; }
    if (c === "'" || c === '"' || c === "`") { quote = c; continue; }
    if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i;
  }
  return -1;
}
function argumentRanges(source, open, close) {
  const ranges = []; let start = open + 1, parens = 0, braces = 0, brackets = 0, quote = "", escaped = false;
  for (let i = start; i < close; i++) {
    const c = source[i];
    if (quote) { if (escaped) escaped = false; else if (c === "\\") escaped = true; else if (c === quote) quote = ""; continue; }
    if (c === "'" || c === '"' || c === "`") { quote = c; continue; }
    if (c === "(") parens++; else if (c === ")") parens--;
    else if (c === "{") braces++; else if (c === "}") braces--;
    else if (c === "[") brackets++; else if (c === "]") brackets--;
    else if (c === "," && parens === 0 && braces === 0 && brackets === 0) { ranges.push([start, i]); start = i + 1; }
  }
  if (start < close) ranges.push([start, close]);
  return ranges;
}
function patch(source) {
  // Roll back earlier broad dependency-array edits before applying only to Reanimated hooks.
  const beforeRollback = source;
  source = source.replace(/,\s*Platform\.OS === ["']web["'] \? (\[[^\n]*?\]) : undefined/g, ", $1");
  const edits = [];
  const matcher = /\b(useAnimatedStyle|useDerivedValue|useAnimatedReaction|useAnimatedScrollHandler)\s*\(/g;
  for (const match of source.matchAll(matcher)) {
    const open = match.index + match[0].lastIndexOf("(");
    const close = matchingParen(source, open);
    if (close < 0) continue;
    const args = argumentRanges(source, open, close);
    const index = hookArguments.get(match[1]);
    if (!args[index]) continue;
    const [start, end] = args[index];
    const dependency = source.slice(start, end).trim();
    if (!dependency || dependency === "undefined") continue;
    edits.push([start, end, "undefined"]);
  }
  for (const [start, end, value] of edits.reverse()) source = source.slice(0, start) + value + source.slice(end);
  return { source, changed: edits.length, rolledBack: source !== beforeRollback && edits.length === 0 };
}

function patchConcurrentDataReset(source) {
  const before = source;
  source = source.replace(
    /^\s*InteractionManager,\r?\n/m,
    ""
  );
  source = source.replace(/^import \{ InteractionManager \} from "react-native";\r?\n/m, "");
  const renderReset = /^  const dataRef = useRef\(props\.data\);[\s\S]*?^  if \(dataHasChanged\) \{[\s\S]*?^  \}\r?\n/m;
  source = source.replace(renderReset, `  const dataRef = useRef(props.data);
  useLayoutEffect(() => {
    const previousKeys = JSON.stringify(dataRef.current.map(keyExtractor));
    const nextKeys = JSON.stringify(props.data.map(keyExtractor));
    if (previousKeys !== nextKeys) reset();
    dataRef.current = props.data;
  }, [props.data, keyExtractor, reset]);
`);
  source = source.replace(
    "if (previousKeys !== nextKeys && activeKey !== null) reset();\n    dataRef.current = props.data;\n  }, [props.data, keyExtractor, reset, activeKey]);",
    "if (previousKeys !== nextKeys) reset();\n    dataRef.current = props.data;\n  }, [props.data, keyExtractor, reset]);"
  );
  return { source, changed: source !== before };
}
let total = 0;
let concurrentResetPatches = 0;
for (const directory of ["src", "lib/module"]) {
  const base = path.join(root, directory);
  if (!fs.existsSync(base)) continue;
  const stack = [base];
  while (stack.length) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const file = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(file);
      else if (/\.(tsx?|js)$/.test(entry.name)) {
        let original = fs.readFileSync(file, "utf8");
        let result = patch(original);
        let updated = result.source;
        let sourceChanged = result.changed > 0 || result.rolledBack;
        if (/components[\\/]DraggableFlatList\.(tsx|js)$/.test(file)) {
          const concurrentFix = patchConcurrentDataReset(updated);
          updated = concurrentFix.source;
          sourceChanged ||= concurrentFix.changed;
          if (concurrentFix.changed) concurrentResetPatches++;
        }
        if (sourceChanged) {
          fs.writeFileSync(file, updated);
          total += result.changed;
        }
      }
    }
  }
}

const interopFiles = [
  [path.join(root, "..", "react-native-css-interop", "src", "runtime", "components.ts"), (source) => source
    .replace(/^  ImageBackground,\r?\n/m, "")
    .replace(/\r?\nremapProps\(ImageBackground, \{\r?\n  className: "style",\r?\n  imageClassName: "imageStyle",\r?\n\}\);/m, "")],
  [path.join(root, "..", "react-native-css-interop", "dist", "runtime", "components.js"), (source) => source
    .replace(/\r?\n\(0, api_1\.remapProps\)\(react_native_1\.ImageBackground, \{\r?\n    className: "style",\r?\n    imageClassName: "imageStyle",?\r?\n\}\);/m, "")],
];
for (const [file, transform] of interopFiles) {
  if (!fs.existsSync(file)) continue;
  const source = fs.readFileSync(file, "utf8");
  const updated = transform(source);
  if (updated !== source) fs.writeFileSync(file, updated);
}

console.log(`Removed unsupported dependency arrays from ${total} draggable-list Reanimated hooks and moved ${concurrentResetPatches} drag-data reset(s) out of render.`);


