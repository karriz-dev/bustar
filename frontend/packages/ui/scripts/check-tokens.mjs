// design.md 「토큰 정본」 블록과 src/tokens.css 가 글자 그대로 같은지 대조한다.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const designPath = resolve(here, "../../../../design.md");
const tokensPath = resolve(here, "../src/tokens.css");

const design = readFileSync(designPath, "utf8");
const match = design.match(/<!-- tokens:start -->\s*```css\n([\s\S]*?)```\s*<!-- tokens:end -->/);
if (!match) {
  console.error(
    `[check-tokens] design.md 에서 토큰 블록(<!-- tokens:start --> … <!-- tokens:end -->)을 찾지 못했습니다: ${designPath}`,
  );
  process.exit(1);
}
const fromDesign = match[1];
const fromFile = readFileSync(tokensPath, "utf8");
if (fromDesign !== fromFile) {
  const a = fromDesign.split("\n");
  const b = fromFile.split("\n");
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (a[i] !== b[i]) {
      console.error(
        `[check-tokens] ${i + 1}번째 줄이 다릅니다.\n  design.md : ${a[i] ?? "(없음)"}\n  tokens.css: ${b[i] ?? "(없음)"}`,
      );
      break;
    }
  }
  console.error("[check-tokens] design.md 를 먼저 고치고 같은 내용을 tokens.css 에 옮기세요.");
  process.exit(1);
}
console.log("[check-tokens] design.md 와 tokens.css 가 같습니다.");
