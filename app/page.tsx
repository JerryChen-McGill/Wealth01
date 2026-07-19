"use client";

import { useMemo, useState } from "react";

type Currency = "CNY" | "USD";
type FocusKey = "years" | "initial" | "frequency" | "contribution" | "return";

const frequencies = [
  { label: "每年", short: "年", periods: 1 },
  { label: "每季度", short: "季", periods: 4 },
  { label: "每月", short: "月", periods: 12 },
  { label: "每周", short: "周", periods: 52 },
];

const lessons: Record<FocusKey, { index: string; title: string; body: string; link: string }> = {
  years: { index: "01 · 时间", title: "市场里的时间，比进场的时机更重要", body: "复利需要的不是聪明，而是不被打断。按 72 法则，10% 的增长率大约每 7.2 年翻一倍；越早开始，后面的每一年越有力量。", link: "#lesson-time" },
  initial: { index: "02 · 起点", title: "起投资金不是门槛，是第一颗雪球", body: "先留出 6–12 个月必要开支作为应急金，再让闲钱尽早进入长期计划。一次性投入越早，复利工作的时间越长。", link: "#lesson-cash" },
  frequency: { index: "03 · 纪律", title: "频率的价值，在于建立系统", body: "书中比较显示，每月定投已足够平滑成本；更高频率未必提高收益，反而可能增加交易与注意力成本。", link: "#lesson-discipline" },
  contribution: { index: "04 · 现金流", title: "每次多投一点，是把今天的选择送给未来", body: "定投额背后是储蓄率。重复消费的真正成本，还包括这笔钱未来可能产生的复利；先付给未来的自己，再安排当下消费。", link: "#lesson-cash" },
  return: { index: "05 · 回报", title: "更高的预期回报，必须由风险来支付", body: "现金稳定但难以跑赢长期目标；宽基指数分散单一公司的失败风险。收益率不是承诺，资产配置和能否承受回撤同样重要。", link: "#lesson-return" },
};

function futureValue(initial: number, contribution: number, years: number, periods: number, annualRate: number) {
  const n = years * periods;
  if (n <= 0) return initial;
  const i = Math.pow(1 + annualRate, 1 / periods) - 1;
  if (Math.abs(i) < 1e-10) return initial + contribution * n;
  return initial * Math.pow(1 + i, n) + contribution * ((Math.pow(1 + i, n) - 1) / i);
}

function formatMoney(value: number, currency: Currency, compact = false) {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
    notation: compact && Math.abs(value) >= 100000 ? "compact" : "standard",
  }).format(Number.isFinite(value) ? value : 0);
}

function SliderField({ label, value, min, max, step, suffix, onChange, onFocus }: { label: string; value: number; min: number; max: number; step: number; suffix: string; onChange: (value: number) => void; onFocus: () => void }) {
  const progress = ((value - min) / (max - min)) * 100;
  return (
    <div className="slider-field" onFocus={onFocus} onPointerDown={onFocus}>
      <div className="slider-head">
        <label>{label}</label>
        <div className="number-box">
          <input aria-label={`${label}精确数值`} type="number" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value))))} />
          <span>{suffix}</span>
        </div>
      </div>
      <input className="range" aria-label={label} type="range" min={min} max={max} step={step} value={value} style={{ "--range-progress": `${progress}%` } as React.CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
      <div className="range-scale"><span>{min}</span><span>{max}</span></div>
    </div>
  );
}

function mulberry32(seed: number) {
  return function random() {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(random: () => number) {
  return Math.sqrt(-2 * Math.log(Math.max(random(), 1e-8))) * Math.cos(2 * Math.PI * random());
}

const allocations = {
  balanced: { label: "稳健平衡", weights: [0.1, 0.3, 0.6, 0, 0], note: "60% 宽基 + 30% 债券" },
  index: { label: "宽基为核", weights: [0.1, 0.1, 0.8, 0, 0], note: "80% 宽基，分散持有" },
  growth: { label: "成长倾斜", weights: [0.05, 0.05, 0.35, 0.55, 0], note: "加入科技指数，波动更大" },
  single: { label: "集中个股", weights: [0.05, 0, 0.2, 0, 0.75], note: "失败风险集中在少数公司" },
};

type AllocationKey = keyof typeof allocations;

function runSimulation(seed: number, profile: { age: number; endAge: number; assets: number; monthlyIncome: number; savings: number; emergency: number }, choices: { saving: "steady" | "stretch"; auto: "auto" | "manual"; allocation: AllocationKey; crash: "hold" | "buy" | "sell"; lifestyle: "bank" | "spend" }) {
  const years = Math.max(1, profile.endAge - profile.age);
  const values: number[] = [];
  const drawdowns: number[] = [];
  let successes = 0;
  const assets = [
    { mu: 0.03, sigma: 0.01 },
    { mu: 0.05, sigma: 0.06 },
    { mu: 0.1, sigma: 0.18 },
    { mu: 0.12, sigma: 0.25 },
    { mu: 0.1, sigma: 0.45 },
  ];
  const extraSaving = choices.saving === "stretch" ? 0.1 : 0;
  const lifestyleShift = choices.lifestyle === "bank" ? 0.05 : -0.05;
  const savingRate = Math.max(0.05, Math.min(0.85, profile.savings / 100 + extraSaving + lifestyleShift));
  const weights = allocations[choices.allocation].weights;
  for (let path = 0; path < 1000; path++) {
    const random = mulberry32(seed + path * 7919);
    let wealth = profile.assets;
    let peak = wealth;
    let maxDrawdown = 0;
    let income = profile.monthlyIncome * 12;
    for (let year = 0; year < years; year++) {
      const marketShock = normal(random);
      let portfolioReturn = 0;
      assets.forEach((asset, index) => {
        let annual = asset.mu + asset.sigma * (index >= 2 ? 0.72 * marketShock + 0.28 * normal(random) : normal(random));
        if (index === 4 && random() < 0.03) annual = -1;
        portfolioReturn += weights[index] * Math.max(-1, Math.min(1.5, annual));
      });
      let annualContribution = income * savingRate * (choices.auto === "auto" ? 1 : 0.86);
      if (portfolioReturn < -0.15) {
        if (choices.crash === "buy") annualContribution *= 1.25;
        if (choices.crash === "sell") portfolioReturn -= 0.08;
      }
      if (profile.emergency < 6 && random() < 0.08) {
        wealth = Math.max(0, wealth - (income * (1 - savingRate) * 0.25));
      }
      wealth = Math.max(0, wealth * (1 + Math.max(-1, portfolioReturn)) + annualContribution);
      peak = Math.max(peak, wealth);
      if (peak > 0) maxDrawdown = Math.max(maxDrawdown, (peak - wealth) / peak);
      income *= 1.03;
    }
    const currentExpenses = profile.monthlyIncome * 12 * (1 - savingRate);
    const target = currentExpenses * 25 * Math.pow(1.03, years);
    if (wealth >= target) successes++;
    values.push(wealth);
    drawdowns.push(maxDrawdown);
  }
  values.sort((a, b) => a - b);
  drawdowns.sort((a, b) => a - b);
  return { low: values[99], median: values[499], high: values[899], success: successes / 10, drawdown: drawdowns[499] * 100, years, savingRate };
}

const knowledge = [
  { id: "lesson-time", no: "01", title: "时间", headline: "复利最需要的是耐心", text: "收益不是直线累加，而是在上一年的基础上继续生长。越早开始，越不需要依赖高投入或高风险来追赶。", source: "理财笔记 #10、#15、#94", tag: "72 法则" },
  { id: "lesson-cash", no: "02", title: "现金流", headline: "储蓄率决定你能送多少选择给未来", text: "定投额来自收入与消费之间的差。把储蓄自动化，能让积累先发生，也让一次次小选择汇入长期资产。", source: "理财笔记 #7、#40、#85", tag: "机会成本" },
  { id: "lesson-return", no: "03", title: "回报", headline: "收益率背后是资产，而不是愿望", text: "现金、债券、宽基指数和集中持股承担的风险不同。宽基用大量公司分散单一失败，但仍会经历市场回撤。", source: "理财笔记 #2–3、#17、#74", tag: "风险补偿" },
  { id: "lesson-discipline", no: "04", title: "纪律", headline: "定投把情绪从决策里拿掉", text: "固定时间、固定金额、长期持有。月投通常已足够，真正重要的是在上涨、下跌和新闻噪音中都不打断系统。", source: "理财笔记 #0、#4、#73、#89", tag: "平均成本" },
  { id: "lesson-allocation", no: "05", title: "配置", headline: "先决定如何分配，再讨论买哪一个", text: "配置决定组合会经历怎样的波动。能坚持的组合，往往比纸面回报更高但让你恐慌卖出的组合更有效。", source: "理财笔记 #37、#55、2000 年高点进场", tag: "分散风险" },
  { id: "lesson-freedom", no: "06", title: "自由", headline: "财富的终点，是让资产承担生活", text: "4% 法则把年支出转成一个可估算目标：约 25 倍年支出。它是规划起点，不是保证，还需考虑通胀、税费与退休期限。", source: "理财笔记 #11、#15、4% 取钱法则", tag: "25× 支出" },
];

export default function Home() {
  const [currency, setCurrency] = useState<Currency>("CNY");
  const [years, setYears] = useState(30);
  const [initial, setInitial] = useState(100000);
  const [frequencyIndex, setFrequencyIndex] = useState(2);
  const [contribution, setContribution] = useState(5000);
  const [annualReturn, setAnnualReturn] = useState(10);
  const [inflation, setInflation] = useState(3);
  const [fee, setFee] = useState(0.2);
  const [annualSpend, setAnnualSpend] = useState(120000);
  const [focus, setFocus] = useState<FocusKey>("years");
  const [profile, setProfile] = useState({ age: 28, endAge: 65, assets: 100000, monthlyIncome: 15000, savings: 30, emergency: 6 });
  const [choices, setChoices] = useState<{ saving: "steady" | "stretch"; auto: "auto" | "manual"; allocation: AllocationKey; crash: "hold" | "buy" | "sell"; lifestyle: "bank" | "spend" }>({ saving: "steady", auto: "auto", allocation: "index", crash: "hold", lifestyle: "bank" });
  const [seed, setSeed] = useState(20260718);
  const freq = frequencies[frequencyIndex];
  const netRate = Math.max(-0.99, (annualReturn - fee) / 100);
  const result = futureValue(initial, contribution, years, freq.periods, netRate);
  const principal = initial + contribution * years * freq.periods;
  const growth = result - principal;
  const realValue = result / Math.pow(1 + inflation / 100, years);
  const fireTarget = annualSpend * 25 * Math.pow(1 + inflation / 100, years);
  const fireYear = useMemo(() => {
    for (let y = 1; y <= 60; y++) {
      const value = futureValue(initial, contribution, y, freq.periods, netRate);
      const target = annualSpend * 25 * Math.pow(1 + inflation / 100, y);
      if (value >= target) return y;
    }
    return null;
  }, [initial, contribution, freq.periods, netRate, annualSpend, inflation]);
  const chart = useMemo(() => {
    const points = Array.from({ length: Math.min(years, 12) }, (_, index) => Math.round(((index + 1) / Math.min(years, 12)) * years));
    const unique = [...new Set(points)];
    const rows = unique.map((year) => {
      const value = futureValue(initial, contribution, year, freq.periods, netRate);
      const paid = initial + contribution * year * freq.periods;
      return { year, value, paid };
    });
    const max = Math.max(...rows.map((row) => row.value), 1);
    return rows.map((row) => ({ ...row, height: Math.max(5, (row.value / max) * 100), paidShare: Math.min(100, Math.max(0, (row.paid / Math.max(row.value, 1)) * 100)) }));
  }, [years, initial, contribution, freq.periods, netRate]);
  const simulation = useMemo(() => runSimulation(seed, profile, choices), [seed, profile, choices]);
  const activeLesson = lessons[focus];

  const updateProfile = (key: keyof typeof profile, value: number) => setProfile((current) => ({ ...current, [key]: value }));
  const updateAge = (value: number) => setProfile((current) => ({ ...current, age: value, endAge: current.endAge <= value ? 70 : current.endAge }));

  return (
    <main>
      <nav className="topbar" aria-label="主导航">
        <a className="brand" href="#top"><span>W</span> 财富公式</a>
        <div className="nav-links"><a href="#knowledge">知识地图</a><a href="#game">人生模拟</a><a href="#sources">依据</a></div>
        <div className="currency-toggle" aria-label="计价单位"><button className={currency === "CNY" ? "active" : ""} onClick={() => setCurrency("CNY")}>¥</button><button className={currency === "USD" ? "active" : ""} onClick={() => setCurrency("USD")}>$</button></div>
      </nav>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">一个公式 · 读懂一生投资</p>
          <h1>大道至简，<br />财富有迹可循。</h1>
          <p className="lede">拖动五个数字，看时间、储蓄与回报如何共同塑造未来。每一个变量，都是一门关于选择的学问。</p>
          <a className="text-link" href="#knowledge">从公式走进知识 <span>↘</span></a>
        </div>
        <div className="hero-aside" aria-hidden="true"><span>时间</span><i>×</i><span>现金流</span><i>×</i><span>回报</span></div>
      </section>

      <section className="calculator-shell" aria-labelledby="calculator-title">
        <div className="calculator-controls">
          <div className="section-kicker"><span>01</span><p>财富计算器</p></div>
          <h2 id="calculator-title">把未来，放进今天的公式</h2>
          <SliderField label="投资年限" value={years} min={1} max={50} step={1} suffix="年" onChange={setYears} onFocus={() => setFocus("years")} />
          <SliderField label="起投资金" value={initial} min={0} max={1000000} step={10000} suffix={currency === "CNY" ? "元" : "美元"} onChange={setInitial} onFocus={() => setFocus("initial")} />
          <div className="slider-field" onFocus={() => setFocus("frequency")} onPointerDown={() => setFocus("frequency")}>
            <div className="slider-head"><label>定投频率</label><strong>{freq.label}</strong></div>
            <input className="range" aria-label="定投频率" type="range" min={0} max={3} step={1} value={frequencyIndex} style={{ "--range-progress": `${(frequencyIndex / 3) * 100}%` } as React.CSSProperties} onChange={(e) => setFrequencyIndex(Number(e.target.value))} />
            <div className="frequency-labels">{frequencies.map((item, index) => <span className={index === frequencyIndex ? "active" : ""} key={item.label}>{item.label}</span>)}</div>
          </div>
          <SliderField label={`每${freq.short}定投`} value={contribution} min={0} max={50000} step={500} suffix={currency === "CNY" ? "元" : "美元"} onChange={setContribution} onFocus={() => setFocus("contribution")} />
          <div onFocus={() => setFocus("return")} onPointerDown={() => setFocus("return")}>
            <SliderField label="预期年化收益" value={annualReturn} min={0} max={15} step={0.5} suffix="%" onChange={setAnnualReturn} onFocus={() => setFocus("return")} />
            <div className="presets" aria-label="收益率示意预设">{[{ n: "现金", v: 3 }, { n: "债券", v: 5 }, { n: "平衡", v: 8 }, { n: "宽基", v: 10 }, { n: "成长", v: 12 }].map((item) => <button key={item.n} className={annualReturn === item.v ? "active" : ""} onClick={() => { setAnnualReturn(item.v); setFocus("return"); }}>{item.n} {item.v}%</button>)}</div>
          </div>
          <details className="advanced"><summary>更真实一点 <span>通胀与费用</span></summary><div className="advanced-grid"><label>通胀率 <input type="number" min="0" max="10" step="0.1" value={inflation} onChange={(e) => setInflation(Number(e.target.value))} />%</label><label>年费率 <input type="number" min="0" max="5" step="0.1" value={fee} onChange={(e) => setFee(Number(e.target.value))} />%</label></div></details>
        </div>

        <div className="calculator-result" aria-live="polite">
          <div className="result-top"><p>{years} 年后的预计财富</p><span>名义金额</span></div>
          <div className="big-number">{formatMoney(result, currency, true)}</div>
          <div className="result-metrics"><div><span>累计投入</span><strong>{formatMoney(principal, currency, true)}</strong></div><div><span>复利增长</span><strong>{formatMoney(growth, currency, true)}</strong></div><div><span>按今天购买力</span><strong>{formatMoney(realValue, currency, true)}</strong></div></div>
          <div className="wealth-chart" role="img" aria-label={`财富从第 1 年增长到第 ${years} 年，绿色为投入，金色为复利收益`}>
            <div className="chart-grid"><span>财富</span><i></i><i></i><i></i></div>
            <div className="bars">{chart.map((bar) => <div className="bar-wrap" key={bar.year} title={`第 ${bar.year} 年：${formatMoney(bar.value, currency)}`}><div className="bar" style={{ height: `${bar.height}%` }}><div className="bar-paid" style={{ height: `${bar.paidShare}%` }}></div></div><span>{bar.year}</span></div>)}</div>
          </div>
          <div className="legend"><span><i className="paid-dot"></i>本金投入</span><span><i className="growth-dot"></i>复利增长</span><em>年份 →</em></div>
          <div className="formula"><span>通用期末定投公式</span><code>FV = P₀(1+i)ⁿ + A · ((1+i)ⁿ−1) / i</code><p>书中年度简化式：Y × 10 × (1.1<sup>N+1</sup> − 1)。两者投入时点假设不同，这里按每期末投入计算。</p></div>
          <aside className="trigger-card"><div><span>{activeLesson.index}</span><strong>{activeLesson.title}</strong></div><p>{activeLesson.body}</p><a href={activeLesson.link}>继续拆解这个变量 →</a></aside>
        </div>
      </section>

      <section className="freedom" aria-labelledby="freedom-title">
        <div><p className="eyebrow">4% 法则 · 目标不是一个模糊愿望</p><h2 id="freedom-title">你的自由数字，<br />约等于年支出的 25 倍。</h2><p>输入今天一年的必要支出。目标会随通胀增长，并与当前这套投资计划逐年比较。</p></div>
        <div className="freedom-card">
          <label>当前年支出 <span><input type="number" min="0" step="1000" value={annualSpend} onChange={(e) => setAnnualSpend(Math.max(0, Number(e.target.value)))} /> {currency === "CNY" ? "元" : "美元"}</span></label>
          <div className="freedom-numbers"><div><span>{years} 年后的目标资产</span><strong>{formatMoney(fireTarget, currency, true)}</strong></div><div><span>按当前计划预计</span><strong>{fireYear ? `${fireYear} 年后` : "超过 60 年"}</strong></div></div>
          <div className="progress"><i style={{ width: `${Math.min(100, (result / Math.max(fireTarget, 1)) * 100)}%` }}></i></div><p>当前终值约完成目标的 {Math.min(999, Math.round((result / Math.max(fireTarget, 1)) * 100))}%</p>
        </div>
      </section>

      <section className="knowledge" id="knowledge" aria-labelledby="knowledge-title">
        <div className="knowledge-intro"><div className="section-kicker"><span>02</span><p>公式里的六门课</p></div><h2 id="knowledge-title">一个结果，<br />六层选择。</h2><p>公式没有告诉你该买什么，却能帮你问对问题。点开每一层，看数字如何连接行为、风险和自由。</p></div>
        <div className="knowledge-list">{knowledge.map((item) => <article id={item.id} key={item.id}><div className="knowledge-no">{item.no}</div><div><div className="knowledge-meta"><span>{item.title}</span><em>{item.tag}</em></div><h3>{item.headline}</h3><p>{item.text}</p><small>参考《财富捷径》：{item.source}</small></div></article>)}</div>
      </section>

      <section className="game" id="game" aria-labelledby="game-title">
        <div className="game-heading"><div className="section-kicker light"><span>03</span><p>人生投资模拟</p></div><h2 id="game-title">如果人生可以<br />先走一遍。</h2><p>没有唯一正确答案。做五个选择，再看 1,000 种可能的市场路径如何回应你。</p></div>
        <div className="game-panel">
          <div className="profile-grid">
            <label>现在年龄<input type="number" min="18" max="69" value={profile.age} onChange={(e) => updateAge(Number(e.target.value))} /></label>
            <label>终点年龄<select value={profile.endAge} onChange={(e) => updateProfile("endAge", Number(e.target.value))}><option value="60">60 岁</option><option value="65">65 岁</option><option value="70">70 岁</option></select></label>
            <label>现有资产<input type="number" min="0" step="10000" value={profile.assets} onChange={(e) => updateProfile("assets", Number(e.target.value))} /></label>
            <label>月收入<input type="number" min="0" step="1000" value={profile.monthlyIncome} onChange={(e) => updateProfile("monthlyIncome", Number(e.target.value))} /></label>
            <label>基础储蓄率<input type="number" min="5" max="80" value={profile.savings} onChange={(e) => updateProfile("savings", Number(e.target.value))} /><span>%</span></label>
            <label>应急金<input type="number" min="0" max="24" value={profile.emergency} onChange={(e) => updateProfile("emergency", Number(e.target.value))} /><span>个月</span></label>
          </div>
          <div className="decision-list">
            <fieldset><legend><b>01</b> 收入到账后，你会？</legend><button className={choices.saving === "steady" ? "selected" : ""} onClick={() => setChoices({ ...choices, saving: "steady" })}>按计划储蓄</button><button className={choices.saving === "stretch" ? "selected" : ""} onClick={() => setChoices({ ...choices, saving: "stretch" })}>再多存 10%</button></fieldset>
            <fieldset><legend><b>02</b> 怎样执行投资？</legend><button className={choices.auto === "auto" ? "selected" : ""} onClick={() => setChoices({ ...choices, auto: "auto" })}>自动定投</button><button className={choices.auto === "manual" ? "selected" : ""} onClick={() => setChoices({ ...choices, auto: "manual" })}>看行情再投</button></fieldset>
            <fieldset><legend><b>03</b> 选择资产配置</legend><div className="allocation-options">{(Object.keys(allocations) as AllocationKey[]).map((key) => <button key={key} className={choices.allocation === key ? "selected" : ""} onClick={() => setChoices({ ...choices, allocation: key })}><strong>{allocations[key].label}</strong><span>{allocations[key].note}</span></button>)}</div></fieldset>
            <fieldset><legend><b>04</b> 市场突然下跌 25%</legend><button className={choices.crash === "hold" ? "selected" : ""} onClick={() => setChoices({ ...choices, crash: "hold" })}>继续持有</button><button className={choices.crash === "buy" ? "selected" : ""} onClick={() => setChoices({ ...choices, crash: "buy" })}>保持定投并加一点</button><button className={choices.crash === "sell" ? "selected" : ""} onClick={() => setChoices({ ...choices, crash: "sell" })}>先卖出观望</button></fieldset>
            <fieldset><legend><b>05</b> 加薪以后，你会？</legend><button className={choices.lifestyle === "bank" ? "selected" : ""} onClick={() => setChoices({ ...choices, lifestyle: "bank" })}>存下一半加薪</button><button className={choices.lifestyle === "spend" ? "selected" : ""} onClick={() => setChoices({ ...choices, lifestyle: "spend" })}>同步升级生活</button></fieldset>
          </div>
          <div className="simulation-result" aria-live="polite">
            <div className="sim-head"><span>1,000 条人生路径 · 种子 {seed}</span><button onClick={() => setSeed((current) => current + 101)}>再模拟一次 ↻</button></div>
            <div className="sim-hero"><p>{profile.endAge} 岁时的财富中位数</p><strong>{formatMoney(simulation.median, currency, true)}</strong><span>以当前计价单位模拟，不进行汇率换算</span></div>
            <div className="range-result"><div className="range-line"><i></i><b style={{ left: "50%" }}></b></div><div><span>谨慎情境<br /><strong>{formatMoney(simulation.low, currency, true)}</strong></span><span>乐观情境<br /><strong>{formatMoney(simulation.high, currency, true)}</strong></span></div></div>
            <div className="sim-stats"><div><strong>{simulation.success.toFixed(0)}%</strong><span>达到 25× 支出目标</span></div><div><strong>{simulation.drawdown.toFixed(0)}%</strong><span>典型最大回撤</span></div><div><strong>{Math.round(simulation.savingRate * 100)}%</strong><span>选择后的储蓄率</span></div></div>
            <div className="drivers"><p>对结果影响最大的三个决定</p><ol><li><b>储蓄率</b><span>{choices.saving === "stretch" ? "你主动扩大了进入公式的现金流。" : "稳定储蓄让计划具备可持续性。"}</span></li><li><b>资产配置</b><span>{allocations[choices.allocation].note}，它同时改变回报与回撤。</span></li><li><b>下跌时的行为</b><span>{choices.crash === "sell" ? "卖出观望可能把短期波动变成永久损失。" : choices.crash === "buy" ? "保持计划并加投，让低价成为积累份额的窗口。" : "不打断计划，避免情绪替你做决定。"}</span></li></ol></div>
            <details className="rules"><summary>查看模拟规则与假设</summary><p>年化收益/波动假设：现金 3%/1%、债券 5%/6%、宽基 10%/18%、科技 12%/25%、单股 10%/45%。单股每年另有 3% 的永久损失事件。收入与目标支出按 3% 增长；结果为教育性随机模型，不是市场预测。</p></details>
          </div>
        </div>
      </section>

      <section className="closing"><p className="eyebrow">最重要的公式，不写在纸上</p><h2>懂得够多之后，<br />依然选择简单。</h2><p>留好应急金，提高储蓄率，广泛分散，持续投入，给时间以时间。</p><a href="#top">回到财富计算器 ↑</a></section>

      <section className="sources" id="sources"><details><summary><span>内容依据与风险说明</span><b>展开阅读 +</b></summary><div><p>本站以硅谷居士《财富捷径》的投资框架为主要参考，并进行面向新手的原创整理与交互化表达。重点参考：理财笔记 #0、#2–4、#7、#10–11、#15、#37、#40、#55、#73–74、#80、#85、#87、#89、#94，以及“标普500的历史回报率到底有多恐怖？”“什么是4%取钱法则？”等文章。</p><p>本站仅用于投资知识教育。所有收益、波动、失败概率和历史数据都是示意或过往观察，不代表未来表现，也不构成针对任何人的投资建议。投资可能亏损；作出决定前，请结合自己的现金流、期限、税务环境和风险承受能力。</p></div></details></section>
      <footer><a className="brand" href="#top"><span>W</span> 财富公式</a><p>一个公式，读懂一生投资。</p><small>© 2026 · 教育用途 · 数据仅在当前页面计算</small></footer>
    </main>
  );
}
