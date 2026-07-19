"use client";

import { useMemo, useState } from "react";

type Currency = "CNY" | "USD";
type FocusKey = "years" | "initial" | "frequency" | "contribution" | "return" | "freedom";
type InvestmentMode = "auto" | "manual" | "lump";
type CrashChoice = "hold" | "buy" | "sell";

const frequencies = [
  { label: "每年", short: "年", periods: 1 },
  { label: "每季度", short: "季", periods: 4 },
  { label: "每月", short: "月", periods: 12 },
  { label: "每周", short: "周", periods: 52 },
];

const assetClasses = [
  { name: "现金", example: "存款与货币工具", mu: 3, sigma: 1, color: "#b7b09f" },
  { name: "债券", example: "高质量债券组合", mu: 5, sigma: 6, color: "#789287" },
  { name: "宽基指数", example: "如标普 500", mu: 10, sigma: 18, color: "#2f6b59" },
  { name: "成长指数", example: "如纳斯达克 100", mu: 12, sigma: 25, color: "#c99443" },
  { name: "个股", example: "风险高度集中", mu: 10, sigma: 45, color: "#a34d3c" },
];

const allocationPresets = {
  steady: { label: "稳健平衡", note: "现金 10% · 债券 40% · 宽基 50%", weights: [10, 40, 50, 0, 0] },
  core: { label: "宽基为核", note: "现金 5% · 债券 15% · 宽基 80%", weights: [5, 15, 80, 0, 0] },
  growth: { label: "成长倾斜", note: "宽基 50% · 成长 50%", weights: [0, 0, 50, 50, 0] },
  diy: { label: "自己配比", note: "拖动五类资产，合计始终为 100%", weights: null },
} as const;

type PresetKey = keyof typeof allocationPresets;

const lessons: Record<FocusKey, { title: string; body: string; link: string }> = {
  years: { title: "市场里的时间，比进场的时机更重要", body: "复利需要的不是聪明，而是不被打断。按 72 法则，10% 的增长率大约每 7.2 年翻一倍；越早开始，后面的每一年越有力量。", link: "#lesson-time" },
  initial: { title: "先守住安全垫，再让闲钱尽早工作", body: "起投资金不是门槛。先留出足够应急金，剩余的长期资金越早进入计划，承担的机会成本越低。", link: "#lesson-cash" },
  frequency: { title: "频率的价值，在于建立可持续的系统", body: "月投通常已经足够。更高频率未必显著提高回报，反而可能增加交易、注意力与情绪成本。", link: "#lesson-discipline" },
  contribution: { title: "储蓄率决定进入公式的现金流", body: "定投额来自收入与消费之间的差。先把储蓄自动化，再安排消费，比依赖每个月的意志力更可靠。", link: "#lesson-cash" },
  return: { title: "收益率背后是资产配置，而不是愿望", body: "现金、债券、宽基指数与集中持股承担不同风险。预期回报越高，通常越需要承受更深回撤；能长期持有的配置才有意义。", link: "#lesson-allocation" },
  freedom: { title: "自由数字来自支出，不来自攀比", body: "4% 法则把年支出转成约 25 倍资产的规划起点。降低长期必要支出，会同时降低目标并提高储蓄能力。", link: "#lesson-freedom" },
};

function futureValue(initial: number, contribution: number, years: number, periods: number, annualRate: number) {
  const n = years * periods;
  if (n <= 0) return initial;
  const i = Math.pow(1 + annualRate, 1 / periods) - 1;
  if (Math.abs(i) < 1e-10) return initial + contribution * n;
  return initial * Math.pow(1 + i, n) + contribution * ((Math.pow(1 + i, n) - 1) / i);
}

function projectWealth(mode: InvestmentMode, initial: number, contribution: number, years: number, periods: number, annualRate: number, manualAnnual: number) {
  if (mode === "lump") return initial * Math.pow(1 + annualRate, years);
  if (mode === "auto") return futureValue(initial, contribution, years, periods, annualRate);
  let wealth = initial;
  for (let year = 0; year < years; year++) wealth = wealth * (1 + annualRate) + manualAnnual * 0.82;
  return wealth;
}

function formatMoney(value: number, currency: Currency, compact = false) {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
    notation: compact && Math.abs(value) >= 100000 ? "compact" : "standard",
  }).format(Number.isFinite(value) ? value : 0);
}

function SliderField({ label, value, min, max, step, suffix, onChange, onFocus, disabled = false }: { label: string; value: number; min: number; max: number; step: number; suffix: string; onChange: (value: number) => void; onFocus: () => void; disabled?: boolean }) {
  const progress = ((value - min) / Math.max(max - min, 1)) * 100;
  return (
    <div className={`slider-field${disabled ? " is-disabled" : ""}`} onFocus={onFocus} onPointerDown={onFocus}>
      <div className="slider-head">
        <label>{label}</label>
        <div className="number-box">
          <input aria-label={`${label}精确数值`} type="number" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(event) => onChange(Math.min(max, Math.max(min, Number(event.target.value))))} />
          <span>{suffix}</span>
        </div>
      </div>
      <input className="range" aria-label={label} type="range" min={min} max={max} step={step} value={value} disabled={disabled} style={{ "--range-progress": `${progress}%` } as React.CSSProperties} onChange={(event) => onChange(Number(event.target.value))} />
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

function runSimulation(seed: number, params: { years: number; initial: number; annualContribution: number; mode: InvestmentMode; weights: number[]; annualSpend: number; inflation: number; emergency: number; crash: CrashChoice }) {
  const values: number[] = [];
  const drawdowns: number[] = [];
  let successes = 0;
  for (let path = 0; path < 1000; path++) {
    const random = mulberry32(seed + path * 7919);
    let wealth = params.initial;
    let peak = Math.max(wealth, 1);
    let maxDrawdown = 0;
    for (let year = 0; year < params.years; year++) {
      const marketShock = normal(random);
      let portfolioReturn = 0;
      assetClasses.forEach((asset, index) => {
        let annual = asset.mu / 100 + asset.sigma / 100 * (index >= 2 ? 0.72 * marketShock + 0.28 * normal(random) : normal(random));
        if (index === 4 && random() < 0.03) annual = -1;
        portfolioReturn += (params.weights[index] / 100) * Math.max(-1, Math.min(1.5, annual));
      });
      let contribution = params.mode === "lump" ? 0 : params.annualContribution * (params.mode === "manual" ? 0.82 : 1);
      if (portfolioReturn < -0.15) {
        if (params.crash === "buy" && params.mode !== "lump") contribution *= 1.18;
        if (params.crash === "sell") portfolioReturn -= 0.09;
      }
      if (params.emergency < 6 && random() < 0.09) wealth = Math.max(0, wealth - params.annualSpend * 0.28);
      wealth = Math.max(0, wealth * (1 + Math.max(-1, portfolioReturn)) + contribution);
      peak = Math.max(peak, wealth);
      maxDrawdown = Math.max(maxDrawdown, (peak - wealth) / peak);
    }
    const target = params.annualSpend * 25 * Math.pow(1 + params.inflation / 100, params.years);
    if (wealth >= target) successes++;
    values.push(wealth);
    drawdowns.push(maxDrawdown);
  }
  values.sort((a, b) => a - b);
  drawdowns.sort((a, b) => a - b);
  return { low: values[99], median: values[499], high: values[899], success: successes / 10, drawdown: drawdowns[499] * 100 };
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
  const [ageLock, setAgeLock] = useState(false);
  const [currentAge, setCurrentAge] = useState(30);
  const [endAge, setEndAge] = useState(60);
  const [initial, setInitial] = useState(100000);
  const [investmentMode, setInvestmentMode] = useState<InvestmentMode>("auto");
  const [frequencyIndex, setFrequencyIndex] = useState(2);
  const [contribution, setContribution] = useState(5000);
  const [monthlyIncome, setMonthlyIncome] = useState(15000);
  const [savingsRate, setSavingsRate] = useState(30);
  const [weights, setWeights] = useState([5, 15, 80, 0, 0]);
  const [preset, setPreset] = useState<PresetKey>("core");
  const [emergency, setEmergency] = useState(6);
  const [crash, setCrash] = useState<CrashChoice>("hold");
  const [inflation, setInflation] = useState(3);
  const [fee, setFee] = useState(0.2);
  const [annualSpend, setAnnualSpend] = useState(120000);
  const [focus, setFocus] = useState<FocusKey>("years");
  const [seed, setSeed] = useState(20260718);

  const freq = frequencies[frequencyIndex];
  const annualReturn = weights.reduce((sum, weight, index) => sum + (weight / 100) * assetClasses[index].mu, 0);
  const weightedVolatility = weights.reduce((sum, weight, index) => sum + (weight / 100) * assetClasses[index].sigma, 0);
  const netRate = Math.max(-0.99, (annualReturn - fee) / 100);
  const manualAnnual = monthlyIncome * 12 * savingsRate / 100;
  const annualContribution = investmentMode === "auto" ? contribution * freq.periods : investmentMode === "manual" ? manualAnnual : 0;
  const result = projectWealth(investmentMode, initial, contribution, years, freq.periods, netRate, manualAnnual);
  const principal = investmentMode === "auto" ? initial + contribution * years * freq.periods : investmentMode === "manual" ? initial + manualAnnual * 0.82 * years : initial;
  const growth = result - principal;
  const realValue = result / Math.pow(1 + inflation / 100, years);
  const fireTarget = annualSpend * 25 * Math.pow(1 + inflation / 100, years);
  const progress = Math.min(100, result / Math.max(fireTarget, 1) * 100);
  const riskScore = Math.min(100, Math.max(4, Math.round(weightedVolatility * 2.15 + weights[4] * 0.35 + (investmentMode === "manual" ? 8 : 0) - emergency * 1.2)));
  const riskLabel = riskScore < 28 ? "较低" : riskScore < 50 ? "适中" : riskScore < 72 ? "较高" : "很高";
  const activeLesson = lessons[focus];

  const fireYear = useMemo(() => {
    for (let year = 1; year <= 70; year++) {
      const value = projectWealth(investmentMode, initial, contribution, year, freq.periods, netRate, manualAnnual);
      const target = annualSpend * 25 * Math.pow(1 + inflation / 100, year);
      if (value >= target) return year;
    }
    return null;
  }, [investmentMode, initial, contribution, freq.periods, netRate, manualAnnual, annualSpend, inflation]);

  const chart = useMemo(() => {
    const count = Math.min(years, 12);
    const points = Array.from({ length: count }, (_, index) => Math.max(1, Math.round(((index + 1) / count) * years)));
    const rows = [...new Set(points)].map((year) => {
      const value = projectWealth(investmentMode, initial, contribution, year, freq.periods, netRate, manualAnnual);
      const paid = investmentMode === "auto" ? initial + contribution * year * freq.periods : investmentMode === "manual" ? initial + manualAnnual * 0.82 * year : initial;
      return { year, value, paid };
    });
    const max = Math.max(...rows.map((row) => row.value), 1);
    return rows.map((row) => ({ ...row, height: Math.max(5, row.value / max * 100), paidShare: Math.min(100, Math.max(0, row.paid / Math.max(row.value, 1) * 100)) }));
  }, [years, investmentMode, initial, contribution, freq.periods, netRate, manualAnnual]);

  const simulation = useMemo(() => runSimulation(seed, { years, initial, annualContribution, mode: investmentMode, weights, annualSpend, inflation, emergency, crash }), [seed, years, initial, annualContribution, investmentMode, weights, annualSpend, inflation, emergency, crash]);

  const updateAges = (nextCurrent: number, nextEnd: number) => {
    const current = Math.min(79, Math.max(18, nextCurrent));
    const end = Math.min(90, Math.max(current + 1, nextEnd));
    setCurrentAge(current);
    setEndAge(end);
    if (ageLock) setYears(end - current);
  };

  const toggleAgeLock = () => {
    const next = !ageLock;
    setAgeLock(next);
    if (next) setYears(endAge - currentAge);
  };

  const applyPreset = (key: PresetKey) => {
    setPreset(key);
    const next = allocationPresets[key].weights;
    if (next) setWeights([...next]);
    setFocus("return");
  };

  const updateWeight = (index: number, nextValue: number) => {
    setPreset("diy");
    setWeights((current) => {
      const clamped = Math.min(100, Math.max(0, nextValue));
      const otherTotal = current.reduce((sum, value, i) => i === index ? sum : sum + value, 0);
      const remaining = 100 - clamped;
      const next = current.map((value, i) => {
        if (i === index) return clamped;
        return otherTotal > 0 ? Math.round(value / otherTotal * remaining) : Math.floor(remaining / 4);
      });
      const diff = 100 - next.reduce((sum, value) => sum + value, 0);
      const adjustIndex = index === 0 ? 1 : 0;
      next[adjustIndex] += diff;
      return next;
    });
    setFocus("return");
  };

  const spendPosition = Math.round(Math.pow((annualSpend - 2000) / 198000, 1 / 2.35) * 1000);
  const setSpendFromPosition = (position: number) => setAnnualSpend(Math.round((2000 + 198000 * Math.pow(position / 1000, 2.35)) / 1000) * 1000);

  return (
    <main>
      <nav className="topbar" aria-label="主导航">
        <a className="brand" href="#top"><span>W</span> 财富公式</a>
        <div className="nav-links"><a href="#calculator">财富计算器</a><a href="#knowledge">知识地图</a><a href="#sources">依据</a></div>
        <div className="currency-toggle" aria-label="计价单位"><button className={currency === "CNY" ? "active" : ""} onClick={() => setCurrency("CNY")}>¥</button><button className={currency === "USD" ? "active" : ""} onClick={() => setCurrency("USD")}>$</button></div>
      </nav>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">一个公式 · 读懂一生投资</p>
          <h1>大道至简，<br />财富有迹可循。</h1>
          <p className="lede">改变时间、现金流与资产配置，看每一个人生选择如何共同塑造未来。公式给出结果，也把结果背后的规则讲清楚。</p>
          <a className="text-link" href="#calculator">开始计算 <span>↘</span></a>
        </div>
        <div className="hero-aside" aria-hidden="true"><span>时间</span><i>×</i><span>现金流</span><i>×</i><span>配置</span></div>
      </section>

      <section className="calculator-shell" id="calculator" aria-labelledby="calculator-title">
        <div className="calculator-controls">
          <div className="section-kicker"><span>01</span><p>一体化财富计算器</p></div>
          <h2 id="calculator-title">把未来，放进今天的公式</h2>

          <SliderField label="投资年限" value={years} min={1} max={60} step={1} suffix="年" disabled={ageLock} onChange={(value) => { setYears(value); setFocus("years"); }} onFocus={() => setFocus("years")} />
          <details className="config-details">
            <summary><span>用年龄锁定年限</span><b>{ageLock ? `${currentAge} → ${endAge} 岁` : "可选"}</b></summary>
            <div className="age-config">
              <label>现在年龄<input type="number" min="18" max="79" value={currentAge} onChange={(event) => updateAges(Number(event.target.value), endAge)} /></label>
              <label>目标年龄<input type="number" min="19" max="90" value={endAge} onChange={(event) => updateAges(currentAge, Number(event.target.value))} /></label>
              <button className={ageLock ? "selected" : ""} onClick={toggleAgeLock}>{ageLock ? "已锁定年限" : "锁定为年龄差"}</button>
            </div>
          </details>

          <SliderField label="起投资金" value={initial} min={0} max={1000000} step={10000} suffix={currency === "CNY" ? "元" : "美元"} onChange={setInitial} onFocus={() => setFocus("initial")} />

          <fieldset className="choice-fieldset">
            <legend>投入方式</legend>
            <div className="choice-row">
              <button className={investmentMode === "auto" ? "selected" : ""} onClick={() => setInvestmentMode("auto")}>自动定投</button>
              <button className={investmentMode === "manual" ? "selected" : ""} onClick={() => setInvestmentMode("manual")}>看行情投资</button>
              <details className="inline-help"><summary aria-label="查看看行情投资的风险说明">?</summary><p>等待行情、追涨杀跌和现金闲置都可能让实际结果偏离计划。模型按每年可投资金额的 82% 实际入场，示意择时带来的不稳定与现金拖累。</p></details>
              <button className={investmentMode === "lump" ? "selected" : ""} onClick={() => setInvestmentMode("lump")}>一次性投入</button>
            </div>
            <p className="mode-note">{investmentMode === "auto" ? "按固定周期投入，使用标准期末定投模型。" : investmentMode === "manual" ? "模型按年度不规则投入，并计入等待行情造成的现金拖累。" : "只让起投资金复利增长，不再追加本金。"}</p>
          </fieldset>

          {investmentMode === "auto" && <details className="config-details" open>
            <summary><span>定投频率与金额</span><b>{freq.label} · {formatMoney(contribution, currency)}</b></summary>
            <div className="details-body">
              <div className="slider-field" onFocus={() => setFocus("frequency")} onPointerDown={() => setFocus("frequency")}>
                <div className="slider-head"><label>定投频率</label><strong>{freq.label}</strong></div>
                <input className="range" aria-label="定投频率" type="range" min={0} max={3} step={1} value={frequencyIndex} style={{ "--range-progress": `${frequencyIndex / 3 * 100}%` } as React.CSSProperties} onChange={(event) => setFrequencyIndex(Number(event.target.value))} />
                <div className="frequency-labels">{frequencies.map((item, index) => <span className={index === frequencyIndex ? "active" : ""} key={item.label}>{item.label}</span>)}</div>
              </div>
              <SliderField label={`每${freq.short}定投`} value={contribution} min={0} max={50000} step={500} suffix={currency === "CNY" ? "元" : "美元"} onChange={setContribution} onFocus={() => setFocus("contribution")} />
              <details className="nested-details">
                <summary>用月收入与储蓄率计算</summary>
                <SliderField label="月收入" value={monthlyIncome} min={2000} max={100000} step={1000} suffix={currency === "CNY" ? "元" : "美元"} onChange={setMonthlyIncome} onFocus={() => setFocus("contribution")} />
                <SliderField label="基础储蓄率" value={savingsRate} min={5} max={80} step={1} suffix="%" onChange={setSavingsRate} onFocus={() => setFocus("contribution")} />
                <button className="apply-income" onClick={() => setContribution(Math.round((monthlyIncome * 12 * savingsRate / 100 / freq.periods) / 100) * 100)}>采用建议：每{freq.short} {formatMoney(monthlyIncome * 12 * savingsRate / 100 / freq.periods, currency)}</button>
              </details>
            </div>
          </details>}

          {investmentMode === "manual" && <details className="config-details" open>
            <summary><span>可投入现金流</span><b>每年约 {formatMoney(manualAnnual, currency)}</b></summary>
            <div className="details-body">
              <SliderField label="月收入" value={monthlyIncome} min={2000} max={100000} step={1000} suffix={currency === "CNY" ? "元" : "美元"} onChange={setMonthlyIncome} onFocus={() => setFocus("contribution")} />
              <SliderField label="基础储蓄率" value={savingsRate} min={5} max={80} step={1} suffix="%" onChange={setSavingsRate} onFocus={() => setFocus("contribution")} />
            </div>
          </details>}

          <details className="config-details allocation-config" open>
            <summary><span>资产配置决定预期回报</span><b>{annualReturn.toFixed(1)}% / 年</b></summary>
            <div className="details-body">
              <div className="preset-grid">{(Object.keys(allocationPresets) as PresetKey[]).map((key) => <button key={key} className={preset === key ? "selected" : ""} onClick={() => applyPreset(key)}><strong>{allocationPresets[key].label}</strong><span>{allocationPresets[key].note}</span></button>)}</div>
              <div className="derived-return">
                <div><span>组合预期年化</span><strong>{annualReturn.toFixed(1)}%</strong></div>
                <input className="range" aria-label="由资产配置计算的预期年化收益" aria-readonly="true" type="range" min="0" max="15" step="0.1" value={annualReturn} style={{ "--range-progress": `${annualReturn / 15 * 100}%` } as React.CSSProperties} readOnly />
                <p>该数值由下方资产权重自动计算，不能单独许愿调整。</p>
              </div>
              <div className="allocation-sliders">{assetClasses.map((asset, index) => <div className="allocation-row" key={asset.name}>
                <div><span className="asset-dot" style={{ background: asset.color }}></span><strong>{asset.name}</strong><em>{asset.example}</em></div>
                <input className="range" aria-label={`${asset.name}配置比例`} type="range" min="0" max="100" step="5" value={weights[index]} style={{ "--range-progress": `${weights[index]}%` } as React.CSSProperties} onChange={(event) => updateWeight(index, Number(event.target.value))} />
                <b>{weights[index]}%</b>
              </div>)}</div>
              <p className="assumption-note">教育性假设：现金 3%/1% 波动、债券 5%/6%、宽基 10%/18%、成长 12%/25%、个股 10%/45%。个股另含年度永久损失风险。</p>
            </div>
          </details>

          <details className="config-details">
            <summary><span>风险缓冲与市场行为</span><b>风险 {riskLabel}</b></summary>
            <div className="details-body">
              <SliderField label="应急金" value={emergency} min={0} max={24} step={1} suffix="个月" onChange={setEmergency} onFocus={() => setFocus("initial")} />
              <fieldset className="mini-choice"><legend>市场突然下跌 25% 时</legend><div className="choice-row"><button className={crash === "hold" ? "selected" : ""} onClick={() => setCrash("hold")}>继续持有</button><button className={crash === "buy" ? "selected" : ""} onClick={() => setCrash("buy")}>继续并加投</button><button className={crash === "sell" ? "selected" : ""} onClick={() => setCrash("sell")}>卖出观望</button></div></fieldset>
              <div className="risk-dial" style={{ "--risk-angle": `${-90 + riskScore * 1.8}deg` } as React.CSSProperties}><div className="dial-face"><i></i></div><div><span>综合风险指数</span><strong>{riskScore} · {riskLabel}</strong><p>配置波动、个股集中、择时行为会提高风险；应急金能降低被迫卖出的概率。</p></div></div>
            </div>
          </details>

          <details className="config-details">
            <summary><span>通胀与费用</span><b>{inflation}% / {fee}%</b></summary>
            <div className="advanced-grid"><label>通胀率 <input type="number" min="0" max="10" step="0.1" value={inflation} onChange={(event) => setInflation(Number(event.target.value))} />%</label><label>年费率 <input type="number" min="0" max="5" step="0.1" value={fee} onChange={(event) => setFee(Number(event.target.value))} />%</label></div>
          </details>
        </div>

        <div className="calculator-result" aria-live="polite">
          <div className="result-top"><p>{years} 年后的预计财富</p><span>{investmentMode === "auto" ? "自动定投" : investmentMode === "manual" ? "不规则投入" : "一次投入"}</span></div>
          <div className="big-number">{formatMoney(result, currency, true)}</div>
          <div className="result-metrics"><div><span>累计投入</span><strong>{formatMoney(principal, currency, true)}</strong></div><div><span>复利增长</span><strong>{formatMoney(growth, currency, true)}</strong></div><div><span>按今天购买力</span><strong>{formatMoney(realValue, currency, true)}</strong></div></div>
          <div className="wealth-chart" role="img" aria-label={`财富从第 1 年增长到第 ${years} 年，绿色为投入，金色为复利收益`}>
            <div className="chart-grid"><span>财富</span><i></i><i></i><i></i></div>
            <div className="bars">{chart.map((bar) => <div className="bar-wrap" key={bar.year} title={`第 ${bar.year} 年：${formatMoney(bar.value, currency)}`}><div className="bar" style={{ height: `${bar.height}%` }}><div className="bar-paid" style={{ height: `${bar.paidShare}%` }}></div></div><span>{bar.year}</span></div>)}</div>
          </div>
          <div className="legend"><span><i className="paid-dot"></i>本金投入</span><span><i className="growth-dot"></i>复利增长</span><em>年份 →</em></div>

          <section className="freedom-inline" aria-labelledby="freedom-title">
            <div className="spend-control" onFocus={() => setFocus("freedom")} onPointerDown={() => setFocus("freedom")}>
              <p className="panel-label">4% 法则 · 当前年支出</p>
              <div className="spend-value"><input aria-label="当前年支出精确数值" type="number" min="2000" max="200000" step="1000" value={annualSpend} onChange={(event) => setAnnualSpend(Math.min(200000, Math.max(2000, Number(event.target.value))))} /><span>{currency === "CNY" ? "元" : "美元"}</span></div>
              <input className="range spend-range" aria-label="非线性当前年支出" type="range" min="0" max="1000" step="1" value={spendPosition} style={{ "--range-progress": `${spendPosition / 10}%` } as React.CSSProperties} onChange={(event) => setSpendFromPosition(Number(event.target.value))} />
              <div className="range-scale"><span>2,000</span><span>高支出区间变化更快</span><span>200,000</span></div>
            </div>
            <div className="freedom-progress">
              <div><p id="freedom-title">自由目标</p><strong>{formatMoney(fireTarget, currency, true)}</strong></div>
              <div className="progress-track"><i style={{ width: `${progress}%` }}></i></div>
              <p>当前计划完成 {Math.round(progress)}% · {fireYear ? `预计 ${fireYear} 年后达到` : "70 年内尚未达到"}</p>
            </div>
          </section>

          <aside className="trigger-card"><span>背后的规则和建议</span><strong>{activeLesson.title}</strong><p>{activeLesson.body}</p><a href={activeLesson.link}>继续拆解这个变量 →</a></aside>

          <details className="formula">
            <summary>查看本情境使用的计算公式</summary>
            <div>{investmentMode === "auto" ? <><code>FV = P₀(1+i)ⁿ + A · ((1+i)ⁿ−1) / i</code><p>标准期末定投：每期投入发生在期末；收益率为零时，直接使用本金加累计投入。</p></> : investmentMode === "manual" ? <><code>Wₜ₊₁ = Wₜ(1+r) + 0.82 × 年度可投资现金</code><p>看行情投资没有固定时点，因此用逐年递推，并以 18% 现金拖累示意等待、漏投与情绪操作。</p></> : <><code>FV = P₀(1+r)ᴺ</code><p>一次性投入只计算起投资金的复利，不包含后续现金流。</p></>}<p>书中年度简化式与这里的投入时点假设不同，不应替代不同频率下的精确模型。</p></div>
          </details>

          <details className="simulation-card" open>
            <summary><span>人生路径压力测试</span><b>1,000 路 · 可复现</b></summary>
            <div className="sim-head"><p>同一组选择与种子会得到相同结果</p><button onClick={() => setSeed((current) => current + 101)}>换一组市场路径 ↻</button></div>
            <div className="sim-hero"><p>{years} 年后财富中位数</p><strong>{formatMoney(simulation.median, currency, true)}</strong></div>
            <div className="range-result"><div className="range-line"><b></b></div><div><span>谨慎情境<strong>{formatMoney(simulation.low, currency, true)}</strong></span><span>乐观情境<strong>{formatMoney(simulation.high, currency, true)}</strong></span></div></div>
            <div className="sim-stats"><div><strong>{simulation.success.toFixed(0)}%</strong><span>达到自由目标</span></div><div><strong>{simulation.drawdown.toFixed(0)}%</strong><span>典型最大回撤</span></div><div><strong>{riskScore}</strong><span>综合风险指数</span></div></div>
            <p className="simulation-note">这是教育性概率模型，不是收益预测。配置、投入纪律、应急金与下跌时的行为都会影响结果。</p>
          </details>
        </div>
      </section>

      <section className="knowledge" id="knowledge" aria-labelledby="knowledge-title">
        <div className="knowledge-intro"><div className="section-kicker"><span>02</span><p>公式里的六门课</p></div><h2 id="knowledge-title">一个结果，<br />六层选择。</h2><p>公式没有告诉你该买什么，却能帮你问对问题。每一层都连接行为、风险和自由。</p></div>
        <div className="knowledge-list">{knowledge.map((item) => <article id={item.id} key={item.id}><div className="knowledge-no">{item.no}</div><div><div className="knowledge-meta"><span>{item.title}</span><em>{item.tag}</em></div><h3>{item.headline}</h3><p>{item.text}</p><details><summary>查看对应章节</summary><p>参考《财富捷径》：{item.source}</p></details></div></article>)}</div>
      </section>

      <section className="closing"><p className="eyebrow">最重要的公式，不写在纸上</p><h2>懂得够多之后，<br />依然选择简单。</h2><p>留好应急金，提高储蓄率，广泛分散，持续投入，给时间以时间。</p><a href="#top">回到财富计算器 ↑</a></section>

      <section className="sources" id="sources"><details><summary><span>内容依据与风险说明</span><b>展开阅读 +</b></summary><div><p>本站以硅谷居士《财富捷径》的投资框架为主要参考，并进行面向新手的原创整理与交互化表达。重点参考：理财笔记 #0、#2–4、#7、#10–11、#15、#37、#40、#55、#73–74、#80、#85、#87、#89、#94，以及“标普500的历史回报率到底有多恐怖？”“什么是4%取钱法则？”等文章。</p><p>本站仅用于投资知识教育。所有收益、波动、失败概率和历史数据都是示意或过往观察，不代表未来表现，也不构成针对任何人的投资建议。投资可能亏损；作出决定前，请结合自己的现金流、期限、税务环境和风险承受能力。</p></div></details></section>
      <footer><a className="brand" href="#top"><span>W</span> 财富公式</a><p>一个公式，读懂一生投资。</p><small>© 2026 · 教育用途 · 数据仅在当前页面计算</small></footer>
    </main>
  );
}
