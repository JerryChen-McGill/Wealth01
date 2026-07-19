import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const templateRoot = new URL("../", import.meta.url);

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html", host: "localhost" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the unified 财富公式 experience", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /财富公式/);
  assert.match(html, /大道至简/);
  assert.match(html, /财富计算器/);
  assert.match(html, /人生路径压力测试/);
  assert.match(html, /资产配置/);
  assert.match(html, /希望财务自由的年龄/);
  assert.match(html, /全部现金/);
  assert.match(html, /1694377957@qq\.com/);
  assert.match(html, /github\.com\/JerryChen-McGill/);
  assert.match(html, /4% 法则/);
  assert.match(html, /教育用途/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|react-loading-skeleton/i);
});

test("keeps the calculator model and accessibility contracts in source", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const layout = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  const packageJson = await readFile(new URL("../package.json", import.meta.url), "utf8");
  assert.match(page, /Math\.abs\(i\) < 1e-10/);
  assert.match(page, /initial \+ contribution \* n/);
  assert.match(page, /aria-label=\{label\}/);
  assert.match(page, /aria-live="polite"/);
  assert.match(page, /runSimulation\(seed,/);
  assert.match(page, /projectWealth\(investmentMode,/);
  assert.match(page, /Math\.pow\(position \/ 1000, 2\.35\)/);
  assert.doesNotMatch(page, /背后的规则和建议/);
  assert.match(page, /<details className="formula">/);
  assert.doesNotMatch(page, /className="config-details" open/);
  assert.match(page, /className="bar-tooltip"/);
  assert.match(page, /单位：\{axisUnit\}/);
  assert.match(page, /现金 0%\/0% 波动/);
  assert.ok(page.indexOf('<summary><span>投入方式</span>') < page.indexOf('<summary><span>起投资金</span>'));
  assert.match(layout, /G-7DH4H5N1Y9/);
  assert.match(layout, /lang="zh-CN"/);
  assert.match(layout, /\/og\.png/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
});

test("standard periodic future-value math handles key edges", () => {
  const futureValue = (initial, contribution, years, periods, annualRate) => {
    const n = years * periods;
    if (n <= 0) return initial;
    const i = Math.pow(1 + annualRate, 1 / periods) - 1;
    if (Math.abs(i) < 1e-10) return initial + contribution * n;
    return initial * Math.pow(1 + i, n) + contribution * ((Math.pow(1 + i, n) - 1) / i);
  };
  assert.equal(futureValue(1000, 100, 1, 12, 0), 2200);
  assert.ok(Math.abs(futureValue(1000, 0, 10, 12, 0.1) - 2593.74246) < 0.01);
  assert.ok(Math.abs(futureValue(0, 1000, 10, 1, 0.1) - 15937.4246) < 0.01);
});
